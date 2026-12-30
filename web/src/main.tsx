import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { NumberingProvider } from './components/ui/list-numbering';
import './index.css';

/**
 * Service worker registration and update checks.
 *
 * Installed home-screen apps and open tabs pick up a new deployment without
 * being reinstalled or manually refreshed:
 * - every deploy changes `/sw.js`, whose new worker skips the waiting phase
 *   and claims every open client;
 * - the page reloads once as soon as that new worker takes over;
 * - update checks run at launch, whenever the app returns to the foreground
 *   or regains focus/network, and every minute while it stays open.
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const sw = navigator.serviceWorker;
    // The first worker to claim a brand-new visitor must not trigger a reload;
    // every later takeover (an update) relaunches the app onto the new build.
    let hasSeenController = Boolean(sw.controller);
    let reloading = false;

    sw.addEventListener('controllerchange', () => {
      if (!hasSeenController) {
        hasSeenController = true;
        return;
      }
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });

    const register = async () => {
      try {
        const registration = await sw.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
        const checkForUpdate = () => {
          if (document.visibilityState !== 'visible' || !navigator.onLine) return;
          registration.update().catch(() => {
            /* offline or a deploy in progress: the next check will retry */
          });
        };
        checkForUpdate();
        document.addEventListener('visibilitychange', checkForUpdate);
        window.addEventListener('focus', checkForUpdate);
        window.addEventListener('online', checkForUpdate);
        window.setInterval(checkForUpdate, 60_000);
      } catch {
        /* the app works without the offline shell */
      }
    };
    void register();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <NumberingProvider>
        <App />
      </NumberingProvider>
    </BrowserRouter>
  </StrictMode>,
);
