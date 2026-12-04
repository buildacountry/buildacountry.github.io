// TERRAIN TOOL ON THE 3D MAP (30 Nov, Dev: "see how 3d map works give me there this feature not on game"). Opens with /map/?terrain.
// Runs INSIDE the 3D map (the map evals it, like builder.js), so it uses the map's own camera: drag = turn, right-drag / two fingers = move, wheel = zoom.
// Edits only DATA: map/terrain.json (the same file the game reads). Nothing is sent anywhere: Save downloads the file, Dev sends it to Claude.
// Only EMPTY land changes: not roads, paving, parks, named places, homes, the forest, the ranch, the beach or the old mountain.
(() => {
if (window.VTER) return;
const TILE = 128, N = 64, ST = TILE / N, NV = N + 1, NONE = -32768, sq = new Map(), kk = (ix, iz) => ix + ',' + iz;
const get = (ix, iz, make) => { const k = kk(ix, iz); let s = sq.get(k); if (!s && make) { s = { ix, iz, h: new Float32Array(NV * NV), w: new Float32Array(NV * NV).fill(NaN), mesh: null, wmesh: null, dirty: true, lock: null }; sq.set(k, s); } return s; };
function sample(which, x, z) { const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE), s = sq.get(kk(ix, iz)); if (!s) return which === 'w' ? NaN : 0;
  const A = s[which], fx = (x - ix * TILE) / ST, fz = (z - iz * TILE) / ST, i = Math.min(N - 1, Math.floor(fx)), j = Math.min(N - 1, Math.floor(fz)), u = fx - i, v = fz - j;
  return (A[j * NV + i] * (1 - u) + A[j * NV + i + 1] * u) * (1 - v) + (A[(j + 1) * NV + i] * (1 - u) + A[(j + 1) * NV + i + 1] * u) * v; }
const hAt = (x, z) => sample('h', x, z);

// ---- what is locked (built land) ----
const MD = window.VIN_MAPDATA || {}, HB = new Map(), hb = (x, z) => Math.floor(x / 32) + ',' + Math.floor(z / 32);
const RECTS = [];   // [x0, z0, x1, z1]
(MD.roads || []).forEach(([w, d, x, z]) => RECTS.push([x - w / 2 - 3, z - d / 2 - 3, x + w / 2 + 3, z + d / 2 + 3]));
(MD.flat || []).forEach(f => RECTS.push([f[1] - 2, f[2] - 2, f[1] + f[3] + 2, f[2] + f[4] + 2]));
(MD.places || []).forEach(p => RECTS.push([p[1] - 2, p[2] - 2, p[1] + p[3] + 2, p[2] + p[4] + 2]));
RECTS.forEach((r, n) => { for (let i = Math.floor(r[0] / 32); i <= Math.floor(r[2] / 32); i++) for (let j = Math.floor(r[1] / 32); j <= Math.floor(r[3] / 32); j++) { const k = i + ',' + j; (HB.get(k) || HB.set(k, []).get(k)).push(n); } });
const HH = new Map(); let homesN = -1;
const homeIdx = () => { if (typeof homes === 'undefined' || homes.length === homesN) return; homesN = homes.length; HH.clear(); homes.forEach(h => { if (h.x == null) return; const k = hb(h.x, h.z); (HH.get(k) || HH.set(k, []).get(k)).push(h); }); };
const CO = typeof COAST !== 'undefined' ? COAST : { shore: -820, mtn: null };
function editable(x, z) {
  if (z < CO.shore + 12) return false;
  if (CO.mtn && Math.hypot(x - CO.mtn.x, z - CO.mtn.z) < CO.mtn.r + 20) return false;
  if (window.VIN_FOREST && window.VIN_FOREST.d(x, z) < 1.03) return false;
  if (window.VIN_RANCH && window.VIN_RANCH.d(x, z) < 1.03) return false;
  for (const n of HB.get(hb(x, z)) || []) { const r = RECTS[n]; if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return false; }
  homeIdx(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of HH.get((Math.floor(x / 32) + i) + ',' + (Math.floor(z / 32) + j)) || []) if (Math.abs(x - h.x) < 14 && Math.abs(z - h.z) < 14) return false;
  return true; }
function lockOf(s) { if (s.lock) return s.lock; const L = new Float32Array(NV * NV), ox = s.ix * TILE, oz = s.iz * TILE, E = new Uint8Array((NV + 6) * (NV + 6));
  for (let j = -3; j < NV + 3; j++) for (let i = -3; i < NV + 3; i++) E[(j + 3) * (NV + 6) + i + 3] = editable(ox + i * ST, oz + j * ST) ? 1 : 0;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { if (!E[(j + 3) * (NV + 6) + i + 3]) continue; let k = 0, n = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { n++; k += E[(j + 3 + b) * (NV + 6) + i + 3 + a]; } L[j * NV + i] = (k / n) ** 2; }
  return s.lock = L; }

// ---- drawing (on the map the ground is not cut, so lakes sit just on top of it, coloured by depth) ----
const tmat = new THREE.MeshLambertMaterial({ vertexColors: true }), wmat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false });
const hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const G0 = [113, 152, 77], ROCK = [138, 128, 112], MUD = [150, 136, 98], SH = [77, 204, 189], DP = [15, 107, 158], lin = c => c / 255;   // the map draws without sRGB output, so colours go in as they are
function build(s) { const ox = s.ix * TILE, oz = s.iz * TILE, P = [], C = [], WP = [], WC = []; let any = false;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1, H = s.h, Wl = s.w;
    for (const [p, q, r] of [[a, c, b], [b, c, d]]) { const hp = H[p], hq = H[q], hr = H[r]; if (Math.abs(hp) < 0.04 && Math.abs(hq) < 0.04 && Math.abs(hr) < 0.04) continue; any = true;
      const pos = [p, q, r].map(k => [(k % NV) * ST, H[k] + 0.3, ((k / NV) | 0) * ST]);   // above the painted countryside sheet (y 0.22)
      const ux = pos[1][0] - pos[0][0], uy = H[q] - H[p], uz = pos[1][2] - pos[0][2], vx = pos[2][0] - pos[0][0], vy = H[r] - H[p], vz = pos[2][2] - pos[0][2];
      // 30 Nov (Dev: 'top is brownish'): green hills, rock only on cliffs and very high tops
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, ny1 = Math.abs(ny) / Math.hypot(nx, ny, nz), hm = (hp + hq + hr) / 3;
      const rk = Math.min(1, Math.max(0, (0.62 - ny1) / 0.3) * 0.85 + Math.max(0, (hm - 40) / 25)), dug = hm < -0.05 ? Math.min(1, -hm / 0.6) : 0, jit = 0.92 + hs(ox + i, oz + j, p === a ? 1 : 2) * 0.14;
      const col = [0, 1, 2].map(t => lin((G0[t] + (ROCK[t] - G0[t]) * rk + (MUD[t] - G0[t]) * dug) * jit));
      for (const v of pos) { P.push(v[0], v[1], v[2]); C.push(col[0], col[1], col[2]); } }
    for (const [p, q, r] of [[a, c, b], [b, c, d]]) { const ws = [Wl[p], Wl[q], Wl[r]]; if (ws.some(w => !(w === w))) continue; if (!(ws[0] - H[p] > 0.02 || ws[1] - H[q] > 0.02 || ws[2] - H[r] > 0.02)) continue;
      for (const k of [p, q, r]) { const dd = Math.min(1, Math.max(0, (Wl[k] - H[k]) / 2.6)); WP.push((k % NV) * ST, Math.max(Wl[k], 0) + 0.36, ((k / NV) | 0) * ST); for (let t = 0; t < 3; t++) WC.push(lin(SH[t] + (DP[t] - SH[t]) * dd)); } } }
  for (const m of [s.mesh, s.wmesh]) if (m) { scene.remove(m); m.geometry.dispose(); } s.mesh = s.wmesh = null;
  if (any) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    { const A = g.attributes.position.array; for (let i = 1; i < A.length; i += 3) if (A[i] < 0.3) A[i] = 0.3 + A[i] * 0.004; }   // the map's ground is not cut: dug ground is drawn just on top, lit as a hollow (normals from the real depth)
    s.mesh = new THREE.Mesh(g, tmat); s.mesh.position.set(ox, 0, oz); s.mesh.receiveShadow = true; s.mesh.castShadow = true; scene.add(s.mesh); }
  if (WP.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(WP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(WC, 3)); g.computeVertexNormals();
    s.wmesh = new THREE.Mesh(g, wmat); s.wmesh.position.set(ox, 0, oz); s.wmesh.renderOrder = 2; scene.add(s.wmesh); }
  s.dirty = false; }
