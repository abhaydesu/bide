/* oxlint-disable react/only-export-components -- every icon is a component, made by icon() */
import type { SVGProps } from 'react';
import { bend, chevron, polygon, squircle } from './icon-shapes';

/** One icon, in layers. Each is an SVG path. */
interface Glyph {
  /** The body, tinted. Always a closed shape. */
  body?: string;
  /** Lines on or around it, at full strength. */
  line?: string;
  /** Lines that matter less, lighter. */
  faint?: string;
}

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}
export type Icon = (props: IconProps) => React.JSX.Element;

/**
 * bide's icons: soft two-pixel lines over a tinted body, after the Duo set in Interract, with the ones a reader
 * needs drawn to match. They say nothing to screen readers, so whatever holds one has to have a name.
 */
const icon = ({ body, line, faint }: Glyph): Icon => function DuoIcon({ size = 20, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {body && <path className="i-body" d={body} />}
      {faint && <path className="i-faint" d={faint} />}
      {line && <path d={line} />}
    </svg>
  );
};

const CIRCLE = 'M12 2.75a9.25 9.25 0 1 1 0 18.5a9.25 9.25 0 1 1 0-18.5z';
const SQUARE = squircle(3, 3, 18, 18, 4.5);
const PAGE = 'M7 3h5.2a3 3 0 0 1 2.1.9l4.8 4.8a3 3 0 0 1 .9 2.1v6.7a3.5 3.5 0 0 1-3.5 3.5H7a3.5 3.5 0 0 1-3.5-3.5v-11A3.5 3.5 0 0 1 7 3z';
const FOLD = 'M13 3.25V7a2 2 0 0 0 2 2h4.75';
const FOLDER = 'M3 7.5A3.5 3.5 0 0 1 6.5 4h2.6a2.5 2.5 0 0 1 2 1l.8 1.1a2.5 2.5 0 0 0 2 1h3.6a3.5 3.5 0 0 1 3.5 3.5v6.4a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17z';
/** A closed book, its spine on the left and the edges of its pages along the bottom. */
const BOOK = 'M8 3h9a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7.25A3.25 3.25 0 0 1 4 17.75V7a4 4 0 0 1 4-4z';
const PAGES = 'M4 17.75a3.25 3.25 0 0 1 3.25-3.25H20';
const ACROSS = 'M4 6.5h16M4 12h16M4 17.5h16';

// ── Arrows and signs ───────────────────────────────────────
export const ArrowRight = icon({ faint: 'M3.75 12h16', line: chevron(18, 12, 6, 5.5, 'right') });
export const ArrowLeft = icon({ faint: 'M20.25 12h-16', line: chevron(6, 12, 6, 5.5, 'left') });
export const ChevronRight = icon({ line: chevron(12.3, 12, 5.5, 5, 'right') });
export const ChevronLeft = icon({ line: chevron(11.7, 12, 5.5, 5, 'left') });
export const ChevronDown = icon({ line: chevron(12, 12.3, 5.5, 5, 'down') });
export const Undo2 = icon({ faint: 'M5.5 9h9a5.5 5.5 0 0 1 0 11h-4', line: chevron(7.25, 9, 4.25, 4, 'left') });
export const Plus = icon({ line: 'M12 5v14M5 12h14' });
export const Minus = icon({ line: 'M5 12h14' });
export const Check = icon({ line: bend([[5, 12.75], [9.75, 17.25], [19, 7.25]], 0.9) });
export const X = icon({ line: 'M6.5 6.5l11 11M17.5 6.5l-11 11' });
const Dots = icon({ line: 'M5.5 12h.01M12 12h.01M18.5 12h.01' });
export const Ellipsis: Icon = props => <Dots strokeWidth={3} {...props} />;
export const Loader = icon({ faint: CIRCLE, line: 'M12 2.75a9.25 9.25 0 0 1 9.25 9.25' });
export const Shuffle = icon({
  line: `M3.5 17h2.4a4 4 0 0 0 3.3-1.75l4.6-6.5A4 4 0 0 1 17.1 7h2.6${chevron(18.75, 7, 2.75, 2.75, 'right')}`,
  faint: `M3.5 7h2.4a4 4 0 0 1 3.3 1.75l.5.7M13.4 14.6l.4.65A4 4 0 0 0 17.1 17h2.6${chevron(18.75, 17, 2.75, 2.75, 'right')}`,
});

