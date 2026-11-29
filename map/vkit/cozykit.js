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
    const k = new Kit(o.seed || 11, o.lod), body = o.body || PAL.butter, body2 = o.body2 || PAL.butter2, trim = o.trim || PAL.trim, aw1 = o.awning || PAL.barn, sign = o.sign || '#3f6b55', roof = PAL.tin, roof2 = PAL.tin2;
    const W = 9.6, D = 10, Y0 = 0.45, Hb = 4.6, FZ = D / 2, BW = 2.6, FH = 7.3;
    ground(k, 8.6, 9, PAL.dirt, PAL.grass, 0.02, 20, 5, [0, 0.02, 2.5]);
    // body + gable tin roof with standing seams (ridge runs front to back)
    k.add(cbox(W + 0.3, Y0, D + 0.3, 0.06), PAL.stone, { grad: [0.8, 1] });
    k.add(cbox(W, Hb, D, 0.05), k.lod ? body : body2, { at: [0, Y0, 0] });
    for (let r = 0; r < (k.lod ? 0 : Math.floor(Hb / 0.32)); r++) [[W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2], [0, -FZ, W, Math.PI]].forEach(([x, z, len, ry]) => k.add(cbox(len, 0.33, 0.05, 0), body, { at: [x, Y0 + 0.05 + r * 0.32, z, ry, -0.07], grad: [0.84, 1.03], jit: 0.012 }));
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

  // far versions (o.lod = 1): no bevels, no small details, same outline and colours
  const lodWrap = fn => (o = {}) => { const p = CHAMFER_MIN; if (o.lod) CHAMFER_MIN = 99; try { return fn(o); } finally { CHAMFER_MIN = p; } };
  const ASSETS = {}; Object.entries({ ranchHome, generalStore, oak, pine, bush, rock, ranchFence, picketFence }).forEach(([n, f]) => ASSETS[n] = lodWrap(f));
  root.VCK = Object.assign({ PAL, Kit, cbox, lathe, prism, blob, version: '29nov-a' }, ASSETS, {
    raw: (name, o) => { const g = ASSETS[name](o), k = g.userData.kit; return { main: k.B.main, glass: k.B.glass, glow: k.B.glow }; } });
})(typeof window !== 'undefined' ? window : globalThis);