const rebuild = () => { let n = 0; for (const s of sq.values()) if (s.dirty) { build(s); n++; } if (n) kick(600); };

// ---- the file ----
const b64 = a => { const u = new Uint8Array(a.buffer); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t); };
const unb64 = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
function load(J) { if (!J || !J.sq) return 0; for (const [k, v] of Object.entries(J.sq)) { const [ix, iz] = k.split(',').map(Number), s = get(ix, iz, true), H = unb64(v.h), Wl = v.w ? unb64(v.w) : null;
    for (let i = 0; i < NV * NV; i++) { s.h[i] = H[i] / 100; s.w[i] = Wl && Wl[i] !== NONE ? Wl[i] / 100 : NaN; } s.dirty = true; } rebuild(); return sq.size; }
function dump() { const out = { v: 1, made: new Date().toISOString(), sq: {} }; for (const [k, s] of sq) { let used = false; for (let i = 0; i < NV * NV; i++) if (Math.abs(s.h[i]) > 0.02 || s.w[i] === s.w[i]) { used = true; break; } if (!used) continue;
    const H = new Int16Array(NV * NV), Wl = new Int16Array(NV * NV); for (let i = 0; i < NV * NV; i++) { H[i] = Math.round(Math.max(-300, Math.min(320, s.h[i])) * 100); Wl[i] = s.w[i] === s.w[i] ? Math.round(s.w[i] * 100) : NONE; } out.sq[k] = { h: b64(H), w: b64(Wl) }; } return out; }

