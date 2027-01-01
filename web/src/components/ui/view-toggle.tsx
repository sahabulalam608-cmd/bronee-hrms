import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { motion } from 'framer-motion';
import { Monitor, Smartphone } from 'lucide-react';
import {
  DESKTOP_WIDTH,
  VIEW_KEY,
  VIEW_POS_KEY,
  isHandheld,
  readDesktopChoice,
  viewZoom,
  visualViewportSize,
} from '@/lib/view-mode';

const BUTTON_W = 76;
const BUTTON_H = 46;

interface Point {
  x: number;
  y: number;
}

function clampPoint(point: Point): Point {
  const { width, height } = visualViewportSize();
  return {
    x: Math.min(Math.max(8, point.x), Math.max(8, width - BUTTON_W - 8)),
    y: Math.min(Math.max(8, point.y), Math.max(8, height - BUTTON_H - 8)),
  };
}

function readPosition(): Point {
  const { width, height } = visualViewportSize();
  const fallback = { x: width - BUTTON_W - 12, y: height - 122 };
  try {
    const raw = localStorage.getItem(VIEW_POS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Point>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPoint({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    /* ignore an invalid stored position */
  }
  return fallback;
}

/** Phones and tablets only: drag the floating button anywhere and tap to switch layouts. */
export function ViewToggle() {
  // screen.width stays the device width whichever layout is on screen
  const [handheld] = useState(isHandheld);
  const [desktop, setDesktop] = useState(readDesktopChoice);
  const [pos, setPos] = useState(readPosition);
  const drag = useRef<{ id: number; x: number; y: number; baseX: number; baseY: number; moved: boolean } | null>(
    null,
  );
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!handheld) return;
    const meta = document.querySelector('meta[name="viewport"]');
    meta?.setAttribute(
      'content',
      desktop
        ? `width=${DESKTOP_WIDTH}, initial-scale=${window.screen.width / DESKTOP_WIDTH}, viewport-fit=cover`
        : 'width=device-width, initial-scale=1.0, viewport-fit=cover, maximum-scale=5',
    );
    try {
      localStorage.setItem(VIEW_KEY, desktop ? 'desktop' : 'mobile');
    } catch {
      /* the choice just won't be remembered */
    }
  }, [desktop, handheld]);

  useEffect(() => {
    if (!handheld) return;
    const onResize = () => setPos((prev) => clampPoint(prev));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [handheld]);

  if (!handheld) return null;
  // keep the button finger-sized on the zoomed-out desktop layout
  const zoom = viewZoom();

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      baseX: pos.x,
      baseY: pos.y,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = (e.clientX - d.x) / zoom;
    const dy = (e.clientY - d.y) / zoom;
    if (Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.moved) setPos(clampPoint({ x: d.baseX + dx, y: d.baseY + dy }));
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      const next = clampPoint({
        x: d.baseX + (e.clientX - d.x) / zoom,
        y: d.baseY + (e.clientY - d.y) / zoom,
      });
      setPos(next);
      suppressClick.current = true;
      try {
        localStorage.setItem(VIEW_POS_KEY, JSON.stringify(next));
      } catch {
        /* the position just won't be remembered */
      }
    }
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        setDesktop((value) => !value);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      aria-label={desktop ? 'Switch to mobile view' : 'Switch to desktop view'}
      className="fixed z-[70] flex cursor-grab select-none touch-none rounded-full border border-line bg-surface/80 p-1 shadow-lift backdrop-blur-xl active:cursor-grabbing"
      style={{ left: pos.x, top: pos.y, zoom }}
    >
      {[Smartphone, Monitor].map((Icon, index) => {
        const active = desktop === (index === 1);
        return (
          <span key={index} className="relative grid h-8 w-8 place-items-center">
            {active && (
              <motion.span
                layoutId="view-toggle-pill"
                className="absolute inset-0 rounded-full bg-brand-600"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <Icon size={15} className={active ? 'relative text-white' : 'relative text-ink-faint'} />
          </span>
        );
      })}
    </button>
  );
}
