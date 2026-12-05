/* Vinland · Home + yard designer. Test game only (map/?cozy&hud&lt), new-cut plots only (NC41a…).
   v2 (Dev, 5 Dec night: "let me decide"): YOU build it, Clash of Clans style.
     1. HOUSE   = drag a rectangle on the grid → the house grows to fill it (any size 6–16 m, 1 or 2 floors, 4 styles).
                  Then move it, stretch it from a corner, turn it, or remove it (an empty plot is fine).
     2. GRID    = path tiles (paint them, they join up), fence / hedge / stone wall (drag a line), pool / patio / deck / flower bed
                  (drag corner to corner = your size), garage, shed, car, bench, lamp, BBQ, swing, mailbox (tap to place, tap to move/turn).
     3. NATURE  = Tiny Glade bits only: draw a pond, paint trees / flowers / bushes.
   Record (v: 2): { v, home: { style, area: [i, j, w, d] | null, rot, upstairs, wall, roof, door, roofType, win, porch, balcony },
                    grid: [[type, i, j, rot, w, d]], paths (old freehand paths, still drawn), ponds: [[[x, z]...]], plants: [[type, x, z, s]] }
   i / j = 1 m tiles from the plot's back-left corner; x / z = plot metres from the centre, +z = the road side. */
(function () {
  'use strict';
  const T = window.THREE;
  const HOMES = [{ s: 'cottage', name: 'Cottage', ic: '🏡' }, { s: 'modern', name: 'Modern', ic: '🏢' }, { s: 'beach', name: 'Beach house', ic: '🏖️' }, { s: 'townhouse', name: 'Townhouse', ic: '🧱' }];
  const OLDK = { homeCottage: 'cottage', homeModern: 'modern', homeBeach: 'beach', homeTownhouse: 'townhouse' };
  const COL = { wall: ['#f3e3b5', '#f6f0e2', '#f2cfb3', '#c9d8b6', '#c8dbe6', '#b25a40', '#f2f0ea'], roof: ['#b5543a', '#c8603f', '#5b5f66', '#4a4a4f', '#4f9a86', '#8a5a3a'], door: ['#a8763e', '#47684a', '#3f5866', '#b5543a', '#c9922e', '#f6f3ea'] };
  const ROOFS = ['gable', 'hip', 'flat'], WINS = ['plain', 'shutters', 'tall', 'arch'];
  const HMIN = 6, HMAX = [16, 14];   // house area limits (m): smallest side 6, longest 16, other side up to 14
  const ITEMS = {   // fp = [width, depth] tiles at rot 0. paint = drag over tiles · row = drag a straight line · size = drag corner to corner
    path: { name: 'Stone path', ic: '🪨', fp: [1, 1], paint: true, floor: true },
    fence: { name: 'Wood fence', ic: '🪵', fp: [1, 1], row: true }, hedge: { name: 'Hedge', ic: '🌿', fp: [1, 1], row: true }, wall: { name: 'Stone wall', ic: '🧱', fp: [1, 1], row: true },
    pool: { name: 'Pool', ic: '🏊', size: [[3, 4], [8, 12]] }, patio: { name: 'Patio', ic: '⬜', size: [[2, 2], [10, 10]], floor: true }, deck: { name: 'Wood deck', ic: '🟫', size: [[2, 2], [8, 8]], floor: true },
    bed: { name: 'Flower bed', ic: '🌷', size: [[1, 1], [6, 6]] },
    garage: { name: 'Garage', ic: '🚗', fp: [4, 7] }, car: { name: 'Car', ic: '🚙', fp: [2, 5] }, shed: { name: 'Shed', ic: '🛖', fp: [3, 3] },
    bench: { name: 'Bench', ic: '🪑', fp: [2, 1] }, lamp: { name: 'Lamp', ic: '💡', fp: [1, 1] }, bbq: { name: 'BBQ', ic: '🍖', fp: [1, 1] }, swing: { name: 'Swing', ic: '🛝', fp: [3, 2] }, mailbox: { name: 'Mailbox', ic: '📫', fp: [1, 1] } };
  const NATURE = { pond: { name: 'Pond', ic: '💧', draw: true, closed: true }, tree: { name: 'Tree', ic: '🌳', gap: 3.4 }, pine: { name: 'Pine', ic: '🌲', gap: 3.2 },
    flowerPink: { name: 'Pink flowers', ic: '🌸', gap: 0.7 }, flowerGold: { name: 'Gold flowers', ic: '🌼', gap: 0.7 }, bush: { name: 'Bush', ic: '🌿', gap: 1.5 } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mats = new Map(), mat = (c, o = {}) => { const k = c + JSON.stringify(o); let m = mats.get(k); if (!m) { m = new T.MeshLambertMaterial(Object.assign({ color: c }, o)); mats.set(k, m); } return m; };
  const geos = {}, geo = (k, f) => geos[k] || (geos[k] = f());
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
  const boxG = (w, h, d) => geo('b' + w + ',' + h + ',' + d, () => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0));
  const chaikin = (pts, closed, n = 2) => { let P = pts; for (let k = 0; k < n; k++) { const out = []; const L = P.length; for (let i = 0; i < (closed ? L : L - 1); i++) { const a = P[i], b = P[(i + 1) % L]; out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (!closed) { out.unshift(P[0]); out.push(P[L - 1]); } P = out; } return P; };
  const resample = (pts, step) => { const out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t0 = 0; while (acc + d - t0 >= step) { const t = t0 + step - acc; out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t0 = t; acc = 0; } acc += d - t0; } const last = pts[pts.length - 1], o = out[out.length - 1]; if (Math.hypot(last[0] - o[0], last[1] - o[1]) > step * 0.3) out.push(last); return out; };

  // ---------- the plot ----------
  function layout(P) {   // fixed parts in plot metres: the gate at x 0 on the road side, the driveway on the +x side (ds = +1) or -x
    const W = P.w || 32, D = P.d || 28, ds = P.ry < 0 ? 1 : -1;
    return { W, D, ds, gateX: 0, driveX0: ds > 0 ? W / 2 - 6.3 : -W / 2 + 2.7, driveX1: ds > 0 ? W / 2 - 2.7 : -W / 2 + 6.3, driveZ: D / 2 - 10 };
  }
  const tX = (L, i) => -L.W / 2 + i, tZ = (L, j) => -L.D / 2 + j;   // tile → metres (its back-left corner)
  function staticBlock(L, i, j, t) {   // the fence edge, the driveway (only a car may stand there), the gate opening (only path)
    if (i < 1 || j < 1 || i > L.W - 2 || j > L.D - 2) return true;
    const x = tX(L, i) + 0.5, z = tZ(L, j) + 0.5;
    if (x > L.driveX0 && x < L.driveX1 && z > L.driveZ) return t !== 'car' && t !== 'path';
    if (Math.abs(x - L.gateX) < 1.1 && z > L.D / 2 - 3) return t !== 'path';
    return false;
  }
  const fpOf = it => { const S = ITEMS[it[0]]; if (!S) return [1, 1]; if (S.size) return [it[4] || S.size[0][0], it[5] || S.size[0][1]]; const f = S.fp; return (it[3] || 0) % 2 ? [f[1], f[0]] : f; };
  function homeOf(rec, L) {   // the house record, upgraded from older saves (which had a fixed house at the front)
    const h = rec.home || (rec.home = {}); if (!h.style) h.style = OLDK[h.k] || 'cottage';
    if (h.area === undefined) { const w = 10, d = 8, i = Math.round(L.W / 2 - w / 2), j = L.D - 7 - d; h.area = [i, j, w, d]; h.rot = 0; }
    return h;
  }
  function houseGeom(L, h) {   // the house's area (metres), its front width/depth, the door point and the rotation
    if (!h || !h.area) return null; const [i, j, w, d] = h.area, rot = h.rot || 0, x0 = tX(L, i), z0 = tZ(L, j), cx = x0 + w / 2, cz = z0 + d / 2;
    const FW = rot % 2 ? d : w, FD = rot % 2 ? w : d, ang = rot * Math.PI / 2, fx = Math.sin(ang), fz = Math.cos(ang);
    return { i, j, w, d, rot, x0, z0, x1: x0 + w, z1: z0 + d, cx, cz, FW, FD, fx, fz, ang, door: [cx + fx * FD / 2, cz + fz * FD / 2] };
  }

  // ---------- the house (fills its marked area) ----------
  function buildHouse(K, h, L) {
    const out = new T.Group(), G = houseGeom(L, h); out.userData.box = null; out.userData.door = null; if (!G) return out;
    const porch = !!h.porch, hw = G.FW - 0.6, hd = G.FD - 0.6 - (porch ? 2.4 : 0);
    let g = null; try { g = K && K.homeGen ? K.homeGen({ style: h.style, w: hw, d: Math.max(4, hd), floors: h.upstairs ? 2 : 1, wall: h.wall, roof: h.roof, door: h.door, roofType: h.roofType, windows: h.win, porch, balcony: !!h.balcony }) : null; } catch (e) { g = null; }
    if (!g) { g = new T.Group(); g.add(mesh(boxG(hw, 5, hd), mat(h.wall || '#f3e3b5'))); }
    g.position.z = -(porch ? 1.2 : 0);   // the porch fits inside the marked area, in front
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const pivot = new T.Group(); pivot.add(g); pivot.rotation.y = G.ang; pivot.position.set(G.cx, 0, G.cz); out.add(pivot); out.userData.pivot = pivot;
    out.userData.box = [G.x0, G.z0, G.x1, G.z1]; out.userData.door = G.door; return out;
  }

  // ---------- grid pieces ----------
  function buildRows(grid, L) {   // fence / hedge / wall tiles: a post (block) per tile + a rail to its +x / +z neighbour, so lines join up
    const g = new T.Group(), at = new Map(); grid.forEach(it => { if (ITEMS[it[0]] && ITEMS[it[0]].row) at.set(it[1] + ',' + it[2], it[0]); });
    const X = i => tX(L, i) + 0.5, Z = j => tZ(L, j) + 0.5, wood = mat('#b98a5a'), leaf = mat('#4f8a42'), leaf2 = mat('#5e9a4e'), stone = mat('#c9bfae'), stone2 = mat('#b3a894');
    at.forEach((t, k) => { const [i, j] = k.split(',').map(Number), add = o => { o.userData.tile = k; g.add(o); };
      if (t === 'fence') { add(mesh(boxG(0.18, 1.05, 0.18), wood, X(i), 0, Z(j)));
        if (at.get((i + 1) + ',' + j) === 'fence') [0.4, 0.8].forEach(y => add(mesh(boxG(1, 0.09, 0.07), wood, X(i) + 0.5, y, Z(j))));
        if (at.get(i + ',' + (j + 1)) === 'fence') [0.4, 0.8].forEach(y => add(mesh(boxG(0.07, 0.09, 1), wood, X(i), y, Z(j) + 0.5))); }
      else if (t === 'wall') { add(mesh(boxG(0.55, 1.0, 0.55), (i + j) % 2 ? stone : stone2, X(i), 0, Z(j))); add(mesh(boxG(0.62, 0.1, 0.62), stone2, X(i), 1.0, Z(j)));
        if (at.get((i + 1) + ',' + j) === 'wall') add(mesh(boxG(1, 0.8, 0.45), stone, X(i) + 0.5, 0, Z(j)));
        if (at.get(i + ',' + (j + 1)) === 'wall') add(mesh(boxG(0.45, 0.8, 1), stone, X(i), 0, Z(j) + 0.5)); }
      else add(mesh(boxG(1.02, 1.15 + ((i * 7 + j * 3) % 3) * 0.05, 1.02), (i + j) % 2 ? leaf : leaf2, X(i), 0, Z(j))); });
    return g;
  }
  function buildPathTiles(grid, L) {   // stone path tiles: flagstones that join their neighbours, small edge stones where the path ends
    const g = new T.Group(), at = new Set(); grid.forEach(it => { if (it[0] === 'path') at.add(it[1] + ',' + it[2]); }); if (!at.size) return g;
    const base = new T.InstancedMesh(geo('pBase', () => new T.PlaneGeometry(1.02, 1.02).rotateX(-Math.PI / 2)), mat('#b7ab92'), at.size);
    const fl = new T.InstancedMesh(geo('pFlag', () => new T.BoxGeometry(0.44, 0.06, 0.44)), mat('#ffffff'), at.size * 4), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(1, 1, 1), V = new T.Vector3(), C = new T.Color(), Y = new T.Vector3(0, 1, 0);
    const edges = []; let n = 0, b = 0;
    at.forEach(k => { const [i, j] = k.split(',').map(Number), x = tX(L, i) + 0.5, z = tZ(L, j) + 0.5;
      M.makeTranslation(x, 0.04, z); base.setMatrixAt(b++, M);
      [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(([dx, dz], q) => { const h = Math.abs(Math.sin(i * 12.9 + j * 78.2 + q * 3.7) * 437.5) % 1;
        Q.setFromAxisAngle(Y, (h - 0.5) * 0.25); M.compose(V.set(x + dx + (h - 0.5) * 0.04, 0.07, z + dz), Q, S); fl.setMatrixAt(n, M); C.set(h < 0.33 ? '#ddd2bc' : h < 0.66 ? '#d2c6ac' : '#e6ddc9'); fl.setColorAt(n++, C); });
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([di, dj]) => { if (at.has((i + di) + ',' + (j + dj))) return; [-0.28, 0.28].forEach(s => edges.push([x + di * 0.5 + (dj ? s : 0), z + dj * 0.5 + (di ? s : 0)])); }); });
    base.receiveShadow = true; fl.receiveShadow = true; if (fl.instanceColor) fl.instanceColor.needsUpdate = true; g.add(base, fl);
    if (edges.length) { const e = new T.InstancedMesh(geo('edgeStone', () => new T.DodecahedronGeometry(0.16, 0)), mat('#9c927f'), edges.length); edges.forEach(([x, z], k) => { M.makeScale(1, 0.55, 1).setPosition(x, 0.06, z); e.setMatrixAt(k, M); }); e.castShadow = true; g.add(e); }
    return g;
  }
  function plantMesh(t, s) {
    const g = new T.Group();
    if (t === 'tree') { g.add(mesh(geo('trunk', () => new T.CylinderGeometry(0.16, 0.22, 2.2, 6).translate(0, 1.1, 0)), mat('#7a5236'))); g.add(mesh(geo('crown', () => new T.IcosahedronGeometry(1.5, 0)), mat('#5a9a44'), 0, 3, 0)); g.add(mesh(geo('crown2', () => new T.IcosahedronGeometry(1.05, 0)), mat('#6aa84f'), 0.5, 3.8, 0.2)); }
    else if (t === 'pine') { g.add(mesh(geo('trunk', () => new T.CylinderGeometry(0.16, 0.22, 2.2, 6).translate(0, 1.1, 0)), mat('#7a5236'))); [[1.5, 2.2, 1.6], [1.15, 1.9, 3], [0.75, 1.5, 4.2]].forEach(([r, h, y], k) => g.add(mesh(geo('cone' + k, () => new T.ConeGeometry(r, h, 7).translate(0, h / 2, 0)), mat('#3d6b3a'), 0, y - 0.6, 0))); }
    else if (t === 'bush') { g.add(mesh(geo('bush', () => new T.IcosahedronGeometry(0.75, 0)), mat('#4f8a42'), 0, 0.55, 0)); g.add(mesh(geo('bush2', () => new T.IcosahedronGeometry(0.5, 0)), mat('#5e9a4e'), 0.45, 0.45, 0.2)); }
    else { const c = t === 'flowerPink' ? '#e889b0' : t === 'flowerBlue' ? '#8fa8e8' : '#f2c14e'; [[0, 0], [0.22, 0.12], [-0.18, 0.16], [0.05, -0.2]].forEach(([x, z], k) => { g.add(mesh(geo('stem', () => new T.CylinderGeometry(0.025, 0.025, 0.4, 4).translate(0, 0.2, 0)), mat('#4f8a42'), x, 0, z)); const f = mesh(geo('bloom', () => new T.IcosahedronGeometry(0.11, 0)), mat(k % 2 ? c : '#fff6dc'), x, 0.42, z); f.castShadow = false; g.add(f); }); }
    g.scale.setScalar(s || 1); return g;
  }
  let hM = null; const haloM = () => hM || (hM = new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  function buildItem(K, it, user, hm) {   // one grid object, centred on its footprint; front = +z at rot 0
    const t = it[0], g = new T.Group(), [w, d] = fpOf(it), inner = new T.Group(); g.add(inner);
    if (t === 'pool') { inner.add(mesh(boxG(w, 0.25, d), mat('#f4efe2'))); const wm = mesh(new T.PlaneGeometry(w - 0.7, d - 0.7).rotateX(-Math.PI / 2), mat('#4ab3dc', { emissive: '#2a9cc8', emissiveIntensity: 0.45 }), 0, 0.27, 0); wm.castShadow = false; inner.add(wm);
      [-0.25, 0.25].forEach(dx => inner.add(mesh(boxG(0.06, 0.9, 0.06), mat('#c9ced2'), w / 2 - 0.9 + dx, 0.25, -d / 2 + 0.3))); }
    else if (t === 'patio') { inner.add(mesh(boxG(w, 0.08, d), mat('#d8cfbd'))); for (let x = 1; x < w; x++) { const l = mesh(boxG(0.05, 0.01, d), mat('#b9ad94'), -w / 2 + x, 0.08, 0); l.castShadow = false; inner.add(l); } for (let z = 1; z < d; z++) { const l = mesh(boxG(w, 0.01, 0.05), mat('#b9ad94'), 0, 0.08, -d / 2 + z); l.castShadow = false; inner.add(l); } }
    else if (t === 'deck') { inner.add(mesh(boxG(w, 0.22, d), mat('#b07a4a'))); for (let x = 0.45; x < w; x += 0.45) { const l = mesh(boxG(0.03, 0.01, d), mat('#8a5a34'), -w / 2 + x, 0.22, 0); l.castShadow = false; inner.add(l); } }
    else if (t === 'bed') { inner.add(mesh(boxG(w, 0.28, d), mat('#8a5a3a'))); inner.add(mesh(boxG(w - 0.2, 0.3, d - 0.2), mat('#5e4330')));
      const n = Math.min(36, Math.round(w * d * 3)), cols = ['#e889b0', '#f2c14e', '#8fa8e8', '#fff6dc'], im = new T.InstancedMesh(geo('bedF', () => new T.IcosahedronGeometry(0.16, 0)), mat('#ffffff'), n), M = new T.Matrix4(), C = new T.Color();   // one draw for all the flowers in a bed
      for (let k = 0; k < n; k++) { const h1 = Math.abs(Math.sin(k * 91.7 + w * 13 + d * 7) * 437.5) % 1, h2 = Math.abs(Math.sin(k * 47.3 + 5) * 919.1) % 1; M.makeTranslation((h1 - 0.5) * (w - 0.45), 0.42 + (k % 3) * 0.05, (h2 - 0.5) * (d - 0.45)); im.setMatrixAt(k, M); im.setColorAt(k, C.set(cols[k % 4])); }
      if (im.instanceColor) im.instanceColor.needsUpdate = true; inner.add(im); const lv = new T.InstancedMesh(geo('bedL', () => new T.IcosahedronGeometry(0.22, 0)), mat('#4f8a42'), Math.ceil(n / 2)); for (let k = 0; k < Math.ceil(n / 2); k++) { const h1 = Math.abs(Math.sin(k * 33.1 + w) * 211.7) % 1, h2 = Math.abs(Math.sin(k * 71.9 + d) * 517.3) % 1; M.makeScale(1, 0.6, 1).setPosition((h1 - 0.5) * (w - 0.5), 0.32, (h2 - 0.5) * (d - 0.5)); lv.setMatrixAt(k, M); } inner.add(lv); }
    else if (t === 'garage') { const wm = mat((hm && hm.wall) || '#f3e3b5'), rm = mat((hm && hm.roof) || '#b5543a'), gw = 3.8, gd = 6.4;
      inner.add(mesh(boxG(gw + 0.1, 0.5, gd + 0.1), mat('#a5503a'))); inner.add(mesh(boxG(gw, 2.9, gd), wm)); inner.add(mesh(geo('gRoof', () => { const s = new T.Shape([new T.Vector2(-2.25, 0), new T.Vector2(2.25, 0), new T.Vector2(0, 1.5)]); return new T.ExtrudeGeometry(s, { depth: 6.9, bevelEnabled: false }).translate(0, 0, -3.45); }), rm, 0, 2.9, 0));
      inner.add(mesh(boxG(3.0, 2.25, 0.08), mat((hm && hm.door) || '#a8763e'), 0, 0.05, gd / 2)); for (let y = 0.6; y < 2.3; y += 0.55) inner.add(mesh(boxG(3.0, 0.04, 0.1), mat('#6a4a2c'), 0, y, gd / 2 + 0.01));
      const pad = mesh(new T.PlaneGeometry(3.6, 1.2).rotateX(-Math.PI / 2), mat('#cfc6b4'), 0, 0.03, gd / 2 + 0.55); pad.castShadow = false; inner.add(pad); }
    else if (t === 'car') { if (K && K.carHatch) { const c = K.carHatch({ body: ['#c8603f', '#3f7fbf', '#f6f0e2', '#2f7a68', '#c9922e'][Math.abs((it[1] * 7 + it[2] * 3)) % 5] }); c.rotation.y = 0; inner.add(c); } else inner.add(mesh(boxG(1.8, 1.4, 4.2), mat('#3f7fbf'))); }
    else if (t === 'shed') { inner.add(mesh(boxG(2.6, 2.3, 2.6), mat('#a0714a'))); inner.add(mesh(geo('shRoof', () => { const s = new T.Shape([new T.Vector2(-1.6, 0), new T.Vector2(1.6, 0), new T.Vector2(0, 1.1)]); return new T.ExtrudeGeometry(s, { depth: 3.0, bevelEnabled: false }).translate(0, 0, -1.5); }), mat('#6b4a32'), 0, 2.3, 0)); inner.add(mesh(boxG(0.9, 1.8, 0.06), mat('#7a5236'), 0, 0, 1.31)); }
    else if (t === 'bench') { if (K && K.bench) inner.add(K.bench({})); else inner.add(mesh(boxG(1.8, 0.45, 0.5), mat('#8a5a3a'))); }
    else if (t === 'bbq') { inner.add(mesh(boxG(0.9, 0.85, 0.7), mat('#a5503a'))); inner.add(mesh(boxG(0.8, 0.08, 0.6), mat('#2f2b28'), 0, 0.85, 0)); inner.add(mesh(boxG(0.25, 0.9, 0.25), mat('#8f8a80'), -0.25, 0.9, -0.15)); }
    else if (t === 'swing') { const fm = mat('#7a5236'); [-1.3, 1.3].forEach(x => { [-0.45, 0.45].forEach(z => { const l = mesh(boxG(0.12, 2.5, 0.12), fm, x, 0, z * 0.6); l.rotation.x = z > 0 ? -0.18 : 0.18; inner.add(l); }); }); inner.add(mesh(boxG(2.8, 0.12, 0.12), fm, 0, 2.4, 0));
      [-0.6, 0.6].forEach(x => { [-0.22, 0.22].forEach(dx => inner.add(mesh(boxG(0.03, 1.7, 0.03), mat('#c9ced2'), x + dx, 0.7, 0))); inner.add(mesh(boxG(0.6, 0.06, 0.35), mat('#c8603f'), x, 0.68, 0)); }); }
    else if (t === 'lamp') { if (K && K.streetLamp) { const l = K.streetLamp({}); l.scale.setScalar(0.72); inner.add(l); } else inner.add(mesh(boxG(0.15, 3, 0.15), mat('#3a3a3a'))); const gl = mesh(geo('lampG', () => new T.SphereGeometry(0.28, 8, 6)), mat('#fff3c4', { emissive: '#ffd77a', emissiveIntensity: 1 }), 0, 3.25, 0); gl.castShadow = false; inner.add(gl); const halo = new T.Mesh(geo('halo', () => new T.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2)), haloM()); halo.position.y = 0.06; halo.castShadow = false; inner.add(halo); }
    else if (t === 'mailbox') { inner.add(mesh(boxG(0.12, 1, 0.12), mat('#3a3a3a'))); inner.add(mesh(boxG(0.45, 0.38, 0.65), mat('#c8603f'), 0, 1, 0));
      if (user) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#f6f0e2'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#3a2a20'; c.textAlign = 'center'; const nm = '@' + user; c.font = 'bold ' + Math.min(34, Math.floor(430 / nm.length)) + 'px sans-serif'; c.fillText(nm, 128, 44);
        const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; const s = new T.Mesh(new T.PlaneGeometry(0.9, 0.22), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })); s.position.set(0, 1.55, 0); inner.add(s); } }
    if (!ITEMS[t] || !ITEMS[t].size) inner.rotation.y = (it[3] || 0) * Math.PI / 2;
    return g;
  }
  function buildPath(pts) {   // older saves: freehand paths
    const g = new T.Group(); if (pts.length < 2) return g; const P = resample(chaikin(pts, false, 3), 0.5), half = 0.75, pos = [], idx = [];
    P.forEach((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const nx = -dz, nz = dx;
      pos.push(p[0] + nx * half, 0.05, p[1] + nz * half, p[0] - nx * half, 0.05, p[1] - nz * half); if (k) { const q = k * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } });
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); const rib = new T.Mesh(gg, mat('#d9cdb4', { side: T.DoubleSide })); rib.receiveShadow = true; g.add(rib); return g;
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
  function build(K, rec, P, user) {   // the whole yard as one group in plot space
    const L = layout(P), g = new T.Group(); rec = rec || {}; const parts = {}, h = homeOf(rec, L);
    parts.house = buildHouse(K, h, L); g.add(parts.house);
    (rec.paths || []).forEach(p => g.add(buildPath(p))); (rec.ponds || []).forEach(p => g.add(buildPond(p)));
    parts.tiles = buildPathTiles(rec.grid || [], L); g.add(parts.tiles); parts.rows = buildRows(rec.grid || [], L); g.add(parts.rows);
    parts.items = new Map();
    (rec.grid || []).forEach((it, k) => { const S = ITEMS[it[0]]; if (!S || S.row || S.paint) return; const [fw, fd] = fpOf(it), o = buildItem(K, it, user, h); o.position.set(tX(L, it[1]) + fw / 2, 0, tZ(L, it[2]) + fd / 2); o.userData.gk = k; parts.items.set(k, o); g.add(o); });
    (rec.plants || []).forEach(([t, x, z, s]) => { const o = plantMesh(t, s); o.position.set(x, 0, z); o.rotation.y = (x * 13 + z * 7) % 6.28; g.add(o); });
    g.userData.parts = parts; return g;
  }

  // ---------- starter set: a ready yard in one tap (with a house if there is none) ----------
  function walkTiles(L, G) {   // tiles from the gate to the front door, an L-shape
    if (!G) return []; const gi = Math.floor(L.W / 2 + L.gateX), gj = L.D - 2, di = clamp(Math.floor(G.door[0] + L.W / 2 + G.fx * 0.5), 1, L.W - 2), dj = clamp(Math.floor(G.door[1] + L.D / 2 + G.fz * 0.5), 1, L.D - 2), out = [];
    const sj = Math.sign(dj - gj) || 1; for (let j = gj; j !== dj; j += sj) out.push([gi, j]); const si = Math.sign(di - gi) || 1; for (let i = gi; i !== di + si; i += si) out.push([i, dj]); return out;
  }
  function starter(name, L, rec) {
    const M = x => L.ds < 0 ? -x : x, I = (x, fw = 1) => { const i = Math.round(M(x) + L.W / 2 - 0.5); return L.ds < 0 ? i - fw + 1 : i; }, J = z => Math.round(z + L.D / 2 - 0.5);
    const r = { grid: [], plants: [], ponds: [] };
    if (name === 'cosy') {
      r.grid.push(['garage', I(9.5, 4) , J(-3), 0], ['car', I(10.5, 2), J(6), 0], ['pool', I(-12, 4), J(-12), 0, 4, 6], ['patio', I(-7, 4), J(-12), 0, 4, 4], ['bbq', I(-6, 1), J(-11), 0],
        ['bed', I(-6, 3), J(9), 0, 3, 2], ['bed', I(3, 3), J(9), 0, 3, 2], ['bench', I(-12, 2), J(6), 0], ['lamp', I(-2, 1), J(12), 0], ['lamp', I(2, 1), J(12), 0], ['mailbox', I(1.5, 1), J(12), 0], ['swing', I(4, 3), J(-12), 0]);
      for (let j = 2; j < L.D - 3; j++) r.grid.push(['hedge', L.ds < 0 ? L.W - 2 : 1, j, 0]);
      r.ponds.push([[-12.5, 1], [-10.5, -0.2], [-8.6, 0.6], [-8.4, 2.8], [-10.2, 4], [-12.3, 3.2]].map(([x, z]) => [M(x), z]));
      [[-13, -4, 'tree'], [-3, -12, 'tree'], [12.5, -12, 'pine'], [7.5, -5, 'bush'], [7.5, -6.5, 'bush'], [-8, 10.5, 'bush']].forEach(([x, z, t]) => r.plants.push([t, M(x), z, 1]));
    }
    return r;
  }

  // ======================= the designer (editing one plot) =======================
  const Y = { on: false };
  function css() { if (document.getElementById('ydCss')) return; const s = document.createElement('style'); s.id = 'ydCss'; s.textContent = `
#yd { position: absolute; inset: 0; z-index: 30; pointer-events: none; font: 600 14px/1.2 Poppins, system-ui, sans-serif; color: #2b2620; }
#yd .ydTop { position: absolute; top: calc(10px + env(safe-area-inset-top)); left: 10px; right: 10px; display: flex; gap: 8px; pointer-events: auto; }
#yd button { border: 0; border-radius: 14px; background: #fffaf0; color: #2b2620; font: inherit; padding: 10px 14px; box-shadow: 0 2px 6px rgba(0,0,0,.18); cursor: pointer; transition: transform .12s; }
#yd button:active { transform: scale(.93); }
#yd button.on { background: #f2b33d; } #yd button.ydGo { background: #2f7a68; color: #fff; } #yd .ydSp { flex: 1; }
#yd .ydBot { position: absolute; left: 0; right: 0; bottom: 0; padding: 8px 8px calc(10px + env(safe-area-inset-bottom)); background: rgba(255,250,240,.96); border-radius: 18px 18px 0 0; pointer-events: auto; box-shadow: 0 -2px 10px rgba(0,0,0,.15); }
#yd .ydTabs { display: flex; gap: 6px; margin-bottom: 8px; } #yd .ydTabs button { flex: 1; padding: 9px 4px; }
#yd .ydRow { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 4px; scrollbar-width: none; } #yd .ydRow::-webkit-scrollbar { display: none; }
#yd .ydRow button { flex: 0 0 auto; min-width: 70px; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 10px; font-size: 12px; } #yd .ydRow button b { font-size: 22px; }
#yd .ydSw { width: 40px; height: 40px; min-width: 40px !important; margin: 4px 0; border-radius: 50% !important; padding: 0 !important; border: 3px solid #fff !important; } #yd .ydSw.on { border-color: #2b2620 !important; }
#yd .ydSeg { display: flex; gap: 4px; overflow-x: auto; margin: 2px 0 6px; scrollbar-width: none; } #yd .ydSeg button { flex: 0 0 auto; padding: 6px 10px; font-size: 12px; border-radius: 10px; box-shadow: none; background: #efe6d4; } #yd .ydSeg button.on { background: #2b2620; color: #fff; }
#yd .ydHint { position: absolute; left: 10px; max-width: calc(100% - 84px); bottom: 170px; background: rgba(43,38,32,.85); color: #fff; padding: 8px 12px; border-radius: 12px; font-size: 13px; }
#yd .ydSize { position: absolute; transform: translate(-50%, -140%); background: #2b2620; color: #fff; padding: 5px 10px; border-radius: 10px; font-size: 14px; pointer-events: none; }
#yd .ydPop { position: absolute; display: flex; gap: 6px; pointer-events: auto; transform: translate(-50%, -120%); } #yd .ydPop button { padding: 8px 10px; }
#yd .ydCam { position: absolute; right: 10px; display: flex; flex-direction: column; gap: 8px; pointer-events: auto; } #yd .ydCam button { width: 44px; height: 44px; padding: 0; border-radius: 50%; }`; document.head.appendChild(s); }

  function open(host, P, rec0) {
    if (Y.on) return; const H = host, K = window.VinlandKit, L = layout(P), user = (H.landMe() || '').toLowerCase();
    css(); Y.on = true; Y.P = P; H.begin();
    const rec = Y.rec = JSON.parse(JSON.stringify(rec0 && rec0.v === 2 ? rec0 : { v: 2, home: { style: 'cottage', area: null, rot: 0, roofType: 'gable', win: 'plain' }, grid: [], paths: [], ponds: [], plants: [] }));
    homeOf(rec, L); rec.grid = rec.grid || []; rec.paths = rec.paths || []; rec.ponds = rec.ponds || []; rec.plants = rec.plants || [];
    const root = new T.Group(); root.position.set(P.x, H.hAt(P.x, P.z) + 0.36, P.z); root.rotation.y = P.ry; H.S3.add(root); Y.root = root;
    let yard = null; const redraw = () => { if (yard) root.remove(yard); yard = build(K, rec, P, user); root.add(yard); };
    const undo = [], snap = () => { undo.push(JSON.stringify(rec)); if (undo.length > 60) undo.shift(); };
    const sfx = (k, n = 1) => { try { H.sfx && H.sfx('build', k, n); } catch (e) { } try { navigator.vibrate && navigator.vibrate(k === 'house' ? [10, 30, 14] : 8); } catch (e) { } };
    const ease = u => u < 0.7 ? u / 0.7 * 1.12 : 1.12 - (u - 0.7) / 0.3 * 0.12;
    const pop = (o, delay = 0, dur = 240) => { if (!o) return; o.scale.setScalar(0.01); const t0 = performance.now() + delay; const f = () => { const u = clamp((performance.now() - t0) / dur, 0, 1); o.scale.setScalar(Math.max(0.01, ease(u))); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    const grow = o => { if (!o) return; o.scale.set(1, 0.01, 1); const t0 = performance.now(); const f = () => { const u = clamp((performance.now() - t0) / 520, 0, 1); o.scale.set(1, Math.max(0.01, ease(u)), 1); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };   // the house rises out of the ground
    const popTiles = keys => { const ks = new Set(keys); let n = 0; [yard.userData.parts.rows].forEach(gr => gr.children.forEach(o => { if (ks.has(o.userData.tile)) pop(o, (n++ >> 1) * 28, 200); })); };
    redraw();
    // grid lines (build + house marking) and the ghost (green = fits, red = no)
    const gridG = new T.Group(); { const pts = []; for (let i = 1; i < L.W; i++) pts.push(tX(L, i), 0.09, -L.D / 2 + 1, tX(L, i), 0.09, L.D / 2 - 1); for (let j = 1; j < L.D; j++) pts.push(-L.W / 2 + 1, 0.09, tZ(L, j), L.W / 2 - 1, 0.09, tZ(L, j));
      const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); gridG.add(new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }))); }
    gridG.visible = false; root.add(gridG);
    const ghost = new T.Group(); root.add(ghost); const tileG = new T.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2), okM = new T.MeshBasicMaterial({ color: 0x4fd06a, transparent: true, opacity: 0.5 }), noM = new T.MeshBasicMaterial({ color: 0xe8473a, transparent: true, opacity: 0.55 });
    const boxOkM = new T.MeshBasicMaterial({ color: 0x4fd06a, transparent: true, opacity: 0.22, depthWrite: false }), boxNoM = new T.MeshBasicMaterial({ color: 0xe8473a, transparent: true, opacity: 0.25, depthWrite: false });
    const showTiles = (list, box) => { ghost.clear(); list.forEach(([i, j, ok]) => { const m = new T.Mesh(tileG, ok ? okM : noM); m.position.set(tX(L, i) + 0.5, 0.11, tZ(L, j) + 0.5); ghost.add(m); });
      if (box) { const [x0, z0, x1, z1, h, ok] = box, m = new T.Mesh(new T.BoxGeometry(x1 - x0, h, z1 - z0).translate(0, h / 2, 0), ok ? boxOkM : boxNoM); m.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2); ghost.add(m); } };
    // what is where
    const houseTiles = () => { const s = new Set(), a = rec.home.area; if (a) for (let i = a[0]; i < a[0] + a[2]; i++) for (let j = a[1]; j < a[1] + a[3]; j++) s.add(i + ',' + j); return s; };
    const occ = (withFloors, skip, noAuto) => { const s = new Set(); rec.grid.forEach((it, k) => { if (k === skip || (noAuto && it[3] === -1)) return; const S = ITEMS[it[0]]; if (!S || (!withFloors && S.floor)) return; const [fw, fd] = fpOf(it); for (let a = 0; a < fw; a++) for (let b = 0; b < fd; b++) s.add((it[1] + a) + ',' + (it[2] + b)); }); return s; };
    const fitsRect = (t, i, j, w, d, skip) => {   // can thing t cover these tiles? floors (path, patio, deck) need empty ground; objects may stand on a floor
      const S = ITEMS[t] || {}, tk = occ(!S.floor, skip), hs = houseTiles(), out = []; let ok = true;
      for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) { const ii = i + a, jj = j + b, f = !staticBlock(L, ii, jj, t) && !hs.has(ii + ',' + jj) && !tk.has(ii + ',' + jj); ok = ok && f; out.push([ii, jj, f]); } return { ok, tiles: out }; };
    const fitsItem = (it, skip) => { const [w, d] = fpOf(it); return fitsRect(it[0], it[1], it[2], w, d, skip); };
    const houseOk = (a) => { const [i, j, w, d] = a, out = []; let ok = Math.min(w, d) >= HMIN && Math.max(w, d) <= HMAX[0] && Math.min(w, d) <= HMAX[1];
      const tk = occ(true, null, true); for (let x = i; x < i + w; x++) for (let y = j; y < j + d; y++) { const f = x >= 2 && y >= 2 && x <= L.W - 3 && y <= L.D - 3 && !staticBlock(L, x, y, 'house') && !tk.has(x + ',' + y); if (!f) ok = false; out.push([x, y, f]); } return { ok, tiles: out }; };

    // ---------- UI ----------
    const el = document.createElement('div'); el.id = 'yd'; H.root.appendChild(el); Y.el = el;
    el.innerHTML = `<div class="ydTop"><button data-a="undo">↶ Undo</button><span class="ydSp"></span><button data-a="cancel">Cancel</button><button class="ydGo" data-a="save">Save</button></div>
      <div class="ydHint" hidden></div><div class="ydSize" hidden></div><div class="ydCam"><button data-a="cl">⟲</button><button data-a="cr">⟳</button><button data-a="zi">＋</button><button data-a="zo">－</button></div>
      <div class="ydBot"><div class="ydTabs"><button data-t="home">🏠 House</button><button data-t="build">🧱 Build</button><button data-t="nature">🌳 Nature</button><button data-t="sets">✨ Ideas</button></div><div class="ydBody"></div></div>`;
    const $ = s => el.querySelector(s), body = $('.ydBody'), hintEl = $('.ydHint'), camEl = $('.ydCam'), sizeEl = $('.ydSize');
    const hint = t => { hintEl.hidden = !t; hintEl.textContent = t || ''; };
    const sizeTag = (txt, x, z) => { if (!txt) { sizeEl.hidden = true; return; } const [sx, sy] = Y.screen(x, z); sizeEl.hidden = false; sizeEl.textContent = txt; sizeEl.style.left = sx + 'px'; sizeEl.style.top = sy + 'px'; };
    const S = Y.S = { tab: 'home', hp: 'style', item: null, tool: null, sel: null, moving: null, hmode: null, rot: 0 };
    const place = () => { const h = el.querySelector('.ydBot').offsetHeight; camEl.style.bottom = (h + 12) + 'px'; hintEl.style.bottom = (h + 12) + 'px'; };
    const HHINT = { mark: 'Drag on the grid to mark your house. Bigger area = bigger house', move: 'Drag the house to a new spot', resize: 'Drag a corner of the house to stretch it' };
    function tabUI() {
      el.querySelectorAll('.ydTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab)); ghost.clear(); closePop(); sizeTag('');
      gridG.visible = S.tab === 'build' || (S.tab === 'home' && !!S.hmode);
      if (S.tab === 'home') { const h = rec.home, has = !!h.area, hp = has ? S.hp : 'style';
        let q = '';
        if (!has) { if (!S.hmode) S.hmode = 'mark'; gridG.visible = true;
          q += '<div class="ydRow">' + HOMES.map(x => `<button data-style="${x.s}" class="${h.style === x.s ? 'on' : ''}"><b>${x.ic}</b>${x.name}</button>`).join('') + '</div>'; body.innerHTML = q; hint(HHINT.mark); requestAnimationFrame(place); return; }
        q += '<div class="ydSeg">' + [['style', 'Style'], ['size', 'Size & place'], ['wall', 'Walls'], ['roof', 'Roof'], ['door', 'Door'], ['rtype', 'Roof type'], ['win', 'Windows'], ['add', 'Porch & balcony']].map(([k, n]) => `<button data-hp="${k}" class="${hp === k ? 'on' : ''}">${n}</button>`).join('') + '</div><div class="ydRow">';
        if (hp === 'style') q += HOMES.map(x => `<button data-style="${x.s}" class="${h.style === x.s ? 'on' : ''}"><b>${x.ic}</b>${x.name}</button>`).join('');
        else if (hp === 'size') q += `<button data-f="1" class="${!h.upstairs ? 'on' : ''}"><b>🏠</b>1 floor</button><button data-f="2" class="${h.upstairs ? 'on' : ''}"><b>🏘️</b>2 floors</button>` +
          `<button data-hm="resize" class="${S.hmode === 'resize' ? 'on' : ''}"><b>↔️</b>Stretch</button><button data-hm="move" class="${S.hmode === 'move' ? 'on' : ''}"><b>✋</b>Move</button><button data-a="hturn"><b>⟳</b>Turn</button><button data-a="hdel"><b>🗑️</b>Empty plot</button>`;
        else if (COL[hp]) q += COL[hp].map(v => `<button class="ydSw ${h[hp] === v ? 'on' : ''}" data-col="${hp}" data-v="${v}" style="background:${v}"></button>`).join('');
        else if (hp === 'rtype') q += ROOFS.map(v => `<button data-rt="${v}" class="${(h.roofType || '') === v ? 'on' : ''}">${v}</button>`).join('');
        else if (hp === 'win') q += WINS.map(v => `<button data-win="${v}" class="${h.win === v ? 'on' : ''}">${v}</button>`).join('');
        else q += ['porch', 'balcony'].map(v => `<button data-add="${v}" class="${h[v] ? 'on' : ''}">${h[v] ? '✓ ' : '+ '}${v}</button>`).join('');
        body.innerHTML = q + '</div>'; hint(S.hmode ? HHINT[S.hmode] : ''); }
      else if (S.tab === 'build') { S.hmode = null; const I = S.item && ITEMS[S.item];
        body.innerHTML = '<div class="ydRow">' + Object.entries(ITEMS).map(([k, v]) => `<button data-item="${k}" class="${S.item === k ? 'on' : ''}"><b>${v.ic}</b>${v.name}</button>`).join('') + '</div>';
        hint(!I ? 'Pick something. Tap anything in your yard to move, turn or delete it' : I.paint ? 'Drag over the tiles to lay the path. It joins up by itself' : I.row ? 'Drag to draw a line' : I.size ? 'Drag from corner to corner. You choose the size' : 'Tap where it goes. Tap it again to turn it'); }
      else if (S.tab === 'nature') { S.hmode = null; body.innerHTML = '<div class="ydRow">' + Object.entries(NATURE).map(([k, v]) => `<button data-tool="${k}" class="${S.tool === k ? 'on' : ''}"><b>${v.ic}</b>${v.name}</button>`).join('') + '</div>';
        hint(S.tool ? (NATURE[S.tool].draw ? 'Draw the pond\'s shape with your finger' : 'Paint with your finger') : 'Pick a pond or a plant'); }
      else { S.hmode = null; body.innerHTML = '<div class="ydRow"><button data-set="cosy"><b>🏡</b>Cosy yard</button></div>'; hint('One tap: a ready yard to start from. Then change anything'); }
      requestAnimationFrame(place); }
    const houseChanged = (anim) => {   // after the house is made, moved, stretched or turned: re-lay the automatic path from the gate
      rec.grid = rec.grid.filter(it => !(it[0] === 'path' && it[3] === -1)); const G = houseGeom(L, rec.home);
      if (G) walkTiles(L, G).forEach(([i, j]) => { if (fitsRect('path', i, j, 1, 1).ok) rec.grid.push(['path', i, j, -1]); });
      redraw(); if (anim) { grow(yard.userData.parts.house.userData.pivot); sfx('house'); } };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, h = rec.home;
      if (d.t) { S.tab = d.t; S.item = S.tool = null; S.hmode = null; tabUI(); return; }
      if (d.hp) { S.hp = d.hp; S.hmode = null; tabUI(); return; }
      if (d.style || d.col || d.rt || d.win || d.add || d.f) { snap(); if (d.style) { h.style = d.style; const st = K.HOME_STYLES && K.HOME_STYLES[d.style]; if (st) { h.wall = st.wall; h.roof = st.roof; h.door = st.door; h.roofType = st.roofType; h.win = st.windows; } }
        if (d.col) h[d.col] = d.v; if (d.rt) h.roofType = d.rt; if (d.win) h.win = d.win; if (d.add) h[d.add] = !h[d.add]; if (d.f) h.upstairs = d.f === '2';
        redraw(); if (h.area) { grow(yard.userData.parts.house.userData.pivot); sfx('house'); } tabUI(); return; }
      if (d.hm) { S.hmode = S.hmode === d.hm ? null : d.hm; tabUI(); if (S.hmode === 'resize') showHandles(); return; }
      if (d.item) { S.item = S.item === d.item ? null : d.item; tabUI(); return; } if (d.tool) { S.tool = S.tool === d.tool ? null : d.tool; tabUI(); return; }
      if (d.set) { snap(); if (!rec.home.area) { const st = K.HOME_STYLES && K.HOME_STYLES[rec.home.style]; rec.home.area = [Math.round(L.W / 2 - 3 * L.ds - 5), L.D - 7 - 8, 10, 8]; rec.home.rot = 0; if (st) Object.assign(rec.home, { wall: st.wall, roof: st.roof, door: st.door, roofType: st.roofType, win: st.windows }); }
        const st = starter(d.set, L, rec); rec.ponds = st.ponds; rec.plants = []; rec.grid = []; houseChanged(false);
        st.grid.forEach(it => { if (fitsItem(it).ok) rec.grid.push(it); }); st.plants.forEach(p => { const t = [Math.floor(p[1] + L.W / 2), Math.floor(p[2] + L.D / 2)]; if (!houseTiles().has(t[0] + ',' + t[1])) rec.plants.push(p); });
        redraw(); grow(yard.userData.parts.house.userData.pivot); yard.children.forEach((o, k) => { if (o !== yard.userData.parts.house) pop(o, k * 30); }); sfx('garden', 3); H.toast('A cosy yard! Now make it yours'); return; }
      const a = d.a;
      if (a === 'undo') { if (!undo.length) return; Object.assign(rec, JSON.parse(undo.pop())); redraw(); sfx('erase'); closePop(); tabUI(); return; }
      if (a === 'hturn') { const ar = rec.home.area; if (!ar) return; const nw = ar[3], nd = ar[2], na = [ar[0] + Math.round((ar[2] - nw) / 2), ar[1] + Math.round((ar[3] - nd) / 2), nw, nd];
        snap(); const keep = rec.home.area; rec.home.area = null; const ok = houseOk(na).ok; rec.home.area = keep;
        if (ok) { rec.home.area = na; rec.home.rot = ((rec.home.rot || 0) + 1) % 4; } else rec.home.rot = ((rec.home.rot || 0) + 2) % 4;   // a quarter turn if it fits, else face the other way
        houseChanged(true); closePop(); return; }
      if (a === 'hdel') { snap(); rec.home.area = null; rec.grid = rec.grid.filter(it => !(it[0] === 'path' && it[3] === -1)); redraw(); sfx('erase'); S.hmode = 'mark'; tabUI(); H.toast('Empty plot. Mark a new house any time'); return; }
      if (a === 'cl' || a === 'cr') { cam.yaw += (a === 'cl' ? -1 : 1) * Math.PI / 4; cam.fit = true; return; } if (a === 'zi' || a === 'zo') { cam.dist = clamp(cam.dist * (a === 'zi' ? 0.8 : 1.25), 14, 70); return; }
      if (a === 'cancel') { close(false); return; } if (a === 'save') { close(true); return; }
      if (a === 'mv') { S.moving = S.sel; closePop(); S.moving = S.moving; hint('Drag it to its new spot'); gridG.visible = true; return; }
      if (a === 'rt') { const k = S.sel; if (k == null) return; const it = rec.grid[k], nr = ((it[3] || 0) + 1) % 4, nt = it.slice(); nt[3] = nr; if (fitsItem(nt, k).ok) { snap(); it[3] = nr; redraw(); pop(yard.userData.parts.items.get(k), 0, 180); sfx('rotate'); } else H.toast('No room to turn it here'); closePop(); return; }
      if (a === 'del') { const k = S.sel; if (k == null) return; snap(); if (typeof k === 'number') rec.grid.splice(k, 1); else { const [arr, n] = k; rec[arr].splice(n, 1); } redraw(); sfx('erase'); closePop(); return; }
      if (a === 'house') { S.tab = 'home'; S.hp = 'size'; closePop(); tabUI(); return; } });
    let popEl = null; function closePop() { if (popEl) popEl.remove(); popEl = null; S.sel = null; }
    function openPop(sx, sy, sel, canTurn, isHouse) { closePop(); S.sel = sel; popEl = document.createElement('div'); popEl.className = 'ydPop'; popEl.style.left = sx + 'px'; popEl.style.top = sy + 'px';
      popEl.innerHTML = isHouse ? '<button data-a="house">🏠 Edit house</button>' : (typeof sel === 'number' ? '<button data-a="mv">✋ Move</button>' : '') + (canTurn ? '<button data-a="rt">⟳ Turn</button>' : '') + '<button data-a="del">🗑 Delete</button>'; el.appendChild(popEl); }
    const handles = new T.Group(); root.add(handles);
    function showHandles() { handles.clear(); const G = houseGeom(L, rec.home); if (!G || S.hmode !== 'resize') return; [[G.x0, G.z0], [G.x1, G.z0], [G.x0, G.z1], [G.x1, G.z1]].forEach(([x, z]) => { const m = new T.Mesh(geo('hdl', () => new T.SphereGeometry(0.55, 12, 8)), new T.MeshBasicMaterial({ color: 0xffffff })); m.position.set(x, 0.6, z); handles.add(m); }); }

    // ---------- camera: orbit round the plot (2 fingers / right mouse = turn, pinch / wheel = zoom), buttons for one hand ----------
    const cam = Y.cam = { yaw: 0.42, pit: 0.98, dist: 46, tx: 0, tz: 0 };
    const camAt = (C, r, out) => { const lx = cam.tx, lz = cam.tz, c = Math.cos(P.ry), s = Math.sin(P.ry), wx = P.x + lx * c + lz * s, wz = P.z - lx * s + lz * c, a = P.ry + cam.yaw, y0 = root.position.y;
      out.set(wx + Math.sin(a) * Math.cos(cam.pit) * r, y0 + Math.sin(cam.pit) * r, wz + Math.cos(a) * Math.cos(cam.pit) * r); return [wx, y0, wz]; };
    const fit = C => { const pos = new T.Vector3(), V = new T.Vector3(), bot = el.querySelector('.ydBot'), top = 64, lim = 1 - 2 * ((bot ? bot.offsetHeight : 150) + 6) / innerHeight;
      for (let r = 26; r <= 90; r += 2) { const t = camAt(C, r, pos); C.position.copy(pos); C.lookAt(t[0], t[1], t[2]); C.updateMatrixWorld(); let ok = true;
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { V.set(x * L.W / 2, 0, z * L.D / 2); root.localToWorld(V).project(C); if (Math.abs(V.x) > 0.99 || V.y < -lim || V.y > 1 - 2 * top / innerHeight) { ok = false; break; } }
        if (ok) return r; } return 90; };
    const tgt = new T.Vector3(); let fresh = true;
    H.setCam((C, dt) => { if (cam.fit) { cam.fit = false; cam.dist = fit(C); } const t = camAt(C, cam.dist, tgt);
      if (fresh) { C.position.copy(tgt); fresh = false; } else C.position.lerp(tgt, Math.min(1, (dt || 0.016) * 8)); C.lookAt(t[0], t[1], t[2]); });
    cam.fit = true;
    // ---------- pointer → plot ground ----------
    const rc = new T.Raycaster(), nd = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
    const ground = (cx, cy) => { const r = H.R3.domElement.getBoundingClientRect(); nd.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); rc.setFromCamera(nd, H.CAM); plane.constant = -root.position.y; if (!rc.ray.intersectPlane(plane, hit)) return null; const v = root.worldToLocal(hit.clone()); return [v.x, v.z]; };
    const tileOf = ([x, z]) => [Math.floor(x + L.W / 2), Math.floor(z + L.D / 2)];
    const inPlot = ([x, z], m = 0.6) => [clamp(x, -L.W / 2 + m, L.W / 2 - m), clamp(z, -L.D / 2 + m, L.D / 2 - m)];
    const rectOf = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]) + 1, Math.abs(a[1] - b[1]) + 1];
    const pickObj = p => { let best = null, bd = 1.4;
      rec.grid.forEach((it, k) => { const S2 = ITEMS[it[0]]; if (!S2) return; const [fw, fd] = fpOf(it), cx = tX(L, it[1]) + fw / 2, cz = tZ(L, it[2]) + fd / 2; if (Math.abs(p[0] - cx) < fw / 2 + 0.1 && Math.abs(p[1] - cz) < fd / 2 + 0.1) { const dd = Math.hypot(p[0] - cx, p[1] - cz) * 0.5 + (S2.floor ? 0.6 : 0); if (dd < bd) { bd = dd; best = k; } } });
      rec.plants.forEach(([t, x, z], k) => { const dd = Math.hypot(p[0] - x, p[1] - z); if (dd < (t === 'tree' || t === 'pine' ? 1.6 : 0.6) && dd < bd) { bd = dd; best = ['plants', k]; } });
      if (best == null) rec.ponds.forEach((pp, k) => { const c = pp.reduce((a, q) => [a[0] + q[0] / pp.length, a[1] + q[1] / pp.length], [0, 0]); if (Math.hypot(p[0] - c[0], p[1] - c[1]) < 2.4) best = ['ponds', k]; });
      if (best == null) rec.paths.forEach((pp, k) => { if (pp.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1)) best = ['paths', k]; });
      if (best == null) { const G = houseGeom(L, rec.home); if (G && p[0] > G.x0 && p[0] < G.x1 && p[1] > G.z0 && p[1] < G.z1) best = 'house'; }
      return best; };
    const PT = new Map(); let drag = null;
    const cv = H.R3.domElement, opts = { passive: false };
    const down = e => { if (!Y.on) return; e.preventDefault(); PT.set(e.pointerId, [e.clientX, e.clientY]);
      if (PT.size === 2 || e.button === 2) { drag = { cam: true, x: e.clientX, y: e.clientY, d0: PT.size === 2 ? dist2() : 0, dist0: cam.dist, yaw0: cam.yaw, pit0: cam.pit }; ghost.clear(); sizeTag(''); return; }
      const g = ground(e.clientX, e.clientY); if (!g) return; const t = tileOf(g); closePop();
      if (S.moving != null) { drag = { move: true, k: S.moving }; moveTo(g); return; }
      if (S.tab === 'home' && S.hmode) { const G = houseGeom(L, rec.home);
        if (S.hmode === 'mark') { drag = { house: true, a: t, b: t }; housePreview(); return; }
        if (S.hmode === 'move' && G) { drag = { hmove: true, t0: t, a0: rec.home.area.slice() }; return; }
        if (S.hmode === 'resize' && G) { const cs = [[G.i, G.j], [G.i + G.w - 1, G.j], [G.i, G.j + G.d - 1], [G.i + G.w - 1, G.j + G.d - 1]]; let bi = 0, bdd = 1e9; cs.forEach((c, k) => { const dd = Math.hypot(c[0] - t[0], c[1] - t[1]); if (dd < bdd) { bdd = dd; bi = k; } });
          drag = { house: true, a: cs[3 - bi], b: t, resize: true }; housePreview(); return; } }
      if (S.tab === 'build' && S.item) { const I = ITEMS[S.item];
        if (I.paint) { snap(); drag = { paint: 'path', last: t, added: [] }; paintTile(t); return; }
        if (I.row) { drag = { row: true, a: t, b: t }; rowPreview(); return; }
        if (I.size) { drag = { size: true, a: t, b: t }; sizePreview(); return; }
        drag = { item: true, t }; itemPreview(t); return; }
      if (S.tab === 'nature' && S.tool) { const N = NATURE[S.tool]; if (N.draw) drag = { draw: true, pts: [inPlot(g)] }; else { drag = { plant: true, last: null }; snap(); paint(g); } return; }
      drag = { tap: true, g, x: e.clientX, y: e.clientY }; };
    const dist2 = () => { const [a, b] = [...PT.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const move = e => { if (!Y.on || !PT.has(e.pointerId)) return; e.preventDefault(); PT.set(e.pointerId, [e.clientX, e.clientY]); if (!drag) return;
      if (drag.cam) { if (PT.size === 2) { const d = dist2(); if (drag.d0) cam.dist = clamp(drag.dist0 * drag.d0 / d, 14, 70); const c = [...PT.values()].reduce((a, p) => [a[0] + p[0] / 2, a[1] + p[1] / 2], [0, 0]); if (drag.cx == null) { drag.cx = c[0]; drag.cy = c[1]; } cam.yaw = drag.yaw0 - (c[0] - drag.cx) * 0.008; cam.pit = clamp(drag.pit0 + (c[1] - drag.cy) * 0.004, 0.35, 1.35); }
        else { cam.yaw = drag.yaw0 - (e.clientX - drag.x) * 0.008; cam.pit = clamp(drag.pit0 + (e.clientY - drag.y) * 0.004, 0.35, 1.35); } return; }
      const g = ground(e.clientX, e.clientY); if (!g) return; const t = tileOf(g);
      if (drag.move) { moveTo(g); return; }
      if (drag.house) { if (t[0] !== drag.b[0] || t[1] !== drag.b[1]) { drag.b = t; housePreview(); sfx('tick'); } return; }
      if (drag.hmove) { const a = drag.a0, na = [a[0] + t[0] - drag.t0[0], a[1] + t[1] - drag.t0[1], a[2], a[3]]; if (!drag.na || na[0] !== drag.na[0] || na[1] !== drag.na[1]) { drag.na = na; const keep = rec.home.area; rec.home.area = null; const f = houseOk(na); rec.home.area = keep; drag.ok = f.ok; showTiles(f.tiles, [tX(L, na[0]), tZ(L, na[1]), tX(L, na[0] + na[2]), tZ(L, na[1] + na[3]), 4, f.ok]); } return; }
      if (drag.paint) { if (t[0] !== drag.last[0] || t[1] !== drag.last[1]) { const [a, b] = [drag.last, t], n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); for (let k = 1; k <= n; k++) paintTile([Math.round(a[0] + (b[0] - a[0]) * k / n), Math.round(a[1] + (b[1] - a[1]) * k / n)]); drag.last = t; } return; }
      if (drag.row) { if (Math.abs(t[0] - drag.a[0]) >= Math.abs(t[1] - drag.a[1])) t[1] = drag.a[1]; else t[0] = drag.a[0]; if (t[0] !== drag.b[0] || t[1] !== drag.b[1]) { drag.b = t; rowPreview(); sfx('tick'); } return; }
      if (drag.size) { if (t[0] !== drag.b[0] || t[1] !== drag.b[1]) { drag.b = t; sizePreview(); sfx('tick'); } return; }
      if (drag.item) { drag.t = t; itemPreview(t); return; }
      if (drag.draw) { const p = inPlot(g), l = drag.pts[drag.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.5) { drag.pts.push(p); drawPreview(); } return; }
      if (drag.plant) paint(g); };
    const up = e => { if (!PT.has(e.pointerId)) return; PT.delete(e.pointerId); if (!drag) return; const d = drag; if (d.cam) { if (!PT.size) drag = null; return; } drag = null; sizeTag('');
      if (d.move) { const it = rec.grid[d.k]; if (it && d.ok) { snap(); it[1] = d.ti; it[2] = d.tj; redraw(); pop(yard.userData.parts.items.get(d.k), 0, 200); sfx('snap'); } else if (it) H.toast('It does not fit there'); S.moving = null; ghost.clear(); tabUI(); return; }
      if (d.house) { const r = rectOf(d.a, d.b), keep = rec.home.area; rec.home.area = null; const f = houseOk(r); rec.home.area = keep; ghost.clear();
        if (!f.ok) { H.toast(Math.min(r[2], r[3]) < HMIN ? 'Make it at least ' + HMIN + ' × ' + HMIN + ' m' : Math.max(r[2], r[3]) > HMAX[0] || Math.min(r[2], r[3]) > HMAX[1] ? 'Biggest house: ' + HMAX[0] + ' × ' + HMAX[1] + ' m' : r[0] < 2 || r[1] < 2 || r[0] + r[2] > L.W - 2 || r[1] + r[3] > L.D - 2 ? 'Keep the house 2 m from the fence' : 'Something is in the way there. Move it or delete it first'); if (d.resize) showHandles(); return; }
        snap(); const first = !rec.home.area; if (first && K.HOME_STYLES) { const st = K.HOME_STYLES[rec.home.style]; if (st) Object.assign(rec.home, { wall: rec.home.wall || st.wall, roof: rec.home.roof || st.roof, door: rec.home.door || st.door, roofType: rec.home.roofType || st.roofType, win: rec.home.win || st.windows }); }
        if (first) rec.home.rot = 0;   // a new house faces the road; Turn changes it
        rec.home.area = r; houseChanged(true); if (first) { S.hmode = null; S.hp = 'style'; H.toast('Your house! Now pick a style, floors and colours'); } tabUI(); if (S.hmode === 'resize') showHandles(); return; }
      if (d.hmove) { ghost.clear(); if (d.na && d.ok) { snap(); rec.home.area = d.na; houseChanged(true); } else if (d.na) H.toast('No room there'); return; }
      if (d.paint) { if (d.added.length) { redraw(); sfx('path', Math.min(3, d.added.length)); } else undo.pop(); return; }
      if (d.row) { const list = rowTiles(d.a, d.b).filter(x => x[2]); if (list.length) { snap(); list.forEach(([i, j]) => rec.grid.push([S.item, i, j, 0])); redraw(); popTiles(list.map(([i, j]) => i + ',' + j)); sfx('fence', Math.min(4, list.length)); } ghost.clear(); return; }
      if (d.size) { const r = rectOf(d.a, d.b), I = ITEMS[S.item], [mn, mx] = I.size, w = clamp(r[2], mn[0], mx[0]), dd = clamp(r[3], mn[1], mx[1]), f = fitsRect(S.item, r[0], r[1], w, dd); ghost.clear();
        if (f.ok) { snap(); rec.grid.push([S.item, r[0], r[1], 0, w, dd]); redraw(); pop(yard.userData.parts.items.get(rec.grid.length - 1)); sfx('place'); } else H.toast('It does not fit there'); return; }
      if (d.item) { const it = [S.item, d.t[0], d.t[1], S.rot], [fw, fd] = fpOf(it); it[1] -= Math.floor((fw - 1) / 2); it[2] -= Math.floor((fd - 1) / 2); const f = fitsItem(it); ghost.clear();
        if (f.ok) { snap(); rec.grid.push(it); redraw(); pop(yard.userData.parts.items.get(rec.grid.length - 1)); sfx('place'); } else H.toast('It does not fit there'); return; }
      if (d.draw) { ghost.clear(); finishDraw(d.pts); return; }
      if (d.plant) return;
      if (d.tap) { const k = pickObj(d.g); if (k == null) return; if (k === 'house') { openPop(d.x, d.y, null, false, true); return; }
        if (typeof k === 'number' && ITEMS[rec.grid[k][0]] && !ITEMS[rec.grid[k][0]].row && !ITEMS[rec.grid[k][0]].paint && S.tab === 'build' && !S.item) { openPop(d.x, d.y, k, !ITEMS[rec.grid[k][0]].size); return; }
        openPop(d.x, d.y, k, typeof k === 'number' && !ITEMS[rec.grid[k][0]].row && !ITEMS[rec.grid[k][0]].paint && !ITEMS[rec.grid[k][0]].size); } };
    const wheel = e => { if (!Y.on) return; e.preventDefault(); cam.dist = clamp(cam.dist * (e.deltaY > 0 ? 1.1 : 0.9), 14, 70); };
    cv.addEventListener('pointerdown', down, opts); addEventListener('pointermove', move, opts); addEventListener('pointerup', up); addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, opts); cv.addEventListener('contextmenu', e => Y.on && e.preventDefault());
    Y.off = () => { cv.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); cv.removeEventListener('wheel', wheel); };
    function rowTiles(a, b) { const out = [], tk = occ(false), hs = houseTiles(), di = Math.sign(b[0] - a[0]), dj = Math.sign(b[1] - a[1]), n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      for (let k = 0; k <= n; k++) { const i = a[0] + di * k, j = a[1] + dj * k; out.push([i, j, !staticBlock(L, i, j, S.item) && !hs.has(i + ',' + j) && !tk.has(i + ',' + j)]); } return out; }
    function rowPreview() { const r = rowTiles(drag.a, drag.b); showTiles(r); const m = [tX(L, drag.b[0]) + 0.5, tZ(L, drag.b[1]) + 0.5]; sizeTag(r.length + ' m', m[0], m[1]); }
    function sizePreview() { const r = rectOf(drag.a, drag.b), [mn, mx] = ITEMS[S.item].size, w = clamp(r[2], mn[0], mx[0]), d = clamp(r[3], mn[1], mx[1]), f = fitsRect(S.item, r[0], r[1], w, d); showTiles(f.tiles); sizeTag(w + ' × ' + d + ' m', tX(L, drag.b[0]) + 0.5, tZ(L, drag.b[1]) + 0.5); }
    function housePreview() { const r = rectOf(drag.a, drag.b), keep = rec.home.area; rec.home.area = null; const f = houseOk(r); rec.home.area = keep; if (drag.resize) handles.clear();
      showTiles(f.tiles, [tX(L, r[0]), tZ(L, r[1]), tX(L, r[0] + r[2]), tZ(L, r[1] + r[3]), rec.home.upstairs ? 6 : 3.4, f.ok]); sizeTag(r[2] + ' × ' + r[3] + ' m', tX(L, drag.b[0]) + 0.5, tZ(L, drag.b[1]) + 0.5); }
    function itemPreview(t) { const it = [S.item, t[0], t[1], S.rot], [fw, fd] = fpOf(it); it[1] -= Math.floor((fw - 1) / 2); it[2] -= Math.floor((fd - 1) / 2); showTiles(fitsItem(it).tiles); }
    function moveTo(g) { const it = rec.grid[S.moving]; if (!it) return; const [fw, fd] = fpOf(it), t = tileOf(g), i = t[0] - Math.floor(fw / 2), j = t[1] - Math.floor(fd / 2), nt = it.slice(); nt[1] = i; nt[2] = j; const f = fitsItem(nt, S.moving); showTiles(f.tiles); drag.ok = f.ok; drag.ti = i; drag.tj = j; }
    function paintTile(t) { const [i, j] = t; if (rec.grid.some(it => it[0] === 'path' && it[1] === i && it[2] === j)) return; if (!fitsRect('path', i, j, 1, 1).ok) return; rec.grid.push(['path', i, j, 0]); drag.added.push(t);
      const m = new T.Mesh(geo('pGhost', () => new T.BoxGeometry(0.96, 0.06, 0.96)), mat('#ddd2bc')); m.position.set(tX(L, i) + 0.5, 0.06, tZ(L, j) + 0.5); ghost.add(m); pop(m, 0, 160); sfx('tick'); }
    function drawPreview() { ghost.clear(); const pts = drag.pts; if (pts.length < 2) return; const g = new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(p[0], 0.15, p[1]))); ghost.add(new T.Line(g, new T.LineBasicMaterial({ color: 0x4aa3cf }))); }
    function finishDraw(pts) { if (pts.length < 3) return; snap();
      const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]); let Pp = pts.filter((p, k) => k % 2 === 0); if (Pp.length < 5) Pp = pts;
      const r = Math.max(...Pp.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))); if (r < 1.2) { H.toast('Draw a bigger pond'); undo.pop(); return; }
      rec.ponds.push(Pp.slice(0, 40).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)])); redraw(); pop(yard.children[1 + rec.paths.length + rec.ponds.length - 1], 0, 300); sfx('pond', 2); }
    function paint(g) { const N = NATURE[S.tool], p = inPlot(g, 1.2); if (drag.last && Math.hypot(p[0] - drag.last[0], p[1] - drag.last[1]) < N.gap) return;
      const jv = N.gap * 0.35, q = [p[0] + (Math.random() - 0.5) * jv, p[1] + (Math.random() - 0.5) * jv]; drag.last = p;   // spread naturally, not in rows
      const t = tileOf(q); if (staticBlock(L, t[0], t[1], 'plant') || houseTiles().has(t[0] + ',' + t[1])) return; if (rec.plants.length >= 300) { H.toast('That is a lot of plants!'); return; }
      const s = 0.85 + Math.random() * 0.3; rec.plants.push([S.tool, +q[0].toFixed(2), +q[1].toFixed(2), +s.toFixed(2)]); const o = plantMesh(S.tool, s); o.position.set(q[0], 0, q[1]); yard.add(o); pop(o); sfx('plant'); }
    Y.screen = (x, z) => { const v = root.localToWorld(new T.Vector3(x, 0, z)).project(H.CAM), r = H.R3.domElement.getBoundingClientRect(); return [Math.round(r.left + (v.x + 1) / 2 * r.width), Math.round(r.top + (1 - v.y) / 2 * r.height)]; };   // for tests and the guide
    tabUI();
    Y.close = close;
    function close(save) { if (!Y.on) return; Y.on = false; Y.off(); el.remove(); H.S3.remove(root); H.setCam(null); H.end();
      if (save) H.save(P, JSON.parse(JSON.stringify(rec))); }
  }
  window.VYARD = { night: n => { haloM().opacity = Math.max(0, Math.min(1, n)) * 0.32; }, open, build: (rec, P, user) => build(window.VinlandKit, rec, P, user), layout, HOMES, ITEMS, NATURE, state: Y, starter };
})();
