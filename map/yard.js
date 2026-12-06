/* Vinland · Home + yard designer (5 Dec, Dev's step 3 brief). Test game only (map/?cozy&hud&lt), new-cut plots only (NC41a…).
   Three layers, one simple rule:
     1. HOUSE  = pick a ready kit home + customise it (colours, roof, door, windows, add-ons)
     2. OBJECTS = snap to a 1 m grid (fence / hedge rows auto-connect; pool, bench, lamp, mailbox)
     3. NATURE = draw (stone path, pond) and paint (trees, flowers, bushes) freely; lines are smoothed and kept inside the plot
   The game (cozy2-test.js) gives a small host object (CZ.yardHost) and this file does the rest. Nothing here costs coins.
   Record (saved per plot, v: 2): { v, home: { k, wall, roof, door, roofType, win, porch, balcony, garage }, grid: [[type, i, j, rot, paint?]], paths: [[[x, z]...]], ponds: [[[x, z]...]], plants: [[type, x, z, s]] }
   x / z are plot metres from the plot centre, +z = the road side.
   6 Dec (Dev, small_spaces reel, outside only): drag to fill rows that turn corners (fence, hedge, garden wall, path tiles, veg bed); tap a piece for round
   ✥ / 🗑 / 🧹 / ✕ buttons and white end handles you drag to fill more; 🖌 Paint tab (15 paints; stone, brick and planks are patterns on walls and path tiles). */
