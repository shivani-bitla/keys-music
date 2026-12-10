/*
 * Keys Music streaming worker.
 *
 * <video> can't send an Authorization header, and Drive doesn't accept tokens in
 * URLs. The page points the element at ./drive-stream/<fileId>; this worker
 * turns that into an authorised Drive request, copying the browser's Range
 * header so streaming and seeking work natively (Drive answers 206).
 *
 * The worker can be stopped at any time, so it asks the page for a token over a
 * MessageChannel instead of relying on memory.
 */
const PREFIX = 'drive-stream/';
const DRIVE_MEDIA = 'https://www.googleapis.com/drive/v3/files/';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

function askForToken(client, invalid) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 10000);
    channel.port1.onmessage = (event) => {
      clearTimeout(timer);
      resolve(event.data && event.data.token);
    };
    client.postMessage({ type: 'token-request', invalid }, [channel.port2]);
  });
}

async function findClient(event) {
  const id = event.clientId || event.resultingClientId;
  const direct = id ? await self.clients.get(id) : null;
  if (direct) return direct;
  const all = await self.clients.matchAll({ type: 'window' });
  return all[0] || null;
}

async function stream(event, fileId) {
  const client = await findClient(event);
  if (!client) return new Response('No page to get a token from', { status: 401 });

  const url = `${DRIVE_MEDIA}${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
  const send = (token) => {
    const headers = new Headers({ Authorization: `Bearer ${token}` });
    const range = event.request.headers.get('Range');
    if (range) headers.set('Range', range);
    return fetch(url, { headers, signal: event.request.signal });
  };

  let token = await askForToken(client, false);
  if (!token) return new Response('Not signed in', { status: 401 });
  let response = await send(token);
  if (response.status === 401) {
    token = await askForToken(client, true);
    if (token) response = await send(token);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath + PREFIX)) return;
  const fileId = decodeURIComponent(url.pathname.slice((scopePath + PREFIX).length));
  event.respondWith(stream(event, fileId));
});
