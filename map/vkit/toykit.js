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
  const { Kit, cbox, lathe, prism, blob } = V, { wrap, hipRoof, lodWrap } = V._h;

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
  Object.entries({ market, cafe, clinic, school, apartments, office, park, home, tree, cityHall, citySquare }).forEach(([n, f]) => V.toy[n] = lodWrap(f));
})(typeof window !== 'undefined' ? window : globalThis);