// ---- brushes ----
let tool = 'raise', size = 40, power = 1.5, paint = false, held = null, stroke = null; const undo = [];
function brush(x, z, dt) { const R = size, k = power, todo = [];
  for (let ix = Math.floor((x - R) / TILE); ix <= Math.floor((x + R) / TILE); ix++) for (let iz = Math.floor((z - R) / TILE); iz <= Math.floor((z + R) / TILE); iz++) {
    const key = kk(ix, iz); if (!stroke.saved.has(key)) { const s0 = sq.get(key); stroke.saved.set(key, s0 ? { h: s0.h.slice(), w: s0.w.slice() } : null); }
    const s = get(ix, iz, true), ox = ix * TILE, oz = iz * TILE, L = lockOf(s);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const vx = ox + i * ST, vz = oz + j * ST, d = Math.hypot(vx - x, vz - z); if (d >= R) continue; const f = (0.5 + 0.5 * Math.cos(Math.PI * d / R)) * L[j * NV + i]; if (f > 0) todo.push([s, j * NV + i, vx, vz, f]); } }
  let ring = Infinity; if (tool === 'water' && stroke.lv == null) for (let a = 0; a < 24; a++) ring = Math.min(ring, hAt(x + Math.cos(a / 24 * 6.283) * R * 1.05, z + Math.sin(a / 24 * 6.283) * R * 1.05));
  for (const [s, i, vx, vz, f] of todo) { const h = s.h[i];
    if (tool === 'raise') s.h[i] = Math.min(80, h + k * f * dt * 3);
    else if (tool === 'lower') s.h[i] = Math.max(-3, h - k * f * dt * 3);
    else if (tool === 'smooth') { const av = (hAt(vx + ST, vz) + hAt(vx - ST, vz) + hAt(vx, vz + ST) + hAt(vx, vz - ST)) / 4; s.h[i] = h + (av - h) * Math.min(1, f * dt * k * 6); }
    else if (tool === 'flatten') s.h[i] = h + (stroke.h0 - h) * Math.min(1, f * dt * k * 4);
    else if (tool === 'water') { if (stroke.lv == null) stroke.lv = ring - 0.15; const lv = stroke.lv, bot = lv - 0.3 - 2.6 * f;   // 30 Nov (Dev: 'water is not working'): the water brush digs its own lake (level fixed for the stroke) and fills it
        if (f > 0.12 && h > bot && h - lv < 3) s.h[i] = Math.max(bot, h - k * f * dt * 3); if (s.h[i] < lv - 0.05 && f > 0.12) s.w[i] = s.w[i] === s.w[i] ? Math.max(s.w[i], lv) : lv; }
    else if (tool === 'dry' && f > 0.2) s.w[i] = NaN;
    s.dirty = true; } }

