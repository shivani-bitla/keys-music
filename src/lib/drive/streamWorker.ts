import { googleAuth } from './googleAuth';

/**
 * Registers public/sw.js, which adds the Drive Authorization header to media
 * range requests, and answers its token requests.
 */
let readyPromise: Promise<boolean> | null = null;

export function setupStreamWorker(): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return Promise.resolve(false);
  readyPromise ??= (async () => {
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const port = event.ports[0];
      if (event.data?.type !== 'token-request' || !port) return;
      if (event.data.invalid) googleAuth.invalidate();
      googleAuth
        .getToken()
        .then((token) => port.postMessage({ token }))
        .catch(() => port.postMessage({ token: null }));
    });
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    await navigator.serviceWorker.ready;
    // The first visit isn't controlled until the worker claims the page.
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      );
    }
    return true;
  })().catch((error) => {
    console.error('Stream worker failed to start', error);
    readyPromise = null;
    return false;
  });
  return readyPromise;
}
