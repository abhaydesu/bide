import type { BookArchive } from '../../lib/epub-archive';

export interface TocItem {
  id?: number;
  label: string;
  href?: string;
  subitems?: TocItem[] | null;
}

export interface Section {
  id: string;
  linear?: string;
  size: number;
  cfi: string;
  createDocument: () => Promise<Document>;
}

type Text = string | Record<string, string>;

export interface EpubMetadata {
  title?: Text;
  author?: (string | { name: Text }) | (string | { name: Text })[];
  language?: string | string[];
}

export class EPUB {
  constructor(archive: BookArchive);
  init(): Promise<this>;
  metadata: EpubMetadata;
  rendition?: { layout?: string };
  toc?: TocItem[] | null;
  sections: Section[];
  dir?: string;
  transformTarget: EventTarget;
  getCover(): Promise<Blob | null>;
  destroy(): void;
}
