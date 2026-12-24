import type { BookArchive } from '../../lib/epub-archive';

export interface TocItem {
  id?: number;
  label: string;
  href?: string;
  subitems?: TocItem[] | null;
}

export interface Section {
  id: string | number;
  linear?: string;
  size: number;
  cfi?: string;
  /** The address of the page, ready to show. */
  load?: () => Promise<string> | string;
  /** The page's text without its pictures and styles. Comics have none. */
  createDocument?: () => Promise<Document> | Document;
}

type Text = string | Record<string, string>;

export interface BookDescription {
  title?: Text;
  author?: (string | { name: Text }) | (string | { name: Text })[];
  language?: string | string[];
}

type Destination = { index: number; anchor?: (doc: Document) => Element | null } | null | undefined;

/** What every format looks like once it's open. */
export interface FoliateBook {
  metadata: BookDescription;
  rendition?: { layout?: string };
  toc?: TocItem[] | null;
  sections: Section[];
  dir?: string;
  transformTarget?: EventTarget;
  resolveHref(href: string): Destination | Promise<Destination>;
  getCover(): Promise<Blob | null | undefined> | null;
  destroy?(): void;
}

export class EPUB implements FoliateBook {
  constructor(archive: BookArchive);
  init(): Promise<this>;
  metadata: BookDescription;
  rendition?: { layout?: string };
  toc?: TocItem[] | null;
  sections: Section[];
  dir?: string;
  transformTarget: EventTarget;
  resolveHref(href: string): Destination;
  getCover(): Promise<Blob | null>;
  destroy(): void;
}
