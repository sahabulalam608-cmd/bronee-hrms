import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { NumberingProvider } from './components/ui/list-numbering';
import './index.css';

/**
 * Service worker registration.
 *
 * The worker takes over as soon as a new build is deployed, so an open tab
 * reloads itself and never keeps serving the previous version.
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) window.location.reload();
    });
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      /* the app works without the offline shell */
    });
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
