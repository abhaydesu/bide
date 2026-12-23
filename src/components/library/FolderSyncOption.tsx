import { Folder } from '../common/icons';
import { plural, timeAgo } from '../../lib/books';
import { canSyncFolders, folderSync } from '../../lib/folder';
import { useFolderSync } from './useFolderSync';

/** Keeps the library in a folder that iCloud Drive, Dropbox or Google Drive carries between computers. */
export function FolderSyncOption() {
  const sync = useFolderSync();

  const choose = async () => {
    try {
      await folderSync.connect(await window.showDirectoryPicker!({ id: 'bide-sync', mode: 'readwrite' }));
    } catch (err) {
      if ((err as DOMException).name !== 'AbortError') console.error('Couldn’t open the folder:', err);
    }
  };

  if (!canSyncFolders()) {
    return <p className="lib-sync-note">In Chrome or Edge on a computer, bide can also keep a folder in sync for you.</p>;
  }
  if (sync.status === 'off') {
    return (
      <button type="button" onClick={choose}>
        <Folder size={20} />
        <span><strong>Keep a folder in sync</strong>Choose one in iCloud Drive, Dropbox or Google Drive, then choose it again in bide on your other computers.</span>
      </button>
    );
  }
  const status = {
    asleep: 'Your browser wants you to allow this folder again.',
    syncing: 'Syncing…',
    on: `Up to date${'at' in sync && sync.at ? `, checked ${timeAgo(sync.at)}` : ''}.${'waiting' in sync && sync.waiting ? ` ${plural(sync.waiting, 'book')} still on the way.` : ''}`,
    trouble: 'message' in sync ? sync.message : '',
  }[sync.status];
  return (
    <div className="lib-sync" data-status={sync.status}>
      <Folder size={20} />
      <div>
        <strong>In sync with “{sync.folder}”</strong>
        <p role="status">{status}</p>
        <div>
          {sync.status === 'asleep' && <button type="button" className="l-btn-quiet" onClick={() => folderSync.wake()}>Allow</button>}
          {sync.status === 'trouble' && <button type="button" className="l-btn-quiet" onClick={choose}>Choose folder</button>}
          {(sync.status === 'on' || sync.status === 'syncing') && <button type="button" className="l-btn-quiet" disabled={sync.status === 'syncing'} onClick={() => folderSync.run()}>Sync now</button>}
          <button type="button" className="l-btn-quiet" onClick={() => folderSync.disconnect()}>Stop syncing</button>
        </div>
      </div>
    </div>
  );
}