// ── Books and pages ────────────────────────────────────────
export const BookOpen = icon({
  body: 'M12 6.75C10.2 5.2 7.6 4.25 4.9 4.25A1.9 1.9 0 0 0 3 6.15v10.2a1.9 1.9 0 0 0 1.9 1.9c2.7 0 5.3.7 7.1 2.25 1.8-1.55 4.4-2.25 7.1-2.25a1.9 1.9 0 0 0 1.9-1.9V6.15a1.9 1.9 0 0 0-1.9-1.9c-2.7 0-5.3.95-7.1 2.5z',
  line: 'M12 6.75V20.5',
});
export const BookA = icon({ body: BOOK, line: `${PAGES}M9.5 11.25l2.5-5.5 2.5 5.5M10.4 9.6h3.2` });
export const BookCheck = icon({ body: BOOK, line: `${PAGES}${bend([[9, 8.75], [11.1, 10.75], [15, 6.75]], 0.7)}` });
export const BookX = icon({ body: BOOK, line: `${PAGES}M10 6.75l4 4M14 6.75l-4 4` });
export const Books = icon({
  body: `${squircle(3, 4, 5.25, 16.5, 1.7)}${squircle(8.25, 4, 5.25, 16.5, 1.7)}${polygon([[14.4, 5.6], [18.4, 4.5], [22, 18.9], [18, 20]], 1.5)}`,
  line: 'M3.5 8.25h4.25M8.75 16.25H13',
});
export const Bookmark = icon({ body: 'M5.5 7a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v12.6c0 .8-.9 1.3-1.6.8l-4.3-3.1a1 1 0 0 0-1.2 0l-4.3 3.1c-.7.5-1.6 0-1.6-.8z' });
export const Notebook = icon({ body: squircle(5, 3, 15, 18, 4), line: 'M3 8h3.5M3 12h3.5M3 16h3.5M11 8.75h5M11 12.75h3' });
export const List = icon({ line: 'M9 6.5h11.5M9 12h11.5M9 17.5h11.5', faint: 'M4.25 6.5h.01M4.25 12h.01M4.25 17.5h.01' });
export const ListPlus = icon({ line: 'M17.5 13.5v7M14 17h7', faint: 'M4 6.5h16M4 12h8.5M4 17.5h6' });
export const Page = icon({ body: squircle(5, 3, 14, 18, 3.5), line: 'M9 8.25h6M9 12h6M9 15.75h3.5' });
export const Scroll = icon({ body: squircle(5, 7, 14, 10, 3), faint: 'M7 3h10M7 21h10' });
export const AlignStart = icon({ line: 'M4 6.5h16M4 12h9.5M4 17.5h13' });
export const AlignBoth = icon({ line: ACROSS });
export const Letters = icon({ line: 'M2.75 18.5l5-13 5 13M4.5 14.25h6.5', faint: 'M14.5 18.5l3.25-8 3.25 8M15.7 15.75h4.1' });

// ── Doing things ───────────────────────────────────────────
export const Search = icon({ body: 'M10.75 3.5a7.25 7.25 0 1 1 0 14.5a7.25 7.25 0 1 1 0-14.5z', line: 'M16.25 16.25L20.5 20.5' });
export const Pen = icon({
  body: 'M14.6 4.9a2.8 2.8 0 0 1 4 0l.5.5a2.8 2.8 0 0 1 0 4l-9.5 9.5a3 3 0 0 1-1.7.85l-3.4.5.5-3.4a3 3 0 0 1 .85-1.7z',
  line: 'M13 6.5L17.5 11',
  faint: 'M14.5 20.5h5.5',
});
export const Trash = icon({
  body: 'M6.4 9h11.2a1 1 0 0 1 1 1.1l-.75 7.8a3.4 3.4 0 0 1-3.4 3.1H9.55a3.4 3.4 0 0 1-3.4-3.1l-.75-7.8a1 1 0 0 1 1-1.1z',
  line: 'M3.75 5.5h16.5M9 5.5V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v.5M10.25 12.75V17M13.75 12.75V17',
});
export const Copy = icon({ body: squircle(8.5, 8.5, 12.5, 12.5, 3.5), faint: 'M15.5 5.5A3 3 0 0 0 12.5 3H6a3 3 0 0 0-3 3v6.5a3 3 0 0 0 2.5 3' });
export const Picture = icon({ body: SQUARE, line: 'M15 7.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3zM3.5 16.5l3.6-3.6a2.2 2.2 0 0 1 3.1 0l7.3 7.3M13.5 14.5l.9-.9a2.2 2.2 0 0 1 3.1 0l3 3' });
export const Download = icon({ line: `M12 3.75V15${chevron(12, 13.25, 4.5, 4, 'down')}`, faint: 'M5 20h14' });
export const Share = icon({ body: 'M5 11h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', line: `M12 15.5V3.25${chevron(12, 4.75, 3.75, 3.25, 'up')}` });
export const FileDown = icon({ body: PAGE, line: `${FOLD}M10.5 11v6.5${chevron(10.5, 16.25, 2.75, 2.5, 'down')}` });
export const Folder = icon({ body: FOLDER, line: 'M6.5 11h11' });
export const FolderSync = icon({ body: FOLDER, line: 'M14.9 15.4a3 3 0 1 1-.4-3.2M14.9 10.4v2.1h-2.1' });
export const Cloud = icon({ body: 'M7 19.5a4.75 4.75 0 0 1-.9-9.41 6.25 6.25 0 0 1 12.1 1.52A4 4 0 0 1 17.5 19.5z', line: `M12 17v-4.5${chevron(12, 13.25, 2.5, 2.25, 'up')}` });
export const Archive = icon({ body: `M4.5 8.5h15V17a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z${squircle(2.75, 3, 18.5, 5.5, 2)}`, line: `M12 18v-5.5${chevron(12, 13.25, 2.5, 2.25, 'up')}` });
export const Drive = icon({ body: squircle(3, 13.5, 18, 7.5, 3), line: `M12 3v7${chevron(12, 9, 3.25, 3, 'down')}M16.5 17.25h.01`, faint: 'M7 17.25h4' });
export const PlusSquare = icon({ body: SQUARE, line: 'M12 8.5v7M8.5 12h7' });
export const Expand = icon({ line: 'M9 3.75H7.75a4 4 0 0 0-4 4V9M15 20.25h1.25a4 4 0 0 0 4-4V15', faint: 'M15 3.75h1.25a4 4 0 0 1 4 4V9M9 20.25H7.75a4 4 0 0 1-4-4V15' });

