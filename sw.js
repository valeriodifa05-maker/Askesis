// Askesis: tiene in cache i file dell'app perché funzioni anche offline.
// I dati personali NON passano di qui: restano nel browser del dispositivo.
const V = 37; // deve essere uguale a APP_VERSION in index.html: cambiarlo a ogni nuova versione
const CACHE = 'askesis-v' + V;
const ASSETS = ['./', './index.html', './foods.js', './brands.js', './nutri.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try { for (const u of ASSETS) {
      // "?v=" scavalca la copia temporanea di GitHub, che per qualche minuto può servire ancora i file vecchi
      const res = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + V, { cache: 'no-store' });
      if (!res.ok) throw new Error('manca ' + u);
      if (u === './index.html' || u === './') {
        const txt = await res.clone().text();
        // se arriva ancora la pagina vecchia, non installo: riprovo alla prossima apertura e intanto resta la versione che funziona
        if (!txt.includes('const APP_VERSION = ' + V + ';')) throw new Error('pagina non ancora aggiornata');
      }
      await c.put(u, res);
    } } catch (err) { await caches.delete(CACHE); throw err; } // niente copie a metà
  })());
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // tutto dalla copia sul dispositivo: la rete si usa solo se un file manca dalla cache.
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
