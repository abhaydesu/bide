import type { SyncFolder } from './sync';

// Choosing folders is in Chrome and Edge on computers. TypeScript doesn't know these parts yet.
declare global {
  interface Window {
    showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite'; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
    requestPermission: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
  }
}

const WRITE = { mode: 'readwrite' } as const;

export const canChooseFolders = () => typeof window.showDirectoryPicker === 'function';
export const mayUse = async (folder: FileSystemDirectoryHandle) => (await folder.queryPermission(WRITE)) === 'granted';

/** Shows the browser's folder picker. Null when it's closed again. Has to come from a click. */
export async function chooseFolder(id: string): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await window.showDirectoryPicker!({ id, mode: 'readwrite' });
  } catch (err) {
    if ((err as DOMException).name !== 'AbortError') console.error('Couldn’t open the folder:', err);
    return null;
  }
}

/** Has to come from a click. */
export const askToUse = async (folder: FileSystemDirectoryHandle) => (await folder.requestPermission(WRITE)) === 'granted';

const isMissing = (err: unknown) => (err as DOMException)?.name === 'NotFoundError';

/** Lets the rest of bide work on a folder on this computer. */
export function folderFrom(root: FileSystemDirectoryHandle): SyncFolder {
  const locate = async (path: string, create = false) => {
    const parts = path.split('/');
    const name = parts.pop()!;
    let directory = root;
    for (const part of parts) directory = await directory.getDirectoryHandle(part, { create });
    return { directory, name };
  };
  return {
    list: async path => {
      const names: string[] = [];
      try {
        const directory = path ? await root.getDirectoryHandle(path) : root;
        for await (const [name, handle] of directory.entries()) if (handle.kind === 'file') names.push(name);
      } catch (err) {
        if (!path || !isMissing(err)) throw err; // "books" may not be there yet, but the folder itself has to be
      }
      return names;
    },
    read: async path => {
      try {
        const { directory, name } = await locate(path);
        return await (await directory.getFileHandle(name)).getFile();
      } catch (err) {
        if (isMissing(err)) return null;
        throw err;
      }
    },
    write: async (path, data) => {
      const { directory, name } = await locate(path, true);
      // The browser writes to a temporary file, and only replaces the real one once everything's there.
      const writer = await (await directory.getFileHandle(name, { create: true })).createWritable();
      try {
        await writer.write(data);
        await writer.close();
      } catch (err) {
        await writer.abort().catch(() => {});
        throw err;
      }
    },
    remove: async path => {
      const { directory, name } = await locate(path);
      await directory.removeEntry(name);
    },
  };
}

export const explainFolder = (err: unknown) => {
  const name = (err as DOMException)?.name;
  if (name === 'NotFoundError') return 'The folder isn’t there anymore. Choose it again if it moved.';
  if (name === 'QuotaExceededError') return 'There’s no room left on this disk.';
  return 'The folder couldn’t be read. Bide will try again the next time you open it.';
};
