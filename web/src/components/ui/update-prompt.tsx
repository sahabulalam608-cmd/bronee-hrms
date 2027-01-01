import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';
import { applyPwaUpdate, getWaitingWorker, subscribeUpdate } from '@/lib/pwa-update';
import { viewZoom } from '@/lib/view-mode';

/**
 * Shown when a new deployment is waiting to take over. Dismissing only hides
 * this prompt for the current session, so reopening the installed app shows it
 * again until Refresh is pressed.
 */
export function UpdatePrompt() {
  const waiting = useSyncExternalStore(subscribeUpdate, getWaitingWorker, () => null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => setDismissed(false), [waiting]);

  const zoom = viewZoom();
  const width = Math.min(384, window.screen.width - 32);

  return (
    <AnimatePresence>
      {waiting && !dismissed && (
        <div className="fixed inset-0 z-[80]" onClick={() => setDismissed(true)}>
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-20 mx-auto flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lift"
            style={{ zoom, width }}
          >
            <span className="min-w-0 flex-1 text-[13px] font-medium text-ink">A new version is ready.</span>
            <button
              type="button"
              onClick={applyPwaUpdate}
              className="btn-primary btn-sm shrink-0 gap-1.5"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss"
              className="btn-icon h-8 w-8 shrink-0 rounded-lg"
            >
              <X size={16} />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
