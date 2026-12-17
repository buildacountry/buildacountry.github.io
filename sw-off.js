/* Vinland app: SWITCH-OFF worker (rollback, 18 Dec). Not in use.
   If the app ever misbehaves for everyone: copy this file over sw.js (same name, sw.js) and deploy. Every phone that has the app worker
   picks this up on its next visit (or within 24 h): it deletes the kept files, removes itself, and reloads the open pages once,
   so they load fresh from the internet. Nothing else on the phone is touched (logins, saves stay). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^vin-app/.test(k)) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) { try { await c.navigate(c.url); } catch (er) {} }
})()));
