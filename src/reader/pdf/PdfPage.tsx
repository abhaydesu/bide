import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Page } from 'react-pdf';
import { displayColor } from '../../lib/highlights';
import type { Highlight } from '../../lib/storage';
import { readableText } from '../logic/sentences';
import { findInText } from '../logic/text-search';

interface Props {
  page: number;
  width: number;
  /** Height divided by width, until the page itself says otherwise. */
  ratio: number;
  /** Far-away pages keep their place but aren't drawn. */
  near: boolean;
  highlights: Highlight[];
  query: string;
  onRatio: (page: number, ratio: number) => void;
}

type Rect = [number, number, number, number];
const placed = ([x, y, w, h]: Rect) => ({ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });

export const PdfPage = memo(function PdfPage({ page, width, ratio, near, highlights, query, onRatio }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [hits, setHits] = useState<Rect[]>([]);

  const markHits = useCallback(() => {
    const layer = root.current?.querySelector('.textLayer');
    if (!layer || !query) return setHits([]);
    const box = root.current!.getBoundingClientRect();
    const { text, toRange } = readableText(layer);
    setHits(findInText(text, query).flatMap(({ start, end }) =>
      [...toRange(start, end).getClientRects()].map((r): Rect => [(r.left - box.left) / box.width, (r.top - box.top) / box.height, r.width / box.width, r.height / box.height])));
  }, [query]);
  useEffect(markHits, [markHits, near, width]);

  return (
    <div ref={root} className="rdr-pdf-page" data-page={page} style={{ width, height: width * ratio }}>
      {near && (
        <Page
          pageNumber={page}
          width={width}
          loading={null}
          onLoadSuccess={p => onRatio(page, p.originalHeight / p.originalWidth)}
          onRenderTextLayerSuccess={markHits}
        />
      )}
      <div className="rdr-pdf-marks" aria-hidden>
        {highlights.flatMap(h => h.pdf!.filter(p => p.page === page).flatMap(p => p.rects.map((r, i) => (
          <span key={`${h.id}-${i}`} style={{ ...placed(r), backgroundColor: displayColor(h.color) }} data-note={!!h.note || undefined} />
        ))))}
        {hits.map((r, i) => <span key={i} className="rdr-pdf-hit" style={placed(r)} />)}
      </div>
    </div>
  );
});
