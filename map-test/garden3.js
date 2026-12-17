/* Vinland · DREAM HOME GARDEN v3 · GRID, Clash of Clans style (17 Dec, Dev) · TEST MAP ONLY (/map-test/).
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
  const KIND = { tree: 1, bush: 2, flowers: 3 };
  const FOOT = { tree: 2, bush: 1, flowers: 1 };
  function look(k, i, j) { const h = hash(KIND[k] || 9, i, j), f = FOOT[k] || 1; return { size: .88 + rnd(h, 1) * .24, rot: (rnd(h, 2) - .5) * .8, dx: (rnd(h, 3) - .5) * .14 * f, dz: (rnd(h, 4) - .5) * .14 * f, h }; }   // a small turn (±23°) and size, a nudge inside its cell

  // ---------- shared shapes ----------
  const geo = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 8), ico: new T.IcosahedronGeometry(1, 0), sph: new T.SphereGeometry(1, 8, 6) };
  // path tile quarters: a tile = 4 quarters; an outside corner is rounded; outside edges get a darker rim (see drawPaths)
  function quarter(ex, ez, r) { const s = new T.Shape(), X = .5 + ex, Z = .5 + ez; s.moveTo(0, 0); s.lineTo(X, 0); if (r) { s.lineTo(X, -(Z - r)); s.quadraticCurveTo(X, -Z, X - r, -Z); } else s.lineTo(X, -Z); s.lineTo(0, -Z); s.lineTo(0, 0);
    const g = new T.ShapeGeometry(s, 4); g.rotateX(-Math.PI / 2); return g; }   // drawn in (x, -z), laid flat facing up: covers x 0..X, z 0..Z
  const RIM = .1;
  Object.assign(geo, { qTop: quarter(0, 0, 0), qTopR: quarter(0, 0, .24), qB: quarter(0, 0, 0), qBx: quarter(RIM, 0, 0), qBz: quarter(0, RIM, 0), qBR: quarter(RIM, RIM, .24 + RIM) });
  Object.values(geo).forEach(g => { g.userData.keep = true; });
  const mats = {}; const mat = (c, ds) => mats[c + (ds ? 'd' : '')] || (mats[c + (ds ? 'd' : '')] = new T.MeshLambertMaterial({ color: c, side: ds ? T.DoubleSide : T.FrontSide }));
  const white = new T.MeshLambertMaterial({ color: 0xffffff });
  // a plant = parts: [geometry, colour (null = per-plant colour), x, y, z, sx, sy, sz] (a tree is sized for its 2×2)
  const PARTS = {
    tree: [['cyl', '#7a5236', 0, .75, 0, .2, 1.5, .2], ['ico', '#3f7a35', 0, 2.1, 0, 1.15, 1.05, 1.15], ['ico', '#5a9442', .12, 2.9, -.08, .8, .78, .8]],
    bush: [['sph', '#9ccb57', -.16, .28, .06, .36, .3, .36], ['sph', '#b4d96a', .2, .26, -.1, .32, .27, .32], ['sph', '#8bbd4a', .02, .42, .02, .3, .28, .3]],   // low, round and light: never mistaken for a tree
    flowers: [['box', '#7a5236', 0, .07, 0, .84, .14, .84], ['sph', null, -.22, .3, -.2, .13, .11, .13], ['sph', null, .2, .32, -.18, .13, .11, .13], ['sph', null, 0, .34, .1, .13, .11, .13],
      ['sph', null, -.2, .29, .22, .12, .1, .12], ['sph', null, .22, .3, .22, .12, .1, .12], ['box', '#4f7d3e', 0, .2, 0, .6, .12, .6]] };
  const BLOOM = ['#e86f8a', '#f6d27a', '#ffffff', '#c46dd6', '#ff8a5c', '#ffb3c7', '#8fb7ff'];
  const FENCE = {   // post: [width, height, colour]; rails: [[y, height, thickness]]; pick: pickets per metre (white)
    white: { post: [.2, 1.08, '#fdfbf4'], rails: [[.36, .12, .1], [.8, .13, .12]], rc: '#fdfbf4', pick: 3, gc: '#e2dccd' },
    wood: { post: [.2, 1.12, '#7a5236'], rails: [[.4, .14, .1], [.86, .14, .1]], rc: '#9a6b43', gc: '#6b4a32' },
    stone: { post: [.55, .95, '#a8a296'], rails: [[.37, .74, .38]], rc: '#c2bcae', gc: '#7a5236' },
    hedge: { post: [.86, 1.16, '#4f7d3e'], rails: [[.56, 1.12, .82]], rc: '#5a8a45', gc: '#7a5236' } };

  // ---------- one garden on one plot ----------
  function Layer(N, farm, opt) {
    opt = opt || {}; const H = N / 2, J0 = farm ? 0 : 2, J1 = farm ? N - 1 : 29, grp = new T.Group();
    const inst = {}, known = new Map(), anim = [], self = { grp, set, update, busy: () => anim.length > 0, puff, dispose, onPiece: null, H, J0, J1, N };
    const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3(), tmpP = new T.Vector3(), Y = new T.Vector3(0, 1, 0), col = new T.Color();
    function im(key, g, color, cap, ds) { let m = inst[key]; if (m && m.instanceMatrix.count >= cap) return m;
      if (m) { grp.remove(m); m.dispose(); } m = new T.InstancedMesh(geo[g], color ? mat(color, ds) : white, Math.max(8, cap)); m.count = 0; m.frustumCulled = false;
      if (!color) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(8, cap) * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.layers.mask = grp.layers.mask; grp.add(m); inst[key] = m; return m; }
    // the house (cells) and the door path (tiles from the door to the front)
    let house = new Set(), doorT = [], doorCol = -1, doorRow = 99;
    const isHouse = (i, j) => house.has(i + ',' + j);
    self.isHouse = isHouse; self.doorTiles = () => doorT; self.doorCol = () => doorCol; self.doorRow = () => doorRow;
    // ---- pop: 0 → tall and thin → squash → settle (~150 ms) ----
    function popS(t) { if (t >= 1) return [1, 1]; if (t < 0) return [0, 0]; if (t < .55) { const u = t / .55; return [.55 + .35 * u, 1.25 * u]; } const u = (t - .55) / .45, sy = 1 + .25 * Math.cos(u * Math.PI) * (1 - u); return [1 - (sy - 1) * .6, sy]; }
    const now = () => performance.now();
    let until = 0;
    function isNew(key, x, z, kind, n) { if (opt.static) return -1e9; if (known.has(key)) return known.get(key); const t0 = self.live ? now() : -1e9; known.set(key, t0); if (t0 > 0) { anim.push(t0); until = Math.max(until, t0 + 260); if (self.onPiece) self.onPiece(kind, n, x, z); } return t0; }
    const cx = i => i + .5 - H, cz = j => j + .5 - H;
    // ---- plants ----
    function drawPlants(s, t) { const by = { tree: [], bush: [], flowers: [] };
      s.forEach(p => { const k = p[0]; if (!by[k]) return; const f = FOOT[k], x = p[1] + f / 2 - H, z = p[2] + f / 2 - H, t0 = isNew(k + ':' + p[1] + ',' + p[2], x, z, k, by[k].length);
        by[k].push({ x, z, t0, L: look(k, p[1], p[2]) }); });
      Object.keys(by).forEach(k => { const list = by[k];
        PARTS[k].forEach((pt, n) => { const m = im(k + n, pt[0], pt[1], list.length + (opt.static ? 0 : 60)); m.count = list.length;
          list.forEach((o, i) => { const L = o.L, [ax, ay] = popS((t - o.t0) / 180), c = Math.cos(L.rot), sn = Math.sin(L.rot), sz = L.size, lx = pt[2] * sz * ax, lz = pt[4] * sz * ax;
            tmpP.set(o.x + L.dx + lx * c + lz * sn, pt[3] * sz * ay + .01, o.z + L.dz - lx * sn + lz * c); tmpQ.setFromAxisAngle(Y, L.rot); tmpS.set(pt[5] * sz * ax + 1e-4, pt[6] * sz * ay + 1e-4, pt[7] * sz * ax + 1e-4);
            m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); if (!pt[1]) m.setColorAt(i, col.set(BLOOM[(L.h >>> (n * 3)) % BLOOM.length])); });
          m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); }); }
    // ---- fences on grid lines ----
    const edgeCells = (x, z, d) => d === 0 ? [[x, z - 1], [x, z]] : [[x - 1, z], [x, z]];
    self.edgeBlocked = (x, z, d) => edgeCells(x, z, d).some(c => isHouse(c[0], c[1]));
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
      { const m = im('pick', 'box', '#fdfbf4', (F.pick ? rails.length * F.pick : 0) + 200); m.count = F.pick ? rails.length * F.pick : 0;
        if (F.pick) rails.forEach((e, i) => { const [ax, ay] = popS((t - tm.get(e) - 60) / 150); for (let q = 0; q < F.pick; q++) { const u = (q + .5) / F.pick; tmpP.set(e.x + (e.d ? 0 : u) - H, .48 * ay + .01, e.z + (e.d ? u : 0) - H); tmpQ.setFromAxisAngle(Y, e.d ? Math.PI / 2 : 0); tmpS.set(.1 * ax + 1e-4, .96 * ay + 1e-4, .06); m.setMatrixAt(i * F.pick + q, tmpM.compose(tmpP, tmpQ, tmpS)); } });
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
      put('pTop', 'qTop', '#ecd3a3', top[0], .075); put('pTopR', 'qTopR', '#ecd3a3', top[1], .075);
      put('pB', 'qB', '#c9a671', base[0], .05); put('pBx', 'qBx', '#c9a671', base[1], .05); put('pBz', 'qBz', '#c9a671', base[2], .05); put('pBR', 'qBR', '#c9a671', base[3], .05); }
    // ---- puffs: a few leaves / dust specks where a piece lands ----
    let pUsed = 0; const puffs = []; function puff(x, z, c, n) { if (opt.static) return; for (let k = 0; k < (n || 5); k++) { const a = Math.random() * Math.PI * 2, s = .6 + Math.random() * .9; puffs.push({ x, z, y: .3, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.2 + Math.random() * 1.2, t0: now(), c }); } anim.push(now()); }
    function drawPuffs(t) { for (let k = puffs.length - 1; k >= 0; k--) if (t - puffs[k].t0 > 380) puffs.splice(k, 1);
      const m = im('puff', 'ico', null, 120); m.count = Math.min(120, puffs.length); pUsed = puffs.length;
      puffs.slice(0, 120).forEach((p, i) => { const u = (t - p.t0) / 1000, s = .13 * (1 - (t - p.t0) / 380); tmpP.set(p.x + p.vx * u, p.y + p.vy * u - 4 * u * u, p.z + p.vz * u); tmpQ.identity(); tmpS.set(s, s, s); m.setMatrixAt(i, tmpM.compose(tmpP, tmpQ, tmpS)); m.setColorAt(i, col.set(p.c)); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // ---- all of it (only redraws what changed, or what is still popping) ----
    let last = null, key0 = '';
    function set(rec, b, dr) { last = [rec, b, dr]; house = new Set(); b.forEach(x => { for (let i = x[0]; i <= x[2]; i++) for (let j = x[1]; j <= x[3]; j++) house.add(i + ',' + j); });
      doorCol = dr ? Math.floor(dr.x + H) : Math.floor((b[0][0] + b[0][2] + 1) / 2); doorRow = dr ? Math.round(dr.z + H) - 1 : b[0][3]; doorT = []; for (let j = doorRow + 1; j <= J1; j++) if (!isHouse(doorCol, j)) doorT.push([doorCol, j]);
      const k = JSON.stringify([rec.fe, rec.fs, rec.pt, rec.s, b, doorCol, doorRow]); if (k === key0 && now() > until) return; key0 = k; draw(now()); }
    function draw(t) { const rec = last[0]; drawPlants(rec.s || [], t); drawFence(rec.fe || [], rec.fs, t); drawPaths(rec.pt || [], t); }
    function update() { const t = now(); while (anim.length && t - anim[0] > 420) anim.shift(); if (last && t <= until + 30) draw(t); if (puffs.length || pUsed) drawPuffs(t); return anim.length > 0; }
    self.forgetGone = rec => { const keep = new Set(); (rec.s || []).forEach(p => keep.add(p[0] + ':' + p[1] + ',' + p[2])); (rec.fe || []).forEach(e => keep.add('e:' + e[0] + ',' + e[1] + ',' + e[2])); (rec.pt || []).forEach(c => keep.add('t:' + c[0] + ',' + c[1])); doorT.forEach(c => keep.add('t:' + c[0] + ',' + c[1]));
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
    return { tok, rustle, pat, wake: ctx, get muted() { return muted; }, set muted(v) { muted = !!v; try { localStorage.setItem('vin_dh_mute', v ? '1' : '0'); } catch (e) {} if (v && ac) { ac.close(); ac = null; } } }; })();

  // a whole v3 home for the map (everyone's homes): the house from the game's renderer + this garden, no animation
  function home(rec, N) { const h = window.VDREAM.mesh(Object.assign({}, rec, { g: [], f: [], nodp: 1 }), 1), L = Layer(N || rec.n, rec.st === 'farm', { static: true }); L.set(rec, rec.b, h.userData.door); L.grp.position.y = .2; h.add(L.grp); return h; }   // .2 = the top of the house renderer's lawn
  window.VG3 = { Layer, look, FOOT, SFX, home, hash };
})();
