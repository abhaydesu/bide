import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Share } from '../../components/common/icons';
import { Dialog } from '../../components/common/Dialog';
import { IconButton } from '../../components/common/IconButton';
import { downloadBlob } from '../../lib/backup';
import { fileNameFor, type NamedBook } from '../../lib/highlights';
import { CARD, CARD_STYLES, drawQuoteCard } from '../logic/quote-card';
import './quote-card.css';

interface Props {
  text: string;
  book: NamedBook;
  onClose: () => void;
}

/** Turns a line from a book into a picture worth sending to someone. */
export function QuoteCard({ text, book, onClose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [style, setStyle] = useState(CARD_STYLES[0]);
  const [message, setMessage] = useState('');
  const { title, author } = book;

  useEffect(() => {
    drawQuoteCard(canvas.current!, { text, title, author }, style).catch(err => {
      console.error('Couldn’t draw the card:', err);
      setMessage('The painting didn’t load. Check your connection and pick it again.');
    });
  }, [text, title, author, style]);

  const toBlob = () => new Promise<Blob>((resolve, reject) => canvas.current!.toBlob(b => (b ? resolve(b) : reject(new Error('Empty picture'))), 'image/png'));
  const fileName = `${fileNameFor(title)}.png`;
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'a.png', { type: 'image/png' })] });

  const run = async (task: () => Promise<string>) => {
    try {
      setMessage(await task());
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setMessage('That didn’t work in this browser. Save the picture instead.');
    }
  };

  return (
    <Dialog title="Quote card" onClose={onClose}>
      <div className="rdr-card">
        <canvas ref={canvas} width={CARD.width} height={CARD.height} role="img" aria-label={`“${text}”, from ${title}`} />
        <div className="rdr-card-side">
          <div className="rdr-card-styles" role="group" aria-label="Painting">
            {CARD_STYLES.map(s => (
              <button key={s.id} type="button" aria-label={s.name} data-tip={s.name} aria-pressed={s === style} data-style={s.id} onClick={() => { setMessage(''); setStyle(s); }} style={{ backgroundImage: `url(${s.painting.small})` }} />
            ))}
          </div>
          <div className="rdr-card-actions">
            <button type="button" className="l-btn" aria-label="Save picture" onClick={() => run(async () => { downloadBlob(await toBlob(), fileName); return 'Saved.'; })}><Download size={18} />Save</button>
            {'ClipboardItem' in window && (
              <IconButton label="Copy picture" icon={Copy} className="l-btn-quiet" onClick={() => run(async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob() })]); return 'Copied.'; })} />
            )}
            {canShare && (
              <IconButton label="Share" icon={Share} className="l-btn-quiet" onClick={() => run(async () => { await navigator.share({ files: [new File([await toBlob()], fileName, { type: 'image/png' })] }); return ''; })} />
            )}
          </div>
          <p role="status">{message}</p>
        </div>
      </div>
    </Dialog>
  );
}