// ---- picking + the brush ring ----
const RC = new THREE.Raycaster(), NDC = new THREE.Vector2(), PL = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), HIT = new THREE.Vector3(), cv = renderer.domElement;
function pick(cx, cy) { const r = cv.getBoundingClientRect(); NDC.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); RC.setFromCamera(NDC, camera);
  const h = RC.intersectObjects([...sq.values()].map(s => s.mesh).filter(Boolean), false)[0]; if (h) return [h.point.x, h.point.z]; return RC.ray.intersectPlane(PL, HIT) ? [HIT.x, HIT.z] : null; }
const ringM = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false })); ringM.renderOrder = 5; ringM.visible = false; scene.add(ringM);
function showRing(x, z) { const ok = editable(x, z); ringM.material.color.set(ok ? 0xffffff : 0xff5a4a); ringM.position.set(x, Math.max(0, hAt(x, z)) + 0.6, z); ringM.scale.setScalar(size); ringM.visible = paint; kick(300); }

// ---- the panel ----
const css = document.createElement('style'); css.textContent = '#vTer{position:fixed;right:16px;top:72px;width:520px;z-index:9000;background:rgba(255,253,246,.96);border-radius:14px;padding:8px 10px;font:600 13px system-ui,sans-serif;color:#1c2238;box-shadow:0 4px 18px rgba(0,0,0,.2);display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100vw - 32px);box-sizing:border-box}#vTer button{border:0;border-radius:10px;padding:7px 10px;background:#eef0e6;font:inherit;color:inherit;cursor:pointer}#vTer button.on{background:#2f8f6f;color:#fff}#vTer label{display:flex;gap:4px;align-items:center}#vTerMsg{flex-basis:100%;font-weight:500;font-size:12px;opacity:.8}';
document.head.appendChild(css); const P = document.createElement('div'); P.id = 'vTer';
P.innerHTML = '<button data-p="1">✋ Move map</button>' + [['raise', '⛰ Raise'], ['lower', '⛏ Lower'], ['smooth', '〰 Smooth'], ['flatten', '▭ Flatten'], ['water', '💧 Water'], ['dry', '☀ Dry']].map(([t, l]) => '<button data-t="' + t + '">' + l + '</button>').join('') +
  '<label>Size <input id="vTerS" type="range" min="5" max="300" value="40"></label><label>Power <input id="vTerK" type="range" min="2" max="60" value="15"></label><button data-a="undo">↶ Undo</button><button data-a="save">💾 Save</button><div id="vTerMsg">Terrain tool. Pick a tool, then drag on empty land. ✋ Move map to look around (drag = turn, right-drag = move, wheel = zoom).</div>';
