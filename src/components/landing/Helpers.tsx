import { Pause, Search, SkipBack, SkipForward } from '../common/icons';

/** Looking up, listening and searching, shown with pieces of the reader itself. */
export function Helpers() {
  return (
    <section aria-label="While you read" className="l-helpers">
      <h2 data-arrive>Look things up without losing your place</h2>
      <div>
        <article data-arrive>
          <div className="l-help" aria-hidden>
            <div className="l-card">
              <strong>evitable</strong>
              <span>Adjective</span>
              Possible to avoid; avoidable.
            </div>
          </div>
          <h3>Look up a word</h3>
          <p>Select it, and the meaning opens beside it. It comes from Wiktionary.</p>
        </article>
        <article data-arrive>
          <div className="l-help" data-tint="straw" aria-hidden>
            <p>If the engine whistles, let it whistle till it is hoarse for its pains. <mark className="l-sweep">If the bell rings, why should we run?</mark></p>
            <div className="l-bar"><span><SkipBack size={19} /></span><b><Pause size={19} /></b><span><SkipForward size={19} /></span><em>1.2×</em></div>
          </div>
          <h3>Have it read to you</h3>
          <p>Your eyes can rest. Bide marks each sentence as it goes and turns the pages for you.</p>
        </article>
        <article data-arrive>
          <div className="l-help" aria-hidden>
            <div className="l-card">
              <div className="l-find-field"><Search size={17} />stream</div>
              <p>Why should we knock under and go with the <mark>stream</mark>?</p>
              <p>Time is but the <mark>stream</mark> I go a-fishing in.</p>
            </div>
          </div>
          <h3>Find that scene</h3>
          <p>Search every page at once, then go straight back to where you were.</p>
        </article>
      </div>
    </section>
  );
}
