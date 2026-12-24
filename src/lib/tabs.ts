/** Lets tabs that show the library know when another one changed it. */
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('bide-library') : null;
/** Importing a shelf of books is many changes. One word about them all is enough. */
const SETTLE = 250;
let timer: ReturnType<typeof setTimeout> | undefined;

export function tellOtherTabs(): void {
  if (!channel) return;
  clearTimeout(timer);
  timer = setTimeout(() => channel.postMessage('changed'), SETTLE);
}

/** Calls back when another tab changed something. Returns a way to stop. */
export function onOtherTabs(react: () => void): () => void {
  channel?.addEventListener('message', react);
  return () => channel?.removeEventListener('message', react);
}
