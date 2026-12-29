/* Vinland app (live 18 Dec): keeps the app's files on the phone, so the second visit opens almost at once.
   Only for the app: the home page (/, /index.html) and the map inside it (/map/?app). Every other page of the site (the game, stats, /map/ opened
   on its own, admin) passes straight through, untouched.
   29 Dec (Dev saw an old page after an update): PAGES and code without a ?v= number ask the internet first (a tiny "has it changed?" question, no download when
   nothing changed); the kept copy only when that takes longer than 2 s or you are offline. So a new version shows on the very next visit.
   Pictures, models and code with a ?v= number: the kept copy at once, and a fresh copy is fetched behind.
   Pages are kept by their address without the ?… part (a login link's code is never stored).
   .json (the map layout): from the internet first (3 s), the kept copy only when offline or slow.
   On the first visit the app hands over the list of files it already loaded, so the second visit is fast too.
   Never kept: the citizens list, votes, saves, logins (other sites: Google Sheets, Supabase), counters.
   Off switch: /?nosw on one phone. For everyone: replace this file with sw-off.js (see the note there). A new VERSION clears the old files. */
const VERSION = 'vin-app-2';
const appClients = new Set();   // pages of the app (found when they open)
const isAppUrl = u => u.pathname === '/' || u.pathname === '/index.html' || (u.pathname.startsWith('/map/') && u.searchParams.has('app'));
const pageKey = u => u.origin + u.pathname + (u.pathname.startsWith('/map/') ? '?app' : '');   // one kept copy per page, whatever the ?… part
self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => { if (isAppUrl(new URL(c.url))) appClients.add(c.id); })).catch(() => {});   // after the phone restarts the worker: find the open app pages again

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
  for (const c of await self.clients.matchAll({ type: 'window' })) if (isAppUrl(new URL(c.url))) appClients.add(c.id);
})()));

let slowAt = 0;   // slow internet noticed: for 20 s the kept copies come at once, so you never wait again and again
function fresh(req, ms, key) {   // internet first; the kept copy if it is slow or offline. 'no-cache' = always ask the server (GitHub lets a browser keep a file for 10 minutes)
  key = key || req; const ask = () => typeof key === 'string' ? fetch(key, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' });
  return new Promise(resolve => { let done = false; const fall = async () => { if (done) return; const c = await caches.match(key); if (c && !done) { done = true; resolve(c); } };
    if (Date.now() - slowAt < 20000) ms = 0; const t = setTimeout(() => { if (ms) slowAt = Date.now(); fall(); }, ms);
    ask().then(async r => { clearTimeout(t); if (!done) slowAt = 0; if (r && r.ok && !r.redirected) { const cp = r.clone(); caches.open(VERSION).then(ch => ch.put(key, cp)).catch(() => {}); }
      if (!done) { done = true; resolve(r); } }).catch(async () => { clearTimeout(t); if (done) return; const c = await caches.match(key); done = true; resolve(c || Response.error()); }); }); }
// the app's first visit: keep the files it already has (mostly straight from the browser's own cache)
self.addEventListener('message', e => { const d = e.data || {}; if (d.t !== 'keep' || !Array.isArray(d.urls)) return; if (e.source && e.source.id) appClients.add(e.source.id);
  e.waitUntil(caches.open(VERSION).then(ch => Promise.all(d.urls.slice(0, 300).map(u => { try { const x = new URL(u); if (x.origin !== self.location.origin) return null; } catch (er) { return null; }
    const x = new URL(u), k = isAppUrl(x) ? pageKey(x) : u;   // the app's own pages: kept without the ?… part
    return ch.match(k).then(c => c || fetch(isAppUrl(x) ? k : u, { credentials: 'same-origin' }).then(r => r && r.ok && r.type === 'basic' && !r.redirected ? ch.put(k, r) : null)).catch(() => null); })))); });
function kept(req, key) {   // the kept copy at once, refreshed behind
  key = key || req; return caches.open(VERSION).then(async ch => { const c = await ch.match(key);
    const net = fetch(req).then(r => { if (r && r.ok && r.type === 'basic' && !r.redirected) ch.put(key, r.clone()).catch(() => {}); return r; }).catch(() => null);
    return c || (await net) || Response.error(); }); }

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== self.location.origin) return;   // other sites (data, 3D engine on a CDN, counters): not touched
  if (req.mode === 'navigate') { if (!isAppUrl(u)) return; if (e.resultingClientId) appClients.add(e.resultingClientId); e.respondWith(fresh(req, 2000, pageKey(u))); return; }
  if (!appClients.has(e.clientId)) return;   // a page that is not the app: straight through
  if (/\.json$/.test(u.pathname) || req.headers.get('range')) { e.respondWith(fresh(req, 3000)); return; }
  if (/\.(js|css)$/.test(u.pathname) && !u.searchParams.has('v')) { e.respondWith(fresh(req, 2000)); return; }
  e.respondWith(kept(req));
});
