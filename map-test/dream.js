/* Vinland · DREAM HOME IN PLACE · TEST MAP ONLY (/map-test/). 16 Dec first version; 17 Dec garden + fence upgrade (Dev).
   Tap your own plot → "Build your Dream Home" → the camera flies in.
   Steps 1-4 (Style, Size, Colours, Roof): the card tray. Steps 5-6 (Garden, Fence): a slim tray (max ~22% of the screen), the camera top-down ~60° with a turn button.
   GARDEN: 1 m grid, real footprints (garden.js). Pick an item → tap the plot → a ghost shows (green = fits, red = blocked + why) with a soft dot grid round it;
   tap the same spot again or ✓ to place. Pool / pond / fields / path: tap the start, then the end (they stretch). Tap a placed item → Move · Turn · Remove. Undo (20 steps).
   HOUSE: long-press it and slide to move it (1 m steps, inside the fence, at least 3 m of front garden, 1 m clear of garden items; the gate follows the door).
   Tap-only for items, so nothing fights the camera. Garden limit 80 (New City) / 120 (Countryside). "Start me off": ready gardens, fully editable.
   Saves with land_build (the v1 record the server keeps). Each plot has its own design. Free in version 1. */
(function () {
  'use strict';
  const M = window.VMAP, T = window.THREE, D = window.VDREAM, G = window.VGARDEN; if (!M || !T || !D || !G) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STEPS = [['style', 'Style'], ['size', 'Size'], ['color', 'Colours'], ['roof', 'Roof'], ['garden', 'Garden'], ['fence', 'Fence']];
  const SLIM = st => st === 'garden' || st === 'fence';
  const CITY_STYLES = [['suburb', 'Suburban', '🏡'], ['spanish', 'Spanish', '🏠'], ['modern', 'Modern', '🏢']];
  const SIZES = { city: { small: [[11, 6, 21, 13, 1, 0]], medium: [[9, 5, 23, 14, 2, 0]], large: [[7, 5, 22, 15, 2, 0], [23, 9, 28, 15, 1, 3]] },
    farm: { small: [[15, 6, 25, 14, 1, 0]], medium: [[13, 6, 27, 16, 2, 0]], large: [[11, 5, 28, 17, 2, 0], [29, 9, 34, 17, 1, 0]] } };
  const SIZE_NAMES = [['small', 'Small', '1 floor'], ['medium', 'Medium', '2 floors'], ['large', 'Large', '2 floors + garage']];
  const ROOFS = [['gable', 'Gable'], ['hip', 'Hip'], ['flat', 'Flat']];
  const FENCES = [['stone', 'Stone', '#b8b2a6'], ['white', 'White', '#f6f3ea'], ['wood', 'Wood', '#9a6b43'], ['hedge', 'Hedge', '#4f7d3e'], ['none', 'None', '']];
  const PAL = { wc: ['#f7f5ef', '#f3e6c4', '#c9dcef', '#cfe8d8', '#f2cfd4', '#f6e08a', '#c9c9c4', '#b5523a', '#e9d3ae', '#b9c7a3', '#d9d2ea', '#d8874f'],
    rc: ['#c8603f', '#b5543a', '#8a3b2a', '#d9a441', '#5b5f66', '#3a3a3a', '#3f6f8f', '#47684a', '#8a5a3a', '#7a5a9c'],
    dc: ['#47684a', '#3f5866', '#b5543a', '#c9922e', '#7a4f34', '#f6f3ea', '#2b2b2b', '#8fb7c9', '#e86f8a', '#2e9c8a'] };
  const S = { on: false };

  // ================= the trays =================
  const css = document.createElement('style'); css.textContent = `
  #dhT{position:fixed;left:0;right:0;bottom:0;z-index:80;background:#fffaf0;border-radius:22px 22px 0 0;box-shadow:0 -8px 28px rgba(0,0,0,.22);font:500 14px Poppins,system-ui,sans-serif;color:#2b2420;padding:10px 14px calc(env(safe-area-inset-bottom,0px) + 12px);max-height:46vh;display:flex;flex-direction:column}
  #dhT[hidden]{display:none}#dhT .hd{display:flex;align-items:center;gap:8px}#dhT .hd b{font:800 17px Poppins,system-ui}#dhT .hd small{flex:1;color:#7a6a58;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #dhT .x{border:0;background:#efe6d2;width:36px;height:36px;border-radius:50%;font-size:17px;flex:none}
  #dhT .st{display:flex;gap:6px;overflow-x:auto;margin:8px -14px 6px;padding:0 34px 0 14px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 80%,transparent);mask-image:linear-gradient(90deg,#000 80%,transparent)}#dhT .st::-webkit-scrollbar{display:none}
  #dhT .st button{flex:none;border:0;border-radius:20px;padding:7px 12px;background:#f1e8d6;font:700 12.5px Poppins,system-ui;color:#6b5a3a}#dhT .st button.on{background:#2b2420;color:#fff}#dhT .st button.dn{background:#dcefe5;color:#1f6b55}
  #dhT .bd{overflow-y:auto;flex:1;min-height:92px;padding:2px 0 8px}#dhT .q{font:700 13px Poppins,system-ui;color:#7a6a58;margin:2px 0 8px}
  #dhT .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#dhT .cd{border:2px solid #eadfca;background:#fff;border-radius:16px;padding:10px 6px;text-align:center;font:700 13px Poppins,system-ui;color:#2b2420}
  #dhT .cd.on{border-color:#e0a91c;background:#fff6d8;box-shadow:0 0 0 2px rgba(224,169,28,.25)}#dhT .cd i{display:block;font-style:normal;font-size:28px;line-height:1.2}#dhT .cd small{display:block;font:600 11px Poppins,system-ui;color:#7a6a58;margin-top:2px}
  #dhT .sw{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}#dhT .sw button{width:38px;height:38px;border-radius:50%;border:2px solid rgba(0,0,0,.12)}#dhT .sw button.on{box-shadow:0 0 0 3px #fffaf0,0 0 0 5px #2b2420}
  #dhT .ft{display:flex;gap:8px;padding-top:6px}#dhT .ft button{flex:1;min-height:48px;border-radius:16px;border:0;font:800 15px Poppins,system-ui}
  #dhT .ft .b{background:#efe6d2;color:#2b2420;flex:.7}#dhT .ft .n{background:#2e9c8a;color:#fff;box-shadow:0 4px 0 #1f6b5d}#dhT .ft .s{background:#ffcb3d;color:#2b2420;box-shadow:0 4px 0 #c99012}
  #dhT.slim{max-height:22vh;padding:8px 12px calc(env(safe-area-inset-bottom,0px) + 8px);border-radius:18px 18px 0 0}
  #dhT .sl1{display:flex;align-items:center;gap:6px}#dhT .tab{border:0;border-radius:14px;padding:6px 10px;background:#f1e8d6;font:800 12.5px Poppins,system-ui;color:#6b5a3a}#dhT .tab.on{background:#2b2420;color:#fff}
  #dhT .cnt{flex:1;text-align:center;font:800 12.5px Poppins,system-ui;color:#2e7a68;white-space:nowrap}#dhT .ib{border:0;background:#efe6d2;min-width:38px;height:36px;border-radius:12px;font:800 15px Poppins,system-ui;color:#2b2420;padding:0 8px}#dhT .ib:disabled{opacity:.35}
  #dhT .dn2{border:0;height:36px;border-radius:12px;padding:0 12px;background:#2e9c8a;color:#fff;font:800 13.5px Poppins,system-ui}
  #dhT .row{display:flex;gap:7px;overflow-x:auto;margin:8px -12px 0;padding:0 34px 2px 12px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 80%,transparent);mask-image:linear-gradient(90deg,#000 80%,transparent)}#dhT .row::-webkit-scrollbar{display:none}
  #dhT .row button{flex:none;width:58px;height:58px;border:2px solid #eadfca;background:#fff;border-radius:14px;font:700 10.5px Poppins,system-ui;color:#2b2420;padding:2px}#dhT .row button i{display:block;font-style:normal;font-size:22px;line-height:1.25}
  #dhT .row button.on{border-color:#e0a91c;background:#fff6d8}#dhT .row button.so{width:auto;padding:0 12px;background:#fff6d8;border-color:#f0c77a;font-size:11.5px}
  #dhBar{position:fixed;left:50%;transform:translateX(-50%);z-index:81;display:flex;gap:8px;align-items:center;background:#2b2420;color:#fff;border-radius:22px;padding:6px 6px 6px 14px;font:700 13px Poppins,system-ui;box-shadow:0 6px 18px rgba(0,0,0,.25);white-space:nowrap}
  #dhBar[hidden]{display:none}#dhBar button{border:0;border-radius:16px;height:34px;padding:0 12px;font:800 13px Poppins,system-ui}#dhBar .ok{background:#2e9c8a;color:#fff}#dhBar .no{background:rgba(255,255,255,.16);color:#fff;width:34px;padding:0}
  #dhChip{position:fixed;z-index:82;transform:translate(-50%,-115%);display:flex;gap:4px;background:#fffaf0;border-radius:18px;padding:5px;box-shadow:0 6px 20px rgba(0,0,0,.28);font:700 13px Poppins,system-ui}
  #dhChip[hidden]{display:none}#dhChip button{border:0;border-radius:13px;height:38px;padding:0 12px;background:#f1e8d6;font:800 13px Poppins,system-ui;color:#2b2420}#dhChip .rm{background:#fde3dd;color:#b23a26}#dhChip .cx{background:transparent;width:30px;padding:0}
  #dhChip:after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-7px;border:7px solid transparent;border-bottom:0;border-top-color:#fffaf0}
  #dhPick{position:fixed;left:12px;right:12px;z-index:83;background:#fffaf0;border-radius:20px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:700 14px Poppins,system-ui}#dhPick[hidden]{display:none}
  #dhPick .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}#dhPick .cd{border:2px solid #eadfca;background:#fff;border-radius:14px;padding:10px 4px;text-align:center;font:700 12.5px Poppins,system-ui}#dhPick .cd i{display:block;font-style:normal;font-size:26px}
  #dhRoof{width:46px;height:30px;display:block;margin:0 auto 2px}body.dh-on > *:not(#scene):not(#vtoast):not(#dhT):not(#dhBar):not(#dhChip):not(#dhPick):not(#dhBack):not(.dhShare):not(script):not(style){visibility:hidden!important}body.dh-on #labels{display:none!important}
  #dhBack{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;z-index:84;border:0;border-radius:18px;height:38px;padding:0 14px;background:rgba(255,250,240,.95);box-shadow:0 3px 10px rgba(0,0,0,.2);font:800 14px Poppins,system-ui;color:#2b2420}#dhBack[hidden]{display:none}
  #dhChip.below{transform:translate(-50%,18px)}#dhChip.below:after{bottom:auto;top:-7px;border-top:0;border-bottom:7px solid #fffaf0}`;
  document.head.appendChild(css);
  const mk = (id, tag) => { const e = document.createElement(tag || 'div'); e.id = id; e.hidden = true; document.body.appendChild(e); return e; };
  const tr = mk('dhT'), bar = mk('dhBar'), chip = mk('dhChip'), pick = mk('dhPick'), back = mk('dhBack', 'button'); back.textContent = '← Back';
  back.addEventListener('click', () => { if (S.dirty && !S.sure) { S.sure = 1; toast('Not saved yet. Tap Back again to leave without saving'); setTimeout(() => { S.sure = 0; }, 3500); return; } close(); });
  const roofSvg = k => `<svg id="dhRoof" viewBox="0 0 46 30"><rect x="9" y="15" width="28" height="13" fill="#f3e3c8" stroke="#2b2420" stroke-width="1.5"/>${k === 'gable' ? '<path d="M6 16 L23 3 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : k === 'hip' ? '<path d="M6 16 L16 5 L30 5 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : '<rect x="7" y="11" width="32" height="5" fill="#3a3a3a" stroke="#2b2420" stroke-width="1.5"/>'}</svg>`;
  const sizeSvg = k => { const r = k === 'small' ? [16, 14, 14, 12] : k === 'medium' ? [12, 11, 22, 16] : [9, 10, 22, 18]; return `<svg viewBox="0 0 46 34" width="46" height="34"><rect x="1" y="1" width="44" height="32" rx="3" fill="#cfe3b4" stroke="#8aa86a"/><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="#c0603c" stroke="#2b2420" stroke-width="1.2"/>${k === 'large' ? '<rect x="32" y="16" width="7" height="12" fill="#8d8a85" stroke="#2b2420" stroke-width="1.2"/>' : ''}</svg>`; };
  const toast = m => M.toast && M.toast(m, 2400);

  function draw() { if (!S.on) return; const R = S.rec, st = STEPS[S.step] ? STEPS[S.step][0] : 'save';
    tr.classList.toggle('slim', SLIM(st)); chip.hidden = true; if (S.grp) ring(null); if (st !== 'garden') clearGhost();
    if (SLIM(st)) return drawSlim(st);
    const chips = STEPS.map(([k, n], i) => `<button data-s="${i}" class="${i === S.step ? 'on' : S.seen.has(i) ? 'dn' : ''}">${i + 1} ${n}</button>`).join('');
    let body = '';
    if (st === 'style') body = S.farm ? `<p class="q">Your Countryside home is a farmhouse. Pick its colours in step 3.</p><div class="cards"><div class="cd on"><i>🏡</i>Farmhouse<small>wood and brick</small></div></div>`
      : `<p class="q">Pick a style</p><div class="cards">${CITY_STYLES.map(([k, n, e]) => `<button class="cd${R.hs === k ? ' on' : ''}" data-hs="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    else if (st === 'size') body = `<p class="q">How big? <span style="font-weight:600">Long-press the house to move it.</span></p><div class="cards">${SIZE_NAMES.map(([k, n, s]) => `<button class="cd${S.size === k ? ' on' : ''}" data-sz="${k}"><i>${sizeSvg(k)}</i>${n}<small>${s}</small></button>`).join('')}</div>`;
    else if (st === 'color') { const row = (lab, key) => `<p class="q">${lab}</p><div class="sw">${PAL[key].map(c => `<button data-c="${key}" data-v="${c}" class="${R[key] === c ? 'on' : ''}" style="background:${c}" aria-label="${lab} ${c}"></button>`).join('')}</div>`; body = row('Walls', 'wc') + row('Roof', 'rc') + row('Door', 'dc'); }
    else if (st === 'roof') body = `<p class="q">Roof shape</p><div class="cards">${ROOFS.map(([k, n]) => `<button class="cd${R.r === k ? ' on' : ''}" data-r="${k}">${roofSvg(k)}${n}</button>`).join('')}</div>`;
    else body = `<p class="q" style="font-size:14px;color:#2b2420">Your Dream Home is ready: ${S.items.length} garden item${S.items.length === 1 ? '' : 's'}${R.fs !== 'none' ? ', a ' + R.fs + ' fence' : ''}.</p>`;
    tr.innerHTML = `<div class="hd"><b>🏡 Dream Home</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div>${st === 'save' ? '' : `<div class="st">${chips}</div>`}<div class="bd">${body}</div>
      <div class="ft">${S.step ? '<button class="b" data-a="back">‹ Back</button>' : ''}${st === 'save' ? `<button class="s" data-a="save">${S.busy ? 'Saving…' : '✓ Save my home'}</button>` : '<button class="n" data-a="next">Next ›</button>'}</div>`;
    { const on = tr.querySelector('.st .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    camFor(st); }
  function drawSlim(st) { const L = G.LIST[S.farm ? 'farm' : 'city'], max = G.MAX[S.farm ? 'farm' : 'city'];
    const row = st === 'garden' ? `<button class="so" data-a="starter">✨ Start me off</button>${L.map(k => { const d = G.DEF[k]; return `<button data-it="${k}" class="${S.sel === k ? 'on' : ''}"><i>${d[3]}</i>${d[4]}</button>`; }).join('')}`
      : FENCES.map(([k, n, c]) => `<button data-fs="${k}" class="${S.rec.fs === k ? 'on' : ''}"><i>${c ? `<span style="display:inline-block;width:30px;height:13px;border-radius:3px;background:${c};border:1.5px solid #2b2420;margin:5px 0 3px"></span>` : '🚫'}</i>${n}</button>`).join('');
    tr.innerHTML = `<div class="sl1"><button class="tab${st === 'garden' ? ' on' : ''}" data-s="4">🌳 Garden</button><button class="tab${st === 'fence' ? ' on' : ''}" data-s="5">Fence</button>
      <span class="cnt">${st === 'garden' ? `Garden ${S.items.length}/${max}` : ''}</span><button class="ib" data-a="undo" aria-label="Undo" ${S.undo.length ? '' : 'disabled'}>↶</button><button class="ib" data-a="turnview" aria-label="Turn the view">⟳</button><button class="dn2" data-a="done">Done</button></div><div class="row">${row}</div>`;
    camFor(st); placeBar(); }
  tr.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; const R = S.rec, d = b.dataset;
    if (d.a === 'close') return close(); if (S.done || d.a === 'share') return;
    if (d.a === 'next') { S.step++; S.seen.add(S.step); return draw(); } if (d.a === 'back') { S.step = S.step === 6 ? 4 : S.step - 1; return draw(); } if (d.a === 'save') return save();
    if (d.a === 'done') { S.step = 6; return draw(); } if (d.a === 'undo') return undo(); if (d.a === 'turnview') { S.az = (S.az + 1) % 4; S.camKey = ''; return camFor(STEPS[S.step][0]); }
    if (d.a === 'starter') return openStarter();
    if (d.s) { S.step = +d.s; S.seen.add(S.step); return draw(); }
    if (d.hs) { D.hsApply(R, d.hs); delete R.ds; }
    if (d.sz) { snapshot(); S.size = d.sz; const dx = S.houseShift || [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => [x[0] + dx[0], x[1] + dx[1], x[2] + dx[0], x[3] + dx[1], x[4], x[5]]); if (!houseOK(R.b, true)) { S.houseShift = [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => x.slice()); } dropBlocked(); refence(); }
    if (d.c) R[d.c] = d.v; if (d.r) R.r = d.r; if (d.fs) { snapshot(); R.fs = d.fs; refence(); }
    if (d.it) { S.sel = S.sel === d.it ? null : d.it; clearGhost(); }
    rebuild(); draw(); });

  // ================= the plot grid (1 m), rules =================
  const N = () => S.N, J0 = () => S.farm ? 0 : 2, J1 = () => S.farm ? 39 : 29;   // fence rows; the garden is inside them
  const inside = (i, j) => i >= 1 && i <= N() - 2 && j >= J0() + 1 && j <= J1() - 1;
  const houseCells = b => { const s = new Set(); b.forEach(x => { for (let i = x[0]; i <= x[2]; i++) for (let j = x[1]; j <= x[3]; j++) s.add(i + ',' + j); }); return s; };   // blocks include their last row and column (like the renderer)
  const door = () => { const x = S.rec.b[0]; return [Math.floor((x[0] + x[2] + 1) / 2), x[3] + 1]; };   // the door: middle of the main block's front wall
  function doorPath() { const [di, dj] = door(), s = new Set(); for (let j = dj; j <= J1(); j++) { s.add((di - 1) + ',' + j); s.add(di + ',' + j); } return s; }   // 2 m wide, door → gate, kept clear
  function near(set, i, j) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (set.has((i + a) + ',' + (j + b))) return true; return false; }
  function occupied(skip) { const m = new Map(); S.items.forEach((it, n) => { if (n !== skip) G.cellsOf(it).forEach(([i, j]) => m.set(i + ',' + j, n)); }); return m; }
  function why(it, skip) {   // '' = it fits
    const hc = houseCells(S.rec.b), dp = doorPath(), occ = occupied(skip), cells = G.cellsOf(it), max = G.MAX[S.farm ? 'farm' : 'city'];
    if (skip === undefined && S.items.length >= max) return `Your garden is full (${max} items)`;
    for (const [i, j] of cells) { if (!inside(i, j)) return 'Too close to the fence'; if (near(hc, i, j)) return 'Keep 1 m clear round the house'; if (it.k !== 'path' && dp.has(i + ',' + j)) return 'That is the path to your door'; if (occ.has(i + ',' + j)) return 'Something is already there'; }
    return ''; }
  function houseOK(b, ignoreItems) { const hc = houseCells(b); for (const k of hc) { const [i, j] = k.split(',').map(Number); if (i < 2 || i > N() - 3 || j < J0() + 2 || j > J1() - 4) return false; }   // inside the fence + 1 m, at least 3 m of front garden
    if (ignoreItems) return true; const occ = occupied(); for (const k of occ.keys()) { const [i, j] = k.split(',').map(Number); if (near(hc, i, j)) return false; } return true; }
  function refence() { const R = S.rec; if (R.fs === 'none') { R.f = []; return; } const f = [], n = N(), [di] = door(), gate = [di - 1, di];   // the gate follows the door
    for (let i = 0; i < n; i++) { f.push([i, J0()]); if (!gate.includes(i)) f.push([i, J1()]); } for (let j = J0() + 1; j < J1(); j++) f.push([0, j], [n - 1, j]); R.f = f; }
  function dropBlocked() { const all = S.items; S.items = []; all.forEach(it => { if (!why(it, -1)) S.items.push(it); }); if (S.items.length < all.length) toast((all.length - S.items.length) + ' garden item(s) were in the way and came off'); }
  function snapshot() { S.undo.push(JSON.stringify({ items: S.items, b: S.rec.b, fs: S.rec.fs, sh: S.houseShift, size: S.size })); if (S.undo.length > 20) S.undo.shift(); }
  function undo() { const u = S.undo.pop(); if (!u) return; const o = JSON.parse(u); S.items = o.items; S.rec.b = o.b; S.rec.fs = o.fs; S.houseShift = o.sh; S.size = o.size; refence(); clearGhost(); rebuild(); draw(); }

  // ================= ghost, dot grid, placing =================
  const okMat = new T.MeshBasicMaterial({ color: 0x3fbf7f, transparent: true, opacity: .55, depthWrite: false }), noMat = new T.MeshBasicMaterial({ color: 0xe5483a, transparent: true, opacity: .55, depthWrite: false });
  let ghostG = null;
  // 16 Dec (Dev: "only OUR plot"): a soft cream veil over everything outside the fence, so the plot stands out (a near-square plot can't fill a tall phone screen both ways).
  function veil(q) { const W = (q.w || N()) / 2 + .3, Dd = (S.farm ? 20 : 14) + .3, R = 600, g = new T.Group(), m = new T.MeshBasicMaterial({ color: 0xfbf3e4, transparent: true, opacity: .72, depthWrite: false });
    [[-R, -R, R, -Dd], [-R, Dd, R, R], [-R, -Dd, -W, Dd], [W, -Dd, R, Dd]].forEach(([x0, z0, x1, z1]) => { const p = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), m); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, .45, (z0 + z1) / 2); p.renderOrder = 5; g.add(p); });
    return g; }
  function clearGhost() { if (ghostG && S.grp) S.grp.remove(ghostG); ghostG = null; S.ghost = null; S.start = null; bar.hidden = true; if (S.grp) M.kick(); }
  function showGhost(it) { if (ghostG) S.grp.remove(ghostG); const bad = why(it, S.moving ? -1 : undefined); S.ghost = { it, bad };
    ghostG = new T.Group(); const m = G.itemMesh(it, N()); m.traverse(o => { if (o.isMesh) o.material = bad ? noMat : okMat; }); m.position.y += .05; ghostG.add(m);
    const H = N() / 2, cells = G.cellsOf(it), fpP = [], dots = [];
    cells.forEach(([i, j]) => { const x = i - H, z = j - H, y = .1; fpP.push(x, y, z, x, y, z + 1, x + 1, y, z, x + 1, y, z, x, y, z + 1, x + 1, y, z + 1); });
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpP, 3)); ghostG.add(new T.Mesh(fg, new T.MeshBasicMaterial({ color: bad ? 0xe5483a : 0x3fbf7f, transparent: true, opacity: .35, depthWrite: false, side: T.DoubleSide })));
    const is = cells.map(c => c[0]), js = cells.map(c => c[1]);   // the soft dot grid: 3 m round the ghost
    for (let i = Math.min(...is) - 3; i <= Math.max(...is) + 4; i++) for (let j = Math.min(...js) - 3; j <= Math.max(...js) + 4; j++) if (i >= 0 && i <= N() && j >= J0() && j <= J1() + 1) dots.push(i - H, .14, j - H);
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dots, 3)); ghostG.add(new T.Points(dg, new T.PointsMaterial({ color: 0xffffff, size: 4, sizeAttenuation: false, transparent: true, opacity: .85 })));
    ghostG.position.y = 0.32; S.grp.add(ghostG); M.kick(); placeBar(); if (bad) toast(bad); }
  function placeBar() { const st = STEPS[S.step] && STEPS[S.step][0]; if (st !== 'garden' || (!S.ghost && !S.start)) { bar.hidden = true; return; }
    const r = tr.getBoundingClientRect(); bar.style.bottom = (innerHeight - r.top + 10) + 'px';
    bar.innerHTML = S.start && !S.ghost ? `<span>Now tap where it ends</span><button class="no" data-b="x" aria-label="Cancel">✕</button>` : `<span>${S.ghost.bad ? '⛔ ' + esc(S.ghost.bad) : 'Tap again or'}</span>${S.ghost.bad ? '' : '<button class="ok" data-b="ok">✓ Place</button>'}<button class="no" data-b="x" aria-label="Cancel">✕</button>`; bar.hidden = false; }
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b === 'ok') place(); else { if (S.moving) { S.items.splice(S.moving.n, 0, S.moving.it); S.undo.pop(); S.moving = null; } clearGhost(); rebuild(); draw(); } });
  function place() { if (!S.ghost || S.ghost.bad) return; if (!S.moving) snapshot(); S.items.push(S.ghost.it); S.moving = null; clearGhost(); rebuild(); draw(); }
  function stretchRect(k, a, b) { const d = G.DEF[k], lo = [Math.min(...d[5]), Math.max(...d[5])], hi = [Math.min(...d[6]), Math.max(...d[6])];
    let w = Math.abs(b[0] - a[0]) + 1, dd = Math.abs(b[1] - a[1]) + 1; const wide = w >= dd;   // turned either way: a pool is 2 x 3 to 6 x 4
    w = Math.min(Math.max(w, wide ? lo[1] : lo[0]), wide ? hi[1] : hi[0]); dd = Math.min(Math.max(dd, wide ? lo[0] : lo[1]), wide ? hi[0] : hi[1]);
    return { k, i: b[0] >= a[0] ? a[0] : a[0] - w + 1, j: b[1] >= a[1] ? a[1] : a[1] - dd + 1, w, d: dd }; }
  function pathCells(a, b) {   // a soft curve from a to b, 1 m wide, on the grid (an S along the longer side)
    const out = [], seen = new Set(), dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dz)) * 3 + 1, alongX = Math.abs(dx) >= Math.abs(dz);
    for (let t = 0; t <= n; t++) { const u = t / n, s = u * u * (3 - 2 * u), x = alongX ? a[0] + dx * u : a[0] + dx * s, z = alongX ? a[1] + dz * s : a[1] + dz * u, c = [Math.round(x), Math.round(z)], key = c.join(',');
      if (!seen.has(key)) { const last = out[out.length - 1]; if (last && last[0] !== c[0] && last[1] !== c[1]) { const fill = [c[0], last[1]], fk = fill.join(','); if (!seen.has(fk)) { seen.add(fk); out.push(fill); } } seen.add(key); out.push(c); } }
    return out.slice(0, 80); }
  function tapGarden(i, j) { const occ = occupied(), hit = occ.get(i + ',' + j);
    if (S.ghost && G.cellsOf(S.ghost.it).some(c => c[0] === i && c[1] === j)) { if (S.ghost.bad) toast(S.ghost.bad); else place(); return; }   // tap again = place
    if (hit !== undefined && !S.ghost && !S.start && !S.moving) return openChip(hit);
    const k = S.moving ? S.moving.it.k : S.sel; if (!k) { if (hit !== undefined) return openChip(hit); toast('Pick something from the row first'); return; }
    const d = G.DEF[k];
    if (d[2] === 'spot') { const t = S.moving ? S.moving.it.turn | 0 : 0, [w, dd] = G.fp({ k, turn: t }); return showGhost({ k, i: i - Math.floor((w - 1) / 2), j: j - Math.floor((dd - 1) / 2), turn: t }); }
    if (S.moving && d[2] === 'stretch') { const it = S.moving.it; return showGhost({ k, i, j, w: it.w, d: it.d }); }
    if (S.moving && d[2] === 'line') { const it = S.moving.it, di = i - it.cells[0][0], dj = j - it.cells[0][1]; return showGhost({ k, cells: it.cells.map(c => [c[0] + di, c[1] + dj]), i, j }); }
    if (!S.start || S.ghost) { if (ghostG) S.grp.remove(ghostG); ghostG = null; S.ghost = null; S.start = [i, j]; placeBar(); return; }   // stretch: first tap = the start
    const a = S.start; showGhost(d[2] === 'line' ? { k, cells: pathCells(a, [i, j]), i: Math.min(a[0], i), j: Math.min(a[1], j) } : stretchRect(k, a, [i, j])); }

  // ================= the Move · Turn · Remove chip =================
  const TURNS = it => { const d = G.DEF[it.k]; return d[2] === 'stretch' ? it.w !== it.d : d[2] === 'spot' && (d[0] !== d[1] || /barn|fountain|silo|cow|sheep|horse|pig|chicken|lamp/.test(it.k)); };
  function openChip(n) { const it = S.items[n]; S.chipN = n; const H = N() / 2, cs = G.cellsOf(it), cx = cs.reduce((a, c) => a + c[0] + .5, 0) / cs.length - H, cz = cs.reduce((a, c) => a + c[1] + .5, 0) / cs.length - H;
    S.grp.updateMatrixWorld(); const v = new T.Vector3(cx, 2.4, cz).applyMatrix4(S.grp.matrixWorld).project(M.camera), r = M.renderer.domElement.getBoundingClientRect();
        chip.innerHTML = `<button data-c="move">✥ Move</button><button class="rm" data-c="rm">🗑 Remove</button><button class="cx" data-c="x" aria-label="Close">✕</button>`;   // 16 Dec (Dev): Turn comes later with directional items
    const top = new T.Vector3(cx, it.k === 'tree' ? 4.2 : it.k === 'barn' || it.k === 'silo' ? 5.5 : 1.4, cz).applyMatrix4(S.grp.matrixWorld).project(M.camera), py = (1 - top.y) / 2 * r.height, px = (top.x + 1) / 2 * r.width;
    chip.style.left = Math.min(r.width - 110, Math.max(110, px)) + 'px'; chip.classList.toggle('below', py < 120); chip.style.top = (py < 120 ? (1 - v.y) / 2 * r.height : py) + 'px'; chip.hidden = false; ring(it); }
  let ringG = null; function ring(it) { if (ringG) { S.grp.remove(ringG); ringG = null; } if (!it) { M.kick(); return; } const H = N() / 2, cs = G.cellsOf(it), is = cs.map(c => c[0]), js = cs.map(c => c[1]);
    const x0 = Math.min(...is) - H - .3, x1 = Math.max(...is) + 1 - H + .3, z0 = Math.min(...js) - H - .3, z1 = Math.max(...js) + 1 - H + .3, y = .45, P = [x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ringG = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffcb3d })); ringG.position.y = .32; S.grp.add(ringG);
    const fill = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshBasicMaterial({ color: 0xffcb3d, transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide })); fill.rotation.x = -Math.PI / 2; fill.position.set((x0 + x1) / 2, y - .02, (z0 + z1) / 2); ringG.add(fill); M.kick(); }
  chip.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const n = S.chipN, it = S.items[n]; chip.hidden = true; ring(null); if (!it) return;
    if (b.dataset.c === 'rm') { snapshot(); S.items.splice(n, 1); rebuild(); draw(); }
    else if (b.dataset.c === 'turn') { const t = G.DEF[it.k][2] === 'spot' ? Object.assign({}, it, { turn: ((it.turn | 0) + 1) % 4 }) : Object.assign({}, it, { w: it.d, d: it.w }); const bad = why(t, n); if (bad) { toast(bad); return; } snapshot(); S.items[n] = t; rebuild(); draw(); }
    else if (b.dataset.c === 'move') { snapshot(); S.items.splice(n, 1); S.moving = { it, n }; S.sel = it.k; rebuild(); draw(); toast('Tap where it should go'); } });

  // ================= "Start me off" =================
  function openStarter() { const opts = S.farm ? [['farm', '🐄', 'Farm'], ['cosy', '🌳', 'Cosy']] : [['cosy', '🌳', 'Cosy'], ['party', '🎉', 'Party']];
    pick.style.bottom = (innerHeight - tr.getBoundingClientRect().top + 10) + 'px';
    pick.innerHTML = `Start me off with a ready garden<div style="font:600 12px Poppins,system-ui;color:#7a6a58">It replaces your garden now. You can change everything after.</div><div class="cards">${opts.map(([k, e, n]) => `<button class="cd" data-p="${k}"><i>${e}</i>${n}</button>`).join('')}<button class="cd" data-p="x"><i>✕</i>Not now</button></div>`; pick.hidden = false; }
  pick.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick.hidden = true; if (b.dataset.p !== 'x') starter(b.dataset.p); });
  function starter(kind) { snapshot(); S.items = []; clearGhost(); S.moving = null; const n = N(), j0 = J0() + 1, j1 = J1() - 1, x = S.rec.b[0], [di, dj] = door(), add = it => { if (!why(it)) S.items.push(it); };
    const pathIt = { k: 'path', cells: [], i: di - 1, j: dj }; for (let j = dj + 1; j <= j1; j++) pathIt.cells.push([di - 1, j], [di, j]); if (pathIt.cells.length) add(pathIt);   // the door path, paved
    if (kind === 'farm') { add({ k: 'barn', i: 2, j: j0 + 1, turn: 1 }); add({ k: 'silo', i: 7, j: j0 + 1, turn: 0 }); add({ k: 'wheat', i: 2, j: j1 - 6, w: 7, d: 5 }); add({ k: 'corn', i: n - 10, j: j1 - 6, w: 8, d: 5 });
      ['cow', 'cow', 'sheep', 'sheep', 'horse', 'pig', 'chicken', 'chicken'].forEach((k, q) => add({ k, i: n - 10 + (q % 4) * 2, j: j0 + 2 + Math.floor(q / 4) * 3, turn: q % 4 })); add({ k: 'pond', i: n - 9, j: j0 + 8, w: 5, d: 4 }); [[2, j0 + 7], [n - 4, j1 - 9]].forEach(([i, j]) => add({ k: 'tree', i, j, turn: 0 })); }
    else { for (let i = 2; i < n - 2; i += 3) add({ k: 'tree', i, j: j0, turn: 0 });   // a row of trees at the back
      for (let i = 2; i < n - 2; i++) if (i < di - 2 || i > di + 1) add({ k: kind === 'party' ? (i % 3 ? 'flowers' : 'lamp') : 'flowers', i, j: j1, turn: 0 });   // the front fence
      if (kind === 'party') { add({ k: 'pool', i: 2, j: x[3] + 3, w: 6, d: 4 }); add({ k: 'fountain', i: n - 6, j: x[3] + 3, turn: 0 }); [di - 3, di + 2].forEach(i => add({ k: 'lamp', i, j: x[3] + 2, turn: 0 })); }
      else { add({ k: 'fountain', i: 3, j: x[3] + 3, turn: 0 }); add({ k: 'tree', i: n - 6, j: x[3] + 3, turn: 0 }); for (let j = x[3] + 2; j < j1 - 1; j += 2) { add({ k: 'bush', i: di - 3, j, turn: 0 }); add({ k: 'bush', i: di + 2, j, turn: 0 }); } }
      [[2, x[1]], [n - 4, x[1]]].forEach(([i, j]) => add({ k: 'tree', i, j, turn: 0 })); }
    rebuild(); draw(); toast('Here you go! Tap anything to move, turn or remove it'); }

  // ================= taps + the house long-press =================
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), -0.3), hit = new T.Vector3(); let down = null, lp = null, drag = null;
  const cv = M.renderer.domElement;
  function cellAt(e) { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); if (!ray.ray.intersectPlane(plane, hit)) return null;
    const q = S.q, dx = hit.x - q.x, dz = hit.z - q.z, c = Math.cos(q.ry), sn = Math.sin(q.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c, H = N() / 2; return [Math.floor(lx + H), Math.floor(lz + H)]; }
  function onHouse(e) {   // a press on the walls or the roof counts, not only on the ground under the house
    const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); S.grp.updateMatrixWorld();
    const inv = new T.Matrix4().copy(S.grp.matrixWorld).invert(), lr = ray.ray.clone().applyMatrix4(inv), H = N() / 2;
    return S.rec.b.some(x => lr.intersectsBox(new T.Box3(new T.Vector3(x[0] - H, 0, x[1] - H), new T.Vector3(x[2] - H, 4 + x[4] * 3, x[3] - H)))); }
  cv.addEventListener('pointerdown', e => { if (!S.on || S.done) return; down = [e.clientX, e.clientY, performance.now()]; const c = cellAt(e); clearTimeout(lp);
    if (c && (houseCells(S.rec.b).has(c.join(',')) || onHouse(e))) lp = setTimeout(() => { drag = { from: c, b: S.rec.b.map(x => x.slice()), shift: (S.houseShift || [0, 0]).slice() }; M.controls.enabled = false; snapshot(); clearGhost(); if (navigator.vibrate) navigator.vibrate(15); toast('Slide to move your house'); }, 450); }, true);
  cv.addEventListener('pointermove', e => { if (!S.on) return; if (down && !drag && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 9) clearTimeout(lp);
    if (!drag) return; e.stopImmediatePropagation(); const c = cellAt(e); if (!c) return; const di = c[0] - drag.from[0], dj = c[1] - drag.from[1], nb = drag.b.map(x => [x[0] + di, x[1] + dj, x[2] + di, x[3] + dj, x[4], x[5]]);
    if (JSON.stringify(nb) === JSON.stringify(S.rec.b)) return; if (houseOK(nb)) { S.rec.b = nb; S.houseShift = [drag.shift[0] + di, drag.shift[1] + dj]; refence(); rebuild(); } else if (!drag.warned) { drag.warned = 1; toast('Your house stays inside the fence, 3 m from the front, 1 m from the garden'); } }, true);
  cv.addEventListener('pointerup', e => { if (!S.on) return; clearTimeout(lp); e.stopImmediatePropagation();
    if (drag) { drag = null; M.controls.enabled = true; down = null; draw(); return; }
    if (!down || S.done) { down = null; return; } const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 9 || performance.now() - down[2] > 600; down = null; if (moved) return;
    if (!chip.hidden) { chip.hidden = true; ring(null); } if (STEPS[S.step] && STEPS[S.step][0] === 'garden') { const c = cellAt(e); if (c) tapGarden(c[0], c[1]); } }, true);

  // ================= camera =================
  function camFor(st) { const key = (SLIM(st) ? 'top' : 'front') + S.az; if (S.camKey === key) return; S.camKey = key; const q = S.q, k = S.farm ? 1.25 : 1;
    if (SLIM(st)) { const v = fitPlot(); M.flyTo(v.t, v.off, 900); }
    else { const fx = Math.sin(q.ry), fz = Math.cos(q.ry); M.flyTo(new T.Vector3(q.x + fx * 17 * k, 2, q.z + fz * 17 * k), new T.Vector3(fx * 42 * k, 74 * k, fz * 42 * k), 900); } }
  function fitPlot() {   // 16 Dec (Dev): the plot fills the screen from the top (small margin) down to the slim tray. Top-down ~60°, from the side the turn button picks.
    const q = S.q, a = q.ry + S.az * Math.PI / 2, f = new T.Vector3(Math.sin(a), 0, Math.cos(a)), EL = 60, ce = Math.cos(EL * Math.PI / 180), se = Math.sin(EL * Math.PI / 180), up = new T.Vector3(0, se, 0), H = N() / 2, c = Math.cos(q.ry), sn = Math.sin(q.ry);
    const W = (q.w || N()) / 2, Dd = S.farm ? 20 : 14, corners = [[-W, -Dd], [W, -Dd], [W, Dd], [-W, Dd]].map(([x, z]) => new T.Vector3(q.x + x * c + z * sn, .3, q.z - x * sn + z * c)); void H;
    const cam = M.camera.clone(), trayTop = -1 + 2 * (Math.min(.24, (tr.getBoundingClientRect().height || innerHeight * .17) / innerHeight) + 10 / innerHeight), topY = 1 - 2 * (60 / innerHeight), sideX = 1 - 2 * (10 / innerWidth);
    let t = new T.Vector3(q.x, 0, q.z), dist = 70;
    for (let n = 0; n < 40; n++) { cam.position.copy(t).addScaledVector(f, dist * ce).addScaledVector(up, dist); cam.lookAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const p = corners.map(v => v.clone().project(cam)), ys = p.map(v => v.y), xs = p.map(v => v.x), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const sy = (y1 - y0) / (topY - trayTop), sx = (x1 - x0) / (2 * sideX), sc = Math.max(sy, sx); dist *= Math.pow(sc, .8);
      const mid = (y0 + y1) / 2, want = (topY + trayTop) / 2; t.addScaledVector(f, (want - mid) * dist * .35); }   // plot too low on screen → move the look point toward us
    return { t, off: f.clone().multiplyScalar(dist * ce).add(new T.Vector3(0, dist * se, 0)) }; }

  // ================= the home on the plot =================
  function rebuild() { if (S.house) S.dirty = true; if (S.house) { S.grp.remove(S.house); S.house.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); }
    S.rec.g = G.encode(S.items); S.house = window.VHOME(S.rec, N()); S.house.position.y = 0.32; S.grp.add(S.house); M.kick(); }
  function fresh() { const R = { v: 1, n: S.N, st: S.farm ? 'farm' : 'city', b: SIZES[S.farm ? 'farm' : 'city'].medium.map(x => x.slice()), r: 'gable', wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', fs: 'white', f: [], g: [] };
    if (S.farm) { R.wc = '#f7f5ef'; R.rc = '#b5543a'; R.dc = '#47684a'; R.fs = 'wood'; } else D.hsApply(R, 'suburb'); return R; }
  function open(q, saved) { if (S.on) close(true); const farm = !/^NC/.test(q.id);
    Object.assign(S, { on: true, done: false, q, farm, N: farm ? 40 : 32, step: 0, seen: new Set([0]), sel: null, busy: false, size: 'medium', undo: [], az: 0, camKey: '', houseShift: [0, 0], ghost: null, start: null, moving: null,
      where: (farm ? (q.farm ? 'Countryside farm' : (q.town || 'Countryside')) : 'New City · ' + (q.district || '')) + ' · plot ' + (farm ? q.id : q.id.slice(2)) });
    S.rec = saved && Array.isArray(saved.b) ? JSON.parse(JSON.stringify(saved)) : fresh(); S.rec.n = S.N; S.items = G.decode(S.rec.g);
    const base = SIZES[farm ? 'farm' : 'city'], m = S.rec.b; S.size = m.length > 1 ? 'large' : (m[0][4] > 1 ? 'medium' : 'small'); S.houseShift = [m[0][0] - base[S.size][0][0], m[0][1] - base[S.size][0][1]]; refence();
    if (window.DH3) DH3.drop(q.id); S.grp = new T.Group(); S.grp.position.set(q.x, 0, q.z); S.grp.rotation.y = q.ry; M.scene.add(S.grp); S.grp.add(veil(q)); S.grp.updateMatrixWorld(); rebuild();
    if (M.hideCard) M.hideCard(); document.body.classList.add('dh-on'); back.hidden = false; tr.hidden = false; draw(); }
  function close(quiet) { const id = S.q && S.q.id; document.body.classList.remove('dh-on'); back.hidden = true; S.dirty = false; clearGhost(); S.on = false; S.done = false; S.moving = null; tr.hidden = true; chip.hidden = true; pick.hidden = true; bar.hidden = true; M.controls.enabled = true;
    if (S.grp) { M.scene.remove(S.grp); S.grp.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); S.grp = null; S.house = null; } if (id && M.closed) M.closed(id); if (!quiet) M.kick(); }
  function save() { if (S.busy) return; const se = M.session(); if (!se) { toast('Log in first, then save your home'); return; } S.busy = true; draw(); S.rec.g = G.encode(S.items);
    const R = Object.assign({}, S.rec, { t0: Math.floor(Date.now() / 1000) * 1000 + (R0 => R0.hs ? 700 + D.HSTYLES.findIndex(h => h[0] === R0.hs) : 0)(S.rec) });
    M.api({ action: 'land_build', token: se.token, plot: S.q.id, rec: R }).then(r => { S.busy = false;
      if (r && r.ok) { if (M.saved) M.saved(S.q.id, r.rec || R); S.done = true; S.dirty = false; drawDone(); }
      else { draw(); toast(r && r.msg ? r.msg : 'Could not save, try again in a minute'); } }).catch(() => { S.busy = false; draw(); toast('No internet right now, try again'); }); }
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
  window.VDH = { open, close, state: S, tapGarden, place, openChip, starter, fitPlot };   // also used by the preview screenshots
})();
