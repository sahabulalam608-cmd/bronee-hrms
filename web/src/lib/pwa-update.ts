/**
 * Shared state between the service-worker registration and the update prompt.
 *
 * A new worker waits until the user presses Refresh on the prompt. Dismissing
 * only hides the prompt for the current page session, so leaving and reopening
 * the installed app shows it again while the update is still pending.
 */
type Listener = () => void;

let waitingWorker: ServiceWorker | null = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeUpdate(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getWaitingWorker(): ServiceWorker | null {
  return waitingWorker;
}

export function setWaitingWorker(worker: ServiceWorker | null): void {
  if (waitingWorker === worker) return;
  waitingWorker = worker;
  emit();
}

/** Activates the waiting worker and reloads onto the new build once it takes over. */
export function applyPwaUpdate(): void {
  const worker = waitingWorker;
  if (!worker) {
    window.location.reload();
    return;
  }
  let reloading = false;
  const onControllerChange = () => {
    if (reloading) return;
    reloading = true;
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    window.location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  worker.postMessage({ type: 'SKIP_WAITING' });
  // Safety net: if the takeover event is missed, still switch to the new build.
  window.setTimeout(() => {
    if (!reloading) onControllerChange();
  }, 4000);
}
