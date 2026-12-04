/* Vinland City Kit (map/vkit/citykit.js), 4 Dec 2026. PREVIEW ONLY: not loaded by the map or the game yet.
   City pieces for Downtown and the New City, built with the same recipe as cozykit.js (bevels, baked shading in vertex
   colours, one material, main / glass / glow buckets, far versions with o.lod = 1). Load after cozykit.js.

   Look: "warm brick and sandstone city". Brick and cream stone at street level, painted shopfronts with awnings,
   pastel stucco homes, flat roofs with parapets, cornices and rooftop water tanks; towers in sandstone + blue-green glass
   with stepped crowns. Original designs, no brands: signs say plain Vinland words only (BAKERY, BOOKS, CAFE).

   Units metres, ground y = 0, pivot bottom-centre, front faces +z. Storeys 3.0 m (homes) / 3.6 m (offices). Doors >= 1.1 x 2.25 m.

   API: VCK.townhouse(o), VCK.shopHouse(o), VCK.apartments(o), VCK.officeTower(o), VCK.cityTree(o), VCK.trafficLight(o), VCK.kiosk(o)
        each -> THREE.Group with userData.tris / draws / kit (so VCK.raw works for merging into game tiles). */
(function (root) {
  'use strict';
  const V = root.VCK, T = root.THREE;
  if (!V || !V._h) { console.error('citykit.js: load cozykit.js (with VCK._h) first'); return; }
  const { PAL, Kit, cbox, lathe, prism, blob } = V, { wrap, windowAt, lantern, flowers, tuft, awning, mix2, lodWrap } = V._h;

  // ---------------- city palette (adds to style guide section 2) ----------------
  const CP = {
    brick: '#b8664a', brick2: '#9a5340', brickDk: '#7c4334', sand: '#e2cfa6', sand2: '#cdb68a', stone: '#d8d0c2', stone2: '#bdb3a3',
    steel: '#3b4148', steel2: '#2c3136', tar: '#6b6660', tar2: '#57524d', conc: '#cfc8bb', conc2: '#b3ab9d', pave: '#d9d1c3', curb: '#bfb6a6',
    glassT: '#4c7a8c', glassT2: '#a8d2dc', copper: '#5f9c88', copper2: '#4a7f6e', gold: '#d9b24a',
    // stucco pastels for homes (main + dark partner)
    mint: ['#c5dcc8', '#a9c6ad'], butter: ['#f0d9a0', '#dcc184'], rose: ['#e9bcae', '#d4a091'], sky: ['#bcd3df', '#9fbccb'], cream: ['#f3e7cf', '#e2d2b2'], lilac: ['#d3c6df', '#b9a9c9']
  };

  // ---------------- city helpers ----------------
  // cheap city window (4 pieces, ~60 triangles): proud frame plate, glass, mullion, sill. y = bottom of the glass. Facing +z, wall surface at z = 0.
  function cityWin(k, x, y, z, ry, w, h, frame, o = {}) {
    k.push().at(x, y, z, ry);
    k.add(cbox(w + 0.26, h + 0.26, 0.07, 0), frame, { at: [0, -0.13, 0.0] });
    k.add(cbox(w, h, 0.04, 0), PAL.glass, { at: [0, 0, 0.06], bucket: 'glass', to: PAL.glass2, pow: 1.5, ao: false });
    if (!k.lod) { k.add(cbox(0.06, h, 0.04, 0), frame, { at: [0, 0, 0.09] }); if (h > 1.2) k.add(cbox(w, 0.06, 0.04, 0), frame, { at: [0, h * 0.62, 0.09] }); }
    k.add(cbox(w + 0.4, 0.1, 0.22, 0), o.sill || frame, { at: [0, -0.2, 0.1] });
    if (o.lintel) k.add(cbox(w + 0.36, 0.22, 0.12, 0), o.lintel, { at: [0, h + 0.06, 0.06] });
    k.pop(); }
  // flat roof: tar surface + parapet with a stone coping. Returns the roof level.
  function flatRoof(k, W, D, y, wall, cope, h) { h = h || 0.8;
    k.add(cbox(W - 0.1, 0.12, D - 0.1, 0), CP.tar, { at: [0, y, 0], to: CP.tar2, ao: false, jit: 0.02 });
    [[0, D / 2 - 0.15, W, 0.3], [0, -D / 2 + 0.15, W, 0.3], [W / 2 - 0.15, 0, 0.3, D], [-W / 2 + 0.15, 0, 0.3, D]].forEach(([x, z, w, d]) => k.add(cbox(w, h, d, 0.03), wall, { at: [x, y, z], grad: [0.92, 1.02] }));
    k.add(cbox(W + 0.12, 0.12, 0.44, 0.03), cope, { at: [0, y + h, D / 2 - 0.15] }); k.add(cbox(W + 0.12, 0.12, 0.44, 0.03), cope, { at: [0, y + h, -D / 2 + 0.15] });
    k.add(cbox(0.44, 0.12, D, 0.03), cope, { at: [W / 2 - 0.15, y + h, 0] }); k.add(cbox(0.44, 0.12, D, 0.03), cope, { at: [-W / 2 + 0.15, y + h, 0] });
    return y + 0.12; }
  // a cornice band across a face (with little brackets when near)
  function cornice(k, W, y, z, col, n) { k.add(cbox(W + 0.5, 0.18, 0.5, 0.04), col, { at: [0, y + 0.22, z + 0.2] }); k.add(cbox(W + 0.3, 0.2, 0.32, 0.03), col, { at: [0, y, z + 0.12] });
    if (!k.lod && n) for (let i = 0; i < n; i++) k.add(cbox(0.16, 0.2, 0.3, 0), col, { at: [-W / 2 + 0.2 + i * (W - 0.4) / (n - 1), y - 0.18, z + 0.16], grad: [0.85, 1] });
    k.shade(-W / 2 - 0.3, y - 0.6, z, W / 2 + 0.3, y, z + 0.6, 0.85); }
  // rooftop water tank on legs (a city classic): wood staves, cone hat
  function waterTank(k, x, y, z, s) { s = s || 1; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(0.12, 1.3 * s, 0.12, 0), CP.steel, { at: [x + a * 0.75 * s, y, z + b * 0.75 * s] }));
    k.add(cbox(2.0 * s, 0.12, 2.0 * s, 0), CP.steel, { at: [x, y + 1.3 * s, z] });
    k.add(lathe([[1.05, 0], [1.05, 1.9], [1.1, 1.95]].map(([r, h]) => [r * s, h * s]), 10), PAL.wood, { at: [x, y + 1.42 * s, z], grad: [0.82, 1.05] });
    if (!k.lod) [0.4, 1.0, 1.6].forEach(h => k.add(lathe([[1.08 * s, 0], [1.08 * s, 0.06]], 10), CP.steel, { at: [x, y + 1.42 * s + h * s, z] }));
    k.add(lathe([[1.2, 0], [0.1, 0.9], [0.0, 0.95]].map(([r, h]) => [r * s, h * s]), 10), PAL.wood2, { at: [x, y + 3.37 * s, z], grad: [0.9, 1.05] }); }
  // a balcony: slab + iron railing (near) or a solid panel (far)
  function balcony(k, x, y, z, ry, w, d, iron, slab) { k.push().at(x, y, z, ry);
    k.add(cbox(w, 0.18, d, 0.04), slab, { at: [0, -0.18, d / 2] }); k.shade(-w / 2, -1.2, 0, w / 2, -0.18, d, 0.85);
    if (k.lod) { k.add(cbox(w, 0.95, 0.04, 0), iron, { at: [0, 0, d - 0.05] }); k.pop(); return; }
    k.add(cbox(w, 0.06, 0.08, 0), iron, { at: [0, 0.95, d - 0.05] }); k.add(cbox(0.06, 0.06, d, 0), iron, { at: [-w / 2 + 0.03, 0.95, d / 2] }); k.add(cbox(0.06, 0.06, d, 0), iron, { at: [w / 2 - 0.03, 0.95, d / 2] });
    for (let i = 0, n = Math.round(w / 0.22); i <= n; i++) k.add(cbox(0.035, 0.95, 0.035, 0), iron, { at: [-w / 2 + 0.03 + i * (w - 0.06) / n, 0, d - 0.05], ao: false });
    [-1, 1].forEach(s => { for (let i = 1; i < 4; i++) k.add(cbox(0.035, 0.95, 0.035, 0), iron, { at: [s * (w / 2 - 0.03), 0, i * d / 4], ao: false }); });
    k.pop(); }
  // shop sign texture on a plane (lettering only; plain words, no brands). Adds one draw.
  function signPlane(g, text, bg, fg, w, h, x, y, z, ry) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let px = cv.height * 0.72; c.font = `800 ${px}px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif`;
    while (c.measureText(text).width > cv.width * 0.86 && px > 10) { px -= 2; c.font = `800 ${px}px "Trebuchet MS", sans-serif`; } c.fillText(text, cv.width / 2, cv.height / 2 + 2);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t }));
    m.position.set(x, y, z); m.rotation.y = ry || 0; g.add(m); g.userData.draws++; g.userData.tris += 2; return m; }
  // a city shopfront across a face: stall riser, big glass, recessed door, fascia (sign) board, striped awning. Wall surface at z = 0, faces +z.
  function shopfront(k, W, o) { const Hs = o.h || 3.6, frame = o.frame, aw = o.awning, dx = o.door || 0;
    k.add(cbox(W, Hs, 0.3, 0.03), frame, { at: [0, 0, 0.15] });                                       // shopfront frame
    k.add(cbox(W - 0.6, 0.55, 0.12, 0.02), mix2(frame, PAL.ink), { at: [0, 0, 0.34] });                 // stall riser
    [[-W / 2 + 0.5, dx - 0.95], [dx + 0.95, W / 2 - 0.5]].forEach(([a, b]) => { const w = b - a - 0.2, x = (a + b) / 2;
      if (w > 0.6) { k.add(cbox(w, 2.2, 0.05, 0), PAL.glass, { at: [x, 0.6, 0.31], bucket: 'glass', to: PAL.glass2, pow: 1.4, ao: false }); if (!k.lod) k.add(cbox(0.07, 2.2, 0.06, 0), frame, { at: [x, 0.6, 0.34] }); } });
    k.add(cbox(1.6, 2.6, 0.1, 0), PAL.ink, { at: [dx, 0, 0.08] });                                       // door recess
    k.add(cbox(1.2, 2.3, 0.06, 0.01), o.doorCol || frame, { at: [dx, 0, 0.12], grad: [0.85, 1.02] }); k.add(cbox(0.8, 1.3, 0.03, 0), PAL.glass, { at: [dx, 0.85, 0.16], bucket: 'glass', to: PAL.glass2, ao: false });
    k.add(cbox(W - 0.4, 0.06, 0.06, 0), frame, { at: [0, 2.85, 0.32] }); k.add(cbox(W - 0.6, Math.max(0.1, Hs - 3.0), 0.04, 0), PAL.glass, { at: [0, 2.9, 0.31], bucket: 'glass', to: PAL.glass2, ao: false });   // transom lights
    k.add(cbox(W + 0.2, 1.15, 0.36, 0.04), o.fascia || frame, { at: [0, Hs - 0.05, 0.2], grad: [0.9, 1.04] }); k.add(cbox(W + 0.4, 0.14, 0.46, 0.03), PAL.trim, { at: [0, Hs + 1.1, 0.22] });   // fascia + cap
    [-1, 1].forEach(s => k.add(cbox(0.42, Hs + 1.25, 0.42, 0.04), o.pier || frame, { at: [s * (W / 2 - 0.05), 0, 0.2] }));   // piers
    if (aw) awning(k, -W / 2 + 0.3, W / 2 - 0.3, Hs - 0.2, 0.36, 1.5, 0.42, aw[0], aw[1]);
    lantern(k, dx + 1.0, 2.2, 0.32, 0); }

  // ================= 1. Townhouse (rowhouse) =================
  // Narrow 3-storey home with a stoop and a bay window; sits in a row (blank party walls) or alone. o: floors 2..4, col ['#main','#dark'], brick, roof 'flat' | 'mansard', seed
  function townhouse(o = {}) {
    const k = new Kit(o.seed || 201, o.lod), n = o.floors || 3, W = 6.2, D = 11, Y0 = 1.05, FH = 3.0, top = Y0 + n * FH, FZ = D / 2;
    const brick = !!o.brick, col = o.col || CP.cream, wall = brick ? CP.brick : col[0], wall2 = brick ? CP.brick2 : col[1], trim = o.trim || PAL.trim, door = o.door || PAL.barn, shut = o.shutter || null;
    // base: rusticated stone half-storey with a basement window
    k.add(cbox(W, Y0, D, 0.05), CP.stone2, { grad: [0.8, 1] }); if (!k.lod) for (let i = 1; i < 3; i++) k.add(cbox(W + 0.02, 0.05, 0.02, 0), mix2(CP.stone2, PAL.ink), { at: [0, i * Y0 / 3, FZ + 0.01], ao: false });
    cityWin(k, -1.4, 0.2, FZ, 0, 1.2, 0.55, PAL.ink);
    // walls (+ brick courses when near), quoins at the front corners, floor bands
    k.add(cbox(W, top - Y0, D, 0.04), wall2, { at: [0, Y0, 0], to: wall, grad: [0.92, 1.03] });
    if (brick && !k.lod) for (let y = Y0 + 0.5; y < top - 0.2; y += 0.5) k.add(cbox(W + 0.02, 0.035, 0.02, 0), CP.brickDk, { at: [0, y, FZ + 0.01], ao: false, jit: 0.05 });
    if (!k.lod) [-1, 1].forEach(s => { for (let y = Y0; y < top - 0.4; y += 0.6) k.add(cbox(y % 1.2 < 0.6 ? 0.55 : 0.38, 0.5, 0.08, 0.02), brick ? CP.sand : trim, { at: [s * (W / 2 - 0.25), y + 0.05, FZ + 0.03] }); });
    for (let f = 1; f < n; f++) k.add(cbox(W + 0.06, 0.18, 0.2, 0.03), brick ? CP.sand : trim, { at: [0, Y0 + f * FH - 0.1, FZ + 0.05] });
    // bay window: two storeys, three sided, with its own little roof
    const BX = -1.25, BW = 2.6, BD = 0.85, BH = Math.min(2, n - 1) * FH;
    k.push().at(BX, Y0, FZ);
    k.add(cbox(BW, BH, BD, 0.05), brick ? CP.sand : trim, { at: [0, 0, BD / 2], grad: [0.9, 1.03] });
    for (let f = 0; f < BH / FH; f++) { const y = f * FH + 0.9; k.add(cbox(BW - 0.5, 1.55, 0.04, 0), PAL.glass, { at: [0, y, BD + 0.02], bucket: 'glass', to: PAL.glass2, pow: 1.5, ao: false });
      if (!k.lod) [-0.35, 0.35].forEach(dx => k.add(cbox(0.08, 1.55, 0.05, 0), trim, { at: [dx * (BW - 0.5), y, BD + 0.04] })); [-1, 1].forEach(s => k.add(cbox(0.04, 1.55, BD - 0.3, 0), PAL.glass, { at: [s * (BW / 2 + 0.02), y, BD / 2], bucket: 'glass', to: PAL.glass2, ao: false }));
      k.add(cbox(BW + 0.12, 0.12, BD + 0.14, 0.03), trim, { at: [0, y - 0.2, BD / 2 + 0.04] }); }
    k.add(cbox(BW + 0.3, 0.2, BD + 0.3, 0.04), trim, { at: [0, BH, BD / 2 + 0.05] }); k.add(cbox(BW + 0.1, 0.5, BD + 0.1, 0.1), CP.copper2, { at: [0, BH + 0.2, BD / 2], to: CP.copper, grad: [0.9, 1.05] });
    k.pop();
    // windows beside the bay and on the top floor
    const wcol = brick ? CP.sand : trim;
    for (let f = 0; f < n; f++) { const y = Y0 + f * FH + 0.9; if (f < BH / FH) { windowAt(k, 1.65, y, FZ + 0.05, 0, { w: 1.0, h: 1.5, frame: wcol, shutter: shut, box: f === 1 }); continue; }
      [-1.4, 1.4].forEach(x => windowAt(k, x, y, FZ + 0.05, 0, { w: 1.0, h: 1.4, frame: wcol, shutter: shut, box: true, flowers: [PAL.flowerPink, PAL.flowerWhite, PAL.plum] })); }
    for (let f = 0; f < n; f++) [-1.4, 1.4].forEach(x => cityWin(k, x, Y0 + f * FH + 0.9, -FZ, Math.PI, 1.0, 1.4, wcol));   // back
    // stoop: 5 steps up to the door, side walls with a stone cap + iron railing, door with a fanlight and pediment
    const DX = 1.65, SD = 2.0, sz = FZ + SD / 2;
    for (let s = 0; s < 5; s++) k.add(cbox(1.6, Y0 * (5 - s) / 5, 0.42, 0.03), CP.stone, { at: [DX, 0, FZ + 0.25 + s * 0.38], grad: [0.82, 1.02] });
    [-1, 1].forEach(s => { k.add(prism([[-SD / 2 - 0.1, 0], [SD / 2 + 0.05, 0], [SD / 2 + 0.05, 0.5], [-SD / 2 - 0.1, Y0 + 0.5]], 0.22), CP.stone2, { at: [DX + s * 0.92, 0, sz, Math.PI / 2], grad: [0.8, 1] });
      if (!k.lod) { k.add(cbox(0.05, 0.05, Math.hypot(SD, Y0) + 0.1, 0), PAL.ink, { at: [DX + s * 0.92, Y0 * 0.5 + 1.15, sz, 0, Math.atan2(Y0, SD)] }); for (let i = 0; i < 4; i++) k.add(cbox(0.03, 0.8, 0.03, 0), PAL.ink, { at: [DX + s * 0.92, Y0 * (1 - (i + 0.5) / 4) + 0.45, FZ + (i + 0.5) * SD / 4], ao: false }); } });
    k.push().at(DX, Y0, FZ + 0.04);
    k.add(cbox(1.15, 2.3, 0.08, 0.02), door, { grad: [0.85, 1.02] }); [[-0.25, 0.3], [0.25, 0.3], [-0.25, 1.3], [0.25, 1.3]].forEach(([x, y]) => k.add(cbox(0.36, 0.8, 0.04, 0.01), door, { at: [x, y, 0.06], grad: [1.08, 0.95] }));
    k.add(blob(0.05, { detail: 0 }), PAL.brass, { at: [0.4, 1.1, 0.12], ao: false }); k.add(lathe([[0.62, 0], [0.0, 0.0001]], 8), PAL.glass, { at: [0, 2.42, 0.05, 0, Math.PI / 2, 0, new T.Vector3(1, 1, 0.55)], bucket: 'glass', ao: false });
    [-0.72, 0.72].forEach(x => k.add(cbox(0.22, 3.0, 0.2, 0.03), wcol, { at: [x, 0, 0.06] })); k.add(prism([[-0.95, 0], [0.95, 0], [0, 0.45]], 0.3), wcol, { at: [0, 3.05, 0.12] }); k.add(cbox(2.0, 0.14, 0.34, 0.03), wcol, { at: [0, 2.95, 0.12] });
    k.pop(); lantern(k, DX + 0.98, Y0 + 2.0, FZ + 0.05, 0);
    // roof: cornice + parapet (flat) or a slate mansard with two dormers
    cornice(k, W, top - 0.4, FZ, wcol, 7);
    if (o.roof === 'mansard') { const mh = 2.6, inset = 1.0;
      k.add(prism([[-FZ - 0.1, 0], [FZ + 0.1, 0], [FZ - inset, mh], [-FZ + inset, mh]], W - 0.02), PAL.slate2, { at: [0, top, 0, Math.PI / 2], to: PAL.slate, grad: [0.9, 1.05] });
      k.add(cbox(W + 0.1, 0.16, D - 2 * inset + 0.3, 0.04), CP.steel, { at: [0, top + mh, 0] });
      [-1.4, 1.4].forEach(x => { k.push().at(x, top + 0.35, FZ - 0.55); k.add(cbox(1.4, 1.7, 1.2, 0.04), wcol, {}); k.add(cbox(0.9, 1.1, 0.04, 0), PAL.glass, { at: [0, 0.25, 0.61], bucket: 'glass', to: PAL.glass2, ao: false });
        k.add(prism([[-0.85, 0], [0.85, 0], [0, 0.6]], 1.4), PAL.slate2, { at: [0, 1.7, 0.05], to: PAL.slate }); k.pop(); });
    } else flatRoof(k, W, D, top, wall2, wcol, 0.7);
    // chimney stacks on the party walls, with clay pots
    [-1, 1].forEach((s, i) => { if (o.row && i === 0) return; const cx = s * (W / 2 - 0.45), cz = -FZ + 2.2, cy = top + (o.roof === 'mansard' ? 1.0 : 0);
      k.add(cbox(0.9, 2.0, 1.8, 0.04), brick ? CP.brick2 : wall2, { at: [cx, cy, cz], grad: [0.85, 1.04] }); k.add(cbox(1.05, 0.16, 1.95, 0.04), CP.stone, { at: [cx, cy + 2.0, cz] });
      if (!k.lod) [-0.45, 0.0, 0.45].forEach(dz => k.add(lathe([[0.13, 0], [0.11, 0.35], [0.15, 0.4]], 6), PAL.terra, { at: [cx, cy + 2.16, cz + dz] })); });
    // front garden: little railed area with a shrub and bins
    if (!k.lod) { k.add(cbox(2.4, 0.3, 1.2, 0.05), CP.stone2, { at: [-1.4, 0, FZ + BD + 0.9] }); k.add(blob(0.55, { detail: 1, lump: 0.25, sy: 0.75, seed: 3 }), PAL.leafDark, { at: [-2.1, 0.65, FZ + BD + 0.9], to: PAL.leaf });
      flowers(k, -0.9, 0.3, FZ + BD + 0.9, 1.2, 6, [PAL.flowerYellow, PAL.flowerWhite, PAL.flowerPink]); }
    return wrap(k, { shadow: [W + 2.5, D + 5, 0.55, 0, 1.2] });
  }

  // ================= 2. Shop house (shop below, two flats above) =================
  // o: title (sign word), floors 2..4, wall 'brick' | colour pair, awning [c1, c2], frame colour, corner (true = shopfront wraps round the right corner)
  function shopHouse(o = {}) {
    const k = new Kit(o.seed || 211, o.lod), n = o.floors || 3, W = 10, D = 12, Hs = 4.6, FH = 3.0, top = Hs + (n - 1) * FH, FZ = D / 2;
    const brick = o.wall === 'brick' || !o.wall, wall = brick ? CP.brick : o.wall[0], wall2 = brick ? CP.brick2 : o.wall[1], frame = o.frame || '#3f6b55', stone = CP.sand, aw = o.awning || [PAL.barn, PAL.cream];
    k.add(cbox(W, top, D, 0.04), wall2, { to: wall, grad: [0.92, 1.03] });
    if (brick && !k.lod) for (let y = Hs + 0.5; y < top - 0.3; y += 0.5) [[0, FZ, W, 0], [W / 2, 0, D, Math.PI / 2]].forEach(([x, z, L, ry]) => k.add(cbox(L + 0.02, 0.035, 0.02, 0), CP.brickDk, { at: [x, y, z + 0.01 * Math.cos(ry), ry], ao: false, jit: 0.05 }));
    // ground floor shopfront (front, and round the corner if o.corner)
    k.push().at(0, 0, FZ); shopfront(k, W, { h: Hs - 1.35, frame, awning: aw, fascia: frame, pier: stone }); k.pop();
    if (o.corner) { k.push().at(W / 2, 0, 0, Math.PI / 2); shopfront(k, D, { h: Hs - 1.35, frame, awning: aw, fascia: frame, pier: stone, door: -3 }); k.pop(); }
    else for (let i = 0; i < 2; i++) cityWin(k, W / 2, 1.0, -2 + i * 4, Math.PI / 2, 1.2, 1.8, stone, { lintel: stone });
    // upper floors: three windows with stone lintels, a balcony in the middle, a band per floor
    for (let f = 1; f < n; f++) { const y = Hs + (f - 1) * FH + 0.85;
      [-3.2, 0, 3.2].forEach((x, i) => { if (i === 1 && f === 1 && !o.noBalcony) { k.add(cbox(1.2, 2.3, 0.05, 0), PAL.glass, { at: [x, y - 0.75, FZ + 0.02], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(1.5, 2.55, 0.06, 0), stone, { at: [x, y - 0.88, FZ - 0.01] }); balcony(k, x, y - 0.75, FZ, 0, 2.4, 0.9, PAL.ink, stone); }
        else cityWin(k, x, y, FZ, 0, 1.1, 1.5, stone, { lintel: stone }); });
      k.add(cbox(W + 0.05, 0.16, 0.16, 0.03), stone, { at: [0, Hs + (f - 1) * FH - 0.15, FZ + 0.03] });
      if (o.corner) [-3, 1].forEach(z => cityWin(k, W / 2, y, z, Math.PI / 2, 1.1, 1.5, stone, { lintel: stone })); else [-2, 2].forEach(z => cityWin(k, W / 2, y, z, Math.PI / 2, 1.1, 1.5, stone, { lintel: stone }));
      [-3.2, 0, 3.2].forEach(x => cityWin(k, x, y, -FZ, Math.PI, 1.1, 1.5, stone)); }
    // flower boxes on the top windows
    if (!k.lod) [-3.2, 3.2].forEach(x => { const y = top - FH + 0.85 - 0.45; k.add(cbox(1.4, 0.26, 0.3, 0.04), PAL.wood, { at: [x, y - 0.1, FZ + 0.22] }); flowers(k, x, y + 0.1, FZ + 0.22, 1.2, 5, [PAL.flowerPink, PAL.flowerWhite, PAL.flowerYellow]); });
    cornice(k, W, top - 0.4, FZ, stone, 9); if (o.corner) { k.push().at(0, 0, 0, Math.PI / 2); cornice(k, D, top - 0.4, W / 2, stone, 0); k.pop(); }
    const ry = flatRoof(k, W, D, top, wall2, stone, 0.9);
    waterTank(k, -2.2, ry, -2.2, 0.9); k.add(cbox(1.8, 2.2, 2.2, 0.04), wall2, { at: [2.6, ry, -3.2], grad: [0.88, 1.02] }); k.add(cbox(0.9, 2.0, 0.06, 0), PAL.wood2, { at: [2.6, ry, -2.08] });   // stair hut
    if (!k.lod) for (let i = 0; i < 3; i++) k.add(cbox(1.0, 0.5, 0.5, 0.04), PAL.terra, { at: [-3.6 + i * 1.3, ry, 3.9] }), flowers(k, -3.6 + i * 1.3, ry + 0.5, 3.9, 0.9, 5, [PAL.flowerPink, PAL.flowerYellow]);   // a roof garden
    // a street café table + chairs, a sandwich board
    if (!k.lod) { [[-3.2, 0], [2.8, 1]].forEach(([x, q]) => { const z = FZ + 2.4; k.add(lathe([[0.3, 0], [0.05, 0.08], [0.04, 0.72], [0.38, 0.74], [0.38, 0.78]], 8), PAL.ink, { at: [x, 0, z] });
      [-0.6, 0.6].forEach(dx => { k.add(cbox(0.42, 0.06, 0.42, 0), q ? PAL.sage : PAL.rose, { at: [x + dx, 0.45, z] }); k.add(cbox(0.42, 0.45, 0.05, 0), q ? PAL.sage : PAL.rose, { at: [x + dx, 0.48, z + Math.sign(dx) * 0.2, Math.PI / 2] }); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b]) => k.add(cbox(0.03, 0.45, 0.03, 0), PAL.ink, { at: [x + dx + a, 0, z + b], ao: false })); }); });
      k.push().at(0.8, 0, FZ + 1.9, -0.25); [-1, 1].forEach(s => k.add(cbox(0.55, 0.95, 0.04, 0), PAL.ink, { at: [0, 0, s * 0.16, 0, s * 0.17] })); k.pop(); }
    const g = wrap(k, { shadow: [W + 3, D + 4, 0.55, 0, 1] });
    signPlane(g, o.title || 'BAKERY', frame, '#f7ecd6', 6.2, 0.95, 0, Hs - 1.35 + 0.52, FZ + 0.39);
    if (o.corner) signPlane(g, o.title || 'BAKERY', frame, '#f7ecd6', 6.2, 0.95, W / 2 + 0.39, Hs - 1.35 + 0.52, 0, Math.PI / 2);
    // blade sign sticking out over the pavement
    if (!k.lod) { const bs = signPlane(g, o.blade || '★', '#f7ecd6', frame, 0.9, 0.9, W / 2 - 0.6, Hs + 0.9, FZ + 1.05, Math.PI / 2); bs.material.side = T.DoubleSide; }
    return g;
  }

  // ================= 3. Apartments (mid-rise, modular floors) =================
  // o: floors 4..9, col pair (upper stucco), W (bays * 4 m), balconies true
  function apartments(o = {}) {
    const k = new Kit(o.seed || 221, o.lod), n = o.floors || 6, bays = o.bays || 5, W = bays * 4, D = 14, Hg = 4.2, FH = 3.0, top = Hg + (n - 1) * FH, FZ = D / 2;
    const col = o.col || CP.butter, wall = col[0], wall2 = col[1], stone = CP.stone, iron = o.iron || '#3b4a4a';
    // ground floor: brick base with a lobby in the middle and windows / small shops either side
    k.add(cbox(W, Hg, D, 0.05), CP.brick2, { to: CP.brick, grad: [0.85, 1.02] });
    k.add(cbox(W, top - Hg, D, 0.04), wall2, { at: [0, Hg, 0], to: wall, grad: [0.94, 1.03] });
    k.add(cbox(W + 0.2, 0.36, D + 0.2, 0.04), stone, { at: [0, Hg - 0.18, 0] });
    for (let b = 0; b < bays; b++) { const x = -W / 2 + 2 + b * 4; if (b === (bays >> 1)) continue; cityWin(k, x, 0.9, FZ, 0, 2.2, 2.2, stone, { lintel: stone }); cityWin(k, x, 0.9, -FZ, Math.PI, 2.2, 2.2, stone); }
    k.push().at(0, 0, FZ); k.add(cbox(3.4, 3.4, 0.3, 0.04), stone, { at: [0, 0, 0.1] }); k.add(cbox(2.4, 2.7, 0.05, 0), PAL.glass, { at: [0, 0.15, 0.27], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(0.08, 2.7, 0.06, 0), stone, { at: [0, 0.15, 0.3] });
      k.add(cbox(4.2, 0.2, 1.8, 0.04), CP.steel, { at: [0, 3.2, 0.9] }); k.shade(-2, 0, 0, 2, 3.2, 1.8, 0.82); for (let s = 0; s < 2; s++) k.add(cbox(3.2 - s * 0.4, 0.15, 0.6, 0.03), CP.stone2, { at: [0, s * 0.15, 0.6 + 0.3 - s * 0.2] });
      lantern(k, -1.9, 2.0, 0.25, 0); lantern(k, 1.9, 2.0, 0.25, 0); k.pop();
    // upper floors: a band per floor, windows per bay, balconies on alternate bays
    for (let f = 1; f < n; f++) { const y0 = Hg + (f - 1) * FH, y = y0 + 0.8;
      if (!k.lod || f % 2) k.add(cbox(W + 0.06, 0.14, D + 0.06, 0), stone, { at: [0, y0, 0] });
      for (let b = 0; b < bays; b++) { const x = -W / 2 + 2 + b * 4, bal = o.balconies !== false && (b + f) % 2 === 0;
        if (bal) { k.add(cbox(1.3, 2.3, 0.05, 0), PAL.glass, { at: [x, y0 + 0.15, FZ + 0.02], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(1.6, 2.5, 0.06, 0), stone, { at: [x, y0 + 0.05, FZ - 0.01] }); balcony(k, x, y0 + 0.15, FZ, 0, 2.8, 1.1, iron, stone);
          if (!k.lod && (b * 7 + f * 3) % 4 === 0) k.add(lathe([[0.18, 0], [0.24, 0.35]], 6), PAL.terra, { at: [x + 0.9, y0 + 0.15, FZ + 0.6] }), k.add(blob(0.3, { detail: 0, lump: 0.3, seed: b + f }), PAL.leaf, { at: [x + 0.9, y0 + 0.65, FZ + 0.6], to: PAL.leafLight }); }
        else cityWin(k, x, y, FZ, 0, 1.3, 1.5, stone);
        cityWin(k, x, y, -FZ, Math.PI, 1.3, 1.5, stone); }
      [-3.5, 0, 3.5].forEach(z => { cityWin(k, W / 2, y, z, Math.PI / 2, 1.1, 1.5, stone); cityWin(k, -W / 2, y, z, -Math.PI / 2, 1.1, 1.5, stone); }); }
    cornice(k, W, top - 0.4, FZ, stone, k.lod ? 0 : bays * 2 + 1); k.push().at(0, 0, 0, Math.PI); cornice(k, W, top - 0.4, FZ, stone, 0); k.pop();
    const ry = flatRoof(k, W, D, top, wall2, stone, 0.9);
    k.add(cbox(4, 2.8, 3.6, 0.05), wall2, { at: [W / 2 - 3.5, ry, -2], grad: [0.88, 1.02] }); k.add(cbox(4.4, 0.2, 4, 0.04), stone, { at: [W / 2 - 3.5, ry + 2.8, -2] });   // lift + stair core
    waterTank(k, -W / 2 + 3, ry, -2.5, 1.1);
    if (!k.lod) { for (let i = 0; i < 4; i++) { const x = -W / 2 + 6 + i * 2.2; k.add(cbox(1.6, 0.5, 0.9, 0.04), PAL.wood, { at: [x, ry, 4.4] }); k.add(blob(0.55, { detail: 0, lump: 0.25, sy: 0.6, seed: i }), PAL.leafDark, { at: [x, ry + 0.6, 4.4], to: PAL.leafLight }); }   // roof garden
      k.add(cbox(5, 0.06, 2.6, 0), PAL.woodLight, { at: [-W / 2 + 4.5 + 6, ry, 1.6] }); }
    return wrap(k, { shadow: [W + 3, D + 4, 0.55, 0, 0.6] });
  }

  // ================= 4. Office tower (podium + shaft + stepped crown) =================
  // o: floors (shaft, 8..30), W, D, glass colour pair, stone colour, crown 'step' | 'spire'
  function officeTower(o = {}) {
    const k = new Kit(o.seed || 231, o.lod), n = o.floors || 18, W = o.W || 22, D = o.D || 22, OF = 3.6, PH = 8.4, st = o.stone || CP.sand, st2 = o.stone2 || CP.sand2, gl = o.glass || [CP.glassT, CP.glassT2];
    const SW = W - 4, SD = D - 4, y1 = PH + n * OF;
    // podium: two tall floors, stone colonnade, glass lobby, steps
    k.add(cbox(W + 1.2, 0.5, D + 1.2, 0.05), CP.stone2, { grad: [0.85, 1] });
    k.add(cbox(W - 1.6, PH - 0.5, D - 1.6, 0), gl[0], { at: [0, 0.5, 0], bucket: 'glass', to: gl[1], ao: false });
    const cols = Math.round(W / 3.2); [[0, D / 2, W, 0], [0, -D / 2, W, Math.PI], [W / 2, 0, D, Math.PI / 2], [-W / 2, 0, D, -Math.PI / 2]].forEach(([x, z, L, ry]) => { k.push().at(x, 0.5, z, ry);
      for (let i = 0; i <= cols; i++) k.add(cbox(0.7, PH - 1.6, 0.7, 0.06), st, { at: [-L / 2 + 0.35 + i * (L - 0.7) / cols, 0, -0.35], grad: [0.88, 1.03] });
      k.add(cbox(L + 0.2, 1.1, 0.9, 0.05), st, { at: [0, PH - 1.6, -0.4] }); k.add(cbox(L + 0.6, 0.25, 1.3, 0.05), st2, { at: [0, PH - 0.5, -0.4] }); k.pop(); });
    k.push().at(0, 0, D / 2 + 0.6); for (let s = 0; s < 3; s++) k.add(cbox(8 - s * 0.6, 0.17, 2.2 - s * 0.6, 0.03), CP.stone2, { at: [0, 0, 1.0 + s * 0.3] }); k.pop();
    k.add(cbox(W + 1.0, 0.6, D + 1.0, 0.05), st2, { at: [0, PH - 0.3, 0] });
    // shaft: glass core, stone corner piers, vertical fins (one per bay, full height), a spandrel band per floor
    k.add(cbox(SW, n * OF, SD, 0), gl[0], { at: [0, PH, 0], bucket: 'glass', to: gl[1], worldGrad: [PH, y1 + 10], ao: false });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(1.4, n * OF, 1.4, 0.08), st, { at: [a * (SW / 2 - 0.4), PH, b * (SD / 2 - 0.4)], grad: [0.94, 1.04] }));
    const fins = Math.max(3, Math.round(SW / 2.4)); [[0, SD / 2, SW, 0], [0, -SD / 2, SW, Math.PI], [SW / 2, 0, SD, Math.PI / 2], [-SW / 2, 0, SD, -Math.PI / 2]].forEach(([x, z, L, ry]) => { k.push().at(x, PH, z, ry);
      for (let i = 1; i < fins; i++) k.add(cbox(0.3, n * OF, 0.45, 0), st, { at: [-L / 2 + i * L / fins, 0, 0.1], grad: [0.95, 1.03] });
      for (let f = 0; f <= n; f++) k.add(cbox(L, f % 6 === 0 ? 1.3 : 1.0, 0.24, 0), f % 6 === 0 ? st2 : st, { at: [0, f * OF - 0.5, 0.06], grad: [0.94, 1.02] });
      k.pop(); });
    // setback + crown: two stepped tiers, a lantern top that glows at night, a mast
    const t1 = y1 + 0.3, w1 = SW - 3, d1 = SD - 3;
    k.add(cbox(SW + 0.6, 0.6, SD + 0.6, 0.06), st, { at: [0, y1, 0] });
    k.add(cbox(w1, 2 * OF, d1, 0), gl[0], { at: [0, t1 + 0.3, 0], bucket: 'glass', to: gl[1], ao: false });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.add(cbox(1.1, 2 * OF, 1.1, 0.06), st, { at: [a * (w1 / 2 - 0.3), t1 + 0.3, b * (d1 / 2 - 0.3)] }));
    [[0, d1 / 2, w1, 0], [0, -d1 / 2, w1, Math.PI], [w1 / 2, 0, d1, Math.PI / 2], [-w1 / 2, 0, d1, -Math.PI / 2]].forEach(([x, z, L, ry]) => { k.push().at(x, t1 + 0.3, z, ry); for (let i = 1; i < 5; i++) k.add(cbox(0.3, 2 * OF, 0.4, 0), st, { at: [-L / 2 + i * L / 5, 0, 0.08] }); k.pop(); });
    if (!k.lod) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => { const x = a * (SW / 2 - 0.9), z = b * (SD / 2 - 0.9); k.add(cbox(1.2, 0.5, 1.2, 0.04), st2, { at: [x, y1 + 0.6, z] }); k.add(blob(0.75, { detail: 1, lump: 0.22, sy: 1.0, seed: i + 9 }), PAL.leafDark, { at: [x, y1 + 1.6, z], to: PAL.leafLight }); });   // little trees on the setback terrace
    const t2 = t1 + 0.3 + 2 * OF; k.add(cbox(w1 + 0.6, 0.5, d1 + 0.6, 0.05), st, { at: [0, t2, 0] });
    const w2 = w1 - 4; k.add(cbox(w2, 3.2, w2, 0.06), st, { at: [0, t2 + 0.5, 0], grad: [0.92, 1.04] });
    if (!k.lod) [[0, w2 / 2, 0], [0, -w2 / 2, Math.PI], [w2 / 2, 0, Math.PI / 2], [-w2 / 2, 0, -Math.PI / 2]].forEach(([x, z, ry]) => { k.push().at(x, t2 + 1.0, z, ry); for (let i = -1; i <= 1; i++) k.add(cbox(1.0, 1.8, 0.06, 0), PAL.warm, { at: [i * 1.8, 0, 0.02], bucket: 'glow' }); k.pop(); });
    if (o.crown === 'spire') { k.add(lathe([[w2 / 2 - 0.4, 0], [0.6, 7], [0.15, 12]], 4, { twist: Math.PI / 4 }), CP.copper2, { at: [0, t2 + 3.7, 0], to: CP.copper }); k.add(lathe([[0.12, 0], [0.04, 6]], 6), CP.steel, { at: [0, t2 + 15.6, 0] }); }
    else { k.add(cbox(w2 + 0.6, 0.4, w2 + 0.6, 0.05), CP.copper2, { at: [0, t2 + 3.7, 0], to: CP.copper }); k.add(lathe([[w2 / 2 - 0.8, 0], [w2 / 2 - 2.2, 2.4], [0.0, 2.5]], 4, { twist: Math.PI / 4 }), CP.copper2, { at: [0, t2 + 4.1, 0], to: CP.copper }); k.add(lathe([[0.12, 0], [0.04, 8]], 6), CP.steel, { at: [0, t2 + 6.5, 0] }); }
    k.add(lathe([[0.25, 0], [0.25, 0.4]], 6), '#ff5a4a', { at: [0, t2 + (o.crown === 'spire' ? 21.4 : 14.4), 0], bucket: 'glow' });   // aircraft light
    // street level life: planters with trees by the steps
    if (!k.lod) [-1, 1].forEach(s => { k.add(cbox(2.2, 0.6, 2.2, 0.05), CP.stone2, { at: [s * 6.5, 0, D / 2 + 2.6] }); k.add(blob(1.2, { detail: 1, lump: 0.2, sy: 0.9, seed: s + 4 }), PAL.leafDark, { at: [s * 6.5, 2.6, D / 2 + 2.6], to: PAL.leafLight }); k.add(lathe([[0.14, 0], [0.1, 1.8]], 5), PAL.bark, { at: [s * 6.5, 0.6, D / 2 + 2.6] }); });
    return wrap(k, { shadow: [W + 6, D + 6, 0.6], groundAO: 0.7, groundH: 1.6 });
  }

  // ================= street pieces =================
  // street tree in a square iron grate (narrower crown than the park oak, so it fits pavements)
  function cityTree(o = {}) { const k = new Kit(o.seed || 241, o.lod), s = o.s || 1;
    k.add(cbox(1.6, 0.08, 1.6, 0), CP.steel, {}); if (!k.lod) for (let i = -2; i <= 2; i++) k.add(cbox(0.05, 0.1, 1.5, 0), CP.steel2, { at: [i * 0.3, 0.02, 0], ao: false });
    k.add(lathe([[0.2, 0], [0.16, 2.6], [0.12, 3.6]].map(([r, y]) => [r * s, y * s]), 6), PAL.bark2, { to: PAL.bark });
    [[0, 4.6, 0, 1.5], [0.8, 4.0, 0.3, 1.0], [-0.7, 4.2, -0.3, 1.05], [0.1, 5.5, -0.2, 1.05]].forEach(([x, y, z, r], i) => k.add(blob(r * s, { detail: k.lod ? 0 : 1, lump: 0.18, sy: 1.05, seed: i + (o.seed || 0) }), PAL.leafDark, { at: [x * s, y * s, z * s], to: PAL.leafLight, worldGrad: [3.2 * s, 6.6 * s] }));
    if (!k.lod) { k.add(cbox(0.04, 1.1, 0.04, 0), PAL.ink, { at: [0.5, 0, 0.5] }); k.add(cbox(0.04, 1.1, 0.04, 0), PAL.ink, { at: [-0.5, 0, 0.5] }); k.add(cbox(1.0, 0.04, 0.04, 0), PAL.ink, { at: [0, 1.0, 0.5] }); }
    return wrap(k, { shadow: [3.6 * s, 3.6 * s, 0.6], groundAO: 0.75, groundH: 0.5 }); }
  // traffic light on a mast arm (lights glow; red / amber / green)
  function trafficLight(o = {}) { const k = new Kit(o.seed || 242, o.lod), c = o.col || '#2f3b36', arm = o.arm || 4.2;
    k.add(lathe([[0.22, 0], [0.18, 0.3], [0.12, 0.4], [0.11, 5.6]], 8), c, { grad: [0.85, 1.05] });
    k.add(cbox(0.12, 0.12, arm, 0), c, { at: [0, 5.4, arm / 2] }); k.add(cbox(0.06, 0.06, 1.6, 0), c, { at: [0, 4.9, 0.8, 0, -0.55] });
    [[0, 4.5, arm - 0.3], [0, 2.8, 0.25]].forEach(([x, y, z], q) => { k.push().at(x, y, z, q ? 0 : Math.PI / 2);
      k.add(cbox(0.42, 1.25, 0.34, 0.06), c, { grad: [0.9, 1.05] }); k.add(cbox(0.7, 1.45, 0.05, 0), PAL.ink, { at: [0, -0.1, -0.2] });
      ['#e8473a', '#f2b33a', '#4fbf6a'].forEach((L, i) => { k.add(lathe([[0.13, 0], [0.13, 0.04]], 8), L, { at: [0, 1.02 - i * 0.38, 0.17, 0, Math.PI / 2], bucket: i === (o.on == null ? 2 : o.on) ? 'glow' : 'main', ao: false });
        if (!k.lod) k.add(cbox(0.32, 0.05, 0.2, 0), c, { at: [0, 1.15 - i * 0.38, 0.26] }); }); k.pop(); });
    if (!k.lod) { k.add(cbox(0.3, 0.4, 0.2, 0.03), '#e9bd62', { at: [0.2, 1.0, 0] }); k.add(cbox(0.12, 0.08, 0.04, 0), PAL.ink, { at: [0.2, 1.25, 0.11] }); }   // crossing button
    return wrap(k, { shadow: [1, 1, 0.5] }); }
  // newspaper + flower kiosk (green, round roof)
  function kiosk(o = {}) { const k = new Kit(o.seed || 243, o.lod), c = o.col || '#3f6b55', R = 1.4;
    k.add(lathe([[R + 0.1, 0], [R + 0.1, 0.2], [R, 0.25]], 8), CP.stone2, {});
    k.add(lathe([[R - 0.1, 0], [R - 0.1, 2.3]], 8), c, { at: [0, 0.2, 0], grad: [0.85, 1.04] });
    k.add(cbox(1.8, 1.1, 0.05, 0), PAL.glass, { at: [0, 1.0, R - 0.08], bucket: 'glass', to: PAL.glass2, ao: false }); k.add(cbox(2.1, 0.12, 0.6, 0.03), PAL.woodLight, { at: [0, 0.95, R + 0.15] });
    if (!k.lod) for (let i = 0; i < 6; i++) k.add(cbox(0.28, 0.36, 0.04, 0), [PAL.cream, PAL.butter, PAL.sky, PAL.rose, PAL.cream, PAL.sage][i], { at: [-0.75 + i * 0.3, 1.1, R + 0.3, 0, -0.35], ao: false });
    k.add(lathe([[R + 0.45, 0], [R + 0.4, 0.2], [0.5, 0.9], [0.1, 1.15]], 8), c, { at: [0, 2.5, 0], grad: [0.9, 1.06] }); k.add(lathe([[R + 0.45, 0], [R + 0.45, 0.06]], 8), CP.gold, { at: [0, 2.5, 0] });
    k.add(blob(0.16, { detail: 0 }), '#d9b24a', { at: [0, 3.75, 0], ao: false });
    if (!k.lod) [[-1.6, 0.6], [1.7, 0.3]].forEach(([x, z], i) => { k.add(cbox(0.7, 0.45, 0.5, 0.04), PAL.wood, { at: [x, 0, z] }); flowers(k, x, 0.45, z, 0.6, 6, i ? [PAL.flowerYellow, PAL.flowerWhite] : [PAL.flowerPink, PAL.plum]); });
    return wrap(k, { shadow: [4, 4, 0.55] }); }

  Object.assign(V, { townhouse: lodWrap(townhouse), shopHouse: lodWrap(shopHouse), apartments: lodWrap(apartments), officeTower: lodWrap(officeTower), cityTree: lodWrap(cityTree), trafficLight: lodWrap(trafficLight), kiosk: lodWrap(kiosk), CITY_PAL: CP, cityVersion: '4dec-a' });
})(typeof window !== 'undefined' ? window : globalThis);
