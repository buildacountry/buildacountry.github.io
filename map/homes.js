/* Vinland · Dream Home kit homes (5 Dec). Loaded ONLY by the test game's home builder (cozy2-test.js → yard.js), never by the live map.
   Same pieces as the Asset Kit (studio assets/kit.js, cat "Dream Home"); keep the two copies the same. Uses the map kit's own helpers. */
(function () {
  'use strict';
  const KIT = window.VinlandKit; if (!KIT || !KIT._h || KIT.homeCottage) return;
  const { B, P, ARCH, ICO, GABLE, HIP, grp, def, colours, glowMat, slot, NE, PAL } = KIT._h, THREE = window.THREE;
  const pick = (o, k, set) => (o && o[k]) || set[0];
  // ===== DREAM HOME kit homes (5 Dec, Dev's Gemini references): the yard designer's real houses. Front = +z, origin = centre of the
  // main house, garage on side o.side (+1 = +x, the default; -1 = -x). Options: wall / roof / door colours, roofType gable|hip|flat,
  // windows plain|shutters|tall|arch, floors 1 (attic in the roof) | 2, add-ons porch / balcony / garage. userData.homeW / homeD = main body.
  const hcWin = (p, x, y, z, w, h, style, sh) => {   // one front-facing window: lit glass, white frame + cross bar, flower box; style changes the shape
    const T = style === 'tall', A = style === 'arch'; if (T) { y -= 0.35; h += 0.7; w *= 0.85; }
    P(p, w + 0.24, h + 0.24, '#f6f3ea', x, y - 0.12, z); P(p, w, h, glowMat(PAL.glass, PAL.glassWarm), x, y, z + 0.01);
    P(p, 0.07, h, '#f6f3ea', x, y, z + 0.02); P(p, w, 0.07, '#f6f3ea', x, y + h * 0.55, z + 0.02);
    if (A) { ARCH(p, w + 0.24, '#f6f3ea', x, y + h + 0.1, z); ARCH(p, w, glowMat(PAL.glass, PAL.glassWarm), x, y + h, z + 0.01); }
    if (style === 'shutters') [-1, 1].forEach(sd => P(p, w * 0.45, h + 0.1, sh, x + sd * (w * 0.5 + 0.36), y - 0.05, z + 0.02));
    B(p, w + 0.35, 0.22, 0.32, '#8a5a3a', x, y - 0.34, z + 0.16, NE);
    [[-0.32, '#d88fb0'], [0, '#a084c8'], [0.32, '#e2b04a']].forEach(([dx, c], i) => ICO(p, 0.17, 0, c, x + dx * (w + 0.2) / 1.1, y - 0.06, z + 0.2 + (i % 2) * 0.05, NE));
  };
  def({ key: 'homeCottage', name: 'Dream home · Cottage', cat: 'Dream Home', part: 2, budget: 1800, size: 'house 8.4 × 8 m (+ garage 4 × 6.5 m) · 1.5 or 2 floors',
    opts: { wall: colours('Wall', ['#f3e3b5', '#f6f0e2', '#c9d8b6', '#c8dbe6', '#f2cfb3', '#f3d88a']), roof: colours('Roof', ['#b5543a', '#8a5a3a', '#5b5f66', '#c8603f']),
      door: colours('Door', ['#a8763e', '#47684a', '#3f5866', '#b5543a', '#f6f3ea']),
      roofType: { label: 'Roof', values: ['gable', 'hip', 'flat'] }, windows: { label: 'Windows', values: ['plain', 'shutters', 'tall', 'arch'] },
      floors: { label: 'Floors', values: [1, 2] }, porch: { label: 'Porch', values: [false, true] }, balcony: { label: 'Balcony', values: [false, true] }, garage: { label: 'Garage', values: [true, false] } },
    make(o) {
      const g = new THREE.Group(), Wm = slot('wall', pick(o, 'wall', ['#f3e3b5'])), R = slot('roof', pick(o, 'roof', ['#b5543a'])), Dm = slot('door', pick(o, 'door', ['#a8763e']));
      const W = 8.4, D = 8, two = +o.floors === 2, H = two ? 5.9 : 3.2, rt = o.roofType || 'gable', ws = o.windows || 'plain', s = o.side === -1 ? -1 : 1, garage = o.garage !== false;
      const BRICK = '#a5503a', TRIM = '#f6f3ea', WOOD = '#8a5a3a', STONE = '#d9cdb4', SH = '#47684a', f = D / 2;
      B(g, W + 0.2, 0.5, D + 0.2, BRICK, 0, 0, 0);                                   // brick plinth
      B(g, W, H - 0.5, D, Wm, 0, 0.5, 0);                                            // walls
      B(g, W + 0.12, 0.18, D + 0.12, TRIM, 0, H - 0.18, 0, NE);                      // eaves trim
      if (two) B(g, W + 0.1, 0.14, D + 0.1, TRIM, 0, 3.05, 0, NE);                    // band between floors
      // roof
      let rTop = H;
      if (rt === 'flat') { B(g, W + 0.4, 0.35, D + 0.4, R, 0, H, 0); B(g, W + 0.4, 0.5, 0.25, TRIM, 0, H + 0.35, f + 0.08, NE); rTop = H + 0.85; }
      else if (rt === 'hip') { HIP(g, W + 1.0, 3.0, D + 1.0, R, 0, H, 0); rTop = H + 3.0; }
      else { const RH = two ? 3.6 : 4.3; GABLE(g, W + 1.0, RH, D + 1.0, R, 0, H, 0);    // steep front-facing gable
        [f + 0.52, -f - 0.52].forEach(z => GABLE(g, W - 0.2, RH * (W - 0.2) / (W + 1.0), 0.06, Wm, 0, H, z, NE));   // wall-coloured gable ends inside the roof rim
        [-1, 1].forEach(sd => B(g, 0.16, 0.16, D + 1.05, '#7a4632', sd * 0.02, H + RH - 0.08, 0, NE)); rTop = H + RH;
        const gy = H + 0.55; if (o.balcony && !two) { P(g, 1.0, 1.9, glowMat(PAL.glass, PAL.glassWarm), 0, gy - 0.3, f + 0.56); P(g, 1.24, 2.1, TRIM, 0, gy - 0.4, f + 0.55); }
        else hcWin(g, 0, gy + 0.3, f + 0.56, 1.0, 1.0, ws === 'tall' ? 'plain' : ws, SH); }
      // chimney on the garage side of the roof
      const cx = s * (W / 2 - 1.7), ch = rt === 'flat' ? 1.9 : rt === 'hip' ? 2.6 : (rTop - H) * 0.72; B(g, 0.9, ch, 0.9, BRICK, cx, H, -1.6); B(g, 1.1, 0.2, 1.1, '#8f8a80', cx, H + ch, -1.6, NE);
      // front: door with steps, windows either side (and upstairs on 2 floors)
      P(g, 1.36, 2.36, TRIM, 0, 0.5, f + 0.01); P(g, 1.1, 2.2, Dm, 0, 0.55, f + 0.02); P(g, 0.12, 0.12, '#e2b04a', 0.38, 1.6, f + 0.03);
      if (!o.porch) { B(g, 1.9, 0.25, 0.9, STONE, 0, 0, f + 0.45); B(g, 1.5, 0.25, 0.5, STONE, 0, 0.25, f + 0.25); B(g, 1.7, 0.12, 0.7, Wm, 0, 2.95, f + 0.35); }
      [-2.6, 2.6].forEach(x => hcWin(g, x, 1.35, f + 0.01, 1.2, 1.35, ws, SH));
      if (two) [-2.6, 0, 2.6].forEach(x => (x || !o.balcony) && hcWin(g, x, 3.85, f + 0.01, 1.1, 1.25, ws, SH));
      // sides and back
      [[W / 2 + 0.01, Math.PI / 2], [-W / 2 - 0.01, -Math.PI / 2]].forEach(([x, ry]) => { const p = grp(g, x, 0, 0, ry); [-1.8, 1.8].forEach(lx => { hcWin(p, lx, 1.35, 0, 1.0, 1.2, ws === 'arch' ? 'plain' : ws, SH); if (two) hcWin(p, lx, 3.85, 0, 1.0, 1.1, 'plain', SH); }); });
      { const p = grp(g, 0, 0, -f - 0.01, Math.PI); [-2.2, 2.2].forEach(lx => hcWin(p, lx, 1.35, 0, 1.2, 1.3, 'plain', SH)); P(p, 0.95, 2.1, Dm, 0, 0.5, 0.01); }
      // porch: deck, 2 posts, small gable roof, a bench
      if (o.porch) { const z = f + 1.15; B(g, 4.4, 0.4, 2.3, WOOD, 0, 0, z); B(g, 1.6, 0.2, 0.6, STONE, 0, 0, z + 1.4);
        [-1.95, 1.95].forEach(x => B(g, 0.2, 2.6, 0.2, TRIM, x, 0.4, z + 0.9, NE)); B(g, 4.3, 0.2, 2.2, TRIM, 0, 3.0, z, NE);
        if (!o.balcony) { GABLE(g, 4.8, 1.2, 2.7, R, 0, 3.2, z + 0.1); GABLE(g, 4.2, 1.05, 0.05, TRIM, 0, 3.2, z + 1.47, NE); } else B(g, 4.6, 0.15, 2.5, R, 0, 3.05, z + 0.05);
        B(g, 1.4, 0.12, 0.45, WOOD, -1.2, 0.85, f + 0.45, NE); B(g, 1.4, 0.5, 0.1, WOOD, -1.2, 0.97, f + 0.22, NE); [-0.6, 0.6].forEach(dx => B(g, 0.08, 0.45, 0.4, WOOD, -1.2 + dx, 0.4, f + 0.45, NE)); }
      // balcony on the front gable (or on the first floor of a 2-floor house)
      if (o.balcony) { const onP = !!o.porch, by = onP ? 3.2 : rt === 'gable' && !two ? H - 0.05 : 2.95, bz = onP ? f + 1.2 : f + (rt === 'gable' && !two ? 1.0 : 0.55), bw = onP ? 4.4 : 2.6;
        if (onP) { [-1, 1].forEach(sd => { B(g, 0.08, 0.08, 2.3, WOOD, sd * 2.16, by + 1.0, f + 1.15, NE); for (let z = f + 0.2; z < f + 2.3; z += 0.3) B(g, 0.06, 0.85, 0.06, WOOD, sd * 2.16, by, z, NE); }); }
        if (rt !== 'gable' || two) { P(g, 1.0, 1.9, glowMat(PAL.glass, PAL.glassWarm), 0, 3.15, f + 0.02); P(g, 1.24, 2.1, TRIM, 0, 3.05, f + 0.015); }
        const bd = onP ? 2.3 : 1.1; if (!onP) B(g, bw, 0.18, bd, TRIM, 0, by, bz); B(g, bw, 0.08, 0.08, WOOD, 0, by + 1.0, bz + bd / 2 - 0.05, NE);
        for (let x = -bw / 2 + 0.1; x <= bw / 2; x += 0.3) B(g, 0.06, 0.85, 0.06, WOOD, x, by + 0.15, bz + bd / 2 - 0.05, NE);
        if (!onP) [-1, 1].forEach(sd => B(g, 0.08, 0.08, bd, WOOD, sd * (bw / 2 - 0.04), by + 1.0, bz, NE)); ICO(g, 0.22, 0, '#d88fb0', bw / 2 - 0.35, by + 0.35, bz + 0.2, NE); }
      // garage: attached on side s, front 0.4 m behind the house front, its own small gable roof, panel door
      if (garage) { const gw = 4.2, gd = 6.5, gx = s * (W / 2 + gw / 2), gz = f - 0.4 - gd / 2, gh = 2.9;
        B(g, gw, 0.5, gd + 0.1, BRICK, gx, 0, gz); B(g, gw, gh - 0.5, gd, Wm, gx, 0.5, gz); B(g, gw + 0.1, 0.15, gd + 0.1, TRIM, gx, gh - 0.15, gz, NE);
        GABLE(g, gw + 0.7, 1.7, gd + 0.7, R, gx, gh, gz); GABLE(g, gw - 0.2, 1.7 * (gw - 0.2) / (gw + 0.7), 0.06, Wm, gx, gh, gz + gd / 2 + 0.36, NE);
        const gf = gz + gd / 2 + 0.01; P(g, 3.2, 2.35, TRIM, gx, 0.05, gf); P(g, 3.0, 2.25, Dm, gx, 0.05, gf + 0.01);
        for (let y = 0.6; y < 2.3; y += 0.55) P(g, 3.0, 0.05, '#00000033' && '#6a4a2c', gx, y, gf + 0.02);
        P(g, 0.7, 0.45, glowMat(PAL.glass, PAL.glassWarm), gx, gh + 0.25, gf + 0.37); P(g, 3.3, 0.06, '#9a958c', gx, 0, gf + 0.6, { rx: -Math.PI / 2 });
        { const p = grp(g, gx + s * (gw / 2 + 0.01), 0, gz, s * Math.PI / 2); hcWin(p, 0, 1.3, 0, 1.0, 0.9, 'plain', SH); } }
      // shrubs at the corners of the house
      [[-W / 2 - 0.4, f - 0.5], [s < 0 || !garage ? W / 2 + 0.4 : -W / 2 - 0.4, garage ? -f + 0.6 : f - 0.5]].forEach(([x, z]) => ICO(g, 0.65, 0, PAL.leaf2, x, 0.45, z));
      g.userData.homeW = W; g.userData.homeD = D; g.userData.door = [0, f]; g.userData.garageX = garage ? s * (W / 2 + 2.1) : null;
      return g; } });

})();
