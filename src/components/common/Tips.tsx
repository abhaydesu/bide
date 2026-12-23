import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { placeTip } from './tip-place';

const WAIT = 400;
/** Moving along a row of icons, the next name comes straight away. */
const STILL_LOOKING = 300;

interface Tip {
  button: HTMLElement;
  text: string;
  shortcut?: string;
  quick: boolean;
}

const tipped = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null);

/** Names whatever has a data-tip when a mouse rests on it, the keyboard reaches it or a finger holds it. One per page. */
export function Tips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let over: HTMLElement | null = null;
    let showing = false;
    let hiddenAt = -Infinity;
    let held = false;

    const show = (button: HTMLElement, { quick = false, touch = false } = {}) => {
      if (!button.isConnected) return;
      showing = true;
      setTip({ button, text: button.dataset.tip!, shortcut: touch ? undefined : button.dataset.key, quick });
    };
    const hide = () => {
      clearTimeout(timer);
      if (showing) hiddenAt = performance.now();
      showing = false;
      setTip(null);
    };

    const events = new AbortController();
    const on = <K extends keyof DocumentEventMap>(type: K, run: (e: DocumentEventMap[K]) => void) =>
      document.addEventListener(type, run, { capture: true, passive: type === 'wheel', signal: events.signal });

    // Moving, not just being over: a panel that opens under a still mouse shouldn't start naming its buttons.
    on('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const button = tipped(e.target);
      if (button === over) return;
      over = button;
      hide();
      if (!button) return;
      const quick = performance.now() - hiddenAt < STILL_LOOKING;
      timer = window.setTimeout(() => show(button, { quick }), quick ? 0 : WAIT);
    });
    on('pointerout', e => {
      if (e.pointerType !== 'mouse' || e.relatedTarget) return;
      over = null;
      hide();
    });
    on('pointerdown', e => {
      hide();
      held = false;
      const button = tipped(e.target);
      if (e.pointerType !== 'touch' || !button) return;
      timer = window.setTimeout(() => {
        held = true;
        show(button, { touch: true });
      }, WAIT);
    });
    on('pointerup', e => { if (e.pointerType === 'touch') hide(); });
    on('pointercancel', hide);
    on('click', e => {
      // Letting go after holding isn't a press.
      if (!held) return;
      held = false;
      e.preventDefault();
      e.stopPropagation();
    });
    on('focusin', e => {
      const button = tipped(e.target);
      if (button && (e.target as Element).matches(':focus-visible')) show(button, { quick: true });
    });
    on('focusout', hide);
    on('keydown', hide);
    on('wheel', hide);
    return () => {
      clearTimeout(timer);
      events.abort();
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip) return;
    const el = ref.current!;
    el.showPopover?.(); // above dialogs too
    const { left, top } = placeTip(tip.button.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight });
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [tip]);

  if (!tip) return null;
  return (
    <div ref={ref} key={tip.text} popover="manual" className="l-tip" data-quick={tip.quick || undefined} aria-hidden>
      {tip.text}
      {tip.shortcut && <kbd>{tip.shortcut}</kbd>}
    </div>
  );
}
