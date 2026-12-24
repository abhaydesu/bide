import localforage from 'localforage';
import { Connection, oneTabAtATime } from './connection';
import { Dropbox, DROPBOX_KEY, explainDropbox, SignedOut } from './dropbox';
import { askToUse, explainFolder, folderFrom, mayUse } from './local-folder';
import { isFull } from './room';
import { syncWith, type SyncFolder } from './sync';
import { tellOtherTabs } from './tabs';

const FOLDER_KEY = 'bide_sync_folder';
const DEVICE_KEY = 'bide_sync_device';

/** Where a library is shared: a folder on this computer, or one in Dropbox. */
interface Home {
  place: 'folder' | 'dropbox';
  name: string;
  files: SyncFolder;
  /** False when the browser wants to ask first. */
  ready: () => Promise<boolean>;
  wake: () => Promise<boolean>;
  explain: (err: unknown) => string;
  leave: () => Promise<void>;
}

const onThisComputer = (handle: FileSystemDirectoryHandle): Home => ({
  place: 'folder',
  name: handle.name,
  files: folderFrom(handle),
  ready: () => mayUse(handle),
  wake: () => askToUse(handle),
  explain: explainFolder,
  leave: async () => {},
});

const inDropbox = (dropbox: Dropbox): Home => ({
  place: 'dropbox',
  name: 'Dropbox',
  files: dropbox.files,
  ready: async () => true,
  wake: async () => true,
  explain: explainDropbox,
  leave: () => dropbox.signOut(),
});

type Saved = FileSystemDirectoryHandle | { dropbox: string };

/** Keeps the library in step with a shared folder. One for the whole app, see "folderSync". */
export class FolderSync extends Connection {
  #home: Home | null = null;
  #changed = new Set<() => void>();
  #signedOut = false;
  #openDropbox: (token: string) => Dropbox;

  constructor(openDropbox = (token: string) => new Dropbox(DROPBOX_KEY ?? '', token)) {
    super();
    this.#openDropbox = openDropbox;
  }

  /** Where the library is shared. Null when it isn't. */
  get place() { return this.#home?.place ?? null; }
  /** Dropbox won't let us in until someone signs in again. */
  get signedOut() { return this.#signedOut; }

  /** Calls back when something arrived from another device. */
  onChange = (react: () => void) => {
    this.#changed.add(react);
    return () => { this.#changed.delete(react); };
  };

  /** Picks up the folder chosen last time. */
  async start() {
    if (!this.#home) {
      const saved = await localforage.getItem<Saved>(FOLDER_KEY);
      if (saved) this.#home = 'dropbox' in saved ? inDropbox(this.#openDropbox(saved.dropbox)) : onThisComputer(saved);
    }
    await this.run();
  }

  async #connect(home: Home, saved: Saved) {
    await this.finished();
    this.#home = home;
    // Forgetting it means choosing it again next time, which is no reason not to sync now.
    await localforage.setItem(FOLDER_KEY, saved).catch(err => console.error('Couldn’t remember the folder:', err));
    await this.run();
  }

  connect = (folder: FileSystemDirectoryHandle) => this.#connect(onThisComputer(folder), folder);
  connectDropbox = (dropbox: Dropbox) => this.#connect(inDropbox(dropbox), { dropbox: dropbox.refreshToken });

  /** Asks to be let back in. Has to come from a click. */
  async wake() {
    if (this.#home && await this.#home.wake()) await this.run();
  }

  async disconnect() {
    await this.finished();
    await this.#home?.leave().catch(err => console.warn('Couldn’t sign out:', err));
    this.#home = null;
    await localforage.removeItem(FOLDER_KEY);
    this.set({ status: 'off' });
  }

  protected async work() {
    const home = this.#home;
    if (!home) return;
    const folder = home.name;
    this.#signedOut = false;
    try {
      if (!(await home.ready())) return this.set({ status: 'asleep', folder });
      this.set({ status: 'syncing', folder });
      let device = await localforage.getItem<string>(DEVICE_KEY);
      if (!device) {
        device = crypto.randomUUID().slice(0, 8);
        await localforage.setItem(DEVICE_KEY, device);
      }
      const id = device;
      const summary = await oneTabAtATime('bide-sync', () => syncWith(home.files, id));
      this.set({ status: 'on', folder, at: Date.now(), waiting: summary?.booksWaiting });
      if (summary?.changed) {
        this.#changed.forEach(react => react());
        tellOtherTabs();
      }
    } catch (err) {
      console.error('Couldn’t sync:', err);
      this.#signedOut = err instanceof SignedOut;
      this.set({ status: 'trouble', folder, message: isFull(err) ? 'There’s no room left for everything in your library. Delete a few books, then sync again.' : home.explain(err) });
    }
  }
}

export const folderSync = new FolderSync();
