import { Link } from 'react-router-dom';
import { ArrowRight, Notebook, Undo2 } from '../../components/common/icons';
import { ON_PAGE } from '../../components/landing/cast';
import { Sprite } from '../../components/landing/Sprite';
import { plural } from '../../lib/books';

interface Props {
  title: string;
  highlights: number;
  onNotes: () => void;
  onBack: () => void;
}

/** After the last page. */
export function Finished({ title, highlights, onNotes, onBack }: Props) {
  return (
    <section className="rdr-finished" role="dialog" aria-label="The end">
      <Sprite pose="walk" look={ON_PAGE.parasol} height={150} seed={5} />
      <h2>The end</h2>
      <p>You finished {title}.{highlights > 0 && ` You marked ${plural(highlights, 'passage')} along the way.`}</p>
      <div>
        <Link to="/library" className="l-btn">Choose what’s next<ArrowRight size={18} /></Link>
        {highlights > 0 && <button type="button" className="l-btn-quiet" onClick={onNotes}><Notebook size={18} />Look back at your notes</button>}
        <button type="button" className="l-btn-quiet" onClick={onBack}><Undo2 size={18} />Back to the last page</button>
      </div>
    </section>
  );
}
