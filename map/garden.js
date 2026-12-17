/* Vinland · DREAM HOME GARDEN (17 Dec, Dev's upgrade) · PUBLIC MAP (/map/), tested first on /map-test/.
   1 m grid, real footprints, stretch items (pool, path, pond, crop fields), a turn (0-3) per item.
   Saved in the same v1 record the server already keeps: g = [[kind, i, j, turn?], ...]
   - a "spot" item (tree, lamp, barn…) = ONE entry at the corner of its footprint (lowest i, lowest j) + its turn
   - a "stretch" item (pool, pond, path, wheat/corn/veg) = one entry per 1 m cell it covers; touching cells of the same kind are one item
   The turn (4th number) needs the small server change in studio claude/dream-garden (cleanLand keeps x[3] 0-3); without it every item faces the same way.
   NOTE for later: the paused game's builder reads g as one item per cell, so homes made here will look different in the game until its renderer is updated. */
(function () {
  'use strict';
  const T = window.THREE;
  // kind: [footprint w, d, 'spot' | 'stretch' | 'line', emoji, name, min [w,d], max [w,d]]
  const DEF = {
    tree: [2, 2, 'spot', '🌳', 'Tree'], bush: [1, 1, 'spot', '🌿', 'Bush'], flowers: [1, 1, 'spot', '🌷', 'Flowers'], lamp: [1, 1, 'spot', '💡', 'Lamp'],
    fountain: [2, 2, 'spot', '⛲', 'Fountain'], pool: [0, 0, 'stretch', '🏊', 'Pool', [2, 3], [6, 4]], path: [0, 0, 'line', '🟫', 'Path'],
    pond: [0, 0, 'stretch', '🪷', 'Pond', [2, 2], [6, 4]], barn: [4, 4, 'spot', '🛖', 'Barn'], silo: [2, 2, 'spot', '🛢️', 'Silo'],
    cow: [1, 1, 'spot', '🐄', 'Cow'], sheep: [1, 1, 'spot', '🐑', 'Sheep'], horse: [1, 1, 'spot', '🐎', 'Horse'], pig: [1, 1, 'spot', '🐖', 'Pig'], chicken: [1, 1, 'spot', '🐔', 'Chickens'],
    wheat: [0, 0, 'stretch', '🌾', 'Wheat', [2, 2], [8, 6]], corn: [0, 0, 'stretch', '🌽', 'Corn', [2, 2], [8, 6]], veg: [0, 0, 'stretch', '🥕', 'Veg', [2, 2], [6, 4]] };
  const LIST = { city: ['tree', 'flowers', 'bush', 'lamp', 'fountain', 'pool', 'path'], farm: ['barn', 'silo', 'cow', 'sheep', 'horse', 'pig', 'chicken', 'wheat', 'corn', 'veg', 'tree', 'flowers', 'pond', 'path'] };
  const MAX = { city: 80, farm: 120 };
  const fp = it => { const d = DEF[it.k]; if (d[2] !== 'spot') return [it.w, it.d]; return it.turn % 2 ? [d[1], d[0]] : [d[0], d[1]]; };
  const cellsOf = it => { if (it.cells) return it.cells; const [w, d] = fp(it), out = []; for (let i = it.i; i < it.i + w; i++) for (let j = it.j; j < it.j + d; j++) out.push([i, j]); return out; };

  // ---- save / load (the v1 record's g) ----
  function encode(items) { const g = []; items.forEach(it => { const d = DEF[it.k]; if (d[2] === 'spot') g.push([it.k, it.i, it.j, it.turn | 0]); else cellsOf(it).forEach(([i, j]) => g.push([it.k, i, j])); }); return g.slice(0, 800); }
  function decode(g) { const items = [], loose = new Map();
    (g || []).forEach(x => { const d = DEF[x[0]]; if (!d) return; if (d[2] === 'spot') items.push({ k: x[0], i: x[1], j: x[2], turn: (x[3] | 0) % 4 }); else loose.set(x[0] + ':' + x[1] + ',' + x[2], [x[0], x[1], x[2]]); });
    while (loose.size) { const [key, first] = loose.entries().next().value; loose.delete(key); const k = first[0], comp = [[first[1], first[2]]], st = [[first[1], first[2]]];   // touching cells of one kind = one item
      while (st.length) { const [i, j] = st.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const kk = k + ':' + (i + a) + ',' + (j + b); if (loose.has(kk)) { loose.delete(kk); comp.push([i + a, j + b]); st.push([i + a, j + b]); } }); }
      const is = comp.map(c => c[0]), js = comp.map(c => c[1]), i0 = Math.min(...is), j0 = Math.min(...js);
      items.push(DEF[k][2] === 'line' ? { k, cells: comp, i: i0, j: j0 } : { k, i: i0, j: j0, w: Math.max(...is) - i0 + 1, d: Math.max(...js) - j0 + 1 }); }
    return items; }

  // ---- shapes (low-poly, flat colours, like the rest of the map) ----
  const mats = {}; const mat = (c, o) => mats[c + (o || '')] || (mats[c + (o || '')] = o ? new T.MeshLambertMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }) : new T.MeshLambertMaterial({ color: c }));
  const geo = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 10), cone: new T.ConeGeometry(1, 1, 8), ico: new T.IcosahedronGeometry(1, 0), sph: new T.SphereGeometry(1, 8, 6) };
  Object.values(geo).forEach(g => { g.userData.keep = true; });   // shared: never dropped by the memory saver
  const put = (grp, g, c, x, y, z, sx, sy, sz, o) => { const m = new T.Mesh(geo[g], mat(c, o)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); grp.add(m); return m; };
  function spotMesh(k) { const g = new T.Group();
    if (k === 'tree') { put(g, 'cyl', '#7a5236', 0, .9, 0, .18, 1.8, .18); put(g, 'ico', '#5f9443', 0, 2.4, 0, .95, .9, .95); put(g, 'ico', '#7aab55', .15, 3.1, -.1, .7, .7, .7); }
    else if (k === 'bush') put(g, 'ico', '#4f7d3e', 0, .38, 0, .45, .38, .45);
    else if (k === 'flowers') { put(g, 'box', '#6b4a32', 0, .06, 0, .86, .12, .86); [['#e86f8a', -.22, -.2], ['#f6d27a', .22, -.18], ['#ffffff', 0, .2], ['#c46dd6', -.24, .22], ['#ff8a5c', .24, .22]].forEach(([c, x, z]) => { put(g, 'cyl', '#4f7d3e', x, .25, z, .03, .3, .03); put(g, 'sph', c, x, .42, z, .1, .08, .1); }); }
    else if (k === 'lamp') { put(g, 'cyl', '#3a3a3a', 0, 1.1, 0, .06, 2.2, .06); put(g, 'box', '#f6d27a', 0, 2.3, 0, .26, .3, .26); put(g, 'cone', '#3a3a3a', 0, 2.52, 0, .24, .16, .24); }
    else if (k === 'fountain') {   // 16 Dec (Dev): water clearly visible: a wide blue pool in a low stone rim, a bowl, a tall jet and its splash
      put(g, 'cyl', '#d9d3c7', 0, .18, 0, .98, .36, .98); put(g, 'cyl', '#2f9fd6', 0, .37, 0, .86, .04, .86); put(g, 'cyl', '#8fd8f2', 0, .4, 0, .55, .02, .55, .85);
      put(g, 'cyl', '#d9d3c7', 0, .7, 0, .13, .7, .13); put(g, 'cyl', '#d9d3c7', 0, 1.08, 0, .42, .12, .42); put(g, 'cyl', '#2f9fd6', 0, 1.15, 0, .34, .03, .34);
      put(g, 'cyl', '#bfeaff', 0, 1.75, 0, .07, 1.2, .07, .9); put(g, 'sph', '#e6f8ff', 0, 2.38, 0, .2, .14, .2, .9); [0, 1, 2, 3, 4, 5].forEach(n => { const a = n / 6 * Math.PI * 2; put(g, 'sph', '#bfeaff', Math.cos(a) * .3, 1.3, Math.sin(a) * .3, .07, .12, .07, .85); }); }
    else if (k === 'barn') { put(g, 'box', '#b5452f', 0, 1.5, 0, 3.6, 3, 3.6); const r = new T.Mesh(new T.CylinderGeometry(1, 1, 3.7, 3, 1), mat('#5b5f66')); r.rotation.z = Math.PI / 2; r.rotation.x = Math.PI / 6; r.scale.set(1, 1, 1); r.position.set(0, 3.45, 0); r.scale.set(1.25, 1, 2.1); g.add(r);
      put(g, 'box', '#f6f3ea', 0, 1.1, 1.81, 1.5, 2.2, .06); put(g, 'box', '#8a3b2a', 0, 1.05, 1.84, 1.2, 1.9, .04); }
    else if (k === 'silo') { put(g, 'cyl', '#c9ced2', 0, 2.2, 0, .85, 4.4, .85); put(g, 'sph', '#9aa3ab', 0, 4.4, 0, .86, .6, .86); }
    else { const C = { cow: ['#f7f5ef', '#2b2b2b'], sheep: ['#f4f1ea', '#3a3a3a'], horse: ['#8a5a3a', '#5a3a22'], pig: ['#f2b3b8', '#e89aa2'], chicken: ['#ffffff', '#d9473a'] }[k] || ['#ddd', '#888'], s = k === 'chicken' ? .45 : k === 'sheep' || k === 'pig' ? .8 : 1;
      put(g, k === 'sheep' ? 'ico' : 'box', C[0], 0, .55 * s, 0, .38 * s, .32 * s, .62 * s); put(g, 'box', C[1], 0, .7 * s, .42 * s, .22 * s, .24 * s, .24 * s); [[-.15, -.2], [.15, -.2], [-.15, .2], [.15, .2]].forEach(([x, z]) => put(g, 'box', C[1], x * s, .2 * s, z * s, .08 * s, .4 * s, .08 * s)); }
    return g; }
  function stretchMesh(it) { const g = new T.Group(), [w, d] = [it.w, it.d];
    if (it.k === 'pool') { put(g, 'box', '#e8e2d4', 0, .12, 0, w, .24, d); put(g, 'box', '#4fb6d8', 0, .2, 0, w - .5, .1, d - .5); put(g, 'box', '#8fd6ea', 0, .26, 0, w - .9, .02, d - .9, .6); }
    else if (it.k === 'pond') { const p = put(g, 'cyl', '#5ba3c4', 0, .1, 0, w / 2, .12, d / 2); p.geometry = geo.cyl; put(g, 'cyl', '#7aab55', 0, .05, 0, w / 2 + .2, .06, d / 2 + .2); [[-.35, .3], [.3, -.35]].forEach(([x, z]) => put(g, 'cyl', '#4f7d3e', x * w, .5, z * d, .04, 1, .04)); }
    else { const C = { wheat: '#e2c25a', corn: '#5f9443', veg: '#7aab55' }[it.k]; put(g, 'box', '#7a5a3a', 0, .06, 0, w, .12, d);
      for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) { const px = x - w / 2 + .5, pz = z - d / 2 + .5;
        if (it.k === 'corn') put(g, 'cone', C, px, .7, pz, .18, 1.2, .18); else if (it.k === 'wheat') put(g, 'box', C, px, .32, pz, .7, .4, .25); else { put(g, 'sph', '#e8873a', px - .2, .2, pz, .14, .12, .14); put(g, 'ico', C, px + .18, .25, pz + .1, .2, .18, .2); } } }
    return g; }
  function lineMesh(it) { const g = new T.Group(), set = new Set(it.cells.map(c => c.join(',')));   // soft path: round stones + filled joins, so it reads as one curving path
    it.cells.forEach(([i, j]) => { put(g, 'cyl', '#e3c99a', i + .5, .05, j + .5, .62, .08, .62); if (set.has((i + 1) + ',' + j)) put(g, 'box', '#e3c99a', i + 1, .05, j + .5, .9, .08, .9); if (set.has(i + ',' + (j + 1))) put(g, 'box', '#e3c99a', i + .5, .05, j + 1, .9, .08, .9); });
    return g; }
  // one item, in plot space (x right, z to the front gate; cell (i, j) spans [i - N/2, i + 1 - N/2])
  function itemMesh(it, N) { const H = N / 2, d = DEF[it.k]; let m;
    if (d[2] === 'line') { m = lineMesh(it); m.position.set(-H, 0, -H); return m; }
    if (d[2] === 'stretch') { m = stretchMesh(it); m.position.set(it.i - H + it.w / 2, 0, it.j - H + it.d / 2); return m; }
    const [w, dd] = fp(it); m = spotMesh(it.k); m.rotation.y = -(it.turn | 0) * Math.PI / 2; m.position.set(it.i - H + w / 2, 0, it.j - H + dd / 2); return m; }
  function gardenMesh(items, N) { const g = new T.Group(); items.forEach(it => g.add(itemMesh(it, N))); return g; }
  window.VGARDEN = { DEF, LIST, MAX, fp, cellsOf, encode, decode, itemMesh, gardenMesh };
  // a whole home for the map: the house + fence from the game's renderer (no garden), then this garden. Houses are not scaled up any more (the garden is exact).
  window.VHOME = (rec, N) => { if (rec && rec.v === 3 && window.VG3) return window.VG3.home(rec, N || rec.n); const h = window.VDREAM.mesh(Object.assign({}, rec, { g: [] }), 1), g = gardenMesh(decode(rec.g), N || rec.n); g.position.y = 0.02; h.add(g); return h; };
})();
