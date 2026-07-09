import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  text: string;
  children: React.ReactElement;
}

export function Tooltip({ text, children }: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [position, setPosition] = useState<'top' | 'bottom'>('top');
  const [shiftX, setShiftX] = useState(0);
  const containerRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isVisible && containerRef.current && tooltipRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      
      // Vertical positioning
      let top = rect.top - tooltipRect.height - 8;
      let pos: 'top' | 'bottom' = 'top';
      
      if (top < 10) {
        // Not enough space above, put it below
        top = rect.bottom + 8;
        pos = 'bottom';
      }
      
      // Horizontal positioning
      const left = rect.left + (rect.width / 2); // Center of the element
      const windowWidth = window.innerWidth;
      
      // Calculate how much the tooltip overflows the screen if perfectly centered
      const naturalLeftEdge = left - (tooltipRect.width / 2);
      const naturalRightEdge = left + (tooltipRect.width / 2);
      
      let shift = 0;
      if (naturalLeftEdge < 10) {
        shift = 10 - naturalLeftEdge; // shift right
      } else if (naturalRightEdge > windowWidth - 10) {
        shift = (windowWidth - 10) - naturalRightEdge; // shift left
      }
      
      setCoords({ top, left });
      setPosition(pos);
      setShiftX(shift);
    }
  }, [isVisible]);

  if (!text) return children;

  // Use cloneElement to avoid adding wrapper divs that break layout or styles
  const child = React.Children.only(children) as React.ReactElement<any>;
  const clonedChild = React.cloneElement(child, {
    ref: (node: HTMLElement) => {
      // Support both our ref and any ref the child already had
      (containerRef as any).current = node;
      const childRef = (child as any).ref;
      if (typeof childRef === 'function') {
        childRef(node);
      } else if (childRef) {
        childRef.current = node;
      }
    },
    onMouseEnter: (e: React.MouseEvent) => {
      if (typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        setIsVisible(true);
      }
      if (child.props.onMouseEnter) child.props.onMouseEnter(e);
    },
    onMouseLeave: (e: React.MouseEvent) => {
      setIsVisible(false);
      if (child.props.onMouseLeave) child.props.onMouseLeave(e);
    },
    onFocus: (e: React.FocusEvent) => {
      if (typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        setIsVisible(true);
      }
      if (child.props.onFocus) child.props.onFocus(e);
    },
    onBlur: (e: React.FocusEvent) => {
      setIsVisible(false);
      if (child.props.onBlur) child.props.onBlur(e);
    },
  });

  return (
    <>
      {clonedChild}
      {isVisible && typeof document !== 'undefined' && createPortal(
        <div 
          ref={tooltipRef}
          className="pointer-events-none fixed z-[9999] flex flex-col items-center transition-opacity animate-in fade-in duration-100"
          style={{ 
            top: coords.top, 
            left: coords.left,
            transform: 'translateX(-50%)'
          }}
        >
          <div 
            className="flex flex-col items-center" 
            style={{ transform: `translateX(${shiftX}px)` }}
          >
            {position === 'bottom' && (
              <div 
                className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[6px] border-b-[#212121] -mb-[1px]" 
                style={{ transform: `translateX(${-shiftX}px)` }}
              />
            )}
            <div className="bg-[#212121] text-[#eaeaea] text-[13px] font-medium py-1.5 px-3 rounded-md whitespace-nowrap shadow-md">
              {text}
            </div>
            {position === 'top' && (
              <div 
                className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-[#212121] -mt-[1px]" 
                style={{ transform: `translateX(${-shiftX}px)` }}
              />
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
