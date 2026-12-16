/* Vinland · DREAM HOME IN PLACE (16 Dec, Dev step 3) · TEST MAP ONLY for now (/map-test/).
   Tap your own plot → "Build your Dream Home" → the camera flies in → a tray at the bottom, 6 steps, tap-only (no dragging):
   1 Style · 2 Size · 3 Colours · 4 Roof · 5 Garden (Clash of Clans style: pick an item, tap a square on your plot; tap a placed item to remove it) · 6 Fence.
   Saves with the server's land_build, in the SAME format as the game's builder (v 1 records), so a home looks the same on the map and in the game.
   Each plot has its own design (a citizen's 2 plots are separate, never joined). Free in version 1 (Dev, 16 Dec). Loaded only when you open the builder. */
(function () {
  'use strict';
  const M = window.VMAP, T = window.THREE, D = window.VDREAM; if (!M || !T || !D) return;
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STEPS = [['style', 'Style'], ['size', 'Size'], ['color', 'Colours'], ['roof', 'Roof'], ['garden', 'Garden'], ['fence', 'Fence']];
  const CITY_STYLES = [['suburb', 'Suburban', '🏡'], ['spanish', 'Spanish', '🏠'], ['modern', 'Modern', '🏢']];
  // house sizes in grid cells (1 cell = 1 m). New City: x 0..31, z 2..29 (front gate = high z). Countryside: 0..39.
  const SIZES = { city: { small: [[11, 4, 21, 12, 1, 0]], medium: [[9, 4, 23, 14, 2, 0]], large: [[7, 4, 22, 15, 2, 0], [23, 8, 28, 15, 1, 3]] },
    farm: { small: [[15, 6, 25, 14, 1, 0]], medium: [[13, 6, 27, 16, 2, 0]], large: [[11, 5, 28, 17, 2, 0], [29, 9, 34, 17, 1, 0]] } };
  const SIZE_NAMES = [['small', 'Small', '1 floor'], ['medium', 'Medium', '2 floors'], ['large', 'Large', '2 floors + garage']];
  const ROOFS = [['gable', 'Gable'], ['hip', 'Hip'], ['flat', 'Flat']];
  const FENCES = [['stone', 'Stone', '#b8b2a6'], ['white', 'White', '#f6f3ea'], ['wood', 'Wood', '#9a6b43'], ['hedge', 'Hedge', '#4f7d3e'], ['none', 'None', '']];
  // garden items: kind 'fill' covers the whole square; 'pt' is one item in the middle; big = squares it covers (2 = 2x2)
  const ITEMS = { city: [['tree', '🌳', 'Tree', 'pt'], ['flowers', '🌷', 'Flowers', 'fill'], ['lamp', '💡', 'Lamp', 'pt'], ['path', '🟫', 'Path', 'fill'], ['pool', '🏊', 'Pool', 'fill'], ['pond', '🪷', 'Pond', 'fill'], ['bush', '🌿', 'Bush', 'pt']],
    farm: [['barn', '🛖', 'Barn', 'pt', 2], ['silo', '🛢️', 'Silo', 'pt'], ['cow', '🐄', 'Cow', 'pt'], ['sheep', '🐑', 'Sheep', 'pt'], ['horse', '🐎', 'Horse', 'pt'], ['pig', '🐖', 'Pig', 'pt'], ['chicken', '🐔', 'Chickens', 'pt'],
      ['wheat', '🌾', 'Wheat', 'fill'], ['corn', '🌽', 'Corn', 'fill'], ['veg', '🥕', 'Veg', 'fill'], ['tree', '🌳', 'Tree', 'pt'], ['flowers', '🌷', 'Flowers', 'fill'], ['path', '🟫', 'Path', 'fill'], ['pond', '🪷', 'Pond', 'fill']] };
  // 16 Dec (Dev): real variety. White, cream, soft blue, mint, pink, yellow, grey, brick (+ sand, sage, lilac, terracotta)
  const PAL = { wc: ['#f7f5ef', '#f3e6c4', '#c9dcef', '#cfe8d8', '#f2cfd4', '#f6e08a', '#c9c9c4', '#b5523a', '#e9d3ae', '#b9c7a3', '#d9d2ea', '#d8874f'],
    rc: ['#c8603f', '#b5543a', '#8a3b2a', '#d9a441', '#5b5f66', '#3a3a3a', '#3f6f8f', '#47684a', '#8a5a3a', '#7a5a9c'],
    dc: ['#47684a', '#3f5866', '#b5543a', '#c9922e', '#7a4f34', '#f6f3ea', '#2b2b2b', '#8fb7c9', '#e86f8a', '#2e9c8a'] };
  const S = { on: false };

  // ---------- the tray ----------
  const css = document.createElement('style'); css.textContent = `
  #dhT{position:fixed;left:0;right:0;bottom:0;z-index:80;background:#fffaf0;border-radius:22px 22px 0 0;box-shadow:0 -8px 28px rgba(0,0,0,.22);font:500 14px Poppins,system-ui,sans-serif;color:#2b2420;padding:10px 14px calc(env(safe-area-inset-bottom,0px) + 12px);max-height:46vh;display:flex;flex-direction:column}
  #dhT[hidden]{display:none}#dhT .hd{display:flex;align-items:center;gap:8px}#dhT .hd b{font:800 17px Poppins,system-ui}#dhT .hd small{flex:1;color:#7a6a58;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #dhT .x{border:0;background:#efe6d2;width:36px;height:36px;border-radius:50%;font-size:17px}
  #dhT .st{display:flex;gap:6px;overflow-x:auto;margin:8px -14px 6px;padding:0 34px 0 14px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 80%,transparent);mask-image:linear-gradient(90deg,#000 80%,transparent)}#dhT .st::-webkit-scrollbar{display:none}
  #dhT .st button{flex:none;border:0;border-radius:20px;padding:7px 12px;background:#f1e8d6;font:700 12.5px Poppins,system-ui;color:#6b5a3a}#dhT .st button.on{background:#2b2420;color:#fff}#dhT .st button.dn{background:#dcefe5;color:#1f6b55}
  #dhT .bd{overflow-y:auto;flex:1;min-height:92px;padding:2px 0 8px}#dhT .q{font:700 13px Poppins,system-ui;color:#7a6a58;margin:2px 0 8px}
  #dhT .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#dhT .cd{border:2px solid #eadfca;background:#fff;border-radius:16px;padding:10px 6px;text-align:center;font:700 13px Poppins,system-ui;color:#2b2420}
  #dhT .cd.on{border-color:#e0a91c;background:#fff6d8;box-shadow:0 0 0 2px rgba(224,169,28,.25)}#dhT .cd i{display:block;font-style:normal;font-size:28px;line-height:1.2}#dhT .cd small{display:block;font:600 11px Poppins,system-ui;color:#7a6a58;margin-top:2px}
  #dhT .sw{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}#dhT .sw button{width:38px;height:38px;border-radius:50%;border:2px solid rgba(0,0,0,.12)}#dhT .sw button.on{box-shadow:0 0 0 3px #fffaf0,0 0 0 5px #2b2420}
  #dhT .it{display:flex;gap:8px;overflow-x:auto;margin:0 -14px;padding:2px 34px 6px 14px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 78%,transparent);mask-image:linear-gradient(90deg,#000 78%,transparent)}#dhT .it::-webkit-scrollbar{display:none}
  #dhT .it button{flex:none;width:62px;border:2px solid #eadfca;background:#fff;border-radius:16px;padding:6px 2px;font:700 11.5px Poppins,system-ui;color:#2b2420}#dhT .it button i{display:block;font-style:normal;font-size:26px}#dhT .it button.on{border-color:#e0a91c;background:#fff6d8}
  #dhT .hint{font:600 12.5px Poppins,system-ui;color:#7a6a58;margin-top:6px}#dhT .ft{display:flex;gap:8px;padding-top:6px}#dhT .ft button{flex:1;min-height:48px;border-radius:16px;border:0;font:800 15px Poppins,system-ui}
  #dhT .ft .b{background:#efe6d2;color:#2b2420;flex:.7}#dhT .ft .n{background:#2e9c8a;color:#fff;box-shadow:0 4px 0 #1f6b5d}#dhT .ft .s{background:#ffcb3d;color:#2b2420;box-shadow:0 4px 0 #c99012}
  #dhRoof{width:46px;height:30px;display:block;margin:0 auto 2px}
  `; document.head.appendChild(css);
  const tr = document.createElement('div'); tr.id = 'dhT'; tr.hidden = true; document.body.appendChild(tr);
  const sizeSvg = k => { const r = k === 'small' ? [16, 14, 14, 12] : k === 'medium' ? [12, 11, 22, 16] : [9, 10, 22, 18]; return `<svg viewBox="0 0 46 34" width="46" height="34"><rect x="1" y="1" width="44" height="32" rx="3" fill="#cfe3b4" stroke="#8aa86a"/><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="#c0603c" stroke="#2b2420" stroke-width="1.2"/>${k === 'large' ? '<rect x="32" y="16" width="7" height="12" fill="#8d8a85" stroke="#2b2420" stroke-width="1.2"/>' : ''}</svg>`; };
  const roofSvg = k => `<svg id="dhRoof" viewBox="0 0 46 30"><rect x="9" y="15" width="28" height="13" fill="#f3e3c8" stroke="#2b2420" stroke-width="1.5"/>${k === 'gable' ? '<path d="M6 16 L23 3 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : k === 'hip' ? '<path d="M6 16 L16 5 L30 5 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : '<rect x="7" y="11" width="32" height="5" fill="#3a3a3a" stroke="#2b2420" stroke-width="1.5"/>'}</svg>`;
  function draw() { if (!S.on) return; const R = S.rec, st = STEPS[S.step][0];
    const chips = STEPS.map(([k, n], i) => `<button data-s="${i}" class="${i === S.step ? 'on' : S.seen.has(i) ? 'dn' : ''}">${i + 1} ${n}</button>`).join('');
    let body = '';
    if (st === 'style') body = S.farm ? `<p class="q">Your Countryside home is a farmhouse. Pick its colours in step 3.</p><div class="cards"><div class="cd on"><i>🏡</i>Farmhouse<small>wood and brick</small></div></div>`
      : `<p class="q">Pick a style</p><div class="cards">${CITY_STYLES.map(([k, n, e]) => `<button class="cd${R.hs === k ? ' on' : ''}" data-hs="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    else if (st === 'size') body = `<p class="q">How big?</p><div class="cards">${SIZE_NAMES.map(([k, n, s]) => `<button class="cd${S.size === k ? ' on' : ''}" data-sz="${k}"><i>${sizeSvg(k)}</i>${n}<small>${s}</small></button>`).join('')}</div>`;
    else if (st === 'color') { const row = (lab, key) => `<p class="q">${lab}</p><div class="sw">${PAL[key].map(c => `<button data-c="${key}" data-v="${c}" class="${R[key] === c ? 'on' : ''}" style="background:${c}" aria-label="${lab} ${c}"></button>`).join('')}</div>`;
      body = row('Walls', 'wc') + row('Roof', 'rc') + row('Door', 'dc'); }
    else if (st === 'roof') body = `<p class="q">Roof shape</p><div class="cards">${ROOFS.map(([k, n]) => `<button class="cd${R.r === k ? ' on' : ''}" data-r="${k}">${roofSvg(k)}${n}</button>`).join('')}</div>`;
    else if (st === 'garden') { const L = ITEMS[S.farm ? 'farm' : 'city'];
      body = `<div class="it">${L.map(([k, e, n]) => `<button data-it="${k}" class="${S.item === k ? 'on' : ''}"><i>${e}</i>${n}</button>`).join('')}</div><p class="hint">Tap a square on your plot to place ${esc((L.find(x => x[0] === S.item) || L[0])[2].toLowerCase())} · tap a placed item to remove it${S.full ? ' · <b>your garden is full</b>' : ''}</p>`; }
    else if (st === 'fence') body = `<p class="q">Fence round the plot</p><div class="cards">${FENCES.map(([k, n, c]) => `<button class="cd${R.fs === k ? ' on' : ''}" data-fs="${k}"><i>${c ? `<span style="display:inline-block;width:34px;height:16px;border-radius:4px;background:${c};border:1.5px solid #2b2420"></span>` : '🚫'}</i>${n}</button>`).join('')}</div>`;
    tr.innerHTML = `<div class="hd"><b>🏡 Dream Home</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div><div class="st">${chips}</div><div class="bd">${body}</div>
      <div class="ft">${S.step ? '<button class="b" data-a="back">‹ Back</button>' : ''}${S.step < STEPS.length - 1 ? '<button class="n" data-a="next">Next ›</button>' : `<button class="s" data-a="save">${S.busy ? 'Saving…' : '✓ Save my home'}</button>`}</div>`;
    { const on = tr.querySelector('.st .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }   // the open step is never hidden off the edge
    showGrid(st === 'garden'); }
  tr.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; const R = S.rec, d = b.dataset;
    if (d.a === 'close') return close(); if (S.done) return; if (d.a === 'next') { S.step++; S.seen.add(S.step); return draw(); } if (d.a === 'back') { S.step--; return draw(); } if (d.a === 'save') return save();
    if (d.s) { S.step = +d.s; S.seen.add(S.step); return draw(); }
    if (d.hs) { D.hsApply(R, d.hs); delete R.ds; }   // a style sets its own colours + roof (the game's hsApply)
    if (d.sz) { S.size = d.sz; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => x.slice()); dropUnderHouse(); }
    if (d.c) R[d.c] = d.v; if (d.r) R.r = d.r; if (d.fs) { R.fs = d.fs; R.f = d.fs === 'none' ? [] : fenceCells(); }
    if (d.it) S.item = d.it;
    rebuild(); draw(); });

  // ---------- the plot, the grid of squares, taps ----------
  const N = () => S.N, J0 = () => S.farm ? 0 : 2, J1 = () => S.farm ? 39 : 29, TS = () => S.farm ? 5 : 4;   // a garden square = 4 m (New City) or 5 m (Countryside)
  const TI = () => Math.floor(N() / TS()), TJ = () => Math.floor((J1() - J0() + 1) / TS());
  const tileOf = (i, j) => [Math.floor(i / TS()), Math.floor((j - J0()) / TS())];
  const cellsOf = (a, b) => { const out = []; for (let i = a * TS(); i < (a + 1) * TS(); i++) for (let j = J0() + b * TS(); j < J0() + (b + 1) * TS(); j++) out.push([i, j]); return out; };
  const underHouse = (a, b) => cellsOf(a, b).some(([i, j]) => S.rec.b.some(x => i >= x[0] - 1 && i <= x[2] + 1 && j >= x[1] - 1 && j <= x[3] + 1));
  function fenceCells() { const f = [], n = N(), j0 = J0(), j1 = J1(), gate = [Math.floor(n / 2) - 1, Math.floor(n / 2)];
    for (let i = 0; i < n; i++) { f.push([i, j0]); if (!gate.includes(i)) f.push([i, j1]); } for (let j = j0 + 1; j < j1; j++) f.push([0, j], [n - 1, j]); return f; }
  function tilesToG() { const g = []; S.tiles.forEach((k, key) => { if (k[0] === '+') return; const [a, b] = key.split(',').map(Number), def = itemDef(k), cs = cellsOf(a, b);
      if (def && def[3] === 'fill') cs.forEach(([i, j]) => g.push([k, i, j]));
      else if (def && def[4] === 2) g.push([k, (a + 1) * TS(), J0() + (b + 1) * TS()]);   // a 2x2 item sits on the shared corner
      else g.push([k, a * TS() + Math.floor(TS() / 2), J0() + b * TS() + Math.floor(TS() / 2)]); });
    S.full = g.length > 780; S.rec.g = g.slice(0, 780); }
  const itemDef = k => (ITEMS[S.farm ? 'farm' : 'city']).find(x => x[0] === k);
  function gToTiles() { S.tiles = new Map(); (S.rec.g || []).forEach(([k, i, j]) => { const def = itemDef(k); if (!def) return;
      if (def[4] === 2) { const a = Math.round(i / TS()) - 1, b = Math.round((j - J0()) / TS()) - 1; mark2(a, b, k); return; }
      const [a, b] = tileOf(i, j); if (!S.tiles.has(a + ',' + b)) S.tiles.set(a + ',' + b, k); }); }
  function mark2(a, b, k) { S.tiles.set(a + ',' + b, k); [[1, 0], [0, 1], [1, 1]].forEach(([x, y]) => S.tiles.set((a + x) + ',' + (b + y), '+' + a + ',' + b)); }
  function dropUnderHouse() { if (!S.tiles) return; [...S.tiles.keys()].forEach(key => { const [a, b] = key.split(',').map(Number); if (underHouse(a, b)) unplace(a, b); }); tilesToG(); }
  function unplace(a, b) { const k = S.tiles.get(a + ',' + b); if (!k) return; if (k[0] === '+') { const [x, y] = k.slice(1).split(',').map(Number); return unplace(x, y); }
    S.tiles.delete(a + ',' + b); if ((itemDef(k) || [])[4] === 2) [[1, 0], [0, 1], [1, 1]].forEach(([x, y]) => S.tiles.delete((a + x) + ',' + (b + y))); }
  function tapTile(a, b) { if (a < 0 || b < 0 || a >= TI() || b >= TJ()) return;
    if (S.tiles.has(a + ',' + b)) { unplace(a, b); tilesToG(); rebuild(); draw(); return; }
    if (underHouse(a, b)) { M.toast && M.toast('That square is under your house'); return; }
    const def = itemDef(S.item); if (!def) return;
    if (def[4] === 2) { if (a + 1 >= TI() || b + 1 >= TJ() || [[1, 0], [0, 1], [1, 1]].some(([x, y]) => S.tiles.has((a + x) + ',' + (b + y)) || underHouse(a + x, b + y))) { M.toast && M.toast('A ' + def[2].toLowerCase() + ' needs 2 × 2 free squares'); return; } mark2(a, b, S.item); }
    else S.tiles.set(a + ',' + b, S.item);
    tilesToG(); rebuild(); draw(); }
  // the plot grid: white lines + a soft shade on the squares under the house (garden step only)
  let gridG = null; function showGrid(on) { if (gridG) { S.grp.remove(gridG); gridG.traverse(o => o.geometry && o.geometry.dispose()); gridG = null; } if (!on) { M.kick(); return; }
    gridG = new T.Group(); const H = N() / 2, P = [], y = 0.55, ts = TS(), j0 = J0() - H, x1 = TI() * ts - H, z1 = j0 + TJ() * ts;
    for (let a = 0; a <= TI(); a++) P.push(-H + a * ts, y, j0, -H + a * ts, y, z1); for (let b = 0; b <= TJ(); b++) P.push(-H, y, j0 + b * ts, x1, y, j0 + b * ts);
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); gridG.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 })));
    const sh = []; for (let a = 0; a < TI(); a++) for (let b = 0; b < TJ(); b++) if (underHouse(a, b)) { const x0 = -H + a * ts, z0 = j0 + b * ts; sh.push(x0, y - .02, z0, x0, y - .02, z0 + ts, x0 + ts, y - .02, z0, x0 + ts, y - .02, z0, x0, y - .02, z0 + ts, x0 + ts, y - .02, z0 + ts); }
    if (sh.length) { const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sh, 3)); gridG.add(new T.Mesh(sg, new T.MeshBasicMaterial({ color: 0x2b2420, transparent: true, opacity: .18, depthWrite: false }))); }
    S.grp.add(gridG); M.kick(); }
  // taps on the map while the garden step is open go to the grid (the map's own taps are stopped)
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), -0.5), hit = new T.Vector3(); let down = null;
  const cv = M.renderer.domElement;
  cv.addEventListener('pointerdown', e => { if (S.on) down = [e.clientX, e.clientY, performance.now()]; }, true);
  cv.addEventListener('pointerup', e => { if (!S.on) return; e.stopImmediatePropagation(); if (!down || STEPS[S.step][0] !== 'garden') { down = null; return; }
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 9 || performance.now() - down[2] > 600; down = null; if (moved) return;
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); if (!ray.ray.intersectPlane(plane, hit)) return;
    const q = S.q, dx = hit.x - q.x, dz = hit.z - q.z, c = Math.cos(q.ry), sn = Math.sin(q.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c, H = N() / 2;
    const i = Math.floor(lx + H), j = Math.floor(lz + H); if (i < 0 || i >= N() || j < J0() || j > J1()) return; const [a, b] = tileOf(i, j); tapTile(a, b); }, true);

  // ---------- the house on the plot ----------
  function rebuild() { if (S.house) { S.grp.remove(S.house); S.house.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    S.house = D.mesh(S.rec, 1); S.house.position.y = 0.32; S.grp.add(S.house); M.kick(); }
  function fresh() { const R = { v: 1, n: S.N, st: S.farm ? 'farm' : 'city', b: SIZES[S.farm ? 'farm' : 'city'].medium.map(x => x.slice()), r: 'gable', wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', fs: 'white', f: [], g: [] };
    if (S.farm) { R.wc = '#f7f5ef'; R.rc = '#b5543a'; R.dc = '#47684a'; R.fs = 'wood'; } else D.hsApply(R, 'suburb');   // 16 Dec (Dev): a bright farmhouse, not a dark one
    R.f = fenceCells.call(null); return R; }
  function open(q, saved) { if (S.on) close(true); S.done = false; const farm = !/^NC/.test(q.id); Object.assign(S, { on: true, q, farm, N: farm ? 40 : 32, step: 0, seen: new Set([0]), item: farm ? 'cow' : 'tree', busy: false, full: false, size: 'medium',
      where: (farm ? (q.farm ? 'Countryside farm' : (q.town || 'Countryside')) : 'New City · ' + (q.district || '')) + ' · plot ' + (farm ? q.id : q.id.slice(2)) });
    S.rec = saved && Array.isArray(saved.b) ? JSON.parse(JSON.stringify(saved)) : fresh(); S.rec.n = S.N; if (!S.rec.f) S.rec.f = [];
    S.size = S.rec.b.length > 1 ? 'large' : (S.rec.b[0][4] > 1 ? 'medium' : 'small'); gToTiles();
    if (window.DH3) DH3.drop(q.id); S.grp = new T.Group(); S.grp.position.set(q.x, 0, q.z); S.grp.rotation.y = q.ry; M.scene.add(S.grp); rebuild();
    // fly in: from the front gate, a bit above; the plot sits in the top half (the tray covers the bottom)
    const c = Math.cos(q.ry), sn = Math.sin(q.ry), fx = sn, fz = c, k = farm ? 1.2 : 1;   // the plot's front (local +z) in the world
    M.flyTo(new T.Vector3(q.x + fx * 17 * k, 2, q.z + fz * 17 * k), new T.Vector3(fx * 42 * k, 74 * k, fz * 42 * k), 1100);
    if (M.hideCard) M.hideCard(); tr.hidden = false; draw(); }
  function close(quiet) { const id = S.q && S.q.id; S.on = false; S.done = false; tr.hidden = true; showGrid(false); if (S.grp) { M.scene.remove(S.grp); S.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); S.grp = null; S.house = null; } if (id && M.closed) M.closed(id); if (!quiet) M.kick(); }
  function save() { if (S.busy) return; const se = M.session(); if (!se) { M.toast && M.toast('Log in first, then save your home'); return; } S.busy = true; draw();
    const R = Object.assign({}, S.rec, { t0: Math.floor(Date.now() / 1000) * 1000 + (R0 => R0.hs ? 700 + D.HSTYLES.findIndex(h => h[0] === R0.hs) : 0)(S.rec) });   // the game reads the style from t0's last digits too
    M.api({ action: 'land_build', token: se.token, plot: S.q.id, rec: R }).then(r => { S.busy = false;
      if (r && r.ok) { if (M.saved) M.saved(S.q.id, r.rec || R); S.done = true; showGrid(false); drawDone(); }
      else { draw(); M.toast && M.toast(r && r.msg ? r.msg : 'Could not save, try again in a minute'); } }).catch(() => { S.busy = false; draw(); M.toast && M.toast('No internet right now, try again'); }); }
  // ---------- after Save: share a story picture of the home (16 Dec, Dev) ----------
  function drawDone() { tr.innerHTML = `<div class="hd"><b>🏡 Saved!</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div>
      <p class="q" style="margin:10px 0 12px;font-size:14px;color:#2b2420">Everyone can see your Dream Home on the map now.</p>
      <div class="ft"><button class="b" data-a="close">Done</button><button class="s" data-a="share">📸 Share my home</button></div>`; }
  tr.addEventListener('click', e => { const b = e.target.closest('[data-a=share]'); if (b && S.done) sharePic(); }, true);
  const STYLE_NAME = { suburb: 'Suburban', spanish: 'Spanish', modern: 'Modern' };
  function snap() {   // the home from a 3/4 angle, square, straight from the map's own picture
    const cam = M.camera, ctl = M.controls, q = S.q, c = Math.cos(q.ry), sn = Math.sin(q.ry), k = S.farm ? 1.25 : 1, L = (a, b) => [q.x + a * c + b * sn, q.z - a * sn + b * c];
    const keepP = cam.position.clone(), keepT = ctl.target.clone(), [px, pz] = L(-20 * k, 30 * k), [tx, tz] = L(0, 2);
    cam.position.set(px, 24 * k, pz); ctl.target.set(tx, 3, tz); cam.lookAt(ctl.target); cam.updateMatrixWorld();
    M.renderer.render(M.scene, cam); const src = M.renderer.domElement, side = Math.min(src.width, src.height * 0.8), out = document.createElement('canvas'); out.width = out.height = 900;
    out.getContext('2d').drawImage(src, (src.width - side) / 2, (src.height - side) / 2 - src.height * 0.06, side, side, 0, 0, 900, 900);
    cam.position.copy(keepP); ctl.target.copy(keepT); cam.lookAt(keepT); M.kick(); return out; }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  function storyCard() { const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), se = M.session(), who = se ? se.user : '';
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ffe7c2'); bg.addColorStop(0.55, '#fbeedd'); bg.addColorStop(1, '#cfe3b4'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.35)'; [[170, 170, 90], [880, 260, 120], [760, 1700, 160]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    g.textAlign = 'center'; g.fillStyle = '#2b2420'; g.font = '700 92px Lora, Georgia, serif'; g.fillText('My Dream Home', W / 2, 250); g.font = 'italic 600 60px Lora, Georgia, serif'; g.fillStyle = '#b5543a'; g.fillText('in Vinland', W / 2, 335);
    const pic = snap(); g.save(); g.shadowColor = 'rgba(60,40,20,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 18; rr(g, 90, 420, 900, 900, 48); g.fillStyle = '#fff'; g.fill(); g.restore();
    g.save(); rr(g, 110, 440, 860, 860, 36); g.clip(); g.drawImage(pic, 110, 440, 860, 860); g.restore();
    g.fillStyle = '#2b2420'; g.font = '800 72px Poppins, system-ui, sans-serif'; g.fillText('@' + who, W / 2, 1460);
    g.fillStyle = '#6b5a3a'; g.font = '600 40px Poppins, system-ui, sans-serif'; g.fillText((S.farm ? 'Farmhouse' : (STYLE_NAME[S.rec.hs] || 'Home')) + ' · ' + S.where.replace(/ · plot .*$/, ''), W / 2, 1530);
    rr(g, 240, 1630, 600, 120, 60); g.fillStyle = '#ffcb3d'; g.fill(); g.fillStyle = '#2b2420'; g.font = '800 46px Poppins, system-ui, sans-serif'; g.fillText('Build yours · link in bio', W / 2, 1707);
    g.fillStyle = '#b5543a'; g.font = '700 40px Lora, Georgia, serif'; g.fillText('@buildacountry', W / 2, 1820); return c; }
  function sharePic() { let c; try { c = storyCard(); } catch (e) { M.toast && M.toast('Could not make the picture, try again'); return; }
    const url = c.toDataURL('image/jpeg', 0.9), name = 'my-vinland-dream-home.jpg', md = document.createElement('div'); md.className = 'dhShare';
    md.innerHTML = `<div class="dsb"><img src="${url}" alt="My Dream Home in Vinland"><div class="ft"><button class="b" data-z="save">⬇️ Save image</button><button class="s" data-z="share" hidden>📤 Share</button></div><button class="x" data-z="close" aria-label="Close">✕</button></div>`;
    document.body.appendChild(md); const shb = md.querySelector('[data-z=share]');
    c.toBlob(b => { try { const f = new File([b], name, { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { shb.hidden = false; shb.onclick = () => navigator.share({ files: [f], title: 'My Dream Home in Vinland' }).catch(() => {}); } } catch (e) {} }, 'image/jpeg', 0.9);
    md.addEventListener('click', e => { const z = e.target.dataset && e.target.dataset.z; if (z === 'close' || e.target === md) md.remove(); if (z === 'save') { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); } }); }
  css.textContent += `.dhShare{position:fixed;inset:0;z-index:95;background:rgba(20,16,12,.6);display:grid;place-items:center}.dhShare .dsb{position:relative;width:min(340px,88vw);background:#fffaf0;border-radius:22px;padding:12px;font:500 14px Poppins,system-ui}
    .dhShare img{display:block;width:100%;border-radius:14px}.dhShare .ft{display:flex;gap:8px;margin-top:10px}.dhShare .ft button{flex:1;min-height:48px;border-radius:16px;border:0;font:800 15px Poppins,system-ui}.dhShare .ft .b{background:#efe6d2}.dhShare .ft .s{background:#ffcb3d;box-shadow:0 4px 0 #c99012}
    .dhShare .x{position:absolute;top:-14px;right:-10px;width:38px;height:38px;border-radius:50%;border:0;background:#2b2420;color:#fff;font-size:17px}`;
  window.VDH = { open, close, state: S, tapTile };   // tapTile: also used by the preview screenshots
})();
