/* Vinland · Dream Home kit homes (5 Dec). Loaded ONLY by the test game's home builder (cozy2-test.js → yard.js), never by the live map.
   One house generator that fits ANY marked area (Dev, 5 Dec: "I mark the area and the house comes in that area"):
   w × d metres (5–16 × 5–14), 1 or 2 floors, 4 styles (cottage, modern, beach, townhouse), colours, roof type, windows, porch, balcony.
   Front (door) = +z, origin = centre of the house. Same piece is in the Asset Kit (studio assets/kit.js, cat "Dream Home"). */
(function () {
  'use strict';
  const KIT = window.VinlandKit; if (!KIT || !KIT._h || KIT.homeGen) return;
  const { B, P, ARCH, ICO, GABLE, HIP, grp, def, colours, glowMat, slot, NE, PAL } = KIT._h, THREE = window.THREE;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const STYLES = {
    cottage: { wall: '#f3e3b5', roof: '#b5543a', door: '#a8763e', roofType: 'gable', windows: 'plain', plinth: '#a5503a', boxes: true, chimney: true },
    modern: { wall: '#f2f0ea', roof: '#5b5f66', door: '#3f5866', roofType: 'flat', windows: 'tall', plinth: '#8f8a80', slats: true },
    beach: { wall: '#c8dbe6', roof: '#5b5f66', door: '#f6f3ea', roofType: 'hip', windows: 'shutters', plinth: '#e9e2d0', siding: true },
    townhouse: { wall: '#b25a40', roof: '#4a4a4f', door: '#2f4a3a', roofType: 'hip', windows: 'plain', plinth: '#7a3a2a', brick: true, chimney: true } };
  const GLASS = () => glowMat(PAL.glass, PAL.glassWarm), TRIM = '#f6f3ea', WOOD = '#8a5a3a', STONE = '#d9cdb4', SH = '#47684a';
  const win = (p, x, y, z, w, h, style, boxes) => {   // one window facing +z: lit glass, white frame + bars, optional shutters / arch / flower box
    if (style === 'tall') { y -= 0.4; h += 0.8; }
    P(p, w + 0.22, h + 0.22, TRIM, x, y - 0.11, z); P(p, w, h, GLASS(), x, y, z + 0.01);
    P(p, 0.07, h, TRIM, x, y, z + 0.02); if (style !== 'tall') P(p, w, 0.07, TRIM, x, y + h * 0.55, z + 0.02);
    if (style === 'arch') { ARCH(p, w + 0.22, TRIM, x, y + h + 0.1, z); ARCH(p, w, GLASS(), x, y + h, z + 0.01); }
    if (style === 'shutters') [-1, 1].forEach(sd => P(p, w * 0.45, h + 0.1, SH, x + sd * (w * 0.5 + 0.34), y - 0.05, z + 0.02));
    if (boxes) { B(p, w + 0.3, 0.22, 0.32, WOOD, x, y - 0.32, z + 0.16, NE);
      [[-0.3, '#d88fb0'], [0, '#a084c8'], [0.3, '#e2b04a']].forEach(([dx, c]) => ICO(p, 0.16, 0, c, x + dx * w, y - 0.06, z + 0.22, NE)); } };
  const slots = (half, from, step) => { const out = []; for (let x = from; x <= half - 0.9; x += step) out.push(x); return out; };   // window x's on one half of a wall
  const wallWins = (p, len, y, ws, boxes, door) => {   // windows spread along a wall of length len (centre 0); door = keep the middle free
    const xs = door ? slots(len / 2, 1.9, 2.5) : slots(len / 2, len < 5 ? 0 : 1.25, 2.5); const all = door ? xs.flatMap(x => [-x, x]) : xs.flatMap(x => x ? [-x, x] : [0]);
    all.forEach(x => win(p, x, y, 0, 1.1, 1.25, ws, boxes)); };

  function make(o) {
    const st = STYLES[o.style] || STYLES.cottage, g = new THREE.Group();
    const W = clamp(+o.w || 9, 5, 16), D = clamp(+o.d || 8, 5, 14), two = +o.floors === 2, H = two ? 6.0 : 3.2;
    const Wm = slot('wall', o.wall || st.wall), R = slot('roof', o.roof || st.roof), Dm = slot('door', o.door || st.door), rt = o.roofType || st.roofType, ws = o.windows || st.windows, f = D / 2;
    B(g, W + 0.2, 0.5, D + 0.2, st.plinth, 0, 0, 0);
    B(g, W, H - 0.5, D, Wm, 0, 0.5, 0); B(g, W + 0.12, 0.18, D + 0.12, TRIM, 0, H - 0.18, 0, NE);
    if (two) B(g, W + 0.1, 0.14, D + 0.1, TRIM, 0, 3.1, 0, NE);
    if (st.siding) for (let y = 0.9; y < H - 0.3; y += 0.45) [[0, f + 0.005, W, 0], [0, -f - 0.005, W, Math.PI]].forEach(([x, z, l, ry]) => { const q = grp(g, x, 0, z, ry); P(q, l, 0.05, '#ffffff66'.slice(0, 7), 0, y, 0.001); });
    if (st.brick) for (let y = 1.0; y < H - 0.3; y += 0.55) { B(g, W + 0.02, 0.05, D + 0.02, '#9a4a34', 0, y, 0, NE); }
    // roof: gable (ridge along the longer side), hip, or flat with a parapet
    let ridgeX = W > D + 0.5, top = H;
    if (rt === 'flat') { B(g, W + 0.4, 0.35, D + 0.4, R, 0, H, 0); [[W + 0.4, 0.25, 0, f + 0.08], [W + 0.4, 0.25, 0, -f - 0.08], [0.25, D + 0.4, W / 2 + 0.08, 0], [0.25, D + 0.4, -W / 2 - 0.08, 0]].forEach(([a, b, x, z]) => B(g, a, 0.45, b, TRIM, x, H + 0.35, z, NE)); top = H + 0.8; }
    else if (rt === 'hip') { const RH = Math.min(3.0, Math.min(W, D) * 0.38); HIP(g, W + 1.0, RH, D + 1.0, R, 0, H, 0); top = H + RH; }
    else { const span = ridgeX ? D : W, RH = clamp(span * (two ? 0.42 : 0.52), 2.2, 4.8);
      if (ridgeX) { GABLE(g, D + 1.0, RH, W + 1.0, R, 0, H, 0, { ry: Math.PI / 2 }); [W / 2 + 0.52, -W / 2 - 0.52].forEach(x => GABLE(g, D - 0.2, RH * (D - 0.2) / (D + 1), 0.06, Wm, x, H, 0, Object.assign({ ry: Math.PI / 2 }, NE))); }
      else { GABLE(g, W + 1.0, RH, D + 1.0, R, 0, H, 0); [f + 0.52, -f - 0.52].forEach(z => GABLE(g, W - 0.2, RH * (W - 0.2) / (W + 1), 0.06, Wm, 0, H, z, NE)); }
      top = H + RH;
      if (!two) { if (ridgeX) [[W / 2 + 0.55, Math.PI / 2], [-W / 2 - 0.55, -Math.PI / 2]].forEach(([x, ry]) => win(grp(g, x, 0, 0, ry), 0, H + 0.5, 0, 0.9, 0.9, ws === 'tall' ? 'plain' : ws, false));
        else if (!o.balcony) win(g, 0, H + 0.5, f + 0.56, 1.0, 1.0, ws === 'tall' ? 'plain' : ws, st.boxes); } }
    if (st.chimney && rt !== 'flat') { const ch = rt === 'hip' ? 2.4 : (top - H) * 0.75; B(g, 0.9, ch, 0.9, '#a5503a', W / 2 - 1.6, H, -f + 1.6); B(g, 1.1, 0.2, 1.1, '#8f8a80', W / 2 - 1.6, H + ch, -f + 1.6, NE); }
    // front: door + steps (or porch), windows; upstairs on 2 floors
    P(g, 1.36, 2.36, TRIM, 0, 0.5, f + 0.01); P(g, 1.1, 2.2, Dm, 0, 0.55, f + 0.02); P(g, 0.12, 0.12, '#e2b04a', 0.38, 1.6, f + 0.03);
    if (st.slats && W >= 7) { P(g, 1.6, H - 0.9, '#a8763e', W / 2 - 1.3, 0.6, f + 0.015); for (let x = -0.6; x <= 0.61; x += 0.3) P(g, 0.06, H - 0.9, '#7a5232', W / 2 - 1.3 + x, 0.6, f + 0.02); }
    const fr = grp(g, 0, 0, f + 0.01); wallWins(fr, st.slats && W >= 7 ? W - 3.2 : W, 1.35, ws, st.boxes, true); if (st.slats && W >= 7) fr.position.x = -1.3;
    if (two) { const q = grp(g, st.slats && W >= 7 ? -1.3 : 0, 0, f + 0.01); wallWins(q, st.slats && W >= 7 ? W - 3.2 : W, 3.95, ws, st.boxes, !!o.balcony); }
    if (!o.porch) { B(g, 1.9, 0.25, 0.9, STONE, 0, 0, f + 0.45); B(g, 1.5, 0.25, 0.5, STONE, 0, 0.25, f + 0.25); B(g, 1.7, 0.12, 0.7, st.slats ? '#5b5f66' : TRIM, 0, 2.95, f + 0.35); }
    [[W / 2 + 0.01, Math.PI / 2], [-W / 2 - 0.01, -Math.PI / 2]].forEach(([x, ry]) => { const q = grp(g, x, 0, 0, ry); wallWins(q, D, 1.35, ws === 'arch' ? 'plain' : ws, false, false); if (two) wallWins(q, D, 3.95, 'plain', false, false); });
    { const q = grp(g, 0, 0, -f - 0.01, Math.PI); wallWins(q, W, 1.35, 'plain', false, true); P(q, 0.95, 2.1, Dm, 0, 0.5, 0.01); if (two) wallWins(q, W, 3.95, 'plain', false, false); }
    // porch
    const pw = Math.min(4.4, W - 0.8);
    if (o.porch) { const z = f + 1.15; B(g, pw, 0.4, 2.3, WOOD, 0, 0, z); B(g, 1.6, 0.2, 0.6, STONE, 0, 0, z + 1.4);
      [-1, 1].forEach(sd => B(g, 0.2, 2.6, 0.2, TRIM, sd * (pw / 2 - 0.25), 0.4, z + 0.9, NE)); B(g, pw - 0.1, 0.2, 2.2, TRIM, 0, 3.0, z, NE);
      if (!o.balcony) { GABLE(g, pw + 0.4, 1.2, 2.7, R, 0, 3.2, z + 0.1); GABLE(g, pw - 0.2, 1.05, 0.05, TRIM, 0, 3.2, z + 1.47, NE); } else B(g, pw + 0.2, 0.15, 2.5, R, 0, 3.05, z + 0.05);
      B(g, 1.4, 0.12, 0.45, WOOD, -pw / 2 + 1.0, 0.85, f + 0.45, NE); B(g, 1.4, 0.5, 0.1, WOOD, -pw / 2 + 1.0, 0.97, f + 0.22, NE); }
    // balcony: on the porch roof, else a small one on the front
    if (o.balcony) { const onP = !!o.porch, low = rt === 'gable' && !two && !ridgeX, by = onP ? 3.2 : low ? H - 0.05 : 2.95, bw = onP ? pw : 2.6, bd = onP ? 2.3 : 1.1, bz = onP ? f + 1.15 : f + (low ? 1.0 : 0.55);
      P(g, 1.0, 1.9, GLASS(), 0, (low ? H + 0.2 : 3.15), low ? f + 0.56 : f + 0.02); P(g, 1.24, 2.1, TRIM, 0, (low ? H + 0.1 : 3.05), low ? f + 0.55 : f + 0.015);
      if (!onP) B(g, bw, 0.18, bd, TRIM, 0, by, bz); B(g, bw, 0.08, 0.08, WOOD, 0, by + 1.0, bz + bd / 2 - 0.05, NE);
      for (let x = -bw / 2 + 0.1; x <= bw / 2; x += 0.3) B(g, 0.06, 0.85, 0.06, WOOD, x, by + 0.15, bz + bd / 2 - 0.05, NE);
      [-1, 1].forEach(sd => { B(g, 0.08, 0.08, bd, WOOD, sd * (bw / 2 - 0.04), by + 1.0, bz, NE); }); ICO(g, 0.22, 0, '#d88fb0', bw / 2 - 0.35, by + 0.35, bz + 0.2, NE); }
    [[-W / 2 - 0.4, f - 0.5], [W / 2 + 0.4, f - 0.5]].forEach(([x, z]) => ICO(g, 0.6, 0, PAL.leaf2, x, 0.45, z));
    g.userData.homeW = W; g.userData.homeD = D; g.userData.door = [0, f]; g.userData.porch = o.porch ? 2.6 : 0;
    return g; }

  def({ key: 'homeGen', name: 'Dream home (any size)', cat: 'Dream Home', part: 2, budget: 2500, size: '5–16 × 5–14 m · 1 or 2 floors · 4 styles',
    opts: { style: { label: 'Style', values: Object.keys(STYLES) }, floors: { label: 'Floors', values: [1, 2] }, porch: { label: 'Porch', values: [false, true] }, balcony: { label: 'Balcony', values: [false, true] } }, make });
  Object.keys(STYLES).forEach(k => def({ key: 'home' + k[0].toUpperCase() + k.slice(1), name: 'Dream home · ' + k, cat: 'Dream Home', part: 2, budget: 2500, size: 'any size', opts: {}, make: o => make(Object.assign({ style: k }, o)) }));
  KIT.HOME_STYLES = STYLES;
})();