(function () {
  'use strict';
  const T = window.THREE;
  const HOMES = [   // the 4 test homes. The home-design thread is making them as kit pieces; until they exist a close kit house stands in.
    { k: 'homeCottage', fb: 'sbCottage', name: 'Cottage' }, { k: 'homeModern', fb: 'ndModern', name: 'Modern box' },
    { k: 'homeBeach', fb: 'ndBungalow', name: 'Beach house' }, { k: 'homeTownhouse', fb: 'gdDetached', name: 'Brick townhouse' }];
  const COL = { wall: ['#f6f0e2', '#f3e2a0', '#f2cfb3', '#c9d8b6', '#c8dbe6', '#e3d8c4'], roof: ['#c8603f', '#b5543a', '#5b5f66', '#4f9a86', '#8a5a3a'], door: ['#47684a', '#3f5866', '#b5543a', '#c9922e', '#7a4f34', '#f6f3ea'] };
  const ROOFS = ['gable', 'hip', 'flat'], WINS = ['plain', 'shutters', 'tall', 'arch'], ADDONS = ['porch', 'balcony', 'garage'];
  const ITEMS = {   // grid objects: [width, depth] in 1 m tiles (at rot 0), and the name on the button
    fence: { fp: [1, 1], name: 'Wood fence', ic: '🪵', row: true }, hedge: { fp: [1, 1], name: 'Hedge', ic: '🌿', row: true },
    wall: { fp: [1, 1], name: 'Garden wall', ic: '🧱', row: true, pv: 'stone' }, pave: { fp: [1, 1], name: 'Path tiles', ic: '🟫', row: true, pv: 'stone' }, bed: { fp: [1, 1], name: 'Veg bed', ic: '🥕', row: true },
    pool: { fp: [4, 6], name: 'Pool', ic: '🏊' }, bench: { fp: [2, 1], name: 'Bench', ic: '🪑' }, lamp: { fp: [1, 1], name: 'Lamp', ic: '💡' }, mailbox: { fp: [1, 1], name: 'Mailbox', ic: '📫' } };
  const NATURE = { path: { name: 'Stone path', ic: '🪨', draw: true }, pond: { name: 'Pond', ic: '💧', draw: true, closed: true },
    tree: { name: 'Tree', ic: '🌳', gap: 3.4 }, pine: { name: 'Pine', ic: '🌲', gap: 3.2 }, flowerPink: { name: 'Pink flowers', ic: '🌸', gap: 0.7 }, flowerGold: { name: 'Gold flowers', ic: '🌼', gap: 0.7 }, bush: { name: 'Bush', ic: '🌿', gap: 1.5 } };
  const PLANTS = ['tree', 'pine', 'flowerPink', 'flowerGold', 'bush'];
  // 6 Dec (Dev, from the small_spaces reel): the paint brush. Any paint goes on the house walls / roof, fences, garden walls and path tiles.
  // stone / brick / planks also change the MATERIAL of walls and path tiles (a pattern), on the house and fences they are just the colour.
  const PAINTS = [['wood', 'Wood', '#b98a5a'], ['white', 'White', '#f4f1ea'], ['stone', 'Stone', '#aaa498', 1], ['brick', 'Brick', '#b5543a', 1], ['planks', 'Planks', '#a8754a', 1], ['charcoal', 'Charcoal', '#4a4744'],
    ['sage', 'Sage', '#8fae8b'], ['sand', 'Sand', '#e3d2a8'], ['butter', 'Butter', '#f3e2a0'], ['peach', 'Peach', '#f2cfb3'], ['sky', 'Sky', '#c8dbe6'], ['terra', 'Terracotta', '#c8603f'], ['slate', 'Slate', '#5b5f66'], ['teal', 'Teal', '#4f9a86'], ['green', 'Green', '#47684a']];
  const PC = Object.fromEntries(PAINTS.map(p => [p[0], p[2]])), PAINTABLE = { fence: 1, wall: 1, pave: 1 };
  const texs = {}, tex = k => texs[k] || (texs[k] = (() => {   // small hand-drawn patterns, made once (128 px canvases, no downloads)
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), R = n => { let x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    if (k === 'stone') { c.fillStyle = '#7d776c'; c.fillRect(0, 0, 128, 128); let n = 1; for (let y = 0; y < 128; y += 32) { let x = -R(n++) * 30; while (x < 128) { const w = 28 + R(n++) * 26; c.fillStyle = ['#b3ada1', '#a49e92', '#bdb7aa', '#9b9588'][Math.floor(R(n++) * 4)]; c.beginPath(); c.roundRect ? c.roundRect(x + 2, y + 2, w - 4, 28, 6) : c.rect(x + 2, y + 2, w - 4, 28); c.fill(); x += w; } } }
    else if (k === 'brick') { c.fillStyle = '#e4d8c4'; c.fillRect(0, 0, 128, 128); let n = 3; for (let r = 0; r < 8; r++) for (let x = (r % 2) * -16; x < 128; x += 32) { c.fillStyle = ['#b5543a', '#a84b33', '#bf5e42', '#9f4630'][Math.floor(R(n++) * 4)]; c.fillRect(x + 1.5, r * 16 + 1.5, 29, 13); } }
    else { c.fillStyle = '#6e4a2c'; c.fillRect(0, 0, 128, 128); let n = 7; for (let r = 0; r < 6; r++) { c.fillStyle = ['#a8754a', '#9c6b42', '#b17f52'][r % 3]; c.fillRect(0, r * 21.3 + 1, 128, 19.3); c.fillStyle = 'rgba(60,35,20,.35)'; c.fillRect(Math.floor(R(n++) * 100) + 10, r * 21.3 + 1, 2, 19.3); } }
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 2; return t; })());
  const paintMat = (v, d) => { const k = PC[v] ? v : d; if (!PAINTS.find(p => p[0] === k)[3]) return mat(PC[k]); const mk = 'tex:' + k; let m = mats.get(mk); if (!m) { m = new T.MeshLambertMaterial({ color: '#ffffff', map: tex(k) }); mats.set(mk, m); } return m; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mats = new Map(), mat = (c, o = {}) => { const k = c + JSON.stringify(o); let m = mats.get(k); if (!m) { m = new T.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } return m; };
  const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
  const boxG = (w, h, d) => geo('b' + w + ',' + h + ',' + d, () => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0));

  // ---------- smoothing helpers (paths and ponds never look broken) ----------
  const chaikin = (pts, closed, n = 2) => { let P = pts; for (let k = 0; k < n; k++) { const out = []; const L = P.length; for (let i = 0; i < (closed ? L : L - 1); i++) { const a = P[i], b = P[(i + 1) % L]; out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (!closed) { out.unshift(P[0]); out.push(P[L - 1]); } P = out; } return P; };
  const resample = (pts, step) => { const out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t0 = 0; while (acc + d - t0 >= step) { const t = t0 + step - acc; out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t0 = t; acc = 0; } acc += d - t0; } const last = pts[pts.length - 1], o = out[out.length - 1]; if (Math.hypot(last[0] - o[0], last[1] - o[1]) > step * 0.3) out.push(last); return out; };

  // ---------- one plot's look (used for editing AND for everyone's saved yards) ----------
  function layout(P) {   // fixed parts of the plot in plot metres: the gate is at x 0 on the road side, the driveway on the +x side
    const W = P.w || 32, D = P.d || 28, ds = P.ry < 0 ? 1 : -1;   // the map draws the driveway on plot +x when the plot faces west (ry < 0), on -x when it faces east
    return { W, D, ds, gateX: 0, driveX0: ds > 0 ? W / 2 - 6.3 : -W / 2 + 2.7, driveX1: ds > 0 ? W / 2 - 2.7 : -W / 2 + 6.3, driveZ: D / 2 - 10, houseFront: D / 2 - 6, houseX: -3 * ds };
  }
  function strip(g) {
    g.updateMatrixWorld(true); const ms = []; g.traverse(o => { if (o.isMesh) { const b = new T.Box3().setFromObject(o); ms.push([o, b]); } });
    let core = null, cv = 0; ms.forEach(([o, b]) => { const s = b.getSize(new T.Vector3()); if (s.y < 1.5) return; const v = s.x * s.y * s.z; if (v > cv) { cv = v; core = b; } });
    if (!core) return; const c = core.clone().expandByVector(new T.Vector3(1.2, 0, 2.2));
    ms.forEach(([o, b]) => { const s = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()); const slab = s.y < 0.4 && s.x * s.z > 12, out = m.x < c.min.x || m.x > c.max.x || m.z < c.min.z || m.z > c.max.z, low = b.max.y < 1.3 && !(m.x > core.min.x && m.x < core.max.x && m.z > core.min.z - 0.2 && m.z < core.max.z + 2.4);
      if (slab || out || low) o.parent.remove(o); }); }
  function buildHouse(K, h, L) {
    const H = HOMES.find(x => x.k === h.k) || HOMES[0], fn = K && (K[H.k] || K[H.fb]); let g;
    try { g = fn ? fn({ wall: h.wall, roof: h.roof, door: h.door, roofType: h.roofType, windows: h.win, porch: !!h.porch, balcony: !!h.balcony, garage: !!h.garage }) : null; } catch (e) { g = null; }
    if (!g) { g = new T.Group(); g.add(mesh(boxG(11, 6, 9), mat(h.wall || '#f6f0e2'))); }
    if (!(K && K[H.k])) strip(g);   // a stand-in kit house brings its own little garden: keep only the house
    g.scale.setScalar(K && K[H.k] ? 1 : 1.25);
    const b = new T.Box3().setFromObject(g); g.position.set(L.houseX - (b.min.x + b.max.x) / 2, 0, L.houseFront - b.max.z);   // front edge 6 m behind the fence
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const out = new T.Group(); out.add(g); const bb = new T.Box3().setFromObject(out); out.userData.box = [bb.min.x, bb.min.z, bb.max.x, bb.max.z]; out.userData.door = [L.houseX, L.houseFront]; return out;
  }
  // row tiles (fence, hedge, garden wall, path tiles, veg bed): each tile is a post / pier / slab and an arm to its +x / +z neighbour of the same kind,
  // so rows join up by themselves (corners, ends, gaps). 6 Dec: drawn as a few InstancedMeshes per yard (one per shape + paint), so long fences cost the phone almost nothing.
  const ROWS = { fence: 1, hedge: 1, wall: 1, pave: 1, bed: 1 };
  function buildRows(grid, L) {
    const g = new T.Group(), at = new Map(); grid.forEach(([t, i, j, r, v]) => { if (ROWS[t]) at.set(i + ',' + j, [t, v]); });
    const X = i => -L.W / 2 + i + 0.5, Z = j => -L.D / 2 + j + 0.5, same = (t, i, j) => { const q = at.get(i + ',' + j); return q && q[0] === t; };
    const bins = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S3 = new T.Vector3();
    const put = (gk, gf, m, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, shadow = true) => { const k = gk + '|' + m.uuid; let b = bins.get(k); if (!b) bins.set(k, b = { g: geo(gk, gf), m, list: [], shadow }); Q.setFromAxisAngle(V.set(0, 1, 0), ry); M.compose(V.set(x, y, z), Q, S3.set(sx, sy, sz)); b.list.push(M.clone()); };
    const leaf = mat('#4f8a42'), leaf2 = mat('#5e9a4e'), soil = mat('#6b4a32'), soilTop = mat('#5a3d28'), sprout = mat('#6fae4f'), sprout2 = mat('#8cc063'), carrot = mat('#e88a3a'), cap = mat('#d8d2c4');
    at.forEach(([t, v], k) => { const [i, j] = k.split(',').map(Number), x = X(i), z = Z(j), e = same(t, i + 1, j), s = same(t, i, j + 1);
      if (t === 'fence') { const w = paintMat(v, 'wood'); put('fPost', () => boxG(0.18, 1.05, 0.18), w, x, 0, z); put('fCap', () => boxG(0.24, 0.06, 0.24), w, x, 1.05, z);
        if (e) [0.4, 0.8].forEach(y => put('fRailX', () => boxG(1, 0.09, 0.07), w, x + 0.5, y, z)); if (s) [0.4, 0.8].forEach(y => put('fRailZ', () => boxG(0.07, 0.09, 1), w, x, y, z + 0.5)); }
      else if (t === 'hedge') { put('hedge', () => boxG(1.02, 1, 1.02), (i + j) % 2 ? leaf : leaf2, x, 0, z, 1, 1.15 + ((i * 7 + j * 3) % 3) * 0.05, 1); }
      else if (t === 'wall') { const w = paintMat(v, 'stone'); put('wPier', () => boxG(0.5, 0.86, 0.5), w, x, 0, z); put('wPCap', () => boxG(0.58, 0.08, 0.58), cap, x, 0.86, z);
        if (e) { put('wArmX', () => boxG(1, 0.72, 0.4), w, x + 0.5, 0, z); put('wCapX', () => boxG(1, 0.07, 0.46), cap, x + 0.5, 0.72, z); }
        if (s) { put('wArmZ', () => boxG(0.4, 0.72, 1), w, x, 0, z + 0.5); put('wCapZ', () => boxG(0.46, 0.07, 1), cap, x, 0.72, z + 0.5); } }
      else if (t === 'pave') { put('pave', () => boxG(0.96, 0.07, 0.96), paintMat(v, 'stone'), x, 0.02, z, 1, 1, 1, 0, false); }
      else if (t === 'bed') { put('bedBox', () => boxG(0.98, 0.24, 0.98), soil, x, 0, z, 1, 1, 1, 0, false); put('bedTop', () => boxG(0.86, 0.02, 0.86), soilTop, x, 0.24, z, 1, 1, 1, 0, false);
        const ax = e || (!s && !same(t, i, j - 1));   // the plants run along the bed
        [-0.22, 0.22].forEach((o, n) => { const px = ax ? x + o : x, pz = ax ? z : z + o, h = (i * 3 + j * 5 + n) % 3;
          put('sprout', () => new T.IcosahedronGeometry(0.17, 0).translate(0, 0.17, 0), h === 2 ? sprout2 : sprout, px, 0.24, pz, 1, 0.8 + h * 0.15, 1, i + j + n);
          if (h === 1) put('carrot', () => new T.ConeGeometry(0.05, 0.12, 5).rotateX(Math.PI).translate(0, 0.04, 0), carrot, px + 0.1, 0.26, pz + 0.08, 1, 1, 1, 0, false); }); } });
    const bs = new T.Sphere(new T.Vector3(0, 1, 0), Math.hypot(L.W, L.D) / 2 + 1);   // instances spread over the whole plot: cull by the plot, not by one tile
    bins.forEach(b => { const gg = b.g.clone(); gg.boundingSphere = bs; const im = new T.InstancedMesh(gg, b.m, b.list.length); b.list.forEach((m, n) => im.setMatrixAt(n, m)); im.castShadow = b.shadow; im.receiveShadow = true; im.userData.rows = 1; g.add(im); });
    return g;
  }
  function buildItem(K, t, rot, user) {   // one grid object, centred on its footprint
    const g = new T.Group();
    if (t === 'pool') { g.add(mesh(boxG(4, 0.25, 6), mat('#f4efe2'))); const w = mesh(geo('poolW', () => new T.PlaneGeometry(3.3, 5.3).rotateX(-Math.PI / 2)), mat('#4ab3dc', { emissive: '#2a9cc8', emissiveIntensity: 0.45 }), 0, 0.27, 0); w.castShadow = false; g.add(w); g.add(mesh(boxG(0.6, 0.6, 0.15), mat('#c9c2b2'), 1.2, 0.25, -3)); }
    else if (t === 'bench') { if (K && K.bench) { const b = K.bench({}); g.add(b); } else { g.add(mesh(boxG(1.8, 0.45, 0.5), mat('#8a5a3a'))); } }
    else if (t === 'lamp') { if (K && K.streetLamp) { const l = K.streetLamp({}); l.scale.setScalar(0.72); g.add(l); } else g.add(mesh(boxG(0.15, 3, 0.15), mat('#3a3a3a'))); const glow = mesh(geo('lampG', () => new T.SphereGeometry(0.28, 8, 6)), mat('#fff3c4', { emissive: '#ffd77a', emissiveIntensity: 1 }), 0, 3.25, 0); glow.castShadow = false; g.add(glow); const halo = new T.Mesh(geo('halo', () => new T.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2)), haloM()); halo.position.y = 0.06; halo.castShadow = false; g.add(halo); }
    else if (t === 'mailbox') { g.add(mesh(boxG(0.12, 1, 0.12), mat('#3a3a3a'))); g.add(mesh(boxG(0.45, 0.38, 0.65), mat('#c8603f'), 0, 1, 0));
      if (user) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#f6f0e2'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#3a2a20'; c.textAlign = 'center'; const nm = '@' + user; c.font = 'bold ' + Math.min(34, Math.floor(430 / nm.length)) + 'px sans-serif'; c.fillText(nm, 128, 44);
        const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; const s = new T.Mesh(new T.PlaneGeometry(0.9, 0.22), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })); s.position.set(0, 1.55, 0); g.add(s); } }
    g.rotation.y = rot * Math.PI / 2; return g;
  }
  let hM = null; const haloM = () => hM || (hM = new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  const fpOf = (t, rot) => { const f = ITEMS[t].fp; return rot % 2 ? [f[1], f[0]] : f; };
  function buildPath(pts) {   // a ribbon of pale stone with darker edge stones
    const g = new T.Group(); if (pts.length < 2) return g; const P = resample(chaikin(pts, false, 3), 0.5), half = 0.75, pos = [], idx = [], ed = [];
    P.forEach((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const nx = -dz, nz = dx;
      pos.push(p[0] + nx * half, 0.05, p[1] + nz * half, p[0] - nx * half, 0.05, p[1] - nz * half); if (k) { const q = k * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
      if (k % 2 === 0) ed.push([p[0] + nx * (half + 0.1), p[1] + nz * (half + 0.1)], [p[0] - nx * (half + 0.1), p[1] - nz * (half + 0.1)]); });
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    const rib = new T.Mesh(gg, mat('#d9cdb4', { side: T.DoubleSide })); rib.receiveShadow = true; g.add(rib);
    const sg = geo('edgeStone', () => new T.DodecahedronGeometry(0.16, 0)), sm = mat('#9c927f'), im = new T.InstancedMesh(sg, sm, ed.length), M = new T.Matrix4();
    ed.forEach(([x, z], k) => { M.makeScale(1, 0.55, 1).setPosition(x, 0.06, z); im.setMatrixAt(k, M); }); g.add(im);
    for (let k = 1; k < P.length - 1; k += 3) { const s = mesh(boxG(0.55, 0.04, 0.45), mat('#c4b69a'), P[k][0], 0.06, P[k][1]); s.rotation.y = k * 0.7; s.castShadow = false; g.add(s); }   // stepping-stone pattern on top
    return g;
  }
  function buildPond(pts) {
    const g = new T.Group(); if (pts.length < 3) return g; const P = resample(chaikin(pts, true, 3), 0.6), sh = new T.Shape(P.map(p => new T.Vector2(p[0], -p[1])));
    const wg = new T.ShapeGeometry(sh); wg.rotateX(-Math.PI / 2); const w = new T.Mesh(wg, mat('#4aa3cf', { emissive: '#163f55', emissiveIntensity: 0.25 })); w.position.y = 0.07; w.receiveShadow = true; g.add(w);
    const rg = geo('rock', () => new T.DodecahedronGeometry(0.32, 0)), im = new T.InstancedMesh(rg, mat('#9a948a'), Math.ceil(P.length / 2)), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), V = new T.Vector3();
    let n = 0; for (let k = 0; k < P.length; k += 2) { const s = 0.8 + ((k * 37) % 10) / 20; Q.setFromAxisAngle(new T.Vector3(0, 1, 0), k); M.compose(V.set(P[k][0], 0.12, P[k][1]), Q, S.set(s, s * 0.7, s)); im.setMatrixAt(n++, M); } im.count = n; im.castShadow = true; g.add(im);
    const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
    [[0.3, 0.2], [-0.6, -0.3], [0.5, -0.7]].forEach(([dx, dz], k) => { const pad = mesh(geo('lily', () => new T.CircleGeometry(0.32, 10).rotateX(-Math.PI / 2)), mat('#5e9a4e'), c[0] + dx, 0.1, c[1] + dz); pad.castShadow = false; g.add(pad); if (k === 1) g.add(mesh(geo('lilyF', () => new T.SphereGeometry(0.1, 6, 4)), mat('#f2a7c3'), c[0] + dx, 0.15, c[1] + dz)); });
    return g;
  }
  function buildPlant(K, t, s) {
    const g = new T.Group();
    if (t === 'tree') { g.add(mesh(geo('trunk', () => new T.CylinderGeometry(0.16, 0.22, 2.2, 6).translate(0, 1.1, 0)), mat('#7a5236'))); g.add(mesh(geo('crown', () => new T.IcosahedronGeometry(1.5, 0)), mat('#5a9a44'), 0, 3, 0)); g.add(mesh(geo('crown2', () => new T.IcosahedronGeometry(1.05, 0)), mat('#6aa84f'), 0.5, 3.8, 0.2)); }
    else if (t === 'pine') { g.add(mesh(geo('trunk', () => new T.CylinderGeometry(0.16, 0.22, 2.2, 6).translate(0, 1.1, 0)), mat('#7a5236'))); [[1.5, 2.2, 1.6], [1.15, 1.9, 3], [0.75, 1.5, 4.2]].forEach(([r, h, y], k) => g.add(mesh(geo('cone' + k, () => new T.ConeGeometry(r, h, 7).translate(0, h / 2, 0)), mat('#3d6b3a'), 0, y - 0.6, 0))); }
    else if (t === 'bush') { g.add(mesh(geo('bush', () => new T.IcosahedronGeometry(0.75, 0)), mat('#4f8a42'), 0, 0.55, 0)); g.add(mesh(geo('bush2', () => new T.IcosahedronGeometry(0.5, 0)), mat('#5e9a4e'), 0.45, 0.45, 0.2)); }
    else { const c = t === 'flowerPink' ? '#e889b0' : '#f2c14e'; [[0, 0], [0.22, 0.12], [-0.18, 0.16], [0.05, -0.2]].forEach(([x, z], k) => { g.add(mesh(geo('stem', () => new T.CylinderGeometry(0.025, 0.025, 0.4, 4).translate(0, 0.2, 0)), mat('#4f8a42'), x, 0, z)); const f = mesh(geo('bloom', () => new T.IcosahedronGeometry(0.11, 0)), mat(k % 2 ? c : '#fff6dc'), x, 0.42, z); f.castShadow = false; g.add(f); }); }
    g.scale.setScalar(s || 1); return g;
  }
  function build(K, rec, P, user) {   // the whole yard as one group in plot space
    const L = layout(P), g = new T.Group(); rec = rec || {}; const parts = {};
    parts.house = buildHouse(K, rec.home || { k: HOMES[0].k }, L); g.add(parts.house);
    (rec.paths || []).forEach(p => g.add(buildPath(p))); (rec.ponds || []).forEach(p => g.add(buildPond(p)));
    g.add(buildRows(rec.grid || [], L));
    (rec.grid || []).forEach(([t, i, j, rot]) => { if (!ITEMS[t] || ITEMS[t].row) return; const [fw, fd] = fpOf(t, rot || 0), o = buildItem(K, t, rot || 0, user); o.position.set(-L.W / 2 + i + fw / 2, 0, -L.D / 2 + j + fd / 2); g.add(o); });
    (rec.plants || []).forEach(([t, x, z, s]) => { const o = buildPlant(K, t, s); o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6.28; g.add(o); });
    g.userData.parts = parts; return g;
  }
  // free tiles: inside the fence, not on the house, the driveway or the gate path
  function blocked(L, house, i, j) {
    const x = -L.W / 2 + i + 0.5, z = -L.D / 2 + j + 0.5, b = house;
    if (i < 1 || j < 1 || i > L.W - 2 || j > L.D - 2) return true;
    if (b && x > b[0] - 0.3 && x < b[2] + 0.3 && z > b[1] - 0.3 && z < b[3] + 0.3) return true;
    if (x > L.driveX0 && x < L.driveX1 && z > L.driveZ) return true;
    if (Math.abs(x - L.gateX) < 1.1 && z > L.houseFront) return true;
    return false;
  }

  // ---------- starter sets: one tap, a nice yard in 10 seconds, then edit ----------
  function starter(name, L) {
    const r = { grid: [], paths: [], ponds: [], plants: [] }, I = x => Math.round(x + L.W / 2 - 0.5), J = z => Math.round(z + L.D / 2 - 0.5);
    if (name === 'cosy') {
      for (let j = 2; j < L.D - 2; j++) { r.grid.push(['hedge', 1, j, 0]); } for (let i = 2; i < 9; i++) r.grid.push(['hedge', i, 1, 0]);
      r.grid.push(['bench', I(-11), J(9), 0], ['lamp', I(-2.2), J(12.4), 0], ['lamp', I(2.2), J(12.4), 0], ['mailbox', I(1.6), J(13), 0], ['pool', I(4), J(-9), 0]);
      r.paths.push([[0, 13.3], [0.4, 11.5], [-1.2, 10.2], [-3, 8.3]]);   // gate → front door, a soft S
      r.paths.push([[-3, -2.2], [-6, -5], [-9, -6.5], [-11, -9]]);
      r.ponds.push([[-12.5, 3], [-10.5, 1.8], [-8.6, 2.6], [-8.4, 4.8], [-10.2, 6], [-12.3, 5.2]]);
      [[-13, -11, 'tree'], [-6.5, -11.5, 'tree'], [12.5, -11.5, 'pine'], [8.2, 3.5, 'bush'], [9.4, 4.7, 'bush'], [-7.8, 9.5, 'bush']].forEach(([x, z, t]) => r.plants.push([t, x, z, 1]));
      for (let k = 0; k < 14; k++) { const a = k * 2.4, rr = 0.6 + (k % 4) * 0.45; r.plants.push([k % 2 ? 'flowerPink' : 'flowerGold', -6.5 + Math.cos(a) * rr * 1.6, 11 + Math.sin(a) * rr * 0.7, 1]); }
      for (let k = 0; k < 10; k++) r.plants.push([k % 3 ? 'flowerGold' : 'flowerPink', 4 + (k % 5) * 0.75, 10.6 + Math.floor(k / 5) * 0.8, 1]);
    }
    if (L.ds < 0) {   // drawn for a driveway on +x: mirror it when the driveway is on the other side
      r.grid = r.grid.map(([t, i, j, rot]) => { const fw = fpOf(t, rot || 0)[0]; return [t, L.W - i - fw, j, rot]; });
      r.paths = r.paths.map(p => p.map(([x, z]) => [-x, z])); r.ponds = r.ponds.map(p => p.map(([x, z]) => [-x, z])); r.plants = r.plants.map(([t, x, z, s]) => [t, -x, z, s]); }
    return r;
  }

  // ======================= the designer (editing one plot) =======================
  const Y = { on: false };
  function css() { if (document.getElementById('ydCss')) return; const s = document.createElement('style'); s.id = 'ydCss'; s.textContent = `
#yd { position: absolute; inset: 0; z-index: 30; pointer-events: none; font: 600 14px/1.2 Poppins, system-ui, sans-serif; color: #2b2620; }
#yd .ydTop { position: absolute; top: calc(10px + env(safe-area-inset-top)); left: 10px; right: 10px; display: flex; gap: 8px; pointer-events: auto; }
#yd button { border: 0; border-radius: 14px; background: #fffaf0; color: #2b2620; font: inherit; padding: 10px 14px; box-shadow: 0 2px 6px rgba(0,0,0,.18); cursor: pointer; }
#yd button.on { background: #f2b33d; } #yd button.ydGo { background: #2f7a68; color: #fff; } #yd .ydSp { flex: 1; }
#yd .ydBot { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 8px calc(10px + env(safe-area-inset-bottom)); background: rgba(255,250,240,.95); border-radius: 18px 18px 0 0; pointer-events: auto; box-shadow: 0 -2px 10px rgba(0,0,0,.15); }
#yd .ydTabs { display: flex; gap: 6px; margin-bottom: 8px; } #yd .ydTabs button { flex: 1; padding: 9px 4px; }
#yd .ydRow { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 4px; scrollbar-width: none; } #yd .ydRow::-webkit-scrollbar { display: none; }
#yd .ydRow button { flex: 0 0 auto; min-width: 74px; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 10px; font-size: 12px; } #yd .ydRow button b { font-size: 22px; }
#yd .ydSw { width: 40px; height: 40px; min-width: 40px !important; margin: 4px 0; border-radius: 50% !important; padding: 0 !important; border: 3px solid #fff !important; } #yd .ydSw.on { border-color: #2b2620 !important; }
#yd .ydSeg { display: flex; gap: 4px; overflow-x: auto; margin: 2px 0 6px; scrollbar-width: none; } #yd .ydSeg button { flex: 0 0 auto; padding: 6px 10px; font-size: 12px; border-radius: 10px; box-shadow: none; background: #efe6d4; } #yd .ydSeg button.on { background: #2b2620; color: #fff; }
#yd .ydLbl { font-size: 11px; color: #7a6e60; margin: 4px 4px 2px; } #yd .ydHint { position: absolute; left: 10px; max-width: calc(100% - 84px); bottom: 170px; white-space: normal !important; background: rgba(43,38,32,.82); color: #fff; padding: 7px 12px; border-radius: 12px; font-size: 12px; white-space: nowrap; }
#yd .ydPop { position: absolute; display: flex; gap: 8px; pointer-events: auto; transform: translate(-50%, calc(-100% - 26px)); align-items: flex-start; }
#yd .ydPop button { width: 46px; height: 46px; padding: 0; border-radius: 50%; font-size: 19px; display: flex; align-items: center; justify-content: center; position: relative; background: #fff; }
#yd .ydPop button i { position: absolute; top: 49px; left: 50%; transform: translateX(-50%); font: 700 10px Poppins, system-ui, sans-serif; font-style: normal; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,.7); white-space: nowrap; }
#yd .ydPop button.x { background: #2b2620; color: #fff; font-size: 16px; }
#yd .ydPt { min-width: 62px !important; padding: 6px 6px !important; font-size: 11px !important; } #yd .ydPt s { width: 34px; height: 34px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.12); background-size: cover; text-decoration: none; display: block; } #yd .ydPt.on { background: #f2b33d; }
#yd .ydCam { position: absolute; right: 10px; display: flex; flex-direction: column; gap: 8px; pointer-events: auto; } #yd .ydCam button { width: 44px; height: 44px; padding: 0; border-radius: 50%; }`; document.head.appendChild(s); }

  function open(host, P, rec0) {
    if (Y.on) return; const H = host, K = window.VinlandKit, L = layout(P), user = (H.landMe() || '').toLowerCase();
    css(); Y.on = true; Y.P = P; H.begin();
    const rec = Y.rec = JSON.parse(JSON.stringify(rec0 && rec0.v === 2 ? rec0 : { v: 2, home: { k: HOMES[0].k, wall: COL.wall[1], roof: COL.roof[0], door: COL.door[1], roofType: 'gable', win: 'shutters' }, grid: [], paths: [], ponds: [], plants: [] }));
    const root = new T.Group(); root.position.set(P.x, H.hAt(P.x, P.z) + 0.36, P.z); root.rotation.y = P.ry; H.S3.add(root); Y.root = root;
    let yard = null; const redraw = () => { if (yard) { root.remove(yard); yard.traverse(o => { if (o.userData.rows) o.geometry.dispose(); }); } yard = build(K, rec, P, user); root.add(yard); };
    const undo = [], snap = () => { undo.push(JSON.stringify(rec)); if (undo.length > 60) undo.shift(); };
    const sfx = (k, n = 1) => { try { H.sfx && H.sfx('build', k, n); } catch (e) { } try { navigator.vibrate && navigator.vibrate(8); } catch (e) { } };
    const pop = o => { const t0 = performance.now(); o.scale.setScalar(0.01); const f = () => { const u = Math.min(1, (performance.now() - t0) / 240), s = u < 0.7 ? u / 0.7 * 1.12 : 1.12 - (u - 0.7) / 0.3 * 0.12; o.scale.setScalar(Math.max(0.01, s)); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    redraw();
    // grid (build mode only) + the ghost tiles (green = fits, red = blocked)
    const gridG = new T.Group(); { const pts = []; for (let i = 1; i < L.W; i++) pts.push(-L.W / 2 + i, 0.08, -L.D / 2 + 1, -L.W / 2 + i, 0.08, L.D / 2 - 1); for (let j = 1; j < L.D; j++) pts.push(-L.W / 2 + 1, 0.08, -L.D / 2 + j, L.W / 2 - 1, 0.08, -L.D / 2 + j);
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); gridG.add(new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }))); }
    gridG.visible = false; root.add(gridG);
    const ghost = new T.Group(); root.add(ghost); const tileG = new T.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2), okM = new T.MeshBasicMaterial({ color: 0x4fd06a, transparent: true, opacity: 0.55 }), noM = new T.MeshBasicMaterial({ color: 0xe8473a, transparent: true, opacity: 0.55 });
    const showTiles = list => { ghost.clear(); list.forEach(([i, j, ok]) => { const m = new T.Mesh(tileG, ok ? okM : noM); m.position.set(-L.W / 2 + i + 0.5, 0.1, -L.D / 2 + j + 0.5); ghost.add(m); }); };
    const houseBox = () => yard.userData.parts.house.userData.box;
    const taken = () => { const s = new Set(); rec.grid.forEach(([t, i, j, r], k) => { const [fw, fd] = fpOf(t, r || 0); for (let a = 0; a < fw; a++) for (let b = 0; b < fd; b++) s.add((i + a) + ',' + (j + b)); }); return s; };
    const fits = (t, i, j, r, skip) => { const [fw, fd] = fpOf(t, r), tk = skip == null ? taken() : (() => { const s = new Set(); rec.grid.forEach(([tt, ii, jj, rr], k) => { if (k === skip) return; const [a1, b1] = fpOf(tt, rr || 0); for (let a = 0; a < a1; a++) for (let b = 0; b < b1; b++) s.add((ii + a) + ',' + (jj + b)); }); return s; })(); const out = []; let ok = true;
      for (let a = 0; a < fw; a++) for (let b = 0; b < fd; b++) { const f = !blocked(L, houseBox(), i + a, j + b) && !tk.has((i + a) + ',' + (j + b)); ok = ok && f; out.push([i + a, j + b, f]); } return { ok, tiles: out }; };

    // ---------- UI ----------
    const el = document.createElement('div'); el.id = 'yd'; H.root.appendChild(el); Y.el = el;
    el.innerHTML = `<div class="ydTop"><button data-a="undo">↶ Undo</button><button data-a="layout">✋ Edit layout</button><span class="ydSp"></span><button data-a="cancel">Cancel</button><button class="ydGo" data-a="save">Save</button></div>
      <div class="ydHint" hidden></div><div class="ydCam"><button data-a="cl">⟲</button><button data-a="cr">⟳</button><button data-a="zi">＋</button><button data-a="zo">－</button></div>
      <div class="ydBot"><div class="ydTabs"><button data-t="home">🏠 House</button><button data-t="build">🧱 Build</button><button data-t="nature">🌳 Nature</button><button data-t="paint">🖌 Paint</button><button data-t="sets">✨ Sets</button></div><div class="ydBody"></div></div>`;
    const $ = s => el.querySelector(s), body = $('.ydBody'), hintEl = $('.ydHint'), camEl = $('.ydCam');
    const hint = t => { hintEl.hidden = !t; hintEl.textContent = t || ''; };
    const S = Y.S = { tab: 'home', item: null, tool: null, sel: null, moving: null, layout: false, rot: 0 };
    const place = () => { const h = el.querySelector('.ydBot').offsetHeight; camEl.style.bottom = (h + 12) + 'px'; hintEl.style.bottom = (h + 12) + 'px'; };
    function tabUI() {
      el.querySelectorAll('.ydTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab)); gridG.visible = S.tab === 'build'; ghost.clear(); closePop(); cv.style.cursor = S.tab === 'paint' ? 'crosshair' : '';
      if (S.tab === 'home') { const h = rec.home, hp = S.hp || 'wall', IC = { homeCottage: '🏡', homeModern: '🏢', homeBeach: '🏖️', homeTownhouse: '🧱' };
        let q = '<div class="ydRow">' + HOMES.map(x => `<button data-home="${x.k}" class="${h.k === x.k ? 'on' : ''}"><b>${IC[x.k]}</b>${x.name}</button>`).join('') + '</div>';
        q += '<div class="ydSeg">' + [['wall', 'Walls'], ['roof', 'Roof'], ['door', 'Door'], ['style', 'Roof type'], ['win', 'Windows'], ['add', 'Add-ons']].map(([k, n]) => `<button data-hp="${k}" class="${hp === k ? 'on' : ''}">${n}</button>`).join('') + '</div><div class="ydRow">';
        if (COL[hp]) q += COL[hp].map(v => `<button class="ydSw ${h[hp] === v ? 'on' : ''}" data-col="${hp}" data-v="${v}" style="background:${v}"></button>`).join('');
        else if (hp === 'style') q += ROOFS.map(v => `<button data-rt="${v}" class="${h.roofType === v ? 'on' : ''}">${v}</button>`).join('');
        else if (hp === 'win') q += WINS.map(v => `<button data-win="${v}" class="${h.win === v ? 'on' : ''}">${v}</button>`).join('');
        else q += ADDONS.map(v => `<button data-add="${v}" class="${h[v] ? 'on' : ''}">${h[v] ? '✓ ' : '+ '}${v}</button>`).join('');
        body.innerHTML = q + '</div>'; hint(''); }
      else if (S.tab === 'build') { body.innerHTML = '<div class="ydRow">' + Object.entries(ITEMS).map(([k, v]) => `<button data-item="${k}" class="${S.item === k ? 'on' : ''}"><b>${v.ic}</b>${v.name}</button>`).join('') + `<button data-a="rot"><b>⟳</b>Turn</button></div>`;
        hint(S.item ? (ITEMS[S.item].row ? 'Drag to fill a whole line. Turn the corner for an L' : 'Tap the grid to place it') : 'Pick something, or tap a piece to change it'); }
      else if (S.tab === 'nature') { body.innerHTML = '<div class="ydRow">' + Object.entries(NATURE).map(([k, v]) => `<button data-tool="${k}" class="${S.tool === k ? 'on' : ''}"><b>${v.ic}</b>${v.name}</button>`).join('') + '</div>';
        hint(S.tool ? (NATURE[S.tool].draw ? (NATURE[S.tool].closed ? 'Draw the pond\'s shape with your finger' : 'Draw the path with your finger') : 'Paint with your finger') : 'Pick a path, a pond or a plant'); }
      else if (S.tab === 'paint') { if (!S.paint) S.paint = 'white';
        body.innerHTML = '<div class="ydRow">' + PAINTS.map(([k, n, c, t]) => `<button class="ydPt ${S.paint === k ? 'on' : ''}" data-paint="${k}"><s style="background:${c}${t ? ` url(${tex(k).image.toDataURL()})` : ''};background-size:cover"></s>${n}</button>`).join('') + '</div>';
        hint('🖌 Tap or brush over the walls, the roof, a fence, a garden wall or path tiles'); }
      else { body.innerHTML = '<div class="ydRow"><button data-set="cosy"><b>🏡</b>Cosy garden</button></div>'; hint('One tap: a ready yard. Then change anything'); }
      requestAnimationFrame(place); }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.t) { S.tab = d.t; S.item = S.tool = null; S.layout = false; $('[data-a="layout"]').classList.remove('on'); tabUI(); return; }
      if (d.hp) { S.hp = d.hp; tabUI(); return; }
      if (d.home || d.col || d.rt || d.win || d.add) { snap(); const h = rec.home; if (d.home) h.k = d.home; if (d.col) h[d.col] = d.v; if (d.rt) h.roofType = d.rt; if (d.win) h.win = d.win; if (d.add) h[d.add] = !h[d.add];
        redraw(); pop(yard.userData.parts.house); sfx('house'); tabUI(); return; }
      if (d.paint) { S.paint = d.paint; sfx('rotate'); tabUI(); return; }
      if (d.item) { S.item = S.item === d.item ? null : d.item; tabUI(); return; } if (d.tool) { S.tool = S.tool === d.tool ? null : d.tool; tabUI(); return; }
      if (d.set) { snap(); const st = starter(d.set, L); Object.assign(rec, { grid: [], paths: st.paths, ponds: st.ponds, plants: st.plants }); redraw(); st.grid.forEach(it => { if (fits(it[0], it[1], it[2], it[3] || 0).ok) rec.grid.push(it); }); redraw(); yard.children.forEach((o, k) => setTimeout(() => pop(o), k * 25)); sfx('garden', 3); H.toast('Cosy garden! Now make it yours'); return; }
      const a = d.a;
      if (a === 'undo') { if (!undo.length) return; Object.assign(rec, JSON.parse(undo.pop())); redraw(); sfx('erase'); closePop(); return; }
      if (a === 'layout') { S.layout = !S.layout; b.classList.toggle('on', S.layout); S.tab = 'build'; S.item = null; tabUI(); if (S.layout) hint('Tap anything to pick it up, then tap where it goes'); return; }
      if (a === 'rot') { S.rot = (S.rot + 1) % 4; sfx('rotate'); return; }
      if (a === 'cl' || a === 'cr') { cam.yaw += (a === 'cl' ? -1 : 1) * Math.PI / 4; cam.fit = true; return; } if (a === 'zi' || a === 'zo') { cam.dist = clamp(cam.dist * (a === 'zi' ? 0.8 : 1.25), 14, 70); return; }
      if (a === 'cancel') { close(false); return; } if (a === 'save') { close(true); return; }
      if (a === 'x') { closePop(); sfx('rotate'); return; }
      if (a === 'mv') { const sel = S.sel, run = S.run, from = S.selIJ; closePop(); S.moving = run ? { run, from } : sel; hint(run ? 'Drag the row to its new place' : 'Drag or tap where it goes'); return; }
      if (a === 'rt') { const k = S.sel; if (k == null) return; snap(); const it = rec.grid[k], nr = ((it[3] || 0) + 1) % 4; if (fits(it[0], it[1], it[2], nr, k).ok) { it[3] = nr; redraw(); sfx('rotate'); } else H.toast('No room to turn it here'); closePop(); return; }
      if (a === 'clr') { const run = S.run; if (!run) return; snap(); run.slice().sort((x, y) => y - x).forEach(k => rec.grid.splice(k, 1)); redraw(); sfx('erase', 3); closePop(); return; }
      if (a === 'del') { const k = S.sel; if (k == null) return; snap(); const ij = S.selIJ, wasRun = !!S.run; if (typeof k === 'number') rec.grid.splice(k, 1); else { const [arr, n] = k; rec[arr].splice(n, 1); } redraw(); sfx('erase'); closePop();
        if (wasRun) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([di, dj]) => gridAt(ij[0] + di, ij[1] + dj)).find(q => q != null); if (nb != null) selectRun(nb); }   // the row splits cleanly; keep one side picked so you can go on editing
        return; } });
    // ---------- picking a piece: a white outline, round buttons beside it (🗑 ✥ ✕) and, for rows, round handles at the ends you drag to fill ----------
    let popEl = null; const selG = new T.Group(); root.add(selG);
    const selM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), hM2 = new T.MeshBasicMaterial({ color: 0xffffff }), hRing = new T.MeshBasicMaterial({ color: 0x2b2620, transparent: true, opacity: 0.55, depthWrite: false });
    const gridAt = (i, j) => { for (let k = 0; k < rec.grid.length; k++) { const [t, a, b, r] = rec.grid[k], [fw, fd] = fpOf(t, r || 0); if (i >= a && i < a + fw && j >= b && j < b + fd) return k; } return null; };
    const runOf = k => { const t = rec.grid[k][0], idx = new Map(); rec.grid.forEach(([tt, i, j], n) => { if (tt === t) idx.set(i + ',' + j, n); });   // every tile joined to this one (same kind, side by side)
      const out = [], seen = new Set([k]), q = [k]; while (q.length) { const n = q.pop(); out.push(n); const [, i, j] = rec.grid[n]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([di, dj]) => { const m = idx.get((i + di) + ',' + (j + dj)); if (m != null && !seen.has(m)) { seen.add(m); q.push(m); } }); } return out; };
    const endsOf = run => { const set = new Set(run.map(n => rec.grid[n][1] + ',' + rec.grid[n][2])), ends = [];
      run.forEach(n => { const [, i, j] = rec.grid[n], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => set.has((i + di) + ',' + (j + dj))); if (nb.length <= 1) ends.push({ k: n, i, j, d: nb.length ? [-nb[0][0], -nb[0][1]] : [1, 0] }); });
      return ends.slice(0, 6); };
    function selectRun(k, ij) { const run = runOf(k), it = rec.grid[k]; S.sel = k; S.run = run; S.selIJ = ij || [it[1], it[2]]; selG.clear(); S.handles = [];
      run.forEach(n => { const m = new T.Mesh(tileG, selM); m.position.set(-L.W / 2 + rec.grid[n][1] + 0.5, it[0] === 'pave' ? 0.12 : 0.09, -L.D / 2 + rec.grid[n][2] + 0.5); selG.add(m); });
      endsOf(run).forEach(e => { const x = -L.W / 2 + e.i + 0.5 + e.d[0] * 0.95, z = -L.D / 2 + e.j + 0.5 + e.d[1] * 0.95, h = new T.Group();
        const ring = new T.Mesh(geo('hRing', () => new T.RingGeometry(0.42, 0.62, 24).rotateX(-Math.PI / 2)), hRing); ring.position.y = 0.11; h.add(ring);
        const ball = new T.Mesh(geo('hBall', () => new T.SphereGeometry(0.4, 16, 10)), hM2); ball.position.y = 0.5; h.add(ball); h.position.set(x, 0, z); selG.add(h); S.handles.push({ x, z, e, t: it[0], v: it[4] }); });
      openPop(k, [-L.W / 2 + S.selIJ[0] + 0.5, -L.D / 2 + S.selIJ[1] + 0.5], 'run'); hint('Drag a white handle to fill more. Tap 🗑 to cut one piece out'); }
    function closePop() { if (popEl) popEl.remove(); popEl = null; S.sel = null; S.run = null; S.handles = null; S.popAt = null; selG.clear(); }
    function openPop(sel, at, kind) { if (popEl) popEl.remove(); S.sel = sel; S.popAt = at; popEl = document.createElement('div'); popEl.className = 'ydPop';
      const B = (a, ic, n, c = '') => `<button data-a="${a}" class="${c}" title="${n}">${ic}<i>${n}</i></button>`;
      if (kind === 'run') popEl.innerHTML = B('mv', '✥', 'Move row') + B('del', '🗑', 'Cut piece') + B('clr', '🧹', 'Clear row') + B('x', '✕', '', 'x');
      else { { selG.clear(); if (typeof sel === 'number') { const [t, i, j, r] = rec.grid[sel], [fw, fd] = fpOf(t, r || 0); const m = new T.Mesh(geo('selB' + fw + ',' + fd, () => new T.PlaneGeometry(fw + 0.3, fd + 0.3).rotateX(-Math.PI / 2)), selM); m.position.set(-L.W / 2 + i + fw / 2, 0.09, -L.D / 2 + j + fd / 2); selG.add(m); } }
        popEl.innerHTML = (typeof sel === 'number' ? B('mv', '✥', 'Move') + B('rt', '⟳', 'Turn') : '') + B('del', '🗑', 'Delete') + B('x', '✕', '', 'x'); }
      el.appendChild(popEl); popTick(); }
    const pv = new T.Vector3();
    function popTick() { if (!popEl || !S.popAt) return; pv.set(S.popAt[0], 1.2, S.popAt[1]); root.localToWorld(pv).project(H.CAM); const r = H.R3.domElement.getBoundingClientRect(), w = popEl.offsetWidth || 220;
      const x = clamp(r.left + (pv.x + 1) / 2 * r.width, w / 2 + 8, innerWidth - w / 2 - 8), y = clamp(r.top + (1 - pv.y) / 2 * r.height, 130, innerHeight - 40); popEl.style.left = x + 'px'; popEl.style.top = y + 'px'; }
    const handleAt = (cx, cy) => { if (!S.handles) return null; const r = H.R3.domElement.getBoundingClientRect(); let best = null, bd = 38;
      S.handles.forEach(h => { pv.set(h.x, 0.42, h.z); root.localToWorld(pv).project(H.CAM); const d = Math.hypot(r.left + (pv.x + 1) / 2 * r.width - cx, r.top + (1 - pv.y) / 2 * r.height - cy); if (d < bd) { bd = d; best = h; } }); return best; };

    // ---------- camera: a free orbit round the plot (2 fingers / right mouse = turn, pinch / wheel = zoom), buttons for one hand ----------
    const cam = Y.cam = { yaw: 0.42, pit: 0.98, dist: 46, tx: 0, tz: 0 };
    const camAt = (C, r, out) => { const lx = cam.tx, lz = cam.tz, c = Math.cos(P.ry), s = Math.sin(P.ry), wx = P.x + lx * c + lz * s, wz = P.z - lx * s + lz * c, a = P.ry + cam.yaw, y0 = root.position.y;
      out.set(wx + Math.sin(a) * Math.cos(cam.pit) * r, y0 + Math.sin(cam.pit) * r, wz + Math.cos(a) * Math.cos(cam.pit) * r); return [wx, y0, wz]; };
    const fit = C => {   // the closest distance that shows the whole plot above the panel
      const pos = new T.Vector3(), V = new T.Vector3(), bot = el.querySelector('.ydBot'), top = 64, lim = 1 - 2 * ((bot ? bot.offsetHeight : 150) + 6) / innerHeight;
      for (let r = 26; r <= 90; r += 2) { const t = camAt(C, r, pos); C.position.copy(pos); C.lookAt(t[0], t[1], t[2]); C.updateMatrixWorld(); let ok = true;
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { V.set(x * L.W / 2, 0, z * L.D / 2); root.localToWorld(V).project(C); if (Math.abs(V.x) > 0.99 || V.y < -lim || V.y > 1 - 2 * top / innerHeight) { ok = false; break; } }
        if (ok) return r; } return 90; };
    const tgt = new T.Vector3(); let fresh = true;
    H.setCam((C, dt) => { if (cam.fit) { cam.fit = false; cam.dist = fit(C); } const t = camAt(C, cam.dist, tgt);
      if (fresh) { C.position.copy(tgt); fresh = false; } else C.position.lerp(tgt, Math.min(1, (dt || 0.016) * 10)); C.lookAt(t[0], t[1], t[2]); if (popEl) { C.updateMatrixWorld(); popTick(); } });
    cam.fit = true;
    // ---------- pointer → plot ground ----------
    const rc = new T.Raycaster(), nd = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
    const ground = (cx, cy) => { const r = H.R3.domElement.getBoundingClientRect(); nd.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); rc.setFromCamera(nd, H.CAM); plane.constant = -root.position.y; if (!rc.ray.intersectPlane(plane, hit)) return null; const v = root.worldToLocal(hit.clone()); return [v.x, v.z]; };
    const tileOf = ([x, z]) => [Math.floor(x + L.W / 2), Math.floor(z + L.D / 2)];
    const inPlot = ([x, z], m = 0.6) => [clamp(x, -L.W / 2 + m, L.W / 2 - m), clamp(z, -L.D / 2 + m, L.D / 2 - m)];
    const pickObj = p => { let best = null, bd = 1.4;   // nearest object under the finger
      rec.grid.forEach(([t, i, j, r], k) => { if (ITEMS[t].row && !S.layout) { } const [fw, fd] = fpOf(t, r || 0), cx = -L.W / 2 + i + fw / 2, cz = -L.D / 2 + j + fd / 2; if (Math.abs(p[0] - cx) < fw / 2 + 0.2 && Math.abs(p[1] - cz) < fd / 2 + 0.2) { const d = Math.hypot(p[0] - cx, p[1] - cz) * 0.5; if (d < bd) { bd = d; best = k; } } });
      rec.plants.forEach(([t, x, z], k) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < (t === 'tree' || t === 'pine' ? 1.6 : 0.6) && d < bd) { bd = d; best = ['plants', k]; } });
      if (best == null) { rec.ponds.forEach((pp, k) => { const c = pp.reduce((a, q) => [a[0] + q[0] / pp.length, a[1] + q[1] / pp.length], [0, 0]); if (Math.hypot(p[0] - c[0], p[1] - c[1]) < 2.4) best = ['ponds', k]; }); }
      if (best == null) { rec.paths.forEach((pp, k) => { if (pp.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1)) best = ['paths', k]; }); }
      return best; };
    const PT = new Map(); let drag = null;
    const cv = H.R3.domElement, opts = { passive: false };
    const down = e => { if (!Y.on) return; e.preventDefault(); PT.set(e.pointerId, [e.clientX, e.clientY]);
      if (PT.size === 2 || e.button === 2) { drag = { cam: true, x: e.clientX, y: e.clientY, d0: PT.size === 2 ? dist2() : 0, dist0: cam.dist, yaw0: cam.yaw, pit0: cam.pit }; ghost.clear(); return; }
      const hd = handleAt(e.clientX, e.clientY);   // a white handle at the end of a picked row: drag it and the row fills itself
      if (hd) { const a = [hd.e.i, hd.e.j]; if (popEl) popEl.style.visibility = 'hidden'; drag = { row: true, ext: true, a, b: a, t: hd.t, v: hd.v, n: 0 }; rowPreview(); return; }
      const g = ground(e.clientX, e.clientY); if (!g) return; const t = tileOf(g);
      if (S.moving != null) { closePop(); drag = { move: true }; moveTo(g); return; }
      if (S.tab === 'paint') { closePop(); snap(); drag = { brush: true, done: new Set(), hits: 0, x: e.clientX, y: e.clientY }; brush(e.clientX, e.clientY, g); return; }
      if (S.tab === 'build' && S.item && ITEMS[S.item].row) { closePop(); drag = { row: true, a: t, b: t, t: S.item, v: ITEMS[S.item].pv, n: 0 }; rowPreview(); return; }
      if (S.tab === 'build' && S.item) { closePop(); drag = { item: true, t }; itemPreview(t); return; }
      if (S.tab === 'nature' && S.tool) { closePop(); const N = NATURE[S.tool]; if (N.draw) drag = { draw: true, pts: [inPlot(g)] }; else { drag = { paint: true, last: null }; snap(); paint(g); } return; }
      drag = { tap: true, g, x: e.clientX, y: e.clientY }; };
    const dist2 = () => { const [a, b] = [...PT.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const move = e => { if (!Y.on || !PT.has(e.pointerId)) return; e.preventDefault(); PT.set(e.pointerId, [e.clientX, e.clientY]); if (!drag) return;
      if (drag.cam) { if (PT.size === 2) { const d = dist2(); if (drag.d0) cam.dist = clamp(drag.dist0 * drag.d0 / d, 14, 70); const c = [...PT.values()].reduce((a, p) => [a[0] + p[0] / 2, a[1] + p[1] / 2], [0, 0]); if (drag.cx == null) { drag.cx = c[0]; drag.cy = c[1]; } cam.yaw = drag.yaw0 - (c[0] - drag.cx) * 0.008; cam.pit = clamp(drag.pit0 + (c[1] - drag.cy) * 0.004, 0.35, 1.35); }
        else { cam.yaw = drag.yaw0 - (e.clientX - drag.x) * 0.008; cam.pit = clamp(drag.pit0 + (e.clientY - drag.y) * 0.004, 0.35, 1.35); } return; }
      const g = ground(e.clientX, e.clientY); if (!g) return;
      if (drag.move) { moveTo(g); return; }
      if (drag.row) { const t = tileOf(g), a = drag.a; if (t[0] === drag.b[0] && t[1] === drag.b[1]) return;
        if (t[0] === a[0] && t[1] === a[1]) drag.ax = null;   // back at the start: free to pick the direction again
        else if (!drag.ax) drag.ax = Math.abs(t[0] - a[0]) >= Math.abs(t[1] - a[1]) ? 'x' : 'z';   // the first way you drag is the first leg; going round a corner makes the second
        drag.b = t; rowPreview(); return; }
      if (drag.item) { drag.t = tileOf(g); itemPreview(drag.t); return; }
      if (drag.draw) { const p = inPlot(g), l = drag.pts[drag.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.5) { drag.pts.push(p); drawPreview(); } return; }
      if (drag.brush) { brush(e.clientX, e.clientY, g); return; }
      if (drag.paint) paint(g); };
    const up = e => { if (!PT.has(e.pointerId)) return; PT.delete(e.pointerId); if (!drag) return; const d = drag; if (d.cam) { if (!PT.size) drag = null; return; } drag = null;
      if (d.move) { const mv = S.moving; ghost.clear(); S.moving = null;
        if (mv && mv.run) { if (d.ok && (d.di || d.dj)) { snap(); mv.run.forEach(k => { rec.grid[k][1] += d.di; rec.grid[k][2] += d.dj; }); redraw(); sfx('snap'); selectRun(mv.run[0], [mv.from[0] + d.di, mv.from[1] + d.dj]); } else { redraw(); if (!d.ok) H.toast('It does not fit there'); } }
        else { const it = rec.grid[mv]; if (it && d.ok) { snap(); it[1] = d.ti; it[2] = d.tj; sfx('snap'); } redraw(); }
        hint(S.layout ? 'Tap anything to pick it up, then tap where it goes' : ''); return; }
      if (d.row) { ghost.traverse(o => { if (o.userData.rows) o.geometry.dispose(); }); ghost.clear(); if (popEl) popEl.style.visibility = ''; const list = rowTiles(d.a, d.b, d.ax, d.t).filter(x => x[2] === 1), room = 900 - rec.grid.length;
        if (list.length && room > 0) { snap(); list.slice(0, room).forEach(([i, j]) => rec.grid.push(d.v ? [d.t, i, j, 0, d.v] : [d.t, i, j, 0])); redraw(); sfx(d.t === 'hedge' || d.t === 'bed' ? 'garden' : 'fence', Math.min(4, list.length)); }
        else if (room <= 0) H.toast('That is the most this yard can hold');
        if (d.ext || list.length) { const k = gridAt(d.b[0], d.b[1]); if (k != null && rec.grid[k][0] === d.t) selectRun(k); else if (d.ext) { const k0 = gridAt(d.a[0], d.a[1]); if (k0 != null) selectRun(k0); } }
        return; }
      if (d.item) { const f = fits(S.item, d.t[0], d.t[1], S.rot); if (f.ok) { snap(); rec.grid.push([S.item, d.t[0], d.t[1], S.rot]); redraw(); sfx('place'); } else H.toast('It does not fit there'); ghost.clear(); return; }
      if (d.draw) { ghost.clear(); finishDraw(d.pts); return; }
      if (d.brush) { if (!d.hits) { undo.pop(); if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) H.toast('Tap the walls, the roof, a fence, a garden wall or path tiles'); } return; }
      if (d.paint) return;
      if (d.tap) { const k = pickObj(d.g); if (k == null) { if (popEl) { closePop(); hint(''); } return; } if (S.layout && typeof k === 'number') { S.moving = ITEMS[rec.grid[k][0]].row ? { run: runOf(k), from: tileOf(d.g) } : k; hint('Drag or tap where it goes'); return; }
        sfx('rotate'); if (typeof k === 'number' && ITEMS[rec.grid[k][0]].row) { selectRun(k, tileOf(d.g)); return; }
        const at = typeof k === 'number' ? (() => { const [t, i, j, r] = rec.grid[k], [fw, fd] = fpOf(t, r || 0); return [-L.W / 2 + i + fw / 2, -L.D / 2 + j + fd / 2]; })() : k[0] === 'plants' ? rec.plants[k[1]].slice(1, 3) : d.g;
        openPop(k, at, 'one'); } };
    const wheel = e => { if (!Y.on) return; e.preventDefault(); cam.dist = clamp(cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 14, 70); };
    cv.addEventListener('pointerdown', down, opts); addEventListener('pointermove', move, opts); addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, opts); cv.addEventListener('contextmenu', e => Y.on && e.preventDefault());
    Y.off = () => { cv.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cv.removeEventListener('wheel', wheel); cv.style.cursor = ''; };
    // the tiles from a to b: straight, or an L that turns the corner (first leg along ax). 1 = free (gets built), 2 = already this kind (joins), 0 = blocked
    function rowTiles(a, b, ax, kind) { const out = [], tk = new Map(); rec.grid.forEach(([t, i, j, r]) => { const [fw, fd] = fpOf(t, r || 0); for (let p = 0; p < fw; p++) for (let q = 0; q < fd; q++) tk.set((i + p) + ',' + (j + q), t); });
      const c = ax === 'x' ? [b[0], a[1]] : [a[0], b[1]], seen = new Set(), leg = (p, q) => { const di = Math.sign(q[0] - p[0]), dj = Math.sign(q[1] - p[1]), n = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
        for (let k = 0; k <= n; k++) { const i = p[0] + di * k, j = p[1] + dj * k, key = i + ',' + j; if (seen.has(key)) continue; seen.add(key); const has = tk.get(key);
          out.push([i, j, has === kind ? 2 : !has && !blocked(L, houseBox(), i, j) ? 1 : 0]); } };
      leg(a, c); leg(c, b); return out.slice(0, 120); }
    let rowN = 0; function rowPreview() { const list = rowTiles(drag.a, drag.b, drag.ax, drag.t); ghost.traverse(o => { if (o.userData.rows) o.geometry.dispose(); }); ghost.clear();
      list.forEach(([i, j, f]) => { if (f === 2) return; const m = new T.Mesh(tileG, f ? okM : noM); m.position.set(-L.W / 2 + i + 0.5, 0.1, -L.D / 2 + j + 0.5); ghost.add(m); });
      const add = list.filter(x => x[2] === 1); if (add.length) { const pr = buildRows(add.map(([i, j]) => [drag.t, i, j, 0, drag.v]), L); pr.traverse(o => { if (o.isMesh) o.castShadow = false; }); ghost.add(pr); }   // the real pieces fill in as you drag
      if (add.length !== drag.n) { if (add.length > drag.n && performance.now() - rowN > 45) { rowN = performance.now(); sfx(drag.t === 'hedge' || drag.t === 'bed' ? 'plant' : 'snap'); } drag.n = add.length; } }
    function itemPreview(t) { const f = fits(S.item, t[0], t[1], S.rot); showTiles(f.tiles); }
    function moveTo(g) { const mv = S.moving; if (mv && mv.run) { const t = tileOf(g), di = t[0] - mv.from[0], dj = t[1] - mv.from[1], own = new Set(mv.run), tk = new Set();
        rec.grid.forEach(([tt, i, j, r], k) => { if (own.has(k)) return; const [fw, fd] = fpOf(tt, r || 0); for (let p = 0; p < fw; p++) for (let q = 0; q < fd; q++) tk.add((i + p) + ',' + (j + q)); });
        let ok = true; const tiles = mv.run.map(k => { const i = rec.grid[k][1] + di, j = rec.grid[k][2] + dj, f = !blocked(L, houseBox(), i, j) && !tk.has(i + ',' + j); ok = ok && f; return [i, j, f]; });
        showTiles(tiles); drag.ok = ok; drag.di = di; drag.dj = dj; return; }
      const it = rec.grid[mv]; if (!it) return; const [fw, fd] = fpOf(it[0], it[3] || 0), t = tileOf(g), i = t[0] - Math.floor(fw / 2), j = t[1] - Math.floor(fd / 2), f = fits(it[0], i, j, it[3] || 0, mv); showTiles(f.tiles); drag.ok = f.ok; drag.ti = i; drag.tj = j; }
    // ---------- the paint brush: tap or brush over a piece and it takes the paint; rows take it all along the row ----------
    const puffs = []; function puff(x, z, c) { const m = new T.Mesh(geo('puff', () => new T.RingGeometry(0.2, 0.42, 20).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false })); m.position.set(x, 0.15, z); root.add(m);
      const t0 = performance.now(), f = () => { const u = (performance.now() - t0) / 380; if (u >= 1 || !Y.on) { root.remove(m); m.material.dispose(); return; } m.scale.setScalar(1 + u * 3); m.material.opacity = 0.9 * (1 - u); requestAnimationFrame(f); }; requestAnimationFrame(f); }
    function brush(cx, cy, g) { const c = PC[S.paint] || '#ffffff', r = H.R3.domElement.getBoundingClientRect(), hp = yard.userData.parts.house;
      nd.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); rc.setFromCamera(nd, H.CAM); const hh = rc.intersectObject(hp, true)[0];
      if (hh) { const m = Array.isArray(hh.object.material) ? hh.object.material[0] : hh.object.material, sl = m && m.userData && m.userData.slot, hb = new T.Box3().setFromObject(hp), lp = root.worldToLocal(hh.point.clone());
        const part = sl === 'roof' || sl === 'wall' ? sl : (lp.y > hb.min.y - root.position.y + (hb.max.y - hb.min.y) * 0.62 ? 'roof' : 'wall');
        if (drag.done.has('h' + part)) return; drag.done.add('h' + part); if (rec.home[part] === c) return; rec.home[part] = c; drag.hits++; redraw(); pop(yard.userData.parts.house); puff(lp.x, lp.z, c); sfx('house'); return; }
      const t = tileOf(g), k = gridAt(t[0], t[1]); if (k == null || !PAINTABLE[rec.grid[k][0]]) return; const run = runOf(k), key = 'r' + Math.min(...run); if (drag.done.has(key)) return; drag.done.add(key);
      if (run.every(n => rec.grid[n][4] === S.paint)) return; run.forEach(n => { rec.grid[n][4] = S.paint; }); drag.hits++; redraw(); puff(g[0], g[1], c); sfx(rec.grid[k][0] === 'fence' ? 'fence' : 'place'); }
    function drawPreview() { ghost.clear(); const pts = drag.pts; if (pts.length < 2) return; const g = new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(p[0], 0.15, p[1]))); ghost.add(new T.Line(g, new T.LineBasicMaterial({ color: S.tool === 'pond' ? 0x4aa3cf : 0xffffff }))); }
    function finishDraw(pts) { if (pts.length < 3) return; snap();
      if (S.tool === 'pond') { const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); let P = pts.filter((p, k) => k % 2 === 0); if (P.length < 5) P = pts;
        const r = Math.max(...P.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))); if (r < 1.2) { H.toast('Draw a bigger pond'); undo.pop(); return; }
        rec.ponds.push(P.slice(0, 40).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)])); redraw(); sfx('pond', 2); return; }
      let P = resample(pts, 1.2); const door = yard.userData.parts.house.userData.door, dd = p => Math.hypot(p[0] - door[0], p[1] - (door[1] + 0.4));   // a path that ends near the house runs on to the front door
      if (dd(P[0]) < 7 && dd(P[0]) < dd(P[P.length - 1])) P.reverse(); if (dd(P[P.length - 1]) < 7) P.push([door[0], door[1] + 0.4]);
      rec.paths.push(P.slice(0, 80).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)])); redraw(); sfx('path', 2); }
    function paint(g) { const N = NATURE[S.tool], p = inPlot(g, 1.2); if (drag.last && Math.hypot(p[0] - drag.last[0], p[1] - drag.last[1]) < N.gap) return;
      const j = N.gap * 0.35, q = [p[0] + (Math.random() - 0.5) * j, p[1] + (Math.random() - 0.5) * j]; drag.last = p;   // spread naturally, not in rows
      const t = tileOf(q); if (blocked(L, houseBox(), t[0], t[1]) || rec.ponds.length && false) return; if (rec.plants.length >= 300) { H.toast('That is a lot of plants!'); return; }
      const s = 0.85 + Math.random() * 0.3; rec.plants.push([S.tool, +q[0].toFixed(2), +q[1].toFixed(2), +s.toFixed(2)]); const o = buildPlant(K, S.tool, s); o.position.set(q[0], 0, q[1]); yard.add(o); pop(o); sfx('plant'); }
    Y.screen = (x, z, y = 0) => { const v = root.localToWorld(new T.Vector3(x, y, z)).project(H.CAM), r = H.R3.domElement.getBoundingClientRect(); return [Math.round(r.left + (v.x + 1) / 2 * r.width), Math.round(r.top + (1 - v.y) / 2 * r.height)]; };   // for tests and the guide
    tabUI(); hint('Pick your home, then build your yard');
    Y.close = close;
    function close(save) { if (!Y.on) return; Y.on = false; Y.off(); el.remove(); H.S3.remove(root); H.setCam(null); H.end();
      if (save) H.save(P, JSON.parse(JSON.stringify(rec))); }
  }
  window.VYARD = { night: n => { haloM().opacity = Math.max(0, Math.min(1, n)) * 0.32; }, open, build: (rec, P, user) => build(window.VinlandKit, rec, P, user), layout, HOMES, ITEMS, NATURE, state: Y, starter };
})();
