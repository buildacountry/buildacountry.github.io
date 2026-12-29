/* Vinland · DREAM HOME GARDEN v3 · GRID, Clash of Clans style (17 Dec, Dev) · PUBLIC MAP (/map/), tested first on /map-test/.
   A 1 m grid. Fences run along grid lines (straight, 90° turns), posts on grid corners; paths are 1 m tiles; plants sit one per cell
   (a tree takes 2×2), with a small turn and size from their cell (a hash), so nothing extra is stored and it never looks robotic.
   Instanced meshes everywhere (one draw per part), so a full garden stays light on budget phones.
   rec (v3), all whole numbers in plot cells (i across, j toward the front gate; corners 0..N):
     fs: 'white' | 'wood' | 'stone' | 'hedge'
     fe: [[x, z, d], ...]    fence pieces: one 1 m edge from corner (x, z), d 0 = along x, d 1 = along z
     pt: [[i, j], ...]       path tiles
     s:  [[kind, i, j], ...] tree (2×2, i j = its corner cell), bush, flowers (1×1)
   Rules the renderer applies itself, so they follow the house when it moves: nothing on the house; the door path (door → front) is tiles;
   a fence piece that crosses the door path becomes a gate. */
(function () {
  'use strict';
  const T = window.THREE; if (!T) return;
  // ---------- a stable random from a cell ----------
  function hash(a, b, c) { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h = Math.imul(h ^ c, 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return h >>> 0; }
  const rnd = (h, n) => ((hash(h, n, 7) & 0xffff) / 65535);
  const KIND = { tree: 1, bush: 2, flowers: 3, lamp: 4, cow: 5, sheep: 6, horse: 7, pig: 8, chicken: 9, barn: 10, silo: 11 };
  const FOOT = { tree: 2, bush: 1, flowers: 1, lamp: 1, cow: 1, sheep: 1, horse: 1, pig: 1, chicken: 1, barn: 4, silo: 2 };
  const ANIMAL = { cow: 1, sheep: 1, horse: 1, pig: 1, chicken: 1 }, BIG = { barn: 1, silo: 1 };
  const AREA = { pool: { min: 2, max: [8, 6] }, pond: { min: 2, max: [8, 6] }, wheat: { min: 2, max: [10, 8] }, corn: { min: 2, max: [10, 8] }, veg: { min: 2, max: [10, 8] } };
  function look(k, i, j) { const h = hash(KIND[k] || 9, i, j), f = FOOT[k] || 1; return { size: k === 'lamp' || BIG[k] ? 1 : .88 + rnd(h, 1) * .24, rot: ANIMAL[k] ? rnd(h, 2) * Math.PI * 2 : k === 'lamp' || BIG[k] ? 0 : (rnd(h, 2) - .5) * .8, dx: (rnd(h, 3) - .5) * .14 * f, dz: (rnd(h, 4) - .5) * .14 * f, h }; }   // a small turn (±23°) and size, a nudge inside its cell

  // ---------- shared shapes ----------
  const geo = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 8), cone: new T.ConeGeometry(1, 1, 6), ico: new T.IcosahedronGeometry(1, 0), sph: new T.SphereGeometry(1, 8, 6), plane: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cup: new T.CylinderGeometry(1, .5, 1, 6, 1, true), mound: new T.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), circ: new T.CircleGeometry(.5, 20).rotateX(-Math.PI / 2) };
  // path tile quarters: a tile = 4 quarters; an outside corner is rounded; outside edges get a darker rim (see drawPaths)
  function quarter(ex, ez, r) { const s = new T.Shape(), X = .5 + ex, Z = .5 + ez; s.moveTo(0, 0); s.lineTo(X, 0); if (r) { s.lineTo(X, -(Z - r)); s.quadraticCurveTo(X, -Z, X - r, -Z); } else s.lineTo(X, -Z); s.lineTo(0, -Z); s.lineTo(0, 0);
    const g = new T.ShapeGeometry(s, 4); g.rotateX(-Math.PI / 2); return g; }   // drawn in (x, -z), laid flat facing up: covers x 0..X, z 0..Z
  const RIM = .1;
  Object.assign(geo, { qTop: quarter(0, 0, 0), qTopR: quarter(0, 0, .24), qB: quarter(0, 0, 0), qBx: quarter(RIM, 0, 0), qBz: quarter(0, RIM, 0), qBR: quarter(RIM, RIM, .24 + RIM) });
  Object.values(geo).forEach(g => { g.userData.keep = true; });
  const mats = {}; const mat = (c, ds) => mats[c + (ds ? 'd' : '')] || (mats[c + (ds ? 'd' : '')] = new T.MeshLambertMaterial({ color: c, side: ds ? T.DoubleSide : T.FrontSide }));
  const white = new T.MeshLambertMaterial({ color: 0xffffff });
  const shadowM = new T.MeshBasicMaterial({ color: 0x3a2a12, transparent: true, opacity: .22, depthWrite: false });
  // stone paving for path tiles: each quarter of a tile is one paver with a seam round it (the texture repeats every metre)
  const paveM = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#a99a80'; g.fillRect(0, 0, 64, 64);
    const tones = ['#dccfb6', '#d3c5aa', '#e2d6bf', '#cfc0a4']; [[0, 0], [32, 0], [0, 32], [32, 32]].forEach(([x, y], n) => { g.fillStyle = tones[n]; g.fillRect(x + 2, y + 2, 28, 28); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 2, y + 2, 28, 4); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x + 2, y + 26, 28, 4); });
    const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 4; return new T.MeshLambertMaterial({ map: tx }); })();
  // a plant = parts: [geometry, colour (null = per-plant colour), x, y, z, sx, sy, sz] (a tree is sized for its 2×2)
  const PARTS = {
    tree: [['cyl', '#7a5236', 0, .75, 0, .2, 1.5, .2], ['ico', '#3f7a35', 0, 2.1, 0, 1.15, 1.05, 1.15], ['ico', '#5a9442', .12, 2.9, -.08, .8, .78, .8]],
    bush: [['sph', '#9ccb57', -.16, .28, .06, .36, .3, .36], ['sph', '#b4d96a', .2, .26, -.1, .32, .27, .32], ['sph', '#8bbd4a', .02, .42, .02, .3, .28, .3]],   // low, round and light: never mistaken for a tree
    flowers: [['box', '#7a5236', 0, .07, 0, .84, .14, .84], ['sph', null, -.22, .3, -.2, .13, .11, .13], ['sph', null, .2, .32, -.18, .13, .11, .13], ['sph', null, 0, .34, .1, .13, .11, .13],
      ['sph', null, -.2, .29, .22, .12, .1, .12], ['sph', null, .22, .3, .22, .12, .1, .12], ['box', '#4f7d3e', 0, .2, 0, .6, .12, .6]] };
  PARTS.lamp = [['cyl', '#3a3a3a', 0, .02, 0, .2, .06, .2], ['cyl', '#3a3a3a', 0, 1.1, 0, .06, 2.2, .06], ['box', '#ffe08a', 0, 2.32, 0, .28, .32, .28], ['cone', '#3a3a3a', 0, 2.56, 0, .26, .18, .26]];
  function beast(k, body, head, legs, s, b2) { const P = [[k === 'sheep' ? 'ico' : 'box', body, 0, .55 * s, 0, .38 * s, .32 * s, .62 * s], ['box', head, 0, .72 * s, .42 * s, .22 * s, .24 * s, .26 * s]];
    [[-.14, -.2], [.14, -.2], [-.14, .2], [.14, .2]].forEach(([x, z]) => P.push(['box', legs, x * s, .2 * s, z * s, .08 * s, .4 * s, .08 * s])); if (b2) P.push(b2); return P; }
  Object.assign(PARTS, { cow: beast('cow', '#f7f5ef', '#2b2b2b', '#2b2b2b', 1, ['box', '#2b2b2b', .1, .64, -.08, .2, .06, .26]), sheep: beast('sheep', '#f4f1ea', '#3a3a3a', '#3a3a3a', .85),
    horse: beast('horse', '#8a5a3a', '#6b4329', '#5a3a22', 1.15, ['box', '#3a2414', 0, .92, .32, .06, .26, .2]), pig: beast('pig', '#f2b3b8', '#e89aa2', '#e89aa2', .75), chicken: beast('chicken', '#ffffff', '#d9473a', '#e0a33a', .45) });
  const BLOOM = ['#e86f8a', '#f6d27a', '#ffffff', '#c46dd6', '#ff8a5c', '#ffb3c7', '#8fb7ff'];
  const FENCE = {   // post: [width, height, colour]; rails: [[y, height, thickness]]; pick: pickets per metre (white)
    white: { post: [.22, 1.32, '#fdfbf4'], rails: [[.45, .14, .11], [1.0, .15, .13]], rc: '#fdfbf4', pick: 3, ph: 1.16, gc: '#e2dccd' },
    wood: { post: [.2, 1.12, '#7a5236'], rails: [[.4, .14, .1], [.86, .14, .1]], rc: '#9a6b43', gc: '#6b4a32' },
    stone: { post: [.55, .95, '#a8a296'], rails: [[.37, .74, .38]], rc: '#c2bcae', gc: '#7a5236' },
    hedge: { post: [.86, 1.16, '#4f7d3e'], rails: [[.56, 1.12, .82]], rc: '#5a8a45', gc: '#7a5236' } };

  // ---------- one garden on one plot ----------
  function Layer(N, farm, opt) {
    opt = opt || {}; const H = N / 2, J0 = farm ? 0 : 2, J1 = farm ? N - 1 : 29, grp = new T.Group();
    const inst = {}, known = new Map(), anim = [], self = { grp, set, update, busy: () => anim.length > 0, puff, dispose, onPiece: null, H, J0, J1, N };
    const big = new Map(), areas = new Map();   // barns/silos and pools/ponds/fields: a few meshes each
    const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3(), tmpP = new T.Vector3(), Y = new T.Vector3(0, 1, 0), col = new T.Color();
    function im(key, g, color, cap, ds) { let m = inst[key]; if (m && m.instanceMatrix.count >= cap) return m;
      if (m) { grp.remove(m); m.dispose(); } m = new T.InstancedMesh(geo[g], color ? mat(color, ds) : white, Math.max(8, cap)); m.count = 0; m.frustumCulled = false; if (!opt.static) m.userData.cullNo = true;   // while you build: never taken over by the map's own culling (its copies are not on the builder's layer, so the piece vanished)
     
      if (!color) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(8, cap) * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.layers.mask = grp.layers.mask; grp.add(m); inst[key] = m; return m; }
    // the house (cells) and the door path (tiles from the door to the front)
    let house = new Set(), doorT = [], doorCol = -1, doorRow = 99, garB = null;
    const isHouse = (i, j) => house.has(i + ',' + j);
    self.isHouse = isHouse; self.doorTiles = () => doorT; self.doorCol = () => doorCol; self.doorRow = () => doorRow;
    // ---- pop: 0 → tall and thin → squash → settle (~150 ms) ----
    function popS(t) { if (t >= 1) return [1, 1]; if (t < 0) return [0, 0]; if (t < .55) { const u = t / .55; return [.55 + .35 * u, 1.25 * u]; } const u = (t - .55) / .45, sy = 1 + .25 * Math.cos(u * Math.PI) * (1 - u); return [1 - (sy - 1) * .6, sy]; }
    const now = () => performance.now();
    let until = 0;
    function isNew(key, x, z, kind, n) { if (opt.static) return -1e9; if (known.has(key)) return known.get(key); const t0 = self.live ? now() : -1e9; known.set(key, t0); if (t0 > 0) { anim.push(t0); until = Math.max(until, t0 + 260); if (self.onPiece) self.onPiece(kind, n, x, z); } return t0; }
    const cx = i => i + .5 - H, cz = j => j + .5 - H;
    // ---- plants ----
    function drawPlants(s, t) { const by = {}; Object.keys(PARTS).forEach(k => { by[k] = []; });
      s.forEach(p => { const k = p[0]; if (!by[k]) return; const f = FOOT[k], x = p[1] + f / 2 - H, z = p[2] + f / 2 - H, t0 = isNew(k + ':' + p[1] + ',' + p[2], x, z, k, by[k].length);
        by[k].push({ x, z, t0, L: look(k, p[1], p[2]) }); });
      drawBeds(by.flowers || [], t); delete by.flowers;
      Object.keys(by).forEach(k => { const list = by[k];
        PARTS[k].forEach((pt, n) => { const m = im(k + n, pt[0], pt[1], list.length + (opt.static ? 0 : 60)); m.count = list.length;
          list.forEach((o, i) => { const L = o.L, [ax, ay] = popS((t - o.t0) / 180), c = Math.cos(L.rot), sn = Math.sin(L.rot), sz = L.size, lx = pt[2] * sz * ax, lz = pt[4] * sz * ax;
            tmpP.set(o.x + L.dx + lx * c + lz * sn, pt[3] * sz * ay + .01, o.z + L.dz - lx * sn + lz * c); tmpQ.setFromAxisAngle(Y, L.rot); tmpS.set(pt[5] * sz * ax + 1e-4, pt[6] * sz * ay + 1e-4, pt[7] * sz * ax + 1e-4);
            m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); if (!pt[1]) m.setColorAt(i, col.set(BLOOM[(L.h >>> (n * 3)) % BLOOM.length])); });
          m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); });
      // barns and silos: the old garden's meshes (only a few on a farm)
      const seenB = new Set(); s.forEach(p => { if (!BIG[p[0]] || !window.VGARDEN) return; const key = p.join(','); seenB.add(key); let g = big.get(key);
        if (!g) { g = window.VGARDEN.itemMesh({ k: p[0], i: p[1], j: p[2], turn: 0 }, N); g.traverse(o => { o.layers.mask = grp.layers.mask; }); g.userData.t0 = isNew('b:' + key, p[1] + FOOT[p[0]] / 2 - H, p[2] + FOOT[p[0]] / 2 - H, p[0], 0); grp.add(g); big.set(key, g); }
        const [ax, ay] = popS((t - g.userData.t0) / 220); g.scale.set(ax + 1e-4, ay + 1e-4, ax + 1e-4); });
      big.forEach((g, k) => { if (!seenB.has(k)) { grp.remove(g); big.delete(k); } }); }
    // ---- FLOWER BEDS (17 Dec, Dev): no random turn, size or nudge. Each cell = a tidy bed: soil, 3 x 3 flowers in neat rows, all the same height.
    // Beds next to each other join into one long bed (one shared stone edge round the outside). Colours repeat in a fixed order along a row.
    const BED = ['#e86f8a', '#f6d27a', '#ffffff', '#c46dd6', '#ff8a5c'];
    // a bed square: a leafy mound (little soil shows), 5 tulips in 2 staggered rows (zig-zag) on short stems; edge only where the bed ends
    const cupM = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });   // open tulip cups: both sides show
    const ZIG = [[-.3, -.2], [0, -.2], [.3, -.2], [-.15, .18], [.15, .18]];
    function drawBeds(list, t) { const has = new Set(list.map(o => Math.round(o.x - .5 + H) + ',' + Math.round(o.z - .5 + H))), edges = [], fl = [];
      const soil = im('bedSoil', 'box', '#3a7031', list.length + 60), mo = im('bedMound', 'mound', '#3f7d34', list.length + 60), mo2 = im('bedMound2', 'mound', '#4f9a3e', list.length + 60); soil.count = mo.count = mo2.count = list.length;
      list.forEach((o, n) => { const i = Math.round(o.x - .5 + H), j = Math.round(o.z - .5 + H), [, ay] = popS((t - o.t0) / 180), sy = Math.max(1e-4, ay); tmpQ.identity();
        tmpP.set(o.x, .09 * sy, o.z); tmpS.set(1.001, .18 * sy, 1.001); soil.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS));
        tmpP.set(o.x, .14, o.z); tmpS.set(.5, .18 * sy + 1e-4, .5); mo.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS));   // the leafy mound (overlaps its neighbours, so a row is one green bed)
        tmpP.set(o.x + .08, .16, o.z - .06); tmpS.set(.36, .2 * sy + 1e-4, .36); mo2.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS));
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => { if (!has.has((i + dx) + ',' + (j + dz))) edges.push([o.x + dx * .45, o.z + dz * .45, dx ? 0 : 1, sy]); });
        const c = BED[((i + j) % BED.length + BED.length) % BED.length];   // fixed order along a row
        ZIG.forEach(([a2, b2]) => fl.push([o.x + a2, o.z + b2, c, sy])); });
      soil.instanceMatrix.needsUpdate = mo.instanceMatrix.needsUpdate = mo2.instanceMatrix.needsUpdate = true;
      const ed = im('bedEdge', 'box', '#cfc6b4', edges.length + 120); ed.count = edges.length;
      edges.forEach((e, n) => { tmpP.set(e[0], .13 * e[3], e[1]); tmpQ.identity(); tmpS.set(e[2] ? 1.12 : .13, .26 * e[3] + 1e-4, e[2] ? .13 : 1.12); ed.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS)); }); ed.instanceMatrix.needsUpdate = true;
      const st = im('bedStem', 'box', '#3f7d34', fl.length + 300), cp = im('bedCup', 'cup', null, fl.length + 300); st.count = cp.count = fl.length; cp.material = cupM;
      fl.forEach((f, n) => { tmpQ.identity(); tmpP.set(f[0], .34 * f[3], f[1]); tmpS.set(.035, .24 * f[3] + 1e-4, .035); st.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS));
        tmpP.set(f[0], .51 * f[3], f[1]); tmpS.set(.085 * f[3] + 1e-4, .14 * f[3] + 1e-4, .085 * f[3] + 1e-4); cp.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS)); cp.setColorAt(n, col.set(f[2])); });   // a tulip cup on a short stem
      st.instanceMatrix.needsUpdate = true; cp.instanceMatrix.needsUpdate = true; cp.instanceColor.needsUpdate = true;
      ['bedStem0', 'bedBloom'].forEach(k => { if (inst[k]) inst[k].count = 0; }); }
    // ---- pools, ponds, fields: drag a rectangle; water fills up, crops grow row by row ----
    const waterM = new T.MeshLambertMaterial({ color: '#2f9fd6', transparent: true, opacity: .82 }), pondM = new T.MeshLambertMaterial({ color: '#3d8fc0', transparent: true, opacity: .88 });
    function areaMesh(a) { const [k, i0, j0, i1, j1] = a, w = i1 - i0 + 1, d = j1 - j0 + 1, g = new T.Group(), add = (gm, c, x, y, z, sx, sy, sz, m) => { const o = new T.Mesh(geo[gm], m || mat(c)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
      g.position.set(i0 - H + w / 2, 0, j0 - H + d / 2); g.userData.parts = [];
      if (k === 'pool') { add('plane', '#8fd8f2', 0, .02, 0, w - .5, 1, d - .5); const wt = add('plane', null, 0, .14, 0, w - .5, 1, d - .5, waterM); g.userData.water = wt;
        [[0, -d / 2 + .16, w, .32], [0, d / 2 - .16, w, .32]].forEach(([x, z, sx, sz]) => add('box', '#eee8dc', x, .11, z, sx, .22, sz)); [[-w / 2 + .16, 0], [w / 2 - .16, 0]].forEach(([x, z]) => add('box', '#eee8dc', x, .11, z, .32, .22, d - .64));
        add('box', '#d9d3c7', w / 2 - .6, .3, -d / 2 + .16, .06, .5, .06); add('box', '#d9d3c7', w / 2 - .3, .3, -d / 2 + .16, .06, .5, .06); }   // a little ladder
      else if (k === 'pond') { add('circ', '#d8c79a', 0, .03, 0, w, 1, d); const wt = add('circ', null, 0, .1, 0, w - .6, 1, d - .6, pondM); g.userData.water = wt;
        add('circ', '#5a9442', -w * .18, .12, d * .1, .7, 1, .7); add('circ', '#6aa84f', w * .15, .12, -d * .12, .55, 1, .55); [[w * .36, d * .3], [w * .4, d * .22], [w * .32, d * .36]].forEach(([x, z]) => add('cyl', '#4f7d3e', x, .5, z, .05, 1, .05)); }
      else { add('box', '#7a5236', 0, .06, 0, w - .1, .12, d - .1);   // a field: soil, then rows of crops (one instanced mesh per part)
        const P = { wheat: [['box', '#e0b84a', 0, .42, 0, .5, .7, .16], ['box', '#c99a2e', 0, .8, 0, .5, .12, .18]], corn: [['cyl', '#5f9443', 0, .8, 0, .07, 1.6, .07], ['box', '#4f8a3c', 0, 1.0, 0, .5, .08, .14], ['box', '#f2c94c', .1, 1.2, 0, .1, .3, .1]], veg: [['sph', '#4f9a3c', 0, .22, 0, .26, .2, .26], ['sph', '#6fbf4a', .05, .3, .05, .16, .14, .16]] }[k];
        const cells = []; for (let a2 = 0; a2 < w; a2++) for (let b2 = 0; b2 < d; b2++) cells.push([a2 - w / 2 + .5, b2 - d / 2 + .5, b2]);
        P.forEach(pt => { const m = new T.InstancedMesh(geo[pt[0]], mat(pt[1]), cells.length); m.frustumCulled = false; if (!opt.static) m.userData.cullNo = true; g.add(m); g.userData.parts.push([m, pt, cells]); }); }
      g.traverse(o => { o.layers.mask = grp.layers.mask; }); return g; }
    function drawAreas(list, t) { const seen = new Set();
      (list || []).forEach(a => { const key = a.join(','); seen.add(key); let g = areas.get(key);
        if (!g) { g = areaMesh(a); g.userData.t0 = isNew('a:' + key, a[1] + (a[3] - a[1] + 1) / 2 - H, a[2] + (a[4] - a[2] + 1) / 2 - H, a[0], 0); grp.add(g); areas.set(key, g); }
        const u = Math.min(1, Math.max(0, (t - g.userData.t0) / 700));   // 0.7 s: water fills / crops grow
        if (g.userData.water) { g.userData.water.position.y = .03 + (a[0] === 'pool' ? .11 : .07) * u; g.userData.water.material.opacity = (a[0] === 'pool' ? .82 : .88) * Math.min(1, u * 1.5 + .05); }
        g.userData.parts.forEach(([m, pt, cells]) => { const rows = Math.max(1, a[4] - a[2] + 1); cells.forEach(([x, z, row], n) => { const v = Math.min(1, Math.max(0, (u * 1.6 - row / rows * .6))), sy = v < 1 ? v * (1 + .2 * Math.sin(v * Math.PI)) : 1;
            tmpP.set(x + pt[2], pt[3] * sy, z + pt[4]); tmpQ.identity(); tmpS.set(pt[5], pt[6] * sy + 1e-4, pt[7]); m.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS)); }); m.instanceMatrix.needsUpdate = true; });
        if (u < 1) until = Math.max(until, t + 400); });   // 24 Dec: 400, not 40: on a slow phone the crops stopped growing half way
      areas.forEach((g, k) => { if (!seen.has(k)) { grp.remove(g); areas.delete(k); } }); }
    // ---- fences on grid lines ----
    const edgeCells = (x, z, d) => d === 0 ? [[x, z - 1], [x, z]] : [[x - 1, z], [x, z]];
    // 29 Dec (Dev: "remove the fence from the garage side"): nothing stands across the garage's driveway, so cars can drive in
    const onDrive = (x, z, d) => garB && z > garB[3] && (d === 0 ? x >= garB[0] && x <= garB[2] : x > garB[0] && x <= garB[2]);
    self.edgeBlocked = (x, z, d) => onDrive(x, z, d) || edgeCells(x, z, d).some(c => isHouse(c[0], c[1]));
    function fenceParts(fe) { const E = new Map();
      fe.forEach(e => { const [x, z, d] = e, k = x + ',' + z + ',' + d; if (E.has(k) || self.edgeBlocked(x, z, d)) return; E.set(k, { x, z, d, gate: d === 0 && x === doorCol && z > doorRow && z <= J1 + 1 }); });   // across the door path: a gate
      const deg = new Map(), addC = (x, z, d, g) => { const k = x + ',' + z, o = deg.get(k) || { n: 0, d: [], g: 0, x, z }; o.n++; o.d.push(d); if (g) o.g = 1; deg.set(k, o); };
      E.forEach(e => { addC(e.x, e.z, e.d, e.gate); addC(e.x + (e.d ? 0 : 1), e.z + (e.d ? 1 : 0), e.d, e.gate); });
      const posts = []; deg.forEach(o => { if (o.n !== 2 || o.d[0] !== o.d[1] || o.g || (o.x + o.z) % 2 === 0) posts.push(o); });   // ends, corners, gates, and every 2 m
      return { E: [...E.values()], posts }; }
    let gateG = null, gateKey = '';
    function postT(o) { const k = 'p:' + o.x + ',' + o.z; if (!known.has(k)) known.set(k, self.live && !opt.static ? now() : -1e9); return known.get(k); }
    function drawFence(fe, fs, t) { const F = FENCE[fs] || FENCE.white, { E, posts } = fenceParts(fe), rails = E.filter(e => !e.gate), gates = E.filter(e => e.gate), tm = new Map();
      E.forEach(e => tm.set(e, isNew('e:' + e.x + ',' + e.z + ',' + e.d, e.x + (e.d ? 0 : .5) - H, e.z + (e.d ? .5 : 0) - H, 'post', 0)));
      const pm = im('post', 'box', F.post[2], posts.length + 80); pm.material = mat(F.post[2]); pm.count = posts.length;
      posts.forEach((o, i) => { const [ax, ay] = popS((t - postT(o)) / 150); tmpP.set(o.x - H, F.post[1] * ay / 2 + .01, o.z - H); tmpQ.identity(); tmpS.set(F.post[0] * ax + 1e-4, F.post[1] * ay + 1e-4, F.post[0] * ax + 1e-4); pm.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); });
      pm.instanceMatrix.needsUpdate = true;
      F.rails.forEach((r, n) => { const m = im('rail' + n, 'box', F.rc, rails.length + 120); m.material = mat(F.rc); m.count = rails.length;
        rails.forEach((e, i) => { const [ax, ay] = popS((t - tm.get(e) - 40) / 150); tmpP.set(e.x + (e.d ? 0 : .5) - H, r[0] * ay + .01, e.z + (e.d ? .5 : 0) - H); tmpQ.setFromAxisAngle(Y, e.d ? Math.PI / 2 : 0); tmpS.set(1.02, r[1] * ay + 1e-4, r[2] * ax + 1e-4); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); });
        m.instanceMatrix.needsUpdate = true; });
      for (let n = F.rails.length; inst['rail' + n]; n++) inst['rail' + n].count = 0;
      { const m = im('fsh', 'plane', null, E.length + 120); m.material = shadowM; m.count = E.length;   // a soft shadow along the fence, so even the white one reads from above
        E.forEach((e, i) => { tmpP.set(e.x + (e.d ? .22 : .5) - H, .012, e.z + (e.d ? .5 : .3) - H); tmpQ.identity(); tmpS.set(e.d ? .55 : 1.05, 1, e.d ? 1.05 : .55); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); }); m.instanceMatrix.needsUpdate = true; }
      { const m = im('pick', 'box', '#fdfbf4', (F.pick ? rails.length * F.pick : 0) + 200); m.count = F.pick ? rails.length * F.pick : 0;
        if (F.pick) rails.forEach((e, i) => { const [ax, ay] = popS((t - tm.get(e) - 60) / 150); for (let q = 0; q < F.pick; q++) { const u = (q + .5) / F.pick; tmpP.set(e.x + (e.d ? 0 : u) - H, (F.ph || .96) / 2 * ay + .01, e.z + (e.d ? u : 0) - H); tmpQ.setFromAxisAngle(Y, e.d ? Math.PI / 2 : 0); tmpS.set(.11 * ax + 1e-4, (F.ph || .96) * ay + 1e-4, .07); m.setMatrixAt(i * F.pick + q, tmpM.compose(tmpP, tmpQ, tmpS)); } });
        m.instanceMatrix.needsUpdate = true; }
      const gk = JSON.stringify(gates.map(e => [e.x, e.z])) + fs; if (gk !== gateKey) { gateKey = gk; if (gateG) grp.remove(gateG); gateG = null;
        if (gates.length) { gateG = new T.Group(); gates.forEach(e => { const leaf = new T.Mesh(geo.box, mat(F.gc)); leaf.position.set(e.x + .5 - H, .5, e.z - H); leaf.scale.set(.86, .72, .07); gateG.add(leaf);
            const bar = new T.Mesh(geo.box, mat(fs === 'hedge' || fs === 'stone' ? '#7a5236' : F.post[2])); bar.position.set(e.x + .5 - H, .5, e.z - H + .02); bar.scale.set(.95, .09, .09); bar.rotation.z = .62; gateG.add(bar); });
          gateG.traverse(o => { o.layers.mask = grp.layers.mask; }); grp.add(gateG); } } }
    // ---- path tiles (the door path is tiles too); neighbours join, outer corners are rounded, outer edges get a darker rim ----
    function drawPaths(pt, t) { const T2 = new Map(); doorT.forEach(c => T2.set(c[0] + ',' + c[1], c)); pt.forEach(c => { if (!isHouse(c[0], c[1])) T2.set(c[0] + ',' + c[1], c); });
      const has = (i, j) => T2.has(i + ',' + j), top = [[], []], base = [[], [], [], []];   // top: square, rounded; base: square, +x rim, +z rim, rounded rim
      T2.forEach(c => { const [i, j] = c, t0 = isNew('t:' + i + ',' + j, cx(i), cz(j), 'tile', 0), s = Math.max(1e-4, popS((t - t0) / 150)[1]);
        [[1, 1, 0], [1, -1, 1], [-1, -1, 2], [-1, 1, 3]].forEach(([qx, qz, r]) => { const nx = has(i + qx, j), nz = has(i, j + qz), o = { i, j, r, s };   // each quarter = the +x+z quarter turned r × 90° (no mirroring)
          const ax = r % 2 ? nz : nx, az = r % 2 ? nx : nz;   // turned 90°: the piece's own x side faces the world's z side
          top[!nx && !nz ? 1 : 0].push(o); base[!nx && !nz ? 3 : !ax ? 1 : !az ? 2 : 0].push(o); }); });
      const put = (key, g, c, list, y) => { const m = im(key, g, c, list.length + 200); m.count = list.length;
        list.forEach((o, n) => { tmpP.set(cx(o.i), y, cz(o.j)); tmpQ.setFromAxisAngle(Y, o.r * Math.PI / 2); tmpS.set(o.s, 1, o.s); m.setMatrixAt(n, tmpM.compose(tmpP, tmpQ, tmpS)); }); m.instanceMatrix.needsUpdate = true; };
      put('pTop', 'qTop', '#ffffff', top[0], .075); put('pTopR', 'qTopR', '#ffffff', top[1], .075); inst.pTop.material = paveM; inst.pTopR.material = paveM;
      put('pB', 'qB', '#9c8b70', base[0], .05); put('pBx', 'qBx', '#9c8b70', base[1], .05); put('pBz', 'qBz', '#9c8b70', base[2], .05); put('pBR', 'qBR', '#9c8b70', base[3], .05); }
    // ---- puffs: a few leaves / dust specks where a piece lands ----
    let pUsed = 0; const puffs = []; function puff(x, z, c, n) { if (opt.static) return; for (let k = 0; k < (n || 5); k++) { const a = Math.random() * Math.PI * 2, s = .6 + Math.random() * .9; puffs.push({ x, z, y: .3, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.2 + Math.random() * 1.2, t0: now(), c }); } anim.push(now()); }
    function drawPuffs(t) { for (let k = puffs.length - 1; k >= 0; k--) if (t - puffs[k].t0 > 380) puffs.splice(k, 1);
      const m = im('puff', 'ico', null, 120); m.count = Math.min(120, puffs.length); pUsed = puffs.length;
      puffs.slice(0, 120).forEach((p, i) => { const u = (t - p.t0) / 1000, s = .13 * (1 - (t - p.t0) / 380); tmpP.set(p.x + p.vx * u, p.y + p.vy * u - 4 * u * u, p.z + p.vz * u); tmpQ.identity(); tmpS.set(s, s, s); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); m.setColorAt(i, col.set(p.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // ---- all of it (only redraws what changed, or what is still popping) ----
    let last = null, key0 = '';
    function set(rec, b, dr) { last = [rec, b, dr]; house = new Set(); b.forEach(x => { for (let i = x[0]; i <= x[2]; i++) for (let j = x[1]; j <= x[3]; j++) house.add(i + ',' + j); });
      garB = b.find(q => q[5] === 3) || null; doorCol = dr ? Math.floor(dr.x + H) : Math.floor((b[0][0] + b[0][2] + 1) / 2); doorRow = dr ? Math.round(dr.z + H) - 1 : b[0][3]; doorT = []; for (let j = doorRow + 1; j <= J1; j++) if (!isHouse(doorCol, j)) doorT.push([doorCol, j]);
      const k = JSON.stringify([rec.fe, rec.fs, rec.pt, rec.s, rec.a, b, doorCol, doorRow]); if (k === key0 && now() > until) return; key0 = k; draw(now()); }
    function draw(t) { const rec = last[0]; drawPlants(rec.s || [], t); drawFence(rec.fe || [], rec.fs, t); drawPaths(rec.pt || [], t); drawAreas(rec.a || [], t); }
    function update() { const t = now(); while (anim.length && t - anim[0] > 420) anim.shift(); if (last && t <= until + 30) draw(t); if (puffs.length || pUsed) drawPuffs(t); return anim.length > 0 || (!!last && t <= until + 30); }
    self.forgetGone = rec => { const keep = new Set(); (rec.s || []).forEach(p => { keep.add(p[0] + ':' + p[1] + ',' + p[2]); keep.add('b:' + p.join(',')); }); (rec.a || []).forEach(a => keep.add('a:' + a.join(','))); (rec.fe || []).forEach(e => keep.add('e:' + e[0] + ',' + e[1] + ',' + e[2])); (rec.pt || []).forEach(c => keep.add('t:' + c[0] + ',' + c[1])); doorT.forEach(c => keep.add('t:' + c[0] + ',' + c[1]));
      for (const k of known.keys()) if (!k.startsWith('p:') && !keep.has(k)) known.delete(k); };   // removed pieces pop again if they come back
    function dispose() { Object.values(inst).forEach(m => m.dispose && m.dispose()); }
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
    function water() { const c = ctx(); if (!c) return; const t = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();   // a soft rising "shhh" of water filling
      src.buffer = noise; src.loop = true; f.type = 'lowpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1500, t + .65);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .12); g.gain.exponentialRampToValueAtTime(0.0001, t + .8); src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + .85); }
    function thud() { const c = ctx(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + .14); env(g, t, .005, .2, .18); o.connect(g); g.connect(out); o.start(t); o.stop(t + .2); }   // a barn landing
    return { tok, rustle, pat, water, thud, wake: ctx, get muted() { return muted; }, set muted(v) { muted = !!v; try { localStorage.setItem('vin_dh_mute', v ? '1' : '0'); } catch (e) {} if (v && ac) { ac.close(); ac = null; } } }; })();

  // a whole v3 home for the map (everyone's homes): the house from the game's renderer + this garden, no animation
  function home(rec, N) { const h = window.VDREAM.mesh(Object.assign({}, rec, { g: [], f: [], nodp: 1 }), 1), L = Layer(N || rec.n, rec.st === 'farm', { static: true }); L.set(rec, rec.b, h.userData.door); L.grp.position.y = .2; h.add(L.grp); return h; }   // .2 = the top of the house renderer's lawn
  window.VG3 = { Layer, look, FOOT, AREA, ANIMAL, BIG, SFX, home, hash };
})();
