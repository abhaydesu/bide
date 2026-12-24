import { useState } from 'react';
import { Cloud, Folder } from '../common/icons';
import { plural } from '../../lib/books';
import { DROPBOX_KEY, signInAddress } from '../../lib/dropbox';
import { folderSync } from '../../lib/folder';
import { canChooseFolders, chooseFolder } from '../../lib/local-folder';
import { ConnectionRow } from './ConnectionRow';
import { useConnection } from './useConnection';

/** Keeps the library in Dropbox, or in a folder that iCloud Drive or Google Drive carries between computers. */
export function FolderSyncOption() {
  const sync = useConnection(folderSync);
  const [error, setError] = useState('');

  const choose = async () => {
    const folder = await chooseFolder('bide-sync');
    if (folder) await folderSync.connect(folder);
  };
  const signIn = async () => {
    try {
      location.assign(await signInAddress(DROPBOX_KEY!, `${location.origin}/sync/dropbox`));
    } catch (err) {
      console.error('Couldn’t start signing in:', err);
      setError('Couldn’t open Dropbox. Try again in a moment.');
    }
  };

  if (sync.status !== 'off') {
    const { place } = folderSync;
    return (
      <ConnectionRow
        icon={place === 'dropbox' ? Cloud : Folder}
        title={place === 'dropbox' ? 'In sync through Dropbox' : `In sync with “${sync.folder}”`}
        state={sync}
        detail={'waiting' in sync && sync.waiting ? `${plural(sync.waiting, 'book')} still on the way.` : undefined}
        fix={place === 'folder' ? { label: 'Choose folder', run: choose }
          : folderSync.signedOut ? { label: 'Sign in again', run: signIn } : { label: 'Try again', run: () => void folderSync.run() }}
        onWake={() => folderSync.wake()}
        onRun={() => folderSync.run()}
        stop="Stop syncing"
        onStop={() => folderSync.disconnect()}
      />
    );
  }
  return (
    <>
      {DROPBOX_KEY && (
        <button type="button" onClick={signIn}>
          <Cloud size={20} />
          <span><strong>Sync through Dropbox</strong>On any device, phones too. Bide gets a folder of its own and can’t see your other files.</span>
        </button>
      )}
      {canChooseFolders() && (
        <button type="button" onClick={choose}>
          <Folder size={20} />
          <span><strong>Keep a folder in sync</strong>Choose one in iCloud Drive, Dropbox or Google Drive, then choose it again in bide on your other computers.</span>
        </button>
      )}
      {!DROPBOX_KEY && !canChooseFolders() && <p className="lib-sync-note">In Chrome or Edge on a computer, bide can also keep a folder in sync for you.</p>}
      {error && <p role="alert" className="lib-error">{error}</p>}
    </>
  );
}
