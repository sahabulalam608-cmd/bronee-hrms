import { useEffect, useRef, useState } from 'react';

interface Bar {
  el: HTMLElement;
  left: number;
  width: number;
  top: number;
  thumb: number;
  offset: number;
}

/**
 * A faint swipe bar floating over every sideways-scrolling area on screen, so
 * nobody has to travel to the bottom of a long table to move it left or right.
 */
export function SwipeDock() {
  const [bars, setBars] = useState<Bar[]>([]);
  const drag = useRef<{ el: HTMLElement; x: number; from: number; ratio: number } | null>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const root: ParentNode = document.querySelector('[role="dialog"]') ?? document.querySelector('main') ?? document;
      const phoneNav = window.matchMedia('(max-width: 1023px)').matches ? 72 : 8;
      const floor = window.innerHeight - phoneNav;
      const next: Bar[] = [];
      root.querySelectorAll<HTMLElement>('.overflow-x-auto:not(.no-scrollbar)').forEach((el) => {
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
      setBars((prev) => (prev.length === 0 && next.length === 0 ? prev : next));
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    const timer = window.setInterval(schedule, 400); // data and route changes
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, []);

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
