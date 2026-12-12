import { Tooltip } from './common/Tooltip';
import { useState, useEffect, useRef, useCallback } from 'react';
import { pdfjs, Document, Page } from 'react-pdf';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, BookOpen, FileText, ScrollText } from 'lucide-react';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import type { ReaderTheme, CustomColors } from '../lib/theme';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PdfReaderProps {
  file: File;
  bookId: string;
  initialPage: number;
  onClose: () => void;
  theme: ReaderTheme;
  customColors: CustomColors;
  onThemeChange: (theme: ReaderTheme) => void;
  onCustomColorsChange: (colors: CustomColors) => void;
}

import { getShell } from '../lib/theme';
import { updateBookProgress, logReadingActivity, saveReadingPosition } from '../lib/storage';
import { ReaderToolbar } from './reader/ReaderToolbar';
import { ReaderProgress } from './reader/ReaderProgress';
import { VirtualPdfPage } from './reader/VirtualPdfPage';

export function PdfReader({ 
  file, 
  bookId, 
  initialPage,
  onClose, 
  theme, 
  customColors, 
  onThemeChange, 
  onCustomColorsChange 
}: PdfReaderProps) {
  const [numPages,    setNumPages]   = useState<number | null>(null);
  const [pageNumber,  setPageNumber] = useState<number>(initialPage);
  const [scale,      setScale]      = useState(() => window.innerWidth < 640 ? 0.7 : 1.2);
  const [fileUrl,    setFileUrl]    = useState<string | null>(null);
  const [pageInput,  setPageInput]  = useState('');
  const [isTwoPage,  setIsTwoPage]  = useState(() => window.innerWidth >= 768);
  const [viewMode,   setViewMode]   = useState<'paginated' | 'scroll'>(() => {
    const saved = localStorage.getItem('lexiq-pdf-viewmode');
    if (saved === 'scroll' || saved === 'paginated') return saved;
    return window.innerWidth < 640 ? 'scroll' : 'paginated';
  });

  // Responsive check
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 640);
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const containerRef  = useRef<HTMLDivElement>(null);
  const numPagesRef   = useRef<number>(0);
  const pageNumberRef = useRef<number>(pageNumber);
  const leftArrowRef  = useRef<HTMLButtonElement>(null);
  const rightArrowRef = useRef<HTMLButtonElement>(null);
  const isScrollingToPageRef = useRef<boolean>(false);
  const scrollTimerRef = useRef<any>(null);

  // Keep refs in sync
  useEffect(() => { pageNumberRef.current = pageNumber; }, [pageNumber]);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shell = getShell(theme);
  const progress = numPages ? (pageNumber / numPages) * 100 : 0;

  // Track progress
  useEffect(() => {
    if (numPages) {
      updateBookProgress(bookId, progress, undefined, pageNumber, numPages);
    }
  }, [bookId, progress, pageNumber, numPages]);

  // Track reading session time
  useEffect(() => {
    let lastLogTime = Date.now();
    
    const logTime = () => {
      if (document.hidden) return; // Don't log if tab is backgrounded
      const now = Date.now();
      const elapsedMinutes = (now - lastLogTime) / 60000;
      if (elapsedMinutes >= 1) {
        logReadingActivity(elapsedMinutes);
        lastLogTime = now;
      }
    };
    
    const interval = setInterval(logTime, 60000);
    
    const handleUnload = () => {
      const now = Date.now();
      const elapsedMinutes = (now - lastLogTime) / 60000;
      if (elapsedMinutes > 0.1 && !document.hidden) {
        logReadingActivity(elapsedMinutes);
      }
    };
    
    window.addEventListener('beforeunload', handleUnload);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleUnload);
      handleUnload();
    };
  }, [bookId]);

  const scrollToPdfPage = useCallback((page: number) => {
    if (!containerRef.current) return;
    
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
    }
    
    isScrollingToPageRef.current = true;
    const container = containerRef.current;
    
    const element = document.getElementById(`pdf-page-${page}`);
    let topOffset = 0;
    
    if (element) {
      topOffset = element.offsetTop - container.offsetTop;
    } else {
      // Fallback: estimate height if element is not in DOM yet
      const pageHeight = (800 * scale) + 24;
      topOffset = (page - 1) * pageHeight;
    }
    
    container.scrollTop = topOffset;
    
    scrollTimerRef.current = setTimeout(() => {
      isScrollingToPageRef.current = false;
    }, 500);
  }, [scale]);

  const jumpToPage = useCallback((targetPage: number) => {
    const max  = numPagesRef.current || 1;
    const next = Math.max(1, Math.min(targetPage, max));
    if (next !== pageNumberRef.current) {
      pageNumberRef.current = next;
      setPageNumber(next);
      saveReadingPosition(bookId, next).catch(err => {
        console.warn('Failed to save reading position:', err);
      });
      if (viewMode === 'paginated') {
        containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        scrollToPdfPage(next);
      }
    }
  }, [bookId, viewMode, scrollToPdfPage]);

  const handleVisiblePage = useCallback((targetPage: number) => {
    if (isScrollingToPageRef.current) return;
    if (targetPage !== pageNumberRef.current) {
      pageNumberRef.current = targetPage;
      setPageNumber(targetPage);
      saveReadingPosition(bookId, targetPage).catch(err => {
        console.warn('Failed to save reading position:', err);
      });
    }
  }, [bookId]);

  // Scroll to active page when switching to scroll view
  useEffect(() => {
    if (viewMode === 'scroll') {
      scrollToPdfPage(pageNumberRef.current);
    }
  }, [viewMode, scrollToPdfPage]);

  const lastNavTime = useRef(0);
  // Stable navigate function using refs — no stale closures
  const navigate = useCallback((delta: number) => {
    const now = Date.now();
    if (now - lastNavTime.current < 200) return;
    lastNavTime.current = now;
    jumpToPage(pageNumberRef.current + delta);
  }, [jumpToPage]);

  // Keyboard navigation and zoom shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ignore when focused on an input
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      // Prevent multiple page turns if key is held down
      if (e.repeat) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        leftArrowRef.current?.click();
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        rightArrowRef.current?.click();
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '=') {
        e.preventDefault();
        setScale(s => parseFloat(Math.min(s + 0.1, 1.5).toFixed(2)));
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setScale(s => parseFloat(Math.max(s - 0.1, 0.5).toFixed(2)));
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch((err) => {
            console.error(`Error attempting to enable fullscreen: ${err.message}`);
          });
        } else {
          document.exitFullscreen();
        }
      }
    };

    const blockKeyup = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('keydown', handler);
    document.addEventListener('keyup', blockKeyup, true);
    return () => {
      document.removeEventListener('keydown', handler);
      document.removeEventListener('keyup', blockKeyup, true);
    };
  }, []);

  function onDocumentLoadSuccess({ numPages: n }: { numPages: number }) {
    setNumPages(n);
    numPagesRef.current = n;
    // Clamp saved page to valid range
    const targetPage = Math.max(1, Math.min(pageNumberRef.current, n));
    pageNumberRef.current = targetPage;
    setPageNumber(targetPage);

    if (viewMode === 'scroll') {
      isScrollingToPageRef.current = true;
      setTimeout(() => {
        scrollToPdfPage(targetPage);
      }, 200);
    }
  }

  const goToPage = useCallback((raw: string | number) => {
    const n = typeof raw === 'string' ? parseInt(raw, 10) : raw;
    if (!isNaN(n)) jumpToPage(n);
  }, [jumpToPage]);

  const handlePageInputBlur = () => {
    if (pageInput !== '') {
      goToPage(pageInput);
    }
    setPageInput('');
  };

  const handlePageInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    }
    if (e.key === 'Escape') {
      setPageInput('');
      (e.target as HTMLInputElement).blur();
    }
  };

  if (!fileUrl) return null;

  return (
    <div
      style={{ backgroundColor: shell.bg, color: shell.text }}
      className="flex flex-col h-screen w-full overflow-hidden relative"
    >
      {/* ── Top progress bar ─────────────────────────────────── */}
      <ReaderProgress theme={theme} progress={progress} />

      {/* ── Toolbar ──────────────────────────────────────────── */}
      <ReaderToolbar
        title={file.name.replace(/\.pdf$/i, '')}
        theme={theme}
        customColors={customColors}
        onThemeChange={onThemeChange}
        onCustomColorsChange={onCustomColorsChange}
        onClose={onClose}
      >
        {/* View Mode Toggle */}
        <Tooltip text={viewMode === 'scroll' ? "Switch to paginated view" : "Switch to scroll view"}>
          <button
            onClick={() => {
              const nextMode = viewMode === 'scroll' ? 'paginated' : 'scroll';
              setViewMode(nextMode);
              localStorage.setItem('lexiq-pdf-viewmode', nextMode);
            }}
            style={{ color: viewMode === 'scroll' ? shell.accent : shell.text }}
            className="reader-ctrl-btn btn-press p-2 mr-1 md:mr-3"
          >
            {viewMode === 'scroll' ? <ScrollText size={15} /> : <BookOpen size={15} />}
          </button>
        </Tooltip>

        {/* Two Page Toggle */}
        {viewMode === 'paginated' && (
          <Tooltip text={isTwoPage ? "Switch to single page view" : "Switch to two page view"}>
            <button
              onClick={() => setIsTwoPage(!isTwoPage)}
              style={{ color: isTwoPage ? shell.accent : shell.text }}
              className="hidden md:block reader-ctrl-btn btn-press p-2 mr-3"
            >
              {isTwoPage ? <FileText size={15} /> : <BookOpen size={15} />}
            </button>
          </Tooltip>
        )}

        {/* Zoom */}
        <Tooltip text="Zoom out (Ctrl −)">
          <button
            onClick={() => setScale(s => parseFloat(Math.max(s - 0.1, 0.5).toFixed(2)))}
            style={{ color: shell.text }}
            className="reader-ctrl-btn btn-press p-2"
          >
            <ZoomOut size={15} />
          </button>
        </Tooltip>
        
        <div className="flex items-center gap-2 px-2">
          <input 
            type="range" 
            min="0.5" 
            max="1.5" 
            step="0.1" 
            value={scale} 
            onChange={(e) => setScale(parseFloat(e.target.value))}
            className="w-16 md:w-24 h-1 bg-ink-border rounded-full appearance-none cursor-pointer"
            style={{ accentColor: shell.accent }}
          />
          <span
            style={{ color: shell.muted }}
            className="text-[11px] font-mono tabular-nums w-9 text-right select-none"
          >
            {Math.round(scale * 100)}%
          </span>
        </div>

        <Tooltip text="Zoom in (Ctrl +)">
          <button
            onClick={() => setScale(s => parseFloat(Math.min(s + 0.1, 1.5).toFixed(2)))}
            style={{ color: shell.text }}
            className="reader-ctrl-btn btn-press p-2"
          >
            <ZoomIn size={15} />
          </button>
        </Tooltip>
      </ReaderToolbar>

      {/* ── PDF Content ───────────────────────────────────────── */}
      <div
        ref={containerRef}
        style={{ backgroundColor: shell.bg, paddingTop: isMobile ? '64px' : '54px', paddingBottom: '60px' }}
        className="flex-1 overflow-auto flex justify-center"
      >
        <Document
          file={fileUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          className={`flex flex-col items-center ${viewMode === 'paginated' ? 'my-auto' : 'w-full pt-4'}`}
          loading={
            <div className="flex items-center justify-center h-64">
              <div
                className="w-7 h-7 rounded-full animate-spin"
                style={{ border: `2px solid ${shell.border}`, borderBottomColor: shell.accent }}
              />
            </div>
          }
        >
          {/* key={pageNumber} triggers the pdf-page-enter animation on page change */}
          {viewMode === 'paginated' ? (
            <div className="flex gap-4">
              <div
                key={`p1-${pageNumber}`}
                className="pdf-page-enter"
                style={{ filter: shell.filter, transition: 'filter 300ms ease' }}
              >
                <Page
                  pageNumber={pageNumber}
                  scale={scale}
                  className="shadow-2xl"
                  renderTextLayer={true}
                  renderAnnotationLayer={true}
                />
              </div>
              {isTwoPage && pageNumber + 1 <= (numPages || 1) && (
                <div
                  key={`p2-${pageNumber+1}`}
                  className="pdf-page-enter"
                  style={{ filter: shell.filter, transition: 'filter 300ms ease' }}
                >
                  <Page
                    pageNumber={pageNumber + 1}
                    scale={scale}
                    className="shadow-2xl"
                    renderTextLayer={true}
                    renderAnnotationLayer={true}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col w-full items-center">
              {numPages && Array.from(new Array(numPages), (_, index) => (
                <VirtualPdfPage 
                  key={`scroll-p${index + 1}`} 
                  pageNumber={index + 1} 
                  scale={scale} 
                  onVisible={handleVisiblePage} 
                />
              ))}
            </div>
          )}
        </Document>
      </div>

      {/* ── Bottom navigation bar ─────────────────────────────── */}
      {numPages && viewMode === 'paginated' && (
        <div
          style={{ borderColor: shell.border, backgroundColor: `${shell.surface}f0` }}
          className="absolute bottom-0 left-0 right-0 border-t backdrop-blur-md px-4 py-2.5 flex items-center justify-center gap-3"
        >
          <Tooltip text="Previous page (←)">
            <button
              ref={leftArrowRef}
              onClick={() => navigate(isTwoPage ? -2 : -1)}
              disabled={pageNumber <= 1}
              style={{ color: shell.text }}
              className="reader-ctrl-btn btn-press p-1.5 rounded-full disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={18} />
            </button>
          </Tooltip>

          {/* Page indicator with jump-to input */}
          <div className="flex items-center gap-1.5">
            <span style={{ color: shell.muted }} className="text-[11px] select-none">Page</span>
            <Tooltip text="Type a page number and press Enter">
              <input
                type="text"
                inputMode="numeric"
                value={pageInput !== '' ? pageInput : pageNumber}
                onFocus={() => setPageInput(String(pageNumber))}
                onChange={e => setPageInput(e.target.value)}
                onKeyDown={handlePageInputKeyDown}
                onBlur={handlePageInputBlur}
                style={{
                  backgroundColor: shell.surface,
                  borderColor:     shell.border,
                  color:           shell.text,
                  outline:         'none',
                }}
                className="w-10 text-center text-[11px] font-mono tabular-nums rounded-md border py-0.5 focus:border-current cursor-pointer"
              />
            </Tooltip>
            <span style={{ color: shell.muted }} className="text-[11px] select-none">of {numPages}</span>
          </div>

          <Tooltip text="Next page (→)">
            <button
              ref={rightArrowRef}
              onClick={() => navigate(isTwoPage ? 2 : 1)}
              disabled={isTwoPage ? pageNumber + 1 >= (numPages || 1) : pageNumber >= (numPages || 1)}
              style={{ color: shell.text }}
              className="reader-ctrl-btn btn-press p-1.5 rounded-full disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={18} />
            </button>
          </Tooltip>
        </div>
      )}

      {numPages && viewMode === 'scroll' && (
        <div
          style={{ borderColor: shell.border, backgroundColor: `${shell.surface}f0` }}
          className="absolute bottom-0 left-0 right-0 border-t backdrop-blur-md px-4 py-2.5 flex items-center justify-center gap-3 pointer-events-none"
        >
          <div className="flex items-center gap-1.5 backdrop-blur-md px-3 py-1 rounded-full bg-black/10">
            <span style={{ color: shell.muted }} className="text-[11px] select-none">Page</span>
            <span 
              style={{ color: shell.text }}
              className="text-[11px] font-mono tabular-nums px-1 drop-shadow-sm"
            >
              {pageNumber}
            </span>
            <span style={{ color: shell.muted }} className="text-[11px] select-none">of {numPages}</span>
          </div>
        </div>
      )}
    </div>
  );
}
