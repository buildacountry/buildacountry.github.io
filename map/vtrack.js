/* Vinland · game analytics (STEP 2, 9 Dec, Dev). Test game only (?cozy&hud&lt): loaded next to front.js.
   Records small game actions ("finished Day 1") so we can see where players drop off and whether they come back.
   No free text, no messages, no contacts. Before login a random id saved on this phone; the server adds the @handle from the login token itself.
   Sent in batches: every 20 s and when the page closes (sendBeacon). At most 200 events a session. Nothing per frame.
   Use: VT.ev('task_done', { id: 'bench' })   VT.once('tour_step', { k: 2 }, 'tour2')   VT.ms() = ms since the page opened */
(() => {
  if (window.VT) return;
  const URL = 'https://whhohzvvxhzpcsdcyuks.supabase.co/functions/v1/social', MAX = 200, EVERY = 20000;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  const rnd = n => { let s = ''; const a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = Math.random() * 256; } for (const b of a) s += (b % 36).toString(36); return s; };
  let aid = ls('vin_aid'); if (!aid || !/^[a-z0-9]{16}$/.test(aid)) { aid = rnd(16); ls('vin_aid', aid); }   // this phone
  const sid = rnd(12);                                                                                          // this visit
  // where the visit came from: ?src=bio / story / reel … (kept for the whole visit, also across the 3D-map trip); else "direct"
  let src = (new URLSearchParams(location.search).get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
  if (src) ss('vin_src', src); else src = ss('vin_src') || 'direct';
  const tok = () => { try { const v = JSON.parse(ls('vin_session') || 'null'); return v && v.token && (!v.exp || new Date(v.exp) > new Date()) ? v.token : null; } catch (e) { return null; } };
  const Q = [], seen = new Set(), t0 = Date.now(); let n = 0, ended = false;
  // small values only: short keys, numbers or short plain words
  const tidy = p => { const o = {}; if (!p) return o; for (const k in p) { if (!/^[a-z]{1,3}$/.test(k)) continue; const v = p[k];
      if (typeof v === 'number' && isFinite(v)) o[k] = Math.round(v * 100) / 100; else if (typeof v === 'boolean') o[k] = v ? 1 : 0; else if (typeof v === 'string') o[k] = k === 'm' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, 100) : v.replace(/[^A-Za-z0-9 _.:\/-]/g, '').slice(0, 40); }
    return o; };
  const ev = (name, p) => { if (n >= MAX || !/^[a-z0-9_]{2,24}$/.test(name)) return; n++; Q.push([name, tidy(p), Date.now()]); };
  const once = (name, p, key) => { const k = key || name; if (seen.has(k)) return; seen.add(k); ev(name, p); };
  const body = () => JSON.stringify({ action: 'track', aid, sid, src, token: tok() || undefined, ev: Q.splice(0, 50) });
  const flush = () => { if (!Q.length) return; const b = body(); try { fetch(URL, { method: 'POST', body: b, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {}); } catch (e) {} if (Q.length) flush(); };
  const beacon = () => { while (Q.length) { const b = body(); let ok = false; try { ok = navigator.sendBeacon && navigator.sendBeacon(URL, new Blob([b], { type: 'text/plain' })); } catch (e) {} if (!ok) try { fetch(URL, { method: 'POST', body: b, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {}); } catch (e) {} } };
  setInterval(flush, EVERY);
  const end = () => { if (!ended) { ended = true; ev('session_end', { s: Math.round((Date.now() - t0) / 1000) }); } beacon(); };
  addEventListener('pagehide', end); document.addEventListener('visibilitychange', () => { if (document.hidden) beacon(); });
  // errors: message cut to 100 characters, the file's name and the line; the same error once a visit, at most 10
  let errs = 0; const err = (m, f, l) => { if (errs >= 10) return; const key = 'e:' + m + f + l; if (seen.has(key)) return; seen.add(key); errs++; ev('error', { m: String(m || '?'), f: String(f || '').split('?')[0].split('/').pop(), l: +l || 0 }); };
  addEventListener('error', e => { if (e && e.message) err(e.message, e.filename, e.lineno); });
  addEventListener('unhandledrejection', e => { const r = e && e.reason; err('promise: ' + (r && r.message || String(r)), r && r.fileName, r && r.lineNumber); });
  const ua = navigator.userAgent || '', ig = /Instagram/i.test(ua), mob = /Android|iPhone|iPad|Mobile/i.test(ua) || (matchMedia && matchMedia('(pointer: coarse)').matches);
  ev('session_start', { ig, mob, lv: +ls('vin_lvpk') || 1, li: !!tok() });
  window.VT = { ev, once, flush, ms: () => Math.round(performance.now()), aid, sid, src };
})();
