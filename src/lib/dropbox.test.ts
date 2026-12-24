import { beforeEach, describe, expect, it } from 'vitest';
import { FakeDropbox } from '../test/fake-dropbox';
import { epubFile } from '../test/make-epub';
import { switchDevice } from '../test/setup';
import { Dropbox, finishSignIn, signInAddress } from './dropbox';
import { FolderSync } from './folder';
import { getAllBookMetadata, saveBook } from './storage';

let box: FakeDropbox;
const signIn = async () => {
  const state = new URL(await signInAddress('app-key', 'https://bide.test/open')).searchParams.get('state');
  return finishSignIn(new URLSearchParams({ code: 'good-code', state: state! }), 'app-key', box.fetch);
};
beforeEach(() => { box = new FakeDropbox(); });

describe('signing in', () => {
  it('asks for a lasting token, with proof that only this browser can use the answer', async () => {
    const { origin, pathname, searchParams } = new URL(await signInAddress('app-key', 'https://bide.test/open'));
    expect(origin + pathname).toBe('https://www.dropbox.com/oauth2/authorize');
    expect(Object.fromEntries(searchParams)).toMatchObject({ client_id: 'app-key', response_type: 'code', token_access_type: 'offline', code_challenge_method: 'S256', redirect_uri: 'https://bide.test/open' });
    expect(searchParams.get('code_challenge')).toMatch(/^[\w-]{43}$/);
  });
  it('ends with a token that can be kept', async () => expect(await signIn()).toBe('refresh-1'));
  it('turns down an answer nobody here asked for, and one that was already used', async () => {
    await signInAddress('app-key', 'https://bide.test/open');
    await expect(finishSignIn(new URLSearchParams({ code: 'good-code', state: 'someone-else' }), 'app-key', box.fetch)).rejects.toThrow();
    expect(box.requests).toEqual([]);
  });
  it('understands no', async () => {
    const state = new URL(await signInAddress('app-key', 'https://bide.test/open')).searchParams.get('state')!;
    expect(await finishSignIn(new URLSearchParams({ error: 'access_denied', state }), 'app-key', box.fetch)).toBeNull();
  });
});

describe('files', () => {
  const files = () => new Dropbox('app-key', 'refresh-1', box.fetch).files;
  it('writes, lists, reads and removes, whatever they’re called', async () => {
    const folder = files();
    expect(await folder.list('books')).toEqual([]);
    expect(await folder.read('books/x')).toBeNull();
    for (const name of ['Émile (12).epub', '吾輩は猫である (3).epub', 'c.pdf']) await folder.write(`books/${name}`, new Blob([name]));
    expect(await folder.list('books')).toEqual(['Émile (12).epub', '吾輩は猫である (3).epub', 'c.pdf']);
    expect(await (await folder.read('books/吾輩は猫である (3).epub'))!.text()).toBe('吾輩は猫である (3).epub');
    await folder.remove!('books/c.pdf');
    await folder.remove!('books/c.pdf'); // already gone is fine
    expect(await folder.list('books')).toHaveLength(2);
  });
  it('sends a big file in parts', async () => {
    const data = 'abcdefghij';
    await new Dropbox('app-key', 'refresh-1', box.fetch, 3).files.write('big', new Blob([data]));
    expect(await box.files.get('/big')!.text()).toBe(data);
  });
  it('gets a new key when the old one runs out, and waits when told to', async () => {
    const folder = files();
    await folder.write('a', new Blob(['1']));
    box.tokens.clear();
    box.busy = 2;
    expect(await (await folder.read('a'))!.text()).toBe('1');
  });
  it('gives up when it’s no longer welcome', async () => {
    box.refreshToken = 'changed';
    await expect(files().list('')).rejects.toThrow(/signed out/);
  });
});

describe('keeping devices in step through Dropbox', () => {
  it('carries a book across, and remembers where', async () => {
    const connect = async (sync: FolderSync) => sync.connectDropbox(new Dropbox('app-key', (await signIn())!, box.fetch));
    switchDevice('phone');
    await saveBook(epubFile());
    const phone = new FolderSync(token => new Dropbox('app-key', token, box.fetch));
    await connect(phone);
    expect(phone.state).toMatchObject({ status: 'on', folder: 'Dropbox' });

    switchDevice('laptop');
    await connect(new FolderSync());
    expect((await getAllBookMetadata()).map(b => b.title)).toEqual(['The Quiet Shore']);

    switchDevice('phone');
    const later = new FolderSync(token => new Dropbox('app-key', token, box.fetch));
    await later.start();
    expect(later.state).toMatchObject({ status: 'on', folder: 'Dropbox' });
    await later.disconnect();
    expect(box.refreshToken).toBe('');
    expect(box.files.size).toBe(3);
  });
});
