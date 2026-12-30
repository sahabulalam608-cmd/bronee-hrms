import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Monitor, Smartphone } from 'lucide-react';

const KEY = 'bronne.hrms.view';
const DESKTOP_WIDTH = 1280;

function readChoice(): boolean {
  try {
    return localStorage.getItem(KEY) === 'desktop';
  } catch {
    return false;
  }
}

/** Phones and tablets only: switch between the mobile and the desktop layout. */
export function ViewToggle() {
  // screen.width stays the device width whichever layout is on screen
  const [handheld] = useState(
    () => window.matchMedia('(pointer: coarse)').matches && window.screen.width < 1024,
  );
  const [desktop, setDesktop] = useState(readChoice);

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
      localStorage.setItem(KEY, desktop ? 'desktop' : 'mobile');
    } catch {
      /* the choice just won't be remembered */
    }
  }, [desktop, handheld]);

  if (!handheld) return null;
  // keep the button finger-sized on the zoomed-out desktop layout
  const scale = desktop ? DESKTOP_WIDTH / window.screen.width : 1;

  return (
    <motion.button
      type="button"
      onClick={() => setDesktop((value) => !value)}
      whileTap={{ scale: 0.9 }}
      aria-label={desktop ? 'Switch to mobile view' : 'Switch to desktop view'}
      className="fixed bottom-20 right-3 z-[70] flex rounded-full border border-line bg-surface/80 p-1 shadow-lift backdrop-blur-xl"
      style={{ zoom: scale }}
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
    </motion.button>
  );
}
