import type { FoliateBook } from './epub.js';

export function isMOBI(file: Blob): Promise<boolean>;
export class MOBI {
  constructor(tools: { unzlib: (data: Uint8Array) => Promise<Uint8Array> });
  open(file: Blob): Promise<FoliateBook>;
}
