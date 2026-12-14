/**
 * Service Worker — Lista del Súper v6
 * La app abre SIEMPRE desde la copia del celular (al instante, haya o no señal)
 * y en segundo plano descarga la versión nueva para la siguiente vez.
 * Google Drive y el inicio de sesión nunca se guardan en caché.
 */
const CACHE  = 'super-lista-v6';
const ASSETS = ['./index.html','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'];

self.addEventListener('install',  e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Guarda en caché una respuesta correcta */
function put(req, res){
  if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
  return res;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Tipografía (Google Fonts) → caché primero. Va antes que la regla de googleapis
  // porque fonts.googleapis.com también termina en googleapis.com.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => put(e.request, res))));
    return;
  }

  // APIs de Google (Drive, inicio de sesión) → siempre red, nunca caché
  if (url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('accounts.google.com')) {
    e.respondWith(fetch(e.request).catch(() =>
      new Response(JSON.stringify({error:'offline'}), {status:503, headers:{'Content-Type':'application/json'}})
    ));
    return;
  }

  // La página → abre al instante desde la copia guardada y actualiza en segundo plano.
  // Así una red lenta o colgada nunca deja la app en la pantalla verde.
  if (e.request.mode === 'navigate') {
    const fresh = fetch(e.request).then(res => put('./index.html', res));
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match('./index.html').then(hit => hit || fresh));
    return;
  }

  // Íconos y demás archivos propios → caché primero
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => put(e.request, res))));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
