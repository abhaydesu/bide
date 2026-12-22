import { SENTENCES, type DemoHighlight } from './walden';

/** Notes and highlights. Shows whatever the visitor has marked in the reader demo above. */
export function NotesPanel({ highlights }: { highlights: DemoHighlight[] }) {
  const latest = highlights.slice(-3).reverse();
  return (
    <article className="l-panel l-panel-notes">
      <h2>Find that line again</h2>
      <p>Every highlight and note is kept in a list beside the book. These are from the page above, so go and mark another.</p>
      <ul className="l-notes">
        {latest.map(h => (
          <li key={h.id}>
            <blockquote><span style={{ backgroundColor: `${h.color}80` }}>{SENTENCES.get(h.id)}</span></blockquote>
            {h.note && <p>{h.note}</p>}
          </li>
        ))}
        {latest.length === 0 && <li className="l-notes-empty">Nothing marked yet. Tap a sentence in the reader and it lands here.</li>}
      </ul>
    </article>
  );
}

// An example month. October 2026 starts on a Thursday.
const FIRST_WEEKDAY = 4;
const READ = new Set([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 18, 19, 20, 21, 24, 25, 27, 28, 30]);

/** The reading calendar and yearly goal, filled in with an example. */
export function DaysPanel() {
  return (
    <article className="l-panel l-panel-days">
      <h2>See the days add up</h2>
      <p>Lexiq marks each day you read and counts books toward your goal for the year.</p>
      <div role="img" aria-label="An example month with 23 reading days, and 9 of 12 books finished this year" className="l-days">
        <p><strong>October</strong><span>23 days</span></p>
        <div className="l-days-grid">
          {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
            <span key={d} data-read={READ.has(d) || undefined} style={d === 1 ? { gridColumnStart: FIRST_WEEKDAY + 1 } : undefined}>{d}</span>
          ))}
        </div>
        <p><strong>This year</strong><span>9 of 12 books</span></p>
        <div className="l-goal"><span /></div>
      </div>
    </article>
  );
}

const pageText = (
  <>
    <p>Time is but the stream I go a-fishing in. I drink at it; but while I drink I see the sandy bottom and detect how shallow it is.</p>
    <p><mark>Its thin current slides away, but eternity remains.</mark> I would drink deeper; fish in the sky, whose bottom is pebbly with stars.</p>
  </>
);

/** The same page, with the same line marked, on a laptop and a phone. */
export function TwoScreens() {
  return (
    <div role="img" aria-label="The same page of Walden open on a laptop and on a phone" className="l-screens">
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
