import { beforeEach, describe, expect, it } from 'vitest';
import { switchDevice } from '../test/setup';
import { FakeDirectory } from '../test/fake-directory';
import { epubFile } from '../test/make-epub';
import { FolderSync } from './folder';
import { getAllBookMetadata, saveBook } from './storage';

const shared = () => new FakeDirectory('Bide');
const connect = async (sync: FolderSync, folder: FakeDirectory) => sync.connect(folder as unknown as FileSystemDirectoryHandle);

describe('FolderSync', () => {
  let folder: FakeDirectory;
  beforeEach(() => { folder = shared(); });

  it('is off until a folder is chosen', async () => {
    const sync = new FolderSync();
    await sync.start();
    expect(sync.state).toEqual({ status: 'off' });
  });

  it('carries a book from one device to another', async () => {
    switchDevice('laptop');
    await saveBook(epubFile());
    const laptop = new FolderSync();
    await connect(laptop, folder);
    expect(laptop.state).toMatchObject({ status: 'on', folder: 'Bide' });

    switchDevice('desktop');
    const desktop = new FolderSync();
    let changes = 0;
    desktop.onChange(() => { changes++; });
    await connect(desktop, folder);
    expect((await getAllBookMetadata()).map(b => b.title)).toEqual(['The Quiet Shore']);
    expect(changes).toBe(1);
  });

  it('remembers the folder the next time the app opens', async () => {
    await connect(new FolderSync(), folder);
    const later = new FolderSync();
    await later.start();
    expect(later.state).toMatchObject({ status: 'on', folder: 'Bide' });
  });

  it('asks again when the browser wants permission, and picks up where it left off', async () => {
    await connect(new FolderSync(), folder);
    folder.permission = 'prompt';
    const later = new FolderSync();
    await later.start();
    expect(later.state).toMatchObject({ status: 'asleep', folder: 'Bide' });
    await later.wake();
    expect(later.state.status).toBe('on');
  });

  it('asks for permission when a folder is chosen without it', async () => {
    folder.permission = 'denied';
    const sync = new FolderSync();
    await connect(sync, folder);
    expect(sync.state).toEqual({ status: 'asleep', folder: 'Bide' });
  });

  it('says so when a chosen folder can’t be used at all', async () => {
    folder.queryPermission = () => { throw new TypeError('Not supported'); };
    const sync = new FolderSync();
    await connect(sync, folder);
    expect(sync.state).toMatchObject({ status: 'trouble', folder: 'Bide' });
  });

  it('says so when the folder has gone, and keeps the library', async () => {
    await saveBook(epubFile());
    const sync = new FolderSync();
    await connect(sync, folder);
    folder.gone = true;
    await sync.run();
    expect(sync.state).toMatchObject({ status: 'trouble', folder: 'Bide' });
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('stops without touching the folder or the library', async () => {
    await saveBook(epubFile());
    const sync = new FolderSync();
    await connect(sync, folder);
    const files = [...folder.files.keys()];
    await sync.disconnect();
    expect(sync.state).toEqual({ status: 'off' });
    expect([...folder.files.keys()]).toEqual(files);
    const later = new FolderSync();
    await later.start();
    expect(later.state.status).toBe('off');
  });

  it('only leaves finished files behind', async () => {
    await saveBook(epubFile());
    folder.failWrites = true;
    const sync = new FolderSync();
    await connect(sync, folder);
    expect(sync.state.status).toBe('trouble');
    expect(folder.files.size).toBe(0);
  });
});
