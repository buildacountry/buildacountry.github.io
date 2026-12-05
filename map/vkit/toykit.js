/* Vinland Toy Kit (map/vkit/toykit.js), 4 Dec 2026. PREVIEW ONLY: not loaded by the map or the game.
   Dev's direction (4 Dec, reference pictures): clean "toy diorama" low poly. Bright clear colours, chunky shapes,
   thick roof rims, few but big windows, big 3D signs, striped awnings, each building on its own little tile with props.
   Our own designs: no brands, signs use plain Vinland words. Built on cozykit.js (VCK.Kit: bevels + baked shading, one material).
   Units metres, ground y = 0, front faces +z. o.lod = 1 gives the far version.
   API: VCK.toy.market(o), cafe(o), clinic(o), school(o), apartments(o), office(o), park(o), home(o), tree(o) */
(function (root) {
  'use strict';
  const V = root.VCK, T = root.THREE;
  if (!V || !V._h) { console.error('toykit.js: load cozykit.js first'); return; }
  const { Kit, cbox, lathe, prism, blob } = V, { wrap, hipRoof, lodWrap, rng } = V._h;

  // bright, clear toy palette
  const C = {
    white: '#f6f3ec', white2: '#e4dfd4', cream: '#f6e3bd', cream2: '#e8cf9f', grey: '#c9ccd0', grey2: '#a9adb3', dark: '#3a3f47',
    red: '#e5483d', red2: '#c23a31', orange: '#f5913a', orange2: '#de7a28', yellow: '#f7c948', yellow2: '#e3b234',
    green: '#4fb35a', green2: '#3e9a49', teal: '#2bb3a8', teal2: '#219488', blue: '#3a8ee0', blue2: '#2f74bb', sky: '#8fd0f0',
    brown: '#8c5a3a', brown2: '#6f4529', wood: '#c98a52', wood2: '#a96f3d', peach: '#f4b88c', peach2: '#e39f72', pink: '#f08aa6',
    glass: '#33608c', glass2: '#7fc0ec', grass: '#7cc44e', grass2: '#5ea53b', soil: '#8a6a4a', pave: '#d9d6cf', pave2: '#bdb9b0',
    road: '#55595f', water: '#4fb0e6', water2: '#8fd8f6', leaf: '#5fb847', leaf2: '#3f8f35', leafY: '#8fd05a', bark: '#7a5236'
  };
  let R = 0.12, DT = 0;   // standard bevel (every chunky edge catches light); tree crown detail

  // ---------- helpers ----------
  const box = (k, w, h, d, col, at, o = {}) => k.add(cbox(w, h, d, o.r == null ? R : o.r), col, Object.assign({ at }, o));
  // the little diorama tile: a slab with a darker side; top = grass or paving, with an optional path strip to the door
  function tile(k, w, d, kind, path) {
    const top = kind === 'grass' ? C.grass : C.pave, side = kind === 'grass' ? C.soil : C.pave2;
    box(k, w, 0.5, d, side, [0, -0.5, 0], { r: 0.18, grad: [0.75, 0.95] });
    box(k, w - 0.04, 0.06, d - 0.04, top, [0, 0, 0], { r: 0, ao: false, jit: 0.015 });
    if (kind === 'grass' && path) box(k, path[0], 0.04, path[1], C.pave, [path[2] || 0, 0.04, path[3]], { r: 0, ao: false });
    if (kind !== 'grass' && !k.lod) for (let x = -w / 2 + 2; x < w / 2 - 0.5; x += 2) box(k, 0.04, 0.02, d - 0.4, C.pave2, [x, 0.06, 0], { r: 0, ao: false });   // paving joints
  }
  // walls with a thick coloured roof rim (parapet), a light roof deck inside. Returns the roof deck height.
  function block(k, w, h, d, wall, rim, o = {}) {
    box(k, w, h, d, wall, [0, 0, 0], { grad: [0.9, 1.03] });
    const rt = o.rim || 0.55, t = 0.45;
    box(k, w + 0.3, rt, t, rim, [0, h, d / 2 + 0.15 - t / 2], { r: 0.14 }); box(k, w + 0.3, rt, t, rim, [0, h, -d / 2 - 0.15 + t / 2], { r: 0.14 });
    box(k, t, rt, d + 0.3, rim, [w / 2 + 0.15 - t / 2, h, 0], { r: 0.14 }); box(k, t, rt, d + 0.3, rim, [-w / 2 - 0.15 + t / 2, h, 0], { r: 0.14 });
    box(k, w - 0.5, 0.12, d - 0.5, o.deck || C.white2, [0, h, 0], { r: 0, ao: false });
    k.shade(-w / 2 - 0.2, h - 0.5, -d / 2 - 0.2, w / 2 + 0.2, h, d / 2 + 0.2, 0.88);
    return h + 0.12; }
  // a window: chunky white frame, blue glass that is lighter at the top, a cross bar, a sill
  function win(k, x, y, z, ry, w, h, o = {}) { const fr = o.frame || C.white;
    k.push().at(x, y, z, ry);
    box(k, w + 0.36, h + 0.36, 0.16, fr, [0, -0.18, 0.02], { r: 0.06 });
    box(k, w, h, 0.06, C.glass, [0, 0, 0.12], { r: 0, bucket: 'glass', to: C.glass2, pow: 1.3, ao: false });
    if (!k.lod && !o.plain) { box(k, 0.1, h, 0.06, fr, [0, 0, 0.17], { r: 0 }); box(k, w, 0.1, 0.06, fr, [0, h * 0.55, 0.17], { r: 0 }); }
    if (o.sill !== false) box(k, w + 0.5, 0.14, 0.3, fr, [0, -0.3, 0.14], { r: 0.05 });
    k.pop(); }
  function door(k, x, z, ry, w, h, col, glass, y) { k.push().at(x, y || 0, z, ry);
    box(k, w + 0.4, h + 0.25, 0.16, C.white, [0, 0, 0.02], { r: 0.06 });
    if (glass) { box(k, w, h, 0.06, C.glass, [0, 0, 0.12], { r: 0, bucket: 'glass', to: C.glass2, ao: false }); box(k, 0.1, h, 0.06, col, [0, 0, 0.16], { r: 0 }); }
    else { box(k, w, h, 0.08, col, [0, 0, 0.1], { r: 0.03, grad: [0.88, 1.04] }); box(k, w * 0.5, h * 0.3, 0.04, C.glass, [0, h * 0.58, 0.15], { r: 0, bucket: 'glass', to: C.glass2, ao: false }); k.add(blob(0.07, { detail: 0 }), C.yellow, { at: [w * 0.32, h * 0.47, 0.18], ao: false }); }
    k.pop(); }
  // chunky striped awning: sloped stripes + a straight front valance
  function awn(k, x0, x1, y, z, d, c1, c2) { const W = x1 - x0, n = Math.max(4, Math.round(W / 0.75)), sl = 0.5, L = d / Math.cos(sl);
    k.push().at((x0 + x1) / 2, y, z, 0, sl); for (let i = 0; i < n; i++) box(k, W / n + 0.002, 0.12, L, i % 2 ? c2 : c1, [-W / 2 + (i + 0.5) * W / n, 0, L / 2], { r: 0.02, grad: [0.92, 1.04] }); k.pop();
    const vy = y - d * Math.tan(sl) - 0.42; for (let i = 0; i < n; i++) box(k, W / n + 0.002, 0.45, 0.1, i % 2 ? c2 : c1, [x0 + (i + 0.5) * W / n, vy, z + d], { r: 0.02 });
    k.shade(x0, 0, z, x1, y, z + d, 0.85); }
  // rooftop AC unit (the little detail that makes toy roofs read as real)
  function ac(k, x, y, z, ry) { k.push().at(x, y, z, ry || 0); box(k, 1.3, 0.75, 0.9, C.white, [0, 0, 0], { r: 0.08 }); k.add(lathe([[0.3, 0], [0.3, 0.06]], 10), C.grey2, { at: [-0.18, 0.77, 0] }); k.add(lathe([[0.06, 0], [0.06, 0.08]], 6), C.dark, { at: [-0.18, 0.77, 0], ao: false }); k.pop(); }
  // text on a canvas: one extra draw per sign. Bold, round, readable from the game camera.
  function text(g, str, bg, fg, w, h, x, y, z, ry, o = {}) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.max(64, Math.round(512 * h / w)); const c = cv.getContext('2d');
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); } else c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let px = cv.height * (o.size || 0.7); const f = p => `900 ${p}px "Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif`; c.font = f(px);
    while (c.measureText(str).width > cv.width * 0.88 && px > 10) { px -= 2; c.font = f(px); }
    if (o.shadow) { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillText(str, cv.width / 2 + px * 0.05, cv.height / 2 + 2 + px * 0.06); c.fillStyle = fg; }
    c.fillText(str, cv.width / 2, cv.height / 2 + 2);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, transparent: !bg })); m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); g.userData.draws++; g.userData.tris += 2; return m; }
  // a 3D sign box (coloured, bevelled) with its word on the front
  function signBox(k, x, y, z, ry, w, h, col) { k.push().at(x, y, z, ry); box(k, w, h, 0.4, col, [0, 0, 0], { r: 0.1, grad: [0.9, 1.05] }); box(k, w + 0.12, 0.1, 0.46, C.white, [0, h, 0], { r: 0.03 }); k.pop(); }
  // props
  function lamp(k, x, z) { k.push().at(x, 0, z); box(k, 0.5, 0.3, 0.5, C.dark, [0, 0, 0], { r: 0.06 }); k.add(lathe([[0.1, 0], [0.08, 3.6]], 6), C.dark, { at: [0, 0.3, 0] });
    box(k, 0.5, 0.12, 0.5, C.dark, [0, 3.85, 0], { r: 0.03 }); box(k, 0.38, 0.5, 0.38, '#fff2b8', [0, 3.95, 0], { r: 0.03, bucket: 'glow' }); k.add(lathe([[0.36, 0], [0.05, 0.3]], 4, { twist: Math.PI / 4 }), C.dark, { at: [0, 4.45, 0], ao: false }); k.pop(); }
  function bench(k, x, z, ry) { k.push().at(x, 0, z, ry || 0); [-0.8, 0.8].forEach(s => box(k, 0.12, 0.45, 0.5, C.dark, [s, 0, 0], { r: 0.02 }));
    box(k, 2.0, 0.12, 0.55, C.wood, [0, 0.45, 0], { r: 0.04 }); box(k, 2.0, 0.42, 0.1, C.wood, [0, 0.6, -0.26], { r: 0.04 }); k.pop(); }
  function bin(k, x, z, col) { k.add(lathe([[0.3, 0], [0.33, 0.85], [0.36, 0.9], [0.36, 0.98], [0.0, 1.0]], 8), col || C.green2, { at: [x, 0, z], grad: [0.82, 1.05] }); }
  function bush(k, x, z, s) { s = s || 1; k.add(blob(0.6 * s, { detail: k.lod ? 0 : DT, lump: 0.12, sy: 0.8, seed: Math.round(x * 13 + z * 7) }), C.leaf2, { at: [x, 0.45 * s, z], to: C.leafY, grad: [0.85, 1.05] }); }
  function treeAt(k, x, z, s, kind) { s = s || 1;
    k.add(lathe([[0.22, 0], [0.16, 1.6]].map(([r, y]) => [r * s, y * s]), 6), C.bark, { at: [x, 0, z] });
    if (kind === 'pine') { [0, 1, 2].forEach(i => k.add(lathe([[1.4 - i * 0.35, 0], [0, 1.6]].map(([r, y]) => [r * s, y * s]), 7, { twist: i }), C.leaf2, { at: [x, (1.2 + i * 0.9) * s, z], to: C.leafY, grad: [0.85, 1.05] })); return; }
    k.add(blob(1.45 * s, { detail: k.lod ? 0 : DT, lump: 0.1, sy: 1.1, seed: Math.round(x * 3 + z * 5) }), C.leaf2, { at: [x, 2.9 * s, z], to: C.leafY, worldGrad: [1.6 * s, 4.4 * s] }); }
  function crate(k, x, z, fruit) { box(k, 1.0, 0.45, 0.7, C.wood, [x, 0, z], { r: 0.04, grad: [0.85, 1.02] }); for (let i = 0; i < 6; i++) k.add(blob(0.14, { detail: 0 }), fruit, { at: [x - 0.3 + (i % 3) * 0.3, 0.55, z - 0.15 + Math.floor(i / 3) * 0.3], ao: false, jit: 0.08 }); }
  function chair(k, x, z, ry, col) { k.push().at(x, 0, z, ry); box(k, 0.45, 0.08, 0.45, col, [0, 0.45, 0], { r: 0 }); box(k, 0.45, 0.5, 0.08, col, [0, 0.5, -0.2], { r: 0 });
    [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b]) => box(k, 0.06, 0.45, 0.06, C.dark, [a, 0, b], { r: 0, ao: false })); k.pop(); }
  function table(k, x, z, top) { k.add(lathe([[0.32, 0], [0.06, 0.1], [0.06, 0.72], [0.55, 0.74], [0.55, 0.82], [0, 0.83]], 10), top || C.white, { at: [x, 0, z] }); }

  // ================= buildings =================
  // 1. Market (corner grocer): orange walls, green rim, big red + white awning, crates of fruit
  function market(o = {}) { const k = new Kit(o.seed || 401, o.lod), W = 8, D = 7, H = 4.6, wall = o.wall || C.orange, rim = o.rim || C.green, a = o.awning || [C.red, C.white];
    tile(k, 12, 11, 'pave'); k.push().at(0, 0, -1.2);
    const top = block(k, W, H, D, wall, rim); box(k, W + 0.05, 0.5, D + 0.05, o.base || C.cream2, [0, 0, 0], { r: 0.08 });
    win(k, -2.2, 1.0, D / 2, 0, 2.6, 1.9, { plain: true }); door(k, 1.9, D / 2, 0, 1.5, 2.6, C.green2, true);
    win(k, W / 2, 1.3, -0.8, Math.PI / 2, 2.4, 1.6); win(k, -W / 2, 1.3, -0.8, -Math.PI / 2, 2.4, 1.6);
    awn(k, -W / 2 + 0.1, W / 2 - 0.1, 3.75, D / 2 + 0.1, 1.6, a[0], a[1]);
    signBox(k, 0, H + 0.05, D / 2 + 0.25, 0, 5.4, 1.3, o.sign || C.green);
    ac(k, -2, top, -1.4); ac(k, 1.5, top, -1.6, 0.3);
    k.pop();
    crate(k, -3.2, 3.6, C.red); crate(k, -2.0, 3.6, C.yellow); crate(k, -2.6, 4.4, C.green);
    lamp(k, -5.2, 4.6); bin(k, 5.0, 3.2); bush(k, 5.2, -4.5); box(k, 0.8, 1.1, 0.06, C.white, [3.4, 0, 3.4, -0.3], { r: 0 });
    const g = wrap(k, { shadow: [13, 12, 0.5] });
    text(g, o.title || 'MARKET', null, '#ffffff', 5.0, 1.1, 0, H + 0.7, -1.2 + D / 2 + 0.46, 0, { shadow: true });
    text(g, 'OPEN', '#ffffff', C.red, 0.6, 0.3, 1.9 + 0.45, 1.6, -1.2 + D / 2 + 0.2, 0);
    return g; }

  // 2. Café: brown + cream, wrap-round awning, a giant cup on the sign, tables outside, chalk board
  function cafe(o = {}) { const k = new Kit(o.seed || 402, o.lod), W = 8, D = 7, H = 4.4, wall = o.wall || C.cream, rim = o.rim || C.brown;
    tile(k, 12, 11, 'pave'); k.push().at(-0.6, 0, -1.0);
    const top = block(k, W, H, D, wall, rim); box(k, W + 0.05, 0.6, D + 0.05, C.brown2, [0, 0, 0], { r: 0.08 });
    win(k, -2.3, 1.0, D / 2, 0, 2.4, 1.9, { plain: true, frame: C.brown }); door(k, 1.6, D / 2, 0, 1.4, 2.6, C.brown, true); win(k, W / 2, 1.0, 0.2, Math.PI / 2, 3.0, 1.9, { plain: true, frame: C.brown });
    awn(k, -W / 2 + 0.1, W / 2 - 0.1, 3.6, D / 2 + 0.1, 1.5, C.brown, C.cream); k.push().at(0, 0, 0, Math.PI / 2); awn(k, -D / 2 + 0.1, D / 2 - 0.1, 3.6, W / 2 + 0.1, 1.5, C.brown, C.cream); k.pop();
    signBox(k, 0, H + 0.05, D / 2 + 0.25, 0, 5.2, 1.25, C.brown2);
    // the cup on top of the sign
    k.add(lathe([[0.5, 0], [0.62, 0.9], [0.66, 0.95]], 12), C.white, { at: [2.2, H + 1.45, D / 2 + 0.2] }); k.add(lathe([[0.6, 0], [0.6, 0.04]], 12), C.brown, { at: [2.2, H + 2.38, D / 2 + 0.2] });
    k.add(lathe([[0.75, 0], [0.75, 0.06], [0.6, 0.1]], 12), C.white, { at: [2.2, H + 1.4, D / 2 + 0.2] }); box(k, 0.15, 0.5, 0.35, C.white, [2.85, H + 1.7, D / 2 + 0.2], { r: 0.05 });
    if (!k.lod) for (let i = 0; i < 3; i++) k.add(blob(0.12 + i * 0.03, { detail: 0 }), '#ffffff', { at: [2.2 + Math.sin(i) * 0.15, H + 2.6 + i * 0.3, D / 2 + 0.2], ao: false });
    ac(k, -2.2, top, -1.5);
    k.pop();
    [[-3.6, 3.9], [-1.2, 4.1], [4.6, 0.4]].forEach(([x, z], i) => { table(k, x, z); chair(k, x - 0.7, z, Math.PI / 2, [C.red, C.teal, C.red][i]); chair(k, x + 0.7, z, -Math.PI / 2, [C.red, C.teal, C.red][i]); });
    k.push().at(2.6, 0, 3.9, -0.25); [-1, 1].forEach(s => box(k, 0.7, 1.15, 0.06, C.dark, [0, 0, s * 0.18, 0, s * 0.17], { r: 0 })); k.pop();
    bush(k, -5.2, -4.6); bush(k, 5.2, -4.4, 0.9); lamp(k, 5.3, 4.6);
    const g = wrap(k, { shadow: [13, 12, 0.5] });
    text(g, o.title || 'COFFEE', null, C.cream, 4.6, 1.05, -0.6 - 0.6, H + 0.68, -1.0 + D / 2 + 0.46, 0, { shadow: true });
    return g; }

  // 3. Clinic: white + light blue band, red cross on the rim, glass entrance with a canopy, ambulance bay
  function clinic(o = {}) { const k = new Kit(o.seed || 403, o.lod), W = 10, D = 8, H = 7.4;
    tile(k, 14, 13, 'pave'); k.push().at(0, 0, -1.6);
    const top = block(k, W, H, D, C.white, C.sky, { rim: 0.6 }); box(k, W + 0.06, 0.55, D + 0.06, C.sky, [0, 3.4, 0], { r: 0.08 });
    box(k, W + 0.05, 0.5, D + 0.05, C.grey, [0, 0, 0], { r: 0.08 });
    [-3.4, 3.4].forEach(x => { win(k, x, 1.1, D / 2, 0, 2.2, 1.7, { plain: true }); win(k, x, 4.5, D / 2, 0, 2.2, 1.6); });
    win(k, 0, 4.5, D / 2, 0, 2.2, 1.6); [-1.8, 1.8].forEach(z => [1.1, 4.5].forEach(y => { win(k, W / 2, y, z, Math.PI / 2, 1.8, 1.6); win(k, -W / 2, y, z, -Math.PI / 2, 1.8, 1.6); }));
    door(k, 0, D / 2, 0, 2.2, 2.7, C.sky, true); box(k, 4.2, 0.3, 2.2, C.white, [0, 3.0, D / 2 + 1.1], { r: 0.1 }); [-1.9, 1.9].forEach(x => box(k, 0.2, 3.0, 0.2, C.white, [x, 0, D / 2 + 2.0], { r: 0.05 }));
    k.shade(-2.1, 0, D / 2, 2.1, 3, D / 2 + 2.2, 0.82);
    signBox(k, 0, H + 0.02, D / 2 + 0.25, 0, 5, 1.2, C.white);
    // big red cross on a white disc, standing on the roof
    k.push().at(3.6, top, 0.8); box(k, 2.2, 2.2, 0.35, C.white, [0, 0, 0], { r: 0.15 }); box(k, 1.6, 0.5, 0.2, C.red, [0, 0.85, 0.2], { r: 0.05 }); box(k, 0.5, 1.6, 0.2, C.red, [0, 0.3, 0.2], { r: 0.05 }); k.pop();
    ac(k, -2.8, top, -1.5); ac(k, -1.0, top, -1.8);
    k.pop();
    // ambulance (simple toy van)
    k.push().at(-4.6, 0, 4.2, 0.15); box(k, 2.0, 1.9, 4.2, C.white, [0, 0.35, 0], { r: 0.2 }); box(k, 2.02, 0.35, 4.22, C.red, [0, 1.0, 0], { r: 0.02 }); box(k, 1.7, 0.75, 0.08, C.glass, [0, 1.35, 2.1], { r: 0, bucket: 'glass', to: C.glass2 });
      box(k, 0.6, 0.18, 0.3, C.blue, [0, 2.25, 0.8], { r: 0.04, bucket: 'glow' }); [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]].forEach(([a, b]) => k.add(lathe([[0.38, 0], [0.38, 0.3]], 10), C.dark, { at: [a * 0.9, 0.38, b, 0, 0, Math.PI / 2] })); k.pop();
    bush(k, 5.8, 4.8); bush(k, 4.6, 5.2, 0.8); lamp(k, 6.2, 2.0);
    const g = wrap(k, { shadow: [15, 14, 0.5] });
    text(g, o.title || 'CLINIC', C.white, C.blue2, 4.6, 0.95, 0, H + 0.62, -1.6 + D / 2 + 0.46, 0);
    return g; }

  // 4. School: yellow walls, red hip roofs, a gable porch with a clock, a flag, a slide + swing, on grass
  function school(o = {}) { const k = new Kit(o.seed || 404, o.lod), W = 14, D = 7, H = 6.6, wall = o.wall || C.yellow, roof = o.roof || C.red;
    tile(k, 18, 15, 'grass', [3, 5, 0, 5]); k.push().at(0, 0, -2.4);
    box(k, W, H, D, wall, [0, 0, 0], { grad: [0.9, 1.03] }); box(k, W + 0.06, 0.6, D + 0.06, C.cream2, [0, 0, 0], { r: 0.08 }); box(k, W + 0.1, 0.25, D + 0.1, C.white, [0, 3.3, 0], { r: 0.06 });
    hipRoof(k, W, D, H, 2.4, 0.6, roof, C.red2, C.white);
    [-5, -2.6, 2.6, 5].forEach(x => [1.0, 4.2].forEach(y => win(k, x, y, D / 2, 0, 1.5, 1.6)));
    // the entrance block with a gable and a clock
    k.push().at(0, 0, D / 2 + 1.2); box(k, 4.4, H + 0.6, 2.4, C.cream, [0, 0, 0], { grad: [0.9, 1.03] }); door(k, 0, 1.2, 0, 1.8, 2.7, C.red2, false);
      k.add(prism([[-2.6, 0], [2.6, 0], [0, 1.9]], 2.9), roof, { at: [0, H + 0.6, 0.1], to: C.red2 }); box(k, 5.4, 0.25, 2.95, C.white, [0, H + 0.45, 0.1], { r: 0.06 });
      k.add(lathe([[0.85, 0], [0.85, 0.2]], 16, { bottom: true }), C.white, { at: [0, 4.7, 1.2, 0, Math.PI / 2] }); k.add(lathe([[0.7, 0], [0.7, 0.05]], 16), '#fffaf0', { at: [0, 4.7, 1.42, 0, Math.PI / 2] });
      box(k, 0.08, 0.5, 0.05, C.dark, [0, 4.7, 1.45], { r: 0 }); box(k, 0.4, 0.08, 0.05, C.dark, [0.18, 4.7, 1.45], { r: 0 });
      box(k, 3.2, 0.8, 0.3, C.red, [0, 3.25, 1.25], { r: 0.06 }); k.pop();
    k.pop();
    // flag, playground, tree, bench
    k.add(lathe([[0.07, 0], [0.05, 7]], 6), C.white, { at: [-7.6, 0, 3.8] }); box(k, 1.6, 1.0, 0.05, C.red, [-6.8, 5.9, 3.8], { r: 0 });
    k.push().at(5.6, 0, 3.4, -0.4); box(k, 1.0, 2.0, 1.0, C.blue, [-1.6, 0, 0], { r: 0.08 }); box(k, 0.8, 0.12, 3.2, C.yellow, [-0.1, 0.9, 0, 0, 0, 0], { r: 0.04 }); k.add(prism([[-1.1, 2.0], [-1.1, 2.15], [1.8, 0.12], [1.8, 0]], 0.9), C.yellow, { at: [0, 0, 0, -Math.PI / 2] }); k.pop();
    k.push().at(7.0, 0, -0.6); [-1.2, 1.2].forEach(s => { box(k, 0.14, 2.6, 0.14, C.red, [s, 0, -0.6, 0, 0.25], { r: 0 }); box(k, 0.14, 2.6, 0.14, C.red, [s, 0, 0.6, 0, -0.25], { r: 0 }); }); box(k, 2.6, 0.14, 0.14, C.red, [0, 2.5, 0], { r: 0 });
      [-0.5, 0.5].forEach(x => { box(k, 0.03, 1.8, 0.03, C.dark, [x - 0.2, 0.7, 0], { r: 0, ao: false }); box(k, 0.03, 1.8, 0.03, C.dark, [x + 0.2, 0.7, 0], { r: 0, ao: false }); box(k, 0.5, 0.06, 0.25, C.blue, [x, 0.66, 0], { r: 0 }); }); k.pop();
    treeAt(k, 6.8, -5.4, 1.1); treeAt(k, -7.2, -5.6, 1.0, 'pine'); bench(k, -4.6, 5.6, 0); bush(k, -2.6, 4.0, 0.8); bush(k, 2.6, 4.0, 0.8);
    const g = wrap(k, { shadow: [18, 15, 0.5] });
    text(g, o.title || 'SCHOOL', null, '#ffffff', 3.0, 0.7, 0, 3.65, -2.4 + D / 2 + 1.2 + 1.41, 0);
    return g; }

  // 5. Apartments: peach walls, chunky teal balconies, shops at the bottom, roof with tanks and AC
  function apartments(o = {}) { const k = new Kit(o.seed || 405, o.lod), n = o.floors || 5, W = 11, D = 9, Hg = 4.2, FH = 3.1, H = Hg + (n - 1) * FH, wall = o.wall || C.peach, acc = o.acc || C.teal;
    tile(k, 15, 13, 'pave'); k.push().at(0, 0, -1.4);
    const top = block(k, W, H, D, wall, C.white, { rim: 0.5 }); box(k, W + 0.06, Hg, D + 0.06, o.base || C.white, [0, 0, 0], { r: 0.08 });
    win(k, -3, 0.9, D / 2, 0, 3.0, 2.2, { plain: true }); door(k, 1.0, D / 2, 0, 1.6, 2.7, acc, true); win(k, 3.8, 0.9, D / 2, 0, 1.8, 2.2, { plain: true });
    awn(k, -W / 2 + 0.3, -0.6, 3.5, D / 2 + 0.1, 1.2, acc, C.white);
    for (let f = 1; f < n; f++) { const y = Hg + (f - 1) * FH;
      [-3.3, 0, 3.3].forEach((x, i) => { if (i !== 1) { door(k, x, D / 2, 0, 1.2, 2.3, acc, true, y + 0.2); k.push().at(x, y, D / 2); box(k, 2.6, 0.2, 1.3, C.white, [0, 0, 0.65], { r: 0.06 }); box(k, 2.6, 0.9, 0.16, acc, [0, 0.2, 1.22], { r: 0.06 }); [-1, 1].forEach(s => box(k, 0.16, 0.9, 1.2, acc, [s * 1.22, 0.2, 0.6], { r: 0.04 })); k.pop(); }
        else win(k, x, y + 0.8, D / 2, 0, 1.4, 1.5); });
      [-1.8, 1.8].forEach(z => { win(k, W / 2, y + 0.8, z, Math.PI / 2, 1.4, 1.5); win(k, -W / 2, y + 0.8, z, -Math.PI / 2, 1.4, 1.5); });
      [-3.3, 0, 3.3].forEach(x => win(k, x, y + 0.8, -D / 2, Math.PI, 1.4, 1.5)); }
    k.add(lathe([[1.0, 0], [1.0, 1.8], [0.2, 2.3]], 10), C.white, { at: [-3, top + 0.3, -1.8] }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(k, 0.12, 0.3, 0.12, C.grey2, [-3 + a * 0.7, top, -1.8 + b * 0.7], { r: 0 }));
    ac(k, 1.4, top, -2); ac(k, 3.2, top, -2); ac(k, 2.3, top, 1.4, Math.PI / 2);
    k.pop(); treeAt(k, -6.2, 4.6, 0.9); treeAt(k, 6.2, 4.6, 0.9); bench(k, 3.6, 5.2, 0);
    const g = wrap(k, { shadow: [15, 13, 0.5] }); return g; }

  // 6. Office: glass tower with white fins and a coloured crown
  function office(o = {}) { const k = new Kit(o.seed || 406, o.lod), n = o.floors || 9, W = 10, D = 10, FH = 3.4, H = n * FH, acc = o.acc || C.teal;
    tile(k, 15, 15, 'pave'); k.push().at(0, 0, -0.8);
    box(k, W, H, D, C.glass, [0, 0, 0], { r: 0, bucket: 'glass', to: C.glass2, worldGrad: [0, H], ao: false });
    [[0, D / 2, W, 0], [0, -D / 2, W, Math.PI], [W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2]].forEach(([x, z, L, ry]) => { k.push().at(x, 0, z, ry);
      for (let i = 0; i <= 4; i++) box(k, i % 4 ? 0.3 : 0.7, H, i % 4 ? 0.35 : 0.7, C.white, [-L / 2 + i * L / 4, 0, 0.05], { r: i % 4 ? 0.04 : 0.12 });
      for (let f = 1; f < n; f++) box(k, L, 0.35, 0.22, C.white, [0, f * FH - 0.2, 0.08], { r: 0.03 }); k.pop(); });
    box(k, W + 0.5, 0.7, D + 0.5, acc, [0, H, 0], { r: 0.15 }); box(k, W - 3, 2.2, D - 3, C.white, [0, H + 0.7, 0], { r: 0.15 }); box(k, W - 2.6, 0.5, D - 2.6, acc, [0, H + 2.9, 0], { r: 0.12 });
    ac(k, 3.2, H + 0.7, 3.2); ac(k, -3.2, H + 0.7, -3.2, 0.4);
    box(k, 4.6, 0.35, 2.4, C.white, [0, 3.0, D / 2 + 1.2], { r: 0.1 }); door(k, 0, D / 2, 0, 2.4, 2.8, C.white, true);
    k.pop(); treeAt(k, -6, 5.6, 0.9); treeAt(k, 6, 5.6, 0.9); bench(k, 0, 6.2, 0); bush(k, -6, -6); bush(k, 6, -6);
    const g = wrap(k, { shadow: [15, 15, 0.5] });
    text(g, o.title || 'VINLAND WORKS', acc, '#ffffff', W - 2, 0.55, 0, H + 0.08, -0.8 + D / 2 + 0.26, 0); return g; }

  // 7. Park tile: a pond with a little wooden bridge, path, benches, picnic table, lamp, trees, rocks
  function park(o = {}) { const k = new Kit(o.seed || 407, o.lod);
    tile(k, 14, 14, 'grass');
    { const n = 14, P = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 3.4 + Math.sin(i * 2.3) * 0.5; P.push([Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.85]); }
      k.add(prism(P.map(([x, z]) => [x, z]), 0.06), C.water, { at: [-1, 0.1, 0.5, 0, Math.PI / 2], to: C.water2, ao: false });
      k.add(prism(P.map(([x, z]) => [x * 1.08, z * 1.1]), 0.04), C.cream2, { at: [-1, 0.08, 0.5, 0, Math.PI / 2], ao: false }); }
    box(k, 2.2, 0.04, 14, C.pave, [3.6, 0.05, 0], { r: 0, ao: false }); box(k, 6, 0.04, 1.6, C.pave, [-3.8, 0.05, -4.6], { r: 0, ao: false });
    // the arched bridge across the pond's waist
    k.push().at(-1, 0, 0.5, Math.PI / 2); for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, y = 0.6 * (1 - t * t); box(k, 0.42, 0.14, 1.6, C.wood, [t * 1.8, y + 0.05, 0, 0, 0, -t * 0.4], { r: 0.03, jit: 0.06 }); }
      [-0.85, 0.85].forEach(z => { for (let i = 0; i <= 4; i++) { const t = (i - 2) / 2, y = 0.6 * (1 - t * t); box(k, 0.12, 0.7, 0.12, C.wood2, [t * 1.8, y, z], { r: 0 }); } for (let i = 0; i < 4; i++) { const t0 = (i - 2) / 2, t1 = t0 + 0.5, y0 = 0.6 * (1 - t0 * t0), y1 = 0.6 * (1 - t1 * t1); box(k, Math.hypot(0.9, y1 - y0), 0.1, 0.1, C.wood2, [(t0 + t1) * 0.9, (y0 + y1) / 2 + 0.68, z, 0, 0, Math.atan2(y1 - y0, 0.9)], { r: 0 }); } }); k.pop();
    bench(k, 4.9, -2, -Math.PI / 2); bench(k, 4.9, 3, -Math.PI / 2); lamp(k, 2.2, 0.5);
    k.push().at(-4.2, 0, -5.6); box(k, 2.2, 0.12, 0.9, C.wood, [0, 0.72, 0], { r: 0.04 }); [-1, 1].forEach(s => { box(k, 2.2, 0.08, 0.32, C.wood, [0, 0.42, s * 0.7], { r: 0 }); box(k, 0.12, 0.72, 1.6, C.wood2, [s * 0.85, 0, 0], { r: 0 }); }); k.pop();
    treeAt(k, -5.2, 4.8, 1.1); treeAt(k, -5.6, -2.2, 0.9, 'pine'); treeAt(k, 5.8, 5.6, 1.0); treeAt(k, 5.6, -5.4, 0.95); treeAt(k, 0.8, -5.6, 0.8, 'pine');
    [[-3.2, 3.6, 0.5], [1.6, 3.3, 0.35], [-4.6, 0.6, 0.4]].forEach(([x, z, s], i) => k.add(blob(s, { detail: 0, lump: 0.2, sy: 0.7, seed: i }), C.grey2, { at: [x, s * 0.3, z], to: C.grey }));
    bush(k, 6, 1.2, 0.8); bush(k, -1.4, 5.8, 0.9); bin(k, 5.0, 0.5);
    if (!k.lod) for (let i = 0; i < 3; i++) k.add(cbox(0.25, 0.04, 0.25, 0), '#ffffff', { at: [-2 + i * 0.9, 0.15, -0.6 + i * 0.4, i], ao: false });   // lily pads -> white flowers on the water
    return wrap(k, { shadow: null }); }

  // 8. Home: a cute 2-floor house with a gable roof, porch, chimney, picket fence, on its own lawn (for home plots)
  function home(o = {}) { const k = new Kit(o.seed || 408, o.lod), W = 7, D = 6, H = 5.6, wall = o.wall || C.white, roof = o.roof || C.blue, acc = o.acc || C.blue2;
    tile(k, 12, 12, 'grass', [1.4, 4.2, 0.8, 4.0]); k.push().at(0, 0, -1.4);
    box(k, W, H, D, wall, [0, 0, 0], { grad: [0.9, 1.03] }); box(k, W + 0.06, 0.5, D + 0.06, C.grey, [0, 0, 0], { r: 0.08 });
    const rh = 2.6, a = Math.atan2(rh, D / 2), L = (D / 2 + 0.6) / Math.cos(a);
    [0, Math.PI].forEach(ry => { k.push().at(0, H + rh, 0, ry, a); box(k, W + 1.0, 0.35, L, roof, [0, -0.35, L / 2], { r: 0.1, grad: [0.92, 1.04] }); k.pop(); });
    [-1, 1].forEach(s => k.add(prism([[-D / 2, 0], [D / 2, 0], [0, rh]], 0.2), wall, { at: [s * (W / 2 - 0.1), H, 0, Math.PI / 2] }));
    box(k, 0.9, 2.2, 0.9, C.red2, [2.0, H + 0.6, -1.2], { r: 0.08 }); box(k, 1.1, 0.2, 1.1, C.grey, [2.0, H + 2.8, -1.2], { r: 0.05 });
    win(k, -1.8, 1.1, D / 2, 0, 1.4, 1.5); win(k, -1.8, 3.6, D / 2, 0, 1.4, 1.3); win(k, 1.6, 3.6, D / 2, 0, 1.4, 1.3); door(k, 1.6, D / 2, 0, 1.2, 2.3, acc, false);
    k.add(lathe([[0.6, 0], [0.6, 0.16]], 12, { bottom: true }), C.white, { at: [0, H + 1.1, D / 2 - 0.05, 0, Math.PI / 2] }); k.add(lathe([[0.45, 0], [0.45, 0.04]], 12), C.glass, { at: [0, H + 1.1, D / 2 + 0.1, 0, Math.PI / 2], bucket: 'glass', ao: false });
    [-1.8, 1.8].forEach(z => { win(k, W / 2, 1.1, z * 0.6, Math.PI / 2, 1.2, 1.4); win(k, -W / 2, 1.1, z * 0.6, -Math.PI / 2, 1.2, 1.4); });
    // porch roof over the door
    box(k, 2.4, 0.25, 1.4, roof, [1.6, 2.75, D / 2 + 0.7], { r: 0.08 }); [0.6, 2.6].forEach(x => box(k, 0.16, 2.75, 0.16, C.white, [x, 0, D / 2 + 1.3], { r: 0.04 })); box(k, 2.4, 0.2, 1.4, C.pave2, [1.6, 0, D / 2 + 0.7], { r: 0.05 });
    k.pop();
    // picket fence along the front with a gap for the path, mailbox, flowers, a tree
    [[-5.6, -0.2], [1.6, 5.6]].forEach(([a, b]) => { for (let x = a; x <= b + 0.01; x += 0.45) box(k, 0.14, 0.9, 0.08, C.white, [x, 0, 5.4], { r: 0 }); box(k, b - a, 0.1, 0.06, C.white, [(a + b) / 2, 0.55, 5.36], { r: 0 }); });
    box(k, 0.12, 1.1, 0.12, C.wood2, [-0.6, 0, 5.8], { r: 0 }); box(k, 0.4, 0.35, 0.6, acc, [-0.6, 1.1, 5.8], { r: 0.1 });
    for (let i = 0; i < 6; i++) k.add(blob(0.16, { detail: 0 }), [C.pink, C.yellow, C.red][i % 3], { at: [-3.8 + i * 0.5, 0.25, 2.0], ao: false }); bush(k, -4.4, 2.0, 0.6); bush(k, 4.6, 2.0, 0.6);
    treeAt(k, -4.6, -4.8, 1.0); treeAt(k, 4.6, -4.6, 0.9, 'pine');
    return wrap(k, { shadow: [12, 12, 0.5] }); }

  // 9. City Hall: symmetric civic building, columned porch with a pediment, clock tower with a dome, plaza with a fountain, flags, hedges
  function cityHall(o = {}) { const k = new Kit(o.seed || 410, o.lod), W = 24, D = 11, H = 7.6, wall = o.wall || C.cream, trim = C.white, roof = o.roof || C.teal, roof2 = C.teal2;
    tile(k, 36, 34, 'pave'); k.push().at(0, 0, -6);
    // plinth + main body with two wings
    box(k, W + 1.2, 0.9, D + 1.2, C.grey, [0, 0, 0], { r: 0.15, grad: [0.85, 1] });
    box(k, W, H, D, wall, [0, 0.9, 0], { grad: [0.9, 1.03] }); box(k, W + 0.2, 0.35, D + 0.2, trim, [0, 0.9 + 3.6, 0], { r: 0.08 });
    box(k, W + 0.8, 0.45, D + 0.8, trim, [0, 0.9 + H, 0], { r: 0.12 });
    hipRoof(k, W, D, 0.9 + H + 0.45, 2.2, 0.5, roof, roof2, null);
    [-1, 1].forEach(s => { [-8.6, -4.4].forEach(x0 => { const x = s * -x0; [1.6, 5.1].forEach(y => win(k, x, 0.9 + y, D / 2, 0, 1.5, 1.9)); win(k, x, 0.9 + 5.1, -D / 2, Math.PI, 1.5, 1.9); win(k, x, 0.9 + 1.6, -D / 2, Math.PI, 1.5, 1.9); });
      [-2.5, 2.5].forEach(z => [1.6, 5.1].forEach(y => win(k, s * W / 2, 0.9 + y, z, s * Math.PI / 2, 1.5, 1.9))); });
    // centre block steps forward, with a porch of 6 columns and a pediment
    k.push().at(0, 0.9, D / 2);
    box(k, 9, H + 1.2, 2.6, wall, [0, 0, 1.0], { grad: [0.9, 1.03] }); box(k, 9.6, 0.45, 3.2, trim, [0, H + 1.2, 1.0], { r: 0.12 });
    door(k, 0, 2.31, 0, 2.2, 3.2, C.brown, false); [-2.8, 2.8].forEach(x => { win(k, x, 1.6, 2.31, 0, 1.3, 2.0); }); [-2.8, 0, 2.8].forEach(x => win(k, x, 5.4, 2.31, 0, 1.3, 1.6));
    // porch floor + columns + beam + pediment
    box(k, 10.4, 0.25, 4.2, C.grey, [0, 0, 4.4], { r: 0.08 });
    [-4.4, -2.65, -0.9, 0.9, 2.65, 4.4].forEach(x => { k.add(lathe([[0.5, 0], [0.5, 0.3], [0.36, 0.42], [0.32, 3.6], [0.4, 3.75], [0.48, 3.95]], 10), trim, { at: [x, 0.25, 5.9], grad: [0.88, 1.04] }); });
    box(k, 10.4, 0.7, 1.2, trim, [0, 4.2, 5.4], { r: 0.1 }); box(k, 10.4, 0.6, 4.2, trim, [0, 4.9, 4.4], { r: 0.1 });
    k.add(prism([[-5.6, 0], [5.6, 0], [0, 2.1]], 4.6), trim, { at: [0, 5.5, 4.2], grad: [0.92, 1.04] }); k.add(prism([[-5.9, 0], [5.9, 0], [0, 2.3]], 4.2), roof, { at: [0, 5.55, 4.1], to: roof2 });
    k.add(prism([[-4.4, 0], [4.4, 0], [0, 1.45]], 0.1), C.cream2, { at: [0, 5.75, 6.52] }); k.add(lathe([[0.55, 0], [0.55, 0.1]], 12, { bottom: true }), C.yellow, { at: [0, 6.25, 6.55, 0, Math.PI / 2] });   // round medallion in the pediment
    box(k, 4.6, 0.75, 0.22, C.teal2, [0, 4.15, 6.0], { r: 0.06 });   // name board on the beam
    k.shade(-5.2, 0, 2.3, 5.2, 4.2, 6.5, 0.84);
    k.pop();
    // wide front steps
    for (let i = 0; i < 4; i++) box(k, 11 - i * 0.3, 1.15 * (4 - i) / 4, 0.85, C.grey, [0, 0, D / 2 + 6.9 + i * 0.8], { r: 0.06 });
    // clock tower: square base above the roof, clock faces, open belfry with columns, dome + lantern + flag
    const ty = 0.9 + H + 0.45; k.push().at(0, ty, 0.6);
    box(k, 5, 4.8, 5, wall, [0, 0, 0], { grad: [0.92, 1.03] }); box(k, 5.5, 0.4, 5.5, trim, [0, 4.8, 0], { r: 0.1 });
    [[0, 2.5, 0], [0, -2.5, Math.PI], [2.5, 0, Math.PI / 2], [-2.5, 0, -Math.PI / 2]].forEach(([x, z, ry]) => { k.push().at(x, 2.6, z, ry);
      k.add(lathe([[1.4, 0], [1.4, 0.22]], 18, { bottom: true }), trim, { at: [0, 0, 0, 0, Math.PI / 2] }); k.add(lathe([[1.15, 0], [1.15, 0.05]], 18), '#fffaf0', { at: [0, 0, 0.22, 0, Math.PI / 2] });
      box(k, 0.14, 0.85, 0.06, C.dark, [0, -0.1, 0.3], { r: 0 }); box(k, 0.6, 0.12, 0.06, C.dark, [0.25, -0.06, 0.3], { r: 0 }); k.pop(); });
    [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].forEach(([x, z]) => box(k, 0.55, 2.6, 0.55, trim, [x, 5.2, z], { r: 0.1 }));
    box(k, 3.0, 2.4, 3.0, C.cream2, [0, 5.2, 0], { r: 0.1 }); if (!k.lod) k.add(lathe([[0.55, 0], [0.7, 0.9], [0.75, 1.0]], 10), C.yellow2, { at: [0, 5.9, 0] });   // the bell
    box(k, 4.6, 0.4, 4.6, trim, [0, 7.8, 0], { r: 0.1 });
    k.add(lathe([[2.1, 0], [2.0, 0.6], [1.7, 1.4], [1.1, 2.1], [0.4, 2.5], [0.0, 2.6]], 12), roof, { at: [0, 8.2, 0], to: roof2, grad: [0.9, 1.05] });
    k.add(lathe([[0.35, 0], [0.35, 0.7], [0.5, 0.8], [0.0, 1.3]], 8), C.yellow, { at: [0, 10.7, 0] }); k.add(lathe([[0.05, 0], [0.04, 2.2]], 5), C.dark, { at: [0, 11.9, 0] }); box(k, 1.1, 0.7, 0.04, C.red, [0.6, 13.3, 0], { r: 0 });
    k.pop();
    k.pop();
    // plaza: fountain, flower beds, hedges, flags, lamps, benches, trees
    k.push().at(0, 0, 12.4);
    k.add(lathe([[3.4, 0], [3.4, 0.6], [3.0, 0.65], [3.0, 0.4]], 16), C.grey, { grad: [0.85, 1.02] }); k.add(lathe([[3.0, 0], [3.0, 0.02]], 16), C.water, { at: [0, 0.42, 0], to: C.water2, ao: false });
    k.add(lathe([[0.5, 0], [0.35, 1.2], [1.2, 1.3], [1.2, 1.5], [0.25, 1.6], [0.2, 2.3], [0.45, 2.4], [0, 2.6]], 10), C.white, {});
    if (!k.lod) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.add(blob(0.14, { detail: 0 }), C.water2, { at: [Math.cos(a) * 1.4, 1.2 + (i % 2) * 0.15, Math.sin(a) * 1.4], ao: false }); }
    [[-7, 0], [7, 0]].forEach(([x, z]) => { box(k, 4.6, 0.45, 2.6, C.white, [x, 0, z], { r: 0.12 }); box(k, 4.0, 0.1, 2.0, C.leaf2, [x, 0.42, z], { r: 0, ao: false }); for (let i = 0; i < 10; i++) k.add(blob(0.2, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][i % 4], { at: [x - 1.8 + (i % 5) * 0.9, 0.62, z - 0.5 + Math.floor(i / 5) * 1.0], ao: false }); });
    k.pop();
    [-1, 1].forEach(s => { box(k, 8, 1.0, 1.2, C.leaf2, [s * 12.5, 0, 2.4], { r: 0.4, to: C.leaf, grad: [0.85, 1.05] }); box(k, 1.2, 1.0, 9, C.leaf2, [s * 16.6, 0, -2], { r: 0.4, to: C.leaf, grad: [0.85, 1.05] });
      k.add(lathe([[0.08, 0], [0.06, 9]], 6), C.white, { at: [s * 6.2, 0, 8.0] }); box(k, 1.6, 1.0, 0.04, s < 0 ? C.teal : C.red, [s * 6.2 + 0.85, 7.7, 8.0], { r: 0 }); k.add(blob(0.12, { detail: 0 }), C.yellow, { at: [s * 6.2, 9.1, 8.0], ao: false });
      lamp(k, s * 9.5, 8); lamp(k, s * 9.5, 15.5); bench(k, s * 12.5, 12, -s * Math.PI / 2); treeAt(k, s * 15.5, 15, 1.15); treeAt(k, s * 15.5, 7.4, 1.0, 'pine'); bin(k, s * 12.5, 14.2); });
    const g = wrap(k, { shadow: [36, 32, 0.4] });
    text(g, o.title || 'CITY HALL', null, '#ffffff', 4.2, 0.62, 0, 0.9 + 4.15 + 0.375, -6 + D / 2 + 6.0 + 0.13, 0, { shadow: true });
    return g; }

  // 10. City Square (Dev 4 Dec: "cover its surroundings ... park and sitting ... the whole area is city square"): everything round the City Hall plaza
  // in one mesh. Local metres, centre of the square = (0, 0), world axes (no turn). Grass x +-155, z +-135; plaza x -62..40, z +-40; cross paths on the axes.
  // Four gardens: Lake Garden (W, -z), Rose Garden with a bandstand (W, +z), Play Park (E, -z), Cafe Lawn (E, +z); tree avenues on the cross paths;
  // a promenade loop round the edge with benches and lamps; hedges and trees along the kerb.
  function citySquare(o = {}) { const k = new Kit(o.seed || 420, o.lod), GX = o.gx || 155, GZ = o.gz || 135, PX0 = -62, PX1 = 40, PZ = 40, R2 = k.R;
    const path = (x0, z0, x1, z1, col) => box(k, Math.abs(x1 - x0), 0.05, Math.abs(z1 - z0), col || C.pave, [(x0 + x1) / 2, 0.0, (z0 + z1) / 2], { r: 0, ao: false, jit: 0.01 });
    const SOL = k.solids = [];
    // promenade loop (5 m) 8 m inside the kerb, and its links to the cross paths
    const LX = GX - 10, LZ = GZ - 10, PW = 5;
    path(-LX - PW / 2, -LZ - PW / 2, LX + PW / 2, -LZ + PW / 2); path(-LX - PW / 2, LZ - PW / 2, LX + PW / 2, LZ + PW / 2); path(-LX - PW / 2, -LZ, -LX + PW / 2, LZ); path(LX - PW / 2, -LZ, LX + PW / 2, LZ);
    // hedge + tree ring outside the promenade (gaps where the 4 paths come in)
    [[-1, 'x'], [1, 'x'], [-1, 'z'], [1, 'z']].forEach(([sd, ax]) => { const L = ax === 'x' ? GX : GZ, o2 = (ax === 'x' ? GZ : GX) - 3.5;
      [[-L + 4, -8], [8, L - 4]].forEach(([a, b]) => { const c = (a + b) / 2, len = b - a; if (ax === 'x') box(k, len, 1.1, 1.6, C.leaf2, [c, 0, sd * o2], { r: 0.45, to: C.leaf, grad: [0.85, 1.05] }); else box(k, 1.6, 1.1, len, C.leaf2, [sd * o2, 0, c], { r: 0.45, to: C.leaf, grad: [0.85, 1.05] }); });
      for (let t = -L + 12; t < L - 8; t += 16) { if (Math.abs(t) < 14) continue; const x = ax === 'x' ? t : sd * (o2 - 3.2), z = ax === 'x' ? sd * (o2 - 3.2) : t; treeAt(k, x, z, 1.0 + R2() * 0.25, R2() < 0.3 ? 'pine' : null); } });
    // benches + lamps along the promenade, facing in
    for (let t = -LX + 18; t < LX - 10; t += 30) if (Math.abs(t) > 16) [-1, 1].forEach(sd => { bench(k, t, sd * (LZ + 3.6), sd > 0 ? Math.PI : 0); lamp(k, t + 15, sd * (LZ + 3.4)); });
    for (let t = -LZ + 18; t < LZ - 10; t += 30) if (Math.abs(t) > 16) [-1, 1].forEach(sd => { bench(k, sd * (LX + 3.6), t, sd > 0 ? -Math.PI / 2 : Math.PI / 2); lamp(k, sd * (LX + 3.4), t + 15); });
    // tree avenues along the 4 cross paths (8 m wide, on the axes): trees both sides, benches and lamps between
    const avenue = (a, b, along) => { for (let t = a; t < b; t += 14) [-1, 1].forEach(sd => { const off = sd * 8.5, x = along === 'x' ? t : off, z = along === 'x' ? off : t; treeAt(k, x, z, 1.05); if (((t - a) / 14 | 0) % 2) { const bx = along === 'x' ? t + 7 : sd * 6.2, bz = along === 'x' ? sd * 6.2 : t + 7; bench(k, bx, bz, along === 'x' ? (sd > 0 ? Math.PI : 0) : (sd > 0 ? -Math.PI / 2 : Math.PI / 2)); } else { const lx = along === 'x' ? t + 7 : sd * 5.6, lz = along === 'x' ? sd * 5.6 : t + 7; lamp(k, lx, lz); } }); };
    avenue(-LX + 10, PX0 - 6, 'x'); avenue(PX1 + 8, LX - 8, 'x'); avenue(-LZ + 10, -PZ - 6, 'z'); avenue(PZ + 8, LZ - 8, 'z');
    // flower beds at the 4 plaza corners
    [[PX0 - 4, -PZ - 4], [PX0 - 4, PZ + 4], [PX1 + 4, -PZ - 4], [PX1 + 4, PZ + 4]].forEach(([x, z], i) => { k.add(lathe([[3.2, 0], [3.2, 0.5], [2.9, 0.55]], 12), C.white, { at: [x, 0, z] }); k.add(lathe([[2.9, 0], [2.9, 0.04]], 12), C.leaf2, { at: [x, 0.5, z], ao: false });
      for (let q = 0; q < 14; q++) { const a = q / 14 * 6.283, r = q % 2 ? 1.3 : 2.2; k.add(blob(0.24, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][(q + i) % 4], { at: [x + Math.cos(a) * r, 0.68, z + Math.sin(a) * r], ao: false }); } bush(k, x, z, 0.9); });

    // ---- A. Lake Garden (west, -z): pond with an island tree, a curved bridge, rocks, reeds, benches round it ----
    { const cx = -98, cz = -80, rx = 30, rz = 19, n = 22, P = [], Pb = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 1 + Math.sin(i * 1.7) * 0.08; P.push([Math.cos(a) * rx * w, Math.sin(a) * rz * w]); Pb.push([Math.cos(a) * (rx * w + 2.2), Math.sin(a) * (rz * w + 2.2)]); }
      k.add(prism(Pb, 0.1), C.cream2, { at: [cx, 0.0, cz, 0, Math.PI / 2], ao: false }); k.add(prism(P, 0.1), C.water, { at: [cx, 0.06, cz, 0, Math.PI / 2], to: C.water2, ao: false });
      SOL.push([cx - rx, cz - rz, cx + rx, cz + rz]);
      k.add(blob(4, { detail: 0, lump: 0.15, sy: 0.25, flatBottom: 0.1 }), C.grass2, { at: [cx + 9, 0.1, cz - 4], to: C.grass }); treeAt(k, cx + 9, cz - 4, 1.2);
      k.push().at(cx - 10, 0, cz, 0); for (let i = 0; i < 11; i++) { const t = (i - 5) / 5, y = 0.9 * (1 - t * t); box(k, 2.2, 0.18, 0.62, C.wood, [0, y + 0.1, t * (rz + 3)], { r: 0.04, jit: 0.06 }); }
        [-1.1, 1.1].forEach(x => { for (let i = 0; i <= 6; i++) { const t = (i - 3) / 3, y = 0.9 * (1 - t * t); box(k, 0.16, 1.0, 0.16, C.wood2, [x, y, t * (rz + 3)], { r: 0 }); } for (let i = 0; i < 6; i++) { const t0 = (i - 3) / 3, t1 = t0 + 1 / 3, y0 = 0.9 * (1 - t0 * t0), y1 = 0.9 * (1 - t1 * t1), L = (rz + 3) / 3; box(k, 0.12, 0.12, Math.hypot(L, y1 - y0), C.wood2, [x, (y0 + y1) / 2 + 1.0, (t0 + t1) / 2 * (rz + 3), 0, -Math.atan2(y1 - y0, L)], { r: 0 }); } }); k.pop();
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, r = 1.03 + R2() * 0.05; k.add(blob(0.6 + R2() * 0.6, { detail: 0, lump: 0.25, sy: 0.6, seed: i }), C.grey2, { at: [cx + Math.cos(a) * rx * r, 0.2, cz + Math.sin(a) * rz * r], to: C.grey }); }
      if (!k.lod) for (let i = 0; i < 30; i++) { const a = R2() * 6.283, r = 0.93; k.add(lathe([[0.04, 0], [0.02, 1.2 + R2() * 0.6]], 3), C.leaf2, { at: [cx + Math.cos(a) * rx * r, 0.05, cz + Math.sin(a) * rz * r], ao: false }); }
      for (let i = 0; i < 5; i++) k.add(lathe([[0.5, 0], [0.5, 0.04]], 7), C.leaf, { at: [cx - 16 + i * 6, 0.18, cz + 6 - (i % 2) * 9], ao: false });   // lily pads
      [[-34, 0, Math.PI / 2], [34, 0, -Math.PI / 2], [0, -24, 0], [6, 24, Math.PI], [-18, 22, Math.PI], [20, -22, 0]].forEach(([dx, dz, r]) => bench(k, cx + dx, cz + dz, r));
      path(cx - 10 - 1.5, cz + rz + 3, cx - 10 + 1.5, -4); path(cx - 10 - 1.5, -LZ, cx - 10 + 1.5, cz - rz - 3);   // the path that crosses the bridge, from the promenade to the avenue
      [[-26, 14], [24, 16], [-20, -18], [28, -14]].forEach(([dx, dz], i) => treeAt(k, cx + dx, cz + dz, 1.15, i % 2 ? 'pine' : null)); lamp(k, cx - 14, cz + rz + 4); lamp(k, cx - 6, cz - rz - 4); }

    // ---- B. Rose Garden (west, +z): a round path, 8 rose beds, a bandstand in the middle, benches on the ring ----
    { const cx = -98, cz = 80, R0 = 22;
      k.add(lathe([[R0 + 2.5, 0], [R0 + 2.5, 0.05], [R0 - 2.5, 0.05], [R0 - 2.5, 0]], 28), C.pave, { at: [cx, 0, cz], ao: false });
      k.add(lathe([[9, 0], [9, 0.05]], 20), C.pave, { at: [cx, 0, cz], ao: false });
      [0, 1, 2, 3].forEach(q => { const a = q * Math.PI / 2; k.push().at(cx, 0, cz, a); path(-1.5, 9, 1.5, R0 - 2); k.pop(); });
      path(cx - 1.5, 4, cx + 1.5, cz - R0); path(cx - 1.5, cz + R0, cx + 1.5, LZ);
      for (let q = 0; q < 8; q++) { const a = (q + 0.5) * Math.PI / 4, x = cx + Math.cos(a) * 15, z = cz + Math.sin(a) * 15; k.add(lathe([[3, 0], [3, 0.45], [2.7, 0.5]], 10), C.cream2, { at: [x, 0, z] }); k.add(lathe([[2.7, 0], [2.7, 0.04]], 10), C.leaf2, { at: [x, 0.45, z], ao: false });
        for (let f = 0; f < 9; f++) { const b = f / 9 * 6.283; k.add(blob(0.32, { detail: 0, sy: 0.9 }), C.leaf2, { at: [x + Math.cos(b) * 1.6, 0.75, z + Math.sin(b) * 1.6], ao: false }); k.add(blob(0.17, { detail: 0 }), [C.red, C.pink, C.white, C.yellow][(q + (f % 2)) % 4], { at: [x + Math.cos(b) * 1.6, 1.05, z + Math.sin(b) * 1.6], ao: false }); } }
      for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + Math.PI / 8, x = cx + Math.cos(a) * (R0 + 4.2), z = cz + Math.sin(a) * (R0 + 4.2); bench(k, x, z, -a - Math.PI / 2 + Math.PI); }
      // bandstand: octagon base, 8 posts, a curved roof with a finial
      k.push().at(cx, 0, cz); k.add(lathe([[6.4, 0], [6.4, 0.8], [6.0, 0.85]], 8, { twist: Math.PI / 8 }), C.white, { grad: [0.85, 1.02] }); for (let s2 = 0; s2 < 3; s2++) box(k, 2.4, 0.27 * (3 - s2), 0.6, C.white, [0, 0, 6.3 + s2 * 0.55], { r: 0.04 });
        for (let q = 0; q < 8; q++) { const a = (q + 0.5) * Math.PI / 4; k.add(lathe([[0.2, 0], [0.2, 3.6]], 6), C.white, { at: [Math.cos(a) * 5.4, 0.85, Math.sin(a) * 5.4] }); if (q !== 1 && !k.lod) box(k, 3.9, 0.12, 0.12, C.white, [Math.cos(a + Math.PI / 8) * 5.0, 1.8, Math.sin(a + Math.PI / 8) * 5.0, -(a + Math.PI / 8) + Math.PI / 2], { r: 0 }); }
        k.add(lathe([[6.6, 0], [6.6, 0.35], [5.4, 1.2], [3.0, 2.3], [0.6, 3.0], [0, 3.1]], 8, { twist: Math.PI / 8 }), C.red, { at: [0, 4.45, 0], to: C.red2, grad: [0.92, 1.05] }); k.add(lathe([[0.3, 0], [0.3, 0.5], [0, 1.0]], 6), C.yellow, { at: [0, 7.5, 0] });
        k.shade(-6, 0.8, -6, 6, 4.4, 6, 0.85); k.pop(); SOL.push([cx - 6.4, cz - 6.4, cx + 6.4, cz + 6.4]);
      [[-30, -22], [30, 24], [-30, 26], [28, -24]].forEach(([dx, dz], i) => treeAt(k, cx + dx, cz + dz, 1.2, i === 2 ? 'pine' : null)); [[-24, 0], [24, 0]].forEach(([dx, dz]) => lamp(k, cx + dx, cz + dz)); }

    // ---- C. Play Park (east, -z): soft play ground, slide tower, swings, see-saw, roundabout, sandpit, picnic tables ----
    { const cx = 98, cz = -80;
      k.add(lathe([[26, 0], [26, 0.06]], 24), C.peach, { at: [cx, 0, cz], ao: false }); k.add(lathe([[26.6, 0], [26.6, 0.3], [26, 0.32]], 24), C.white, { at: [cx, 0, cz] });
      path(cx - 1.5, cz + 26, cx + 1.5, -4); path(cx - 1.5, -LZ, cx + 1.5, cz - 26);
      // slide tower
      k.push().at(cx - 8, 0, cz - 6, 0.3); [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(([a, b]) => box(k, 0.3, 4.4, 0.3, C.blue, [a, 0, b], { r: 0.06 })); box(k, 3.4, 0.3, 3.4, C.yellow, [0, 2.4, 0], { r: 0.08 });
        k.add(lathe([[2.4, 0], [0, 1.6]], 4, { twist: Math.PI / 4 }), C.red, { at: [0, 4.4, 0] }); k.add(prism([[0, 2.5], [0, 2.85], [5.2, 0.15], [5.2, 0]], 1.2), C.yellow, { at: [1.7, 0, 0, 0] });
        for (let i = 0; i < 6; i++) box(k, 1.0, 0.1, 0.3, C.teal, [0, 0.35 + i * 0.4, -1.8 - i * 0.12], { r: 0 }); k.pop(); SOL.push([cx - 11, cz - 9, cx - 5, cz - 3]);
      // swings
      k.push().at(cx + 10, 0, cz - 8); [-3, 3].forEach(x => { box(k, 0.2, 3.4, 0.2, C.red, [x, 0, -1.0, 0, 0.3], { r: 0 }); box(k, 0.2, 3.4, 0.2, C.red, [x, 0, 1.0, 0, -0.3], { r: 0 }); }); box(k, 6.4, 0.2, 0.2, C.red, [0, 3.2, 0], { r: 0 });
        [-1.5, 1.5].forEach(x => { [-0.35, 0.35].forEach(d => box(k, 0.04, 2.4, 0.04, C.dark, [x + d, 0.75, 0], { r: 0, ao: false })); box(k, 0.9, 0.08, 0.4, C.teal, [x, 0.72, 0], { r: 0 }); }); k.pop();
      // see-saw, roundabout, sandpit
      k.push().at(cx + 9, 0, cz + 9, 0.4); box(k, 0.5, 0.5, 0.5, C.yellow, [0, 0, 0], { r: 0.1 }); box(k, 5, 0.14, 0.5, C.blue, [0, 0.55, 0, 0, 0, 0.12], { r: 0.04 }); [-2.2, 2.2].forEach(x => box(k, 0.1, 0.4, 0.5, C.red, [x, 0.55 + x * 0.12, 0], { r: 0 })); k.pop();
      k.add(lathe([[2.2, 0], [2.2, 0.35], [0.3, 0.4], [0.3, 1.1], [0, 1.15]], 12), C.teal, { at: [cx - 8, 0, cz + 10] });
      k.add(lathe([[5, 0], [5, 0.5], [4.6, 0.55]], 12), C.wood, { at: [cx + 2, 0, cz + 2] }); k.add(lathe([[4.6, 0], [4.6, 0.04]], 12), C.cream, { at: [cx + 2, 0.4, cz + 2], ao: false }); box(k, 0.8, 0.4, 0.8, C.red, [cx + 3, 0.4, cz + 1], { r: 0.1 }); k.add(blob(0.5, { detail: 0, sy: 0.6 }), C.cream2, { at: [cx + 1, 0.55, cz + 3] });
      // picnic tables + benches round the ring
      [[-20, 12], [20, -16], [18, 16]].forEach(([dx, dz]) => { k.push().at(cx + dx, 0, cz + dz, 0.5); box(k, 2.2, 0.12, 0.9, C.wood, [0, 0.75, 0], { r: 0.04 }); [-1, 1].forEach(s2 => { box(k, 2.2, 0.08, 0.32, C.wood, [0, 0.44, s2 * 0.75], { r: 0 }); box(k, 0.12, 0.75, 1.7, C.wood2, [s2 * 0.85, 0, 0], { r: 0 }); }); k.pop(); });
      [[-28, -10, Math.PI / 2], [-28, 10, Math.PI / 2], [0, -29, 0], [0, 29, Math.PI]].forEach(([dx, dz, r]) => bench(k, cx + dx, cz + dz, r));
      [[-32, -24], [32, -22], [32, 24], [-30, 26]].forEach(([dx, dz], i) => treeAt(k, cx + dx, cz + dz, 1.2, i === 1 ? 'pine' : null)); lamp(k, cx - 4, cz + 28); lamp(k, cx + 4, cz - 28); bin(k, cx - 27, cz, C.green2); }

    // ---- D. Café Lawn (east, +z): a small café kiosk, tables with umbrellas, chess tables, picnic blankets on the lawn ----
    { const cx = 98, cz = 80;
      box(k, 34, 0.05, 22, C.pave, [cx, 0, cz - 4], { r: 0, ao: false }); path(cx - 1.5, 4, cx + 1.5, cz - 15); path(cx - 1.5, cz + 7, cx + 1.5, LZ);
      // kiosk: round, mint roof, counter with a striped awning ring
      k.push().at(cx, 0, cz - 4); k.add(lathe([[3.6, 0], [3.6, 2.8]], 10), C.cream, { grad: [0.88, 1.03] }); k.add(lathe([[3.7, 0], [3.7, 0.9]], 10), C.brown, {});
        for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.push().at(Math.cos(a) * 3.7, 2.6, Math.sin(a) * 3.7, -a + Math.PI / 2, 0.45); box(k, 2.3, 0.1, 1.3, i % 2 ? C.white : C.teal, [0, 0, 0.6], { r: 0.02 }); k.pop(); }
        k.add(lathe([[4.2, 0], [4.0, 0.4], [2.2, 2.0], [0.4, 2.6], [0, 2.7]], 10), C.teal, { at: [0, 3.2, 0], to: C.teal2 }); k.add(lathe([[0.3, 0], [0, 0.8]], 6), C.yellow, { at: [0, 5.9, 0] });
        k.add(lathe([[3.66, 0], [3.66, 1.0]], 10), C.glass, { at: [0, 1.15, 0], bucket: 'glass', to: C.glass2, ao: false }); k.pop(); SOL.push([cx - 4, cz - 8, cx + 4, cz]);
      // tables with umbrellas
      [[-11, -10], [-11, 0], [11, -10], [11, 0], [-5, -13], [5, -13]].forEach(([dx, dz], i) => { const x = cx + dx, z = cz + dz; table(k, x, z); chair(k, x - 0.8, z, Math.PI / 2, [C.red, C.teal][i % 2]); chair(k, x + 0.8, z, -Math.PI / 2, [C.red, C.teal][i % 2]);
        k.add(lathe([[0.05, 0], [0.05, 2.5]], 5), C.white, { at: [x, 0.8, z] }); k.add(lathe([[1.9, 0], [0.1, 0.7], [0, 0.72]], 8), [C.yellow, C.white, C.pink][i % 3], { at: [x, 2.7, z], grad: [0.9, 1.04] }); });
      // chess tables
      [[-8, 10], [8, 10]].forEach(([dx, dz]) => { const x = cx + dx, z = cz + dz; box(k, 1.3, 0.8, 1.3, C.white, [x, 0, z], { r: 0.1 }); if (!k.lod) for (let q = 0; q < 16; q++) box(k, 0.26, 0.02, 0.26, q % 2 ^ (q >> 2) % 2 ? C.dark : C.white, [x - 0.39 + (q % 4) * 0.26, 0.8, z - 0.39 + (q >> 2) * 0.26], { r: 0, ao: false });
        [[-1.1, 0], [1.1, 0]].forEach(([a]) => k.add(lathe([[0.3, 0], [0.3, 0.45]], 8), C.wood, { at: [x + a, 0, z] })); });
      // picnic blankets with a basket
      [[-24, 14, 0.3, C.red], [22, 16, -0.4, C.blue], [-22, -20, 0.8, C.yellow]].forEach(([dx, dz, r, c]) => { box(k, 2.6, 0.04, 2.0, c, [cx + dx, 0.03, cz + dz, r], { r: 0, ao: false }); if (!k.lod) box(k, 2.6, 0.045, 0.3, C.white, [cx + dx, 0.03, cz + dz, r], { r: 0, ao: false }); box(k, 0.6, 0.4, 0.4, C.wood, [cx + dx + 0.6, 0.05, cz + dz + 0.3, r], { r: 0.06 }); });
      [[-30, -24], [30, -22], [32, 22], [-30, 24], [0, 24]].forEach(([dx, dz], i) => treeAt(k, cx + dx, cz + dz, 1.2, i === 2 ? 'pine' : null)); lamp(k, cx - 18, cz - 4); lamp(k, cx + 18, cz - 4); bin(k, cx + 17, cz + 2, C.green2); }

    return wrap(k, { shadow: null }); }

  // ================= City Square service buildings (Dev's 5 pictures, 5 Dec). Our own versions: Vinland signs, no real logos or flags. =================
  // Each sits on a corner lot of about 76 x 58 m (no tile: the lot is already paved on the map); o.tile = true adds a lab tile. Front = +z.
  function vehicle(k, x, z, ry, kind, col, to) { k.push().at(x, 0, z, ry); const L = { bus: 11, van: 5.2, amb: 5.6 }[kind] || 4.4, Wd = kind === 'bus' ? 2.5 : 1.9, Hb = { bus: 3.0, van: 2.3, amb: 2.5 }[kind] || 1.45, body = col || C.white;
    const wheels = kind === 'bus' ? [-3.6, 3.6] : [-L / 2 + 0.9, L / 2 - 0.9]; wheels.forEach(w => [-1, 1].forEach(sd => k.add(lathe([[0.42, 0], [0.42, 0.3]], 8), C.dark, { at: [sd * (Wd / 2 - 0.1), 0.42, w, 0, 0, Math.PI / 2], ao: false })));
    if (kind === 'car' || kind === 'police' || kind === 'taxi') { box(k, Wd, 0.85, L, body, [0, 0.35, 0], { r: 0.22 }); box(k, Wd - 0.2, 0.7, L * 0.52, kind === 'police' ? C.white : body, [0, 1.1, -0.2], { r: 0.2 });
      box(k, Wd - 0.15, 0.5, L * 0.48, C.glass, [0, 1.18, -0.2], { r: 0.05, bucket: 'glass', to: C.glass2, ao: false });
      if (kind === 'police') { box(k, Wd + 0.02, 0.45, L * 0.5, C.white, [0, 0.6, 0.1], { r: 0.05 }); box(k, 0.5, 0.18, 0.3, C.red, [-0.28, 1.82, -0.2], { r: 0.04, bucket: 'glow' }); box(k, 0.5, 0.18, 0.3, C.blue, [0.28, 1.82, -0.2], { r: 0.04, bucket: 'glow' }); }
      if (kind === 'taxi') box(k, 0.7, 0.25, 0.3, C.white, [0, 1.85, -0.2], { r: 0.05 }); }
    else { box(k, Wd, Hb, L, body, [0, 0.4, 0], { r: 0.25, grad: [0.9, 1.04], to }); box(k, Wd + 0.02, 1.0, kind === 'bus' ? L - 2.2 : 0.06, C.glass, [0, 0.4 + Hb - 1.35, kind === 'bus' ? -0.4 : L / 2 - 0.02], { r: 0.04, bucket: 'glass', to: C.glass2, ao: false });
      box(k, Wd - 0.2, 0.9, 0.06, C.glass, [0, 0.4 + Hb - 1.2, L / 2 + 0.01], { r: 0, bucket: 'glass', to: C.glass2, ao: false });
      if (kind === 'amb') { box(k, Wd + 0.03, 0.35, L, C.red, [0, 1.2, 0], { r: 0 }); box(k, 0.6, 0.18, 0.3, C.red, [-0.3, 0.4 + Hb, 1.6], { r: 0.04, bucket: 'glow' }); box(k, 0.6, 0.18, 0.3, C.blue, [0.3, 0.4 + Hb, 1.6], { r: 0.04, bucket: 'glow' }); }
      if (kind === 'van') { box(k, Wd + 0.03, 0.25, L, C.red, [0, 1.0, 0], { r: 0 }); box(k, Wd + 0.03, 0.12, L, C.blue, [0, 1.3, 0], { r: 0 }); } }
    k.pop(); }
  function heli(k, x, y, z, ry, col) { k.push().at(x, y, z, ry); [-0.7, 0.7].forEach(sd => { box(k, 0.1, 0.1, 3.2, C.grey2, [sd, 0, 0], { r: 0 }); box(k, 0.08, 0.5, 0.08, C.grey2, [sd, 0.05, -0.8], { r: 0 }); box(k, 0.08, 0.5, 0.08, C.grey2, [sd, 0.05, 0.8], { r: 0 }); });
    k.add(blob(1.1, { detail: 1, sy: 0.75 }), col || C.white, { at: [0, 1.25, 0.2, 0, 0, 0, new T.Vector3(0.85, 1, 1.4)] }); k.add(blob(0.75, { detail: 0, sy: 0.7 }), C.glass, { at: [0, 1.4, 1.0, 0, 0, 0, new T.Vector3(0.95, 1, 1)], bucket: 'glass', to: C.glass2, ao: false });
    box(k, 0.25, 0.3, 3.4, col || C.white, [0, 1.3, -2.6], { r: 0.08 }); box(k, 0.1, 0.9, 0.5, col || C.white, [0, 1.3, -4.1], { r: 0.03 }); box(k, 0.06, 0.06, 7.2, C.dark, [0, 2.25, 0, 0.6], { r: 0 }); box(k, 0.06, 0.06, 7.2, C.dark, [0, 2.25, 0, -0.97], { r: 0 }); k.add(lathe([[0.12, 0], [0.12, 0.3]], 6), C.dark, { at: [0, 1.95, 0] }); k.pop(); }
  function flagPole(k, x, z, h, cols) { k.add(lathe([[0.3, 0], [0.3, 0.2], [0.08, 0.25], [0.06, h]], 8), C.grey2, { at: [x, 0, z] }); cols.forEach((c, i) => box(k, 2.6, 1.7 / cols.length, 0.06, c, [x + 1.35, h - 1.8 + (cols.length - 1 - i) * 1.7 / cols.length, z], { r: 0 })); k.add(blob(0.1, { detail: 0 }), C.yellow, { at: [x, h + 0.08, z], ao: false }); }
  function parkLines(k, x, z, n, ry, cars) { k.push().at(x, 0, z, ry); const bw = 2.9, L = 5.4; box(k, n * bw + 0.6, 0.04, L + 1, C.dark, [0, 0, 0], { r: 0, ao: false, jit: 0 });
    for (let i = 0; i <= n; i++) box(k, 0.12, 0.05, L, C.white, [-n * bw / 2 + i * bw, 0.01, 0], { r: 0, ao: false });
    (cars || []).forEach((c, i) => { if (c) vehicle(k, -n * bw / 2 + (i + 0.5) * bw, 0.2, 0, c[0], c[1]); }); k.pop(); }
  function lattice(k, x, y, z, h) { const w0 = 1.6; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.add(cbox(0.12, h, 0.12, 0), C.grey2, { at: [x + Math.cos(a) * w0 * 0.7, y, z + Math.sin(a) * w0 * 0.7, 0, 0, 0] }); }
    for (let t = 1; t < h; t += 1.6) box(k, w0 + 0.1, 0.08, w0 + 0.1, C.grey2, [x, y + t, z], { r: 0 }); k.add(lathe([[0.06, 0], [0.04, 3]], 5), C.red, { at: [x, y + h, z] }); k.add(lathe([[0.5, 0], [0.5, 0.1]], 10), C.white, { at: [x + 0.9, y + h - 2, z, 0, Math.PI / 2] }); }
  const VFLAG = () => [C.teal, C.yellow, C.teal];   // our flag (Vinland colours), never a real country's
  function lotTile(k, o, w, d) { if (o.tile) tile(k, w, d, 'pave'); }

  // ===== v2 (Dev, 5 Dec: "exactly like the pictures"): each building fills its whole corner block (76 x 59 m), like the reference tiles.
  // Light grey pavement all round, the building big in the middle, the picture's parts in the picture's places. Front = +z.
  const SW = '#dcdad5', SW2 = '#c4c1ba', ASPH = '#5d5f63';
  function slab(k, w, d) { box(k, w, 0.3, d, SW2, [0, -0.15, 0], { r: 0.1 }); box(k, w - 0.5, 0.04, d - 0.5, SW, [0, 0.15, 0], { r: 0, ao: false, jit: 0.01 });
    if (!k.lod) { for (let x = -w / 2 + 3; x < w / 2 - 1; x += 3) box(k, 0.05, 0.02, d - 0.8, SW2, [x, 0.19, 0], { r: 0, ao: false }); } }
  function asph(k, x0, z0, x1, z1) { box(k, x1 - x0, 0.05, z1 - z0, ASPH, [(x0 + x1) / 2, 0.17, (z0 + z1) / 2], { r: 0, ao: false, jit: 0.01 }); }
  function lawn(k, x0, z0, x1, z1) { box(k, x1 - x0, 0.35, z1 - z0, SW2, [(x0 + x1) / 2, 0.1, (z0 + z1) / 2], { r: 0.08 }); box(k, x1 - x0 - 0.5, 0.06, z1 - z0 - 0.5, C.grass, [(x0 + x1) / 2, 0.45, (z0 + z1) / 2], { r: 0, ao: false }); }
  function tLight(k, x, z, ry) { k.push().at(x, 0.2, z, ry); k.add(lathe([[0.14, 0], [0.11, 5.2]], 6), '#8d9096', { at: [0, 0, 0] }); box(k, 0.12, 0.12, 3.2, '#8d9096', [0, 5.0, 1.6], { r: 0 });
    [[0, 4.2, 3.0], [0, 2.6, 0.25]].forEach(([a, y, z2]) => { box(k, 0.45, 1.2, 0.4, '#2e3033', [a, y, z2], { r: 0.06 }); [[C.red, 0.95], ['#f2c14e', 0.6], ['#4fbf6a', 0.25]].forEach(([c, h]) => box(k, 0.24, 0.24, 0.06, c, [a, y + h, z2 + 0.2], { r: 0, bucket: 'glow' })); }); k.pop(); }
  function hydrant(k, x, z) { k.add(lathe([[0.22, 0], [0.22, 0.6], [0.28, 0.65], [0.1, 0.85]], 8), '#d9433a', { at: [x, 0.2, z] }); }
  function bins3(k, x, z, ry) { k.push().at(x, 0.2, z, ry); ['#4f7fc0', '#5aa95a', '#8d9096'].forEach((c, i) => { box(k, 0.7, 1.0, 0.6, c, [(i - 1) * 0.8, 0, 0], { r: 0.08 }); box(k, 0.74, 0.08, 0.64, '#3a3d42', [(i - 1) * 0.8, 1.0, 0], { r: 0 }); }); k.pop(); }
  function stLamp(k, x, z, ry) { k.push().at(x, 0.2, z, ry); k.add(lathe([[0.12, 0], [0.09, 6]], 6), '#8d9096', { at: [0, 0, 0] }); box(k, 0.1, 0.1, 1.6, '#8d9096', [0, 5.9, 0.8], { r: 0 }); box(k, 0.4, 0.15, 0.7, '#8d9096', [0, 5.8, 1.6], { r: 0.04 }); box(k, 0.3, 0.05, 0.5, '#fff2c0', [0, 5.76, 1.6], { r: 0, bucket: 'glow' }); k.pop(); }
  function fence(k, x0, z0, x1, z1, h) { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.5));
    k.push().at(x0, 0.2, z0, a); for (let i = 0; i <= n; i++) box(k, 0.1, h, 0.1, '#9aa0a6', [0, 0, i * L / n], { r: 0 }); box(k, 0.06, 0.06, L, '#9aa0a6', [0, h, L / 2], { r: 0 }); box(k, 0.03, h * 0.9, L, '#b9bec4', [0, 0.05, L / 2], { r: 0, ao: false }); k.pop(); }
  function hedge(k, x0, z0, x1, z1) { box(k, Math.abs(x1 - x0) || 1.2, 1.1, Math.abs(z1 - z0) || 1.2, '#4f9a45', [(x0 + x1) / 2, 0.2, (z0 + z1) / 2], { r: 0.12, to: '#7cc25e' }); }
  function cubeTree(k, x, z, s) { s = s || 1; k.push().at(x, 0.2, z, 0, 0, 0, s); box(k, 0.35, 2.0, 0.35, C.bark, [0, 0, 0], { r: 0 }); box(k, 2.2, 1.6, 2.2, C.leaf2, [0, 1.8, 0], { r: 0.2, to: C.leaf }); box(k, 1.6, 1.3, 1.6, C.leaf, [0, 3.2, 0], { r: 0.2, to: C.leafY }); k.pop(); }
  function colTree(k, x, z) { k.push().at(x, 0.2, z); box(k, 0.4, 1.5, 0.4, C.bark, [0, 0, 0], { r: 0 }); box(k, 1.8, 2.6, 1.8, '#4f8f45', [0, 1.4, 0], { r: 0.2, to: '#6fb05a' }); box(k, 1.4, 2.4, 1.4, '#5a9c4d', [0, 3.9, 0], { r: 0.2, to: '#7cbc62' }); box(k, 0.9, 1.4, 0.9, '#6fb05a', [0, 6.2, 0], { r: 0.2 }); k.pop(); }
  function bikeRack(k, x, z, n, ry) { if (k.lod) return; k.push().at(x, 0.2, z, ry || 0); for (let i = 0; i < n; i++) k.add(lathe([[0.4, 0], [0.4, 0.06]], 10), '#8d9096', { at: [i * 0.8, 0.4, 0, Math.PI / 2, 0, Math.PI / 2] }); k.pop(); }
  function winRow(k, x0, x1, step, y, z, ry, w, h, fr) { for (let x = x0; x <= x1 + 0.01; x += step) win(k, x, y, z, ry, w, h, { frame: fr, plain: true, sill: false }); }

  // P1 v4 (Dev, 5 Dec: "a corner office, facing two roads"): an L-shaped station on the street corner. The entrance tower stands ON the corner
  // and faces the crossing at 45 degrees; one wing runs along each road. Colours picked from Dev's picture.
  // The corner of the block is local (+x, +z); o.lotW / o.lotD = the block size in this frame (the map turns it to face its own corner).
  function vprism(k, pts, y0, h, col, o) { k.add(prism(pts.map(([x, z]) => [x, -z]), h), col, Object.assign({ at: [0, y0 + h / 2, 0, 0, -Math.PI / 2] }, o || {})); }
  function policeStation(o = {}) { const k = new Kit(o.seed || 430, o.lod), LW = o.lotW || 76, LD = o.lotD || 59,
      NV = '#4a6491', NV2 = '#5873a0', BG = '#9db3d2', WH = '#fdfaf4', RF = '#e6e1d9', FR = '#b9c1cc', GL = '#7c9cc0', GL2 = '#cfe3f2', SWc = '#f1ebe1', SWd = '#ddd4c6', GRN = '#a6d07a', HDG = '#7fb85c', HDG2 = '#b4dc88', ASP = '#a49d97';
    const F = 4.6, H = 2 * F, y = 0.2, Q4 = Math.PI / 4;
    box(k, LW, 0.3, LD, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, LW - 0.6, 0.04, LD - 0.6, SWc, [0, 0.18, 0], { r: 0, ao: false, jit: 0.01 });
    if (!k.lod) for (let x = -LW / 2 + 3; x < LW / 2; x += 3) box(k, 0.05, 0.02, LD - 1, SWd, [x, 0.2, 0], { r: 0, ao: false });
    k.push().at(LW / 2, 0, LD / 2);   // from here on (0, 0) is the street corner; the building is in -x, -z
    const win2 = (x, yy, z, ry) => { k.push().at(x, yy, z, ry); box(k, 1.7, 2.2, 0.2, FR, [0, 0, 0.05], { r: 0.05 }); box(k, 1.3, 1.8, 0.1, GL, [0, 0.2, 0.15], { r: 0, bucket: 'glass', to: GL2, ao: false }); if (!k.lod) box(k, 1.3, 0.08, 0.12, FR, [0, 1.05, 0.17], { r: 0 }); k.pop(); };
    // a wing: blue-grey ground floor, navy band, white first floor, thick navy parapet, grey roof, navy pilasters, windows on the street side + ends
    const wing = (x0, z0, x1, z1, front) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      box(k, w, F, d, BG, [cx, y, cz], { r: 0.12, grad: [0.85, 1.0] }); box(k, w, H - F, d, WH, [cx, y + F, cz], { r: 0.12, grad: [0.93, 1.02] });
      box(k, w + 0.3, 0.55, d + 0.3, NV2, [cx, y + F - 0.3, cz], { r: 0.08 }); box(k, w + 0.2, 0.45, d + 0.2, NV, [cx, y, cz], { r: 0.06 });
      [[cx, z1 + 0.05, w + 1.2, 1.1], [cx, z0 - 0.05, w + 1.2, 1.1], [x1 + 0.05, cz, 1.1, d + 1.2], [x0 - 0.05, cz, 1.1, d + 1.2]].forEach(([x, z, ww, dd]) => box(k, ww, 1.3, dd, NV, [x, y + H, z], { r: 0.25 }));
      box(k, w - 0.6, 0.12, d - 0.6, RF, [cx, y + H, cz], { r: 0, ao: false }); k.shade(x0, y + H - 0.4, z0, x1, y + H + 0.2, z1, 0.86);
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([x, z]) => box(k, 1.3, H + 0.1, 1.3, NV, [x, y, z], { r: 0.18 }));
      if (front === 'z') { for (let x = x0 + 4; x < x1 - 2; x += 4.2) { [1.3, F + 1.2].forEach(yy => { win2(x, y + yy, z1, 0); win2(x, y + yy, z0, Math.PI); }); if (x > x0 + 6 && x < x1 - 4 && Math.round((x - x0) / 4.2) % 2 === 0) box(k, 1.0, H, 1.0, NV, [x + 2.1, y, z1 + 0.1], { r: 0.15 }); } for (let z = z0 + 3.5; z < z1 - 2; z += 4.2) [1.3, F + 1.2].forEach(yy => win2(x0, y + yy, z, -Math.PI / 2)); }
      else { for (let z = z0 + 4; z < z1 - 2; z += 4.2) { [1.3, F + 1.2].forEach(yy => { win2(x1, y + yy, z, Math.PI / 2); win2(x0, y + yy, z, -Math.PI / 2); }); if (z > z0 + 6 && z < z1 - 4 && Math.round((z - z0) / 4.2) % 2 === 0) box(k, 1.0, H, 1.0, NV, [x1 + 0.1, y, z + 2.1], { r: 0.15 }); } for (let x = x0 + 3.5; x < x1 - 2; x += 4.2) [1.3, F + 1.2].forEach(yy => win2(x, y + yy, z0, Math.PI)); } };
    wing(-50, -21, -14, -8, 'z');     // the wing along the road in front (+z), long enough to reach the garden
    wing(-27, -42, -14, -14, 'x');    // the wing along the road on the right (+x)
    // the entrance tower ON the corner, facing the crossing (45 degrees)
    const TH = 12.6, tx = -15.6, tz = -9.6, P = [[-7, -5], [7, -5], [7, 2.6], [4.2, 5.4], [-4.2, 5.4], [-7, 2.6]], Pp = [[-7.6, -5.5], [7.6, -5.5], [7.6, 2.85], [4.45, 6.0], [-4.45, 6.0], [-7.6, 2.85]], Pr = [[-6.5, -4.6], [6.5, -4.6], [6.5, 2.4], [4.0, 4.9], [-4.0, 4.9], [-6.5, 2.4]];
    k.push().at(tx, 0, tz, Q4);
      vprism(k, P, y, TH, WH); vprism(k, Pp, y + TH, 1.3, NV); vprism(k, Pr, y + TH + 1.3, 0.06, RF, { ao: false }); vprism(k, Pp, y + F - 0.3, 0.55, NV2); vprism(k, Pp, y, 0.45, NV);
      [[-7, 2.6, 1], [7, 2.6, 1], [-4.2, 5.4, 1], [4.2, 5.4, 1]].forEach(([x, z, c]) => box(k, 1.3, TH + 0.1, 1.3, NV, [x, y, z, c * Q4], { r: 0.18 }));
      [-1, 1].forEach(sd => [1.4, F + 1.2, 2 * F + 1.0].forEach(yy => win2(sd * 5.65, y + yy, 4.05, sd * Q4)));
      const fz = 5.4; k.push().at(0, y, fz);
        box(k, 4.6, 3.6, 0.35, '#c9c6cf', [0, 0, 0.1], { r: 0.08 }); box(k, 3.6, 3.1, 0.12, GL, [0, 0.1, 0.3], { r: 0, bucket: 'glass', to: GL2, ao: false }); box(k, 0.14, 3.1, 0.14, '#9a99a3', [0, 0.1, 0.36], { r: 0 }); [-0.35, 0.35].forEach(x => box(k, 0.08, 0.7, 0.1, '#d8d6d2', [x, 1.3, 0.42], { r: 0 }));
        box(k, 5.8, 0.55, 1.5, '#e6e3e0', [0, 3.65, 0.75], { r: 0.1 }); box(k, 1.5, 0.55, 0.6, '#2e6cff', [-1.1, 4.2, 0.85], { r: 0.15, bucket: 'glow' }); box(k, 1.5, 0.55, 0.6, '#ff3030', [1.1, 4.2, 0.85], { r: 0.15, bucket: 'glow' });
        box(k, 0.5, 0.5, 0.1, '#e33', [2.9, 2.2, 0.2], { r: 0.05, bucket: 'glow' }); box(k, 0.5, 0.5, 0.1, '#3c3', [2.9, 1.6, 0.2], { r: 0.05, bucket: 'glow' });
        box(k, 6.6, 2.4, 0.3, NV, [0, F + 1.0, 0.08], { r: 0.08 }); box(k, 6.0, 1.9, 0.1, GL, [0, F + 1.25, 0.25], { r: 0, bucket: 'glass', to: GL2, ao: false }); [-1.5, 0, 1.5].forEach(x => box(k, 0.14, 1.9, 0.12, NV, [x, F + 1.25, 0.3], { r: 0 })); box(k, 6.0, 0.12, 0.12, NV, [0, F + 2.15, 0.3], { r: 0 });
        box(k, 8.4, 0.45, 0.6, '#e8e4df', [0, 2 * F - 1.0, 0.1], { r: 0.08 }); box(k, 8.2, 2.3, 0.45, '#f1eee9', [0, 2 * F - 0.1, 0.1], { r: 0.12 }); box(k, 7.6, 1.8, 0.2, NV, [0, 2 * F + 0.15, 0.3], { r: 0.08 });
        k.push().at(0, TH + 1.0, 0.75); k.add(prism([[-1.35, 1.1], [1.35, 1.1], [1.35, -0.1], [0, -1.5], [-1.35, -0.1]], 0.45), '#a9a8b1', { at: [0, 0, 0] }); k.add(prism([[-1.0, 0.85], [1.0, 0.85], [1.0, -0.05], [0, -1.12], [-1.0, -0.05]], 0.3), '#d4ae43', { at: [0, 0, 0.2], to: '#f0d070' }); k.pop();
        for (let i = 0; i < 3; i++) box(k, 6.8 - i * 0.5, 0.2 * (3 - i), 0.6, '#e3ded7', [0, 0, 0.9 + i * 0.6], { r: 0.04 });
        flagPole(k, -4.6, 3.4, 9.5, VFLAG()); flagPole(k, 4.6, 3.4, 9.5, [NV, '#d4ae43', NV]);
        k.pop();
      { const hy = y + TH + 1.36; [[-2.2, -1.5], [1.2, -1.5]].forEach(([x, z]) => { box(k, 3, 1.3, 2.4, '#efefed', [x, hy, z], { r: 0.15 }); [-0.7, 0.7].forEach(dx => k.add(lathe([[0.6, 0], [0.6, 0.06]], 12), '#8f949c', { at: [x + dx, hy + 1.32, z] })); }); }
    k.pop();
    // roof: helipad on the front wing, AC + round vents on the right wing; radio mast behind; garage at the end of the right wing
    { const hx = -36, hz = -14.5; box(k, 10.5, 0.06, 11, '#a9a6a4', [hx, y + H + 0.13, hz], { r: 0, ao: false }); [[0, 4.6, 9.2, 0.5], [0, -4.6, 9.2, 0.5], [4.4, 0, 0.5, 9.6], [-4.4, 0, 0.5, 9.6]].forEach(([x, z, w, d]) => box(k, w, 0.06, d, '#e6c24a', [hx + x, y + H + 0.17, hz + z], { r: 0, ao: false })); heli(k, hx, y + H + 0.2, hz, 0.6, '#f2f2f0'); }
    box(k, 4, 1.4, 3, '#efefed', [-20.5, y + H + 0.12, -30], { r: 0.15 }); [[-22, -22], [-20.8, -22], [-19.6, -22]].forEach(([x, z]) => k.add(lathe([[0.45, 0], [0.45, 0.9], [0.5, 0.95]], 10), '#8f949c', { at: [x, y + H + 0.12, z] }));
    lattice(k, -33, y, -30, 18);
    k.push().at(-20.5, y, -49); box(k, 12, 6.2, 12, WH, [0, 0, 0], { r: 0.12, grad: [0.9, 1.02] }); box(k, 12.2, 0.45, 12.2, NV, [0, 0, 0], { r: 0.06 });
      [[0, 6.05, 13, 1], [0, -6.05, 13, 1], [6.05, 0, 1, 12], [-6.05, 0, 1, 12]].forEach(([x, z, w, d]) => box(k, w, 0.9, d, NV, [x, 6.2, z], { r: 0.2 })); box(k, 11.4, 0.1, 11.4, RF, [0, 6.2, 0], { r: 0, ao: false });
      box(k, 0.3, 4.8, 6.4, '#b4b7be', [6.05, 0.2, 0], { r: 0.06 }); if (!k.lod) for (let i = 1; i < 11; i++) box(k, 0.08, 0.06, 5.8, '#cfd2d8', [6.22, 0.2 + i * 0.42, 0], { r: 0, ao: false }); box(k, 0.1, 0.6, 0.6, '#5262c9', [6.1, 3.4, 4.4], { r: 0.05, bucket: 'glow' }); k.pop();
    // police car bays along the right wing (between it and the right-hand road), nose-in at an angle
    box(k, 11, 0.05, 30, ASP, [-6.5, 0.2, -30], { r: 0, ao: false, jit: 0.01 }); for (let i = 0; i < 6; i++) box(k, 6.2, 0.03, 0.16, '#f3f0ea', [-7, 0.24, -19 - i * 3.9, 0.55], { r: 0, ao: false });
    [-21, -24.9, -28.8].forEach(z => vehicle(k, -7.5, z, -Math.PI / 2 + 0.55, 'police', '#3a3f4c'));
    // fenced garden at the end of the front wing, a lawn bed with round bushes along the front wing, lamp, bins, hydrants, traffic lights on the corner
    { const g0 = -LW + 1.5, g1 = -52; k.push().at((g0 + g1) / 2, y, -14); box(k, g1 - g0, 0.35, 16, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, g1 - g0 - 0.4, 0.06, 15.6, GRN, [0, 0.25, 0], { r: 0, ao: false }); k.pop();
      fence(k, g0 + 0.5, -22, g0 + 0.5, -6, 2.4); fence(k, g0 + 0.5, -6, g1, -6, 2.4); fence(k, g1, -22, g0 + 0.5, -22, 2.4); [[g0 + 5, -18], [g1 - 4, -10], [(g0 + g1) / 2, -14]].forEach(([x, z], i) => i < 2 ? bush(k, x, z, 1.2) : cubeTree(k, x, z, 1.1)); cubeTree(k, g0 + 4, -9, 0.9); cubeTree(k, g1 - 5, -19, 0.9); }
    box(k, 28, 0.35, 3.6, SWd, [-35, 0.1, -5.6], { r: 0.1 }); box(k, 27.6, 0.06, 3.2, GRN, [-35, 0.45, -5.6], { r: 0, ao: false }); [-47, -43.5, -40, -36.5, -33, -29.5, -26, -22.5].forEach(x => k.add(blob(0.9, { detail: 1, sy: 0.75, seed: x }), HDG, { at: [x, 1.0, -5.6], to: HDG2 }));
    stLamp(k, -36, -3, Math.PI); stLamp(k, -50, -3, Math.PI); stLamp(k, -1.5, -38, Math.PI / 2); bins3(k, -22, -2.2, 0);
    // staff car park behind the L, with a row of trees
    { const ax0 = -LW + 3, ax1 = -31, az0 = -LD + 3, az1 = -26; box(k, ax1 - ax0, 0.05, az1 - az0, ASP, [(ax0 + ax1) / 2, 0.2, (az0 + az1) / 2], { r: 0, ao: false, jit: 0.01 });
      const cols = ['#4f6a8f', '#c9c4bc', '#8a3b33', '#3d3f45', '#e8e4dc', '#6d7f5a'], rr = rng(77); for (let x = ax0 + 2.5; x < ax1 - 2; x += 2.9) { box(k, 0.14, 0.03, 5, '#f3f0ea', [x - 1.45, 0.24, az0 + 3.5], { r: 0, ao: false }); if (rr() < 0.55) vehicle(k, x, az0 + 3.5, 0, 'car', cols[Math.floor(rr() * cols.length)]); }
      for (let x = ax0 + 3; x < ax1 - 1; x += 7) cubeTree(k, x, az1 - 2, 0.9); } hydrant(k, -6, -2.5); hydrant(k, -2, -12);
    tLight(k, -1.5, -1.5, Q4 + Math.PI); tLight(k, -LW + 2, -1.5, Math.PI / 2); tLight(k, -1.5, -LD + 2, Math.PI);
    k.pop();
    const g = wrap(k, {});
    { const lz = 5.4 + 0.42, a = Q4, X0 = LW / 2 + tx + Math.sin(a) * lz, Z0 = LD / 2 + tz + Math.cos(a) * lz; text(g, o.title || 'POLICE', NV, '#ffffff', 7.4, 1.6, X0, y + 2 * F + 0.15 + 0.9, Z0, a, { size: 0.86 }); }
    return g; }

  // P2 v4 (Dev, 5 Dec: "make hospital as my reference image is"): a corner hospital. 3-floor corner block with the corner cut at 45 degrees,
  // red cross + glass entrance on the cut corner, HOSPITAL on the grey top band of both street faces, a 2-floor wing along each road,
  // a tall dark grey pillar with a red cross where the right wing starts, the ambulance canopy at the end of the left wing,
  // a taller block behind with the rooftop helipad, lawns + small trees along the street. Corner = local (+x, +z).
  function hospital(o = {}) { const k = new Kit(o.seed || 431, o.lod), LW = o.lotW || 59, LD = o.lotD || 76,
      WL = '#f1efec', BND = '#cfccc8', TOP = '#8d8b8b', RF = '#b3b1af', DK = '#77757a', GL = '#5d7fa8', GL2 = '#b4d0e8', FR = '#c3c6cb', RED = '#d8403f', SWc = '#f1ebe1', SWd = '#ddd4c6', GRN = '#a6d07a', ASP = '#a49d97';
    const F = 3.8, y = 0.2, Q4 = Math.PI / 4;
    box(k, LW, 0.3, LD, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, LW - 0.6, 0.04, LD - 0.6, SWc, [0, 0.18, 0], { r: 0, ao: false, jit: 0.01 });
    if (!k.lod) for (let x = -LW / 2 + 3; x < LW / 2; x += 3) box(k, 0.05, 0.02, LD - 1, SWd, [x, 0.2, 0], { r: 0, ao: false });
    k.push().at(LW / 2, 0, LD / 2);
    const winH = (x, yy, z, ry, w) => { k.push().at(x, yy, z, ry); box(k, (w || 2.2) + 0.3, 2.0, 0.18, FR, [0, 0, 0.05], { r: 0.04 }); box(k, w || 2.2, 1.7, 0.1, GL, [0, 0.15, 0.13], { r: 0, bucket: 'glass', to: GL2, ao: false }); k.pop(); };
    const crossP = (x, yy, z, ry, s) => { k.push().at(x, yy, z, ry, 0, 0, s || 1); box(k, 2.6, 2.6, 0.3, RED, [0, 0, 0.1], { r: 0.12 }); box(k, 1.8, 0.55, 0.12, '#ffffff', [0, 1.02, 0.28], { r: 0.04 }); box(k, 0.55, 1.8, 0.12, '#ffffff', [0, 0.4, 0.28], { r: 0.04 }); k.pop(); };
    // a plain 2-floor wing with grey floor bands, grey parapet, windows on the street side (front = 'z' or 'x') and the far end
    const wing = (x0, z0, x1, z1, fl, front) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = fl * F;
      box(k, w, h, d, WL, [cx, y, cz], { r: 0.1, grad: [0.9, 1.02] }); box(k, w + 0.1, 0.6, d + 0.1, BND, [cx, y, cz], { r: 0.05 }); for (let f = 1; f < fl; f++) box(k, w + 0.25, 0.35, d + 0.25, BND, [cx, y + f * F - 0.2, cz], { r: 0.05 });
      box(k, w + 0.6, 1.0, d + 0.6, TOP, [cx, y + h, cz], { r: 0.12 }); box(k, w - 0.6, 0.08, d - 0.6, RF, [cx, y + h + 1.0, cz], { r: 0, ao: false }); k.shade(x0, y + h + 0.5, z0, x1, y + h + 1.1, z1, 0.85);
      for (let f = 0; f < fl; f++) { const yy = y + f * F + 1.0;
        if (front === 'z') { for (let x = x0 + 3; x < x1 - 1.5; x += 3.8) { winH(x, yy, z1, 0); winH(x, yy, z0, Math.PI); } for (let z = z0 + 3; z < z1 - 1.5; z += 3.8) winH(x0, yy, z, -Math.PI / 2); }
        else { for (let z = z0 + 3; z < z1 - 1.5; z += 3.8) { winH(x1, yy, z, Math.PI / 2); winH(x0, yy, z, -Math.PI / 2); } for (let x = x0 + 3; x < x1 - 1.5; x += 3.8) winH(x, yy, z0, Math.PI); } } };
    const LWx = -(LW - 18), RZ = -(LD - 4);
    wing(LWx, -24, -28, -8, 2, 'z');            // left wing (along the front road), 2 floors
    wing(-25, RZ, -8, -28, 2, 'x');             // right wing (along the right road), 2 floors
    wing(-40, -46, -20, -28, 4, 'z');           // the tall block behind (helipad on top)
    // the corner block: 3 floors, corner cut at 45 degrees
    const H3 = 3 * F, A = [[-31, -6], [-13, -6], [-6, -13], [-6, -31], [-31, -31]], grow = (P, d) => P.map(([x, z]) => [x + (x > -20 ? d : -d), z + (z > -20 ? d : -d)]);
    vprism(k, A, y, H3, WL); vprism(k, grow(A, 0.08), y, 0.6, BND); [1, 2].forEach(f => vprism(k, grow(A, 0.15), y + f * F - 0.2, 0.35, BND));
    vprism(k, grow(A, 0.3), y + H3 - 0.2, 1.9, TOP); vprism(k, grow(A, -0.4), y + H3 + 1.7, 0.08, RF, { ao: false }); k.shade(-31, y + H3 + 1.2, -31, -6, y + H3 + 1.8, -6, 0.85);
    box(k, 3, 1.2, 2.4, '#d9d7d4', [-20, y + H3 + 1.75, -20], { r: 0.12 }); k.add(lathe([[0.6, 0], [0.6, 0.06]], 12), '#9a9897', { at: [-20, y + H3 + 2.97, -20] });
    for (let f = 0; f < 3; f++) { const yy = y + f * F + 1.0; for (let x = -28.5; x < -15; x += 3.6) winH(x, yy, -6, 0); for (let z = -28.5; z < -15; z += 3.6) winH(-6, yy, z, Math.PI / 2); }
    // the cut corner: big glass, the entrance + its band, the red cross on the top band
    k.push().at(-9.5, y, -9.5, Q4); const cw = 9.6;
      [1, 2].forEach(f => { box(k, cw - 1.6, 2.6, 0.2, FR, [0, f * F + 0.6, 0.02], { r: 0.04 }); box(k, cw - 2.2, 2.3, 0.1, GL, [0, f * F + 0.75, 0.12], { r: 0, bucket: 'glass', to: GL2, ao: false }); box(k, 0.12, 2.3, 0.14, FR, [0, f * F + 0.75, 0.16], { r: 0 }); });
      box(k, cw - 1.2, 0.5, 1.4, '#8c8a8b', [0, 3.0, 0.6], { r: 0.08 }); box(k, 4.2, 2.9, 0.2, FR, [0, 0, 0.05], { r: 0.04 }); box(k, 3.6, 2.6, 0.1, GL, [0, 0.1, 0.15], { r: 0, bucket: 'glass', to: GL2, ao: false }); box(k, 0.1, 2.6, 0.12, FR, [0, 0.1, 0.2], { r: 0 });
      [-3.2, 3.2].forEach(x => { box(k, 1.4, 2.4, 0.2, FR, [x, 0.4, 0.02], { r: 0.04 }); box(k, 1.1, 2.1, 0.1, GL, [x, 0.55, 0.12], { r: 0, bucket: 'glass', to: GL2, ao: false }); });
      crossP(0, H3 - 0.2, 0.32, 0, 1.15); k.pop();
    // the dark grey pillar where the right wing starts, with a red cross near the top (both street sides)
    box(k, 6.2, H3 + 3.4, 6.2, DK, [-9.2, y, -31.5], { r: 0.15, grad: [0.88, 1.04] }); box(k, 6.6, 0.5, 6.6, '#5f5d61', [-9.2, y + H3 + 3.4, -31.5], { r: 0.12 });
    crossP(-6.05, y + H3 - 0.4, -31.5, Math.PI / 2, 1.05);
    // helipad on the tall block
    { const hy = y + 4 * F + 1.08, hx = -30, hz = -37; box(k, 16, 0.1, 14, '#e8e6e3', [hx, hy, hz], { r: 0, ao: false }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(k, 1.2, 0.06, 1.2, '#e6c24a', [hx + a * 6.6, hy + 0.08, hz + b * 5.6], { r: 0, ao: false }));
      heli(k, hx, hy + 0.12, hz, 0.7, '#f2f2f0'); k.add(lathe([[0.12, 0], [0.12, 1.2]], 6), '#d8403f', { at: [hx + 7.6, hy, hz] }); door(k, -21, -37, Math.PI / 2, 1.2, 2.2, '#9a9897', false, 4 * F + y - 2.6); }
    // ambulance canopy at the end of the left wing, 2 ambulances, a driveway to the front road
    box(k, LW - 2 + LWx, 0.05, 26, ASP, [(-(LW - 1) + LWx) / 2, 0.2, -13], { r: 0, ao: false, jit: 0.01 });
    k.push().at((-(LW - 2) + LWx) / 2, y, -16); const aw = -LWx - (LW - 2); box(k, -aw + 1, 0.7, 12, '#e4e2df', [0, 4.1, 0], { r: 0.15 }); box(k, -aw + 1.2, 0.35, 12.2, BND, [0, 3.9, 0], { r: 0.05 });
      [[-1, -1], [-1, 1]].forEach(([a, b]) => box(k, 0.5, 4.1, 0.5, '#bdbab6', [a * (-aw / 2 - 0.1), 0, b * 5.6], { r: 0.08 })); vehicle(k, -2.4, 1.5, 0, 'amb'); vehicle(k, 2.2, 0.8, 0, 'amb'); k.shade(aw / 2, 0, -6, -aw / 2, 4.1, 6, 0.85); k.pop();
    // lawns + small trees + bushes along the streets
    box(k, 4.5, 0.35, -RZ - 34, SWd, [-3.4, 0.1, (RZ - 33) / 2], { r: 0.1 }); box(k, 4.1, 0.06, -RZ - 34.4, GRN, [-3.4, 0.45, (RZ - 33) / 2], { r: 0, ao: false });
    for (let z = -36; z > RZ + 2; z -= 7) cubeTree(k, -3.4, z, 0.8);
    box(k, -LWx - 32, 0.35, 4, SWd, [(LWx - 31) / 2, 0.1, -3.4], { r: 0.1 }); box(k, -LWx - 32.4, 0.06, 3.6, GRN, [(LWx - 31) / 2, 0.45, -3.4], { r: 0, ao: false }); for (let x = -33; x > LWx + 1; x -= 3.2) bush(k, x, -3.4, 0.8);
    // car park inside the L, behind
    { const ax0 = -(LW - 2), ax1 = -27, az0 = RZ + 1, az1 = -47; box(k, ax1 - ax0, 0.05, az1 - az0, ASP, [(ax0 + ax1) / 2, 0.2, (az0 + az1) / 2], { r: 0, ao: false, jit: 0.01 });
      const cols = ['#8fa7c9', '#ece7de', '#d98f7d', '#9aa0a8', '#f2d98a', '#a8c49a'], rr = rng(31); for (let z = az0 + 2.5; z < az1 - 2; z += 2.9) { box(k, 5, 0.03, 0.14, '#f3f0ea', [ax0 + 3.5, 0.24, z - 1.45], { r: 0, ao: false }); if (rr() < 0.6) vehicle(k, ax0 + 3.5, z, Math.PI / 2, 'car', cols[Math.floor(rr() * cols.length)]); }
      for (let z = az0 + 3; z < az1; z += 8) cubeTree(k, ax1 - 1.5, z, 0.85); }
    stLamp(k, -1.5, -24, Math.PI / 2); stLamp(k, -24, -1.5, Math.PI); bench(k, -20, -3.4, 0); bench(k, -3.4, -20, -Math.PI / 2); bins3(k, -15, -2.4, 0); hydrant(k, -2.6, -14);
    tLight(k, -1.5, -1.5, Q4 + Math.PI); tLight(k, -(LW - 2), -1.5, Math.PI / 2); tLight(k, -1.5, -(LD - 2), Math.PI);
    k.pop();
    const g = wrap(k, {}), X = v => LW / 2 + v, Z = v => LD / 2 + v, ty = y + H3 + 0.75;
    text(g, o.title || 'HOSPITAL', null, '#ffffff', 12, 1.7, X(-22), ty, Z(-6 + 0.36), 0, { size: 0.95 });
    text(g, o.title || 'HOSPITAL', null, '#ffffff', 12, 1.7, X(-6 + 0.36), ty, Z(-22), Math.PI / 2, { size: 0.95 });
    return g; }

  // P3 v4 (Dev, 5 Dec): a corner post office from Dev's picture. Dark charcoal body with red upper bands, the corner cut to face the crossing:
  // warm wood + glass entrance, POST OFFICE letters standing on the door canopy, a big sloping grey roof wedge over the corner on one slanted column,
  // the tall glass panel with our envelope sign on the right street, the loading dock with 2 roller doors + 2 vans further along that street,
  // parcel lockers, mailboxes, benches, bike racks, flower beds and 3 column trees along the left street. Corner = local (+x, +z).
  function postOffice(o = {}) { const k = new Kit(o.seed || 432, o.lod), LW = o.lotW || 59, LD = o.lotD || 76,
      DK = '#55565c', DK2 = '#45464c', RED = '#de5244', RF = '#c9c5bf', WD = '#c98f5a', WD2 = '#a8723f', GL = '#6f92b8', GL2 = '#c7def0', CAN = '#9a9ba0', SWc = '#f1ebe1', SWd = '#ddd4c6', PAV = '#e2dbd0', GRN = '#a6d07a', ASP = '#a49d97';
    const y = 0.2, Q4 = Math.PI / 4;
    box(k, LW, 0.3, LD, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, LW - 0.6, 0.04, LD - 0.6, SWc, [0, 0.18, 0], { r: 0, ao: false, jit: 0.01 });
    if (!k.lod) for (let x = -LW / 2 + 2; x < LW / 2; x += 2) box(k, 0.04, 0.02, LD - 1, SWd, [x, 0.2, 0], { r: 0, ao: false });
    k.push().at(LW / 2, 0, LD / 2);
    const win3 = (x, yy, z, ry, w, h) => { k.push().at(x, yy, z, ry); box(k, w + 0.3, h + 0.3, 0.18, DK2, [0, -0.15, 0.05], { r: 0.04 }); box(k, w, h, 0.1, GL, [0, 0, 0.13], { r: 0, bucket: 'glass', to: GL2, ao: false }); k.pop(); };
    // the body: a low part on the left street, a high part at the corner + right street; corner cut at 45 degrees
    const Hl = 7.6, Hh = 10.2;
    const LOW = [[-38, -30], [-20, -30], [-20, -8], [-38, -8]], HIGH = [[-22, -32], [-8, -32], [-8, -15], [-15, -8], [-22, -8]];
    const body = (P, h, band) => { const g2 = (Q, d) => { const cx = Q.reduce((s, p) => s + p[0], 0) / Q.length, cz = Q.reduce((s, p) => s + p[1], 0) / Q.length; return Q.map(([x, z]) => [x + Math.sign(x - cx) * d, z + Math.sign(z - cz) * d]); };
      vprism(k, P, y, h - band, DK); vprism(k, g2(P, 0.2), y + h - band, band, RED); vprism(k, g2(P, 0.35), y + h, 0.7, DK2); vprism(k, g2(P, -0.3), y + h + 0.7, 0.06, RF, { ao: false }); vprism(k, g2(P, 0.1), y, 0.5, DK2); };
    body(LOW, Hl, 2.2); body(HIGH, Hh, 2.6);
    // left street face (+z): wood panel, dark wall, parcel lockers; windows in the red band of the high part
    box(k, 5.5, 5.0, 0.3, WD, [-26, y + 0.3, -7.85], { r: 0.05, grad: [0.88, 1.04] }); if (!k.lod) for (let i = 0; i < 8; i++) box(k, 0.06, 4.8, 0.08, WD2, [-28.4 + i * 0.68, y + 0.4, -7.68], { r: 0, ao: false });
    k.push().at(-33.5, y, -7.6); for (let i = 0; i < 4; i++) { box(k, 1.25, 2.6, 0.8, '#9b9ea5', [-1.9 + i * 1.27, 0, 0.3], { r: 0.05 }); if (!k.lod) for (let j = 0; j < 4; j++) box(k, 1.05, 0.5, 0.05, '#c4c7cc', [-1.9 + i * 1.27, 0.3 + j * 0.6, 0.72], { r: 0, ao: false }); } box(k, 0.5, 0.4, 0.06, '#5d8ad6', [-1.9, 2.1, 0.73], { r: 0, bucket: 'glow' }); k.pop();
    [-34.5, -29.5, -24.5].forEach(x => box(k, 1.6, 0.5, 0.1, GL2, [x, y + Hl - 1.4, -7.78], { r: 0.03, bucket: 'glass' }));
    [-36, -32, -28, -24].forEach((x, i) => box(k, 1.8, 0.3, 1.2, GL2, [x + (i % 2) * 0.5, y + Hl + 0.76, -16 - (i % 2) * 6], { r: 0.06, bucket: 'glass' }));
    // the cut corner: wood + glass + doors, the door canopy with the letters on it, steps and a ramp with rails
    k.push().at(-11.5, y, -11.5, Q4); const cw = 9.9;
      box(k, cw, Hh - 2.6, 0.3, WD, [0, 0.3, -0.05], { r: 0.05, grad: [0.88, 1.04] }); if (!k.lod) for (let i = 0; i < 13; i++) box(k, 0.06, Hh - 2.9, 0.08, WD2, [-4.6 + i * 0.77, 0.4, 0.12], { r: 0, ao: false });
      box(k, 4.2, 3.2, 0.2, DK2, [0, 0.3, 0.12], { r: 0.04 }); box(k, 3.6, 2.9, 0.1, GL, [0, 0.4, 0.2], { r: 0, bucket: 'glass', to: GL2, ao: false }); box(k, 0.1, 2.9, 0.12, DK2, [0, 0.4, 0.26], { r: 0 });
      box(k, 9.4, 0.55, 2.4, '#f0ede8', [0, 3.9, 1.2], { r: 0.1 }); box(k, 9.6, 0.25, 2.6, DK, [0, 4.45, 1.2], { r: 0.06 });
      for (let i = 0; i < 4; i++) box(k, 8.4 - i * 0.6, 0.2 * (4 - i), 0.7, '#d8d3cc', [-0.5, 0, 0.9 + i * 0.7], { r: 0.04 }); k.push().at(4.4, 0, 2.6, 0, -0.06); box(k, 2.2, 0.5, 4.6, '#d8d3cc', [0, 0, 0], { r: 0.04 }); [-1.0, 1.0].forEach(x => box(k, 0.08, 0.08, 4.6, '#a9adb3', [x, 1.2, 0], { r: 0 })); k.pop();
      // the sloping roof wedge over the corner + its slanted column
      k.push().at(0, Hh + 0.5, -0.5, 0, 0.22); box(k, 13, 0.8, 7.5, CAN, [0, -0.4, 0], { r: 0.2, grad: [0.85, 1.02] }); if (!k.lod) for (let i = 0; i < 5; i++) box(k, 13.1, 0.08, 0.3, '#b3b4b8', [0, 0.4, -3 + i * 1.5], { r: 0, ao: false }); k.pop();
      k.push().at(-6.0, 0, 3.2, 0, -0.12, -0.1); box(k, 1.1, Hh - 0.8, 1.1, DK, [0, 0, 0], { r: 0.12 }); k.pop();
    k.pop();
    // right street face (+x): the tall glass panel with the envelope sign, then the dock wing
    k.push().at(-7.7, y, -20.5, Math.PI / 2); box(k, 6.5, Hh + 0.4, 0.5, GL, [0, 0, 0], { r: 0.04, bucket: 'glass', to: GL2, ao: false }); for (let i = -2; i <= 2; i++) box(k, 0.14, Hh + 0.4, 0.14, DK2, [i * 1.6, 0, 0.3], { r: 0 }); box(k, 7.0, 0.5, 0.8, DK2, [0, Hh + 0.4, 0], { r: 0.08 });
      box(k, 2.8, 2.4, 0.45, RED, [0.8, 6.2, 0.45], { r: 0.12 }); box(k, 2.0, 1.4, 0.1, '#f6d06a', [0.8, 6.65, 0.72], { r: 0.03, bucket: 'glow' }); k.add(prism([[-1.0, 0], [1.0, 0], [0, -0.7]], 0.06), RED, { at: [0.8, 8.05, 0.8] }); k.pop();
    { const d0 = -54, d1 = -32, dx0 = -30, dx1 = -8, Hd = 7.2; box(k, dx1 - dx0, Hd - 2.2, d1 - d0, RED, [(dx0 + dx1) / 2, y, (d0 + d1) / 2], { r: 0.1, grad: [0.88, 1.02] }); box(k, dx1 - dx0 + 0.3, 2.2, d1 - d0 + 0.3, DK, [(dx0 + dx1) / 2, y + Hd - 2.2, (d0 + d1) / 2], { r: 0.1 });
      box(k, dx1 - dx0 + 0.6, 0.6, d1 - d0 + 0.6, DK2, [(dx0 + dx1) / 2, y + Hd, (d0 + d1) / 2], { r: 0.12 }); box(k, dx1 - dx0 - 0.4, 0.06, d1 - d0 - 0.4, RF, [(dx0 + dx1) / 2, y + Hd + 0.6, (d0 + d1) / 2], { r: 0, ao: false });
      [-48, -38].forEach(z => { k.push().at(dx1 + 0.1, y, z, Math.PI / 2); box(k, 6.2, 4.6, 0.3, DK2, [0, 0, 0], { r: 0.05 }); box(k, 5.4, 4.0, 0.12, '#d3d5d9', [0, 0.25, 0.15], { r: 0.02 }); if (!k.lod) for (let i = 1; i < 9; i++) box(k, 5.4, 0.05, 0.06, '#b0b3b8', [0, 0.25 + i * 0.44, 0.24], { r: 0, ao: false }); k.pop(); });
      box(k, 2.2, 1.1, 20, '#d8d3cc', [dx1 + 1.1, y, (d0 + d1) / 2], { r: 0.05 }); if (!k.lod) for (let i = 0; i < 20; i++) box(k, 0.12, 0.14, 0.5, i % 2 ? '#3a3b40' : '#f2c14e', [dx1 + 2.2, y + 1.1, d0 + 1 + i], { r: 0, ao: false });
      box(k, 6.5, 0.05, d1 - d0 + 2, ASP, [-3.2, 0.2, (d0 + d1) / 2], { r: 0, ao: false, jit: 0.01 }); vehicle(k, -3.6, -48, Math.PI / 2, 'van'); vehicle(k, -3.6, -38, Math.PI / 2, 'van'); }
    // roof: skylight strip + solar panels + AC on the high part
    box(k, 7, 0.8, 2.6, GL2, [-15.5, y + Hh + 0.76, -27], { r: 0.15, bucket: 'glass' }); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) k.add(cbox(2.6, 0.12, 1.7, 0), '#3e5f95', { at: [-18.5 + j * 2.9, y + Hh + 1.6, -20 + i * 2.2, 0, -0.3], bucket: 'glass', to: '#86a9d8' });
    [[-12, -29.5], [-9.8, -29.5]].forEach(([x, z]) => { box(k, 1.9, 1.2, 1.9, '#eeeeec', [x, y + Hh + 0.76, z], { r: 0.12 }); k.add(lathe([[0.6, 0], [0.6, 0.06]], 12), '#9a9ba0', { at: [x, y + Hh + 1.98, z] }); });
    // the left street: plaza with benches, flower beds, bike racks, 3 column trees, mailboxes at the corner, planters along the kerb
    box(k, LW - 40, 0.05, 22, PAV, [-(LW + 38) / 2 + 0.5, 0.2, -19], { r: 0, ao: false });
    lawn(k, -(LW - 2), -28, -42, -18); [-(LW - 6), -(LW - 11)].forEach(x => colTree(k, x, -23)); colTree(k, -46, -23); for (let i = 0; i < 12; i++) k.add(blob(0.3, { detail: 0 }), [C.pink, '#f6d06a', '#e0352b', '#ffffff', '#b28be0'][i % 5], { at: [-(LW - 3.5) + i * 1.3, 0.85, -19.5], ao: false });
    bench(k, -46, -14, 0); bench(k, -40, -11, 0); bikeRack(k, -45, -6, 4); bins3(k, -36, -2, 0);
    [[-14.5, '#d9443a'], [-13.3, '#3f6fbf']].forEach(([x, c]) => { box(k, 0.8, 1.3, 0.7, c, [x, y, -3.6], { r: 0.15 }); k.add(lathe([[0.4, 0], [0.4, 0.1]], 8), c, { at: [x, y + 1.3, -3.6, 0, 0, Math.PI / 2] }); });
    [[-24, -1.6], [-32, -1.6], [-1.6, -26], [-1.6, -6]].forEach(([x, z], i) => { box(k, i < 2 ? 3.2 : 1.2, 0.6, i < 2 ? 1.2 : 3.2, '#9a6a45', [x, y, z], { r: 0.06 }); for (let j = 0; j < 5; j++) k.add(blob(0.24, { detail: 0 }), [C.pink, '#f6d06a', '#e0352b'][j % 3], { at: [x + (i < 2 ? -1.2 + j * 0.6 : 0), y + 0.75, z + (i < 2 ? 0 : -1.2 + j * 0.6)], ao: false }); });
    // staff car park behind, trees
    { const az0 = -(LD - 2), az1 = -58; box(k, LW - 4, 0.05, az1 - az0, ASP, [-LW / 2, 0.2, (az0 + az1) / 2], { r: 0, ao: false, jit: 0.01 }); const cols = ['#8fa7c9', '#ece7de', '#d98f7d', '#9aa0a8', '#f2d98a'], rr = rng(41);
      for (let x = -(LW - 4); x < -4; x += 2.9) { box(k, 0.14, 0.03, 5, '#f3f0ea', [x - 1.45, 0.24, az0 + 3.5], { r: 0, ao: false }); if (rr() < 0.55) vehicle(k, x, az0 + 3.5, 0, 'car', cols[Math.floor(rr() * cols.length)]); } for (let x = -(LW - 5); x < -5; x += 8) cubeTree(k, x, az1 + 1.5, 0.85); }
    stLamp(k, -1.5, -16, Math.PI / 2); stLamp(k, -20, -1.5, Math.PI); hydrant(k, -2.6, -30); tLight(k, -1.5, -1.5, Q4 + Math.PI); tLight(k, -(LW - 2), -1.5, Math.PI / 2); tLight(k, -1.5, -(LD - 2), Math.PI);
    k.pop();
    const g = wrap(k, {});
    { const lz = 2.2, X0 = LW / 2 - 11.5 + Math.sin(Q4) * lz, Z0 = LD / 2 - 11.5 + Math.cos(Q4) * lz; text(g, o.title || 'POST OFFICE', null, '#9a5230', 9.6, 1.9, X0, y + 4.7 + 0.95, Z0, Q4, { size: 0.95, shadow: true }); }
    return g; }

  // P4 v4 (Dev, 5 Dec): the transit hub from Dev's picture, on its street corner. A square 2-floor block: warm grey panels between white pilasters,
  // white parapet with green + yellow bands, the green bus sign on the corner, TRANSIT over the doors on the front street, a long canopy
  // over the bus platform on the right street with benches + timetable boards, 2 bus lay-bys cut into the kerb there with 2 colourful buses,
  // a taxi lay-by on the front street, a planted island with trees + traffic lights on the corner, bike racks, staff parking behind. Corner = local (+x, +z).
  function transitHub(o = {}) { const k = new Kit(o.seed || 433, o.lod), LW = o.lotW || 76, LD = o.lotD || 59,
      TP = '#c9bfb3', TP2 = '#a89d92', PN = '#8f8a86', WH = '#f3f0eb', GN = '#3f8f68', YL = '#e2b84e', RF = '#bdb9b4', GL = '#6f92b8', GL2 = '#c7def0', SWc = '#f1ebe1', SWd = '#ddd4c6', ASP = '#a49d97', GRN = '#a6d07a';
    const y = 0.2, Q4 = Math.PI / 4, F = 4.8, H = 2 * F, x0 = -40, x1 = -12, z0 = -40, z1 = -12, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box(k, LW, 0.3, LD, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, LW - 0.6, 0.04, LD - 0.6, SWc, [0, 0.18, 0], { r: 0, ao: false, jit: 0.01 });
    if (!k.lod) for (let x = -LW / 2 + 3; x < LW / 2; x += 3) box(k, 0.05, 0.02, LD - 1, SWd, [x, 0.2, 0], { r: 0, ao: false });
    k.push().at(LW / 2, 0, LD / 2);
    // the block
    box(k, W, H, D, TP, [cx, y, cz], { r: 0.1, grad: [0.9, 1.02] }); box(k, W + 0.1, 0.6, D + 0.1, TP2, [cx, y, cz], { r: 0.05 });
    [[0, 1], [1, 0]].forEach(([fx, fz]) => { for (let i = 0; i < 4; i++) { const t = -W / 2 + (i + 0.5) * W / 4;   // dark spandrel panels + windows per bay, both street faces
      [0, 1].forEach(f => { const yy = y + f * F; if (fz) { box(k, W / 4 - 1.6, 1.0, 0.2, PN, [cx + t, yy + F - 1.2, z1 + 0.05], { r: 0.04 }); box(k, W / 4 - 2.4, 2.4, 0.12, GL, [cx + t, yy + 1.0, z1 + 0.08], { r: 0, bucket: 'glass', to: GL2, ao: false }); }
        else { box(k, 0.2, 1.0, D / 4 - 1.6, PN, [x1 + 0.05, yy + F - 1.2, cz + t], { r: 0.04 }); box(k, 0.12, 2.4, D / 4 - 2.4, GL, [x1 + 0.08, yy + 1.0, cz + t], { r: 0, bucket: 'glass', to: GL2, ao: false }); } }); } });
    for (let i = 0; i <= 4; i++) { const t = -W / 2 + i * W / 4; box(k, 1.5, H + 0.2, 1.0, WH, [cx + t, y, z1 + 0.1], { r: 0.15 }); box(k, 1.5, H + 0.2, 1.0, WH, [cx + t, y, z0 - 0.1], { r: 0.15 }); box(k, 1.0, H + 0.2, 1.5, WH, [x1 + 0.1, y, cz + t], { r: 0.15 }); box(k, 1.0, H + 0.2, 1.5, WH, [x0 - 0.1, y, cz + t], { r: 0.15 }); }
    box(k, W + 0.6, 0.45, D + 0.6, GN, [cx, y + H, cz], { r: 0.06 }); box(k, W + 0.7, 0.45, D + 0.7, YL, [cx, y + H + 0.45, cz], { r: 0.06 }); box(k, W + 0.8, 0.45, D + 0.8, GN, [cx, y + H + 0.9, cz], { r: 0.06 });
    [[cx, z1 + 0.45, W + 1.4, 1.1], [cx, z0 - 0.45, W + 1.4, 1.1], [x1 + 0.45, cz, 1.1, D + 1.4], [x0 - 0.45, cz, 1.1, D + 1.4]].forEach(([x, z, w, d]) => box(k, w, 1.2, d, WH, [x, y + H + 1.35, z], { r: 0.25 }));
    box(k, W - 0.4, 0.1, D - 0.4, RF, [cx, y + H + 1.4, cz], { r: 0, ao: false }); k.shade(x0, y + H + 1.0, z0, x1, y + H + 2.5, z1, 0.86);
    // the corner bus sign
    k.push().at(x1 + 0.55, y + H - 1.6, z1 + 0.55, Q4); box(k, 3.0, 3.4, 0.5, GN, [0, 0, 0], { r: 0.18 }); box(k, 2.2, 2.4, 0.12, WH, [0, 0.45, 0.3], { r: 0.25 }); box(k, 1.7, 1.2, 0.14, GN, [0, 1.5, 0.36], { r: 0.1 }); box(k, 1.3, 0.45, 0.16, WH, [0, 1.85, 0.38], { r: 0.05 }); [-0.5, 0.5].forEach(x => k.add(lathe([[0.18, 0], [0.18, 0.12]], 8), GN, { at: [x, 0.9, 0.38, 0, Math.PI / 2] })); k.pop();
    // TRANSIT doors on the front street (+z): glass doors, dark sign canopy, poster board, small light
    const dx = cx - W / 8; box(k, 4.2, 3.3, 0.2, '#5b6470', [dx, y, z1 + 0.2], { r: 0.04 }); box(k, 3.6, 3.0, 0.12, '#3f6aa8', [dx, y + 0.1, z1 + 0.3], { r: 0, bucket: 'glass', to: '#7fa3cf', ao: false }); box(k, 0.1, 3.0, 0.14, '#2e3a4a', [dx, y + 0.1, z1 + 0.38], { r: 0 });
    k.push().at(dx, y + 3.5, z1 + 1.1, 0, -0.08); box(k, 7.6, 1.6, 2.2, '#5a5e66', [0, 0, 0], { r: 0.1 }); k.pop();
    box(k, 1.6, 2.2, 0.15, WH, [dx + 4.6, y + 0.6, z1 + 0.6], { r: 0.04 }); box(k, 1.3, 1.9, 0.06, '#d9e6ef', [dx + 4.6, y + 0.75, z1 + 0.7], { r: 0, bucket: 'glass' }); box(k, 0.6, 0.6, 0.1, '#e84a3e', [dx + 2.8, y + 2.0, z1 + 0.55], { r: 0.05, bucket: 'glow' });
    // the platform canopy on the right street (+x) + benches + boards
    k.push().at(x1 + 4.5, y, cz - 1); box(k, 7.5, 0.4, 34, '#a7acb3', [0, 4.6, 0, 0, 0, -0.1], { r: 0.08 }); if (!k.lod) for (let i = 0; i < 14; i++) box(k, 7.6, 0.1, 0.22, '#868b92', [0, 5.0, -16.5 + i * 2.55, 0, 0, -0.1], { r: 0 });
      for (let z = -15; z <= 15; z += 7.5) box(k, 0.45, 4.4, 0.45, '#727880', [2.9, 0, z], { r: 0.06 }); [-11, -3.5, 4, 11.5].forEach(z => bench(k, 0.5, z, -Math.PI / 2)); [-7.5, 7.5].forEach(z => { box(k, 0.3, 2.4, 2.0, '#4f555d', [2.2, 0, z], { r: 0.05 }); box(k, 0.06, 1.7, 1.7, '#dfeaf2', [2.38, 0.5, z], { r: 0, bucket: 'glass' }); }); k.pop();
    // bus lay-bys cut into the kerb on the right street, 2 colourful buses
    box(k, 4.2, 0.06, 38, ASP, [-2.1, 0.2, cz - 1], { r: 0, ao: false, jit: 0.01 }); box(k, 0.2, 0.03, 38, '#f3f0ea', [-4.1, 0.25, cz - 1], { r: 0, ao: false }); [-20, -1].forEach(z => box(k, 4, 0.03, 0.2, '#f3f0ea', [-2.1, 0.25, cz + z], { r: 0, ao: false }));
    vehicle(k, -2.0, cz - 10, 0, 'bus', '#e9738a', '#8fb8e3'); vehicle(k, -2.0, cz + 7, 0, 'bus', '#6fc28f', '#f2c55a');
    // taxi lay-by on the front street, the taxi, an island with low hedges + lamp
    box(k, 16, 0.06, 4.4, ASP, [dx - 6, 0.2, -2.2], { r: 0, ao: false, jit: 0.01 }); box(k, 16, 0.03, 0.2, '#f3f0ea', [dx - 6, 0.25, -4.3], { r: 0, ao: false }); vehicle(k, dx - 4, -2.2, Math.PI / 2, 'taxi', '#f2c14e');
    lawn(k, dx - 19, -9.5, dx - 13, -5.5); [dx - 18, dx - 16, dx - 14].forEach(x => hedge(k, x, -7.5, x, -7.5)); stLamp(k, dx - 14.5, -5, Math.PI);
    // the corner island: lawn, 2 trees, traffic lights, bins, hydrants; bike racks + a lawn with trees by the doors
    lawn(k, -10, -10, -2.5, -5); cubeTree(k, -7.8, -7.5, 1.0); cubeTree(k, -4.6, -7.4, 0.85); tLight(k, -1.5, -1.5, Q4 + Math.PI); tLight(k, -8.5, -1.2, Math.PI); bins3(k, -11, -2.4, 0); hydrant(k, -1.6, -8.5); hydrant(k, x0 - 4, -2);
    lawn(k, x0 - 12, -11, x0 - 1, -4); cubeTree(k, x0 - 9, -7.5, 1.0); cubeTree(k, x0 - 4.5, -8, 0.9); bikeRack(k, x0 - 2, -2.6, 5); stLamp(k, x0 - 13, -1.5, Math.PI); tLight(k, -(LW - 2), -1.5, Math.PI / 2); tLight(k, -1.5, -(LD - 2), Math.PI);
    // roof: AC units, a plant box, vents, an aerial
    [[cx - 6, cz + 6], [cx + 6, cz - 7]].forEach(([x, z]) => { box(k, 3.4, 1.3, 2.4, '#eeeeec', [x, y + H + 1.5, z], { r: 0.15 }); [-0.8, 0.8].forEach(d2 => k.add(lathe([[0.6, 0], [0.6, 0.06]], 12), '#9a9ba0', { at: [x + d2, y + H + 2.82, z] })); });
    box(k, 4, 2, 3.4, '#9fa3a8', [cx + 2, y + H + 1.5, cz - 10], { r: 0.12 }); [[cx + 3, cz + 4], [cx + 4.2, cz + 4]].forEach(([x, z]) => k.add(lathe([[0.3, 0], [0.3, 0.9]], 8), '#9a9ba0', { at: [x, y + H + 1.5, z] })); k.add(lathe([[0.06, 0], [0.05, 3]], 5), '#8f949c', { at: [cx - 11, y + H + 1.5, cz + 11] });
    // staff + spare bus parking behind
    { const ax0 = -(LW - 2), ax1 = x0 - 4, az0 = -(LD - 2), az1 = -14; box(k, ax1 - ax0, 0.05, az1 - az0, ASP, [(ax0 + ax1) / 2, 0.2, (az0 + az1) / 2], { r: 0, ao: false, jit: 0.01 });
      [[az0 + 9, '#8fb8e3', '#f3b0bf'], [az0 + 13, '#f3b0bf', '#f2c55a'], [az0 + 17, '#7fbf8f', '#8fb8e3']].forEach(([z, c1, c2]) => { vehicle(k, ax0 + 7, z, Math.PI / 2, 'bus', c1, c2); box(k, 13, 0.03, 0.16, '#f3f0ea', [ax0 + 7, 0.24, z + 2], { r: 0, ao: false }); }); const cols = ['#8fa7c9', '#ece7de', '#d98f7d', '#9aa0a8', '#f2d98a'], rr = rng(53); for (const zz of [az0 + 3.5, az1 - 9]) for (let x = ax0 + 16; x < ax1 - 2; x += 2.9) { box(k, 0.14, 0.03, 5, '#f3f0ea', [x - 1.45, 0.24, zz], { r: 0, ao: false }); if (rr() < 0.55) vehicle(k, x, zz, 0, 'car', cols[Math.floor(rr() * cols.length)]); }
      for (let x = ax0 + 4; x < ax1; x += 8) cubeTree(k, x, az1 - 2, 0.85); }
    k.pop();
    const g = wrap(k, {});
    text(g, o.title || 'TRANSIT', '#5a5e66', '#ffffff', 7.0, 1.4, LW / 2 + dx, y + 3.5 + 0.1, LD / 2 + z1 + 2.25, 0, { size: 0.78 });
    return g; }

  // P6 v2 (Dev, 5 Dec: 16 shop pictures). One shared base taken from Dev's pictures: a 2-floor box on the left of its lot, 3 glass bays per floor,
  // a floor band, parapet + roof rail, a cream name board standing on the front edge, roof AC units + ducts + a big air unit + a stair box,
  // a side car park on the right that runs back to the rear yard (dumpster, loading door), the yard opening onto the service alley.
  // Sidewalk: tree, lamp, green bin, bike hoops, bollards. Each shop then adds its own look (colours, roof, awnings, signs, props).
  const BIG = {
    dept: { n: 'DEPARTMENT STORE', wall: '#ece3c8', acc: '#c47a66', ent: 'canopy', ex: ['flags'] },
    food: { n: 'FOOD COURT', wall: '#e9e6e0', acc: '#a6cfa2', ent: 'none', glassBox: true, ex: ['umbrellas', 'stalls'], umb: '#e9dccb' },
    hotel: { n: 'HOTEL', wall: '#f2efe9', acc: '#dccaa6', fl: 4, fh: 3.6, ent: 'porte', ex: ['balconies', 'annex'] },
    electronics: { n: 'ELECTRONICS', wall: '#a9b9c9', acc: '#56616e', rail: '#4f5862', ent: 'none', ex: ['screens'] },
    cinema: { n: 'CINEMA', wall: '#c9b2bc', acc: '#b39aa6', ent: 'marquee', blank: true, ex: ['posters', 'blade'] },
    flowers: { n: 'FLOWERS + GIFTS', wall: '#aed6a8', acc: '#c4e2bd', ent: 'glasshouse', ex: ['pots'] },
    music: { n: 'MUSIC', wall: '#bba6e0', acc: '#a58fd0', ent: 'awn', aw: ['#4c4f5c', '#9a9ca6'], ex: ['keys'] },
    sports: { n: 'SPORTS', wall: '#a7cff0', acc: '#f0954a', par: '#8fc0e8', ent: 'none', ex: ['stripes', 'bikes', 'kayaks', 'hoop'] },
    restaurant: { n: 'RESTAURANT', wall: '#f1e6c6', acc: '#cdb995', roof: 'tile', ent: 'pergola', ex: ['tables'] },
    toys: { n: 'TOY STORE', wall: '#a9cbe9', acc: '#a9cbe9', ent: 'awns', aw: ['#7fb3e0', '#f7f5ef'], ex: ['bricks', 'balloons'] },
    pharmacy: { n: 'PHARMACY', wall: '#f4f4f1', acc: '#5dba63', ent: 'canopyW', ex: ['checks', 'cross'] },
    furniture: { n: 'FURNITURE', wall: '#c99a6c', acc: '#5f5f66', ent: 'canopy', ex: ['planks', 'skylights'] },
    super: { n: 'SUPERMARKET', wall: '#f5f4ef', acc: '#aad9a4', ent: 'canopyW', ex: ['trolleys'] },
    bakery: { n: 'BAKERY', wall: '#f1c75e', acc: '#e3b14c', roof: 'tile', ent: 'awn', aw: ['#e0594c', '#f7f2ea'], ex: ['umbrellas'], umb: ['#e0594c', '#f7f2ea'] },
    fashion: { n: 'FASHION', wall: '#f2b9b5', acc: '#e8a7a3', ent: 'awn', aw: ['#ef8fa3', '#fbf1f1'], ex: ['mannequins'] },
    books: { n: 'BOOKS + CAFE', wall: '#b8695b', acc: '#a5cf9f', ent: 'awn', aw: ['#7fbf86', '#f7f5ef'], ex: ['brick', 'arches', 'umbrellas'], umb: '#7fbf86' }
  };
  function bigShop(o = {}) { const K = BIG[o.kind] || BIG.dept, kn = Object.keys(BIG).indexOf(o.kind), k = new Kit(o.seed || 460 + kn, o.lod), lo = k.lod, LW = o.lotW || 47, LD = o.lotD || 42, y = 0.2, rr = rng(91 + kn), ex = K.ex || [];
    const GL = '#5f7786', GL2 = '#a9bcc6', SWc = '#e4e0dc', SWd = '#cbc5bf', ASP = '#77767b', WH = '#f6f4ef', FRM = '#8b9097', RAIL = K.rail || '#a9adb3', ROOF = '#a8a29e', CREAM = '#f3ecd0', TILE = '#d4644f';
    const fl = K.fl || 2, fh = K.fh || 4.6, H = fl * fh, bx0 = -LW / 2 + 2, bx1 = LW / 2 - 14, BW = bx1 - bx0, cx = (bx0 + bx1) / 2, z1 = LD / 2 - 5, BD0 = Math.min(26, LD - 16), zB = z1 - BD0, z0 = ex.includes('annex') ? z1 - Math.round(BD0 * 0.55) : zB, BD = z1 - z0, zc = (z0 + z1) / 2, tile = K.roof === 'tile';
    // lot: pavement in front, side car park + rear yard (asphalt) that opens onto the alley
    box(k, LW, 0.3, LD, SWd, [0, -0.1, 0], { r: 0.1 }); box(k, LW - 0.6, 0.04, LD - 0.6, SWc, [0, 0.18, 0], { r: 0, ao: false, jit: 0.01 });
    box(k, LW / 2 - bx1 - 0.6, 0.05, z1 + 1 + LD / 2, ASP, [(bx1 + 0.6 + LW / 2) / 2, 0.2, (z1 + 1 - LD / 2) / 2], { r: 0, ao: false, jit: 0.01 });
    box(k, bx1 - bx0 + 2, 0.05, zB + LD / 2 - 0.3, ASP, [cx, 0.2, (zB - LD / 2 + 0.3) / 2], { r: 0, ao: false, jit: 0.01 });
    box(k, LW / 2 - bx1 - 0.6, 0.25, 0.4, SWd, [(bx1 + 0.6 + LW / 2) / 2, 0.15, z1 + 1.2], { r: 0.06 });
    const px0 = LW / 2 - 6.2; for (let z = z1 - 1; z > -LD / 2 + 6; z -= 2.9) box(k, 5.4, 0.03, 0.14, '#f3f0ea', [px0 + 2.7, 0.24, z], { r: 0, ao: false });
    const cars = ['#e6d6b0', '#8fb394', '#cf8a76', '#97adc6', '#ddd6c8'];
    for (let z = z1 - 2.45, i = 0; z > -LD / 2 + 7; z -= 2.9, i++) if (rr() < 0.3) vehicle(k, px0 + 2.7, z, Math.PI / 2, i === 0 && rr() < 0.4 ? 'van' : 'car', cars[Math.floor(rr() * cars.length)]);
    vehicle(k, bx0 + 3, -LD / 2 + 4, 0, 'car', cars[Math.floor(rr() * cars.length)]);
    box(k, 3.0, 1.5, 1.6, '#6f9a6f', [bx0 + 9, y, zB - 1.4], { r: 0.08 }); box(k, 3.1, 0.15, 1.7, '#5b7f5b', [bx0 + 9, y + 1.5, zB - 1.4, 0, 0.12], { r: 0.03 });
    if (!lo) { fence(k, LW / 2 - 0.4, zB + 2, LW / 2 - 0.4, -LD / 2 + 0.5, 2.0); [[bx1 + 0.9, zB + 1.5], [bx1 + 0.9, zB + 5.5]].forEach(([x, z]) => box(k, 0.25, 0.9, 0.25, '#e6c14f', [x, y, z], { r: 0.05 })); }
    // the building
    const body = (x0, x1, za, zb, h, col) => { box(k, x1 - x0, h, zb - za, col, [(x0 + x1) / 2, y, (za + zb) / 2], { r: 0.08, grad: [0.92, 1.02] }); };
    if (!K.glassBox) body(bx0, bx1, z0, z1, H, K.wall);
    const plin = K.glassBox ? '#9a9ea5' : K.acc; box(k, BW + 0.2, 0.55, BD + 0.2, plin, [cx, y, zc], { r: 0.05 });
    for (let f = 1; f < fl; f++) box(k, BW + 0.35, 0.75, BD + 0.35, K.acc, [cx, y + f * fh - 0.45, zc], { r: 0.08 });
    // fronts: 3 bays a floor on the street face, the side face's front part glazed; mullions every ~2.3 m
    const GLs = K.glassBox ? ['#c8b79c', '#f1e6d2'] : [GL, GL2], bays = 3, pier = 1.2, bw = (BW - pier * (bays + 1)) / bays, gtop = [], gl = (x, yy, z, w, h, side) => { if (side) box(k, 0.14, h, w, GLs[0], [x, yy, z], { r: 0, bucket: 'glass', to: GLs[1], ao: false }); else box(k, w, h, 0.14, GLs[0], [x, yy, z], { r: 0, bucket: 'glass', to: GLs[1], ao: false });
      const n = Math.max(1, Math.round(w / 2.3)); if (!lo) for (let i = 1; i < n; i++) { const t = -w / 2 + i * w / n; if (side) box(k, 0.2, h, 0.14, FRM, [x, yy, z + t], { r: 0 }); else box(k, 0.14, h, 0.2, FRM, [x + t, yy, z], { r: 0 }); }
      if (side) { box(k, 0.24, 0.16, w + 0.2, FRM, [x, yy - 0.08, z], { r: 0 }); box(k, 0.24, 0.16, w + 0.2, FRM, [x, yy + h - 0.08, z], { r: 0 }); } else { box(k, w + 0.2, 0.16, 0.24, FRM, [x, yy - 0.08, z], { r: 0 }); box(k, w + 0.2, 0.16, 0.24, FRM, [x, yy + h - 0.08, z], { r: 0 }); } };
    const bayX = i => bx0 + pier + bw / 2 + i * (bw + pier), sideL = BD * 0.62;
    for (let f = 0; f < fl; f++) { const yy = y + f * fh + (f ? 0.25 : 0.55), hh = fh - (f ? 1.15 : 1.25);
      if (K.blank && f > 0) continue; if (ex.includes('balconies') && f > 0) continue; if (tile && f > 0) { /* upper floor under the tiles: windows only */ }
      for (let i = 0; i < bays; i++) { if (f === 0 && i === 1 && !K.glassBox) { const dw = Math.min(bw - 1.5, 4.4); gl(bayX(i) - (bw - dw) / 4 - dw / 4 - 0.4, yy, z1 + 0.07, (bw - dw) / 2 - 0.4, hh); gl(bayX(i) + (bw - dw) / 4 + dw / 4 + 0.4, yy, z1 + 0.07, (bw - dw) / 2 - 0.4, hh);
          box(k, dw + 0.5, 3.4, 0.3, '#6f7780', [bayX(i), y, z1 + 0.1], { r: 0.03 }); box(k, dw, 3.15, 0.12, '#6f8fb4', [bayX(i), y, z1 + 0.27], { r: 0, bucket: 'glass', to: '#a9c3dd', ao: false }); box(k, 0.1, 3.15, 0.14, '#4a5560', [bayX(i), y, z1 + 0.34], { r: 0 }); continue; }
        gl(bayX(i), yy, z1 + 0.07, bw, hh); }
      gl(bx1 + 0.07, yy, z1 - pier - sideL / 2, sideL, hh, true); gl(bx0 - 0.07, yy, z1 - pier - sideL / 2, sideL, hh, true); }
    if (!ex.includes('annex')) { box(k, 0.25, 4.0, 4.6, '#e6e6e3', [bx1 + 0.08, y, z0 + 3.4], { r: 0.04 }); if (!lo) for (let i = 0; i < 6; i++) box(k, 0.08, 0.06, 4.4, '#b9bec5', [bx1 + 0.22, y + 0.5 + i * 0.6, z0 + 3.4], { r: 0 }); box(k, 0.3, 0.3, 5.0, FRM, [bx1 + 0.12, y + 4.0, z0 + 3.4], { r: 0.03 }); box(k, 3.4, 0.03, 5.0, '#d9d6d0', [bx1 + 1.9, 0.24, z0 + 3.4], { r: 0, ao: false }); }
    if (K.glassBox) { [bx0, bx1].forEach(x => [z0, z1].forEach(z => box(k, 0.7, H, 0.7, '#8f949b', [x, y, z], { r: 0.06 }))); for (let i = 1; i < bays; i++) box(k, 0.5, H, 0.5, '#8f949b', [bx0 + i * BW / bays, y, z1], { r: 0.05 });
      gl(cx, y + fh + 0.25, z0 - 0.07, BW - 1, fh - 1.15); gl(bx1 + 0.07, y + fh + 0.25, zc - sideL / 2 + 1, BD - sideL - 2, fh - 1.15, true);
      box(k, BW, H - 0.2, BD, '#dcd6cc', [cx, y + 0.1, zc], { r: 0, ao: false }); box(k, BW - 2, 0.3, BD - 2, '#c9a27e', [cx, y + fh - 0.4, zc], { r: 0, ao: false }); }
    // door canopies / awnings / porches
    const dX = bayX(1);
    if (K.ent === 'canopy' || K.ent === 'canopyW') { const c = K.ent === 'canopyW' ? WH : '#b7bcc2'; k.push().at(dX, y + 3.9, z1 + 1.3, 0, -0.12); box(k, 6.4, 0.3, 2.8, c, [0, 0, 0], { r: 0.06 }); k.pop(); if (!lo && K.ent === 'canopy') [-2.8, 2.8].forEach(x => box(k, 0.08, 0.08, 2.6, FRM, [dX + x, y + 4.4, z1 + 1.1, 0, -0.45], { r: 0 })); }
    else if (K.ent === 'awn') awn(k, dX - 3.2, dX + 3.2, y + 3.9, z1 + 0.1, 1.7, K.aw[0], K.aw[1]);
    else if (K.ent === 'awns') for (let i = 0; i < bays; i++) awn(k, bayX(i) - bw / 2, bayX(i) + bw / 2, y + 3.9, z1 + 0.1, 1.7, K.aw[0], K.aw[1]);
    else if (K.ent === 'porte') { const px = bayX(0) + 1; box(k, 9, 1.0, 7.2, WH, [px, y + 4.2, z1 + 3.4], { r: 0.15 }); box(k, 9.4, 0.25, 7.6, '#e9e5dc', [px, y + 5.2, z1 + 3.4], { r: 0.05 }); [-3.8, 3.8].forEach(x => box(k, 0.9, 4.2, 0.9, WH, [px + x, y, z1 + 6.4], { r: 0.1 }));
      box(k, 12, 0.06, 5.2, ASP, [px, 0.2, LD / 2 - 2.6], { r: 0, ao: false }); }
    else if (K.ent === 'marquee') { box(k, 8.4, 2.4, 2.2, WH, [dX, y + 4.0, z1 + 1.2], { r: 0.15 }); box(k, 8.6, 0.35, 2.4, '#a9757a', [dX, y + 3.9, z1 + 1.2], { r: 0.06 }); box(k, 8.6, 0.35, 2.4, '#a9757a', [dX, y + 6.4, z1 + 1.2], { r: 0.06 });
      if (!lo) for (let x = -3.9; x <= 3.95; x += 0.6) [y + 4.1, y + 6.3].forEach(yy => box(k, 0.22, 0.22, 0.1, '#ffe7a0', [dX + x, yy, z1 + 2.35], { r: 0, bucket: 'glow' })); }
    else if (K.ent === 'glasshouse') { const gw = BW - 4; k.push().at(cx, y + 4.4, z1, 0, 0.32); box(k, gw, 0.12, 3.8, '#a9c9c4', [0, 0, 1.9], { r: 0, bucket: 'glass', to: '#dcefe8' }); if (!lo) for (let x = -gw / 2; x <= gw / 2 + 0.01; x += gw / 8) box(k, 0.14, 0.2, 3.9, WH, [x, 0, 1.9], { r: 0 }); k.pop();
      [-gw / 2, 0, gw / 2].forEach(x => box(k, 0.18, 3.2, 0.18, WH, [cx + x, y, z1 + 3.5], { r: 0 })); }
    else if (K.ent === 'pergola') [bayX(0), bayX(2)].forEach(x => { [-2.2, 2.2].forEach(d => [z1 + 0.6, z1 + 3.8].forEach(z => box(k, 0.3, 3.4, 0.3, '#a9794e', [x + d, y, z], { r: 0.04 })));
      for (let t = -2.4; t <= 2.41; t += 0.8) box(k, 0.18, 0.25, 3.9, '#b98a5e', [x + t, y + 3.4, z1 + 2.2], { r: 0.02 }); if (!lo) for (let i = 0; i < 4; i++) k.add(blob(0.8, { detail: 0, lump: 0.2, seed: i + kn }), '#6fa556', { at: [x - 1.8 + i * 1.2, y + 3.6, z1 + 1 + (i % 2) * 2.2], to: '#94c46e' }); });
    // roof: tiles, or parapet + rail + kit
    if (tile) { const rh = BD * 0.3, a = Math.atan2(rh, BD / 2), L = Math.hypot(rh, BD / 2) + 1.0;
      k.add(prism([[-BD / 2, 0], [BD / 2, 0], [0, rh - 0.3]], BW - 0.1), K.wall, { at: [cx, y + H, zc, Math.PI / 2] });
      [1, -1].forEach(s => box(k, BW + 1.2, 0.45, L, TILE, [cx, y + H + rh / 2 - 0.3, zc + s * BD / 4, 0, s * a], { r: 0.1, grad: [0.86, 1.06] }));
      if (!lo) for (let i = 1; i < 6; i++) { const t = i / 6; [1, -1].forEach(s => box(k, BW + 1.2, 0.12, 0.12, '#b9523f', [cx, y + H + rh * (1 - t) - 0.05 + 0.3, zc + s * (BD / 2) * t + s * 0.25], { r: 0 })); }
      box(k, BW + 1.3, 0.45, 0.8, '#b9523f', [cx, y + H + rh - 0.4, zc], { r: 0.15 });
      [bx0 + BW * 0.3, bx0 + BW * 0.72].forEach(x => { const dz = z1 - BD * 0.22; box(k, 2.4, 2.6, 2.6, K.wall, [x, y + H + rh * 0.3, dz], { r: 0.08 }); k.add(prism([[-1.6, 0], [1.6, 0], [0, 1.3]], 3.0), TILE, { at: [x, y + H + rh * 0.3 + 2.5, dz, 0] }); box(k, 1.4, 1.3, 0.12, GL, [x, y + H + rh * 0.3 + 0.7, dz + 1.33], { r: 0, bucket: 'glass', to: '#f6d58a' }); });
      [[bx0 + BW * 0.5, zc - 2], [bx1 - 3, zc + 3]].forEach(([x, z]) => { box(k, 1.8, 4.6, 1.8, '#b06a52', [x, y + H + rh * 0.35, z], { r: 0.05 }); box(k, 2.1, 0.35, 2.1, '#9a5a44', [x, y + H + rh * 0.35 + 4.6, z], { r: 0.04 }); }); }
    else { const PC = K.glassBox ? '#d8d2ca' : K.par || K.acc, ph = 1.1; box(k, BW - 0.4, 0.1, BD - 0.4, ROOF, [cx, y + H, zc], { r: 0, ao: false, jit: 0.01 });
      if (K.glassBox) { k.push().at(cx - 1, y + H + 0.9, zc + 1, 0, -0.07, 0.04); box(k, BW + 5, 0.45, BD + 5, '#cbc4bb', [0, 0, 0], { r: 0.12, grad: [0.9, 1.04] }); k.pop(); box(k, 0.5, 1.4, 0.5, '#8f949b', [bx1, y + H, z0], { r: 0 }); box(k, 0.5, 1.4, 0.5, '#8f949b', [bx0, y + H, z0], { r: 0 }); box(k, 0.5, 2.0, 0.5, '#8f949b', [bx0, y + H, z1], { r: 0 }); box(k, 0.5, 2.0, 0.5, '#8f949b', [bx1, y + H, z1], { r: 0 }); }
      else { [[cx, z1, BW + 0.6, 0.7], [cx, z0, BW + 0.6, 0.7], [bx0, zc, 0.7, BD + 0.6], [bx1, zc, 0.7, BD + 0.6]].forEach(([x, z, w, d]) => box(k, w, ph, d, PC, [x, y + H, z], { r: 0.1 })); k.shade(bx0, y + H, z0, bx1, y + H + 2, z1, 0.85);
        box(k, 6.5, 1.6, 5.5, PC, [bx0 + 4.5, y + H, z0 + 3.6], { r: 0.1 }); box(k, 6.1, 0.08, 5.1, ROOF, [bx0 + 4.5, y + H + 1.6, z0 + 3.6], { r: 0, ao: false });
        if (!lo) { const ry = y + H + ph + 1.0; [[cx, z1 - 0.1, BW, 0], [cx, z0 + 0.1, BW, 0], [bx0 + 0.1, zc, BD, 1], [bx1 - 0.1, zc, BD, 1]].forEach(([x, z, L, s]) => { box(k, s ? 0.08 : L, 0.08, s ? L : 0.08, RAIL, [x, ry, z], { r: 0 }); for (let t = -L / 2 + 0.2; t <= L / 2; t += 3) box(k, 0.07, 1.0, 0.07, RAIL, [s ? x : x + t, ry - 1.0, s ? z + t : z], { r: 0 }); }); }
        // AC units + ducts + the long air unit
        const ay = y + H + 0.1; [[cx - BW * 0.18, zc + 2], [cx - BW * 0.18 + 2.6, zc + 3.2]].forEach(([x, z]) => { box(k, 2.2, 1.2, 1.8, WH, [x, ay, z], { r: 0.12 }); if (!lo) k.add(lathe([[0.55, 0], [0.55, 0.05]], 10), '#9a9ea5', { at: [x, ay + 1.21, z] }); });
        if (!lo) { k.add(lathe([[0.32, 0], [0.32, BW * 0.35]], 8), '#d4d4d2', { at: [cx - BW * 0.1, ay + 0.4, zc + 0.3, Math.PI / 2, 0, -Math.PI / 2] }); k.add(lathe([[0.32, 0], [0.32, 5]], 8), '#d4d4d2', { at: [cx + BW * 0.05, ay + 0.4, zc + 0.3, 0, Math.PI / 2] }); }
        box(k, 2.4, 1.6, 2.4, '#d2d1cf', [cx + BW * 0.05, ay, zc - 2], { r: 0.4 }); box(k, BW * 0.3, 2.0, 4.2, '#d8d7d5', [bx1 - BW * 0.2, ay, zc - 2.5], { r: 0.15 }); box(k, BW * 0.18, 1.2, 3.2, '#d8d7d5', [bx1 - BW * 0.2 - 3, ay, zc + 2], { r: 0.15 }); } }
    // the name board on the front edge (dark letters on cream)
    const sw = Math.min(BW * 0.55, Math.max(11, K.n.length * 0.95)), sbx = cx - BW * 0.1, sy = tile ? y + H - 0.6 : y + H - 0.9, sH = 3.4, sz = z1 + (tile ? 0.6 : 0.45);
    if (!ex.includes('blade')) { box(k, sw + 0.5, sH + 0.5, 0.45, K.glassBox ? '#9a9ea5' : (K.ent === 'awn' && K.aw[0]) || K.acc, [sbx, sy - 0.25, sz - 0.1], { r: 0.12 }); box(k, sw, sH, 0.5, CREAM, [sbx, sy, sz], { r: 0.06 }); }
    // shop details
    if (ex.includes('flags') && !lo) [bx0 + 2, bx0 + BW * 0.33, bx0 + BW * 0.62, bx1 - 4].forEach((x, i) => { box(k, 0.08, 2.6, 0.08, '#b9bdc2', [x, y + H + 1.1, z1 - 1.5], { r: 0 }); box(k, 1.3, 0.8, 0.05, ['#c47a66', '#a9c3dd', '#e9d79a', '#e39a7a'][i], [x + 0.68, y + H + 2.85, z1 - 1.5], { r: 0 }); });
    if (ex.includes('stalls')) { box(k, BW + 0.5, 0.8, BD + 0.5, K.acc, [cx, y + fh - 0.5, zc], { r: 0.08 }); [['#f2a65e', bayX(0) - 1], ['#f2d16b', bayX(1) - 3], ['#e5675a', bayX(1) + 1.8], ['#7fb0e0', bayX(2) + 1]].forEach(([c, x], i) => { box(k, 4.4, 1.6, 0.4, c, [x, y + fh - (i % 2 ? 1.6 : 0.3), z1 + 0.5], { r: 0.25, grad: [0.92, 1.05] }); box(k, 3.8, 1.1, 0.12, '#fbf1d0', [x, y + fh - (i % 2 ? 1.35 : 0.05), z1 + 0.72], { r: 0.1 }); }); }
    if (ex.includes('umbrellas') || ex.includes('tables')) { const xs = [bayX(0) - 1.5, bayX(0) + 2.5, bayX(2) - 1.5, bayX(2) + 2.5]; xs.forEach((x, i) => { const z = z1 + 2.6 + (i % 2) * 0.9; table(k, x, z, '#b98a5e'); chair(k, x - 0.9, z, Math.PI / 2, '#a9794e'); chair(k, x + 0.9, z, -Math.PI / 2, '#a9794e');
      if (ex.includes('umbrellas')) { const u = Array.isArray(K.umb) ? K.umb[i % 2] : K.umb; k.add(lathe([[0.04, 0], [0.04, 2.3]], 5), '#8d9096', { at: [x, y, z] }); k.add(lathe([[1.5, 0], [0, 0.55]], 8), u, { at: [x, y + 2.1, z] }); if (Array.isArray(K.umb) && !lo) k.add(lathe([[0.55, 0], [0, 0.2]], 8), K.umb[(i + 1) % 2], { at: [x, y + 2.45, z] }); } }); }
    if (ex.includes('balconies')) for (let f = 1; f < fl; f++) { const yy = y + f * fh; for (let i = 0; i < bays; i++) [-1, 1].forEach(s => { const x = bayX(i) + s * bw / 4.2; box(k, 1.5, fh - 1.2, 0.14, GL, [x, yy + 0.25, z1 + 0.07], { r: 0, bucket: 'glass', to: GL2, ao: false }); box(k, 2.0, 0.18, 1.0, WH, [x, yy + 0.2, z1 + 0.5], { r: 0.04 }); if (!lo) box(k, 2.0, 0.9, 0.12, '#d2c3a6', [x, yy + 0.38, z1 + 0.95], { r: 0.02 }); });
      [bx0, bx1].forEach(xx => [z1 - 3, z1 - 8].forEach(z => box(k, 0.14, fh - 1.4, 1.5, GL, [xx + Math.sign(xx - cx) * 0.07, yy + 0.4, z], { r: 0, bucket: 'glass', to: GL2, ao: false }))); for (let i = 0; i <= bays; i++) box(k, 0.6, H - fh, 0.4, K.acc, [bx0 + pier / 2 + i * (bw + pier), y + fh, z1 + 0.1], { r: 0.05 }); }
    if (ex.includes('annex')) { body(bx0 + 0.5, bx1 - 0.5, zB, z0, 2 * fh, '#e3d3b4'); box(k, BW - 0.4, 0.9, z0 - zB + 0.3, '#d6c39e', [cx, y + 2 * fh, (zB + z0) / 2 - 0.1], { r: 0.1 }); box(k, BW * 0.4, 1.6, 4, '#d8d7d5', [cx + 3, y + 2 * fh + 0.9, (zB + z0) / 2], { r: 0.15 });
      gl(bx1 - 0.43, y + 0.55, (zB + z0) / 2 + 2, z0 - zB - 7, fh - 1.25, true); box(k, 0.2, 3.8, 4.4, '#b9bec5', [bx1 - 0.4, y, zB + 3], { r: 0.04 }); }
    if (ex.includes('screens') && !lo) for (let i = 0; i < bays; i++) [y + 1.6, y + fh + 1.4].forEach(yy => box(k, 1.4, 0.9, 0.06, '#cfeaff', [bayX(i) + (i === 1 ? 3 : 0), yy, z1 + 0.17], { r: 0, bucket: 'glow' }));
    if (ex.includes('posters')) { const P = ['#6f8fb4', '#8fc46e', '#e0a0b0', '#f2c86b']; [bayX(0) - 1.6, bayX(0) + 1.6, bayX(2) - 1.6, bayX(2) + 1.6].forEach((x, i) => { box(k, 2.4, 3.2, 0.2, '#7a5a4a', [x, y + fh + 0.6, z1 + 0.1], { r: 0.04 }); box(k, 2.0, 2.8, 0.08, P[i], [x, y + fh + 0.8, z1 + 0.22], { r: 0, bucket: 'glow' }); });
      [z1 - 4, z1 - 8].forEach((z, i) => { box(k, 0.2, 3.2, 2.4, '#7a5a4a', [bx1 + 0.1, y + fh + 0.6, z], { r: 0.04 }); box(k, 0.08, 2.8, 2.0, P[i + 2], [bx1 + 0.22, y + fh + 0.8, z], { r: 0, bucket: 'glow' }); }); }
    if (ex.includes('blade')) { [-2.6, 2.6].forEach(d => { box(k, 2.2, H - 4.6, 1.6, K.wall, [dX + d, y + 6.6, z1 + 0.5], { r: 0.1 }); box(k, 1.6, 1.4, 1.2, K.wall, [dX + d, y + H + 2, z1 + 0.5], { r: 0.1 }); }); box(k, 2.4, 10.2, 0.8, '#5c3b3e', [dX, y + 6.6, z1 + 0.9], { r: 0.1 });
      if (!lo) for (let t = 0; t < 9.8; t += 0.55) [-1.05, 1.05].forEach(d => box(k, 0.16, 0.16, 0.1, '#ffe7a0', [dX + d, y + 6.8 + t, z1 + 1.32], { r: 0, bucket: 'glow' })); }
    if (ex.includes('pots')) { if (!lo) [bayX(0), bayX(2)].forEach(x => { box(k, 3.4, 0.9, 1.2, '#c49a6c', [x, y, z1 + 2.2], { r: 0.05 }); for (let j = 0; j < 4; j++) k.add(blob(0.4, { detail: 0, seed: j + 9 }), ['#e78fa8', '#f2c86b', '#f4f0f4', '#e5675a'][j], { at: [x - 1.2 + j * 0.8, y + 1.2, z1 + 2.2], to: '#86c068' }); });
      for (let i = 0; i < (lo ? 4 : 22); i++) { const x = bx0 + 1.5 + (i * 1.9) % (BW - 2), z = z1 + 0.8 + (i % 4) * 0.9; k.add(lathe([[0.32, 0], [0.42, 0.6]], 7), '#c97f5a', { at: [x, y, z] }); k.add(blob(0.55, { detail: 0, seed: i }), ['#6fa556', '#e78fa8', '#f2c86b', '#e5675a', '#b49be0'][i % 5], { at: [x, y + 0.95, z], to: '#86c068' }); } }
    if (ex.includes('keys')) { const ky = y + fh - 0.75; [[cx, z1 + 0.25, BW + 0.3, 0], [bx1 + 0.25, zc, BD + 0.3, 1]].forEach(([x, z, L, s]) => { box(k, s ? 0.2 : L, 1.0, s ? L : 0.2, '#faf8f3', [x, ky, z], { r: 0.03 }); if (!lo) for (let t = -L / 2 + 0.5, i = 0; t < L / 2 - 0.3; t += 0.52, i++) if ([1, 2, 4, 5, 6].includes(i % 7)) box(k, s ? 0.1 : 0.26, 0.6, s ? 0.26 : 0.1, '#2f3038', [s ? x + 0.12 : x + t, ky + 0.4, s ? z + t : z + 0.12], { r: 0 }); }); }
    if (ex.includes('stripes')) [y + fh - 0.9, y + H - 1.7].forEach(yy => box(k, BW + 0.4, 0.75, BD + 0.4, K.acc, [cx, yy, zc], { r: 0.06 }));
    if (ex.includes('bikes') && !lo) { for (let i = 0; i < 5; i++) { const z = z1 - 4 - i * 2.2; box(k, 0.1, 0.9, 1.6, ['#e5675a', '#7fbf86', '#7fb0e0', '#f2c86b', '#e78fa8'][i], [bx1 + 1.4, y + 0.3, z], { r: 0.04 }); [-0.6, 0.6].forEach(d => k.add(lathe([[0.4, 0], [0.4, 0.06]], 8), '#3a3f47', { at: [bx1 + 1.4, y + 0.4, z + d, 0, 0, Math.PI / 2] })); } bikeRack(k, bayX(0), z1 + 3.2, 4); }
    if (ex.includes('kayaks')) [0, 1].forEach(i => k.add(blob(0.5, { detail: 0, sy: 0.5 }), '#f2c84b', { at: [bx0 + 2 + i * 1.6, y + 0.5, z1 + 1.4 + i * 0.4, 0, 0, 0, new T.Vector3(1, 1, 4.6)] }));
    if (ex.includes('hoop') && !lo) { box(k, 0.15, 3.2, 0.15, '#3a3f47', [bayX(2) + 2.5, y, z1 + 3.4], { r: 0 }); box(k, 1.4, 1.0, 0.1, WH, [bayX(2) + 2.5, y + 3.0, z1 + 3.3], { r: 0.02 }); k.add(lathe([[0.3, 0], [0.3, 0.04]], 10), '#f0954a', { at: [bayX(2) + 2.5, y + 3.0, z1 + 3.0] }); }
    if (ex.includes('bricks')) { const BC = ['#7fb0e0', '#e5675a', '#f2c84b', '#7fbf86']; for (let f = 0; f < fl; f++) for (let r = 0; r < (lo ? 1 : 3); r++) { const yy = y + f * fh + 0.3 + r * 1.3 + (lo ? 1.3 : 0);
        if (f === 0) continue; let t = (r % 2) * 1.4; for (let i = 0; t < BW - 1; i++) { const w = 2.6 + (i % 2) * 0.6; box(k, Math.min(w, BW - t) - 0.1, 1.2, 0.2, BC[(i + r + f) % 4], [bx0 + t + Math.min(w, BW - t) / 2, yy, z1 + 0.12], { r: 0.05 }); t += w; }
        t = (r % 2) * 1.2; for (let i = 0; t < BD - 1; i++) { const w = 2.6 + (i % 2) * 0.6; box(k, 0.2, 1.2, Math.min(w, BD - t) - 0.1, BC[(i + r + 1) % 4], [bx1 + 0.12, yy, z1 - t - Math.min(w, BD - t) / 2], { r: 0.05 }); t += w; } }
      for (let i = 0; i < bays; i++) { k.add(lathe([[1.3, 0], [1.3, 0.35]], 12), WH, { at: [bayX(i) + (i === 1 ? 2.6 : 0), y + fh + 2.0, z1 + 0.15, 0, Math.PI / 2] }); k.add(lathe([[1.0, 0], [1.0, 0.1]], 12), GL, { at: [bayX(i) + (i === 1 ? 2.6 : 0), y + fh + 2.0, z1 + 0.45, 0, Math.PI / 2], bucket: 'glass', to: GL2 }); }
      [z1 - 4, z1 - 12].forEach(z => { k.add(lathe([[1.3, 0], [1.3, 0.35]], 12), WH, { at: [bx1 + 0.15, y + fh + 2.0, z, 0, 0, -Math.PI / 2] }); k.add(lathe([[1.0, 0], [1.0, 0.1]], 12), GL, { at: [bx1 + 0.45, y + fh + 2.0, z, 0, 0, -Math.PI / 2], bucket: 'glass', to: GL2 }); }); }
    if (ex.includes('balloons') && !lo) [[bx0 + 0.5, z1 - 0.5, y + H + 1.2], [bx1 - 0.5, z1 - 0.5, y + H + 1.2], [bx1 - 0.5, z0 + 0.5, y + H + 1.2], [bx0 - 1, LD / 2 - 1.2, y + 4.6]].forEach(([x, z, yy]) => { k.add(lathe([[0.02, 0], [0.02, 1.6]], 4), '#9a9ba0', { at: [x, yy, z] }); [['#e5675a', 0, 0], ['#7fb0e0', -0.45, -0.3], ['#f2c84b', 0.45, -0.25]].forEach(([c, dx, dy]) => k.add(blob(0.42, { detail: 0 }), c, { at: [x + dx, yy + 2.0 + dy, z] })); });
    if (ex.includes('checks')) { const cy = y + H - 0.2; for (let t = 0; t < BW; t += 1.4) box(k, 0.7, 0.7, 0.1, '#5dba63', [bx0 + t + 0.35 + (Math.round(t / 1.4) % 2) * 0.7, cy - 0.35 - (Math.round(t / 1.4) % 2) * 0.0, z1 + 0.12], { r: 0 });
      for (let i = 0; i <= bays; i++) box(k, 0.5, H, 0.3, '#5dba63', [bx0 + pier / 2 + i * (bw + pier), y, z1 + 0.1], { r: 0.04 }); }
    if (ex.includes('cross')) { k.push().at(bx0 - 0.4, y + fh + 2.2, z1 + 1.8); box(k, 0.2, 0.2, 1.6, FRM, [0, 0.6, -1.0], { r: 0 }); box(k, 0.5, 3.0, 1.0, '#4fc263', [0, -1.5, 0], { r: 0.1, bucket: 'glow' }); box(k, 0.5, 1.0, 3.0, '#4fc263', [0, -0.5, 0], { r: 0.1, bucket: 'glow' }); k.pop(); }
    if (ex.includes('planks') && !lo) { for (let t = 1; t < BW; t += 0.9) box(k, 0.08, H - fh - 0.4, 0.06, '#a97c55', [bx0 + t, y + fh + 0.4, z1 + 0.04], { r: 0 }); for (let t = y + fh + 0.6; t < y + H; t += 0.7) box(k, 0.06, 0.08, BD - sideL - 2, '#a97c55', [bx1 + 0.04, t, z0 + (BD - sideL - 2) / 2 + 0.5], { r: 0 }); }
    if (ex.includes('skylights')) { const a = Math.atan2(3.2, 6); for (let i = 0; i < 5; i++) { const x = bx0 + 3 + i * (BW - 6) / 4, zf = z1 - 3.4; k.add(prism([[-3, 0], [3, 0], [3, 3.2]], 3.8), '#9a7a5c', { at: [x, y + H + 0.3, zf, Math.PI / 2] });
      k.push().at(x, y + H + 0.3 + 1.6, zf, 0, a); box(k, 4.0, 0.25, 6.9, '#55555b', [0, 0, 0], { r: 0.05 }); box(k, 3.0, 0.1, 5.6, GL, [0, 0.25, 0], { r: 0, bucket: 'glass', to: GL2, ao: false }); if (!lo) [-0.5, 0.5].forEach(d => box(k, 0.1, 0.14, 5.6, '#4a4f56', [d * 1.5, 0.28, 0], { r: 0 })); k.pop(); } }
    if (ex.includes('trolleys')) { const tx = bayX(2) + 1, tz = z1 + 3.2; box(k, 6, 0.2, 2.6, '#eef0f2', [tx, y + 2.5, tz], { r: 0.04 }); [-2.8, 2.8].forEach(d => [-1, 1].forEach(e => box(k, 0.12, 2.5, 0.12, FRM, [tx + d, y, tz + e * 1.1], { r: 0 }))); for (let i = 0; i < (lo ? 2 : 7); i++) box(k, 0.7, 0.85, 1.8, '#b7bcc4', [tx - 2.4 + i * 0.75, y + 0.1, tz], { r: 0.05 }); }
    if (ex.includes('mannequins') && !lo) for (let i = 0; i < bays; i++) for (let f = 0; f < fl; f++) [-1, 1].forEach(s => { if (f === 0 && i === 1) return; const x = bayX(i) + s * bw / 4; box(k, 0.55, 1.6, 0.05, '#fbf3f1', [x, y + f * fh + (f ? 0.6 : 1.0), z1 + 0.16], { r: 0.15 }); box(k, 0.35, 0.4, 0.05, '#fbf3f1', [x, y + f * fh + (f ? 2.25 : 2.65), z1 + 0.16], { r: 0.15 }); });
    if (ex.includes('brick') && !lo) { for (let t = y + 0.9; t < y + H; t += 0.55) { box(k, BW + 0.04, 0.05, 0.03, '#9c5548', [cx, t, z1 + 0.02], { r: 0 }); box(k, 0.03, 0.05, BD + 0.04, '#9c5548', [bx1 + 0.02, t, zc], { r: 0 }); } }
    if (ex.includes('arches')) { if (lo) for (let i = 0; i < bays; i++) gl(bayX(i), y + fh + 0.6, z1 + 0.07, bw - 1, 2.4); else  for (let i = 0; i < bays; i++) [-1, 0, 1].forEach(s => { const x = bayX(i) + s * bw / 3.2, ww = 1.5, wh = 1.9, yy = y + fh + 0.6; box(k, ww + 0.4, 0.2, 0.3, '#e9e1d2', [x, yy - 0.15, z1 + 0.12], { r: 0.03 }); box(k, ww, wh, 0.14, GL, [x, yy, z1 + 0.07], { r: 0, bucket: 'glass', to: GL2, ao: false }); const pts = []; for (let j = 0; j <= 6; j++) { const t = Math.PI * j / 6; pts.push([Math.cos(t) * ww / 2, Math.sin(t) * ww / 2]); } k.add(prism(pts, 0.14), GL, { at: [x, yy + wh, z1 + 0.07], bucket: 'glass', ao: false }); });
      [z1 - 2.5, z1 - 6, z1 - 9.5, z1 - 13].forEach(z => box(k, 0.14, 2.4, 1.5, GL, [bx1 + 0.07, y + fh + 0.6, z], { r: 0, bucket: 'glass', to: GL2, ao: false })); }
    // pavement: tree, lamp, bin, bike hoops, bollards
    const fz = LD / 2 - 1.6; treeAt(k, bx0 + 1, fz, 1.0); stLamp(k, bx0 - 0.8, fz - 1.0, Math.PI); stLamp(k, bx1 - 1, fz + 0.2, Math.PI); box(k, 0.8, 1.2, 0.7, '#3f8a5a', [bx0 + 5, y, fz - 0.2], { r: 0.1 });
    if (!lo) { bikeRack(k, bx0 + 7, fz - 0.4, 2); [bx0 + 3.5, bx1 - 4].forEach(x => box(k, 0.25, 0.9, 0.25, '#e6c14f', [x, y, z1 + 1.6], { r: 0.06 })); }
    const g = wrap(k, {});
    if (ex.includes('blade')) 'CINEMA'.split('').forEach((c, i) => text(g, c, null, '#fff4d6', 1.6, 1.4, dX, y + 15.6 - i * 1.55, z1 + 1.33, 0, { size: 0.9 }));
    else text(g, K.n, CREAM, '#5b4a3e', sw - 0.5, sH - 0.8, sbx, sy + sH / 2, sz + 0.26, 0, { size: 0.62 });
    if (K.ent === 'marquee') text(g, 'NOW SHOWING', WH, '#8a5a60', 7.6, 1.6, dX, y + 5.2, z1 + 2.32, 0, { size: 0.6 });
    return g; }
  // a row of parking bays along the service alley (cars nose-in, the alley is the aisle): front +z = the alley side
  function parkRow(o = {}) { const k = new Kit(o.seed || 470, o.lod), L = o.len || 60, rr = rng(o.seed || 470), cols = ['#97adc6', '#ddd6c8', '#cf8a76', '#9aa0a8', '#e6d6b0', '#8fb394', '#b7a6c9'];
    box(k, L, 0.05, 6.2, '#a49d97', [0, 0.17, 0], { r: 0, ao: false, jit: 0.01 }); box(k, L, 0.3, 0.5, '#ddd4c6', [0, 0, -3.35], { r: 0.08 });
    for (let x = -L / 2 + 0.4; x < L / 2 - 2.5; x += 2.9) { box(k, 0.14, 0.03, 5.0, '#f3f0ea', [x, 0.21, 0.4], { r: 0, ao: false }); if (rr() < (k.lod ? 0.3 : 0.62)) vehicle(k, x + 1.45, 0.5, 0, 'car', cols[Math.floor(rr() * cols.length)]); }
    if (!k.lod) for (let x = -L / 2 + 6; x < L / 2 - 3; x += 14.5) cubeTree(k, x, -3.9, 0.75);
    return wrap(k, {}); }
  // P5. Corner café: 3-floor warm brick, a dark teal shop floor with 2 striped awnings, window boxes, fire escape, roof tanks; a café plaza with umbrellas, fountain, string lights
  function cafeCorner(o = {}) { const k = new Kit(o.seed || 434, o.lod), BR = '#c47a52', BR2 = '#a9623f', TL = '#35586a', W = 14, D = 12, FH = 3.4, Hg = 4.4, H = Hg + 2 * FH, bx = -12, bz = -6;
    lotTile(k, o, 52, 40);
    k.push().at(bx, 0, bz);
    const top = block(k, W, H, D, BR, BR2, { rim: 0.6 }); box(k, W + 0.3, Hg, D + 0.3, TL, [0, 0, 0], { r: 0.1, grad: [0.85, 1.03] }); box(k, W + 0.5, 0.5, D + 0.5, BR2, [0, Hg, 0], { r: 0.1 });
    if (!k.lod) for (let y = Hg + 0.9; y < H - 0.3; y += 0.9) box(k, W + 0.04, 0.06, D + 0.04, BR2, [0, y, 0], { r: 0, ao: false });
    [-4.5, 0, 4.5].forEach(x => [Hg + 0.9, Hg + FH + 0.9].forEach(y => { win(k, x, y, D / 2, 0, 1.3, 1.6, { frame: '#f3e7cf' }); box(k, 1.7, 0.3, 0.35, C.wood, [x, y - 0.5, D / 2 + 0.3], { r: 0.05 }); for (let i = 0; i < 4; i++) k.add(blob(0.15, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][i], { at: [x - 0.5 + i * 0.33, y - 0.15, D / 2 + 0.3], ao: false }); }));
    [-3, 1.5].forEach(z => [Hg + 0.9, Hg + FH + 0.9].forEach(y => win(k, W / 2, y, z, Math.PI / 2, 1.3, 1.6, { frame: '#f3e7cf' })));
    // shop floor: big windows, double door, awnings front + side
    [-4.5, 4.5].forEach(x => win(k, x, 0.8, D / 2 + 0.15, 0, 3.2, 2.2, { plain: true, frame: TL })); door(k, 0, D / 2 + 0.15, 0, 2.0, 2.8, TL, true); win(k, W / 2 + 0.15, 0.8, -1, Math.PI / 2, 4.5, 2.2, { plain: true, frame: TL });
    awn(k, -W / 2 + 0.5, -1.6, 3.4, D / 2 + 0.2, 1.4, C.red, C.white); awn(k, 1.6, W / 2 - 0.5, 3.4, D / 2 + 0.2, 1.4, '#3a6fa8', C.white); k.push().at(0, 0, 0, Math.PI / 2); awn(k, -D / 2 + 1, D / 2 - 1, 3.4, W / 2 + 0.2, 1.4, '#3a6fa8', C.white); k.pop();
    // fire escape on the side
    k.push().at(W / 2 + 0.2, 0, 2.2, Math.PI / 2); [Hg + 0.1, Hg + FH + 0.1].forEach(y => { box(k, 3.2, 0.12, 1.2, C.dark, [0, y, 0.6], { r: 0 }); box(k, 3.2, 0.06, 0.06, C.dark, [0, y + 1.0, 1.2], { r: 0 }); for (let i = 0; i <= 6; i++) box(k, 0.04, 1.0, 0.04, C.dark, [-1.6 + i * 0.53, y, 1.18], { r: 0, ao: false }); });
      box(k, 0.6, 0.08, 4.2, C.dark, [1.0, Hg + FH / 2 + 0.1, 0.6, 0, 0.75], { r: 0 }); k.pop();
    // roof: stair hut, 2 water tanks, AC, skylights
    box(k, 3, 2.4, 3, BR2, [-3.5, top, -2], { r: 0.1 }); [[2.5, -3], [5, -3]].forEach(([x, z]) => { [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([a, b]) => box(k, 0.1, 0.8, 0.1, C.dark, [x + a, top, z + b], { r: 0 })); k.add(lathe([[0.9, 0], [0.9, 1.6], [0.2, 2.1]], 10), '#8a8d92', { at: [x, top + 0.8, z] }); });
    ac(k, -4.5, top, 2.8); ac(k, -2.5, top, 2.8); box(k, 2.2, 0.4, 1.4, C.glass2, [2.5, top, 2.5], { r: 0.05, bucket: 'glass' });
    k.pop();
    // the plaza (right of the café): paving, umbrella tables, fountain, string lights, planters, benches, trees, a food cart
    const px = bx + W / 2 + 13, pz = bz + 2; box(k, 22, 0.05, 26, '#e6d3c0', [px, 0, pz], { r: 0, ao: false });
    [[-6, 6], [-6, -1], [-1, 9], [4, 9]].forEach(([dx, dz], i) => { const x = px + dx, z = pz + dz; table(k, x, z, C.wood); chair(k, x - 0.8, z, Math.PI / 2, C.wood2); chair(k, x + 0.8, z, -Math.PI / 2, C.wood2); k.add(lathe([[0.05, 0], [0.05, 2.5]], 5), C.white, { at: [x, 0.8, z] }); k.add(lathe([[1.8, 0], [0.1, 0.7], [0, 0.72]], 8), ['#f3e7cf', '#e9d6b8'][i % 2], { at: [x, 2.7, z] }); });
    k.add(lathe([[2.6, 0], [2.6, 0.55], [2.3, 0.6], [2.3, 0.35]], 14), C.grey, { at: [px + 3, 0, pz - 2] }); k.add(lathe([[2.3, 0], [2.3, 0.02]], 14), C.water, { at: [px + 3, 0.36, pz - 2], to: C.water2, ao: false }); k.add(lathe([[0.3, 0], [0.3, 1.0], [0.8, 1.2], [0.0, 1.9]], 10), C.grey2, { at: [px + 3, 0, pz - 2] });
    const poles = [[px - 9, pz - 11], [px + 9, pz - 11], [px + 9, pz + 11], [px - 9, pz + 11]]; poles.forEach(([x, z]) => k.add(lathe([[0.08, 0], [0.06, 4.5]], 5), C.grey2, { at: [x, 0, z] }));
    if (!k.lod) [[0, 2], [1, 3], [0, 2.5]].forEach(() => {}); if (!k.lod) for (let q = 0; q < 4; q++) { const [a1, b1] = poles[q], [a2, b2] = poles[(q + 1) % 4]; for (let i = 0; i <= 10; i++) { const t = i / 10, sag = Math.sin(t * Math.PI) * 0.8; k.add(blob(0.12, { detail: 0 }), '#fff2b8', { at: [a1 + (a2 - a1) * t, 4.4 - sag, b1 + (b2 - b1) * t], bucket: 'glow' }); } }
    [[px - 9, pz + 4], [px + 8, pz + 4], [px - 2, pz - 10]].forEach(([x, z]) => { box(k, 2.2, 0.6, 1.0, C.wood, [x, 0, z], { r: 0.06 }); for (let i = 0; i < 5; i++) k.add(blob(0.2, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][i % 4], { at: [x - 0.8 + i * 0.4, 0.75, z], ao: false }); });
    bench(k, px + 8, pz - 7, -Math.PI / 2); bench(k, px - 8, pz - 7, Math.PI / 2); [[px + 10, pz + 12], [px - 10, pz + 12], [px + 10, pz - 12], [bx - W / 2 - 3, bz - 6], [bx - W / 2 - 3, bz + 2]].forEach(([x, z]) => treeAt(k, x, z, 1.05));
    k.push().at(px - 7, 0, pz - 7, 0.4); box(k, 2.2, 1.1, 1.2, C.red, [0, 0.4, 0], { r: 0.12 }); box(k, 2.4, 0.1, 1.4, C.white, [0, 1.5, 0], { r: 0 }); [-1, 1].forEach(s2 => k.add(lathe([[0.35, 0], [0.35, 0.12]], 8), C.dark, { at: [s2 * 0.8, 0.35, 0.65, 0, Math.PI / 2] })); k.add(lathe([[1.3, 0], [0.1, 0.5]], 8), C.white, { at: [0, 2.3, 0] }); k.add(lathe([[0.04, 0], [0.04, 0.8]], 4), C.dark, { at: [0, 1.5, 0] }); k.pop();
    box(k, 1.0, 1.9, 0.8, C.red, [px + 9.5, 0, pz + 7], { r: 0.1 }); box(k, 0.7, 1.0, 0.05, C.glass2, [px + 9.5, 0.7, pz + 7.42], { r: 0, bucket: 'glass' });
    lamp(k, bx - 6, bz + D / 2 + 3); lamp(k, bx + 6, bz + D / 2 + 3); bin(k, bx - 4, bz + D / 2 + 2.5, C.green2);
    const g = wrap(k, { shadow: [40, 32, 0.45, 2, -4] });
    box2sign(g, o.title || 'CAFE', bx, Hg - 0.62, bz + D / 2 + 0.42, 5, 0.95);
    return g; }

  // a sign plate: light letters straight on the shop fascia
  function box2sign(g, str, x, y, z, w, h, fg) { return text(g, str, null, fg || '#fbf4e6', w, h, x, y, z, 0, { shadow: true, size: 0.78 }); }
  // P6. Town-centre shops (Dev, 5 Dec: "cafes, clothing stores and other buildings usually in a main area"). One 2-3 floor building, 12 x 10,
  // the shop floor changes with o.kind: clothes, bakery, books, diner, flowers, cafe, icecream. Front = +z. No tile on the map (o.tile adds one).
  const SHOP = {
    clothes: { wall: '#f6e3e6', front: '#b86b7a', sign: 'CLOTHING', aw: null, floors: 3 },
    bakery: { wall: '#f6d58f', front: '#a9764f', sign: 'BAKERY', aw: ['#b07f5c', '#fbf4e6'], floors: 2 },
    books: { wall: '#bfe0d8', front: '#3f6b5c', sign: 'BOOKS', aw: ['#3f6b5c', '#fbf4e6'], floors: 2 },
    diner: { wall: '#e8a07f', front: '#7a3f3a', sign: 'RESTAURANT', aw: ['#cf6d56', '#fbf4e6'], floors: 3 },
    flowers: { wall: '#fbf4e6', front: '#5f8f5a', sign: 'FLOWERS', aw: ['#79ad70', '#fbf4e6'], floors: 2 },
    cafe: { wall: '#f7e7c9', front: '#35586a', sign: 'CAFE', aw: ['#e8836a', '#fbf4e6'], floors: 2 },
    icecream: { wall: '#f3c9d6', front: '#86cbbd', sign: 'ICE CREAM', aw: ['#f3b0bf', '#fbf4e6'], floors: 2 } };
  function townShop(o = {}) { const K = SHOP[o.kind] || SHOP.cafe, k = new Kit(o.seed || (440 + Object.keys(SHOP).indexOf(o.kind)), o.lod), W = o.w || 12, D = 10, Hg = 4.4, FH = 3.2, nf = o.floors || K.floors, H = Hg + (nf - 1) * FH;
    if (o.tile) tile(k, W + 4, D + 10, 'pave');
    k.push().at(0, 0, -2);
    const top = block(k, W, H, D, K.wall, C.white, { rim: 0.7 }); box(k, W + 0.3, Hg, D + 0.3, K.front, [0, 0, 0], { r: 0.1, grad: [0.85, 1.03] }); box(k, W + 0.5, 0.45, D + 0.5, C.white, [0, Hg, 0], { r: 0.1 });
    box(k, W + 0.7, 0.5, 0.7, C.white, [0, H - 0.1, D / 2], { r: 0.15 });   // a thicker front cornice
    const nw = Math.max(2, Math.round(W / 4)); for (let f = 1; f < nf; f++) for (let i = 0; i < nw; i++) { const x = -W / 2 + (i + 0.5) * W / nw, y = Hg + (f - 1) * FH + 0.9; win(k, x, y, D / 2, 0, 1.4, 1.7);
      if (o.kind === 'flowers' || o.kind === 'bakery' || (f === 1 && i % 2 === 0)) { box(k, 1.8, 0.3, 0.4, C.wood, [x, y - 0.55, D / 2 + 0.3], { r: 0.05 }); for (let j = 0; j < 4; j++) k.add(blob(0.16, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][(j + i) % 4], { at: [x - 0.55 + j * 0.37, y - 0.15, D / 2 + 0.3], ao: false }); } }
    for (let f = 1; f < nf; f++) [-2, 2].forEach(z => win(k, W / 2, Hg + (f - 1) * FH + 0.9, z, Math.PI / 2, 1.4, 1.7));
    // shop floor: 2 display windows, a door, a fascia board for the sign, side window
    const ww = (W - 3.4) / 2; [-1, 1].forEach(sd => win(k, sd * (ww / 2 + 1.5), 0.7, D / 2 + 0.15, 0, ww - 0.6, 2.4, { plain: true, frame: C.white, sill: false })); door(k, 0, D / 2 + 0.15, 0, 1.8, 2.8, K.front, true);
    box(k, W - 1, 0.95, 0.25, K.front, [0, Hg - 1.0, D / 2 + 0.2], { r: 0.08 }); win(k, W / 2 + 0.15, 0.7, 0, Math.PI / 2, 4.0, 2.4, { plain: true, sill: false });
    if (K.aw) { awn(k, -W / 2 + 0.6, -1.2, 3.2, D / 2 + 0.25, 1.3, K.aw[0], K.aw[1]); awn(k, 1.2, W / 2 - 0.6, 3.2, D / 2 + 0.25, 1.3, K.aw[0], K.aw[1]); }
    else { box(k, W - 0.4, 0.3, 1.6, C.white, [0, 3.25, D / 2 + 0.8], { r: 0.1 }); }
    // what is in the windows
    const z0 = D / 2 - 0.6, xs = [-(ww / 2 + 1.5), ww / 2 + 1.5];
    if (o.kind === 'clothes') xs.forEach(x => [-1, 1].forEach(s2 => { const mx = x + s2 * 1.0; k.add(lathe([[0.3, 0], [0.3, 0.05], [0.04, 0.08], [0.04, 0.9]], 6), C.dark, { at: [mx, 0, z0] }); k.add(lathe([[0.0, 0], [0.32, 0.1], [0.36, 0.7], [0.22, 0.95], [0, 1.0]], 8), [C.pink, C.blue, C.yellow, C.teal][(s2 + 1 + (x > 0 ? 2 : 0)) % 4], { at: [mx, 0.9, z0] }); k.add(blob(0.17, { detail: 0 }), C.white, { at: [mx, 2.1, z0] }); }));
    if (o.kind === 'bakery') xs.forEach(x => { box(k, ww - 1, 0.9, 0.8, C.wood, [x, 0, z0], { r: 0.06 }); for (let i = 0; i < 5; i++) k.add(blob(0.22, { detail: 0, sy: 0.6 }), C.orange, { at: [x - 1 + i * 0.5, 1.0, z0], ao: false }); });
    if (o.kind === 'books') xs.forEach(x => { box(k, ww - 1, 2.0, 0.5, C.wood2, [x, 0, z0 - 0.2], { r: 0.04 }); if (!k.lod) for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 7; i++) box(k, 0.18, 0.45, 0.3, [C.red, C.blue, C.yellow, C.green, C.teal][(i + r2) % 5], [x - 1.4 + i * 0.45, 0.2 + r2 * 0.6, z0 + 0.1], { r: 0, ao: false }); });
    k.pop();
    // out front: per kind
    const fz = D / 2 - 2 + 3.2;
    if (o.kind === 'diner' || o.kind === 'cafe' || o.kind === 'icecream') [-3.6, 3.6].forEach((x, i) => { table(k, x, fz, C.white); chair(k, x - 0.75, fz, Math.PI / 2, C.wood2); chair(k, x + 0.75, fz, -Math.PI / 2, C.wood2); if (o.kind !== 'cafe') { k.add(lathe([[0.05, 0], [0.05, 2.4]], 5), C.white, { at: [x, 0.8, fz] }); k.add(lathe([[1.5, 0], [0.1, 0.6], [0, 0.62]], 8), K.aw[i % 2], { at: [x, 2.6, fz] }); } });
    if (o.kind === 'diner') { [-5.6, 5.6].forEach(x => { box(k, 0.8, 0.6, 2.6, C.wood, [x, 0, fz], { r: 0.06 }); bush(k, x, fz, 0.8); }); }
    if (o.kind === 'icecream') { box(k, 0.6, 1.4, 0.15, C.white, [5.2, 0, fz - 0.6], { r: 0.04 }); k.add(lathe([[0, 0], [0.35, 0.8], [0.4, 0.9]], 8), C.wood, { at: [5.2, 1.4, fz - 0.6] }); k.add(blob(0.42, { detail: 0 }), C.pink, { at: [5.2, 2.45, fz - 0.6] }); }
    if (o.kind === 'bakery') { bench(k, -4, fz, 0); [3, 4.2].forEach(x => crate(k, x, fz, C.orange)); }
    if (o.kind === 'books') { k.push().at(-3.8, 0, fz, 0.1); box(k, 2.0, 0.9, 0.8, C.wood2, [0, 0.3, 0], { r: 0.05 }); if (!k.lod) for (let i = 0; i < 6; i++) box(k, 0.22, 0.35, 0.5, [C.red, C.blue, C.yellow][i % 3], [-0.7 + i * 0.28, 1.2, 0], { r: 0, ao: false }); [-0.8, 0.8].forEach(x => k.add(lathe([[0.25, 0], [0.25, 0.1]], 8), C.dark, { at: [x, 0.25, 0.42, 0, Math.PI / 2] })); k.pop(); bench(k, 3.6, fz, 0); }
    if (o.kind === 'flowers') for (let i = 0; i < 7; i++) { const x = -5 + i * 0.75 + (i > 3 ? 4.5 : 0); if (x > 5.6) break; k.add(lathe([[0.3, 0], [0.34, 0.5], [0.36, 0.55]], 8), C.grey2, { at: [x, 0, fz - 0.5] }); k.add(blob(0.38, { detail: 0, lump: 0.1, seed: i }), [C.pink, C.yellow, C.red, C.white, '#c7a6e0'][i % 5], { at: [x, 0.75, fz - 0.5], ao: false }); }
    if (o.kind === 'clothes') { bench(k, -3.8, fz, 0); box(k, 0.7, 1.4, 0.12, C.white, [3.8, 0, fz - 0.4, 0.3], { r: 0.04 }); }
    lamp(k, -W / 2 - 0.6, fz + 1); if (!o.noTree) treeAt(k, W / 2 + 1.2, fz + 0.6, 0.9);
    // roof
    ac(k, -W / 4, top, -4); if (nf > 2) box(k, 2.6, 2.2, 2.6, C.white2, [W / 4, top, -4.5], { r: 0.12 });
    const g = wrap(k, { shadow: [W + 6, D + 8, 0.45, 0, 0] });
    box2sign(g, o.title || K.sign, 0, Hg - 0.53, -2 + D / 2 + 0.34, Math.min(W - 2, 1.0 * (o.title || K.sign).length + 1), 0.85);
    return g; }

  // P7. Fillers for the square's gaps: a pocket park and a car park, any size (w along x, d along z). Ground sits a little above y 0.
  function pocketPark(o = {}) { const k = new Kit(o.seed || 450, o.lod), w = o.w || 40, d = o.d || 30, rnd = rng(o.seed || 450);
    box(k, w, 0.25, d, C.grass2, [0, 0, 0], { r: 0.12 }); box(k, w - 0.6, 0.06, d - 0.6, C.grass, [0, 0.25, 0], { r: 0, ao: false, jit: 0.02 });
    box(k, w - 0.6, 0.05, 3, C.pave, [0, 0.3, 0], { r: 0, ao: false }); box(k, 3, 0.05, d - 0.6, C.pave, [0, 0.3, 0], { r: 0, ao: false });
    k.add(lathe([[5, 0], [5, 0.06]], 20), C.pave, { at: [0, 0.3, 0], ao: false });
    if (o.fountain !== false) { k.add(lathe([[2.6, 0], [2.6, 0.55], [2.3, 0.6], [2.3, 0.35]], 14), C.grey, { at: [0, 0.3, 0] }); k.add(lathe([[2.3, 0], [2.3, 0.02]], 14), C.water, { at: [0, 0.66, 0], to: C.water2, ao: false }); k.add(lathe([[0.3, 0], [0.3, 1.0], [0.8, 1.2], [0.0, 1.9]], 10), C.grey2, { at: [0, 0.3, 0] }); }
    else { k.add(lathe([[3.2, 0], [3.2, 0.5], [0, 0.7]], 16), C.soil, { at: [0, 0.3, 0] }); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.add(blob(0.35, { detail: 0 }), [C.pink, C.yellow, C.red, C.white][i % 4], { at: [Math.cos(a) * 2.3, 0.85, Math.sin(a) * 2.3], ao: false }); } treeAt(k, 0, 0, 0.8, 'pine'); }
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const cx = sx * (w / 4 + 0.8), cz = sz * (d / 4 + 0.8), qw = w / 2 - 5, qd = d / 2 - 5;
      for (let i = 0; i < Math.max(1, Math.round(qw * qd / 90)); i++) { const x = cx + (rnd() - 0.5) * qw * 0.8, z = cz + (rnd() - 0.5) * qd * 0.8; treeAt(k, x, z, 0.9 + rnd() * 0.35, rnd() < 0.25 ? 'pine' : null); }
      bush(k, sx * 3.2, sz * 3.4, 0.9); bench(k, sx * (w / 4), sz * 2.4, sz > 0 ? Math.PI : 0); lamp(k, sx * 2.6, sz * 2.6);
      box(k, 3.5, 0.45, 1.1, C.wood, [sx * 6, 0.3, sz * 2.8], { r: 0.06 }); for (let i = 0; i < 6; i++) k.add(blob(0.2, { detail: 0 }), [C.pink, C.yellow, C.red][i % 3], { at: [sx * 6 - 1.3 + i * 0.52, 0.95, sz * 2.8], ao: false }); });
    if (o.play) { k.push().at(w / 4 + 0.8, 0.3, -(d / 4 + 0.8)); box(k, 9, 0.05, 7, '#e9c9a0', [0, 0, 0], { r: 0, ao: false }); box(k, 2.2, 2.2, 2.2, C.red, [-2, 0, 0], { r: 0.2 }); box(k, 1.0, 0.15, 3.2, C.yellow, [-2, 1.0, 2.4, 0, 0.6], { r: 0.06 });
      [-1, 1].forEach(s2 => k.add(lathe([[0.08, 0], [0.08, 2.6]], 5), C.blue, { at: [2.5 + s2 * 1.4, 0, 0] })); box(k, 3.0, 0.15, 0.15, C.blue, [2.5, 2.5, 0], { r: 0 }); box(k, 0.6, 0.08, 0.3, C.wood, [2.5, 0.6, 0], { r: 0 }); k.pop(); }
    return wrap(k, {}); }
  function carPark(o = {}) { const k = new Kit(o.seed || 451, o.lod), w = o.w || 40, d = o.d || 30, rnd = rng(o.seed || 451), cols = [C.red, C.blue, C.yellow, C.teal, C.white, C.orange, C.green];
    box(k, w, 0.2, d, C.pave2, [0, 0, 0], { r: 0.1 }); box(k, w - 1.2, 0.04, d - 1.2, C.road, [0, 0.2, 0], { r: 0, ao: false, jit: 0.01 });
    const rows = Math.max(1, Math.floor((d - 4) / 13)), n = Math.floor((w - 4) / 2.9);
    for (let r = 0; r < rows; r++) { const z0 = -d / 2 + 2 + r * 13; [[z0 + 2.9, 0], [z0 + 10.1, Math.PI]].forEach(([z, ry]) => { if (z > d / 2 - 2.5) return;
      for (let i = 0; i <= n; i++) box(k, 0.12, 0.05, 5, C.white, [-n * 1.45 + i * 2.9, 0.22, z], { r: 0, ao: false });
      for (let i = 0; i < n; i++) if (rnd() < (o.full || 0.6)) vehicle(k, -n * 1.45 + (i + 0.5) * 2.9, z, ry + (rnd() - 0.5) * 0.06, 'car', cols[Math.floor(rnd() * cols.length)]); });
      if (r < rows - 1) { box(k, w - 4, 0.4, 1.6, C.grass, [0, 0.2, z0 + 13 - 0.4], { r: 0.1 }); for (let x = -w / 2 + 5; x < w / 2 - 3; x += 9) treeAt(k, x, z0 + 12.6, 0.8); } }
    [[-w / 2 + 1, -d / 2 + 1], [w / 2 - 1, d / 2 - 1]].forEach(([x, z]) => lamp(k, x, z));
    return wrap(k, {}); }

  function tree(o = {}) { const k = new Kit(o.seed || 409, o.lod); treeAt(k, 0, 0, o.s || 1, o.kind); return wrap(k, { shadow: [3.4, 3.4, 0.6] }); }

  // looks: 'toy' (bright, Dev's first pictures) and 'cozy' (Dev 4 Dec: "soft cozy and nice"): warm pastels, rounder edges, rounder trees, warm darks
  const LOOKS = { toy: Object.assign({}, C), cozy: {
    white: '#fbf4e6', white2: '#ede3d0', cream: '#f7e7c9', cream2: '#ead3ab', grey: '#ddd6cb', grey2: '#c3baad', dark: '#5e504a',
    red: '#e8836a', red2: '#cf6d56', orange: '#f3ae72', orange2: '#e3975c', yellow: '#f6d58f', yellow2: '#e9c277',
    green: '#93c688', green2: '#79ad70', teal: '#86cbbd', teal2: '#6db3a5', blue: '#8fb8e3', blue2: '#759fcc', sky: '#c3e2ef',
    brown: '#b07f5c', brown2: '#94664a', wood: '#d6a47a', wood2: '#bb8a62', peach: '#f6c7a8', peach2: '#e9b08e', pink: '#f3b0bf',
    glass: '#6a91b3', glass2: '#cfe6f2', grass: '#9cc66e', grass2: '#85b35c', soil: '#b08d6a', pave: '#f1eadf', pave2: '#dcd2c3',
    road: '#7a7470', water: '#86cbe9', water2: '#c4ecf8', leaf: '#93cc72', leaf2: '#74b25e', leafY: '#c4e68a', bark: '#93694a' } };
  V.toy = { C, look: name => { Object.assign(C, LOOKS[name] || LOOKS.toy); R = name === 'cozy' ? 0.24 : 0.12; DT = name === 'cozy' ? 1 : 0; } };
  Object.entries({ market, cafe, clinic, school, apartments, office, park, home, tree, cityHall, citySquare, policeStation, hospital, postOffice, transitHub, cafeCorner, townShop, bigShop, parkRow, pocketPark, carPark }).forEach(([n, f]) => V.toy[n] = lodWrap(f));
})(typeof window !== 'undefined' ? window : globalThis);
