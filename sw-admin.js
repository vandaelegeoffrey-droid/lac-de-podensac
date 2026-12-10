// Service worker de l'admin : sert uniquement à recevoir un contact partagé
// depuis l'appli Contacts (Web Share Target). Toutes les autres requêtes
// passent normalement par le réseau.
const SHARE_PATH = '/partage-contact';
const CACHE = 'admin-partage';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || !url.pathname.endsWith(SHARE_PATH)) return;
  event.respondWith((async () => {
    const base = url.pathname.slice(0, -SHARE_PATH.length) + '/';
    try {
      const form = await event.request.formData();
      const parts = [];
      for (const f of form.getAll('contact')) if (f && typeof f.text === 'function') parts.push(await f.text());
      const text = [form.get('title') || '', form.get('text') || '', ...parts].filter(Boolean).join('\n');
      const cache = await caches.open(CACHE);
      await cache.put(base + 'partage-contact-recu', new Response(text, { headers: { 'Content-Type': 'text/plain;charset=utf-8' } }));
    } catch (e) {
      // on redirige quand même : l'admin affichera « rien reçu »
    }
    return Response.redirect(base + 'admin.html?partage=1', 303);
  })());
});
