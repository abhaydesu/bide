import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Picture, Shuffle } from '../common/icons';
import { IN_THE_LIBRARY } from '../landing/cast';
import { LivingPainting, type Light } from '../landing/LivingPainting';
import { POPPIES } from '../landing/paintings';
import { IconButton } from '../common/IconButton';
import { describeBook } from '../../lib/books';
import { lineOfTheDay } from '../../lib/reading-year';
import type { BookMetadata, Highlight } from '../../lib/storage';
import { QuoteCard } from '../../reader/ui/QuoteCard';

/** A line you once highlighted, back for a day. */
export function KeptLine({ books, highlights, light }: { books: BookMetadata[]; highlights: Highlight[]; light: Light }) {
  const [step, setStep] = useState(0);
  const [card, setCard] = useState(false);
  const line = lineOfTheDay(highlights, new Date(), step);
  const book = line && books.find(b => b.id === line.book_id);
  if (!book) return null;
  const { title, author } = describeBook(book);

  return (
    <section className="lib-line" aria-label="A line you kept">
      <LivingPainting
        painting={POPPIES}
        people={IN_THE_LIBRARY}
        label="People reading in a field of poppies, after a painting by Claude Monet"
        focus={[0.86, 1]}
        light={light}
        className="lib-postcard"
      />
      <figure key={line.id}>
        <blockquote data-long={line.text.length > 140 || undefined}>{line.text}</blockquote>
        <figcaption>{title}{author && <span>{author}</span>}</figcaption>
      </figure>
      <div className="lib-line-actions">
        <Link to={`/read/${book.id}?note=${line.id}`} aria-label="Open the page" data-tip="Open the page"><BookOpen size={19} /></Link>
        <IconButton label="Make a quote card" icon={Picture} onClick={() => setCard(true)} />
        <IconButton label="Show another" icon={Shuffle} onClick={() => setStep(s => s + 1)} />
      </div>
      {card && <QuoteCard text={line.text} book={{ title, author }} onClose={() => setCard(false)} />}
    </section>
  );
}
