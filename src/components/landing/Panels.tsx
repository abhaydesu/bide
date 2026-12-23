import { yearOf } from '../../lib/reading-year';
import { Meadow } from '../library/Meadow';
import { wordsOf, type DemoHighlight } from './passage';

/** Notes and highlights. Shows whatever the visitor has marked in the reader demo above. */
export function NotesPanel({ highlights }: { highlights: DemoHighlight[] }) {
  const latest = highlights.slice(-3).reverse();
  return (
    <article className="l-panel l-panel-notes" data-arrive>
      <h2>Find that line again</h2>
      <p>Highlights and notes from every book, in one place, ready to save as Markdown. These are from the page above, so go and mark another.</p>
      <ul className="l-notes">
        {latest.map(h => (
          <li key={h.id}>
            <blockquote><span className="l-sweep" style={{ ['--mark' as string]: `${h.color}99` }}>{wordsOf(h)}</span></blockquote>
            {h.note && <p>{h.note}</p>}
          </li>
        ))}
        {latest.length === 0 && <li className="l-notes-empty">Nothing marked yet. Highlight a line in the reader and it lands here.</li>}
      </ul>
    </article>
  );
}

// An example year: a slow spring, a good summer, and a book for every dark evening.
const YEAR = new Date().getFullYear();
const EXAMPLE = Object.fromEntries(yearOf({}, YEAR).days.map(({ key }, i) => {
  const noise = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
  const often = 0.36 + 0.3 * Math.sin(i / 31 + 4.4) + 0.12 * Math.sin(i / 9);
  return [key, noise < often ? 8 + ((noise * 997) % 1) * 75 : 0];
}));
const example = yearOf(EXAMPLE, YEAR, new Date(YEAR, 11, 31, 12));

/** The meadow from the library, filled in with an example. */
export function DaysPanel() {
  return (
    <article className="l-panel l-panel-days" data-arrive>
      <h2>Watch the year fill up</h2>
      <p>Every day you read, a poppy grows. The longer you read, the taller it gets.</p>
      <p className="l-year-count"><strong>9</strong> of 12 books</p>
      <Meadow days={example.days} label={`An example year, with ${example.daysRead} days of reading`} />
    </article>
  );
}

const pageText = (
  <>
    <p>Time is but the stream I go a-fishing in. I drink at it; but while I drink I see the sandy bottom and detect how shallow it is.</p>
    <p><mark className="l-sweep">Its thin current slides away, but eternity remains.</mark> I would drink deeper; fish in the sky, whose bottom is pebbly with stars.</p>
  </>
);

/** The same page, with the same line marked, on a laptop and a phone. */
export function TwoScreens() {
  return (
    <div role="img" aria-label="The same page of Walden open on a laptop and on a phone" className="l-screens" data-arrive>
      <div className="l-laptop">
        <div className="l-laptop-screen">
          <div>{pageText}</div>
          <div>
            <p>I cannot count one. I know not the first letter of the alphabet. I have always been regretting that I was not as wise as the day I was born.</p>
            <p>The intellect is a cleaver; it discerns and rifts its way into the secret of things.</p>
          </div>
        </div>
        <div className="l-laptop-base" />
      </div>
      <div className="l-phone">{pageText}</div>
    </div>
  );
}
