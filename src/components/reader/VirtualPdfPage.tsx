import { useRef, useEffect, useState } from 'react';
import { Page } from 'react-pdf';

interface VirtualPdfPageProps {
  pageNumber: number;
  scale: number;
  onVisible: (pageNumber: number) => void;
  height?: number; // Estimated height for the placeholder
}

export function VirtualPdfPage({ pageNumber, scale, onVisible, height = 800 }: VirtualPdfPageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasRendered, setHasRendered] = useState(false); // Once rendered, keep it rendered to avoid flickering

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            setHasRendered(true);
            // We consider the page "active" when it comes into view (specifically the top part)
            if (entry.intersectionRatio > 0.1) {
              onVisible(pageNumber);
            }
          } else {
            // Optional: unload to save memory if very far, but keeping it is safer for scroll position
            setIsVisible(false);
          }
        });
      },
      {
        root: null, // viewport
        rootMargin: '100% 0px', // Load 1 screen ahead and behind
        threshold: [0, 0.1, 0.5, 1.0],
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [pageNumber, onVisible]);

  return (
    <div 
      ref={containerRef}
      id={`pdf-page-${pageNumber}`}
      className="mb-6 flex justify-center w-full"
      style={{ minHeight: isVisible || hasRendered ? 'auto' : `${height * scale}px` }}
    >
      {(isVisible || hasRendered) ? (
        <Page
          pageNumber={pageNumber}
          scale={scale}
          className="shadow-2xl bg-white"
          renderTextLayer={true}
          renderAnnotationLayer={true}
        />
      ) : (
        <div 
          className="bg-white/5 shadow-2xl animate-pulse rounded-md" 
          style={{ width: `${600 * scale}px`, height: `${height * scale}px` }}
        />
      )}
    </div>
  );
}