document.body.appendChild(P); const msg = P.querySelector('#vTerMsg');
const sync = () => P.querySelectorAll('button').forEach(b => b.classList.toggle('on', !!(b.dataset.t === tool && paint) || !!(b.dataset.p && !paint)));
const setPaint = v => { paint = v; if (!paint) ringM.visible = false; sync(); kick(300); };
P.querySelector('[data-p]').onclick = () => setPaint(false);
P.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tool = b.dataset.t; setPaint(true); });
P.querySelector('#vTerS').oninput = e => { size = +e.target.value; }; P.querySelector('#vTerK').oninput = e => { power = e.target.value / 10; };
P.querySelector('[data-a="undo"]').onclick = () => { const u = undo.pop(); if (!u) { msg.textContent = 'Nothing to undo.'; return; } for (const [key, v] of u) { const s = sq.get(key); if (!s) continue; if (v) { s.h.set(v.h); s.w.set(v.w); } else { s.h.fill(0); s.w.fill(NaN); } s.dirty = true; } rebuild(); msg.textContent = 'Undone.'; };
P.querySelector('[data-a="save"]').onclick = () => { const J = dump(), t = JSON.stringify(J); try { localStorage.setItem('vin_terrain_draft', t); } catch (e) {} const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'terrain.json'; a.click();
  msg.textContent = 'Saved terrain.json (' + Object.keys(J.sq).length + ' squares). Send it to Claude to put it on the map and in the game.'; };
sync();

// ---- painting with the mouse / finger (only while a tool is chosen; otherwise the map moves as always) ----
cv.addEventListener('pointerdown', e => { if (!paint || e.button === 2) return; e.stopImmediatePropagation(); e.preventDefault(); controls.enabled = false; held = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  const p = pick(e.clientX, e.clientY); stroke = { saved: new Map(), h0: p ? hAt(p[0], p[1]) : 0 }; last = performance.now(); requestAnimationFrame(loop); }, true);
cv.addEventListener('pointermove', e => { if (held && e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; e.stopImmediatePropagation(); } if (paint) { const p = pick(e.clientX, e.clientY); if (p) showRing(p[0], p[1]); } }, true);
const end = e => { if (!held || e.pointerId !== held.id) return; held = null; controls.enabled = true; if (stroke && stroke.saved.size) { undo.push(stroke.saved); if (undo.length > 40) undo.shift(); } stroke = null; rebuild();
  try { localStorage.setItem('vin_terrain_draft', JSON.stringify(dump())); } catch (e2) {} };
cv.addEventListener('pointerup', end, true); cv.addEventListener('pointercancel', end, true);
let last = 0, buildT = 0;
function loop(t) { if (!held) return; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; const p = pick(held.x, held.y); if (p) { brush(p[0], p[1], dt); showRing(p[0], p[1]); }
  if (t > buildT) { buildT = t + 150; rebuild(); } kick(400); requestAnimationFrame(loop); }

// ---- start: the shared file, then your own unsaved work on top ----
fetch('terrain.json?v=' + Date.now(), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null).then(J => { load(J);
  try { const d = localStorage.getItem('vin_terrain_draft'); if (d) { load(JSON.parse(d)); msg.textContent = 'Your last draft is loaded. Pick a tool and drag on empty land.'; } } catch (e) {} });
window.VTER = { hAt, load, dump, sq, editable, look: (x, z, cx, cy, cz) => { controls.target.set(x, 0, z); camera.position.set(cx, cy, cz); controls.update(); kick(1500); }, setTool: (t, sz, pw) => { tool = t; if (sz) size = sz; if (pw) power = pw; setPaint(true); },
  stroke: (x, z, secs) => { stroke = { saved: new Map(), h0: hAt(x, z) }; for (let t = 0; t < secs; t += 0.05) brush(x, z, 0.05); undo.push(stroke.saved); stroke = null; rebuild(); } };
})();
