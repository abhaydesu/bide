import type { ReactNode } from 'react';

interface Classic {
  id: number; // Project Gutenberg ebook number
  title: string;
  author: string;
  paper: string;
  ink: string;
  art: ReactNode; // drawn in a 200 by 180 box
}

const CLASSICS: Classic[] = [
  {
    id: 205, title: 'Walden', author: 'Henry David Thoreau', paper: '#2f6455', ink: '#f6edd8',
    art: (
      <>
        <circle cx="146" cy="44" r="20" fill="#f2bd45" />
        <path d="M0 108 L26 52 L52 108Z M34 108 L68 30 L102 108Z M88 108 L112 62 L136 108Z" fill="#1d463b" />
        <rect y="108" width="200" height="72" fill="#7fb0bd" />
        <path d="M34 108 L68 164 L102 108Z M0 108 L26 146 L52 108Z M88 108 L112 140 L136 108Z" fill="#5b909d" />
        <path d="M128 122h36M136 134h20M142 146h8" stroke="#f2bd45" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 2701, title: 'Moby Dick', author: 'Herman Melville', paper: '#1f3464', ink: '#f6edd8',
    art: (
      <>
        <path d="M100 150 C96 112 92 92 70 78 C48 66 30 66 18 44 C46 38 78 44 100 70 C122 44 154 38 182 44 C170 66 152 66 130 78 C108 92 104 112 100 150Z" fill="#f6edd8" />
        <path d="M0 132 q25 -18 50 0 t50 0 t50 0 t50 0 V180 H0Z" fill="#4d7fb8" />
        <path d="M0 154 q25 -14 50 0 t50 0 t50 0 t50 0 V180 H0Z" fill="#35619c" />
      </>
    ),
  },
  {
    id: 113, title: 'The Secret Garden', author: 'Frances Hodgson Burnett', paper: '#f1e3bf', ink: '#2c4a35',
    art: (
      <>
        <path d="M0 40 H200 V180 H0Z" fill="#b9694c" />
        <path d="M60 180 V96 a40 40 0 0 1 80 0 V180Z" fill="#2c4a35" />
        <path d="M100 58 V180" stroke="#f1e3bf" strokeWidth="2" />
        <circle cx="109" cy="126" r="4" fill="#f2bd45" />
        <g fill="#5d8a4c">
          {[[8, 34], [34, 44], [62, 32], [92, 40], [122, 30], [150, 42], [178, 32], [198, 46], [16, 66], [42, 74], [172, 68], [190, 88], [8, 98], [30, 110]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="17" />)}
        </g>
        <g fill="#f4b6ab">
          {[[22, 42], [74, 36], [140, 34], [184, 56], [14, 84], [44, 62], [164, 48]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" />)}
        </g>
      </>
    ),
  },
  {
    id: 84, title: 'Frankenstein', author: 'Mary Shelley', paper: '#2b2a3f', ink: '#f4e3a6',
    art: (
      <>
        <path d="M0 180 L48 112 L78 140 L124 84 L166 136 L200 106 V180Z" fill="#474666" />
        <path d="M116 0 L78 74 H106 L84 134 L142 56 H112 L140 0Z" fill="#f2bd45" />
      </>
    ),
  },
  {
    id: 1342, title: 'Pride and Prejudice', author: 'Jane Austen', paper: '#eab8ae', ink: '#5b2030',
    art: (
      <>
        <ellipse cx="66" cy="92" rx="50" ry="66" fill="#5b2030" />
        <ellipse cx="134" cy="92" rx="50" ry="66" fill="#c8523f" style={{ mixBlendMode: 'multiply' }} />
        <ellipse cx="66" cy="92" rx="42" ry="58" fill="none" stroke="#eab8ae" strokeWidth="1.5" />
        <ellipse cx="134" cy="92" rx="42" ry="58" fill="none" stroke="#eab8ae" strokeWidth="1.5" />
      </>
    ),
  },
  {
    id: 35, title: 'The Time Machine', author: 'H. G. Wells', paper: '#df7440', ink: '#fdf0d9',
    art: (
      <>
        {[88, 70, 52, 34, 16].map((r, i) => <circle key={r} cx="100" cy="92" r={r} fill={['#cb5b30', '#e9a04f', '#2f5a72', '#f2cf7c', '#cb5b30'][i]} />)}
        <path d="M100 92 V22 M100 92 L146 118" stroke="#fdf0d9" strokeWidth="6" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 120, title: 'Treasure Island', author: 'Robert Louis Stevenson', paper: '#3f93a0', ink: '#fdf3dc',
    art: (
      <>
        <path d="M22 116 C14 76 54 62 78 44 C108 22 162 34 176 74 C190 112 166 150 122 156 C78 162 30 154 22 116Z" fill="#f0d79c" />
        <path d="M44 112 C42 86 68 80 86 64 C108 46 146 56 154 82 C160 108 142 130 114 134 C84 138 48 136 44 112Z" fill="#7da45c" />
        <path d="M50 126 C74 116 78 98 98 102 S116 88 122 84" stroke="#fdf3dc" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" fill="none" />
        <path d="M122 66 l18 18 M140 66 l-18 18" stroke="#c9382a" strokeWidth="7" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 345, title: 'Dracula', author: 'Bram Stoker', paper: '#8f2430', ink: '#f7e3cf',
    art: (
      <>
        <circle cx="100" cy="78" r="62" fill="#f0b489" />
        <path d="M0 180 V150 L40 134 L58 142 V92 L68 72 L78 92 V112 H92 V68 L104 40 L116 68 V112 H130 V98 L138 82 L146 98 V142 L168 136 L200 152 V180Z" fill="#2b1420" />
        <path d="M100 84h8v14h-8Z M65 102h6v11h-6Z" fill="#f2bd45" />
      </>
    ),
  },
];

/** Classics that are free to download, for someone who arrives without a book. */
export function Shelf() {
  return (
    <ul className="l-shelf" data-arrive="shelf" tabIndex={0} aria-label="Free classics">
      {CLASSICS.map(b => (
        <li key={b.id}>
          <a href={`https://www.gutenberg.org/ebooks/${b.id}`} target="_blank" rel="noreferrer" aria-label={`${b.title} by ${b.author}, on Project Gutenberg`}>
            <span className="l-cover" style={{ backgroundColor: b.paper, color: b.ink }}>
              <strong>{b.title}</strong>
              <small>{b.author}</small>
              <svg viewBox="0 0 200 180" preserveAspectRatio="xMidYMax slice" aria-hidden>{b.art}</svg>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
