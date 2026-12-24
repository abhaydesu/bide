/** Enough of Dropbox to sign in and sync with. One of these is one person's app folder. */
export class FakeDropbox {
  files = new Map<string, Blob>();
  requests: { url: string; auth: string | null }[] = [];
  /** Access tokens that still work. */
  tokens = new Set<string>();
  refreshToken = 'refresh-1';
  /** Answers this many requests with "too many requests" first. */
  busy = 0;
  #sessions = new Map<string, Blob[]>();

  fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers);
    const auth = headers.get('Authorization')?.replace('Bearer ', '') ?? null;
    this.requests.push({ url, auth });
    const { pathname } = new URL(url);
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

    if (pathname === '/oauth2/token') {
      const form = new URLSearchParams(String(init.body));
      const good = form.get('grant_type') === 'refresh_token'
        ? form.get('refresh_token') === this.refreshToken
        : form.get('code') === 'good-code' && !!form.get('code_verifier') && !!form.get('redirect_uri');
      if (!good || !form.get('client_id')) return json({ error: 'invalid_grant' }, 400);
      const access = `access-${this.tokens.size + 1}`;
      this.tokens.add(access);
      return json({ access_token: access, expires_in: 14400, refresh_token: this.refreshToken });
    }
    if (!auth || !this.tokens.has(auth)) return json({ error_summary: 'expired_access_token/' }, 401);
    if (this.busy > 0) {
      this.busy -= 1;
      return new Response('', { status: 429, headers: { 'Retry-After': '0' } });
    }

    const missing = json({ error_summary: 'path/not_found/..' }, 409);
    // Whatever isn't plain letters has to be escaped in a header.
    const arg = headers.get('Dropbox-API-Arg');
    // oxlint-disable-next-line no-control-regex
    if (arg && /[^\x00-\x7f]/.test(arg)) throw new TypeError('Header has letters that can’t be sent');
    const ask = JSON.parse(arg ?? (String(init.body ?? 'null') || 'null'));
    switch (pathname) {
      case '/2/files/list_folder': {
        const prefix = `${ask.path}/`;
        const all = [...this.files.keys()].filter(f => f.startsWith(prefix) && !f.slice(prefix.length).includes('/'));
        if (ask.path && !all.length) return missing;
        return this.#page(all.map(f => f.slice(prefix.length)));
      }
      case '/2/files/list_folder/continue': return this.#page(JSON.parse(ask.cursor));
      case '/2/files/download': return this.files.has(ask.path) ? new Response(await this.files.get(ask.path)!.arrayBuffer()) : missing;
      case '/2/files/upload':
        this.files.set(ask.path, init.body as Blob);
        return json({});
      case '/2/files/upload_session/start': {
        const id = String(this.#sessions.size);
        this.#sessions.set(id, [init.body as Blob]);
        return json({ session_id: id });
      }
      case '/2/files/upload_session/append_v2':
        this.#sessions.get(ask.cursor.session_id)!.push(init.body as Blob);
        return new Response('null');
      case '/2/files/upload_session/finish': {
        const parts = this.#sessions.get(ask.cursor.session_id)!;
        if (ask.cursor.offset !== parts.reduce((n, p) => n + p.size, 0)) return json({ error_summary: 'lookup_failed/incorrect_offset' }, 409);
        this.files.set(ask.commit.path, new Blob([...parts, init.body as Blob]));
        return json({});
      }
      case '/2/files/delete_v2': return this.files.delete(ask.path) ? json({}) : missing;
      case '/2/auth/token/revoke':
        this.tokens.clear();
        this.refreshToken = '';
        return new Response('null');
      default: return json({ error_summary: 'unknown' }, 404);
    }
  };

  /** Two at a time, so paging gets tested as well. */
  #page(names: string[]) {
    return new Response(JSON.stringify({
      entries: names.slice(0, 2).map(name => ({ '.tag': 'file', name })), has_more: names.length > 2, cursor: JSON.stringify(names.slice(2)),
    }));
  }
}
