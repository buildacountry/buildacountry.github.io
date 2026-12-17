/* Vinland · DREAM HOME GARDEN v3 · DRAW TO BUILD (17 Dec, Dev) · TEST MAP ONLY (/map-test/).
   Fences and paths are LINES, plants are SPOTS on a hidden 0.5 m grid. Each plant's size, turn and tiny nudge come from its spot (a hash),
   so nothing extra is stored. Everything is drawn with instanced meshes (one draw per part), so painting 50+ trees stays smooth on budget phones.
   rec (v3, plot space in half-metres, 0 .. 2N):
     fl: [[x0, z0, x1, z1, ...], ...]  fence lines        fs: 'white' | 'wood' | 'stone' | 'hedge'
     pl: [[x0, z0, x1, z1, ...], ...]  path lines (drawn as soft curves)
     s:  [[kind, x, z], ...]           plants: tree, bush, flowers
   Rules the renderer applies itself (so they follow the house when it moves): nothing on the house, the door path (door → front) always clear,
   a gate where a fence crosses the door path. */
(function () {
  'use strict';
  const T = window.THREE; if (!T) return;
  const U = 0.5;
  // ---------- a stable random from a spot ----------
  function hash(a, b, c) { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h = Math.imul(h ^ c, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return h >>> 0; }
  const rnd = (h, n) => ((hash(h, n, 7) & 0xffff) / 65535);
  const KIND = { tree: 1, bush: 2, flowers: 3 };
  function look(k, x, z) { const h = hash(KIND[k] || 9, x, z); return { size: (k === 'tree' ? .8 : .85) + rnd(h, 1) * (k === 'tree' ? .45 : .35), rot: rnd(h, 2) * Math.PI * 2, dx: (rnd(h, 3) - .5) * .4, dz: (rnd(h, 4) - .5) * .4, h }; }
  const RAD = { tree: 1.0, bush: .5, flowers: .38 };   // how much room a plant needs (times its size)
  const BRUSH = { tree: 1.7, bush: 1.1, flowers: .9 };   // the brush: plants land within this of the finger

  // ---------- shared shapes ----------
  const geo = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 8), cone: new T.ConeGeometry(1, 1, 7), ico: new T.IcosahedronGeometry(1, 0), sph: new T.SphereGeometry(1, 7, 5), disc: new T.CylinderGeometry(1, 1, 1, 14) };
  Object.values(geo).forEach(g => { g.userData.keep = true; });
  const mats = {}; const mat = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
  const white = new T.MeshLambertMaterial({ color: 0xffffff });
  // a plant = parts; each part: [geometry, colour (or null = per-instance colour), x, y, z, sx, sy, sz]
  const PARTS = {
    tree: [['cyl', '#7a5236', 0, .9, 0, .17, 1.8, .17], ['ico', '#5f9443', 0, 2.35, 0, .95, .9, .95], ['ico', '#7aab55', .15, 3.05, -.1, .68, .68, .68]],
    bush: [['ico', '#4f7d3e', 0, .36, 0, .5, .4, .5], ['ico', '#5f9443', .18, .5, .1, .3, .26, .3]],
    flowers: [['disc', '#6b4a32', 0, .05, 0, .42, .1, .42], ['sph', null, -.18, .3, -.14, .11, .09, .11], ['sph', null, .17, .34, -.12, .11, .09, .11], ['sph', null, 0, .38, .17, .11, .09, .11], ['sph', null, -.16, .28, .16, .1, .08, .1], ['sph', null, .2, .3, .14, .1, .08, .1],
      ['cyl', '#4f7d3e', 0, .17, 0, .2, .3, .2]] };
  const BLOOM = ['#e86f8a', '#f6d27a', '#ffffff', '#c46dd6', '#ff8a5c', '#ffb3c7', '#8fb7ff'];
  const FENCE = {   // post: [w, h, colour]; rails: [[y, h, thickness]]; pickets: spacing; gap: posts every … m
    white: { post: [.16, 1.05, '#fbf8f0'], rails: [[.35, .09, .08], [.8, .1, .1]], rc: '#fbf8f0', pick: .24, gap: 1.5, gc: '#dcd6c8' },
    wood: { post: [.16, 1.1, '#7a5236'], rails: [[.4, .12, .07], [.86, .12, .07]], rc: '#9a6b43', gap: 1.6, gc: '#6b4a32' },
    stone: { post: [.5, .95, '#a8a296'], rails: [[.36, .72, .36]], rc: '#c2bcae', gap: 1.8, gc: '#7a5236' },
    hedge: { post: [.85, 1.15, '#4f7d3e'], rails: [[.55, 1.1, .8]], rc: '#5a8a45', gap: 1.0, gc: '#7a5236' } };

  // ---------- one garden on one plot ----------
  // Layer(N, farm): .set(rec, b) draws everything; while drawing, pieces that are new pop in (squash and stretch) and call onPiece(kind, n, x, z).
  function Layer(N, farm, opt) {
    opt = opt || {}; const H = N / 2, D = farm ? 20 : 14, grp = new T.Group(), CAP = opt.static ? 0 : 1;
    const inst = {}, known = new Map(), anim = [], self = { grp, set, update, busy: () => anim.length > 0, puff, dispose, onPiece: null, H, D };
    const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3(), tmpP = new T.Vector3(), Y = new T.Vector3(0, 1, 0), col = new T.Color();
    function im(key, g, color, cap) { let m = inst[key]; if (m && m.instanceMatrix.count >= cap) return m;   // grow by remaking (rare)
      if (m) { grp.remove(m); m.dispose(); } m = new T.InstancedMesh(geo[g], color ? mat(color) : white, Math.max(8, cap)); m.count = 0; m.frustumCulled = false; if (!color) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(8, cap) * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); } m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.layers.mask = grp.layers.mask; grp.add(m); inst[key] = m; return m; }
    // the house, the door and the door path, in plot metres
    let houses = [], door = [0, 0];
    const inHouse = (x, z, m) => houses.some(r => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m);
    const inCorr = (x, z, m) => Math.abs(x - door[0]) < 1 + m && z > door[1] - .3 && z < D + 1.5;
    self.inHouse = inHouse; self.inCorr = inCorr;
    // ---- pop: 0 → stretched tall and thin → squash → settle (~150 ms) ----
    function popS(t) { if (t >= 1) return [1, 1]; if (t < .55) { const u = t / .55; return [.55 + .35 * u, 1.25 * u]; } const u = (t - .55) / .45, sy = 1 + .25 * Math.cos(u * Math.PI) * (1 - u); return [1 - (sy - 1) * .6, sy]; }
    const now = () => performance.now();
    function isNew(key, x, z, kind, n) { if (opt.static) return 0; if (known.has(key)) return known.get(key); const t0 = self.live ? now() : -1e9; known.set(key, t0); if (t0 > 0) { anim.push(t0); if (self.onPiece) self.onPiece(kind, n, x, z); } return t0; }
    // ---- plants ----
    let pUntil = 0, fUntil = 0, pKey = '', fKey = '';   // redraw only what changed, or what is still popping
    let pBy = null;
    function putPlant(k, o, i) { const L = o.L, [ax, ay] = o.a, c = Math.cos(L.rot), sn = Math.sin(L.rot), sz = L.size;
      PARTS[k].forEach((pt, n) => { const m = inst[k + n], lx = pt[2] * sz * ax, lz = pt[4] * sz * ax;
        tmpP.set(o.x + L.dx + lx * c + lz * sn, pt[3] * sz * ay + .02, o.z + L.dz - lx * sn + lz * c); tmpQ.setFromAxisAngle(Y, L.rot); tmpS.set(pt[5] * sz * ax, pt[6] * sz * ay, pt[7] * sz * ax);
        m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); m.instanceMatrix.needsUpdate = true; if (!pt[1] && o.fresh) { m.setColorAt(i, col.set(BLOOM[(L.h >>> (n * 3)) % BLOOM.length])); m.instanceColor.needsUpdate = true; } }); }
    function drawPlants(s) { const t = now(), key = JSON.stringify(s) + houses + door;
      if (key === pKey) { if (t > pUntil || !pBy) return null;   // nothing new: only the plants still popping move
        Object.keys(pBy).forEach(k => pBy[k].forEach((o, i) => { if (t - o.t0 < 230) { o.a = popS((t - o.t0) / 180); putPlant(k, o, i); } })); return null; }
      pKey = key; const by = { tree: [], bush: [], flowers: [] }, seen = new Set();
      s.forEach(p => { const k = p[0]; if (!by[k]) return; const x = p[1] * U - H, z = p[2] * U - H; if (inHouse(x, z, .2) || inCorr(x, z, 0)) return;
        const key2 = k + ':' + p[1] + ',' + p[2]; seen.add(key2); const t0 = isNew(key2, x, z, k, by[k].length); if (t0 > 0) pUntil = Math.max(pUntil, t0 + 230); by[k].push({ x, z, t0, L: look(k, p[1], p[2]), a: popS((t - t0) / 180), fresh: 1 }); });
      Object.keys(by).forEach(k => { const list = by[k]; PARTS[k].forEach((pt, n) => { const m = im(k + n, pt[0], pt[1], list.length * CAP + (opt.static ? list.length : 40)); m.count = list.length; });
        list.forEach((o, i) => putPlant(k, o, i)); list.forEach(o => { o.fresh = 0; }); });
      pBy = by; return seen; }
    // ---- fences: posts every ~1.5 m along each line; none on the house; a gate where a line crosses the door path ----
    // openIdx: the line being drawn right now: its loose end has no post yet (posts appear behind the finger, at fixed steps, so they never jump)
    function fencePieces(fl, fs, openIdx) { const F = FENCE[fs] || FENCE.white, posts = [], segs = [], gates = [];
      fl.forEach((ln, li) => { const P = []; for (let k = 0; k + 1 < ln.length; k += 2) P.push([ln[k] * U - H, ln[k + 1] * U - H]); if (P.length < 2) return;
        let prev = null;
        const add = (x, z) => { const cur = !inHouse(x, z, .25) && !inCorr(x, z, .05) ? [x, z] : null;
          if (prev && cur) { const mx = (prev[0] + x) / 2, mz = (prev[1] + z) / 2; if (!inHouse(mx, mz, .1) && !inCorr(mx, mz, 0)) segs.push([prev[0], prev[1], x, z]); }
          if (cur) posts.push(cur); prev = cur; };
        for (let k = 0; k + 1 < P.length; k++) { const [x0, z0] = P[k], [x1, z1] = P[k + 1], len = Math.hypot(x1 - x0, z1 - z0); if (len < .01) continue;
          const open = li === openIdx && k === P.length - 2, n = Math.floor(len / F.gap), at = d => add(x0 + (x1 - x0) * d / len, z0 + (z1 - z0) * d / len);
          for (let q = k ? 1 : 0; q <= n; q++) { const d = q * F.gap; if (d > 0 && !open && len - d < .45 * F.gap) continue; at(d); }
          if (!open && len - n * F.gap > .01) at(len);
          const dx = door[0]; if ((x0 - dx) * (x1 - dx) < 0) { const ux = (x1 - x0) / len, uz = (z1 - z0) / len, zc = z0 + (dx - x0) * uz / ux;   // crosses the door path: a gate
            if (Math.abs(ux) > .3 && zc > door[1] && zc < D + 1.5) gates.push([dx, zc, ux, uz]); } } });
      return { F, posts, segs, gates }; }
    let gateG = null, gateKey = '', pathKey = '';
    function drawFence(fl, fs, openIdx) { const t = now(), key = JSON.stringify(fl) + fs + openIdx + houses + door; if (key === fKey && t > fUntil) return null; fKey = key;
      const { F, posts, segs, gates } = fencePieces(fl, fs, openIdx), seen = new Set();
      const pm = im('post', 'box', F.post[2], posts.length + 60); pm.material = mat(F.post[2]); pm.count = posts.length;
      const tAt = (x, z, kind, n) => { const key = 'f:' + x.toFixed(2) + ',' + z.toFixed(2); seen.add(key); return isNew(key, x, z, kind, n); };
      const postT = posts.map((p, i) => tAt(p[0], p[1], 'post', i)); postT.forEach(t0 => { if (t0 > 0) fUntil = Math.max(fUntil, t0 + 260); });
      posts.forEach((p, i) => { const [ax, ay] = popS((now() - postT[i]) / 150); tmpP.set(p[0], F.post[1] * ay / 2 + .02, p[1]); tmpQ.identity(); tmpS.set(F.post[0] * ax, F.post[1] * ay, F.post[0] * ax); pm.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); });
      pm.instanceMatrix.needsUpdate = true;
      const seg = (s) => { const key = 'f:' + s[2].toFixed(2) + ',' + s[3].toFixed(2), t0 = known.has(key) ? known.get(key) : -1e9; return popS((now() - t0 - 60) / 150); };
      F.rails.forEach((r, n) => { const m = im('rail' + n, 'box', F.rc, segs.length + 60); m.material = mat(F.rc); m.count = segs.length;
        segs.forEach((s, i) => { const dx = s[2] - s[0], dz = s[3] - s[1], len = Math.hypot(dx, dz), [ax, ay] = seg(s); tmpP.set((s[0] + s[2]) / 2, r[0] * ay + .02, (s[1] + s[3]) / 2); tmpQ.setFromAxisAngle(Y, Math.atan2(-dz, dx)); tmpS.set(len, r[1] * ay, r[2] * ax); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); });
        m.instanceMatrix.needsUpdate = true; });
      for (let n = F.rails.length; inst['rail' + n]; n++) inst['rail' + n].count = 0;
      { const pk = []; if (F.pick) segs.forEach(s => { const dx = s[2] - s[0], dz = s[3] - s[1], len = Math.hypot(dx, dz), n = Math.floor(len / F.pick); for (let q = 1; q < n; q++) pk.push([s[0] + dx * q / n, s[1] + dz * q / n, Math.atan2(-dz, dx), s]); });
        const m = im('pick', 'box', '#f6f3ea', pk.length + 100); m.count = pk.length;
        pk.forEach((p, i) => { const [ax, ay] = seg(p[3]); tmpP.set(p[0], .45 * ay + .02, p[1]); tmpQ.setFromAxisAngle(Y, p[2]); tmpS.set(.09 * ax, .95 * ay, .05); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); }); m.instanceMatrix.needsUpdate = true; }
      const gk = JSON.stringify(gates) + fs; if (gk === gateKey) return seen; gateKey = gk;
      if (gateG) { grp.remove(gateG); gateG = null; }   // the gate: a few meshes, not instanced (there is only ever one or two)
      if (gates.length) { gateG = new T.Group(); gates.forEach(([cx, cz, ux, uz]) => { const t = 1.05 / Math.abs(ux), e = [[cx - ux * t, cz - uz * t], [cx + ux * t, cz + uz * t]];
          e.forEach(([x, z]) => { const p = new T.Mesh(geo.box, mat(F.post[2])); p.position.set(x, .62, z); p.scale.set(.22, 1.24, .22); gateG.add(p); });
          const leaf = new T.Mesh(geo.box, mat(F.gc)); leaf.position.set(cx, .5, cz); leaf.scale.set(2 * t - .25, .7, .06); leaf.rotation.y = Math.atan2(-uz, ux); gateG.add(leaf); });
        gateG.traverse(o => { o.layers.mask = grp.layers.mask; }); grp.add(gateG); }
      return seen; }
    // ---- paths: soft curves (Catmull-Rom through the drawn points), 1.2 m wide; split where they would cross the house ----
    let pathMesh = null; const pathMat = new T.MeshLambertMaterial({ color: '#e3c99a' }), pathEdge = new T.MeshLambertMaterial({ color: '#cfb07c' });
    function ribbon(pts, w, y, out) { for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
        const pa = k ? pts[k - 1] : a, ax = a[0] - pa[0], az = a[1] - pa[1], AL = Math.hypot(ax, az) || L, mx = k ? -(az / AL + dz / L) : -dz / L * 2, mz = k ? (ax / AL + dx / L) : dx / L * 2, ml = Math.hypot(mx, mz) || 1;
        const n0x = mx / ml * w / 2, n0z = mz / ml * w / 2; void nx; void nz;
        const nb = k + 2 < pts.length ? pts[k + 2] : b, bx = nb[0] - b[0], bz = nb[1] - b[1], BL = Math.hypot(bx, bz) || L, qx = k + 2 < pts.length ? -(dz / L + bz / BL) : -dz / L * 2, qz = k + 2 < pts.length ? (dx / L + bx / BL) : dx / L * 2, ql = Math.hypot(qx, qz) || 1, n1x = qx / ql * w / 2, n1z = qz / ql * w / 2;
        out.push(a[0] + n0x, y, a[1] + n0z, a[0] - n0x, y, a[1] - n0z, b[0] + n1x, y, b[1] + n1z, b[0] + n1x, y, b[1] + n1z, a[0] - n0x, y, a[1] - n0z, b[0] - n1x, y, b[1] - n1z); } }
    function disc(x, z, r, y, out) { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, b = (k + 1) / 10 * Math.PI * 2; out.push(x, y, z, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x + Math.cos(a) * r, y, z + Math.sin(a) * r); } }
    function smooth(P) { if (P.length < 3) return P; const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], 0, p[1])), false, 'centripetal'), L = c.getLength(), n = Math.max(2, Math.ceil(L / .3)); return c.getSpacedPoints(n).map(v => [v.x, v.z]); }
    const pathPts = []; self.pathPts = pathPts;
    function drawPaths(pl) { const pk = JSON.stringify(pl) + door + houses; if (pk === pathKey) return; pathKey = pk; pathPts.length = 0; const top = [], edge = [];
      const lines = [[[door[0], door[1]], [door[0], D]]].concat(pl.map(ln => { const P = []; for (let k = 0; k + 1 < ln.length; k += 2) P.push([ln[k] * U - H, ln[k + 1] * U - H]); return P; }));
      lines.forEach((P, li) => { if (!P.length) return; let run = [];
        const flush = () => { if (run.length && !li) { const [a, b] = [run[0], run[run.length - 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5); for (let k = 0; k <= n; k++) pathPts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); run = []; return; }   // the door path: the house renderer draws it; here it only keeps plants off
          if (run.length) { const sm = run.length > 1 ? smooth(run) : run; sm.forEach(p => pathPts.push(p)); if (sm.length > 1) { ribbon(sm, li ? 1.2 : 1.5, .06, top); ribbon(sm, li ? 1.45 : 1.75, .04, edge); } disc(sm[0][0], sm[0][1], li ? .6 : .75, .061, top); disc(sm[sm.length - 1][0], sm[sm.length - 1][1], li ? .6 : .75, .061, top); disc(sm[0][0], sm[0][1], li ? .72 : .87, .041, edge); disc(sm[sm.length - 1][0], sm[sm.length - 1][1], li ? .72 : .87, .041, edge); } run = []; };
        P.forEach(p => { if (inHouse(p[0], p[1], li ? .3 : -.2)) flush(); else run.push(p); }); flush(); });
      if (pathMesh) { grp.remove(pathMesh); pathMesh.children.forEach(m => m.geometry.dispose()); }
      pathMesh = new T.Group(); [[top, pathMat], [edge, pathEdge]].forEach(([a, m]) => { if (!a.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); const me = new T.Mesh(g, m); pathMesh.add(me); });
      pathMesh.children.forEach(m => { m.material.side = T.DoubleSide; m.layers.mask = grp.layers.mask; }); pathMesh.layers.mask = grp.layers.mask; grp.add(pathMesh); }
    // ---- puffs: a few leaves / dust specks where a piece lands ----
    let pUsed = 0; const puffs = []; function puff(x, z, c, n) { if (opt.static) return; for (let k = 0; k < (n || 5); k++) { const a = Math.random() * Math.PI * 2, s = .6 + Math.random() * .9; puffs.push({ x, z, y: .3, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.2 + Math.random() * 1.2, t0: now(), c }); } anim.push(now()); }
    function drawPuffs() { const t = now(); for (let k = puffs.length - 1; k >= 0; k--) if (t - puffs[k].t0 > 380) puffs.splice(k, 1);
      const m = im('puff', 'ico', null, 120); m.count = Math.min(120, puffs.length); pUsed = puffs.length;
      puffs.slice(0, 120).forEach((p, i) => { const u = (t - p.t0) / 1000, s = .13 * (1 - (t - p.t0) / 380); tmpP.set(p.x + p.vx * u, p.y + p.vy * u - 4 * u * u, p.z + p.vz * u); tmpQ.identity(); tmpS.set(s, s, s); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); m.setColorAt(i, col.set(p.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // ---- all of it ----
    let last = null;
    function set(rec, b, dr) { last = [rec, b, dr]; houses = b.map(x => [x[0] - H, x[1] - H, x[2] + 1 - H, x[3] + 1 - H]); door = dr ? [dr.x, dr.z] : [(b[0][0] + b[0][2] + 1) / 2 - H, b[0][3] + 1 - H];   // dr = the house renderer's own door
      const s1 = drawPlants(rec.s || []), s2 = drawFence(rec.fl || [], rec.fs, rec._open); drawPaths(rec.pl || []);
      if (s1) for (const k of known.keys()) if (k.indexOf('f:') !== 0 && !s1.has(k)) known.delete(k);   // plants: 'tree:12,30'; fence posts: 'f:x,z'
      if (s2) for (const k of known.keys()) if (k.indexOf('f:') === 0 && !s2.has(k)) known.delete(k); }   // gone pieces pop again if they come back
    function update() { const t = now(); while (anim.length && t - anim[0] > 420) anim.shift(); if (last) { const [r, b] = last; drawPlants(r.s || []); drawFence(r.fl || [], r.fs, r._open); if (puffs.length || pUsed) drawPuffs(); } return anim.length > 0; }
    function dispose() { Object.values(inst).forEach(m => m.dispose && m.dispose()); if (pathMesh) pathMesh.children.forEach(m => m.geometry.dispose()); }
    return self; }

  // ---------- sounds: made on the phone (no files), quiet, with a mute ----------
  const SFX = (() => { let ac = null, out = null, noise = null, muted = false; try { muted = localStorage.getItem('vin_dh_mute') === '1'; } catch (e) {}
    function ctx() { if (muted) return null; if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
          noise = ac.createBuffer(1, ac.sampleRate * .25, ac.sampleRate); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; } catch (e) { return null; } }
      if (ac.state === 'suspended') ac.resume(); return ac; }
    function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); }
    function tok(n) { const c = ctx(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), hz = 360 * Math.pow(2, Math.min(n, 16) / 12);   // a wooden "tok", a semitone higher each post
      o.type = 'triangle'; o.frequency.setValueAtTime(hz * 1.6, t); o.frequency.exponentialRampToValueAtTime(hz, t + .02); f.type = 'lowpass'; f.frequency.value = 2600; env(g, t, .003, .22, .09); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + .1); }
    function rustle() { const c = ctx(); if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();   // soft leaves
      s.buffer = noise; s.playbackRate.value = .7 + Math.random() * .6; f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 2200; f.Q.value = .8; env(g, t, .012, .1, .16); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .05, .18); }
    function pat() { const c = ctx(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(150, t + .06); env(g, t, .004, .12, .08); o.connect(g); g.connect(out); o.start(t); o.stop(t + .1); }   // soft step for paths
    return { tok, rustle, pat, wake: ctx, get muted() { return muted; }, set muted(v) { muted = !!v; try { localStorage.setItem('vin_dh_mute', v ? '1' : '0'); } catch (e) {} if (v && ac) { ac.close(); ac = null; } } }; })();

  // a whole v3 home for the map (everyone's homes): the house from the game's renderer + this garden, no animation
  function home(rec, N) { const h = window.VDREAM.mesh(Object.assign({}, rec, { g: [], f: [] }), 1), L = Layer(N || rec.n, rec.st === 'farm', { static: true }); L.set(rec, rec.b, h.userData.door); L.grp.position.y = .2; h.add(L.grp); return h; }   // .2 = the top of the house renderer's lawn
  window.VG3 = { U, Layer, look, RAD, BRUSH, SFX, home, hash };
})();
