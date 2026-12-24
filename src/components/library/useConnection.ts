import { useSyncExternalStore } from 'react';
import type { Connection } from '../../lib/connection';

/** How it's going with a folder, Dropbox or Readwise, as it changes. */
export const useConnection = (connection: Connection) => useSyncExternalStore(connection.subscribe, () => connection.state);