// ── Listening and light ────────────────────────────────────
export const Headphones = icon({ body: `${squircle(3, 13, 5, 8, 2)}${squircle(16, 13, 5, 8, 2)}`, line: 'M3.25 15.5V12a8.75 8.75 0 0 1 17.5 0v3.5' });
export const Play = icon({ body: polygon([[7, 3.75], [20.5, 12], [7, 20.25]], 2.4) });
export const Pause = icon({ body: `${squircle(5.5, 4.25, 4.5, 15.5, 1.75)}${squircle(14, 4.25, 4.5, 15.5, 1.75)}` });
export const SkipBack = icon({ body: polygon([[19, 5], [8.5, 12], [19, 19]], 2), line: 'M5 6v12' });
export const SkipForward = icon({ body: polygon([[5, 5], [15.5, 12], [5, 19]], 2), line: 'M19 6v12' });
export const Gauge = icon({ body: 'M5.6 19a9.25 9.25 0 1 1 12.8 0z', line: 'M12 13.25l3.5-4.25' });
export const Sun = icon({ body: 'M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8z', line: 'M12 2.75v1.75M12 19.5v1.75M2.75 12H4.5M19.5 12h1.75M5.5 5.5l1.2 1.2M17.3 17.3l1.2 1.2M18.5 5.5l-1.2 1.2M6.7 17.3l-1.2 1.2' });
export const Moon = icon({ body: 'M20.5 13A8.5 8.5 0 1 1 11 3.5a6.75 6.75 0 0 0 9.5 9.5z', faint: 'M17.5 4.25v3M16 5.75h3' });

// ── How the reading is going ───────────────────────────────
export const House = icon({ body: 'M3.5 11.1c0-1.2.5-2.3 1.4-3.1l4.6-3.9a3.9 3.9 0 0 1 5 0l4.6 3.9c.9.8 1.4 1.9 1.4 3.1v5.4a4.5 4.5 0 0 1-4.5 4.5h-8a4.5 4.5 0 0 1-4.5-4.5z', line: 'M10 21v-3a2 2 0 0 1 4 0v3' });
export const Clock = icon({ body: CIRCLE, line: 'M12 7.25V12l3.25 2' });
export const Flame = icon({ body: 'M12 21a6.75 6.75 0 0 1-6.75-6.75c0-3.3 2.2-6.1 4.25-8.25.3 1.7 1.3 2.65 2 2.65 0-2.5 1.15-4.7 2.75-6.4 2.1 2.4 4.5 5.6 4.5 12A6.75 6.75 0 0 1 12 21z', line: 'M9.75 16.5a2.3 2.3 0 0 0 2.25 2' });
export const Quill = icon({ body: 'M20.5 3.5c-7.5-.4-13 3.3-13.6 10.1-.1 1.3 0 2.6.4 3.6 1 .4 2.2.5 3.6.3 6.6-.9 10-6.3 9.6-14z', line: 'M4 20.5C7 15.5 10.5 11.5 15 8.5' });
export const Award = icon({ body: 'M12 3.25a5.75 5.75 0 1 1 0 11.5a5.75 5.75 0 1 1 0-11.5z', line: 'M8.5 13.75L7 21l5-2.75L17 21l-1.5-7.25' });
export const Calendar = icon({ body: squircle(3, 4.5, 18, 16.5, 4.5), line: 'M3.5 9.75h17M8 2.75v3.5M16 2.75v3.5M8 14h.01M12 14h.01M16 14h.01' });
