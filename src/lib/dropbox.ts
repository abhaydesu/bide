import localforage from 'localforage';
import type { SyncFolder } from './sync';

/** Which app this is, to Dropbox. Not a secret. Without one, bide doesn't offer Dropbox. See README.md. */
export const DROPBOX_KEY: string | undefined = import.meta.env.VITE_DROPBOX_APP_KEY || undefined;

const API = 'https://api.dropboxapi.com';
const CONTENT = 'https://content.dropboxapi.com';
const PENDING_KEY = 'bide_dropbox_pending';
/** Dropbox takes 150 MB in one go. */
const PART = 100 * 1024 * 1024;
const TRIES = 5;

type Get = (url: string, init?: RequestInit) => Promise<Response>;
const viaBrowser: Get = (url, init) => fetch(url, { ...init, credentials: 'omit', referrerPolicy: 'no-referrer' });

// ── Signing in ──────────────────────────────────────────
// Bide has no server to keep a secret on. Instead it makes one up each time, shows Dropbox its fingerprint on the way out,
// and the secret itself on the way back, which proves both came from this browser. (OAuth with PKCE.)

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));

interface Pending { verifier: string; state: string; redirect: string }

/** Where to send someone to say yes. */
export async function signInAddress(key: string, redirect: string): Promise<string> {
  const pending: Pending = { verifier: random(), state: random(), redirect };
  // Not sessionStorage: an installed app on a phone can come back in a different window.
  await localforage.setItem(PENDING_KEY, pending);
  const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pending.verifier));
  return `https://www.dropbox.com/oauth2/authorize?${new URLSearchParams({
    client_id: key, response_type: 'code', token_access_type: 'offline', redirect_uri: redirect, state: pending.state,
    code_challenge: base64(new Uint8Array(fingerprint)), code_challenge_method: 'S256',
  })}`;
}

/** Turns Dropbox's answer into a token to keep. Null when the answer was no. */
export async function finishSignIn(answer: URLSearchParams, key: string, get: Get = viaBrowser): Promise<string | null> {
  const pending = await localforage.getItem<Pending>(PENDING_KEY);
  if (!pending || answer.get('state') !== pending.state) throw new Error('This sign-in wasn’t started here');
  await localforage.removeItem(PENDING_KEY);
  const code = answer.get('code');
  if (!code) return null;
  const response = await get(`${API}/oauth2/token`, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: key, code_verifier: pending.verifier, redirect_uri: pending.redirect }),
  });
  if (!response.ok) throw new Error(`Dropbox answered ${response.status}`);
  return ((await response.json()) as { refresh_token: string }).refresh_token;
}

// ── Files ───────────────────────────────────────────────

export class SignedOut extends Error {
  constructor() { super('Bide was signed out of Dropbox'); }
}

/** Headers can only carry plain letters, and book titles have all kinds. */
const plain = (data: unknown) => JSON.stringify(data).replace(/[\u007f-\uffff]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** Someone's Dropbox, or the one folder in it that's bide's. */
export class Dropbox {
  readonly refreshToken: string;
  #key: string;
  #get: Get;
  #part: number;
  #access: string | null = null;

  constructor(key: string, refreshToken: string, get: Get = viaBrowser, part = PART) {
    this.#key = key;
    this.refreshToken = refreshToken;
    this.#get = get;
    this.#part = part;
  }

  /** These last a few hours, so there's a new one for every visit. */
  async #signIn() {
    const response = await this.#get(`${API}/oauth2/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: this.refreshToken, client_id: this.#key }),
    });
    if (response.status === 400 || response.status === 401) throw new SignedOut();
    if (!response.ok) throw new Error(`Dropbox answered ${response.status}`);
    this.#access = ((await response.json()) as { access_token: string }).access_token;
  }

  /** Null when there's nothing at that path. */
  async #ask(url: string, init: RequestInit): Promise<Response | null> {
    for (let attempt = 1; ; attempt++) {
      if (!this.#access) await this.#signIn();
      const response = await this.#get(url, { method: 'POST', ...init, headers: { ...init.headers, Authorization: `Bearer ${this.#access}` } });
      if (response.ok) return response;
      if (response.status === 401 && attempt < TRIES) {
        this.#access = null;
        continue;
      }
      if ((response.status === 429 || response.status >= 500) && attempt < TRIES) {
        const wait = Number(response.headers.get('Retry-After') ?? attempt);
        await new Promise(resolve => setTimeout(resolve, Math.min(wait, 30) * 1000));
        continue;
      }
      const why = await response.text().catch(() => '');
      if (response.status === 409 && why.includes('not_found')) return null;
      throw new Error(`Dropbox answered ${response.status}: ${why.slice(0, 200)}`);
    }
  }

  #tell = async <T>(path: string, body: unknown): Promise<T | null> => {
    const response = await this.#ask(`${API}/2/${path}`, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return response && ((await response.json()) as T);
  };

  #send = (path: string, about: unknown, body: Blob) =>
    this.#ask(`${CONTENT}/2/files/${path}`, { headers: { 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': plain(about) }, body });

  files: SyncFolder = {
    list: async directory => {
      interface Page { entries: { '.tag': string; name: string }[]; has_more: boolean; cursor: string }
      const names: string[] = [];
      let page = await this.#tell<Page>('files/list_folder', { path: directory && `/${directory}`, limit: 2000 });
      while (page) {
        names.push(...page.entries.filter(e => e['.tag'] === 'file').map(e => e.name));
        page = page.has_more ? await this.#tell<Page>('files/list_folder/continue', { cursor: page.cursor }) : null;
      }
      return names;
    },
    read: async path => {
      const response = await this.#ask(`${CONTENT}/2/files/download`, { headers: { 'Dropbox-API-Arg': plain({ path: `/${path}` }) } });
      return response && response.blob();
    },
    write: async (path, data) => {
      const commit = { path: `/${path}`, mode: 'overwrite', mute: true };
      if (data.size <= this.#part) {
        await this.#send('upload', commit, data);
        return;
      }
      const started = await this.#send('upload_session/start', {}, data.slice(0, this.#part));
      const { session_id } = (await started!.json()) as { session_id: string };
      let offset = this.#part;
      for (; data.size - offset > this.#part; offset += this.#part) {
        await this.#send('upload_session/append_v2', { cursor: { session_id, offset } }, data.slice(offset, offset + this.#part));
      }
      await this.#send('upload_session/finish', { cursor: { session_id, offset }, commit }, data.slice(offset));
    },
    remove: async path => { await this.#tell('files/delete_v2', { path: `/${path}` }); },
  };

  /** Hands the token back, so it's no use to anyone. */
  async signOut() {
    await this.#ask(`${API}/2/auth/token/revoke`, {});
  }
}

export const explainDropbox = (err: unknown) =>
  err instanceof SignedOut ? 'Bide was signed out of Dropbox. Sign in again to go on.'
    : /insufficient_space/.test(String(err)) ? 'There’s no room left in your Dropbox.'
      : 'Dropbox couldn’t be reached. Bide will try again the next time you open it.';
