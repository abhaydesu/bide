import { folderSync } from './folder';
import { notesFolder } from './notes-folder';
import { readwise } from './readwise';

/** The library first, so notes from other devices go on to the other two as well. */
async function all(how: 'start' | 'run') {
  await folderSync[how]();
  await Promise.all([notesFolder[how](), readwise[how]()]);
}

/** Picks up whatever was connected last time. */
export const startConnections = () => all('start');
/** Brings everything outside bide up to date. */
export const runConnections = () => all('run');
