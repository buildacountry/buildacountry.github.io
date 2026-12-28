/* Vinland Cozy Kit (map/vkit/cozykit.js), 29 Nov 2026. Art direction pass 1: premium low poly, built in code.
   three.js r128, nothing else. Load three.min.js first.

   Why this exists: most map pieces are plain boxes with one flat colour each, so they read as "cheap low poly".
   This kit keeps the same cheap ingredients (vertex colours, no textures, one material) but adds the things that
   make low poly look handmade:
     - bevelled (chamfered) edges, so every edge catches a thin line of light
     - chunky proportions: thick roofs, deep overhangs, fat trims
     - baked shading in the vertex colours: darker where things touch the ground, under eaves and porches,
       soft top-to-bottom gradients on walls and leaves, a tiny colour wobble per piece so nothing is perfectly flat
     - small lived-in details: frames, sills, shutters, flower boxes, lamps, chimney smoke, worn paths, fences
   Output buckets match the game's batches: main (lit), glass (can swap to warm light at night), glow (unlit lamps).
   Units are metres. Ground is y = 0. The front faces +z.

   API:  VCK.ranchHome(o), VCK.generalStore(o), VCK.oak(o), VCK.pine(o), VCK.bush(o), VCK.rock(o),
         VCK.ranchFence(o), VCK.picketFence(o)   -> THREE.Group with .userData.tris, .userData.draws, .userData.tick(t)
         VCK.PAL (the palette), VCK.Kit (the builder, for new pieces), VCK.raw(name, o) -> {main, glass, glow} arrays for merging into game tiles. */
