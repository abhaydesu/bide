/** Languages written from right to left. The writing itself, when it's named ("az-Arab"), says so too. */
const RIGHT_TO_LEFT = /^(ar|arc|ckb|dv|fa|he|iw|ks|ps|sd|syr|ug|ur|yi)\b|-(arab|hebr|syrc|thaa)\b/i;

/** Whether the next page is on the left. Books say so themselves. For ones that don't, the language is a good guess. */
export function readsRightToLeft({ dir, language }: { dir?: string | null; language?: string | string[] }): boolean {
  if (dir === 'rtl' || dir === 'ltr') return dir === 'rtl';
  return RIGHT_TO_LEFT.test([language ?? ''].flat()[0] ?? '');
}
