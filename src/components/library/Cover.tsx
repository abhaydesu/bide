import { useState, type ReactNode } from 'react';
import { describeBook } from '../../lib/books';
import type { BookMetadata } from '../../lib/storage';

const PAPERS = [
  { paper: '#2f6455', ink: '#f6edd8', a: '#1d463b', b: '#7fb0bd', c: '#f2bd45' },
  { paper: '#1f3464', ink: '#f6edd8', a: '#35619c', b: '#4d7fb8', c: '#f2cf7c' },
  { paper: '#f1e3bf', ink: '#2c4a35', a: '#5d8a4c', b: '#b9694c', c: '#e4573d' },
  { paper: '#df7440', ink: '#fdf0d9', a: '#cb5b30', b: '#2f5a72', c: '#f2cf7c' },
  { paper: '#eab8ae', ink: '#5b2030', a: '#c8523f', b: '#5b2030', c: '#fbf4e6' },
  { paper: '#3f93a0', ink: '#fdf3dc', a: '#2f7683', b: '#f0d79c', c: '#e4573d' },
];
type Colors = (typeof PAPERS)[number];

// Drawn in a 200 by 180 box, like the covers on the landing page's shelf.
const ART: ((k: Colors) => ReactNode)[] = [
  k => (
    <>
      <circle cx="140" cy="54" r="24" fill={k.c} />
      <path d="M0 180 V122 Q50 74 104 116 T200 104 V180Z" fill={k.a} />
      <path d="M0 180 V150 Q64 116 122 146 T200 138 V180Z" fill={k.b} />
    </>
  ),
  k => (
    <>
      <circle cx="100" cy="60" r="34" fill={k.c} />
      <path d="M0 106 q25 -18 50 0 t50 0 t50 0 t50 0 V180 H0Z" fill={k.a} />
      <path d="M0 138 q25 -16 50 0 t50 0 t50 0 t50 0 V180 H0Z" fill={k.b} />
    </>
  ),
  k => (
    <>
      {[86, 64, 42, 20].map((r, i) => <circle key={r} cx="100" cy="94" r={r} fill={[k.a, k.c, k.b, k.paper][i]} />)}
    </>
  ),
  k => (
    <>
      <path d="M24 180 V100 a76 76 0 0 1 152 0 V180Z" fill={k.a} />
      <path d="M50 180 V104 a50 50 0 0 1 100 0 V180Z" fill={k.b} />
      <path d="M76 180 V108 a24 24 0 0 1 48 0 V180Z" fill={k.c} />
    </>
  ),
  k => (
    <>
      <path d="M100 180 V34" stroke={k.a} strokeWidth="6" strokeLinecap="round" />
      {[52, 88, 124].map((y, i) => (
        <g key={y} fill={i % 2 ? k.c : k.b}>
          <path d={`M100 ${y + 26} C62 ${y + 24} 40 ${y + 2} 38 ${y - 18} C74 ${y - 16} 98 ${y} 100 ${y + 26}Z`} />
          <path d={`M100 ${y + 26} C138 ${y + 24} 160 ${y + 2} 162 ${y - 18} C126 ${y - 16} 102 ${y} 100 ${y + 26}Z`} />
        </g>
      ))}
    </>
  ),
];

function hash(text: string) {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** A book's own cover, or a drawn one that always comes out the same for that book. */
export function Cover({ book, className = '' }: { book: BookMetadata; className?: string }) {
  // Covers come in all shapes. Knowing this one's means it never has to be cropped.
  const [shape, setShape] = useState(2 / 3);
  if (book.coverImage) {
    return (
      <span className={`lib-cover ${className}`} style={{ ['--shape' as string]: shape }}>
        <img src={book.coverImage} alt="" decoding="async" onLoad={e => setShape(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
      </span>
    );
  }
  const { title, author } = describeBook(book);
  const h = hash(book.id);
  const colors = PAPERS[h % PAPERS.length];
  return (
    <span className={`lib-cover ${className}`} aria-hidden>
      <span className="lib-cover-drawn" style={{ backgroundColor: colors.paper, color: colors.ink }}>
        <strong>{title}</strong>
        {author && <small>{author}</small>}
        <svg viewBox="0 0 200 180">{ART[(h >>> 4) % ART.length](colors)}</svg>
      </span>
    </span>
  );
}
