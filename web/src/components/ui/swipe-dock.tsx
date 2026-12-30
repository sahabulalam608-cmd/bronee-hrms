import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

interface Bar {
  el: HTMLElement;
  left: number;
  width: number;
  top: number;
  thumb: number;
  offset: number;
}

function sameBars(a: Bar[], b: Bar[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.el !== y.el ||
      x.left !== y.left ||
      x.width !== y.width ||
      x.top !== y.top ||
      x.thumb !== y.thumb ||
      x.offset !== y.offset
    ) {
      return false;
    }
  }
  return true;
}

/**
 * A faint swipe bar floating over every sideways-scrolling area on screen, so
 * nobody has to travel to the bottom of a long table to move it left or right.
 */
export function SwipeDock() {
  const [bars, setBars] = useState<Bar[]>([]);
  const drag = useRef<{ el: HTMLElement; x: number; from: number; ratio: number } | null>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    let frame = 0;
    let dirty = true;
    let scanned = false;
    let scrollers: HTMLElement[] = [];
    const observed = new Set<Element>();
    const resizeObserver = new ResizeObserver(() => schedule(true));

    const observe = (el: Element) => {
      if (observed.has(el)) return;
      observed.add(el);
      resizeObserver.observe(el);
    };

    function measure() {
      frame = 0;
      if (!scanned || dirty) {
        const root =
          document.querySelector<HTMLElement>('[role="dialog"]') ??
          document.querySelector<HTMLElement>('main');
        const searchRoot: ParentNode = root ?? document;
        scrollers = Array.from(searchRoot.querySelectorAll<HTMLElement>('.overflow-x-auto:not(.no-scrollbar)'));
        if (root) observe(root);
        scrollers.forEach(observe);
        dirty = false;
        scanned = true;
      }
      const phoneNav = window.matchMedia('(max-width: 1023px)').matches ? 72 : 8;
      const floor = window.innerHeight - phoneNav;
      const next: Bar[] = [];
      scrollers.forEach((el) => {
        if (!el.isConnected) return;
        if (el.scrollWidth - el.clientWidth < 4) return;
        const box = el.getBoundingClientRect();
        if (box.width === 0 || box.top > floor - 80 || box.bottom < 130) return;
        const width = box.width - 24;
        const thumb = Math.max(48, (width * el.clientWidth) / el.scrollWidth);
        next.push({
          el,
          left: box.left + 12,
          width,
          top: Math.min(box.bottom - 18, floor - 16),
          thumb,
          offset: (el.scrollLeft / (el.scrollWidth - el.clientWidth)) * (width - thumb),
        });
      });
      setBars((prev) => (sameBars(prev, next) ? prev : next));
    }

    function schedule(full = false) {
      if (full) dirty = true;
      if (frame === 0) frame = requestAnimationFrame(measure);
    }

    // Re-measure when something actually changes (DOM, resize, scroll, route)
    // instead of polling on a timer.
    schedule(true);
    const observer = new MutationObserver(() => schedule(true));
    observer.observe(document.body, { childList: true, subtree: true });
    const onScroll = () => schedule();
    const onResize = () => schedule(true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [pathname]);

  return (
    <>
      {bars.map((bar, index) => (
        <div
          key={index}
          aria-hidden="true"
          data-swipe-dock
          className="fixed z-[60] h-4 cursor-grab touch-none opacity-60 transition-opacity hover:opacity-100 active:cursor-grabbing active:opacity-100"
          style={{ left: bar.left, top: bar.top, width: bar.width }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const travel = bar.width - bar.thumb;
            drag.current = {
              el: bar.el,
              x: e.clientX,
              from: bar.el.scrollLeft,
              ratio: travel > 0 ? (bar.el.scrollWidth - bar.el.clientWidth) / travel : 0,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) d.el.scrollLeft = d.from + (e.clientX - d.x) * d.ratio;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="absolute inset-x-0 top-[5px] h-1.5 rounded-full bg-ink/10" />
          <div
            className="absolute top-1 h-2 rounded-full bg-brand-600/70 shadow-sm"
            style={{ width: bar.thumb, transform: `translateX(${bar.offset}px)` }}
          />
        </div>
      ))}
    </>
  );
}
