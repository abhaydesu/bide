import { useSyncExternalStore } from 'react';
import { folderSync } from '../../lib/folder';

export const useFolderSync = () => useSyncExternalStore(folderSync.subscribe, () => folderSync.state);
