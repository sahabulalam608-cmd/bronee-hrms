import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { NumberingProvider } from './components/ui/list-numbering';
import { setWaitingWorker } from './lib/pwa-update';
import './index.css';

/**
 * Service worker registration and update checks.
 *
 * A new deployment installs a waiting worker; the app shows the update prompt
 * instead of reloading on its own. Checks run at launch, whenever the app
 * returns to the foreground or regains focus/network, and every minute while
 * it stays open, so a pending update is always noticed.
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
        const syncWaiting = () => {
          const worker =
            registration.waiting ??
            (registration.installing?.state === 'installed' ? registration.installing : null);
          setWaitingWorker(worker);
        };
        registration.addEventListener('updatefound', () => {
          registration.installing?.addEventListener('statechange', syncWaiting);
          syncWaiting();
        });
        const checkForUpdate = () => {
          if (document.visibilityState !== 'visible' || !navigator.onLine) return;
          registration.update().then(syncWaiting).catch(() => {
            /* offline or a deploy in progress: the next check will retry */
          });
        };
        syncWaiting();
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
