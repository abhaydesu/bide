/** Titles that software fills in by itself, which say nothing about the document. */
const JUNK = /^((untitled|document|presentation|slides?|title|powerpoint presentation)[\s\d_-]*|microsoft (word|powerpoint|excel)\b.*)$/i;
const FILE_NAME = /\.(pdf|docx?|pptx?|xlsx?|dvi|tex|indd|qxd|rtf|txt|ps|pages|odt)$/i;
const LONGEST = 160;

/** A PDF's own title, if it looks like a person wrote it. */
export function usableTitle(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const title = raw.replace(/\s+/g, ' ').trim();
  if (!title || title.length > LONGEST || JUNK.test(title) || FILE_NAME.test(title)) return undefined;
  return title;
}

interface TextPiece {
  str: string;
  /** PDF text matrix: [scaleX, skewY, skewX, scaleY, x, y]. */
  transform: number[];
}

/** The largest type on the first page, which is nearly always the title. */
export function titleFromFirstPage(pieces: TextPiece[]): string | undefined {
  const upright = pieces.filter(p => p.str.trim() && Math.abs(p.transform[1]) < 0.01);
  const size = (p: TextPiece) => Math.round(p.transform[3] * 2) / 2;
  const sizes = [...new Set(upright.map(size))].sort((a, b) => b - a);
  if (sizes.length < 2) return undefined;
  return usableTitle(upright.filter(p => size(p) === sizes[0]).map(p => p.str).join(' '));
}