(function (root) {
  'use strict';
  const T = root.THREE;
  if (!T) { console.error('VCK: load three.js r128 first'); return; }

  // ---------------- palette (style guide section 2) ----------------
  // Warm, slightly dusty, never pure white or pure black. Every colour has a light + dark partner used by the gradients.
  const PAL = {
    cream: '#f3e7cf', cream2: '#e6d5b4', trim: '#fbf5e8', ink: '#3b2f2f',
    barn: '#b4473a', barn2: '#8e3530', butter: '#e9bd62', butter2: '#d29d45', sage: '#7fa08a', sage2: '#5f8270',
    teal: '#4f8a86', sky: '#8fb5c9', dusk: '#6d7f9c', plum: '#7d5a78', rose: '#e39aa8', peach: '#f1b48a',
    slate: '#5f6b78', slate2: '#4c5662', rust: '#9c4a38', rust2: '#7f3b2e', tin: '#9aa6ad', tin2: '#7f8b93', terra: '#c4693f',
    wood: '#9a6b47', wood2: '#7a5236', woodLight: '#c49a6c', woodGrey: '#a89a88', brick: '#b0573f', brick2: '#8f4533',
    stone: '#b9ae9c', stone2: '#958a7a', glass: '#5d8296', glass2: '#9cc3d4', warm: '#ffd88a', brass: '#c9a24a',
    leaf: '#5f9a48', leafDark: '#3d6b39', leafLight: '#88b452', pine: '#3f7552', pineDark: '#2b5641', pineLight: '#7fae6a',
    bark: '#6e4d36', bark2: '#4f3727', grass: '#86ab5c', lawn: '#8fb55f', dirt: '#c9ad7f', dirt2: '#b39567',
    flowerPink: '#f08fb0', flowerYellow: '#f7d25a', flowerWhite: '#fbf6ec', flowerBlue: '#8fa8f0', apple: '#d8443a'
  };

  // ---------------- small helpers ----------------
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };
  const rgb = c => { const q = new T.Color(c); return [q.r, q.g, q.b]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hash3 = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };

  // A triangle soup with outward winding fixed automatically against a reference point (works for convex pieces).
  function Soup(ref) { this.p = []; this.ref = ref || [0, 0, 0]; }
  Soup.prototype.tri = function (a, b, c, ref) {
    const r = ref || this.ref, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, mx = (a[0] + b[0] + c[0]) / 3 - r[0], my = (a[1] + b[1] + c[1]) / 3 - r[1], mz = (a[2] + b[2] + c[2]) / 3 - r[2];
    if (nx * mx + ny * my + nz * mz < 0) this.p.push(...a, ...c, ...b); else this.p.push(...a, ...b, ...c); };
  Soup.prototype.quad = function (a, b, c, d, ref) { this.tri(a, b, c, ref); this.tri(a, c, d, ref); };

  // ---------------- primitives (local coords, return flat position arrays) ----------------
  let CHAMFER_MIN = 0.11;
  // cbox: a box with chamfered edges (44 triangles). Centred on x and z, standing on y = 0. r = 0 gives a plain 12-triangle box.
  function cbox(w, h, d, r) {
    const H = [w / 2, h / 2, d / 2]; r = Math.min(w, h, d) < CHAMFER_MIN ? 0 : Math.max(0, Math.min(r || 0, H[0] * 0.45, H[1] * 0.45, H[2] * 0.45));   // thin pieces stay plain boxes (12 triangles): you can't see a bevel on them
    const S = new Soup([0, 0, 0]), I = [H[0] - r, H[1] - r, H[2] - r];
    const pt = (ax, full, s) => { const p = [0, 0, 0]; for (let i = 0; i < 3; i++) p[i] = s[i] * (full[i] ? H[i] : I[i]); return p; };
    if (!r) { const v = (sx, sy, sz) => [sx * H[0], sy * H[1], sz * H[2]];
      [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, c]) => [-1, 1].forEach(s => { const q = (u, w2) => { const sv = [0, 0, 0]; sv[a] = s; sv[b] = u; sv[c] = w2; return v(...sv); }; S.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)); })); }
    else {
      [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, c]) => [-1, 1].forEach(s => {   // the 6 flat faces
        const q = (u, w2) => { const sv = [0, 0, 0], f = [0, 0, 0]; sv[a] = s; sv[b] = u; sv[c] = w2; f[a] = 1; return pt(0, f, sv); }; S.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)); }));
      [[0, 1, 2], [1, 2, 0], [0, 2, 1]].forEach(([a, b, c]) => [-1, 1].forEach(sa => [-1, 1].forEach(sb => {   // the 12 bevel strips
        const q = (fa, sc) => { const sv = [0, 0, 0], f = [0, 0, 0]; sv[a] = sa; sv[b] = sb; sv[c] = sc; f[a] = fa; f[b] = 1 - fa; return pt(0, f, sv); };
        S.quad(q(1, -1), q(1, 1), q(0, 1), q(0, -1)); })));
      [-1, 1].forEach(sx => [-1, 1].forEach(sy => [-1, 1].forEach(sz => { const s = [sx, sy, sz]; S.tri(pt(0, [1, 0, 0], s), pt(0, [0, 1, 0], s), pt(0, [0, 0, 1], s)); })));   // 8 corner triangles
    }
    const P = S.p; for (let i = 1; i < P.length; i += 3) P[i] += H[1]; return P;
  }
  // lathe: a turned shape from a profile [[radius, y], ...], n sides. Closes the top if the last radius > 0 (and the bottom if bottom = true).
  function lathe(prof, n, o = {}) {
    const S = new Soup(), ring = (r, y, k) => { const a = (k / n) * Math.PI * 2 + (o.twist || 0); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], ref = [0, (y0 + y1) / 2, 0];
      for (let k = 0; k < n; k++) { const a = ring(r0, y0, k), b = ring(r0, y0, k + 1), c = ring(r1, y1, k + 1), d = ring(r1, y1, k);
        if (r0 > 1e-4 && r1 > 1e-4) S.quad(a, b, c, d, ref); else if (r0 > 1e-4) S.tri(a, b, c, ref); else S.tri(a, c, d, ref); } }
    const top = prof[prof.length - 1]; if (top[0] > 1e-4) for (let k = 0; k < n; k++) S.tri([0, top[1], 0], ring(top[0], top[1], k), ring(top[0], top[1], k + 1), [0, top[1] - 1, 0]);
    const bot = prof[0]; if (o.bottom && bot[0] > 1e-4) for (let k = 0; k < n; k++) S.tri([0, bot[1], 0], ring(bot[0], bot[1], k), ring(bot[0], bot[1], k + 1), [0, bot[1] + 1, 0]);
    return S.p;
  }
  // prism: a convex 2D outline (x, y points, counter-clockwise) pushed out along z by depth (centred on z = 0)
  function prism(pts, depth) {
    const S = new Soup(), h = depth / 2, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, ref = [cx, cy, 0];
    for (let i = 1; i < pts.length - 1; i++) { S.tri([pts[0][0], pts[0][1], h], [pts[i][0], pts[i][1], h], [pts[i + 1][0], pts[i + 1][1], h], ref); S.tri([pts[0][0], pts[0][1], -h], [pts[i][0], pts[i][1], -h], [pts[i + 1][0], pts[i + 1][1], -h], ref); }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; S.quad([a[0], a[1], -h], [b[0], b[1], -h], [b[0], b[1], h], [a[0], a[1], h], ref); }
    return S.p;
  }
  // blob: a lumpy round shape (leaf clumps, rocks, sacks). detail 0 = 20 triangles, 1 = 80.
  const ICO = [0, 1].map(dt => { const g = new T.IcosahedronGeometry(1, dt), a = g.attributes.position.array; return Array.from(a); });
  const OCTA = r => { const S = new Soup(), v = [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]; [[0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2], [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5]].forEach(([a, b, c]) => S.tri(v[a], v[b], v[c])); return S.p; };   // 8-triangle bead: flower heads, berries
  function blob(r, o = {}) {
    const src = ICO[o.detail == null ? 1 : o.detail], P = new Array(src.length), lump = o.lump == null ? 0.16 : o.lump, sy = o.sy || 1, seed = o.seed || 0;
    for (let i = 0; i < src.length; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2], k = 1 + (hash3(Math.round(x * 50) + seed, Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * lump;
      P[i] = x * r * k; P[i + 1] = y * r * k * sy; P[i + 2] = z * r * k; }
    if (o.flatBottom != null) for (let i = 1; i < P.length; i += 3) P[i] = Math.max(P[i], -r * sy * o.flatBottom);
    return P;
  }
  // a flat round patch on the ground (lawns, path ends); centre colour fades to the rim colour so it melts into the grass
  function patch(rx, rz, n, seed) { const P = [], C = [], R = rng(seed || 3);
    const rim = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, w = 0.86 + R() * 0.2; rim.push([Math.cos(a) * rx * w, Math.sin(a) * rz * w]); }
    for (let k = 0; k < n; k++) { const a = rim[k], b = rim[(k + 1) % n]; P.push(0, 0, 0, b[0], 0, b[1], a[0], 0, a[1]); C.push(0, 1, 1); }
    return { P, C }; }

  // ---------------- the builder ----------------
  // Parts go into buckets. Each vertex keeps its colour + a flag for baked shading. finish() bakes the shading and makes one mesh.
  function Kit(seed, lod) { this.lod = lod || 0; this.B = { main: { p: [], c: [], ao: [] }, glass: { p: [], c: [], ao: [] }, glow: { p: [], c: [], ao: [] } }; this.R = rng(seed || 1); this.m = new T.Matrix4(); this.stack = []; this.occ = []; this.extra = []; }
  Kit.prototype.push = function () { this.stack.push(this.m.clone()); return this; };
  Kit.prototype.pop = function () { this.m = this.stack.pop(); return this; };
  Kit.prototype.at = function (x, y, z, ry, rx, rz, s) { const t = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), s && s.isVector3 ? s : new T.Vector3(s || 1, s || 1, s || 1)); this.m.multiply(t); return this; };
  // add(P, colour, o): o.at = [x, y, z, ry, rx, rz, s] placement inside the current frame; o.grad = [bottom, top] brightness;
  // o.to = colour at the top (two-colour gradient); o.jit = colour wobble (default 0.035); o.bucket; o.ao = false to skip baked shading; o.col = per-vertex colour list (0..1 mix to o.to)
  Kit.prototype.add = function (P, col, o = {}) {
    if (this.lod >= 2) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const q = i % 3; if (P[i] < a[q]) a[q] = P[i]; if (P[i] > b[q]) b[q] = P[i]; }
      if (Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < (this.lodMin || 0.9)) return this; }   // 1 Dec: lod 2 (the plain 3D map): same shapes, small bits left out
    const b = this.B[o.bucket || 'main'], base = rgb(col), top = o.to ? rgb(o.to) : null, j = 1 + (this.R() - 0.5) * 2 * (o.jit == null ? 0.035 : o.jit);
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < P.length; i += 3) { if (P[i] < y0) y0 = P[i]; if (P[i] > y1) y1 = P[i]; }
    let M = this.m; if (o.at) { const a = o.at; M = this.m.clone().multiply(new T.Matrix4().compose(new T.Vector3(a[0] || 0, a[1] || 0, a[2] || 0), new T.Quaternion().setFromEuler(new T.Euler(a[4] || 0, a[3] || 0, a[5] || 0, 'YXZ')), a[6] && a[6].isVector3 ? a[6] : new T.Vector3(a[6] || 1, a[6] || 1, a[6] || 1))); }
    const v = new T.Vector3(), g = o.grad, ao = o.ao === false ? 0 : 1, wy = o.worldGrad;
    for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M); b.p.push(v.x, v.y, v.z);
      const t = wy ? Math.min(1, Math.max(0, (v.y - wy[0]) / (wy[1] - wy[0]))) : (y1 > y0 ? (P[i + 1] - y0) / (y1 - y0) : 1);
      let c = top ? mix(base, top, o.col ? o.col[i / 3] : Math.pow(t, o.pow || 1)) : base, k = j * (g ? g[0] + (g[1] - g[0]) * t : 1);
      b.c.push(c[0] * k, c[1] * k, c[2] * k); b.ao.push(ao); }
    return this; };
  // shadow volume for the bake: vertices inside the box get darker (soft edge of 0.4 m)
  Kit.prototype.shade = function (x0, y0, z0, x1, y1, z1, k) { const a = new T.Vector3(x0, y0, z0).applyMatrix4(this.m), b = new T.Vector3(x1, y1, z1).applyMatrix4(this.m);
    this.occ.push([Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z), k]); return this; };
  Kit.prototype.bake = function (o = {}) {
    const gy = o.groundAO == null ? 0.62 : o.groundAO, gh = o.groundH || 0.9;
    ['main', 'glass'].forEach(n => { const b = this.B[n], P = b.p, C = b.c;
      for (let t = 0; t < P.length; t += 9) {   // per triangle: which way it faces
        const ux = P[t + 3] - P[t], uy = P[t + 4] - P[t + 1], uz = P[t + 5] - P[t + 2], vx = P[t + 6] - P[t], vy = P[t + 7] - P[t + 1], vz = P[t + 8] - P[t + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1, upn = ny / nl;
        for (let q = 0; q < 3; q++) { const i = t + q * 3, vi = i / 3; if (!b.ao[vi]) continue; const x = P[i], y = P[i + 1], z = P[i + 2];
          let k = gy + (1 - gy) * sstep(0, gh, y);   // darker where it meets the ground
          if (upn < -0.4) k *= 0.8; else if (upn > 0.6) k *= 1.04;   // undersides darker, tops a touch brighter
          for (const s of this.occ) { const dx = Math.max(s[0] - x, 0, x - s[3]), dy = Math.max(s[1] - y, 0, y - s[4]), dz = Math.max(s[2] - z, 0, z - s[5]), d = Math.hypot(dx, dy, dz); if (d < 0.4) k *= 1 - (1 - s[6]) * (1 - d / 0.4); }
          C[i] *= k; C[i + 1] *= k; C[i + 2] *= k; } } });
    return this; };
  Kit.prototype.tris = function () { return (this.B.main.p.length + this.B.glass.p.length + this.B.glow.p.length) / 9; };
  Kit.prototype.geometry = function () {
    const order = ['main', 'glass', 'glow'], g = new T.BufferGeometry(), n3 = order.reduce((s, n) => s + this.B[n].p.length, 0), pos = new Float32Array(n3), col = new Float32Array(n3); let start = 0;
    order.forEach((n, mi) => { const b = this.B[n]; if (!b.p.length) return; pos.set(b.p, start * 3); for (let i = 0; i < b.c.length; i++) col[start * 3 + i] = Math.min(1, b.c[i]); g.addGroup(start, b.p.length / 3, mi); start += b.p.length / 3; });
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  Kit.prototype.mesh = function () { const m = new T.Mesh(this.geometry(), MATS()); m.castShadow = true; m.receiveShadow = true; return m; };

  // materials: vertex colours are written in sRGB (like the game), turned linear in the shader (same trick as cozy2.js srgbColors)
  const srgb = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = pow(color.rgb, vec3(2.2));\n#endif'); }; return m; };
  let _M = null; const MATS = () => _M || (_M = [srgb(new T.MeshLambertMaterial({ vertexColors: true })), srgb(new T.MeshLambertMaterial({ vertexColors: true })), srgb(new T.MeshBasicMaterial({ vertexColors: true }))]);
  // soft round shadow under things (one shared texture; phones have no real shadows)
  let _SH = null; const shadowTex = () => { if (_SH) return _SH; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); _SH = new T.CanvasTexture(c); return _SH; };
  const softShadow = (w, d, op) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: op || 0.8 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1; return m; };

  // finished asset = group: the mesh + its soft shadow + anything animated
  function wrap(k, o = {}) { k.bake(o); const g = new T.Group(), m = k.mesh(); g.add(m); let draws = 1 + m.geometry.groups.length - 1;
    if (o.shadow) { const s = softShadow(o.shadow[0], o.shadow[1], o.shadow[2]); if (o.shadow[3]) s.position.x = o.shadow[3]; if (o.shadow[4]) s.position.z = o.shadow[4]; g.add(s); draws++; }
    const ticks = []; k.extra.forEach(e => { g.add(e.obj); if (e.tick) ticks.push(e.tick); draws++; });
    g.userData = { tris: k.tris() + k.extra.reduce((s, e) => s + (e.tris || 0), 0), draws, tick: t => ticks.forEach(f => f(t)), kit: k }; return g; }

  // ---------------- shared details ----------------
  // flowers in a clump: a leafy mound with little coloured heads
  function flowers(k, x, y, z, w, n, cols) { k.add(blob(0.5, { detail: 0, lump: 0.25, sy: 0.55, seed: n }), PAL.leafDark, { at: [x, y, z, 0, 0, 0, new T.Vector3(w, 0.5, 0.5)], to: PAL.leaf, grad: [0.85, 1.05] });
    if (!k.lod) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5; k.add(OCTA(0.075), cols[i % cols.length], { at: [x + u * w * 0.85, y + 0.2 + k.R() * 0.08, z + (k.R() - 0.5) * 0.25], ao: false, jit: 0.08 }); } }
  // a window with frame, panes, sill, head trim, optional shutters + flower box. Built facing +z with the wall surface at z = 0.
  function windowAt(k, x, y, z, ry, o = {}) {
    const w = o.w || 0.95, h = o.h || 1.3, fr = o.frame || PAL.trim, fw = 0.1; k.push().at(x, y, z, ry);
    if (k.lod) { k.add(cbox(w + 0.2, h + 0.2, 0.06, 0), fr, { at: [0, -0.1, 0.01] }); k.add(cbox(w, h, 0.04, 0), PAL.glass, { at: [0, 0, 0.04], bucket: 'glass', to: PAL.glass2, ao: false }); if (o.shutter) [-1, 1].forEach(s => k.add(cbox(w * 0.5, h, 0.05, 0), o.shutter, { at: [s * (w / 2 + 0.38), 0, 0.03] })); k.pop(); return; }
    k.add(cbox(w, h, 0.04, 0), PAL.glass, { at: [0, 0, 0.03], bucket: 'glass', to: PAL.glass2, pow: 1.6, ao: false });   // glass: lighter at the top like a sky reflection
    k.add(cbox(w + fw * 2, fw, 0.14, 0.025), fr, { at: [0, h, 0.05] }); k.add(cbox(w + fw * 2, fw, 0.14, 0.025), fr, { at: [0, -fw, 0.05] });
    k.add(cbox(fw, h, 0.14, 0.025), fr, { at: [-(w + fw) / 2, 0, 0.05] }); k.add(cbox(fw, h, 0.14, 0.025), fr, { at: [(w + fw) / 2, 0, 0.05] });
    k.add(cbox(0.05, h, 0.05, 0), fr, { at: [0, 0, 0.07] }); k.add(cbox(w, 0.05, 0.05, 0), fr, { at: [0, h * 0.52, 0.07] });   // panes
    k.add(cbox(w + 0.42, 0.09, 0.26, 0.03), fr, { at: [0, -fw - 0.09, 0.1] });   // sill
    k.add(cbox(w + 0.46, 0.16, 0.22, 0), fr, { at: [0, h + fw, 0.08] });   // head trim
    if (o.shutter) [-1, 1].forEach(s => { const sx = s * (w / 2 + fw + 0.04 + w * 0.26); k.add(cbox(w * 0.5, h + 0.1, 0.06, 0.02), o.shutter, { at: [sx, -0.05, 0.05], grad: [0.92, 1.04] });
      if (!k.lod) k.add(cbox(w * 0.4, 0.05, 0.03, 0), o.shutter, { at: [sx, 0.5 * h, 0.09], grad: [0.82, 0.9] }); });
    if (o.box) { k.add(cbox(w + 0.3, 0.26, 0.3, 0.04), o.boxCol || PAL.wood, { at: [0, -0.58, 0.2], grad: [0.85, 1] }); flowers(k, 0, -0.34, 0.2, w + 0.1, 5, o.flowers || [PAL.flowerPink, PAL.flowerWhite, PAL.flowerYellow]); }
    k.pop(); }
  // a little wall lantern: dark cage + warm glowing core
  function lantern(k, x, y, z, ry) { k.push().at(x, y, z, ry); k.add(cbox(0.06, 0.06, 0.24, 0), PAL.ink, { at: [0, 0.25, 0.1], ao: false }); k.add(cbox(0.24, 0.34, 0.24, 0.03), PAL.ink, { at: [0, -0.05, 0.24], ao: false });
    k.add(cbox(0.17, 0.26, 0.26, 0), PAL.warm, { at: [0, -0.01, 0.24], bucket: 'glow' }); k.add(lathe([[0.17, 0], [0.02, 0.14]], 4), PAL.ink, { at: [0, 0.29, 0.24, Math.PI / 4], ao: false }); k.pop(); }
  // chimney smoke: a few soft puffs that rise, grow and fade (animated, 1 draw)
  function smoke(k, x, y, z) { const g = new T.Group(), geo = new T.IcosahedronGeometry(0.35, 0), puffs = [];
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0xf2efe9, transparent: true, opacity: 0.6, depthWrite: false })); g.add(m); puffs.push(m); }
    g.position.set(x, y, z); k.extra.push({ obj: g, tris: 6 * 20, tick: t => puffs.forEach((m, i) => { const u = ((t * 0.18 + i / puffs.length) % 1); m.position.set(Math.sin(u * 5 + i) * 0.25 + u * 0.9, u * 3.2, Math.cos(u * 4 + i) * 0.2); m.scale.setScalar(0.5 + u * 1.5); m.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, u * 1.3)); }) }); }
  // a planked deck: boards with a tiny colour wobble each
  function deck(k, w, d, y, x, z, col, along) { if (k.lod) { k.add(cbox(w, 0.1, d, 0), col, { at: [x, y - 0.1, z] }); return; } const n = Math.round((along === 'x' ? d : w) / 0.3); for (let i = 0; i < n; i++) { const u = -0.5 + (i + 0.5) / n;
    if (along === 'x') k.add(cbox(w, 0.1, d / n - 0.03, 0.02), col, { at: [x, y - 0.1, z + u * d], jit: 0.07 }); else k.add(cbox(w / n - 0.03, 0.1, d, 0.02), col, { at: [x + u * w, y - 0.1, z], jit: 0.07 }); } }
  // grass tufts (three bent blades) for fence feet and edges
  function tuft(k, x, z, s) { if (k.lod) return; for (let q = 0; q < 3; q++) { const a = q * 2.1 + k.R(), r = 0.06 * s, h = (0.28 + k.R() * 0.18) * s, lean = 0.08 * s;
    const S = new Soup(); S.tri([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + 2) * r, 0, Math.sin(a + 2) * r], [Math.cos(a + 1) * lean * 2, h, Math.sin(a + 1) * lean * 2], [0, -1, 0]);
    S.tri([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a + 2) * r, 0, Math.sin(a + 2) * r], [Math.cos(a + 1) * lean * 2, h, Math.sin(a + 1) * lean * 2], [0, 10, 0]);
    k.add(S.p, PAL.leafDark, { at: [x, 0, z], to: PAL.leafLight, ao: false, jit: 0.06 }); } }
  // a worn path of stepping stones from a to b
  function stones(k, ax, az, bx, bz, step) { if (k.lod) return; const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step)), a = Math.atan2(bx - ax, bz - az);
    for (let i = 0; i <= n; i++) { const t = i / n, w = 0.62 + k.R() * 0.18; k.add(blob(0.5, { detail: 0, lump: 0.15, sy: 0.12, flatBottom: 0.1, seed: i }), PAL.stone, { at: [ax + (bx - ax) * t + (k.R() - 0.5) * 0.18, 0.02, az + (bz - az) * t, a + k.R(), 0, 0, new T.Vector3(w, 1, w * 0.8)], to: PAL.cream2, ao: false }); } }
  // a lawn / dirt patch that melts into the grass at its rim
  function ground(k, rx, rz, col, rim, y, n, seed, at) { const { P, C } = patch(rx, rz, n || 18, seed); k.add(P, col, { to: rim || '#83a75a', col: C, ao: false, jit: 0, at: at || [0, y || 0.02, 0] }); }

  // ================= HERO 1: the Ranch Town home (two-floor farmhouse with a deep porch) =================
  function ranchHome(o = {}) {
    const k = new Kit(o.seed || 7, o.lod), wall = o.wall || PAL.cream, wall2 = o.wall2 || PAL.cream2, trim = o.trim || PAL.trim, roof = o.roof || PAL.rust, roof2 = o.roof2 || PAL.rust2, door = o.door || PAL.barn, shut = o.shutter || PAL.sage;
    const W = 8.4, D = 6.4, Y0 = 0.55, FH = 2.75, top = Y0 + 2 * FH, PD = 2.4, rh = 2.7, ov = 0.55, FZ = D / 2;
    // ground: lawn, a worn dirt yard by the steps, stepping stones out to the gate
    ground(k, 9.2, 8.2, PAL.lawn, PAL.grass, 0.015, 22, 2, [0, 0.015, 1.2]); ground(k, 2.0, 1.4, PAL.dirt, PAL.lawn, 0.03, 12, 4, [0, 0.03, FZ + PD + 1.1]);
    stones(k, 0, FZ + PD + 1.3, 0.3, FZ + PD + 5.2, 0.75);
    // stone plinth with a few proud stones
    k.add(cbox(W + 0.5, Y0, D + 0.5, 0.08), PAL.stone, { grad: [0.8, 1] });
    for (let i = 0; i < 9; i++) { const side = i % 3 === 0 ? -1 : 1, x = -W / 2 + 0.6 + i * (W - 1.2) / 8; k.add(cbox(0.55 + k.R() * 0.3, 0.2 + k.R() * 0.1, 0.1, 0.03), k.R() < 0.5 ? PAL.stone : PAL.stone2, { at: [x, 0.08 + k.R() * 0.18, -(D + 0.5) / 2 - 0.02 + (side > 0 ? 0 : 0)], jit: 0.06 }); }
    // walls: core + lap siding (each board darker at its lower edge, so the wall reads as real boards)
    k.add(cbox(W, top - Y0, D, 0.05), k.lod ? wall : wall2, { at: [0, Y0, 0], grad: k.lod ? [0.9, 1.03] : null });
    const rows = k.lod ? 0 : Math.floor((top - Y0 - 0.1) / 0.36);
    for (let r = 0; r < rows; r++) { const y = Y0 + 0.05 + r * 0.36;
      [[0, FZ, W, 0], [0, -FZ, W, Math.PI], [W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2]].forEach(([x, z, len, ry]) => k.add(cbox(len, 0.37, 0.05, 0), wall, { at: [x, y, z, ry, -0.07], grad: [0.84, 1.03], jit: 0.012 })); }
    // corner boards, floor band, eave band
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.3, top - Y0 - 0.3, 0.3, 0.04), trim, { at: [a * W / 2, Y0, b * FZ] }));
    k.add(cbox(W + 0.22, 0.22, D + 0.22, 0.05), trim, { at: [0, Y0 + FH - 0.1, 0] }); k.add(cbox(W + 0.24, 0.3, D + 0.24, 0.05), trim, { at: [0, top - 0.3, 0] });
    k.shade(-W / 2 - 1, top - 0.9, -FZ - 1, W / 2 + 1, top, FZ + 1, 0.82);   // under the eaves
    // windows: front, back, sides; flower boxes on the ground floor
    const wy0 = Y0 + 0.95, wy1 = Y0 + FH + 0.62;
    [-2.75, 2.75].forEach(x => { windowAt(k, x, wy0, FZ + 0.05, 0, { shutter: shut, box: true }); windowAt(k, x, wy1, FZ + 0.05, 0, { shutter: shut }); windowAt(k, x, wy0, -FZ - 0.05, Math.PI, {}); windowAt(k, x, wy1, -FZ - 0.05, Math.PI, {}); });
    windowAt(k, 0, wy1 + 0.2, FZ + 0.05, 0, { w: 0.7, h: 0.95 });
    [W / 2 + 0.05, -W / 2 - 0.05].forEach((x, i) => { const ry = i ? -Math.PI / 2 : Math.PI / 2; windowAt(k, x, wy0, -0.4, ry, { shutter: shut, box: !i, flowers: [PAL.flowerBlue, PAL.flowerWhite] }); windowAt(k, x, wy1, -0.4, ry, { shutter: shut }); });
    // front door: frame, panelled door, transom light, brass knob, mat, lantern
    k.push().at(0, Y0, FZ + 0.05);
    k.add(cbox(1.1, 2.25, 0.1, 0.02), door, { at: [0, 0, 0.02], grad: [0.85, 1.02] });
    [[-0.24, 0.3], [0.24, 0.3], [-0.24, 1.25], [0.24, 1.25]].forEach(([x, y]) => k.add(cbox(0.36, 0.75, 0.05, 0.02), door, { at: [x, y, 0.08], grad: [1.08, 0.95] }));
    k.add(blob(0.05, { detail: 0 }), PAL.brass, { at: [0.4, 1.1, 0.14], ao: false });
    k.add(cbox(1.0, 0.36, 0.04, 0), PAL.glass, { at: [0, 2.42, 0.04], bucket: 'glass', to: PAL.glass2 });
    k.add(cbox(0.16, 2.95, 0.18, 0.03), trim, { at: [-0.65, 0, 0.06] }); k.add(cbox(0.16, 2.95, 0.18, 0.03), trim, { at: [0.65, 0, 0.06] }); k.add(cbox(1.6, 0.18, 0.24, 0.04), trim, { at: [0, 2.9, 0.08] }); k.add(cbox(1.3, 0.12, 0.18, 0.02), trim, { at: [0, 2.3, 0.06] });
    k.add(cbox(1.0, 0.03, 0.6, 0.01), PAL.terra, { at: [0, 0.0, 0.5], ao: false });
    k.pop(); lantern(k, 0.95, Y0 + 1.95, FZ + 0.05, 0);
    // porch: plank deck on a skirt, three chunky steps, posts with bases + capitals, railings with balusters, a shed roof on a beam
    k.add(cbox(W + 0.3, Y0 - 0.08, PD, 0.04), PAL.stone2, { at: [0, 0, FZ + PD / 2], grad: [0.75, 0.95] });
    deck(k, W + 0.6, PD + 0.1, Y0 + 0.02, 0, FZ + PD / 2, PAL.woodLight, 'z');
    for (let s = 0; s < 3; s++) k.add(cbox(1.9, (Y0 / 3) * (3 - s), 0.36, 0.03), PAL.woodLight, { at: [0, 0, FZ + PD + 0.18 + s * 0.34], grad: [0.8, 1.02] });
    const PZ = FZ + PD - 0.18, PY = Y0 + 2.45, posts = [-W / 2 - 0.15, -1.25, 1.25, W / 2 + 0.15];
    posts.forEach(x => { k.add(cbox(0.34, 0.3, 0.34, 0.04), trim, { at: [x, Y0, PZ] }); k.add(cbox(0.22, PY - Y0, 0.22, 0.04), trim, { at: [x, Y0, PZ] }); k.add(cbox(0.36, 0.16, 0.36, 0.04), trim, { at: [x, PY - 0.3, PZ] }); });
    [[-W / 2 - 0.15, -1.25], [1.25, W / 2 + 0.15]].forEach(([a, b]) => { const L = b - a, cx = (a + b) / 2;
      k.add(cbox(L, 0.1, 0.16, 0.03), trim, { at: [cx, Y0 + 0.9, PZ] }); k.add(cbox(L, 0.07, 0.1, 0.02), trim, { at: [cx, Y0 + 0.16, PZ] });
      if (!k.lod) for (let x = a + 0.25; x < b - 0.15; x += 0.24) k.add(cbox(0.06, 0.74, 0.06, 0), trim, { at: [x, Y0 + 0.16, PZ] }); });
    [[-W / 2 - 0.15, 'z'], [W / 2 + 0.15, 'z']].forEach(([x]) => { k.add(cbox(0.1, 0.1, PD - 0.3, 0.03), trim, { at: [x, Y0 + 0.9, FZ + PD / 2 - 0.1] }); if (!k.lod) for (let z = FZ + 0.25; z < PZ - 0.15; z += 0.24) k.add(cbox(0.06, 0.74, 0.06, 0), trim, { at: [x, Y0 + 0.16, z] }); });
    k.add(cbox(W + 0.7, 0.26, 0.24, 0.05), trim, { at: [0, PY - 0.1, PZ] });
    const pa = 0.15, pl = (PD + 0.55) / Math.cos(pa);
    k.add(cbox(W + 1.0, 0.16, pl, 0.05), roof, { at: [0, PY + 0.16 + Math.tan(pa) * (PD + 0.1), FZ - 0.05 + pl * Math.cos(pa) / 2, 0, pa], grad: [0.9, 1.05] });
    for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; k.add(cbox(W + 1.0, 0.05, pl / 6 + 0.04, 0), i % 2 ? roof : roof2, { at: [0, PY + 0.25 + Math.tan(pa) * (PD + 0.1) - t * pl * Math.sin(pa), FZ + t * pl * Math.cos(pa), 0, pa + 0.05], jit: 0.05 }); }
    k.shade(-W / 2 - 0.4, Y0, FZ, W / 2 + 0.4, PY, PZ + 0.2, 0.8);
    // porch life: rocking chair, a pot of flowers, a hanging fern
    k.push().at(-2.6, Y0, FZ + 1.1, 0.35);
    k.add(cbox(0.6, 0.08, 0.55, 0.02), PAL.wood, { at: [0, 0.42, 0] }); k.add(cbox(0.6, 0.7, 0.07, 0.02), PAL.wood, { at: [0, 0.48, -0.26, 0, -0.18] });
    [[-0.27, 0.2], [0.27, 0.2], [-0.27, -0.2], [0.27, -0.2]].forEach(([x, z]) => k.add(cbox(0.05, 0.42, 0.05, 0), PAL.wood2, { at: [x, 0, z] }));
    [-0.29, 0.29].forEach(x => k.add(cbox(0.05, 0.05, 0.9, 0.01), PAL.wood2, { at: [x, 0.02, 0] })); k.add(cbox(0.5, 0.1, 0.45, 0.04), PAL.rose, { at: [0, 0.5, 0.02] }); k.pop();
    k.add(lathe([[0.2, 0], [0.26, 0.38], [0.29, 0.4], [0.27, 0.42]], 8), PAL.terra, { at: [2.7, Y0, FZ + 1.6], grad: [0.8, 1.05] }); flowers(k, 2.7, Y0 + 0.42, FZ + 1.6, 0.5, 6, [PAL.flowerYellow, PAL.flowerPink]);
    k.add(blob(0.32, { detail: 1, lump: 0.3, sy: 0.7 }), PAL.leafDark, { at: [-1.25 + 0.0, PY - 0.75, PZ - 0.05], to: PAL.leaf, grad: [0.8, 1.05] }); k.add(cbox(0.02, 0.4, 0.02, 0), PAL.ink, { at: [-1.25, PY - 0.5, PZ - 0.05], ao: false });
    // main roof: thick slabs with a real overhang, stepped shingle rows, ridge cap, bargeboards, gable walls with an attic vent
    const a = Math.atan2(rh, FZ), L = (FZ + ov) / Math.cos(a), RY = top + rh + 0.02;
    [0, Math.PI].forEach((ry, side) => { k.push().at(0, RY, 0, ry, a);
      k.add(cbox(W + 1.1, 0.26, L, 0.07), roof2, { at: [0, -0.26, L / 2] });
      const n = k.lod ? 0 : Math.round(L / 0.42); for (let i = 0; i < n; i++) k.add(cbox(W + 1.1, 0.07, L / n + 0.06, 0.015), i % 2 ? roof : mix2(roof, roof2), { at: [(k.R() - 0.5) * 0.02, 0.0, (i + 0.5) * L / n, 0, 0.07], jit: 0.04 });
      k.pop(); });
    k.add(cbox(W + 1.2, 0.2, 0.5, 0.07), roof2, { at: [0, RY - 0.02, 0] });
    [-1, 1].forEach(s => { const x = s * (W / 2 + 0.5); k.add(prism([[-FZ, 0], [FZ, 0], [0, rh]], 0.14), wall, { at: [s * W / 2, top, 0, Math.PI / 2], grad: [0.92, 1.03] });
      [1, -1].forEach(zs => { k.push().at(x, RY, 0, zs > 0 ? 0 : Math.PI, a); k.add(cbox(0.14, 0.34, L + 0.05, 0.03), trim, { at: [0, -0.44, L / 2] }); k.pop(); });
      k.add(lathe([[0.42, 0], [0.42, 0.1], [0.32, 0.12]], 10, { bottom: true }), trim, { at: [s * (W / 2 + 0.07), top + 1.0, 0, 0, 0, s * Math.PI / 2] }); k.add(lathe([[0.3, 0], [0.3, 0.03]], 10), PAL.ink, { at: [s * (W / 2 + 0.19), top + 1.0, 0, 0, 0, s * Math.PI / 2], ao: false }); });
    // chimney: brick, lighter courses, a stone cap and a clay pot; smoke rises from it
    const cx = W / 2 - 1.5, cz = -1.0, cy0 = top + rh * (1 - Math.abs(cz) / FZ) - 0.6, ch = 2.0;
    k.add(cbox(0.95, ch + 0.6, 0.95, 0.05), PAL.brick, { at: [cx, cy0, cz], grad: [0.82, 1.05] });
    for (let q = 0; q < 4; q++) k.add(cbox(1.0, 0.06, 1.0, 0), PAL.brick2, { at: [cx, cy0 + 0.7 + q * 0.42, cz], jit: 0.03 });
    k.add(cbox(1.2, 0.18, 1.2, 0.05), PAL.stone, { at: [cx, cy0 + ch + 0.6, cz] }); k.add(lathe([[0.2, 0], [0.18, 0.3], [0.22, 0.34]], 8), PAL.terra, { at: [cx, cy0 + ch + 0.78, cz] });
    smoke(k, cx, cy0 + ch + 1.15, cz);
    // picket fence along the front with a gate gap, a mailbox, flower beds against the porch
    picketRun(k, -W / 2 - 1.2, FZ + PD + 4.6, -0.9, FZ + PD + 4.6); picketRun(k, 1.5, FZ + PD + 4.6, W / 2 + 1.2, FZ + PD + 4.6);
    k.add(cbox(0.12, 1.1, 0.12, 0.02), PAL.wood, { at: [1.9, 0, FZ + PD + 5.1] }); k.add(lathe([[0.17, 0], [0.17, 0.4]], 8, { bottom: true }), PAL.barn, { at: [1.9, 1.2, FZ + PD + 5.1 - 0.25, 0, Math.PI / 2] }); k.add(cbox(0.03, 0.25, 0.1, 0), PAL.butter, { at: [2.09, 1.35, FZ + PD + 5.0] });
    [[-3.0, 1], [3.0, 2]].forEach(([x, s]) => flowers(k, x, Y0 * 0.15, FZ + PD + 0.35, 2.2, 9, s === 1 ? [PAL.flowerPink, PAL.flowerWhite, PAL.plum] : [PAL.flowerYellow, PAL.peach, PAL.flowerWhite]));
    for (let i = 0; i < 14; i++) tuft(k, -W / 2 - 0.5 + k.R() * (W + 1), FZ + PD + 4.45 + k.R() * 0.3, 1);
    return wrap(k, { shadow: [W + 4, D + 6, 0.65, 0, 0.6] });
  }
  const mix2 = (a, b) => { const c = mix(rgb(a), rgb(b), 0.5); return new T.Color(c[0], c[1], c[2]).getHex(); };
  function picketRun(k, ax, az, bx, bz, o = {}) {
    const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), col = o.col || PAL.trim, n = Math.floor(L / 0.17);
    k.push().at(ax, 0, az, ry);
    for (let i = 0; i <= n; i += k.lod ? 2 : 1) { const x = i * L / n, hh = 0.85 + Math.sin(i / n * Math.PI) * 0.06 * (o.swag ? 1 : 0); if (i % 12 === 0) { k.add(cbox(0.14, 1.05, 0.14, 0.025), col, { at: [x, 0, 0], grad: [0.86, 1.02] }); k.add(lathe([[0.1, 0], [0.04, 0.09]], 4), col, { at: [x, 1.05, 0, Math.PI / 4] }); continue; }
      k.add(prism([[-0.045, 0], [0.045, 0], [0.045, hh], [0, hh + 0.09], [-0.045, hh]], 0.03), col, { at: [x, 0, 0.05, 0, 0, (k.R() - 0.5) * 0.04], grad: [0.84, 1.02], jit: 0.02 }); }
    k.add(cbox(L, 0.07, 0.04, 0), col, { at: [L / 2, 0.22, 0.0] }); k.add(cbox(L, 0.07, 0.04, 0), col, { at: [L / 2, 0.66, 0.0] });
    k.pop(); }

  // ================= HERO 2: the General Store (western false front, awning, boardwalk, goods out front) =================
  function generalStore(o = {}) {
    const k = new Kit(o.seed || 11, o.lod), body = o.body || PAL.butter, body2 = o.body2 || PAL.butter2, trim = o.trim || PAL.trim, aw1 = o.awning || PAL.barn, sign = o.sign || '#3f6b55', roof = o.roof || PAL.tin, roof2 = o.roof2 || PAL.tin2;
    const W = 9.6, D = 10, Y0 = 0.45, Hb = 4.6, FZ = D / 2, BW = 2.6, FH = 7.3;
    ground(k, 8.6, 9, PAL.dirt, PAL.grass, 0.02, 20, 5, [0, 0.02, 2.5]);
    // body + gable tin roof with standing seams (ridge runs front to back)
    k.add(cbox(W + 0.3, Y0, D + 0.3, 0.06), PAL.stone, { grad: [0.8, 1] });
    k.add(cbox(W, Hb, D, 0.05), k.lod ? body : body2, { at: [0, Y0, 0] });
    for (let r = 0; r < (k.lod ? 0 : Math.floor(Hb / 0.32)); r++) [[W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2], [0, -FZ, W, Math.PI]].forEach(([x, z, len, ry]) => k.add(cbox(len, 0.33, 0.05, 0), body, { at: [x, Y0 + 0.05 + r * 0.32, z, ry, -0.07], grad: [0.84, 1.03], jit: 0.012 }));
    if (o.sideWin) [[W / 2, -2.6, Math.PI / 2], [W / 2, 1.2, Math.PI / 2], [-W / 2, -2.6, -Math.PI / 2], [-W / 2, 1.2, -Math.PI / 2], [-2.7, -FZ, Math.PI], [2.7, -FZ, Math.PI]].forEach(([x, z, ry]) => { k.push().at(x, Y0 + 1.5, z, ry); k.add(cbox(1.9, 1.9, 0.12, 0), trim, { at: [0, 0, 0.02] }); k.add(cbox(1.5, 1.5, 0.08, 0), PAL.glass, { at: [0, 0.2, 0.08], bucket: 'glass', to: PAL.glass2, ao: false }); k.pop(); });
    if (o.sideWin) k.add(cbox(1.5, 2.5, 0.14, 0), sign, { at: [0, Y0, -FZ - 0.03] });
    const rh = 2.2, ra = Math.atan2(rh, W / 2), rl = (W / 2 + 0.5) / Math.cos(ra);
    [-1, 1].forEach(s => { k.push().at(0, Y0 + Hb + rh + 0.02, 0, s * Math.PI / 2, ra); k.add(cbox(D + 0.6, 0.18, rl, 0.05), roof2, { at: [0, -0.18, rl / 2] });
      if (!k.lod) for (let i = 0; i < 12; i++) k.add(cbox(0.07, 0.07, rl, 0.02), roof, { at: [-(D + 0.6) / 2 + 0.3 + i * (D) / 11, 0, rl / 2] }); k.pop();
      k.add(prism([[-W / 2, 0], [W / 2, 0], [0, rh]], 0.12), body, { at: [0, Y0 + Hb, -FZ, 0], grad: [0.92, 1.02] }); });
    k.add(cbox(0.4, 0.2, D + 0.7, 0.06), roof2, { at: [0, Y0 + Hb + rh - 0.05, 0] });
    k.shade(-W / 2 - 1, Y0 + Hb - 0.6, -FZ - 1, W / 2 + 1, Y0 + Hb + 0.2, FZ + 1, 0.85);
    // the false front: tall board facade, stepped top, chunky cornice, corner pilasters
    k.push().at(0, 0, FZ + 0.18);
    k.add(cbox(W + 0.5, FH, 0.36, 0.06), body, { at: [0, Y0, 0], grad: [0.86, 1.04] });
    if (!k.lod) for (let i = 0; i < 18; i++) k.add(cbox((W + 0.5) / 18 - 0.03, FH - 0.2, 0.04, 0), body, { at: [-(W + 0.5) / 2 + (i + 0.5) * (W + 0.5) / 18, Y0 + 0.1, 0.19], grad: [0.88, 1.04], jit: 0.04 });   // vertical boards
    k.add(cbox(4.6, 1.0, 0.36, 0.06), body, { at: [0, Y0 + FH, 0], grad: [0.95, 1.04] }); k.add(cbox(5.0, 0.22, 0.6, 0.06), trim, { at: [0, Y0 + FH + 1.0, 0.04] });
    k.add(cbox(W + 0.9, 0.26, 0.62, 0.07), trim, { at: [0, Y0 + FH - 0.05, 0.04] }); k.add(cbox(W + 0.7, 0.12, 0.5, 0.03), trim, { at: [0, Y0 + FH - 0.25, 0.02] });
    for (let i = 0; i < 12; i++) if (!k.lod) k.add(cbox(0.14, 0.16, 0.16, 0), trim, { at: [-(W + 0.3) / 2 + i * (W + 0.3) / 11, Y0 + FH - 0.42, 0.24] });   // little brackets under the cornice
    [-1, 1].forEach(s => { k.add(cbox(0.42, FH + 0.1, 0.5, 0.05), trim, { at: [s * (W / 2 + 0.1), Y0 - 0.05, 0.03] }); k.add(cbox(0.56, 0.3, 0.6, 0.05), trim, { at: [s * (W / 2 + 0.1), Y0 - 0.05, 0.05] }); });
    // sign board with a frame; the lettering is a small texture (one shared sign atlas in the game)
    k.add(cbox(6.4, 1.25, 0.12, 0.04), sign, { at: [0, Y0 + 5.15, 0.24], grad: [0.85, 1.05] });
    [[0, 6.47, 6.7, 0.13], [0, 5.06, 6.7, 0.13]].forEach(([x, y, w, h]) => k.add(cbox(w, h, 0.18, 0.03), trim, { at: [x, Y0 + y - 0.02, 0.27] })); [-3.3, 3.3].forEach(x => k.add(cbox(0.13, 1.4, 0.18, 0.03), trim, { at: [x, Y0 + 5.06, 0.27] }));
    // display windows and the double door with glass
    [-1, 1].forEach(s => { const x = s * 3.0; k.add(cbox(BW, 2.1, 0.05, 0), PAL.glass, { at: [x, Y0 + 0.95, 0.2], bucket: 'glass', to: PAL.glass2, pow: 1.5, ao: false });
      [[0, 3.07, BW + 0.3, 0.14], [0, 0.82, BW + 0.3, 0.14]].forEach(([dx, y, w, h]) => k.add(cbox(w, h, 0.2, 0.03), trim, { at: [x + dx, Y0 + y - 0.02, 0.24] }));
      [-1, 0, 1].forEach(q => k.add(cbox(0.1, 2.1, 0.16, 0.02), trim, { at: [x + q * BW / 2, Y0 + 0.95, 0.24] }));
      k.add(cbox(BW + 0.5, 0.12, 0.36, 0.03), trim, { at: [x, Y0 + 0.74, 0.32] }); k.add(cbox(BW + 0.1, 0.62, 0.1, 0.03), body2, { at: [x, Y0 + 0.12, 0.22], grad: [0.8, 0.95] });
      for (let i = 0; i < 6; i++) k.add(cbox(0.2, 0.22 + (i % 3) * 0.1, 0.12, 0), [PAL.flowerYellow, PAL.barn, PAL.sky, PAL.peach, PAL.sage, PAL.cream][i], { at: [x - BW / 2 + 0.3 + i * 0.4, Y0 + 0.97, 0.25], ao: false, jit: 0.05 }); });
    k.add(cbox(1.8, 2.7, 0.08, 0), PAL.ink, { at: [0, Y0, 0.15] });
    [-0.45, 0.45].forEach(x => { k.add(cbox(0.85, 2.6, 0.08, 0.02), sign, { at: [x, Y0, 0.2], grad: [0.85, 1.02] }); k.add(cbox(0.55, 1.2, 0.04, 0), PAL.glass, { at: [x, Y0 + 1.15, 0.25], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(0.55, 0.5, 0.05, 0.01), sign, { at: [x, Y0 + 0.35, 0.25], grad: [1.1, 0.95] }); k.add(blob(0.05, { detail: 0 }), PAL.brass, { at: [x * 0.25, Y0 + 1.2, 0.3], ao: false }); });
    k.add(cbox(2.3, 0.2, 0.26, 0.04), trim, { at: [0, Y0 + 2.7, 0.24] }); [-1.07, 1.07].forEach(x => k.add(cbox(0.16, 2.75, 0.22, 0.03), trim, { at: [x, Y0, 0.24] }));
    k.add(cbox(1.6, 0.35, 0.04, 0), PAL.glass, { at: [0, Y0 + 2.92, 0.22], bucket: 'glass', to: PAL.glass2, ao: false });
    k.add(cbox(0.6, 0.28, 0.03, 0.01), PAL.cream, { at: [0.45, Y0 + 1.85, 0.3], ao: false });   // little "open" card
    k.pop();
    // boardwalk + steps
    const BD = 3.0, BZ = FZ + 0.36 + BD / 2; k.add(cbox(W + 1.4, Y0 - 0.08, BD, 0.04), PAL.stone2, { at: [0, 0, BZ], grad: [0.75, 0.95] }); deck(k, W + 1.6, BD + 0.1, Y0 + 0.02, 0, BZ, PAL.woodLight, 'x');
    for (let s = 0; s < 2; s++) k.add(cbox(2.4, (Y0 / 2) * (2 - s), 0.36, 0.03), PAL.woodLight, { at: [0, 0, BZ + BD / 2 + 0.18 + s * 0.34], grad: [0.8, 1.02] });
    // striped awning on two posts, scalloped edge
    const AY = Y0 + 3.55, AD = BD + 0.2, aa = 0.32, al = AD / Math.cos(aa), AZ0 = FZ + 0.4, stripes = 14;
    k.push().at(0, AY, AZ0, 0, aa);
    for (let i = 0; i < stripes; i++) k.add(cbox((W + 0.2) / stripes, 0.08, al, 0.02), i % 2 ? aw1 : PAL.cream, { at: [-(W + 0.2) / 2 + (i + 0.5) * (W + 0.2) / stripes, 0, al / 2], grad: [0.9, 1.04] });
    k.pop();
    const ez = AZ0 + al * Math.cos(aa), ey = AY - al * Math.sin(aa);
    for (let i = 0; i < stripes * 2; i++) { const x = -(W + 0.2) / 2 + (i + 0.5) * (W + 0.2) / (stripes * 2); k.add(prism([[-0.17, 0], [0.17, 0], [0.12, -0.18], [0, -0.26], [-0.12, -0.18]], 0.04), Math.floor(i / 2) % 2 ? aw1 : PAL.cream, { at: [x, ey + 0.04, ez], ao: false }); }
    [-1, 1].forEach(s => { k.add(cbox(0.2, ey - Y0, 0.2, 0.04), PAL.wood, { at: [s * (W / 2 + 0.1), Y0, ez - 0.15], grad: [0.85, 1] }); k.add(cbox(0.32, 0.2, 0.32, 0.04), PAL.wood2, { at: [s * (W / 2 + 0.1), Y0, ez - 0.15] }); });
    k.shade(-W / 2 - 0.5, Y0, FZ, W / 2 + 0.5, AY, ez + 0.1, 0.8);
    lantern(k, -1.45, Y0 + 2.2, FZ + 0.6, 0); lantern(k, 1.45, Y0 + 2.2, FZ + 0.6, 0);
    // goods out front: barrels, a crate of apples, sacks, a bench, a chalk sign, pots
    const barrel = (x, z, s) => { k.add(lathe([[0.3, 0], [0.36, 0.2], [0.38, 0.4], [0.36, 0.6], [0.3, 0.8]], 10), PAL.wood, { at: [x, Y0, z, 0, 0, 0, s], grad: [0.8, 1.05] }); [0.12, 0.66].forEach(y => k.add(lathe([[0.36, 0], [0.37, 0.05]], 10), PAL.ink, { at: [x, Y0 + y * s, z, 0, 0, 0, s], ao: false })); k.add(lathe([[0.29, 0], [0.0, 0.0]], 10), PAL.woodLight, { at: [x, Y0 + 0.8 * s, z, 0, 0, 0, s] }); };
    barrel(-4.4, FZ + 1.1, 1); barrel(-3.75, FZ + 1.0, 0.92); barrel(4.5, FZ + 2.6, 1);
    const crate = (x, z, ry, fruit) => { k.push().at(x, Y0, z, ry); k.add(cbox(0.75, 0.42, 0.55, 0.03), PAL.woodLight, { grad: [0.82, 1.02] }); [0.1, 0.3].forEach(y => k.add(cbox(0.77, 0.04, 0.57, 0), PAL.wood, { at: [0, y, 0] }));
      if (fruit && !k.lod) for (let i = 0; i < 12; i++) k.add(OCTA(0.09), fruit, { at: [-0.27 + (i % 4) * 0.18, 0.45, -0.17 + Math.floor(i / 4) * 0.17], ao: false, jit: 0.1 }); k.pop(); };
    crate(-2.0, FZ + 1.0, 0.1, PAL.apple); crate(-2.0, FZ + 1.6, -0.05, PAL.flowerYellow); crate(2.2, FZ + 0.95, 0, '#7bb24a'); crate(2.25, FZ + 0.95, 0.15); k.add(cbox(0.75, 0.42, 0.55, 0.03), PAL.woodLight, { at: [2.25, Y0 + 0.42, FZ + 0.95, 0.15], grad: [0.82, 1.02] });
    [[3.6, FZ + 1.0], [3.95, FZ + 1.25]].forEach(([x, z], i) => k.add(blob(0.3, { detail: 1, lump: 0.08, sy: 1.3, flatBottom: 0.7 }), '#e2d3b0', { at: [x, Y0 + 0.28, z, i], grad: [0.82, 1.02] }));
    k.push().at(-3.0, Y0, FZ + 2.95, Math.PI); k.add(cbox(1.6, 0.08, 0.42, 0.02), PAL.wood, { at: [0, 0.42, 0] }); k.add(cbox(1.6, 0.4, 0.06, 0.02), PAL.wood, { at: [0, 0.55, -0.2] }); [-0.7, 0.7].forEach(x => k.add(cbox(0.08, 0.42, 0.36, 0.01), PAL.wood2, { at: [x, 0, 0] })); k.pop();
    k.push().at(1.6, 0, FZ + BD + 1.6, -0.3); [-1, 1].forEach(s => k.add(cbox(0.6, 1.0, 0.05, 0.01), PAL.wood, { at: [0, 0, s * 0.18, 0, s * 0.18] })); k.add(cbox(0.48, 0.7, 0.05, 0), '#2f3a35', { at: [0, 0.18, 0.21, 0, 0.18] }); k.add(cbox(0.3, 0.04, 0.02, 0), PAL.cream, { at: [0, 0.6, 0.255, 0, 0.18], ao: false }); k.add(cbox(0.22, 0.04, 0.02, 0), PAL.cream, { at: [0, 0.45, 0.23, 0, 0.18], ao: false }); k.pop();
    [[-W / 2 - 0.6, FZ + 0.6], [W / 2 + 0.6, FZ + 0.6]].forEach(([x, z], i) => { k.add(lathe([[0.25, 0], [0.3, 0.45], [0.33, 0.48], [0.31, 0.5]], 8), PAL.terra, { at: [x, 0, z], grad: [0.8, 1.05] }); flowers(k, x, 0.5, z, 0.55, 6, i ? [PAL.flowerPink, PAL.flowerWhite] : [PAL.flowerYellow, PAL.peach]); });
    // hitching rail for horses (it is a ranch town)
    k.push().at(-3.2, 0, FZ + BD + 2.7); [-1, 1].forEach(s => k.add(cbox(0.16, 1.0, 0.16, 0.03), PAL.wood, { at: [s * 1.1, 0, 0], grad: [0.8, 1] })); k.add(lathe([[0.07, 0], [0.07, 2.5]], 6), PAL.woodLight, { at: [-1.25, 0.95, 0, 0, 0, -Math.PI / 2] }); k.add(cbox(0.9, 0.4, 0.4, 0.04), PAL.wood2, { at: [1.8, 0, 0.1] }); k.add(cbox(0.8, 0.05, 0.3, 0), PAL.glass, { at: [1.8, 0.36, 0.1], ao: false, to: PAL.glass2 }); k.pop();
    for (let i = 0; i < 12; i++) tuft(k, (k.R() < 0.5 ? -1 : 1) * (W / 2 + 0.6 + k.R() * 1.5), FZ - 3 + k.R() * 7, 1.1);
    const g = wrap(k, { shadow: [W + 5, D + 7, 0.6, 0, 1.2] });
    // lettering on the sign (canvas texture)
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = sign; x.fillRect(0, 0, 512, 96);
    x.fillStyle = '#f7ecd6'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 54px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif'; x.fillText(o.title || 'GENERAL STORE', 256, 52);
    x.strokeStyle = 'rgba(247,236,214,0.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 14); x.lineTo(472, 14); x.moveTo(40, 84); x.lineTo(472, 84); x.stroke();
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const sm = new T.Mesh(new T.PlaneGeometry(6.0, 1.1), new T.MeshLambertMaterial({ map: tex })); sm.position.set(0, Y0 + 5.78, FZ + 0.18 + 0.31); g.add(sm); g.userData.draws++; g.userData.tris += 2;
    return g;
  }

  // ================= HERO 3: the nature + fence set =================
  // Oak: a trunk with a root flare and two branches, a crown of lumpy clumps shaded dark underneath and sunny on top
  function oak(o = {}) {
    const k = new Kit(o.seed || 21, o.lod), s = o.s || 1, R = k.R;
    k.add(lathe([[0.62, 0], [0.4, 0.18], [0.32, 0.6], [0.28, 1.6], [0.24, 2.6], [0.2, 3.1]].map(([r, y]) => [r * s, y * s]), 7, { twist: 0.3 }), PAL.bark2, { to: PAL.bark, grad: [0.75, 1] });
    [[0.9, 2.0, 0.7, -0.9], [-0.8, 2.3, -0.3, 0.8]].forEach(([dx, y, dz, rz]) => k.add(lathe([[0.15, 0], [0.09, 1.2]], 5), PAL.bark, { at: [0, y * s, 0, Math.atan2(dz, dx), 0, rz, s] }));
    for (let i = 0; i < 6; i++) { const a = R() * Math.PI * 2, r = 0.15 + R() * 0.3; k.add(cbox(0.14, 0.12, 0.5, 0.03), PAL.bark2, { at: [Math.cos(a) * 0.5 * s, 0, Math.sin(a) * 0.5 * s, -a + Math.PI / 2, -0.25, 0, s * (0.7 + r)] }); }   // roots
    const C = o.crown || [[0, 4.3, 0, 2.0], [1.5, 3.8, 0.4, 1.4], [-1.4, 3.9, -0.3, 1.5], [0.3, 4.8, -1.2, 1.35], [-0.5, 5.3, 0.7, 1.25], [0.9, 5.2, 0.2, 1.1], [-0.2, 3.6, 1.3, 1.2]];
    C.forEach(([x, y, z, r], i) => k.add(blob(r * s, { detail: k.lod ? 0 : 1, lump: 0.17, sy: 0.88, seed: i * 7 + (o.seed || 0) }), o.dark || PAL.leafDark, { at: [x * s, y * s, z * s], to: o.light || PAL.leafLight, worldGrad: [2.6 * s, 6.4 * s], pow: 1.2, jit: 0.05 }));
    k.shade(-2.5 * s, 0, -2.5 * s, 2.5 * s, 3.4 * s, 2.5 * s, 0.86);
    for (let i = 0; i < 8; i++) { const a = R() * 6.28, d = 0.7 + R() * 1.2; tuft(k, Math.cos(a) * d * s, Math.sin(a) * d * s, 1); }
    return wrap(k, { shadow: [5.6 * s, 5.6 * s, 0.75], groundAO: 0.7, groundH: 0.6 });
  }
  // Pine: stacked layered skirts with a jagged drooping rim
  function pine(o = {}) {
    const k = new Kit(o.seed || 31, o.lod), s = o.s || 1;
    k.add(lathe([[0.32, 0], [0.24, 0.3], [0.18, 1.4], [0.08, 6.5]].map(([r, y]) => [r * s, y * s]), 6), PAL.bark2, { to: PAL.bark });
    const tiers = 5; for (let t = 0; t < tiers; t++) { const y = (1.2 + t * 1.15) * s, r = (2.0 - t * 0.33) * s, h = 1.9 * s, n = 12, S = new Soup();
      const rimPt = q => { const a = q / n * Math.PI * 2 + t * 0.4, rr = q % 2 ? r * 0.78 : r; return [Math.cos(a) * rr, (q % 2 ? 0.1 : -0.18) * s, Math.sin(a) * rr]; };
      for (let q = 0; q < n; q++) { const a = rimPt(q), b = rimPt(q + 1); S.tri(a, b, [0, h, 0], [0, -5, 0]); S.tri(a, b, [0, 0.35 * s, 0], [0, 10, 0]); }
      k.add(S.p, PAL.pineDark, { at: [0, y, 0], to: PAL.pineLight, worldGrad: [0.8 * s, 7.4 * s], pow: 1.1, jit: 0.04 }); }
    k.shade(-2.2 * s, 0, -2.2 * s, 2.2 * s, 1.4 * s, 2.2 * s, 0.85);
    return wrap(k, { shadow: [4.4 * s, 4.4 * s, 0.7], groundAO: 0.7, groundH: 0.6 });
  }
  function bush(o = {}) { const k = new Kit(o.seed || 41, o.lod), s = o.s || 1;
    [[0, 0.45, 0, 0.62], [0.5, 0.36, 0.15, 0.45], [-0.45, 0.35, -0.1, 0.48], [0.05, 0.3, 0.5, 0.4]].forEach(([x, y, z, r], i) => k.add(blob(r * s, { detail: k.lod ? 0 : 1, lump: 0.2, sy: 0.85, seed: i + 3 }), PAL.leafDark, { at: [x * s, y * s, z * s], to: PAL.leafLight, worldGrad: [0, 1.1 * s] }));
    if (o.flowers !== false) for (let i = 0; i < 10; i++) { const a = k.R() * 6.28, rr = 0.35 + k.R() * 0.35; k.add(blob(0.06, { detail: 0 }), [PAL.flowerPink, PAL.flowerWhite][i % 2], { at: [Math.cos(a) * rr * s, (0.55 + k.R() * 0.35) * s, Math.sin(a) * rr * s], ao: false }); }
    return wrap(k, { shadow: [2.2 * s, 2 * s, 0.7], groundAO: 0.75, groundH: 0.4 }); }
  function rock(o = {}) { const k = new Kit(o.seed || 51, o.lod), s = o.s || 1; k.add(blob(0.7 * s, { detail: 1, lump: 0.28, sy: 0.6, flatBottom: 0.3, seed: 9 }), '#948f86', { to: o.moss ? '#a3b276' : '#cdc6b6', worldGrad: [0, 0.6 * s], pow: 0.8, at: [0, 0.1 * s, 0] });
    k.add(blob(0.35 * s, { detail: 0, lump: 0.25, sy: 0.6, flatBottom: 0.3, seed: 4 }), PAL.stone2, { to: PAL.stone, at: [0.7 * s, 0.05, 0.3 * s], worldGrad: [0, 0.4 * s] }); tuft(k, -0.6 * s, 0.3 * s, 1); tuft(k, 0.2 * s, 0.65 * s, 0.8);
    return wrap(k, { shadow: [2.4 * s, 2 * s, 0.6], groundAO: 0.7, groundH: 0.35 }); }
  // Ranch fence: weathered posts with caps, two split rails that sag a little, grass at every post. len = metres, segments of ~2.6 m.
  function ranchFence(o = {}) { const k = new Kit(o.seed || 61, o.lod), len = o.len || 10.4, n = Math.max(1, Math.round(len / 2.6)), seg = len / n, col = o.col || PAL.woodGrey;
    for (let i = 0; i <= n; i++) { const x = -len / 2 + i * seg, lean = (k.R() - 0.5) * 0.06; k.add(cbox(0.2, 1.3, 0.2, 0.035), col, { at: [x, 0, 0, k.R() * 0.3, lean, lean], grad: [0.78, 1.02], jit: 0.06 }); k.add(lathe([[0.15, 0], [0.04, 0.1]], 4), PAL.wood2, { at: [x, 1.3, 0, Math.PI / 4] }); tuft(k, x + 0.12, 0.1, 1.1); tuft(k, x - 0.1, -0.12, 0.9); }
    for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * seg; [0.55, 1.02].forEach((y, q) => k.add(cbox(seg + 0.25, 0.15, 0.09, 0.03), col, { at: [x, y + (k.R() - 0.5) * 0.06, 0.12, 0, 0, (k.R() - 0.5) * 0.04], grad: [0.86, 1.04], jit: 0.07 })); }
    return wrap(k, { shadow: [len + 1, 1.2, 0.45] }); }
  function picketFence(o = {}) { const k = new Kit(o.seed || 71, o.lod), len = o.len || 8; picketRun(k, -len / 2, 0, -0.6, 0, o); picketRun(k, 0.6, 0, len / 2, 0, o);
    k.push().at(-0.6, 0, 0, -0.5); for (let i = 0; i < 7; i++) k.add(prism([[-0.045, 0], [0.045, 0], [0.045, 0.82], [0, 0.9], [-0.045, 0.82]], 0.03), o.col || PAL.trim, { at: [0.1 + i * 0.16, 0.05, 0.05], grad: [0.84, 1.02] }); k.add(cbox(1.15, 0.07, 0.04, 0), o.col || PAL.trim, { at: [0.62, 0.3, 0] }); k.add(cbox(1.15, 0.07, 0.04, 0), o.col || PAL.trim, { at: [0.62, 0.7, 0] }); k.pop();   // a gate left ajar
    for (let i = 0; i < 16; i++) tuft(k, -len / 2 + k.R() * len, (k.R() - 0.5) * 0.4, 1);
    return wrap(k, { shadow: [len + 1, 1.2, 0.4] }); }

  // ================= PASS 2 (29 Nov evening, Dev: "see other things in our country which you think are cheap") =================
  // shared roof helpers
  // gable roof, ridge along x: thick slabs, stepped shingle rows, ridge cap, trim bargeboards, gable walls
  function gableRoof(k, o) { const { W, D, top, rh, ov = 0.5, roof, roof2, trim, wall } = o, FZ = D / 2, a = Math.atan2(rh, FZ), L = (FZ + ov) / Math.cos(a), RY = top + rh + 0.02;
    [0, Math.PI].forEach(ry => { k.push().at(0, RY, 0, ry, a); k.add(cbox(W + 2 * ov, 0.24, L, 0.07), roof2, { at: [0, -0.24, L / 2] });
      const n = k.lod ? 0 : Math.round(L / 0.45); for (let i = 0; i < n; i++) k.add(cbox(W + 2 * ov, 0.07, L / n + 0.06, 0.015), i % 2 ? roof : mix2(roof, roof2), { at: [0, 0, (i + 0.5) * L / n, 0, 0.07], jit: 0.04 }); k.pop(); });
    k.add(cbox(W + 2 * ov + 0.1, 0.2, 0.5, 0.07), roof2, { at: [0, RY - 0.02, 0] });
    if (wall) [-1, 1].forEach(s => k.add(prism([[-FZ, 0], [FZ, 0], [0, rh]], 0.14), wall, { at: [s * W / 2, top, 0, Math.PI / 2], grad: [0.92, 1.03] }));
    if (trim) [-1, 1].forEach(s => [1, -1].forEach(zs => { k.push().at(s * (W / 2 + ov - 0.05), RY, 0, zs > 0 ? 0 : Math.PI, a); k.add(cbox(0.14, 0.34, L + 0.05, 0.03), trim, { at: [0, -0.44, L / 2] }); k.pop(); }));
    return { a, L, RY }; }
  // hip roof over a w x d rectangle: four slopes, a fascia band, closed underneath
  function hipRoof(k, w, d, y, h, ov, col, col2, fascia) { const X = w / 2 + ov, Z = d / 2 + ov, r = Math.min(X, Z), S = new Soup([0, y + h * 0.3, 0]);
    const A = [-X, y, -Z], B = [X, y, -Z], C = [X, y, Z], Dd = [-X, y, Z], R1 = X >= Z ? [-X + r, y + h, 0] : [0, y + h, -Z + r], R2 = X >= Z ? [X - r, y + h, 0] : [0, y + h, Z - r];
    if (X >= Z) { S.quad(Dd, C, R2, R1); S.quad(A, B, R2, R1); S.tri(A, Dd, R1); S.tri(B, C, R2); } else { S.quad(A, Dd, R2, R1); S.quad(B, C, R2, R1); S.tri(A, B, R1); S.tri(Dd, C, R2); }
    S.quad(A, B, C, Dd, [0, y + 5, 0]); k.add(S.p, col2, { to: col, worldGrad: [y, y + h], ao: false });
    if (fascia) { k.add(cbox(2 * X + 0.1, 0.22, 0.14, 0), fascia, { at: [0, y - 0.2, Z] }); k.add(cbox(2 * X + 0.1, 0.22, 0.14, 0), fascia, { at: [0, y - 0.2, -Z] }); k.add(cbox(0.14, 0.22, 2 * Z, 0), fascia, { at: [X, y - 0.2, 0] }); k.add(cbox(0.14, 0.22, 2 * Z, 0), fascia, { at: [-X, y - 0.2, 0] }); } }
  // striped canopy sloping down to the front, with a scalloped edge. Built from x0..x1 at height y, depth d, starting at z0.
  function awning(k, x0, x1, y, z0, d, slope, c1, c2, n) { const W = x1 - x0, al = d / Math.cos(slope); n = n || Math.max(4, Math.round(W / 0.6));
    k.push().at((x0 + x1) / 2, y, z0, 0, slope); for (let i = 0; i < n; i++) k.add(cbox(W / n, 0.07, al, 0.02), i % 2 ? c1 : c2, { at: [-W / 2 + (i + 0.5) * W / n, 0, al / 2], grad: [0.9, 1.04] }); k.pop();
    const ez = z0 + d, ey = y - al * Math.sin(slope); if (!k.lod) for (let i = 0; i < n * 2; i++) k.add(prism([[-0.15, 0], [0.15, 0], [0.1, -0.15], [0, -0.22], [-0.1, -0.15]].map(([a, b]) => [a * W / n / 0.6, b]), 0.04), Math.floor(i / 2) % 2 ? c1 : c2, { at: [x0 + (i + 0.5) * W / (n * 2), ey + 0.03, ez], ao: false });
    return { ez, ey }; }
  // hay bale: chunky block with twine
  function bale(k, x, y, z, ry) { k.add(cbox(1.1, 0.55, 0.62, 0.09), '#d6b35e', { at: [x, y, z, ry], to: '#ead08a', grad: [0.85, 1.05], jit: 0.06 }); if (!k.lod) [-0.25, 0.25].forEach(t => k.add(cbox(0.04, 0.57, 0.64, 0), '#a08040', { at: [x + Math.cos(ry) * t, y, z - Math.sin(ry) * t, ry] })); }

  // ---------- street furniture (used all over the country) ----------
  function streetLamp(o = {}) { const k = new Kit(o.seed || 81, o.lod), c = o.col || '#2f3b36';
    k.add(lathe([[0.34, 0], [0.34, 0.18], [0.26, 0.24], [0.22, 0.5], [0.16, 0.62]], 8), c, { grad: [0.8, 1.05] });
    k.add(lathe([[0.1, 0.6], [0.085, 3.3]], 8), c, { grad: [0.85, 1.1] }); k.add(lathe([[0.15, 0], [0.15, 0.08], [0.1, 0.12]], 8), c, { at: [0, 1.1, 0] }); k.add(lathe([[0.16, 0], [0.16, 0.1], [0.12, 0.16]], 8), c, { at: [0, 3.25, 0] });
    k.add(lathe([[0.12, 0], [0.24, 0.08]], 6), c, { at: [0, 3.42, 0] });
    k.add(lathe([[0.22, 0], [0.29, 0.62]], 6, { bottom: true }), PAL.warm, { at: [0, 3.5, 0], bucket: 'glow' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.add(cbox(0.035, 0.64, 0.035, 0), c, { at: [Math.cos(a) * 0.26, 3.5, Math.sin(a) * 0.26, -a, 0, 0], ao: false }); }
    k.add(lathe([[0.4, 0], [0.36, 0.06], [0.08, 0.32], [0.04, 0.42]], 6), c, { at: [0, 4.1, 0], ao: false }); k.add(blob(0.06, { detail: 0 }), PAL.brass, { at: [0, 4.56, 0], ao: false });
    if (o.basket !== false) { k.add(cbox(0.5, 0.04, 0.04, 0), c, { at: [0.25, 2.75, 0] }); k.add(cbox(0.02, 0.25, 0.02, 0), c, { at: [0.5, 2.5, 0] }); k.add(lathe([[0.06, 0], [0.24, 0.12], [0.26, 0.2]], 8), '#7a5236', { at: [0.5, 2.3, 0] }); flowers(k, 0.5, 2.5, 0, 0.45, 6, [PAL.flowerPink, PAL.flowerWhite, PAL.plum]);
      if (!k.lod) for (let i = 0; i < 5; i++) { const a = i * 1.3; k.add(blob(0.09, { detail: 0, sy: 2.2 }), PAL.leaf, { at: [0.5 + Math.cos(a) * 0.22, 2.2, Math.sin(a) * 0.22], ao: false }); } }
    return wrap(k, { shadow: [1.2, 1.2, 0.5] }); }
  function bench(o = {}) { const k = new Kit(o.seed || 82, o.lod), L = o.len || 2.0, iron = o.iron || '#2f3b36', wood = o.wood || PAL.woodLight;
    [-1, 1].forEach(s => { const x = s * (L / 2 - 0.12); k.add(cbox(0.07, 0.46, 0.07, 0), iron, { at: [x, 0, 0.26] }); k.add(cbox(0.07, 0.46, 0.07, 0), iron, { at: [x, 0, -0.2] }); k.add(cbox(0.07, 0.07, 0.6, 0), iron, { at: [x, 0.39, 0.03] }); k.add(cbox(0.07, 0.62, 0.07, 0), iron, { at: [x, 0.4, -0.26, 0, -0.32] }); k.add(cbox(0.14, 0.04, 0.16, 0), iron, { at: [x, 0, 0.26] }); k.add(cbox(0.14, 0.04, 0.16, 0), iron, { at: [x, 0, -0.2] }); });   // cast-iron ends
    [-1, 1].forEach(s => { k.add(cbox(0.07, 0.07, 0.62, 0), iron, { at: [s * (L / 2 - 0.12), 0.64, 0.02] }); k.add(cbox(0.07, 0.2, 0.07, 0), iron, { at: [s * (L / 2 - 0.12), 0.46, 0.3] }); });   // armrests
    for (let i = 0; i < 4; i++) k.add(cbox(L, 0.05, 0.12, 0), wood, { at: [0, 0.46, 0.22 - i * 0.14], grad: [0.9, 1.06], jit: 0.06 });
    for (let i = 0; i < 3; i++) k.add(cbox(L, 0.12, 0.04, 0), wood, { at: [0, 0.6 + i * 0.15, -0.26 - i * 0.045, 0, -0.32], grad: [0.9, 1.06], jit: 0.06 });
    return wrap(k, { shadow: [L + 0.6, 1.2, 0.55] }); }
  function planter(o = {}) { const k = new Kit(o.seed || 83, o.lod), w = o.w || 1.8;
    k.add(cbox(w, 0.55, 0.7, 0.05), PAL.wood, { grad: [0.78, 1.02] }); if (!k.lod) [0.12, 0.3].forEach(y => k.add(cbox(w + 0.02, 0.04, 0.72, 0), PAL.wood2, { at: [0, y, 0] }));
    k.add(cbox(w + 0.12, 0.06, 0.82, 0.02), PAL.woodLight, { at: [0, 0.55, 0] }); k.add(cbox(w - 0.1, 0.04, 0.6, 0), '#5a4130', { at: [0, 0.56, 0] });
    flowers(k, -w / 4, 0.6, 0, w / 2 - 0.05, 6, [PAL.flowerPink, PAL.flowerWhite, PAL.plum]); flowers(k, w / 4, 0.6, 0, w / 2 - 0.05, 6, [PAL.flowerYellow, PAL.peach, PAL.flowerWhite]);
    return wrap(k, { shadow: [w + 0.8, 1.4, 0.5] }); }
  function bin(o = {}) { const k = new Kit(o.seed || 84, o.lod), c = o.col || '#4f6e5a';
    k.add(lathe([[0.26, 0], [0.3, 0.06], [0.3, 0.8], [0.33, 0.84], [0.33, 0.9], [0.3, 0.92]], 10), c, { grad: [0.8, 1.06] }); if (!k.lod) [0.25, 0.55].forEach(y => k.add(lathe([[0.305, 0], [0.305, 0.05]], 10), mix2(c, PAL.ink), { at: [0, y, 0] }));
    k.add(lathe([[0.32, 0], [0.24, 0.12], [0.06, 0.18], [0.0, 0.2]], 10), c, { at: [0, 0.92, 0] }); return wrap(k, { shadow: [1, 1, 0.5] }); }
  function busShelter(o = {}) { const k = new Kit(o.seed || 85, o.lod), c = o.col || '#3f6b55', W = 4.2, D = 1.6, H = 2.6;
    k.add(cbox(W + 0.6, 0.12, D + 0.6, 0.04), PAL.stone, { grad: [0.85, 1] });
    [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([x, z]) => k.add(cbox(0.14, H, 0.14, 0.03), c, { at: [x, 0.12, z], grad: [0.85, 1.05] }));
    k.add(cbox(W, H - 0.5, 0.05, 0), PAL.glass, { at: [0, 0.4, -D / 2], bucket: 'glass', to: PAL.glass2, ao: false }); [-1, 1].forEach(s => k.add(cbox(0.05, H - 0.5, D - 0.2, 0), PAL.glass, { at: [s * W / 2, 0.4, 0], bucket: 'glass', to: PAL.glass2, ao: false }));
    [0.4, H - 0.12].forEach(y => k.add(cbox(W, 0.08, 0.1, 0), c, { at: [0, y, -D / 2] }));
    k.add(prism([[-D / 2 - 0.4, 0], [D / 2 + 0.5, 0], [D / 2 + 0.5, 0.12], [0, 0.42], [-D / 2 - 0.4, 0.14]], W + 0.5), c, { at: [0, H + 0.12, 0, Math.PI / 2], grad: [0.85, 1.05] });
    k.add(cbox(W + 0.5, 0.06, D + 0.8, 0), '#e9dcc0', { at: [0, H + 0.05, 0.05] });
    k.add(cbox(W - 0.6, 0.06, 0.4, 0), PAL.woodLight, { at: [0, 0.55, -D / 2 + 0.3] }); [-1.4, 1.4].forEach(x => k.add(cbox(0.06, 0.45, 0.3, 0), c, { at: [x, 0.12, -D / 2 + 0.3] }));
    k.add(cbox(0.08, 3.0, 0.08, 0), c, { at: [W / 2 + 0.5, 0, D / 2 + 0.3] }); k.add(lathe([[0.32, 0], [0.32, 0.06]], 12), PAL.trim, { at: [W / 2 + 0.5, 3.0, D / 2 + 0.3, 0, Math.PI / 2] }); k.add(lathe([[0.25, 0], [0.25, 0.08]], 12), '#3a78c2', { at: [W / 2 + 0.5, 3.0, D / 2 + 0.3, 0, Math.PI / 2] });
    k.add(cbox(0.7, 0.9, 0.04, 0), PAL.cream, { at: [-W / 2 + 0.6, 1.0, -D / 2 + 0.06], ao: false });
    k.shade(-W / 2, 0, -D / 2, W / 2, H, D / 2, 0.85); return wrap(k, { shadow: [W + 1.5, D + 1.5, 0.55] }); }
  // market stall: posts with feet, plank counter, striped canopy with scallops, produce in crates, a chalk price sign
  function marketStall(o = {}) { const k = new Kit(o.seed || 86, o.lod), c1 = o.c1 || PAL.barn, c2 = o.c2 || PAL.cream, W = 3.0, D = 1.8, R = k.R;
    [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].forEach(([x, z]) => { k.add(cbox(0.12, z < 0 ? 2.75 : 2.35, 0.12, 0.03), PAL.wood, { at: [x, 0, z], grad: [0.8, 1.02] }); k.add(cbox(0.24, 0.1, 0.24, 0.03), PAL.wood2, { at: [x, 0, z] }); });
    k.add(cbox(W + 0.1, 0.1, D * 0.62, 0.03), PAL.woodLight, { at: [0, 0.9, D * 0.15] }); if (!k.lod) for (let i = 0; i < 5; i++) k.add(cbox((W + 0.1) / 5 - 0.03, 0.82, 0.05, 0), PAL.wood, { at: [-W / 2 + (i + 0.5) * W / 5, 0.08, D / 2 + 0.02], jit: 0.08, grad: [0.85, 1.02] }); else k.add(cbox(W, 0.82, 0.05, 0), PAL.wood, { at: [0, 0.08, D / 2 + 0.02] });
    awning(k, -W / 2 - 0.15, W / 2 + 0.15, 2.85, -D / 2 - 0.1, D + 0.55, 0.25, c1, c2, 6);
    const goods = o.goods || [PAL.apple, PAL.flowerYellow, '#7bb24a', PAL.peach];
    goods.forEach((g, i) => { const x = -W / 2 + 0.45 + i * (W - 0.9) / (goods.length - 1); k.add(cbox(0.6, 0.18, 0.5, 0.03), PAL.woodLight, { at: [x, 1.0, D * 0.15, (R() - 0.5) * 0.2], grad: [0.82, 1] });
      if (!k.lod) for (let q = 0; q < 9; q++) k.add(OCTA(0.08), g, { at: [x - 0.18 + (q % 3) * 0.18, 1.22 + (q === 4 ? 0.06 : 0), D * 0.15 - 0.14 + Math.floor(q / 3) * 0.14], ao: false, jit: 0.1 }); else k.add(cbox(0.5, 0.1, 0.4, 0), g, { at: [x, 1.18, D * 0.15] }); });
    k.add(cbox(0.4, 0.3, 0.04, 0), '#2f3a35', { at: [W / 2 - 0.35, 1.0, D / 2 + 0.1, 0, -0.2] });
    k.add(lathe([[0.18, 0], [0.24, 0.3], [0.26, 0.32]], 8), '#c49a6c', { at: [-W / 2 - 0.4, 0, D / 2 + 0.2] }); k.add(blob(0.2, { detail: 0, sy: 0.5 }), PAL.apple, { at: [-W / 2 - 0.4, 0.3, D / 2 + 0.2], ao: false });
    k.shade(-W / 2, 0, -D / 2, W / 2, 2.4, D / 2 + 0.4, 0.85); return wrap(k, { shadow: [W + 1.2, D + 1.4, 0.55] }); }
  // fountain: stone basins, water, a little spray (animated drops)
  function fountain(o = {}) { const k = new Kit(o.seed || 87, o.lod), R0 = o.r || 4;
    k.add(lathe([[R0, 0], [R0 + 0.05, 0.5], [R0 - 0.1, 0.62], [R0 - 0.45, 0.62], [R0 - 0.45, 0.2]], 24), PAL.stone, { grad: [0.8, 1.05] }); k.add(lathe([[R0 - 0.45, 0], [R0 - 0.45, 0.02]], 24), PAL.glass, { at: [0, 0.48, 0], to: '#8fc8d8', bucket: 'glass', ao: false });
    k.add(lathe([[0.5, 0], [0.38, 0.4], [0.3, 1.2], [0.42, 1.5]], 10), PAL.stone, { at: [0, 0.4, 0], grad: [0.85, 1.05] });
    k.add(lathe([[0.3, 0], [1.4, 0.35], [1.45, 0.5], [1.25, 0.5]], 14), PAL.stone, { at: [0, 1.9, 0], grad: [0.85, 1.05] }); k.add(lathe([[1.25, 0], [1.25, 0.02]], 14), PAL.glass, { at: [0, 2.32, 0], to: '#8fc8d8', bucket: 'glass', ao: false });
    k.add(lathe([[0.18, 0], [0.12, 0.9], [0.3, 1.1], [0.0, 1.2]], 8), PAL.stone, { at: [0, 2.35, 0], grad: [0.85, 1.05] });
    if (!k.lod) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.add(blob(0.35, { detail: 0, sy: 0.5 }), PAL.leafDark, { at: [Math.cos(a) * (R0 + 0.5), 0.1, Math.sin(a) * (R0 + 0.5)], to: PAL.leaf }); if (i % 2) k.add(OCTA(0.08), PAL.flowerPink, { at: [Math.cos(a) * (R0 + 0.5), 0.32, Math.sin(a) * (R0 + 0.5)], ao: false }); }
    const g = new T.Group(), geo = new T.IcosahedronGeometry(0.08, 0), mat = new T.MeshBasicMaterial({ color: 0xdff3fb, transparent: true, opacity: 0.85 }), drops = [];
    for (let i = 0; i < 24; i++) { const m = new T.Mesh(geo, mat); g.add(m); drops.push(m); } g.position.set(0, 3.5, 0);
    k.extra.push({ obj: g, tris: 24 * 20, tick: t => drops.forEach((m, i) => { const a = i / 24 * Math.PI * 2, u = (t * 0.7 + (i % 4) / 4) % 1, r = u * 1.15; m.position.set(Math.cos(a) * r, 0.5 * Math.sin(u * Math.PI) - u * 1.1, Math.sin(a) * r); }) });
    return wrap(k, { shadow: [2 * R0 + 2, 2 * R0 + 2, 0.4] }); }
  // weeping willow: a short trunk, a dome, long hanging curtains of leaves
  function willow(o = {}) { const k = new Kit(o.seed || 88, o.lod), s = o.s || 1, R = k.R;
    k.add(lathe([[0.7, 0], [0.45, 0.3], [0.36, 1.5], [0.3, 3.2]].map(([r, y]) => [r * s, y * s]), 7), PAL.bark2, { to: PAL.bark, grad: [0.75, 1] });
    k.add(blob(2.6 * s, { detail: k.lod ? 0 : 1, lump: 0.12, sy: 0.6 }), '#4e7c3c', { at: [0, 4.6 * s, 0], to: '#a3c46a', worldGrad: [3.5 * s, 6.2 * s] });
    const n = k.lod ? 10 : 22; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R() * 0.2, r = (2.1 + R() * 0.4) * s, len = (2.4 + R() * 1.2) * s;
      k.add(blob(0.55 * s, { detail: 0, lump: 0.2, sy: len / (0.55 * s) / 2, seed: i }), '#4a7a3a', { at: [Math.cos(a) * r, 4.4 * s - len / 2, Math.sin(a) * r, -a], to: '#97bd5e', worldGrad: [2 * s, 5 * s], jit: 0.05 }); }
    return wrap(k, { shadow: [6 * s, 6 * s, 0.7], groundAO: 0.72, groundH: 0.5 }); }

  // ---------- Ranch Town: Town Hall with clock tower ----------
  function townHall(o = {}) { const k = new Kit(o.seed || 91, o.lod), wall = o.wall || '#efe2c6', wall2 = '#e0cfae', trim = PAL.trim, stone = '#c9bda6', roof = PAL.slate, roof2 = PAL.slate2, cu = '#5f9e8a', cu2 = '#4a8170';
    const W = 26, D = 12, Y0 = 0.7, H = 7.4, FZ = D / 2;
    ground(k, 9, 6, '#ddd0b4', '#cfc29f', 0.02, 24, 2, [0, 0.01, 9]);
    k.add(cbox(W + 0.8, Y0, D + 0.8, 0.1), stone, { grad: [0.8, 1] });
    k.add(cbox(W, H, D, 0.08), wall, { at: [0, Y0, 0], grad: [0.92, 1.04] });
    if (!k.lod) for (let y = Y0 + 0.4; y < Y0 + H - 0.5; y += 0.7) [-1, 1].forEach(s => [[s * W / 2, FZ], [s * W / 2, -FZ]].forEach(([x, z]) => k.add(cbox(0.7, 0.32, 0.7, 0.04), (Math.round(y / 0.7) % 2) ? stone : '#d6cbb5', { at: [x - s * (Math.round(y / 0.7) % 2 ? 0.1 : 0), y, z] })));   // corner stones
    k.add(cbox(W + 0.3, 0.3, D + 0.3, 0.06), trim, { at: [0, Y0 + 3.4, 0] }); k.add(cbox(W + 0.7, 0.42, D + 0.7, 0.08), trim, { at: [0, Y0 + H - 0.2, 0] }); k.add(cbox(W + 0.5, 0.16, D + 0.5, 0.04), trim, { at: [0, Y0 + H - 0.42, 0] });
    if (!k.lod) for (let i = 0; i < 20; i++) k.add(cbox(0.18, 0.2, 0.2, 0), trim, { at: [-W / 2 + 0.4 + i * (W - 0.8) / 19, Y0 + H - 0.62, FZ + 0.18] });
    hipRoof(k, W, D, Y0 + H + 0.2, 3.4, 0.6, roof, roof2, trim);
    const archWin = (x, y, z, ry, w, h) => { windowAt(k, x, y, z, ry, { w, h, shutter: null }); k.push().at(x, y + h + 0.1, z, ry); k.add(prism([...Array(7)].map((_, i) => { const a = Math.PI - i / 6 * Math.PI; return [Math.cos(a) * (w / 2 + 0.12), Math.sin(a) * (w / 2 + 0.12) * 0.7]; }), 0.16), trim, { at: [0, 0.05, 0.08] }); k.pop(); };
    [-11, -8, -4.6, 4.6, 8, 11].forEach(x => { archWin(x, Y0 + 0.9, FZ + 0.05, 0, 1.1, 1.7); archWin(x, Y0 + 4.2, FZ + 0.05, 0, 1.1, 1.6); if (!k.lod) archWin(x, Y0 + 0.9, -FZ - 0.05, Math.PI, 1.1, 1.7); });
    [-1, 1].forEach(s => [-2.5, 2.5].forEach(z => { archWin(s * (W / 2 + 0.05), Y0 + 0.9, z, s * Math.PI / 2, 1.1, 1.7); archWin(s * (W / 2 + 0.05), Y0 + 4.2, z, s * Math.PI / 2, 1.1, 1.6); }));
    // portico: steps, four columns, a pediment
    const PW = 7.4, PZ = FZ + 2.4; for (let s = 0; s < 4; s++) k.add(cbox(PW + 2.2 - s * 0.3, (s + 1) * Y0 / 4 + 0.02, 3.6 - s * 0.6, 0.04), stone, { at: [0, 0, FZ + 1.8 + s * 0.3], grad: [0.85, 1.03] });
    [-3.2, -1.1, 1.1, 3.2].forEach(x => { k.add(cbox(0.75, 0.3, 0.75, 0.05), trim, { at: [x, Y0, PZ] }); k.add(lathe([[0.3, 0], [0.27, 4.6]], 10), trim, { at: [x, Y0 + 0.3, PZ], grad: [0.88, 1.04] }); k.add(cbox(0.78, 0.3, 0.78, 0.05), trim, { at: [x, Y0 + 4.9, PZ] }); });
    k.add(cbox(PW + 0.4, 0.6, 3.0, 0.06), trim, { at: [0, Y0 + 5.2, FZ + 1.2] }); k.add(prism([[-PW / 2 - 0.4, 0], [PW / 2 + 0.4, 0], [0, 1.9]], 3.2), wall, { at: [0, Y0 + 5.8, FZ + 1.2], grad: [0.95, 1.03] });
    k.add(prism([[-PW / 2 - 0.6, 0], [PW / 2 + 0.6, 0], [PW / 2 + 0.6, 0.2], [0, 2.15], [-PW / 2 - 0.6, 0.2]], 0.3), trim, { at: [0, Y0 + 5.75, FZ + 2.8] }); k.add(prism([[-PW / 2 + 0.3, 0], [PW / 2 - 0.3, 0], [0, 1.4]], 0.06), wall2, { at: [0, Y0 + 6.0, FZ + 2.98] });
    k.add(lathe([[0.45, 0], [0.45, 0.05]], 14), PAL.butter, { at: [0, Y0 + 6.55, FZ + 3.0, 0, Math.PI / 2] });
    k.add(cbox(1.8, 3.0, 0.1, 0.02), '#6b3f2a', { at: [0, Y0, FZ + 0.06], grad: [0.85, 1.02] }); k.add(prism([...Array(7)].map((_, i) => { const a = Math.PI - i / 6 * Math.PI; return [Math.cos(a) * 0.9, Math.sin(a) * 0.6]; }), 0.06), PAL.glass, { at: [0, Y0 + 3.0, FZ + 0.06], bucket: 'glass', to: PAL.glass2, ao: false });
    lantern(k, -1.4, Y0 + 2.4, FZ + 0.05, 0); lantern(k, 1.4, Y0 + 2.4, FZ + 0.05, 0);
    k.shade(-PW / 2 - 0.5, Y0, FZ, PW / 2 + 0.5, Y0 + 5.2, PZ + 0.5, 0.8);
    // clock tower rising from the middle
    const TY = Y0 + H + 1.0, TS = 4.6;
    const SH = 8.2; k.add(cbox(TS, SH, TS, 0.08), wall, { at: [0, TY - 1.5, -0.5], grad: [0.9, 1.05] }); k.add(cbox(TS + 0.5, 0.35, TS + 0.5, 0.06), trim, { at: [0, TY - 1.5 + SH, -0.5] }); k.add(cbox(TS + 0.3, 0.25, TS + 0.3, 0.05), trim, { at: [0, TY + 2.0, -0.5] });
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ry => { k.push().at(0, TY + 4.4, -0.5, ry).at(0, 0, TS / 2 + 0.05);
      k.add(lathe([[1.15, 0], [1.15, 0.12], [1.0, 0.14]], 18), trim, { at: [0, 0, 0, 0, Math.PI / 2] }); k.add(lathe([[1.0, 0], [1.0, 0.02]], 18), '#fbf6ea', { at: [0, 0, 0.12, 0, Math.PI / 2], ao: false });
      if (!k.lod) for (let h = 0; h < 12; h++) { const a = h / 12 * Math.PI * 2; k.add(cbox(0.07, h % 3 ? 0.1 : 0.2, 0.03, 0), PAL.ink, { at: [Math.sin(a) * 0.82, Math.cos(a) * 0.82 - 0.05, 0.16, 0, 0, -a], ao: false }); }
      k.add(cbox(0.08, 0.55, 0.03, 0), PAL.ink, { at: [0, 0, 0.18], ao: false }); k.add(cbox(0.06, 0.75, 0.03, 0), PAL.ink, { at: [0, 0, 0.2, 0, 0, -2.1], ao: false }); k.pop(); });
    // belfry: open arches, then a copper pyramid, a ball and a weathervane
    const BY = TY - 1.5 + SH + 0.35; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.6, 2.4, 0.6, 0.05), wall, { at: [a * 1.8, BY, -0.5 + b * 1.8] }));
    k.add(lathe([[0.45, 0], [0.55, 0.6], [0.2, 0.8]], 10), PAL.brass, { at: [0, BY + 0.9, -0.5], to: '#e8c76a' });
    k.add(cbox(TS + 0.3, 0.4, TS + 0.3, 0.06), trim, { at: [0, BY + 2.4, -0.5] });
    k.add(lathe([[3.4, 0], [0.12, 4.2]], 4), cu2, { at: [0, BY + 2.8, -0.5, Math.PI / 4], to: cu, worldGrad: [BY + 2.8, BY + 7] });
    k.add(blob(0.22, { detail: 0 }), PAL.brass, { at: [0, BY + 7.1, -0.5], ao: false }); k.add(cbox(0.05, 1.0, 0.05, 0), PAL.ink, { at: [0, BY + 7.2, -0.5], ao: false }); k.add(prism([[0, 0], [0.9, 0.1], [0.9, 0.3], [0.2, 0.25]], 0.03), PAL.ink, { at: [0, BY + 7.9, -0.5], ao: false });
    // flag, benches + planters along the front
    k.add(lathe([[0.08, 0], [0.05, 9]], 6), '#d9dcd8', { at: [-W / 2 - 1, 0, FZ + 4] }); k.add(lathe([[0.4, 0], [0.4, 0.3]], 8), stone, { at: [-W / 2 - 1, 0, FZ + 4] });
    k.add(cbox(2.4, 1.5, 0.04, 0), '#3f8f5a', { at: [-W / 2 + 0.25, 7.2, FZ + 4] }); k.add(cbox(0.6, 0.6, 0.05, 0), PAL.butter, { at: [-W / 2 + 0.3, 7.65, FZ + 4] });
    if (!k.lod) [-8, 8].forEach(x => { k.add(cbox(3.4, 0.6, 1.0, 0.06), stone, { at: [x, 0, FZ + 2.2] }); flowers(k, x, 0.62, FZ + 2.2, 3.0, 12, [PAL.flowerPink, PAL.flowerWhite, PAL.flowerYellow, PAL.plum]); });
    return wrap(k, { shadow: [W + 6, D + 10, 0.6, 0, 1.5] }); }

  // ---------- Ranch Town: stables (red board-and-batten barn, stall doors with white X braces, hay loft, cupola) ----------
  function stables(o = {}) { const k = new Kit(o.seed || 92, o.lod), red = o.red || '#b0463a', red2 = '#93392f', white = PAL.trim, roof = '#5f6b78', roof2 = '#4c5662';
    const W = 30, D = 10, H = 4.4, Y0 = 0.3, FZ = D / 2;
    ground(k, 18, 9, PAL.dirt, PAL.grass, 0.02, 20, 7, [0, 0.02, 3]);
    k.add(cbox(W + 0.4, Y0, D + 0.4, 0.06), PAL.stone, { grad: [0.8, 1] }); k.add(cbox(W, H, D, 0.06), red2, { at: [0, Y0, 0] });
    if (!k.lod) { for (let x = -W / 2 + 0.3; x < W / 2; x += 0.6) [FZ, -FZ].forEach(z => k.add(cbox(0.1, H, 0.06, 0), red, { at: [x, Y0, z], grad: [0.82, 1.03], jit: 0.04 })); for (let z = -FZ + 0.3; z < FZ; z += 0.6) [W / 2, -W / 2].forEach(x => k.add(cbox(0.06, H, 0.1, 0), red, { at: [x, Y0, z], grad: [0.82, 1.03], jit: 0.04 })); }
    else k.add(cbox(W + 0.1, H, D + 0.1, 0), red, { at: [0, Y0, 0], grad: [0.85, 1.03] });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.3, H, 0.3, 0.04), white, { at: [a * W / 2, Y0, b * FZ] })); k.add(cbox(W + 0.3, 0.25, D + 0.3, 0.05), white, { at: [0, Y0 + H - 0.25, 0] });
    gableRoof(k, { W, D, top: Y0 + H, rh: 3.0, ov: 0.6, roof, roof2, trim: white, wall: red });
    // stall doors: dutch doors, white frame and X brace
    const doorX = [-12, -7.2, -2.4, 2.4, 7.2, 12].filter((_, i) => i !== 2 && i !== 3);
    const xDoor = (x, w, h, z) => { k.add(cbox(w, h, 0.1, 0.02), red2, { at: [x, Y0, z + 0.05], grad: [0.85, 1] }); [[0, h, w + 0.2, 0.14], [0, -0.07, w + 0.2, 0.14], [0, h / 2 - 0.06, w, 0.12]].forEach(([dx, y, ww, hh]) => k.add(cbox(ww, hh, 0.14, 0), white, { at: [x + dx, Y0 + y, z + 0.1] }));
      [-1, 1].forEach(s => k.add(cbox(0.14, h, 0.14, 0), white, { at: [x + s * w / 2, Y0, z + 0.1] })); const dg = Math.atan2(h / 2, w), L = Math.hypot(w, h / 2);
      [0, 1].forEach(q => [1, -1].forEach(s => k.add(cbox(L, 0.1, 0.1, 0), white, { at: [x, Y0 + q * h / 2 + h / 4 - 0.05, z + 0.12, 0, 0, s * dg] }))); };
    doorX.forEach(x => xDoor(x, 2.2, 2.6, FZ));
    xDoor(0, 3.6, 3.6, FZ);   // big middle door
    // hay loft gable over the door, with a loft door, hay sticking out and a pulley beam
    k.add(cbox(6, 2.4, 2.0, 0.05), red, { at: [0, Y0 + H, FZ - 0.8], grad: [0.88, 1.03] }); k.push().at(0, Y0 + H + 2.4, FZ - 0.8); k.add(prism([[-3.4, 0], [3.4, 0], [0, 2.0]], 2.4), roof2, { grad: [0.9, 1.05] }); k.pop();
    k.add(prism([[-3.0, 0], [3.0, 0], [0, 1.7]], 0.1), red, { at: [0, Y0 + H + 2.4, FZ + 0.25] });
    k.add(cbox(1.6, 1.6, 0.1, 0.02), red2, { at: [0, Y0 + H + 0.5, FZ + 0.25] }); [[0, 2.15], [0, 0.4]].forEach(([dx, y]) => k.add(cbox(1.9, 0.14, 0.14, 0), white, { at: [dx, Y0 + H + y, FZ + 0.3] })); [-0.85, 0.85].forEach(x => k.add(cbox(0.14, 1.8, 0.14, 0), white, { at: [x, Y0 + H + 0.4, FZ + 0.3] }));
    if (!k.lod) for (let i = 0; i < 7; i++) k.add(blob(0.25, { detail: 0, lump: 0.3, sy: 0.5 }), '#e2c26e', { at: [-0.5 + i * 0.17, Y0 + H + 0.62, FZ + 0.45], ao: false, jit: 0.08 });
    k.add(cbox(0.2, 0.2, 1.4, 0.03), PAL.wood, { at: [0, Y0 + H + 3.0, FZ + 0.8] }); k.add(cbox(0.03, 1.4, 0.03, 0), PAL.ink, { at: [0, Y0 + H + 1.6, FZ + 1.4], ao: false });
    // windows high on the side, a cupola with a horse weathervane on the ridge
    [-13.5, -9.6, 9.6, 13.5].forEach(x => windowAt(k, x, Y0 + 2.9, FZ + 0.05, 0, { w: 0.9, h: 0.7 }));
    const CY = Y0 + H + 3.0; k.add(cbox(1.6, 1.5, 1.6, 0.04), white, { at: [6.5, CY - 0.2, 0] }); if (!k.lod) [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ry => { k.push().at(6.5, CY + 0.2, 0, ry); for (let i = 0; i < 4; i++) k.add(cbox(1.2, 0.06, 0.05, 0), red2, { at: [0, i * 0.2, 0.82, 0, -0.4] }); k.pop(); });
    k.add(lathe([[1.3, 0], [0.05, 1.1]], 4), roof2, { at: [6.5, CY + 1.3, 0, Math.PI / 4], to: roof }); k.add(cbox(0.04, 0.9, 0.04, 0), PAL.ink, { at: [6.5, CY + 2.3, 0], ao: false }); k.add(prism([[-0.4, 0], [0.3, 0], [0.45, 0.25], [0.35, 0.4], [-0.25, 0.3], [-0.45, 0.45], [-0.5, 0.2]], 0.03), PAL.ink, { at: [6.5, CY + 3.0, 0], ao: false });
    // hay bales, a water trough, a cart wheel, a lantern by the big door
    bale(k, -14.5, 0, FZ + 2.2, 0.1); bale(k, -13.3, 0, FZ + 2.3, -0.05); bale(k, -13.9, 0.55, FZ + 2.25, 0.3); bale(k, 14.5, 0, FZ + 2.6, 1.5);
    k.add(cbox(2.2, 0.6, 0.8, 0.05), PAL.wood, { at: [9.5, 0, FZ + 1.8], grad: [0.8, 1] }); k.add(cbox(2.0, 0.04, 0.6, 0), PAL.glass, { at: [9.5, 0.55, FZ + 1.8], bucket: 'glass', to: '#8fc8d8', ao: false });
    k.add(lathe([[0.7, 0], [0.7, 0.1]], 12), PAL.wood2, { at: [-9.4, 0.7, FZ + 0.35, 0, Math.PI / 2] }); k.add(lathe([[0.55, 0], [0.55, 0.12]], 12), '#5a4130', { at: [-9.4, 0.7, FZ + 0.33, 0, Math.PI / 2] });
    lantern(k, -2.4, Y0 + 3.0, FZ + 0.1, 0); lantern(k, 2.4, Y0 + 3.0, FZ + 0.1, 0);
    for (let i = 0; i < 16; i++) tuft(k, -W / 2 + k.R() * W, FZ + 0.3 + k.R() * 0.5, 1.1);
    return wrap(k, { shadow: [W + 4, D + 6, 0.6, 0, 1] }); }

  // ================= PASS 3 (29 Nov night): Vinland Forces pieces. Friendly and proud, not grim: clean sand + olive, brass, flags, flowers by the gate. =================
  const OL = '#6f7a4a', OL2 = '#56603a', SANDW = '#e6dcc2', SANDW2 = '#d4c7a6', STEEL = '#8d969b', STEEL2 = '#6e777c';
  function sandbags(k, x, z, n, rows, ry) { k.push().at(x, 0, z, ry || 0); for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) k.add(blob(0.36, { detail: 0, lump: 0.08, sy: 0.45, flatBottom: 0.6 }), '#bda77a', { at: [(i - (n - r - 1) / 2) * 0.66, 0.14 + r * 0.3, 0, (k.R() - 0.5) * 0.3, 0, 0, new T.Vector3(1, 1, 0.7)], to: '#d6c49a', jit: 0.06 }); k.pop(); }
  function flag(k, x, z, h, cols) { k.add(lathe([[0.1, 0], [0.06, h]], 6), '#d9dcd8', { at: [x, 0, z] }); k.add(lathe([[0.45, 0], [0.45, 0.3], [0.3, 0.4]], 8), PAL.stone, { at: [x, 0, z] }); k.add(blob(0.12, { detail: 0 }), PAL.brass, { at: [x, h, z], ao: false });
    k.add(cbox(2.4, 1.6, 0.04, 0), cols[0], { at: [x + 1.25, h - 1.9, z], ao: false, jit: 0 }); k.add(cbox(0.7, 0.7, 0.06, 0), cols[1], { at: [x + 0.75, h - 1.3, z], ao: false, jit: 0 }); }   // the Vinland flag: green field, gold square (same as the Town Hall flag)
  function forcesGate(o = {}) { const k = new Kit(o.seed || 101, o.lod), W = 16;
    ground(k, 14, 9, '#8d8f8c', PAL.grass, 0.02, 24, 3, [0, 0.015, 2]); k.add(cbox(W, 0.04, 14, 0), '#7d8087', { at: [0, 0.02, 2] });
    for (let z = -4; z <= 8; z += 3) k.add(cbox(0.2, 0.02, 1.6, 0), '#f2efe6', { at: [0, 0.06, z], ao: false });
    [-1, 1].forEach(s => { const x = s * (W / 2 + 0.9); k.add(cbox(2.0, 0.5, 2.0, 0.08), PAL.stone2, { at: [x, 0, 0] }); k.add(cbox(1.6, 4.2, 1.6, 0.1), SANDW, { at: [x, 0.5, 0], grad: [0.88, 1.04] });
      if (!k.lod) for (let y = 0.9; y < 4.4; y += 0.7) k.add(cbox(1.66, 0.06, 1.66, 0), SANDW2, { at: [x, y, 0] });
      k.add(cbox(2.0, 0.35, 2.0, 0.08), PAL.trim, { at: [x, 4.7, 0] }); k.add(lathe([[0.55, 0], [0.5, 0.3], [0.2, 0.6], [0.0, 0.65]], 8), OL, { at: [x, 5.05, 0] }); k.add(blob(0.12, { detail: 0 }), PAL.brass, { at: [x, 5.75, 0], ao: false });
      k.add(cbox(1.2, 0.8, 0.08, 0.02), PAL.brass, { at: [x, 2.4, 0.84], to: '#e8c76a' });   // brass crest plate
      fence(x + s * 1.5, x + s * 9); });
    function fence(a, b) { const L = Math.abs(b - a), cx = (a + b) / 2; k.add(cbox(L, 0.7, 0.5, 0.05), SANDW, { at: [cx, 0, 0], grad: [0.85, 1.02] }); k.add(cbox(L + 0.1, 0.12, 0.6, 0.03), PAL.trim, { at: [cx, 0.7, 0] });
      if (!k.lod) for (let x = Math.min(a, b) + 0.3; x < Math.max(a, b); x += 0.3) k.add(cbox(0.04, 1.4, 0.04, 0), PAL.ink, { at: [x, 0.82, 0], ao: false }); k.add(cbox(L, 0.06, 0.06, 0), PAL.ink, { at: [cx, 2.1, 0], ao: false }); }
    // sentry box on an island between the lanes
    k.push().at(0, 0, 2.5); k.add(cbox(2.6, 0.25, 4.2, 0.06), PAL.stone, {}); [-1, 1].forEach(s => k.add(cbox(0.5, 0.6, 0.5, 0.05), '#f2c14e', { at: [0, 0.25, s * 1.85] }));
    k.add(cbox(1.8, 2.5, 1.8, 0.06), SANDW, { at: [0, 0.25, 0], grad: [0.88, 1.04] }); [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ry => windowAt(k, Math.sin(ry) * 0.93, 1.15, Math.cos(ry) * 0.93, ry, { w: 1.1, h: 0.9 }));
    k.add(cbox(2.4, 0.2, 2.4, 0.06), PAL.trim, { at: [0, 2.75, 0] }); k.add(lathe([[1.7, 0], [0.1, 0.8]], 4), OL2, { at: [0, 2.95, 0, Math.PI / 4], to: OL }); lantern(k, 0.95, 2.1, 0, Math.PI / 2); k.pop();
    // barrier arms, red and white, with a counterweight
    [-1, 1].forEach(s => { k.push().at(s * 1.6, 0, 2.5 + s * 1.2, s > 0 ? 0 : Math.PI); k.add(cbox(0.5, 1.0, 0.5, 0.05), OL, { at: [0, 0, 0] }); k.add(cbox(0.7, 0.4, 0.5, 0.05), PAL.ink, { at: [-0.2, 1.0, 0] });
      for (let i = 0; i < 7; i++) k.add(cbox(0.92, 0.14, 0.14, 0), i % 2 ? '#f6f3ea' : '#c9443a', { at: [0.7 + i * 0.92, 1.12, 0], ao: false }); k.pop(); });
    flag(k, -W / 2 - 3.5, 3.5, 9, ['#3f8f5a', '#e9bd62']); flag(k, W / 2 + 3.5, 3.5, 9, [OL, '#e9bd62']);
    if (!k.lod) { sandbags(k, -W / 2 - 1.8, 4.6, 4, 2, 0); sandbags(k, W / 2 + 1.8, 4.6, 4, 2, 0); [-1, 1].forEach(s => { k.add(cbox(2.2, 0.5, 0.9, 0.05), PAL.stone, { at: [s * (W / 2 + 6), 0, 1.2] }); flowers(k, s * (W / 2 + 6), 0.52, 1.2, 2.0, 9, [PAL.flowerYellow, PAL.flowerWhite, '#c9443a']); }); }
    return wrap(k, { shadow: [W + 10, 10, 0.5, 0, 1.5] }); }
  function barracks(o = {}) { const k = new Kit(o.seed || 102, o.lod), W = 30, D = 11, Y0 = 0.6, H = 6.6, FZ = D / 2;
    ground(k, 17, 9, '#b9b39f', PAL.grass, 0.02, 24, 5, [0, 0.015, 3]);
    k.add(cbox(W + 0.6, Y0, D + 0.6, 0.08), PAL.stone2, { grad: [0.8, 1] }); k.add(cbox(W, H, D, 0.08), SANDW, { at: [0, Y0, 0], grad: [0.9, 1.04] });
    k.add(cbox(W + 0.2, 0.25, D + 0.2, 0.05), PAL.trim, { at: [0, Y0 + 3.2, 0] }); k.add(cbox(W + 0.4, 0.4, D + 0.4, 0.07), PAL.trim, { at: [0, Y0 + H - 0.3, 0] });
    k.add(cbox(W + 0.05, 0.9, D + 0.05, 0), SANDW2, { at: [0, Y0, 0] });   // darker dado band
    hipRoof(k, W, D, Y0 + H + 0.1, 2.8, 0.7, OL, OL2, PAL.trim);
    for (let x = -13; x <= 13; x += 2.6) { if (Math.abs(x) < 2) continue; windowAt(k, x, Y0 + 1.2, FZ + 0.05, 0, { w: 1.0, h: 1.4, frame: PAL.trim }); windowAt(k, x, Y0 + 4.2, FZ + 0.05, 0, { w: 1.0, h: 1.3, frame: PAL.trim }); if (!k.lod) windowAt(k, x, Y0 + 1.2, -FZ - 0.05, Math.PI, { w: 1.0, h: 1.4 }); }
    [-1, 1].forEach(s => [-2.5, 2.5].forEach(z => { windowAt(k, s * (W / 2 + 0.05), Y0 + 1.2, z, s * Math.PI / 2, { w: 1.0, h: 1.4 }); windowAt(k, s * (W / 2 + 0.05), Y0 + 4.2, z, s * Math.PI / 2, { w: 1.0, h: 1.3 }); }));
    // entrance: steps, porch on two columns, a name board, double door
    for (let s = 0; s < 3; s++) k.add(cbox(5.6 - s * 0.4, (s + 1) * Y0 / 3 + 0.02, 2.8 - s * 0.5, 0.04), PAL.stone, { at: [0, 0, FZ + 1.4 + s * 0.25] });
    [-1.9, 1.9].forEach(x => k.add(lathe([[0.25, 0], [0.22, 3.0]], 10), PAL.trim, { at: [x, Y0, FZ + 2.3] }));
    k.add(cbox(5.0, 0.4, 3.0, 0.06), PAL.trim, { at: [0, Y0 + 3.0, FZ + 1.2] }); k.add(cbox(5.2, 0.12, 3.2, 0.03), OL, { at: [0, Y0 + 3.4, FZ + 1.2] });
    k.add(cbox(1.8, 2.5, 0.1, 0.02), OL2, { at: [0, Y0, FZ + 0.06], grad: [0.85, 1.05] }); k.add(cbox(0.06, 2.4, 0.04, 0), PAL.ink, { at: [0, Y0, FZ + 0.13], ao: false });
    k.add(cbox(4.4, 0.7, 0.1, 0.02), OL2, { at: [0, Y0 + 3.6, FZ + 2.7] }); k.add(cbox(3.6, 0.12, 0.04, 0), PAL.brass, { at: [0, Y0 + 3.9, FZ + 2.77], ao: false });
    lantern(k, -1.3, Y0 + 2.2, FZ + 0.05, 0); lantern(k, 1.3, Y0 + 2.2, FZ + 0.05, 0); k.shade(-2.6, Y0, FZ, 2.6, Y0 + 3.0, FZ + 2.8, 0.82);
    // trimmed hedge + flower bed along the front, a notice board, bikes stand
    if (!k.lod) { [-1, 1].forEach(s => { k.add(cbox(10.5, 0.8, 0.9, 0.12), PAL.leafDark, { at: [s * 8.6, 0, FZ + 1.4], to: PAL.leaf, grad: [0.85, 1.05] }); flowers(k, s * 8.6, 0.8, FZ + 1.45, 10, 14, [PAL.flowerYellow, PAL.flowerWhite]); });
      k.push().at(-4.5, 0, FZ + 3.4); [-0.7, 0.7].forEach(x => k.add(cbox(0.1, 1.9, 0.1, 0), PAL.wood, { at: [x, 0, 0] })); k.add(cbox(1.7, 1.0, 0.08, 0.02), PAL.wood, { at: [0, 0.9, 0] }); k.add(cbox(1.5, 0.8, 0.04, 0), '#c9b080', { at: [0, 1.0, 0.05] }); [[-0.4, 1.4, PAL.cream], [0.3, 1.25, PAL.flowerYellow], [-0.2, 1.1, PAL.sky]].forEach(([x, y, c]) => k.add(cbox(0.4, 0.3, 0.02, 0), c, { at: [x, y, 0.08], ao: false })); k.pop(); }
    return wrap(k, { shadow: [W + 5, D + 8, 0.55, 0, 1.5] }); }
  function watchtower(o = {}) { const k = new Kit(o.seed || 103, o.lod), PH = 8, S = 1.8;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const lean = 0.06; k.add(cbox(0.3, PH + 0.3, 0.3, 0.05), PAL.wood, { at: [a * S, 0, b * S, 0, -b * lean, a * lean], grad: [0.8, 1.02] }); k.add(cbox(0.6, 0.35, 0.6, 0.05), PAL.stone, { at: [a * (S + 0.25), 0, b * (S + 0.25)] }); });
    if (!k.lod) [2.2, 5.0].forEach(y => [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ry => { k.push().at(0, y, 0, ry).at(0, 0, S + 0.12 - y * 0.06); const L = 2 * (S + 0.3 - y * 0.06); [1, -1].forEach(s => k.add(cbox(Math.hypot(L, 2.6) , 0.14, 0.12, 0), PAL.wood2, { at: [0, 1.3, 0, 0, 0, s * Math.atan2(2.6, L)] })); k.add(cbox(L, 0.16, 0.14, 0), PAL.wood2, { at: [0, 0, 0] }); k.pop(); }));
    k.add(cbox(5.0, 0.3, 5.0, 0.06), PAL.woodLight, { at: [0, PH, 0] });
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(ry => { k.push().at(0, PH + 0.3, 0, ry); k.add(cbox(4.6, 1.0, 0.1, 0.02), PAL.woodLight, { at: [0, 0, 2.4], grad: [0.85, 1.03] }); k.add(cbox(4.8, 0.12, 0.2, 0), PAL.wood2, { at: [0, 1.0, 2.4] }); k.pop(); });
    k.add(cbox(3.0, 2.0, 3.0, 0.05), SANDW, { at: [0, PH + 0.3, -0.4], grad: [0.88, 1.04] }); [0, Math.PI / 2, -Math.PI / 2].forEach(ry => windowAt(k, Math.sin(ry) * 1.55, PH + 1.1, -0.4 + Math.cos(ry) * 1.55, ry, { w: 1.6, h: 0.8 }));
    k.add(lathe([[3.8, 0], [3.6, 0.2], [0.1, 1.5]], 4), OL2, { at: [0, PH + 2.3, 0, Math.PI / 4], to: OL });
    k.push().at(1.9, PH + 1.6, 1.9, Math.PI / 4); k.add(lathe([[0.25, 0], [0.32, 0.5], [0.28, 0.55]], 10), STEEL2, { at: [0, 0, 0, 0, Math.PI / 2 - 0.3] }); k.add(lathe([[0.28, 0], [0.28, 0.02]], 10), PAL.warm, { at: [0, 0.16, 0.52, 0, Math.PI / 2 - 0.3], bucket: 'glow' }); k.pop();
    k.push().at(0, 0, S + 0.6, 0, -0.18); [-0.3, 0.3].forEach(x => k.add(cbox(0.08, PH + 0.6, 0.08, 0), PAL.wood2, { at: [x, 0, 0] })); if (!k.lod) for (let y = 0.4; y < PH; y += 0.4) k.add(cbox(0.6, 0.05, 0.05, 0), PAL.wood2, { at: [0, y, 0] }); k.pop();
    flag(k, -1.6, -1.6, PH + 5, ['#3f8f5a', '#e9bd62']);
    return wrap(k, { shadow: [6, 6, 0.5] }); }
  // aircraft hangar: a barrel-vault roof with ribs, tall sliding doors with panels, a side door, a windsock
  function hangarK(o = {}) { const k = new Kit(o.seed || 104, o.lod), W = 30, L = 32, Hc = 12, n = k.lod ? 10 : 18;
    ground(k, 22, 22, '#9a9c98', PAL.grass, 0.02, 24, 4, [0, 0.015, 6]); k.add(cbox(W + 3, 0.35, L + 3, 0.06), '#b5b2a8', { grad: [0.85, 1] });
    k.add(cbox(W, 1.6, L, 0.05), SANDW2, { at: [0, 0.35, 0] });   // low concrete wall
    const arc = i => { const a = Math.PI * i / n; return [Math.cos(a) * W / 2, 1.95 + Math.sin(a) * (Hc - 1.95)]; };
    const S = new Soup([0, 5, 0]); for (let i = 0; i < n; i++) { const [x0, y0] = arc(i), [x1, y1] = arc(i + 1); S.quad([x0, y0, -L / 2], [x1, y1, -L / 2], [x1, y1, L / 2], [x0, y0, L / 2]); }
    k.add(S.p, STEEL2, { to: STEEL, worldGrad: [2, Hc], ao: false });
    if (!k.lod) for (let r = 0; r <= 8; r++) { const z = -L / 2 + r * L / 8; for (let i = 0; i < n; i++) { const [x0, y0] = arc(i), [x1, y1] = arc(i + 1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; k.add(cbox(Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.14, 0.22, 0), STEEL2, { at: [mx * 1.01, my * 1.0 + 0.02, z, 0, 0, Math.atan2(y1 - y0, x1 - x0)], ao: false }); } }
    const F = new Soup([0, 5, -1]); for (let i = 0; i < n; i++) { const [x0, y0] = arc(i), [x1, y1] = arc(i + 1); F.tri([0, 1.95, 0], [x0, y0, 0], [x1, y1, 0], [0, 5, -1]); }
    k.add(F.p, SANDW, { at: [0, 0, L / 2 - 0.05], grad: [0.9, 1.04] }); k.add(F.p, SANDW, { at: [0, 0, -L / 2 + 0.05, Math.PI], grad: [0.9, 1.04] });
    k.add(cbox(W * 0.66, 8.5, 0.3, 0.04), STEEL, { at: [0, 0.35, L / 2 + 0.1], grad: [0.85, 1.04] });
    if (!k.lod) for (let i = 0; i < 8; i++) { k.add(cbox(0.08, 8.4, 0.08, 0), STEEL2, { at: [-W * 0.33 + (i + 0.5) * W * 0.66 / 8, 0.4, L / 2 + 0.3], ao: false }); }
    k.add(cbox(W * 0.66, 0.6, 0.6, 0.05), OL, { at: [0, 8.85, L / 2 + 0.2] }); k.add(cbox(W * 0.66, 1.0, 0.1, 0), '#fbf5e8', { at: [0, 9.6, L / 2 + 0.1] }); k.add(cbox(W * 0.5, 0.5, 0.06, 0), OL2, { at: [0, 9.85, L / 2 + 0.16], ao: false });
    k.add(cbox(1.2, 2.4, 0.1, 0.02), OL2, { at: [W / 2 - 3, 0.35, L / 2 + 0.05] }); lantern(k, W / 2 - 1.9, 2.6, L / 2 + 0.05, 0);
    k.add(cbox(0.12, 7, 0.12, 0), PAL.trim, { at: [W / 2 + 4, 0, L / 2 + 4] }); k.add(lathe([[0.45, 0], [0.18, 2.4]], 8), '#f08a3a', { at: [W / 2 + 4.4, 6.6, L / 2 + 4, 0, 0, -Math.PI / 2 + 0.3] }); [0.6, 1.4].forEach(t => k.add(lathe([[0.42 - t * 0.11, 0], [0.4 - t * 0.11, 0.3]], 8), '#f6f3ea', { at: [W / 2 + 4.4 + t * Math.cos(0.3), 6.6 + t * Math.sin(0.3), L / 2 + 4, 0, 0, -Math.PI / 2 + 0.3], ao: false }));
    if (!k.lod) { k.add(cbox(1.6, 1.6, 1.0, 0.06), OL, { at: [-W / 2 - 1.5, 0.35, L / 2 - 3] }); k.add(lathe([[0.4, 0], [0.4, 1.0]], 10), '#c9443a', { at: [-W / 2 - 3.0, 0.35, L / 2 - 1.5] }); k.add(lathe([[0.4, 0], [0.4, 1.0]], 10), '#5f7e8a', { at: [-W / 2 - 3.0, 0.35, L / 2 - 0.5] }); }
    return wrap(k, { shadow: [W + 8, L + 8, 0.5] }); }

  // ---------------- countryside town pieces (30 Nov, Dev OK'd the Countryside plan) ----------------
  // the little red schoolhouse: lap boards, bell tower with a bell, a porch with steps, a swing set and the flag
  function school(o = {}) { const k = new Kit(o.seed || 111, o.lod), red = o.red || '#b4473a', red2 = '#8e3530', white = PAL.trim, W = 16, D = 9, H = 4.6, Y0 = 0.45, FZ = D / 2;
    ground(k, 13, 10, PAL.dirt, PAL.grass, 0.02, 22, 13, [0, 0.02, 4.5]);
    k.add(cbox(W + 0.4, Y0, D + 0.4, 0.06), PAL.stone, { grad: [0.8, 1] }); k.add(cbox(W, H, D, 0.06), k.lod ? red : red2, { at: [0, Y0, 0] });
    if (!k.lod) for (let r = 0; r < Math.floor(H / 0.34); r++) [[0, FZ, W, 0], [0, -FZ, W, Math.PI], [W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2]].forEach(([x, z, len, ry]) => k.add(cbox(len, 0.35, 0.05, 0), red, { at: [x, Y0 + 0.05 + r * 0.34, z, ry, -0.07], grad: [0.84, 1.03], jit: 0.012 }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.3, H, 0.3, 0.04), white, { at: [a * W / 2, Y0, b * FZ] })); k.add(cbox(W + 0.3, 0.25, D + 0.3, 0.05), white, { at: [0, Y0 + H - 0.25, 0] });
    gableRoof(k, { W, D, top: Y0 + H, rh: 2.6, ov: 0.5, roof: PAL.slate, roof2: PAL.slate2, trim: white, wall: red });
    [-6, -3.4, 3.4, 6].forEach(x => { windowAt(k, x, Y0 + 1.2, FZ + 0.05, 0, { w: 1.1, h: 1.7 }); windowAt(k, x, Y0 + 1.2, -FZ - 0.05, Math.PI, { w: 1.1, h: 1.7 }); });
    [-1, 1].forEach(s => windowAt(k, s * (W / 2 + 0.05), Y0 + 1.2, 0, s * Math.PI / 2, { w: 1.1, h: 1.7 }));
    // porch: door, little gable roof on two posts, steps
    k.add(cbox(1.5, 2.5, 0.1, 0.02), '#3f6b55', { at: [0, Y0, FZ + 0.06], grad: [0.85, 1.02] }); k.add(cbox(1.9, 0.18, 0.18, 0.03), white, { at: [0, Y0 + 2.5, FZ + 0.1] }); [-0.85, 0.85].forEach(x => k.add(cbox(0.16, 2.5, 0.16, 0.03), white, { at: [x, Y0, FZ + 0.1] }));
    k.add(cbox(3.4, 0.2, 2.4, 0.04), PAL.woodLight, { at: [0, Y0 - 0.2, FZ + 1.2] }); for (let s = 0; s < 2; s++) k.add(cbox(2.2, (Y0 / 2) * (2 - s), 0.4, 0.03), PAL.woodLight, { at: [0, 0, FZ + 2.6 + s * 0.38], grad: [0.8, 1.02] });
    [-1.4, 1.4].forEach(x => k.add(cbox(0.2, 2.75, 0.2, 0.04), white, { at: [x, Y0, FZ + 2.2] }));
    k.push().at(0, Y0 + 2.75, FZ + 1.15); k.add(prism([[-1.9, 0], [1.9, 0], [0, 1.1]], 2.5), PAL.slate2, { grad: [0.9, 1.05] }); k.add(prism([[-1.6, 0], [1.6, 0], [0, 0.85]], 0.1), white, { at: [0, 0.05, 1.22] }); k.pop();
    k.shade(-1.9, Y0, FZ, 1.9, Y0 + 2.7, FZ + 2.4, 0.82);
    // bell tower on the ridge
    const TY = Y0 + H + 1.2; k.add(cbox(2.0, 2.0, 2.0, 0.05), white, { at: [0, TY, -FZ + 2.4] });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.22, 1.5, 0.22, 0.03), white, { at: [a * 0.85, TY + 2.0, -FZ + 2.4 + b * 0.85] }));
    k.add(lathe([[0.42, 0], [0.36, 0.15], [0.22, 0.55], [0.05, 0.65]], o.lod ? 5 : 8), PAL.brass, { at: [0, TY + 2.35, -FZ + 2.4], ao: false });
    k.add(cbox(2.3, 0.2, 2.3, 0.04), white, { at: [0, TY + 3.5, -FZ + 2.4] }); k.add(lathe([[1.55, 0], [0.04, 1.6]], 4), PAL.slate2, { at: [0, TY + 3.7, -FZ + 2.4, Math.PI / 4], to: PAL.slate });
    lantern(k, 1.15, Y0 + 2.0, FZ + 0.05, 0);
    // yard: swing set, flag, flower bed, a hopscotch of stepping stones
    if (!k.lod) { const sx = 7.5, sz = FZ + 6.5; [-1, 1].forEach(s => { [-1, 1].forEach(t => k.add(cbox(0.12, 2.9, 0.12, 0), PAL.barn, { at: [sx + s * 1.8, 0, sz + t * 0.7, 0, t * 0.24] })); });
      k.add(cbox(3.9, 0.12, 0.12, 0), PAL.barn, { at: [sx, 2.8, sz] }); [-0.8, 0.8].forEach(x => { [-0.25, 0.25].forEach(d => k.add(cbox(0.03, 2.1, 0.03, 0), PAL.ink, { at: [sx + x + d, 0.7, sz], ao: false })); k.add(cbox(0.7, 0.07, 0.3, 0), PAL.butter, { at: [sx + x, 0.65, sz] }); });
      stones(k, 0, FZ + 3.2, 0, FZ + 9, 0.8); flowers(k, -5, 0.1, FZ + 1.0, 4, 8, [PAL.flowerYellow, PAL.flowerPink, PAL.flowerWhite]); flowers(k, 5, 0.1, FZ + 1.0, 4, 8, [PAL.flowerBlue, PAL.flowerWhite, PAL.flowerPink]); }
    flag(k, -7.5, FZ + 6, 7, ['#3f8f5a', '#e9bd62']);
    return wrap(k, { shadow: [W + 6, D + 8, 0.5] }); }

  // Police + Fire station: brick, two red bay doors (fire side), a blue police wing, a hose tower, a fire engine and a police car out front
  function fireStation(o = {}) { const k = new Kit(o.seed || 112, o.lod), brick = PAL.brick, brick2 = PAL.brick2, trim = PAL.trim, W = 18, D = 12, H = 6.0, Y0 = 0.3, FZ = D / 2, FR = '#c4372c', BL = '#3f5f8a';
    ground(k, 13, 11, '#b9b2a2', PAL.grass, 0.02, 22, 17, [0, 0.015, 5]); k.add(cbox(10, 0.04, 8, 0), '#a8a39a', { at: [-4, 0.02, FZ + 4] });
    k.add(cbox(W + 0.4, Y0, D + 0.4, 0.06), PAL.stone, { grad: [0.8, 1] }); k.add(cbox(W, H, D, 0.06), brick2, { at: [0, Y0, 0] });
    if (!k.lod) for (let r = 0; r < Math.floor(H / 0.5); r++) k.add(cbox(W + 0.05, 0.44, D + 0.05, 0), brick, { at: [0, Y0 + 0.03 + r * 0.5, 0], grad: [0.9, 1.03], jit: 0.03 });
    k.add(cbox(W + 0.6, 0.45, D + 0.6, 0.06), trim, { at: [0, Y0 + H, 0] }); k.add(cbox(W - 0.4, 0.3, D - 0.4, 0.04), PAL.stone2, { at: [0, Y0 + H + 0.2, 0] });
    k.add(cbox(7, 1.3, 0.5, 0.06), brick, { at: [-4.5, Y0 + H + 0.4, FZ - 0.05], grad: [0.9, 1.04] }); k.add(cbox(7.4, 0.25, 0.7, 0.04), trim, { at: [-4.5, Y0 + H + 1.7, FZ - 0.05] });
    k.add(cbox(5.6, 0.9, 0.12, 0.03), FR, { at: [-4.5, Y0 + H + 0.55, FZ + 0.25] });   // FIRE sign board
    // two fire bays: tall red doors with window bands and white frames
    [-7, -2].forEach(x => { k.add(cbox(3.8, 4.1, 0.1, 0.02), FR, { at: [x, Y0, FZ + 0.06], grad: [0.82, 1.04] }); k.add(cbox(3.2, 0.6, 0.05, 0), PAL.glass, { at: [x, Y0 + 2.9, FZ + 0.13], bucket: 'glass', to: PAL.glass2, ao: false });
      if (!k.lod) for (let r = 1; r < 6; r++) k.add(cbox(3.8, 0.05, 0.05, 0), '#9e2c24', { at: [x, Y0 + r * 0.7, FZ + 0.13], ao: false });
      k.add(cbox(4.3, 0.25, 0.22, 0.03), trim, { at: [x, Y0 + 4.1, FZ + 0.1] }); [-1, 1].forEach(s => k.add(cbox(0.22, 4.1, 0.22, 0.03), trim, { at: [x + s * 2.05, Y0, FZ + 0.1] })); });
    // police wing: blue door, windows, a blue lamp over the door
    k.add(cbox(1.3, 2.4, 0.1, 0.02), BL, { at: [4.2, Y0, FZ + 0.06], grad: [0.85, 1.02] }); k.add(cbox(1.7, 0.18, 0.18, 0.03), trim, { at: [4.2, Y0 + 2.4, FZ + 0.1] });
    k.add(cbox(5.2, 0.8, 0.12, 0.03), BL, { at: [5.6, Y0 + 3.3, FZ + 0.12] }); k.add(cbox(0.3, 0.36, 0.3, 0.03), '#8fb5ff', { at: [4.2, Y0 + 2.75, FZ + 0.35], bucket: 'glow', ao: false });
    [6.6, 8.2].forEach(x => windowAt(k, x, Y0 + 1.1, FZ + 0.05, 0, { w: 1.0, h: 1.5 })); [-6, -2, 2, 6].forEach(x => windowAt(k, x, Y0 + 3.6, -FZ - 0.05, Math.PI, { w: 1.0, h: 1.3 }));
    [-1, 1].forEach(s => [-2.5, 2.5].forEach(z => windowAt(k, s * (W / 2 + 0.05), Y0 + 3.4, z, s * Math.PI / 2, { w: 1.0, h: 1.3 })));
    // hose tower at the back corner
    k.add(cbox(3, 10, 3, 0.06), brick2, { at: [-W / 2 + 1.6, Y0, -FZ + 1.6] }); if (!k.lod) for (let r = 0; r < 19; r++) k.add(cbox(3.05, 0.46, 3.05, 0), brick, { at: [-W / 2 + 1.6, Y0 + 0.03 + r * 0.52, -FZ + 1.6], grad: [0.9, 1.03], jit: 0.03 });
    k.add(cbox(3.5, 0.4, 3.5, 0.05), trim, { at: [-W / 2 + 1.6, Y0 + 10, -FZ + 1.6] }); k.add(lathe([[2.2, 0], [0.05, 1.4]], 4), PAL.slate2, { at: [-W / 2 + 1.6, Y0 + 10.4, -FZ + 1.6, Math.PI / 4], to: PAL.slate });
    k.add(cbox(0.6, 0.4, 0.06, 0), '#f3e7cf', { at: [-W / 2 + 1.6, Y0 + 8.4, -FZ + 3.13], ao: false });   // a round clock-ish plaque
    // vehicles: fire engine on the apron, a police car by the wing
    const truck = (x, z, ry, body, cab, long, h) => { k.push().at(x, 0, z, ry); k.add(cbox(2.1, h, long, 0.08), body, { at: [0, 0.55, -0.6], grad: [0.85, 1.05] }); k.add(cbox(2.1, h * 0.8, 1.6, 0.1), cab, { at: [0, 0.55, long / 2 - 0.2], grad: [0.85, 1.05] });
      k.add(cbox(1.8, 0.55, 0.05, 0), PAL.glass, { at: [0, 0.55 + h * 0.45, long / 2 + 0.6], bucket: 'glass', to: PAL.glass2, ao: false });
      [-1, 1].forEach(s => [-long / 2 + 0.6, long / 2 - 0.4].forEach(wz => k.add(lathe([[0.42, -0.14], [0.42, 0.14]], o.lod ? 6 : 10), PAL.ink, { at: [s * 1.06, 0.42, wz, 0, 0, Math.PI / 2], ao: false })));
      k.add(cbox(0.9, 0.18, 0.3, 0.02), '#ff6a5a', { at: [0, 0.55 + h * 0.8 + 0.02, long / 2 - 0.4], bucket: 'glow', ao: false }); k.pop(); };
    truck(-4.5, FZ + 4.6, 0, FR, FR, 6.2, 1.9); if (!k.lod) { k.add(cbox(0.15, 0.15, 5, 0), '#d9dcd8', { at: [-5.2, 2.55, FZ + 4.0] }); k.add(cbox(0.15, 0.15, 5, 0), '#d9dcd8', { at: [-3.8, 2.55, FZ + 4.0] }); }   // ladder on top
    truck(6, FZ + 4.2, 0.15, '#f4f1ea', BL, 3.4, 1.0);
    lantern(k, 2.6, Y0 + 2.2, FZ + 0.05, 0); if (!k.lod) { k.add(lathe([[0.22, 0], [0.22, 0.7], [0.12, 0.8]], 8), FR, { at: [1.2, 0, FZ + 1.6] }); flowers(k, 6.4, 0.1, FZ + 0.6, 3.6, 6, [PAL.flowerYellow, PAL.flowerWhite]); }   // a hydrant, flowers under the windows
    return wrap(k, { shadow: [W + 6, D + 10, 0.5] }); }

  // wooden water tower on four legs with cross braces, a ladder and a rust cone roof
  function waterTower(o = {}) { const k = new Kit(o.seed || 113, o.lod), wd = PAL.wood, wd2 = PAL.wood2, L = 2.0, HL = 9;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { k.add(cbox(0.5, 0.3, 0.5, 0.04), PAL.stone, { at: [a * L, 0, b * L] }); k.add(cbox(0.3, HL, 0.3, 0.04), wd2, { at: [a * L, 0.3, b * L], grad: [0.85, 1.03] }); });
    if (!k.lod) [3, 6].forEach(y => [[0, L, 0], [0, -L, 0], [L, 0, Math.PI / 2], [-L, 0, Math.PI / 2]].forEach(([x, z, ry]) => { k.add(cbox(2 * L, 0.14, 0.12, 0), wd, { at: [x, y, z, ry] }); k.add(cbox(Math.hypot(2 * L, 3), 0.1, 0.1, 0), wd, { at: [x, y - 1.5, z, ry, 0, Math.atan2(3, 2 * L)] }); }));
    k.add(cbox(5.6, 0.3, 5.6, 0.05), wd2, { at: [0, HL + 0.3, 0] });
    k.add(lathe([[2.7, 0], [2.7, 3.4]], o.lod ? 8 : 14), wd, { at: [0, HL + 0.6, 0], grad: [0.86, 1.04] }); if (!k.lod) [0.5, 1.7, 2.9].forEach(y => k.add(lathe([[2.75, 0], [2.75, 0.14]], 14), PAL.ink, { at: [0, HL + 0.6 + y, 0], ao: false }));
    k.add(lathe([[3.0, 0], [0.12, 1.9]], o.lod ? 8 : 14), PAL.rust2, { at: [0, HL + 4.0, 0], to: PAL.rust }); k.add(blob(0.18, { detail: 0 }), PAL.brass, { at: [0, HL + 5.95, 0], ao: false });
    if (!k.lod) { [-0.3, 0.3].forEach(x => k.add(cbox(0.06, HL + 3.6, 0.06, 0), PAL.ink, { at: [x, 0, 2.78], ao: false })); for (let y = 0.5; y < HL + 3.5; y += 0.5) k.add(cbox(0.6, 0.04, 0.04, 0), PAL.ink, { at: [0, y, 2.78], ao: false }); }
    return wrap(k, { shadow: [7, 7, 0.45] }); }

  // a country fuel stop: canopy on four posts, two pumps on an island, a little kiosk shop and a price board
  function fuelStop(o = {}) { const k = new Kit(o.seed || 114, o.lod), cn = o.col || '#3f6b55', cn2 = '#335a47';
    ground(k, 12, 9, '#a8a39a', PAL.grass, 0.015, 22, 19, [0, 0.015, 1]);
    [[-3.6, -2.6], [3.6, -2.6], [-3.6, 2.6], [3.6, 2.6]].forEach(([x, z]) => { k.add(cbox(0.6, 0.3, 0.6, 0.05), PAL.stone, { at: [x, 0, z] }); k.add(cbox(0.3, 4.3, 0.3, 0.04), PAL.trim, { at: [x, 0.3, z] }); });
    k.add(cbox(10, 0.55, 7.4, 0.08), cn2, { at: [0, 4.6, 0] }); k.add(cbox(10.2, 0.32, 7.6, 0.06), PAL.trim, { at: [0, 4.45, 0] }); k.add(cbox(9.6, 0.2, 7.0, 0.04), PAL.cream2, { at: [0, 5.15, 0], grad: [0.95, 1.02] });
    k.shade(-5, 0, -3.7, 5, 4.4, 3.7, 0.85); if (!k.lod) [-3, 0, 3].forEach(x => k.add(cbox(1.4, 0.06, 0.6, 0), '#fff6dc', { at: [x, 4.4, 0], bucket: 'glow', ao: false }));
    k.add(cbox(6, 0.25, 1.4, 0.06), PAL.stone, { at: [0, 0, 0] });
    [-1.6, 1.6].forEach(x => { k.add(cbox(0.9, 1.7, 0.6, 0.06), PAL.barn, { at: [x, 0.25, 0], grad: [0.85, 1.05] }); k.add(cbox(0.6, 0.4, 0.05, 0), PAL.glass, { at: [x, 1.35, 0.31], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(0.95, 0.2, 0.65, 0.03), PAL.trim, { at: [x, 1.95, 0] });
      if (!k.lod) k.add(cbox(0.08, 0.8, 0.08, 0), PAL.ink, { at: [x + 0.5, 0.9, 0.2], ao: false }); });
    // kiosk shop behind
    k.push().at(0, 0, -7.2); k.add(cbox(6.4, 0.3, 4.4, 0.05), PAL.stone, { grad: [0.8, 1] }); k.add(cbox(6, 3.2, 4, 0.06), PAL.cream, { at: [0, 0.3, 0], grad: [0.9, 1.03] }); k.add(cbox(6.5, 0.35, 4.5, 0.05), cn, { at: [0, 3.5, 0] });
    k.add(cbox(3.4, 1.4, 0.05, 0), PAL.glass, { at: [-1, 1.2, 2.03], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(1.0, 2.2, 0.08, 0.02), cn, { at: [2, 0.3, 2.04] }); awning(k, -2.9, 1.0, 2.9, 2.0, 0.9, 0.35, PAL.barn, PAL.cream, 6); k.pop();
    // price board on a pole
    k.add(cbox(0.2, 5, 0.2, 0.03), PAL.ink, { at: [5.8, 0, 3.6] }); k.add(cbox(1.8, 1.6, 0.2, 0.05), cn, { at: [5.8, 4.4, 3.6], grad: [0.9, 1.04] }); k.add(cbox(1.4, 0.24, 0.05, 0), PAL.butter, { at: [5.8, 5.3, 3.72], ao: false });
    if (!k.lod) [4.75, 4.35].forEach(y => k.add(cbox(1.2, 0.18, 0.05, 0), '#fbf5e8', { at: [5.8, y, 3.72], ao: false }));
    return wrap(k, { shadow: [12, 16, 0.45] }); }

  // a wooden bridge for the country lanes over the river: plank deck on stone piers, railings with posts
  // (1 Dec) o.road: the town road bridges (Town Bridge, Mill Bridge) are wider, stone-arched, with a paved deck, kerbs and stone parapets
  function bridge(o = {}) { const k = new Kit(o.seed || 115, o.lod), L = o.len || 120, W = o.w || 6.4, Y = 2.2, n = Math.max(2, Math.round(L / 18));
    for (let i = 0; i <= n; i++) { const z = -L / 2 + i * L / n; k.add(cbox(W + 1.2, Y + 0.85, 2.2, 0.1), PAL.stone2, { at: [0, -1.2, z], grad: [0.6, 1] }); }
    if (o.road) { k.add(cbox(W + 0.8, 0.7, L, 0.06), PAL.stone2, { at: [0, Y - 0.7, 0], grad: [0.8, 1] }); k.add(cbox(W - 2.4, 0.06, L + 0.2, 0), '#7d8087', { at: [0, Y, 0] });
      [-1, 1].forEach(s => { k.add(cbox(1.1, 0.18, L, 0.03), '#cfc6b2', { at: [s * (W / 2 - 0.65), Y, 0] }); k.add(cbox(0.5, 1.0, L, 0.06), PAL.stone2, { at: [s * (W / 2 + 0.15), Y, 0], grad: [0.85, 1.05] }); k.add(cbox(0.62, 0.14, L, 0.03), PAL.stone, { at: [s * (W / 2 + 0.15), Y + 1.0, 0] }); });
      [-1, 1].forEach(e => [-1, 1].forEach(s => lantern(k, s * (W / 2 + 0.15), Y + 1.15, e * (L / 2 - 0.5), s * Math.PI / 2)));
      if (!k.lod) for (let z = -L / 2 + 8; z < L / 2 - 4; z += 16) [-1, 1].forEach(s => lantern(k, s * (W / 2 + 0.15), Y + 1.15, z, s * Math.PI / 2));
      [-1, 1].forEach(e => { const RL = 14, sl = Math.atan2(Y, RL); k.add(cbox(W, 0.3, Math.hypot(RL, Y) + 0.4, 0.04), '#7d8087', { at: [0, Y / 2 - 0.3, e * (L / 2 + RL / 2), 0, e * sl] }); });
      return wrap(k, { shadow: [W + 2, L, 0.35] }); }
    k.add(cbox(W, 0.35, L, 0.05), PAL.wood2, { at: [0, Y - 0.35, 0] }); if (!k.lod) for (let i = 0; i < Math.floor(L / 0.6); i++) k.add(cbox(W - 0.1, 0.08, 0.55, 0), PAL.woodLight, { at: [0, Y, -L / 2 + 0.3 + i * 0.6], grad: [0.9, 1.02], jit: 0.05 });
    [-1, 1].forEach(s => { k.add(cbox(0.16, 0.16, L, 0.03), PAL.wood, { at: [s * (W / 2 - 0.1), Y + 1.0, 0] }); k.add(cbox(0.1, 0.1, L, 0), PAL.wood, { at: [s * (W / 2 - 0.1), Y + 0.5, 0] });
      for (let z = -L / 2; z <= L / 2 + 0.01; z += o.lod ? 6 : 2) k.add(cbox(0.2, 1.15, 0.2, 0.03), PAL.wood2, { at: [s * (W / 2 - 0.1), Y, z] }); });
    [-1, 1].forEach(e => [-1, 1].forEach(s => lantern(k, s * (W / 2 + 0.05), Y + 1.4, e * (L / 2 - 0.5), s * Math.PI / 2)));
    [-1, 1].forEach(e => { const RL = 9, sl = Math.atan2(Y, RL); k.add(cbox(W, 0.3, Math.hypot(RL, Y) + 0.4, 0.04), PAL.wood2, { at: [0, Y / 2 - 0.3, e * (L / 2 + RL / 2), 0, e * sl] }); k.add(cbox(W + 0.6, 0.4, 1.2, 0.05), PAL.stone2, { at: [0, -0.2, e * (L / 2 + RL)] }); });   // ramps down to the lane
    return wrap(k, { shadow: [W + 2, L, 0.35] }); }


  // 1 Dec (Dev: "the town centre is boring, add cars, parking, make it lively"): parked cars and pickups, a parking lot, bunting, flower beds
  function car(o = {}) { const k = new Kit(o.seed || 91, o.lod), body = o.body || PAL.barn, pick = !!o.pickup, dark = '#2c2f33', W = 1.9;
    k.add(cbox(W, 0.62, 4.5, 0.14), body, { at: [0, 0.32, 0], grad: [0.78, 1.04] });   // body (faces +z)
    k.add(cbox(W - 0.14, 0.62, pick ? 1.9 : 2.5, 0.14), body, { at: [0, 0.92, pick ? 0.35 : -0.15], grad: [0.92, 1.06] });   // cab / cabin
    k.add(cbox(W - 0.1, 0.46, 0.06, 0), PAL.glass, { at: [0, 0.98, pick ? 1.32 : 1.12, 0, -0.35], bucket: 'glass', to: PAL.glass2, ao: false });   // windscreen
    [-1, 1].forEach(sd => k.add(cbox(0.05, 0.4, pick ? 1.5 : 2.1, 0), PAL.glass, { at: [sd * (W / 2 - 0.05), 1.0, pick ? 0.35 : -0.15], bucket: 'glass', to: PAL.glass2, ao: false }));
    if (!pick) k.add(cbox(W - 0.2, 0.4, 0.06, 0), PAL.glass, { at: [0, 1.0, -1.42, 0, 0.3], bucket: 'glass', to: PAL.glass2, ao: false });
    else { k.add(cbox(W - 0.3, 0.06, 1.75, 0), '#4a3a2c', { at: [0, 0.94, -1.25] }); if (o.load) k.add(cbox(1.1, 0.55, 0.9, 0.08), o.load, { at: [0, 0.96, -1.3], grad: [0.85, 1.05] }); }
    [[-1, 1.42], [1, 1.42], [-1, -1.42], [1, -1.42]].forEach(([sx, z]) => k.add(cbox(0.32, 0.66, 0.66, 0.12), dark, { at: [sx * (W / 2 - 0.12), 0, z], ao: false }));
    [-0.62, 0.62].forEach(x => { k.add(cbox(0.36, 0.18, 0.05, 0), PAL.warm, { at: [x, 0.66, 2.25], ao: false }); k.add(cbox(0.3, 0.14, 0.05, 0), '#c0392b', { at: [x, 0.7, -2.25], ao: false }); });
    k.add(cbox(W + 0.06, 0.14, 0.12, 0.03), PAL.tin2, { at: [0, 0.34, 2.26] }); k.add(cbox(W + 0.06, 0.14, 0.12, 0.03), PAL.tin2, { at: [0, 0.34, -2.26] });
    return wrap(k, { shadow: [W + 0.5, 1.4, 4.9] }); }
  function parkingLot(o = {}) { const k = new Kit(o.seed || 92, o.lod), n = o.n || 5, bw = 2.9, L = 5.6, w = n * bw + 1, d = L + 6.5;
    k.add(cbox(w + 0.6, 0.12, d + 0.6, 0.03), PAL.stone, { at: [0, 0, 0], grad: [0.85, 1] }); k.add(cbox(w, 0.06, d, 0), '#6c7077', { at: [0, 0.1, 0], ao: false, jit: 0.02 });
    for (let i = 0; i <= n; i++) k.add(cbox(0.14, 0.02, L, 0), '#f2efe6', { at: [-w / 2 + 0.5 + i * bw, 0.16, -d / 2 + L / 2 + 0.4], ao: false });
    k.add(cbox(w - 1, 0.02, 0.14, 0), '#f2efe6', { at: [0, 0.16, -d / 2 + 0.4], ao: false });
    return wrap(k, { shadow: null }); }
  function bunting(o = {}) { const k = new Kit(o.seed || 93, o.lod), L = o.len || 28, H = 4.6, cols = [PAL.barn, PAL.butter, PAL.sky, PAL.trim, PAL.sage, PAL.rose];
    [-1, 1].forEach(s => { k.add(cbox(0.14, H + 0.3, 0.14, 0.03), PAL.wood2, { at: [s * L / 2, 0, 0], grad: [0.8, 1.05] }); k.add(cbox(0.28, 0.12, 0.28, 0.03), PAL.wood2, { at: [s * L / 2, H + 0.3, 0] }); });
    const n = Math.round(L / 0.9), sag = y => H - 0.9 * (1 - y * y);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, x = u * L / 2, y = sag(u); k.add(cbox(L / n + 0.02, 0.05, 0.05, 0), '#efe6d2', { at: [x, y, 0], ao: false, jit: 0 });
      k.add(prism([[-0.3, 0], [0.3, 0], [0, -0.7]], 0.04), cols[i % cols.length], { at: [x, y, 0], ao: false, jit: 0.02 }); }
    return wrap(k, { shadow: null }); }
  function flowerBed(o = {}) { const k = new Kit(o.seed || 94, o.lod), w = o.w || 3.2, d = o.d || 1.6, cols = [PAL.rose, PAL.butter, PAL.trim, '#d0453a', PAL.plum];
    k.add(cbox(w, 0.32, d, 0.06), PAL.stone, { grad: [0.78, 1.02] }); k.add(cbox(w - 0.24, 0.06, d - 0.24, 0), '#5a4130', { at: [0, 0.3, 0], ao: false });
    k.add(cbox(w - 0.4, 0.3, d - 0.4, 0.12), PAL.leaf, { at: [0, 0.34, 0], grad: [0.8, 1.08] });
    if (!k.lod) for (let i = 0; i < 18; i++) k.add(OCTA(0.11), cols[i % cols.length], { at: [(k.R() - 0.5) * (w - 0.6), 0.66 + k.R() * 0.06, (k.R() - 0.5) * (d - 0.6)], ao: false, jit: 0.06 });
    else k.add(cbox(w - 0.6, 0.06, d - 0.6, 0), cols[(o.seed || 0) % cols.length], { at: [0, 0.64, 0], ao: false });
    return wrap(k, { shadow: null }); }
  // far versions (o.lod = 1): no bevels, no small details, same outline and colours
  const lodWrap = fn => (o = {}) => { const p = CHAMFER_MIN; if (o.lod) CHAMFER_MIN = 99; try { return fn(o); } finally { CHAMFER_MIN = p; } };
  const ASSETS = {}; Object.entries({ ranchHome, generalStore, oak, pine, bush, rock, ranchFence, picketFence, streetLamp, bench, planter, bin, busShelter, marketStall, fountain, willow, townHall, stables, forcesGate, barracks, watchtower, hangar: hangarK, school, fireStation, waterTower, fuelStop, bridge, car, parkingLot, bunting, flowerBed }).forEach(([n, f]) => ASSETS[n] = lodWrap(f));
  const STORES = { general: { body: '#e9bd62', body2: '#d29d45', awning: '#b4473a', sign: '#3f6b55' }, cafe: { body: '#f1b48a', body2: '#dc9a70', awning: '#7d5a78', sign: '#7d5a78' },
    post: { body: '#cfe0e8', body2: '#b5cad4', awning: '#b4473a', sign: '#3f5f8a' }, feed: { body: '#9fbf8a', body2: '#82a370', awning: '#e9bd62', sign: '#7a5236' },
    clinic: { body: '#f6f1e6', body2: '#e3dccb', awning: '#4f8a86', sign: '#b4473a' }, bakery: { body: '#f3d9b0', body2: '#e0c290', awning: '#e39aa8', sign: '#9c4a38' } };
  const CARC = [PAL.barn, PAL.sky, PAL.butter, '#f3efe6', PAL.dusk, PAL.teal];
  const blocks = {   // [name, options, x, z, rot] per Countryside town block kind (block-local metres, 82 x 82 block). Used by cozy2.js and the plain 3D map.
    square: v => [['townHall', {}, 0, -25, 0], ['fountain', {}, 0, 6, 0], ...[-6, 2, 10, 18].map((z, q) => ['marketStall', { seed: 86 + q, c1: ['#b4473a', '#3f78b5', '#e9bd62', '#5f9a48'][q] }, 30, z, -Math.PI / 2]),
      ['bench', {}, -8, 6, Math.PI / 2], ['bench', {}, 8, 6, -Math.PI / 2], ['bench', {}, 0, 16, Math.PI], ...[[-14, -10], [14, -10], [-14, 22], [14, 22], [-34, 34], [34, -34]].map(([x, z]) => ['streetLamp', {}, x, z, 0]),
      ['busShelter', {}, -24, 37, 0], ['bin', {}, -20, 37.5, 0], ...[[-33, -33], [33, 34], [-30, -20], [-20, 26]].map(([x, z], q) => ['oak', { seed: 3 + q, s: 0.95 + q * 0.06 }, x, z, q]), ['planter', {}, -5, 34, 0], ['planter', {}, 5, 34, 0],
      // 1 Dec (Dev: "make it lively"): a car park by the hall, cars in it, a farm pickup unloading at the stalls, bunting over the square, flower beds round the fountain
      ['parkingLot', { n: 5 }, -29, 8, Math.PI / 2], ...[[0, CARC[0], 0], [1, CARC[1], 1], [3, CARC[2], 0], [4, CARC[4], 1]].map(([i, c, pk]) => ['car', { seed: 95 + i, body: c, pickup: !!pk }, -31.85, 8 - (-7.75 + 0.5 + (i + 0.5) * 2.9), Math.PI / 2]),
      ['car', { seed: 101, body: PAL.sage, pickup: true, load: PAL.woodLight }, 36, -16, 0], ['bunting', { len: 32 }, 0, -12, 0], ['bunting', { len: 32, seed: 97 }, 0, 25, 0],
      ...[[-6, -1], [6, -1], [-6, 13], [6, 13]].map(([x, z], q) => ['flowerBed', { seed: q }, x, z, 0])],
    shops: v => [['generalStore', STORES.general, -25, 24, 0], ['generalStore', Object.assign({ seed: 12 }, STORES.cafe), 0, 24, 0], ['generalStore', Object.assign({ seed: 13 }, STORES.post), 25, 24, 0],
      ['generalStore', Object.assign({ seed: 14 }, STORES.feed), -25, -24, Math.PI], ['generalStore', Object.assign({ seed: 15 }, STORES.clinic), 0, -24, Math.PI], ['generalStore', Object.assign({ seed: 16 }, STORES.bakery), 25, -24, Math.PI],
      ['oak', { seed: 21 }, -12, 0, 0], ['bush', { seed: 2 }, -20, 4, 0], ['bush', { seed: 5 }, -4, -3, 1], ['pine', { seed: 32 }, 33, 6, 0],
      ['parkingLot', { n: 4 }, 12, 0, 0], ['car', { seed: 120, body: CARC[3] }, 12 - 6.3 + 0.5 + 0.5 * 2.9, -2.85, 0], ['car', { seed: 121, body: CARC[5], pickup: true, load: PAL.woodLight }, 12 - 6.3 + 0.5 + 2.5 * 2.9, -2.85, 0],   // the car park behind the shops ['streetLamp', {}, -13, 36, 0], ['streetLamp', {}, 13, 36, 0], ['streetLamp', {}, -13, -36, 0], ['streetLamp', {}, 13, -36, 0],
      ...[[-31, 37, 1], [-6, 37, 1], [19, 37, 1], [-19, -37, -1], [6, -37, -1], [31, -37, -1]].map(([x, z, sd], q) => { const h = Math.abs((v.x * 7 + v.z * 3 + q * 5) | 0) % 9; return h > 5 ? null : ['car', { seed: 110 + h, body: CARC[h], pickup: h % 3 === 2, load: h === 2 ? PAL.butter : null }, x, z, sd * Math.PI / 2]; }).filter(Boolean)],   // cars parked outside the shops (a different few on each block)
    civic: v => [['school', {}, -18, 22, 0], ['fireStation', {}, 18, 21, 0], ['fuelStop', {}, 20, -25, Math.PI], ['waterTower', {}, -24, -22, 0.3], ['oak', { seed: 31 }, -4, -18, 0], ['pine', { seed: 33 }, -8, -30, 0], ['bush', { seed: 8 }, 2, -8, 0], ['bench', {}, -4, 2, 0]],
    stables: v => [['stables', {}, 0, -20, 0], ...[[-17, 15.5, Math.PI / 2, 33], [17, 15.5, Math.PI / 2, 33], [0, -1, 0, 34], [0, 32, 0, 34]].map(([x, z, r, len]) => ['ranchFence', { len }, x, z, r]), ['oak', { seed: 41 }, 32, 30, 0], ['oak', { seed: 42 }, -32, 32, 1]] };
  root.VCK = Object.assign({ PAL, Kit, cbox, lathe, prism, blob, version: '30nov-a' }, ASSETS, {
    raw: (name, o) => { const g = ASSETS[name](o), k = g.userData.kit; return { main: k.B.main, glass: k.B.glass, glow: k.B.glow }; }, blocks , _h: { wrap, windowAt, lantern, flowers, tuft, ground, deck, awning, hipRoof, gableRoof, picketRun, smoke, mix2, rgb, rng, lodWrap } });
})(typeof window !== 'undefined' ? window : globalThis);
