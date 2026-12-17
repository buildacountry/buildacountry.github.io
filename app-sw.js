/* Vinland one-app shell (TEST, 18 Dec): keeps the app's files on the phone, so the second visit opens almost at once.
   Only for the app test pages (/app-test.html and the test map inside it, ?app): any other page of the site passes straight through, untouched.
   Pages, code, pictures, models: the kept copy at once, and a fresh copy is fetched behind, ready for next time (so a new version shows one visit later).
   .json (the map layout): from the internet first (3 s), the kept copy only when offline or slow.
   On the first visit the app hands over the list of files it already loaded, so the second visit is fast too.
   Never kept: the citizens list, votes, saves, logins (other sites: Google Sheets, Supabase), counters.
   Off switch: open /app-test.html?nosw (removes this worker and its files). A new VERSION clears the old files. */
const VERSION = 'vin-app-t3';
const appClients = new Set();   // pages of the app (found when they open)
const isAppUrl = u => u.pathname === '/app-test.html' || ((u.pathname.startsWith('/map/') || u.pathname.startsWith('/map-test/')) && u.searchParams.has('app'));   // 18 Dec: rehearsal uses the live /map/

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: 'window' })) if (isAppUrl(new URL(c.url))) appClients.add(c.id);
})()));

function fresh(req, ms) {   // internet first; the kept copy if it is slow or offline
  return new Promise(resolve => { let done = false; const fall = async () => { if (done) return; const c = await caches.match(req); if (c && !done) { done = true; resolve(c); } };
    const t = setTimeout(fall, ms);
    fetch(req).then(async r => { clearTimeout(t); if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then(ch => ch.put(req, cp)).catch(() => {}); }
      if (!done) { done = true; resolve(r); } }).catch(async () => { clearTimeout(t); const c = await caches.match(req); done = true; resolve(c || Response.error()); }); }); }
// the app's first visit: keep the files it already has (mostly straight from the browser's own cache)
self.addEventListener('message', e => { const d = e.data || {}; if (d.t !== 'keep' || !Array.isArray(d.urls)) return; if (e.source && e.source.id) appClients.add(e.source.id);
  e.waitUntil(caches.open(VERSION).then(ch => Promise.all(d.urls.slice(0, 300).map(u => { try { const x = new URL(u); if (x.origin !== self.location.origin) return null; } catch (er) { return null; }
    return ch.match(u).then(c => c || fetch(u, { credentials: 'same-origin' }).then(r => r && r.ok && r.type === 'basic' ? ch.put(u, r) : null)).catch(() => null); })))); });
function kept(req) {   // the kept copy at once, refreshed behind
  return caches.open(VERSION).then(async ch => { const c = await ch.match(req);
    const net = fetch(req).then(r => { if (r && r.ok && r.type === 'basic') ch.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
    return c || (await net) || Response.error(); }); }

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== self.location.origin) return;   // other sites (data, 3D engine on a CDN, counters): not touched
  if (req.mode === 'navigate') { if (!isAppUrl(u)) return; if (e.resultingClientId) appClients.add(e.resultingClientId); e.respondWith(kept(req)); return; }
  if (!appClients.has(e.clientId)) return;   // a page that is not the app: straight through
  if (/\.json$/.test(u.pathname) || req.headers.get('range')) { e.respondWith(fresh(req, 3000)); return; }
  e.respondWith(kept(req));
});
