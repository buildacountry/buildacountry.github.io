/* Vinland · DREAM HOME IN PLACE · PUBLIC MAP (/map/), tested first on /map-test/. 16 Dec first version; 17 Dec DRAW TO BUILD (Dev: Clash of Clans walls + Tiny Glade feel).
   Tap your own plot → "Build your Dream Home" → the camera flies in.
   Steps 1-4 (Style, Size, Colours, Roof): the card tray. Step 5 (Garden): a slim tray and a clean screen.
   GARDEN = DRAW: one finger builds, two fingers move the view (pan, pinch, twist). Tools: Fence (drag a line: posts pop in behind the finger, corners join,
   a gate at the door by itself), Path (free drag → soft curves), Trees / Bushes / Flowers (a brush: drag paints a natural scatter, slow = denser).
   A hidden 0.5 m grid underneath (never shown). Nothing grows on the house or the door path. Blocked spots just don't grow (no pop-ups mid-stroke).
   Undo = the last 20 strokes. House: long-press and slide. Feel: every piece pops (squash and stretch), soft sounds made on the phone (mute in the tray),
   a small puff where it lands, a tiny buzz on Android. The camera glides after the finger and pans at the screen edge.
   Saved as the v3 record (garden3.js) — needs the server update (Round 2); until then Save says so. Each plot has its own design. Free in version 1. */
(function () {
  'use strict';
  const M = window.VMAP, T = window.THREE, D = window.VDREAM, G3 = window.VG3; if (!M || !T || !D || !G3) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STEPS = [['style', 'Style'], ['size', 'Size'], ['color', 'Colours'], ['roof', 'Roof'], ['garden', 'Garden']], GARDEN = 4, SAVE = 5;
  const SLIM = st => st === 'garden';
  const CITY_STYLES = [['suburb', 'Suburban', '🏡'], ['spanish', 'Spanish', '🏠'], ['modern', 'Modern', '🏢']];
  const SIZES = { city: { small: [[11, 6, 21, 13, 1, 0]], medium: [[9, 5, 23, 14, 2, 0]], large: [[7, 5, 22, 15, 2, 0], [23, 9, 28, 15, 1, 3]] },
    farm: { small: [[15, 6, 25, 14, 1, 0]], medium: [[13, 6, 27, 16, 2, 0]], large: [[11, 5, 28, 17, 2, 0], [29, 9, 34, 17, 1, 0]] } };
  const SIZE_NAMES = [['small', 'Small', '1 floor'], ['medium', 'Medium', '2 floors'], ['large', 'Large', '2 floors + garage']];
  const ROOFS = [['gable', 'Gable'], ['hip', 'Hip'], ['flat', 'Flat']];
  const FENCES = [['white', 'White', '#f6f3ea'], ['wood', 'Wood', '#9a6b43'], ['stone', 'Stone', '#b8b2a6'], ['hedge', 'Hedge', '#4f7d3e']];
  const TOOLS = { city: [['fence', '🚧', 'Fence'], ['path', '🟫', 'Path'], ['tree', '🌳', 'Trees'], ['bush', '🌿', 'Bushes'], ['flowers', '🌷', 'Flowers'], ['lamp', '💡', 'Lamps'], ['pool', '🏊', 'Pool'], ['erase', '🧽', 'Eraser']],
    farm: [['fence', '🚧', 'Fence'], ['path', '🟫', 'Path'], ['field', '🌾', 'Fields'], ['animal', '🐄', 'Animals'], ['barn', '🛖', 'Barn'], ['silo', '🛢️', 'Silo'], ['pond', '🪷', 'Pond'], ['tree', '🌳', 'Trees'], ['bush', '🌿', 'Bushes'], ['flowers', '🌷', 'Flowers'], ['lamp', '💡', 'Lamps'], ['erase', '🧽', 'Eraser']] };
  const OPTS = { fence: [['fs', [['wood', 'Wood', '#9a6b43'], ['white', 'White', '#f6f3ea'], ['stone', 'Stone', '#b8b2a6'], ['hedge', 'Hedge', '#4f7d3e']]]],
    field: [['crop', [['wheat', 'Wheat', '#e0b84a'], ['corn', 'Corn', '#5f9443'], ['veg', 'Veg', '#6fbf4a']]]],
    animal: [['animal', [['cow', '🐄 Cow'], ['sheep', '🐑 Sheep'], ['horse', '🐎 Horse'], ['pig', '🐖 Pig'], ['chicken', '🐔 Chicken']]]] };
  const MAX = { city: 80, farm: 120 };   // pieces: plants, lamps, animals, barns, silos, pools, ponds, fields (1 each). Fences and paths don't count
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
  #dhPick{position:fixed;left:12px;right:12px;z-index:83;background:#fffaf0;border-radius:20px;padding:12px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:700 14px Poppins,system-ui}#dhPick[hidden]{display:none}
  #dhPick .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}#dhPick .cd{border:2px solid #eadfca;background:#fff;border-radius:14px;padding:10px 4px;text-align:center;font:700 12.5px Poppins,system-ui}#dhPick .cd i{display:block;font-style:normal;font-size:26px}
  #dhRoof{width:46px;height:30px;display:block;margin:0 auto 2px}body.dh-on > *:not(#scene):not(#vtoast):not(#dhT):not(#dhPick):not(#dhBack):not(#dhFs):not(#dhHint):not(#dhTip):not(#dhQ):not(.dhShare):not(script):not(style){visibility:hidden!important}body.dh-on #labels{display:none!important}
  #dhBack{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;z-index:84;border:0;border-radius:18px;height:38px;padding:0 14px;background:rgba(255,250,240,.95);box-shadow:0 3px 10px rgba(0,0,0,.2);font:800 14px Poppins,system-ui;color:#2b2420}#dhBack[hidden]{display:none}
  #dhFs{position:fixed;left:50%;transform:translateX(-50%);z-index:81;display:flex;gap:6px;background:#fffaf0;border-radius:20px;padding:6px;box-shadow:0 6px 18px rgba(0,0,0,.22)}#dhFs[hidden]{display:none}
  #dhFs button{border:2px solid #eadfca;background:#fff;border-radius:14px;padding:4px 9px;font:800 11.5px Poppins,system-ui;color:#2b2420;display:flex;align-items:center;gap:5px}#dhFs button.on{border-color:#e0a91c;background:#fff6d8}#dhFs i{display:inline-block;width:18px;height:10px;border-radius:3px;border:1.5px solid #2b2420}
  #dhHint{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 66px);transform:translateX(-50%);z-index:83;background:rgba(43,36,32,.88);color:#fff;border-radius:16px;padding:7px 13px;font:700 12.5px Poppins,system-ui;white-space:nowrap;pointer-events:none;transition:opacity .5s}#dhHint[hidden]{display:none}
  #dhT .cnt.bump{animation:dhb .25s}@keyframes dhb{40%{transform:scale(1.18)}}#dhT .cnt.low{color:#b8790a}#dhT .cnt.full{color:#b23a26}#dhT .cnt.ring{border-radius:12px;box-shadow:0 0 0 2px #ffcb3d;background:#fff6d8;padding:5px 0}
  #dhT .row button.tl{width:62px}#dhT .row button.tl.on{border-color:#2b2420;background:#2b2420;color:#fff;box-shadow:0 3px 0 #000}`;
  document.head.appendChild(css);
  const mk = (id, tag) => { const e = document.createElement(tag || 'div'); e.id = id; e.hidden = true; document.body.appendChild(e); return e; };
  const tr = mk('dhT'), pick = mk('dhPick'), fsRow = mk('dhFs'), hint = mk('dhHint'), back = mk('dhBack', 'button'); back.textContent = '← Back';
  function leave() { if (S.dirty && !S.done && !S.sure) { S.sure = 1; toast('Not saved yet. Tap again to leave without saving'); setTimeout(() => { S.sure = 0; }, 3500); return; } if (!S.keep && !S.busy) forget(); close(); }   // 24 Dec: Back and ✕ both ask once
  back.addEventListener('click', leave);
  const roofSvg = k => `<svg id="dhRoof" viewBox="0 0 46 30"><rect x="9" y="15" width="28" height="13" fill="#f3e3c8" stroke="#2b2420" stroke-width="1.5"/>${k === 'gable' ? '<path d="M6 16 L23 3 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : k === 'hip' ? '<path d="M6 16 L16 5 L30 5 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : '<rect x="7" y="11" width="32" height="5" fill="#3a3a3a" stroke="#2b2420" stroke-width="1.5"/>'}</svg>`;
  const sizeSvg = k => { const r = k === 'small' ? [16, 14, 14, 12] : k === 'medium' ? [12, 11, 22, 16] : [9, 10, 22, 18]; return `<svg viewBox="0 0 46 34" width="46" height="34"><rect x="1" y="1" width="44" height="32" rx="3" fill="#cfe3b4" stroke="#8aa86a"/><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="#c0603c" stroke="#2b2420" stroke-width="1.2"/>${k === 'large' ? '<rect x="32" y="16" width="7" height="12" fill="#8d8a85" stroke="#2b2420" stroke-width="1.2"/>' : ''}</svg>`; };
  const toast = m => M.toast && M.toast(m, 2400);

  // ================= the trays =================
  function draw() { if (!S.on) return; const R = S.rec, st = STEPS[S.step] ? STEPS[S.step][0] : 'save';
    tr.classList.toggle('slim', SLIM(st)); setBuild(SLIM(st), st === 'save');
    if (SLIM(st)) return drawSlim();
    const chips = STEPS.map(([k, n], i) => `<button data-s="${i}" class="${i === S.step ? 'on' : S.seen.has(i) ? 'dn' : ''}">${i + 1} ${n}</button>`).join('');
    let body = '';
    if (st === 'style') body = S.farm ? `<p class="q">Your Countryside home is a farmhouse. Pick its colours in step 3.</p><div class="cards"><div class="cd on"><i>🏡</i>Farmhouse<small>wood and brick</small></div></div>`
      : `<p class="q">Pick a style</p><div class="cards">${CITY_STYLES.map(([k, n, e]) => `<button class="cd${R.hs === k ? ' on' : ''}" data-hs="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    else if (st === 'size') body = `<p class="q">How big? <span style="font-weight:600">Long-press the house to move it.</span></p><div class="cards">${SIZE_NAMES.map(([k, n, s]) => `<button class="cd${S.size === k ? ' on' : ''}" data-sz="${k}"><i>${sizeSvg(k)}</i>${n}<small>${s}</small></button>`).join('')}</div>`;
    else if (st === 'color') { const row = (lab, key) => `<p class="q">${lab}</p><div class="sw">${PAL[key].map(c => `<button data-c="${key}" data-v="${c}" class="${R[key] === c ? 'on' : ''}" style="background:${c}" aria-label="${lab} ${c}"></button>`).join('')}</div>`; body = row('Walls', 'wc') + row('Roof', 'rc') + row('Door', 'dc'); }
    else if (st === 'roof') body = `<p class="q">Roof shape</p><div class="cards">${ROOFS.map(([k, n]) => `<button class="cd${R.r === k ? ' on' : ''}" data-r="${k}">${roofSvg(k)}${n}</button>`).join('')}</div>`;
    else body = `<p class="q" style="font-size:14px;color:#2b2420">Your Dream Home is ready: ${R.s.length} plant${R.s.length === 1 ? '' : 's'}${R.fe.length ? ', ' + R.fe.length + ' m of ' + R.fs + ' fence' : ''}${R.pt.length ? ', ' + R.pt.length + ' path tiles' : ''}.</p>`;
    tr.innerHTML = `<div class="hd"><b>🏡 Dream Home</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div>${st === 'save' ? '' : `<div class="st">${chips}</div>`}<div class="bd">${body}</div>
      <div class="ft">${S.step ? '<button class="b" data-a="back">‹ Back</button>' : ''}${st === 'save' ? `<button class="s" data-a="save">${S.busy ? 'Saving…' : '✓ Save my home'}</button>` : '<button class="n" data-a="next">Next ›</button>'}</div>`;
    { const on = tr.querySelector('.st .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    camFor(st); }
  const maxP = () => MAX[S.farm ? 'farm' : 'city'];
  function drawSlim() {
    tr.innerHTML = `<div class="sl1"><button class="tab" data-s="0">🏠 House</button><span class="cnt${pieces() >= maxP() ? ' full' : pieces() >= maxP() - LOW ? ' low' : ''}">🌳 ${pieces()}/${maxP()}</span>
      <button class="ib" data-a="mute" aria-label="Sound">${G3.SFX.muted ? '🔇' : '🔊'}</button><button class="ib" data-a="fit" aria-label="Fit the whole plot">⤢</button><button class="ib" data-a="undo" aria-label="Undo" ${S.undo.length ? '' : 'disabled'}>↶</button><button class="dn2" data-a="done">Done</button></div>
      <div class="row"><button class="so" data-a="starter">✨ Start me off</button>${TOOLS[S.farm ? 'farm' : 'city'].map(([k, e, n]) => `<button class="tl${S.tool === k ? ' on' : ''}" data-tool="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    drawFs(); camFor('garden'); }
  function drawFs() { const o = OPTS[S.tool]; if (!S.on || !o || !SLIM(STEPS[S.step] ? STEPS[S.step][0] : '')) { fsRow.hidden = true; return; }   // the options for the tool in hand
    const [key, list] = o[0], cur = key === 'fs' ? S.rec.fs : S.opt[key];
    fsRow.innerHTML = list.map(([k, n, c]) => `<button data-k="${key}" data-v="${k}" class="${cur === k ? 'on' : ''}">${c ? `<i style="background:${c}"></i>` : ''}${n}</button>`).join('');
    fsRow.style.bottom = (innerHeight - tr.getBoundingClientRect().top + 10) + 'px'; fsRow.hidden = false; }
  fsRow.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; const k = b.dataset.k, v = b.dataset.v;
    if (k === 'fs') { if (v !== S.rec.fs) { snapshot(); S.rec.fs = v; garden(); S.dirty = true; } } else S.opt[k] = v; drawFs(); drawUndo(); });
  const LOW = 15;   // a calm word when this many pieces are left
  function count(bump) { const c = tr.querySelector('.cnt'); if (!c) return; const left = maxP() - pieces(); c.textContent = `🌳 ${pieces()}/${maxP()}`; c.classList.toggle('full', left <= 0); c.classList.toggle('low', left > 0 && left <= LOW); lowSay(left);
    if (bump && c.animate) c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 250 }); }   // no forced page layout (slow phones)
  function drawUndo() { const u = tr.querySelector('[data-a=undo]'); if (u) u.disabled = !S.undo.length; }
  tr.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; const R = S.rec, d = b.dataset; G3.SFX.wake();
    if (d.a === 'close') return leave(); if (S.done || S.busy || d.a === 'share') return;
    if (d.a === 'next') { S.step++; S.seen.add(S.step); return draw(); } if (d.a === 'back') { S.step = S.step === SAVE ? GARDEN : S.step - 1; return draw(); } if (d.a === 'save') return save();
    if (d.a === 'done') return doneOrbit(); if (d.a === 'undo') return undo();
    if (d.a === 'mute') { G3.SFX.muted = !G3.SFX.muted; b.textContent = G3.SFX.muted ? '🔇' : '🔊'; return; }
    if (d.a === 'starter') return openStarter();
    if (d.a === 'fit') { const v = fitPlot(); M.flyTo(v.t, v.off, 700); return; }   // only when tapped (Dev, 17 Dec)
    if (d.tool) { S.tool = d.tool; tr.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', x.dataset.tool === S.tool)); drawFs(); tips.tool(); return; }
    if (d.s) { S.step = +d.s; S.seen.add(S.step); return draw(); }
    if (d.hs) { D.hsApply(R, d.hs); delete R.ds; }
    if (d.sz) { snapshot(); S.size = d.sz; const dx = S.houseShift || [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => [x[0] + dx[0], x[1] + dx[1], x[2] + dx[0], x[3] + dx[1], x[4], x[5]]); if (!houseOK(R.b)) { S.houseShift = [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => x.slice()); } rebuild(); dropBlocked(); }
    if (d.c) R[d.c] = d.v; if (d.r) R.r = d.r;
    rebuild(); draw(); });

  // ================= the plot as a 1 m grid (cells i across, j toward the front gate; corners 0..N) =================
  const N = () => S.N, H = () => S.N / 2, W = () => S.N / 2, DD = () => S.farm ? 20 : 14;
  const J0 = () => S.farm ? 0 : 2, J1 = () => S.farm ? 39 : 29;
  const FOOT = G3.FOOT, AREA = G3.AREA, BRUSH = { tree: 1, bush: 1, flowers: 1, lamp: 1, animal: 1 };
  function houseOK(b) { for (const x of b) if (x[0] < 2 || x[2] > N() - 3 || x[1] < J0() + 2 || x[3] > J1() - 4) return false; return true; }   // inside the fence + 1 m, at least 3 m of front garden
  const inPlot = (i, j) => i >= 0 && i < N() && j >= J0() && j <= J1();
  // who is on each cell (house, door path, path tiles, plants)
  function occ(skipPlant) { const o = new Map(); S.L.doorTiles().forEach(c => o.set(c[0] + ',' + c[1], 'door')); S.rec.pt.forEach(c => o.set(c[0] + ',' + c[1], 'path'));
    S.rec.s.forEach(p => { if (p === skipPlant) return; const f = FOOT[p[0]] || 1; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) o.set((p[1] + a) + ',' + (p[2] + b), p[0]); });
    (S.rec.a || []).forEach(r => { for (let i = r[1]; i <= r[3]; i++) for (let j = r[2]; j <= r[4]; j++) o.set(i + ',' + j, r[0]); }); return o; }
  const free = (o, i, j) => inPlot(i, j) && !S.L.isHouse(i, j) && !o.has(i + ',' + j);
  function plantOK(k, i, j, o) { const f = FOOT[k] || 1; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) if (!free(o, i + a, j + b)) return false; return true; }
  const pieces = () => S.rec.s.length + (S.rec.a || []).length, plantCount = pieces;
  function dropBlocked() { S.L.live = false; S.L.set(S.rec, S.rec.b, S.house && S.house.userData.door); S.L.live = true;   // after the house moved: what's under it comes off
    const o0 = new Map(); S.L.doorTiles().forEach(c => o0.set(c[0] + ',' + c[1], 'door')); const n0 = S.rec.s.length + S.rec.pt.length;
    S.rec.pt = S.rec.pt.filter(c => !S.L.isHouse(c[0], c[1]) && !o0.has(c[0] + ',' + c[1]));
    const o = occ(); S.rec.s.forEach(p => { const f = FOOT[p[0]] || 1; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) o.delete((p[1] + a) + ',' + (p[2] + b)); });   // plants vs the house, door and paths only
    const keep = []; S.rec.s.forEach(p => { if (plantOK(p[0], p[1], p[2], o)) { keep.push(p); const f = FOOT[p[0]] || 1; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) o.set((p[1] + a) + ',' + (p[2] + b), p[0]); } }); S.rec.s = keep;
    S.rec.fe = S.rec.fe.filter(e => !S.L.edgeBlocked(e[0], e[1], e[2]));
    S.rec.a = (S.rec.a || []).filter(r => { for (let i = r[1]; i <= r[3]; i++) for (let j = r[2]; j <= r[4]; j++) if (S.L.isHouse(i, j) || o0.has(i + ',' + j)) return false; return true; });
    const n = n0 - S.rec.s.length - S.rec.pt.length; if (n > 0) toast(n + ' piece' + (n > 1 ? 's were' : ' was') + ' in the way and came off'); }
  const pack = () => JSON.stringify({ fe: S.rec.fe, pt: S.rec.pt, s: S.rec.s, a: S.rec.a, b: S.rec.b, fs: S.rec.fs, sh: S.houseShift, size: S.size });
  function snapshot() { flush(); S.undo.push(pack()); if (S.undo.length > 20) S.undo.shift(); }
  function restore(u, quiet) { const o = JSON.parse(u); Object.assign(S.rec, { fe: o.fe, pt: o.pt, s: o.s, a: o.a || [], b: o.b, fs: o.fs }); S.houseShift = o.sh; S.size = o.size; if (quiet) S.L.live = false; rebuild(); S.L.forgetGone(S.rec); S.L.live = true; }
  function undo() { flush(); const u = S.undo.pop(); if (!u) return; restore(u, true); draw(); G3.SFX.pat(); }

  // ================= drawing: one finger =================
  const ray = new T.Raycaster(), ndc = new T.Vector2(), gplane = new T.Plane(new T.Vector3(0, 1, 0), -0.52), hitV = new T.Vector3(), cv = M.renderer.domElement;
  function worldAt(x, y) { const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); return ray.ray.intersectPlane(gplane, hitV) ? hitV.clone() : null; }
  function localAt(x, y) { const w = worldAt(x, y); if (!w) return null; const q = S.q, dx = w.x - q.x, dz = w.z - q.z, c = Math.cos(q.ry), sn = Math.sin(q.ry); return [dx * c - dz * sn, dx * sn + dz * c]; }
  const gridAt = p => [p[0] + H(), p[1] + H()];   // plot metres → grid units (cells / corners)
  function startStroke(x, y) { const p = localAt(x, y); if (!p) return; flush(); const g = gridAt(p), t = S.tool;
    S.stroke = { tool: t, pre: pack(), fx: x, fy: y, n: 0, last: g };
    if (t === 'pool' || t === 'pond' || t === 'field' || t === 'barn' || t === 'silo') { S.stroke.g0 = g; S.stroke.g1 = g; ghostAt(S.stroke); }
    else if (t === 'fence') { const a = [Math.max(0, Math.min(N(), Math.round(g[0]))), Math.max(J0(), Math.min(J1() + 1, Math.round(g[1])))]; Object.assign(S.stroke, { A: a, axis: null, base: S.rec.fe.slice(), done: [], live: [] }); }
    else if (BRUSH[t]) rowStart(S.stroke, g); else paintAt(S.stroke, g);
    hideHint(); tips.away(); loop(); }
  function stepStroke() { const st = S.stroke; if (!st) return; const p = localAt(st.fx, st.fy); if (!p) return; const g = gridAt(p);
    if (st.tool === 'fence') return fenceStep(st, g);
    if (st.g0) { st.g1 = g; return ghostAt(st); }
    if (BRUSH[st.tool]) return rowStep(st, g);
    const a = st.last, d = Math.hypot(g[0] - a[0], g[1] - a[1]), n = Math.ceil(d / .4); for (let k = 1; k <= n; k++) paintAt(st, [a[0] + (g[0] - a[0]) * k / n, a[1] + (g[1] - a[1]) * k / n]); st.last = g; }   // fast finger: every cell in between too
  // FENCE: straight runs along grid lines, 90° turns (like Clash of Clans walls)
  function run(a, b) { const out = []; if (a[1] === b[1]) { for (let x = Math.min(a[0], b[0]); x < Math.max(a[0], b[0]); x++) out.push([x, a[1], 0]); } else for (let z = Math.min(a[1], b[1]); z < Math.max(a[1], b[1]); z++) out.push([a[0], z, 1]); return out; }
  function fenceStep(st, g) { const fx = Math.max(0, Math.min(N(), g[0])), fz = Math.max(J0(), Math.min(J1() + 1, g[1])), A = st.A;
    if (!st.axis) { const dx = fx - A[0], dz = fz - A[1]; if (Math.max(Math.abs(dx), Math.abs(dz)) < .6) return; st.axis = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z'; }
    let tgt = st.axis === 'x' ? [Math.round(fx), A[1]] : [A[0], Math.round(fz)];
    const perp = st.axis === 'x' ? Math.abs(fz - A[1]) : Math.abs(fx - A[0]);
    if (perp > 1.1 && (tgt[0] !== A[0] || tgt[1] !== A[1])) {   // the finger went round a corner: keep this run, turn 90°
      st.done.push(...run(A, tgt)); st.A = tgt; st.axis = st.axis === 'x' ? 'z' : 'x'; tgt = st.axis === 'x' ? [Math.round(fx), tgt[1]] : [tgt[0], Math.round(fz)]; }
    st.live = run(st.A, tgt); S.rec.fe = st.base.concat(st.done, st.live); garden(); }
  // PATH tiles, PLANTS one per cell (a tree takes 2×2)
  // ROWS (17 Dec, Dev): trees, bushes, flowers, lamps and animals go in straight rows like the fence: the stroke locks to a line
  // (across or down, 90° turns), one item per step along it: 1 m, a tree every 2 m, a lamp every 4 m. Blocked spots are skipped.
  const rowKind = st => st.tool === 'animal' ? S.opt.animal : st.tool, rowStepLen = k => k === 'lamp' ? 4 : FOOT[k] || 1;
  function rowStart(st, g) { const k = rowKind(st), f = FOOT[k] || 1, A = f === 2 ? [Math.round(g[0]) - 1, Math.round(g[1]) - 1] : [Math.floor(g[0]), Math.floor(g[1])];
    Object.assign(st, { kind: k, f, step: rowStepLen(k), A, axis: null, did: new Set([0]) }); placeRow(st, A); }
  function placeRow(st, c) { const k = st.kind; if (pieces() >= maxP()) { st.full = 1; return; } if (k === 'lamp' && S.rec.s.some(p => p[0] === 'lamp' && Math.hypot(p[1] - c[0], p[2] - c[1]) < 3.9)) return;
    if (!plantOK(k, c[0], c[1], occ())) return; S.rec.s.push([k, c[0], c[1]]); garden(); count(true); }
  function rowStep(st, g) { const A = st.A, cx = A[0] + st.f / 2, cz = A[1] + st.f / 2, dx = g[0] - cx, dz = g[1] - cz;   // measured from the middle of the row's first item
    if (!st.axis) { if (Math.max(Math.abs(dx), Math.abs(dz)) < .6) return; st.axis = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z'; }
    const along = st.axis === 'x' ? dx : dz, perp = st.axis === 'x' ? Math.abs(dz) : Math.abs(dx), n = Math.round(along / st.step), dir = st.axis === 'x' ? [1, 0] : [0, 1];
    const at = m => [A[0] + dir[0] * m * st.step, A[1] + dir[1] * m * st.step];
    for (let m = Math.min(0, n); m <= Math.max(0, n); m++) if (!st.did.has(m)) { st.did.add(m); placeRow(st, at(m)); }
    if (perp > 1.1 + st.step / 2 && n) { st.A = at(n); st.axis = st.axis === 'x' ? 'z' : 'x'; st.did = new Set([0]); } }   // the finger went round a corner: a new row from the last item
  function paintAt(st, g) { const k = st.tool, o = occ();
    if (k === 'erase') return eraseAt(st, g);
    if (k === 'path') { const i = Math.floor(g[0]), j = Math.floor(g[1]); if (S.rec.pt.length >= 400 || !free(o, i, j)) return; S.rec.pt.push([i, j]); garden(); return; }
    if (!BRUSH[k]) return; const kind = k === 'animal' ? S.opt.animal : k, f = FOOT[kind] || 1, i = f === 2 ? Math.round(g[0]) - 1 : Math.floor(g[0]), j = f === 2 ? Math.round(g[1]) - 1 : Math.floor(g[1]);
    if (pieces() >= maxP()) { st.full = 1; return; }
    if (kind === 'lamp' && S.rec.s.some(p => p[0] === 'lamp' && Math.hypot(p[1] - i, p[2] - j) < 3.9)) return;   // lamps: one every 4 m
    if (!plantOK(kind, i, j, o)) return; S.rec.s.push([kind, i, j]); garden(); count(true); }
  // ERASER: a brush that takes away whatever is under the finger (fence pieces near it too)
  function eraseAt(st, g) { const i = Math.floor(g[0]), j = Math.floor(g[1]), R = S.rec, n0 = R.s.length + R.pt.length + R.fe.length + R.a.length;
    R.s = R.s.filter(p => { const f = FOOT[p[0]] || 1; return !(i >= p[1] && i < p[1] + f && j >= p[2] && j < p[2] + f); });
    R.a = R.a.filter(r => !(i >= r[1] && i <= r[3] && j >= r[2] && j <= r[4]));
    R.pt = R.pt.filter(c => !(c[0] === i && c[1] === j));
    R.fe = R.fe.filter(e => { const ax = e[0], az = e[1], bx = ax + (e[2] ? 0 : 1), bz = az + (e[2] ? 1 : 0), dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, (g[0] - ax) * dx + (g[1] - az) * dz)); return Math.hypot(g[0] - ax - dx * u, g[1] - az - dz * u) > .45; });
    if (R.s.length + R.pt.length + R.fe.length + R.a.length < n0) { const x = g[0] - H(), z = g[1] - H(); S.L.live = false; garden(); S.L.live = true; S.L.forgetGone(R); S.L.puff(x, z, '#d9c9a3', 7); G3.SFX.pat(); buzz(); count(); loop(); } }
  // RECTANGLES (pool, pond, field) and PLACING (barn, silo): a ghost shows the footprint, green = fits, red = doesn't; it lands when you lift your finger
  function rectOf(st) { const k = st.tool; if (k === 'barn' || k === 'silo') { const f = FOOT[k], i = Math.round(st.g1[0] - f / 2), j = Math.round(st.g1[1] - f / 2); return [i, j, i + f - 1, j + f - 1]; }
    const A = AREA[k === 'field' ? 'wheat' : k], c0 = [Math.floor(st.g0[0]), Math.floor(st.g0[1])], c1 = [Math.floor(st.g1[0]), Math.floor(st.g1[1])];
    let i0 = Math.min(c0[0], c1[0]), i1 = Math.max(c0[0], c1[0]), j0 = Math.min(c0[1], c1[1]), j1 = Math.max(c0[1], c1[1]);
    if (i1 - i0 + 1 < A.min) i1 = i0 + A.min - 1; if (j1 - j0 + 1 < A.min) j1 = j0 + A.min - 1;   // a tap gives the smallest one
    const big = Math.max(A.max[0], A.max[1]), small = Math.min(A.max[0], A.max[1]), w = i1 - i0 + 1, d = j1 - j0 + 1, [mw, md] = w >= d ? [big, small] : [small, big];
    if (w > mw) { if (c1[0] < c0[0]) i0 = i1 - mw + 1; else i1 = i0 + mw - 1; } if (d > md) { if (c1[1] < c0[1]) j0 = j1 - md + 1; else j1 = j0 + md - 1; } return [i0, j0, i1, j1]; }
  function rectOK(r) { if (pieces() >= maxP()) return false; const o = occ(); for (let i = r[0]; i <= r[2]; i++) for (let j = r[1]; j <= r[3]; j++) if (!free(o, i, j)) return false; return true; }
  function ghostAt(st) { const r = rectOf(st), ok = rectOK(r); st.rect = r; st.ok = ok; if (!S.ghost) { S.ghost = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: .45, depthWrite: false })); S.ghost.renderOrder = 7; S.grp.add(S.ghost); tagDio(); }
    const w = r[2] - r[0] + 1, d = r[3] - r[1] + 1; S.ghost.visible = true; S.ghost.material.color.set(ok ? '#5fd35f' : '#e0533a'); S.ghost.scale.set(w, .25, d); S.ghost.position.set(r[0] - H() + w / 2, .65, r[1] - H() + d / 2);
    const key = r.join(','); if (key !== st.gk) { st.gk = key; G3.SFX.pat(); } M.kick(); }
  function landGhost(st) { if (S.ghost) S.ghost.visible = false; if (!st.rect) return; if (!st.ok) { toast(pieces() >= maxP() ? FULL() : 'It doesn\'t fit there'); return; }
    const [i0, j0, i1, j1] = st.rect, k = st.tool;
    if (k === 'barn' || k === 'silo') { S.rec.s.push([k, i0, j0]); G3.SFX.thud(); }
    else { S.rec.a.push([k === 'field' ? S.opt.crop : k, i0, j0, i1, j1]); if (k !== 'field') G3.SFX.water(); else G3.SFX.rustle(); }
    garden(); count(true); }
  function endStroke() { const st = S.stroke; if (!st) return; S.stroke = null; if (st.g0) landGhost(st);
    if (st.tool === 'fence') { const seen = new Set(), out = []; S.rec.fe.forEach(e => { const k = e.join(','); if (seen.has(k) || S.L.edgeBlocked(e[0], e[1], e[2])) return; seen.add(k); out.push(e); }); S.rec.fe = out.slice(0, 900); }
    if (st.full) { hideHint(); toast(FULL()); }
    if (st.pre !== pack()) { S.undo.push(st.pre); if (S.undo.length > 20) S.undo.shift(); S.dirty = true; }   // one stroke = one undo
    garden(); drawUndo(); count(); vel.set(0, 0, 0); tips.stroke(st.tool, st.pre !== pack()); }
  function doneOrbit() { if (S.orbiting) return; S.orbiting = true; const run = S.run; if (S.stroke) endStroke(); flush(); if (S.gridG) S.gridG.visible = false; tr.hidden = true; fsRow.hidden = true; hideHint(); tips.off(); M.controls.enabled = false;
    const t = M.controls.target.clone(), q = S.q, ctr = new T.Vector3(q.x, M.camera.aspect < .8 ? -9 : -1, q.z), off0 = M.camera.position.clone().sub(t), r0 = off0.length(), a0 = Math.atan2(off0.x, off0.z), el0 = Math.asin(off0.y / r0), tall = Math.max(1, Math.min(1.75, 1.05 / M.camera.aspect)), r1 = (S.farm ? 62 : 50) * tall, el1 = .56, front = q.ry - .5, sweep = Math.PI * 2 + Math.atan2(Math.sin(front - a0), Math.cos(front - a0)),   // 24 Dec: one full turn that ends on the front of the house, all of it in view (it stopped behind the house)
      T0 = performance.now(), D2 = 2600;
    const f = now => { if (!S.on || S.run !== run) return; const u = Math.min(1, (now - T0) / D2), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, a = a0 + sweep * e, el = el0 + (el1 - el0) * e, r = r0 + (r1 - r0) * e;
      const tg = t.clone().lerp(ctr, e); M.controls.target.copy(tg); M.camera.position.set(tg.x + Math.sin(a) * Math.cos(el) * r, tg.y + Math.sin(el) * r, tg.z + Math.cos(a) * Math.cos(el) * r); M.camera.lookAt(tg); M.kick(120);
      if (u < 1) requestAnimationFrame(f); else { S.orbiting = false; S.step = SAVE; tr.hidden = false; draw(); } };
    requestAnimationFrame(f); }
  function cancelStroke() { const st = S.stroke; if (!st) return; S.stroke = null; if (S.ghost) S.ghost.visible = false; const was = S.dirty; if (pack() !== st.pre) restore(st.pre, true); S.dirty = was; count(); tips.sync(); }   // a second finger came: it was a camera move after all
  // pieces popping in: sound, puff, buzz
  let lastRustle = 0, lastBuzz = 0;
  const buzz = () => { const t = performance.now(); if (navigator.vibrate && t - lastBuzz > 45) { lastBuzz = t; try { navigator.vibrate(5); } catch (e) {} } };   // Android only; iPhones skip quietly
  function onPiece(kind, n, x, z) { const t = performance.now(), st = S.stroke;
    if (kind === 'post') { if (st && st.tool === 'fence') G3.SFX.tok(st.n++ % 14); else if (t - lastRustle > 50) { lastRustle = t; G3.SFX.tok(n % 12); } S.L.puff(x, z, '#d9c9a3', 3); buzz(); return; }   // "tok", a step higher each piece
    if (kind === 'tile') { if (t - lastRustle > 45) { lastRustle = t; G3.SFX.pat(); } S.L.puff(x, z, '#e3d3b0', 3); buzz(); return; }
    if (kind === 'barn' || kind === 'silo') { S.L.puff(x, z, '#d9c9a3', 10); buzz(); return; }
    if (kind === 'pool' || kind === 'pond' || kind === 'wheat' || kind === 'corn' || kind === 'veg') { S.L.puff(x, z, kind === 'pool' || kind === 'pond' ? '#bfeaff' : '#d9c9a3', 8); buzz(); return; }
    if (kind === 'lamp') { if (t - lastRustle > 50) { lastRustle = t; G3.SFX.tok(9); } S.L.puff(x, z, '#fff2b0', 4); buzz(); return; }
    if (t - lastRustle > 55) { lastRustle = t; G3.SFX.rustle(); } S.L.puff(x, z, kind === 'flowers' ? '#f2a7bd' : G3.ANIMAL[kind] ? '#e8e1d0' : '#7aab55', kind === 'tree' ? 6 : 4); buzz(); }

  // ================= the camera: two fingers (pan, pinch, twist); follows the finger while drawing =================
  const ptrs = new Map(); let g2 = null, lock = false, houseDrag = null, lp = null, press = null, vel = new T.Vector3(), lastT = 0, looping = false;
  function g2State() { const p = [...ptrs.values()], a = p[0], b = p[1]; return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
  function moveCam(dv) { M.controls.target.add(dv); M.camera.position.add(dv); clampTarget(); }
  function clampTarget() { const q = S.q, t = M.controls.target, c = Math.cos(q.ry), sn = Math.sin(q.ry), dx = t.x - q.x, dz = t.z - q.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c, m = 8;   // the view stays on your plot
    const cx = Math.max(-W() - m, Math.min(W() + m, lx)), cz = Math.max(-DD() - m, Math.min(DD() + m, lz)); if (cx === lx && cz === lz) return;
    const nx = q.x + cx * c + cz * sn, nz = q.z - cx * sn + cz * c, d = new T.Vector3(nx - t.x, 0, nz - t.z); t.add(d); M.camera.position.add(d); }
  function g2Move() { const n = g2State(), o = g2; g2 = n; const w0 = worldAt(o.mx, o.my), w1 = worldAt(n.mx, n.my); if (w0 && w1) moveCam(new T.Vector3(w0.x - w1.x, 0, w0.z - w1.z));
    const t = M.controls.target, off = M.camera.position.clone().sub(t); if (n.d > 10 && o.d > 10) off.setLength(Math.max(16, Math.min(170, off.length() * o.d / n.d)));
    let da = n.ang - o.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; off.applyAxisAngle(new T.Vector3(0, 1, 0), da);   // twist: the plot turns with your fingers
    M.camera.position.copy(t).add(off); M.camera.lookAt(t); M.kick(); }
  function follow(dt) { const st = S.stroke; if (!st) { vel.multiplyScalar(Math.exp(-dt * 8)); if (vel.lengthSq() < 1e-4) return false; moveCam(vel.clone().multiplyScalar(dt)); return true; }
    const r = cv.getBoundingClientRect(), top = tr.getBoundingClientRect().top, cy = (70 + top) / 2, hh = Math.max(80, (top - 70) / 2), dead = .8;   // the middle of the screen: still. Toward the edges: a gentle glide, faster at the very edge
    const ease = o => { const a = Math.max(0, Math.abs(o) - dead) / (1 - dead); return Math.sign(o) * Math.min(1.3, a * a); }, sx = ease((st.fx - r.width / 2) / (r.width / 2)), sy = ease((st.fy - cy) / hh);
    const cam = M.camera, t = M.controls.target, fwd = t.clone().sub(cam.position).setY(0).normalize(), right = new T.Vector3(-fwd.z, 0, fwd.x), sp = cam.position.distanceTo(t) * .32;
    // only toward a part of the plot that is off the screen (when the whole plot is in view, drawing along the fence must not move it)
    const q = S.q, c = Math.cos(q.ry), sn = Math.sin(q.ry), pc = [[-W(), -DD()], [W(), -DD()], [W(), DD()], [-W(), DD()]].map(([x, z]) => new T.Vector3(q.x + x * c + z * sn, .52, q.z - x * sn + z * c).project(cam)),
      px = pc.map(v => (v.x + 1) / 2 * r.width), py = pc.map(v => (1 - v.y) / 2 * r.height);
    const gx = sx > 0 ? (Math.max(...px) > r.width - 4 ? sx : 0) : (Math.min(...px) < 4 ? sx : 0), gy = sy > 0 ? (Math.max(...py) > top - 4 ? sy : 0) : (Math.min(...py) < 64 ? sy : 0);
    const want = right.multiplyScalar(gx * sp).add(fwd.multiplyScalar(-gy * sp));
    vel.lerp(want, 1 - Math.exp(-dt * 5)); moveCam(vel.clone().multiplyScalar(dt)); return true; }
  function loop() { if (looping) return; looping = true; lastT = performance.now();
    const f = now => { if (!S.on) { looping = false; return; } const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; const t0 = performance.now();
      if (S.stroke) stepStroke(now); const moving = follow(dt), anim = S.L.update(); (S.perf = S.perf || []).push(performance.now() - t0); if (S.perf.length > 900) S.perf.shift();   // test: our own work per frame (ms)
      M.kick(120); if (S.stroke || moving || anim || g2) requestAnimationFrame(f); else looping = false; };
    requestAnimationFrame(f); }
  function onHouse(x, y) { const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); S.grp.updateMatrixWorld();
    const inv = new T.Matrix4().copy(S.grp.matrixWorld).invert(), lr = ray.ray.clone().applyMatrix4(inv), h = H();
    return S.rec.b.some(b => lr.intersectsBox(new T.Box3(new T.Vector3(b[0] - h, 0, b[1] - h), new T.Vector3(b[2] + 1 - h, 4 + b[4] * 3, b[3] + 1 - h)))); }
  function cellAt(x, y) { const p = localAt(x, y); return p ? [Math.floor(p[0] + H()), Math.floor(p[1] + H())] : null; }
  const building = () => S.on && !S.done && STEPS[S.step] && SLIM(STEPS[S.step][0]);
  function setBuild(on, keepDio) { M.controls.enabled = !on; if (!on) { ptrs.clear(); g2 = null; if (S.stroke) endStroke(); } farClip(on || keepDio); diorama(on || keepDio); if (S.gridG) S.gridG.visible = !!on; }
  // 17 Dec: DIORAMA while drawing: the rest of the map goes away and your plot sits on a soft base (Tiny Glade feel). The map draws ~3.9 million
  // triangles here otherwise (most of its big meshes are never culled), far too much for a budget phone while you paint. Card steps keep the full map.
  const DL = 5;   // the diorama's own render layer
  function diorama(on) { if (!S.grp) return; const c = M.camera;
    if (on && !S.dio) { S.dio = { mask: c.layers.mask, sh: [] }; c.layers.set(DL);   // the camera sees only layer 5: your plot (the map can switch its areas on and off, it doesn't matter)
      M.scene.traverse(o => { if (o.isLight) { o.layers.enable(DL); if (o.shadow && o.shadow.camera) { S.dio.sh.push([o.shadow.camera, o.shadow.camera.layers.mask]); o.shadow.camera.layers.set(DL); } } });
      if (S.veilM) S.veilM.opacity = 1; if (S.dioG) S.dioG.visible = true; (S.vPlanes || []).forEach(p => { p.position.y = BASE; }); tagDio(); M.kick(); }
    else if (!on && S.dio) { c.layers.mask = S.dio.mask; S.dio.sh.forEach(([sc, m]) => { sc.layers.mask = m; }); S.dio = null; if (S.veilM) S.veilM.opacity = .72; if (S.dioG) S.dioG.visible = false; (S.vPlanes || []).forEach(p => { p.position.y = .45; }); if (S.gridG) S.gridG.visible = false; M.kick(); } }
  function tagDio() { if (S.dio && S.grp) S.grp.traverse(o => o.layers.enable(DL)); }
  function farClip(on) { const c = M.camera; if (on && !S.far0) { S.far0 = c.far; c.far = 420; c.updateProjectionMatrix(); } else if (!on && S.far0) { c.far = S.far0; S.far0 = 0; c.updateProjectionMatrix(); } }   // building: draw only ~400 m round your plot (much lighter on budget phones)
  cv.addEventListener('pointerdown', e => { if (!S.on || S.done) return;
    if (!building()) {   // card steps: the map's own camera; long-press the house to move it
      press = [e.clientX, e.clientY]; clearTimeout(lp); if (onHouse(e.clientX, e.clientY)) lp = setTimeout(() => startHouse(e.clientX, e.clientY), 450); return; }
    e.stopImmediatePropagation(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} G3.SFX.wake();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { clearTimeout(lp); press = null; cancelStroke(); g2 = g2State(); lock = true; tips.away(); loop(); return; }
    if (ptrs.size > 2 || lock) return;
    if (onHouse(e.clientX, e.clientY)) { press = [e.clientX, e.clientY]; lp = setTimeout(() => startHouse(e.clientX, e.clientY), 400); return; }   // the house: long-press to move it (nothing is drawn on it)
    startStroke(e.clientX, e.clientY); }, true);
  cv.addEventListener('pointermove', e => { if (!S.on) return;
    if (houseDrag) { e.stopImmediatePropagation(); return moveHouse(e.clientX, e.clientY); }
    if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 9) { clearTimeout(lp); press = null; }
    if (!building()) return; e.stopImmediatePropagation(); const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (g2 && ptrs.size >= 2) return g2Move(); if (S.stroke) { S.stroke.fx = e.clientX; S.stroke.fy = e.clientY; } }, true);
  const up = e => { if (!S.on) return; clearTimeout(lp); press = null;
    if (houseDrag) { e.stopImmediatePropagation(); houseDrag = null; M.controls.enabled = !building(); dropBlocked(); garden(); draw(); return; }
    if (!building()) return; e.stopImmediatePropagation(); ptrs.delete(e.pointerId);
    if (ptrs.size < 2 && g2) { g2 = null; tips.moved(); } if (!ptrs.size) lock = false; if (S.stroke && !ptrs.size) endStroke(); };
  cv.addEventListener('pointerup', up, true); cv.addEventListener('pointercancel', up, true);
  cv.addEventListener('wheel', e => { if (!building()) return; e.preventDefault(); e.stopImmediatePropagation(); const c = M.controls.target, off = M.camera.position.clone().sub(c); off.setLength(Math.max(16, Math.min(170, off.length() * Math.exp(e.deltaY * .0012)))); M.camera.position.copy(c).add(off); M.camera.lookAt(c); M.kick(); }, { capture: true, passive: false });   // laptops have no second finger
  // ---- the house: long-press and slide (1 m steps; the gate and the door path follow) ----
  function startHouse(x, y) { const c = cellAt(x, y); if (!c) return; flush(); houseDrag = { from: c, b: S.rec.b.map(v => v.slice()), shift: (S.houseShift || [0, 0]).slice() }; M.controls.enabled = false; snapshot(); drawUndo(); buzz(); toast('Slide to move your house'); }
  function moveHouse(x, y) { const c = cellAt(x, y); if (!c) return; const di = c[0] - houseDrag.from[0], dj = c[1] - houseDrag.from[1], nb = houseDrag.b.map(v => [v[0] + di, v[1] + dj, v[2] + di, v[3] + dj, v[4], v[5]]);
    if (JSON.stringify(nb) === JSON.stringify(S.rec.b)) return; if (houseOK(nb)) { S.rec.b = nb; S.houseShift = [houseDrag.shift[0] + di, houseDrag.shift[1] + dj]; rebuild(); G3.SFX.pat(); } else if (!houseDrag.warned) { houseDrag.warned = 1; toast('Your house stays inside the fence, 3 m from the front'); } }

  // ================= "Start me off" =================
  function openStarter() { pick.style.bottom = (innerHeight - tr.getBoundingClientRect().top + 10) + 'px';
    pick.innerHTML = `Start me off with a ready garden<div style="font:600 12px Poppins,system-ui;color:#7a6a58">It replaces your garden now. You can change everything after (or Undo).</div><div class="cards"><button class="cd" data-p="cosy"><i>🌳</i>Cosy</button>${S.farm ? '<button class="cd" data-p="farm"><i>🐄</i>Farm</button>' : '<button class="cd" data-p="party"><i>🏊</i>Party</button>'}<button class="cd" data-p="x"><i>✕</i>Not now</button></div>`; pick.hidden = false; }
  pick.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick.hidden = true; if (b.dataset.p !== 'x') starter(b.dataset.p); });
  function starter(kind) { flush(); snapshot(); const R = S.rec, n = N(), j0 = J0(), j1 = J1(), fe = [];
    for (let x = 0; x < n; x++) fe.push([x, j0, 0], [x, j1 + 1, 0]); for (let z = j0; z <= j1; z++) fe.push([0, z, 1], [n, z, 1]);   // a fence all round (the gate comes by itself)
    const gar = !S.farm && R.b.find(b => b[5] === 3), drive = i => gar && i >= gar[0] && i <= gar[2];   // 24 Dec: the garage's driveway stays clear
    R.fe = fe.filter(e => !S.L.edgeBlocked(e[0], e[1], e[2]) && !(e[2] === 0 && e[1] === j1 + 1 && drive(e[0]))); R.s = []; R.pt = []; R.a = []; S.L.live = false; garden(); S.L.live = true;
    const dc = S.L.doorCol(), dr = S.L.doorRow() + 1, o = occ(), ok = [], _d = gar && [...Array(n).keys()].filter(drive).forEach(i => { for (let j = gar[3] + 1; j <= j1; j++) if (!o.has(i + ',' + j)) o.set(i + ',' + j, 'drive'); }), fit = p => { if (ok.length >= maxP() - 2 || !plantOK(p[0], p[1], p[2], o)) return; ok.push(p); const f = FOOT[p[0]]; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) o.set((p[1] + a) + ',' + (p[2] + b), p[0]); };
    const tiles = (list) => list.forEach(c => { if (!S.L.isHouse(c[0], c[1]) && !o.has(c[0] + ',' + c[1]) && c[0] >= 0 && c[0] < n) { R.pt.push(c); o.set(c[0] + ',' + c[1], 'path'); } });
    const area = (k, i0, jj0, i1, jj1) => { for (let i = i0; i <= i1; i++) for (let j = jj0; j <= jj1; j++) if (!inPlot(i, j) || S.L.isHouse(i, j) || o.has(i + ',' + j)) return; R.a.push([k, i0, jj0, i1, jj1]); for (let i = i0; i <= i1; i++) for (let j = jj0; j <= jj1; j++) o.set(i + ',' + j, k); };
    if (kind === 'party' && !S.farm) {   // a pool with lamps round it, a path to it, flowers
      const pi0 = gar ? Math.max(2, dc - 10) : Math.min(n - 9, dc + 4), pj0 = dr + 3; tiles(gar ? [...Array(Math.max(0, dc - pi0 - 6)).keys()].map(k => [pi0 + 6 + k, pj0 + 2]) : [...Array(pi0 - dc - 1).keys()].map(k => [dc + 1 + k, pj0 + 2])); area('pool', pi0, pj0, pi0 + 5, pj0 + 3);
      [[pi0 - 1, pj0 - 1], [pi0 + 6, pj0 - 1], [pi0 - 1, pj0 + 4], [pi0 + 6, pj0 + 4]].forEach(c => fit(['lamp', c[0], c[1]])); for (let j = dr + 1; j <= j1; j += 4) { fit(['lamp', dc - 1, j]); }
      for (let i = 1; i <= n - 3; i += 3) fit(['tree', i, j0 + 1]); for (let i = 1; i < dc - 1; i++) fit(['flowers', i, j1]); for (let i = 2; i < dc - 2; i += 2) fit(['bush', i, dr + 2]); }
    else if (kind === 'farm' && S.farm) {   // a barn and silo at the back, fields, animals, a path
      fit(['barn', 2, j0 + 2]); fit(['silo', 7, j0 + 2]); area('wheat', n - 12, j0 + 2, n - 3, j0 + 7); area('veg', n - 12, j1 - 8, n - 4, j1 - 3);
      tiles([...Array(dc - 3).keys()].map(k => [3 + k, j0 + 7])); for (let j = j0 + 8; j <= j1 - 4; j++) tiles([[3, j]]);
      [['cow', 5, 20], ['cow', 7, 22], ['sheep', 9, 19], ['sheep', 10, 23], ['horse', 6, 26], ['pig', 12, 26], ['chicken', 8, 29], ['chicken', 9, 30], ['chicken', 11, 29]].forEach(p => fit(p));
      for (let i = 1; i <= n - 3; i += 4) fit(['tree', i, j1 - 1]); }
    else {   // cosy: trees round the edge, bushes by the door path, flowers at the front, a little path
      tiles([...Array(7).keys()].map(k => [dc + 1 + k, dr + 3])); tiles([...Array(Math.max(0, j1 - 3 - dr - 3)).keys()].map(k => [dc + 7, dr + 4 + k]));
      for (let i = 1; i <= n - 3; i += 3) fit(['tree', i, j0 + 1]); for (let j = j0 + 5; j <= j1 - 4; j += 3) { fit(['tree', 1, j]); fit(['tree', n - 3, j]); }
      for (let j = dr + 1; j <= j1 - 1; j += 2) { fit(['bush', dc - 1, j]); fit(['bush', dc + 1, j]); } for (let i = 1; i <= n - 2; i++) fit(['flowers', i, j1]); }
    garden(); if (R.a.some(a => a[0] === 'pool' || a[0] === 'pond')) G3.SFX.water();
    S.dirty = true; drawUndo(); const D1 = S.drip = { left: ok }, drip = () => { if (!S.on || S.drip !== D1) return; plant(D1, 2); garden(); count(true); if (D1.left.length) setTimeout(drip, 45); else S.drip = null; };   // a little wave of pops
    drip(); }
  function plant(D1, n) { for (; n > 0 && D1.left.length; n--) { const p = D1.left.shift(); if (pieces() < maxP() && plantOK(p[0], p[1], p[2], occ())) S.rec.s.push(p); } }
  function flush() { const D1 = S.drip; if (!D1) return; S.drip = null; plant(D1, 999); garden(); count(); }   // 24 Dec: drawing, undo, moving or saving while it still plants: the rest lands first (it used to mix with what you did)

  // ================= camera for the steps =================
  function camFor(st) { if (st === 'save') return; const key = (SLIM(st) ? 'top' : 'front') + S.az; if (S.camKey === key) return; S.camKey = key; const q = S.q, k = S.farm ? 1.25 : 1;
    if (SLIM(st)) { const v = fitPlot(); M.flyTo(v.t, v.off, 900); }
    else { const fx = Math.sin(q.ry), fz = Math.cos(q.ry); M.flyTo(new T.Vector3(q.x + fx * 17 * k, 2, q.z + fz * 17 * k), new T.Vector3(fx * 42 * k, 74 * k, fz * 42 * k), 900); } }
  function fitPlot() {   // 17 Dec (Dev): the plot fills the space between the top and the tray. It is near-square and the phone is tall, so the sides run off a little (at most ~6% each side); drag to the edge or use two fingers to see them
    const q = S.q, a = q.ry + S.az * Math.PI / 2, f = new T.Vector3(Math.sin(a), 0, Math.cos(a)), EL = 60, ce = Math.cos(EL * Math.PI / 180), se = Math.sin(EL * Math.PI / 180), up = new T.Vector3(0, se, 0), c = Math.cos(q.ry), sn = Math.sin(q.ry);
    const w = W(), Dd = DD(), corners = [[-w, -Dd], [w, -Dd], [w, Dd + 2.5], [-w, Dd + 2.5]].map(([x, z]) => new T.Vector3(q.x + x * c + z * sn, .3, q.z - x * sn + z * c));
    const cam = M.camera.clone(), trayTop = -1 + 2 * (Math.min(.24, (tr.getBoundingClientRect().height || innerHeight * .17) / innerHeight) + 10 / innerHeight), topY = 1 - 2 * (60 / innerHeight), sideX = 1 - 2 * (10 / innerWidth);
    let t = new T.Vector3(q.x, 0, q.z), dist = 70;
    for (let n = 0; n < 40; n++) { cam.position.copy(t).addScaledVector(f, dist * ce).addScaledVector(up, dist); cam.lookAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const p = corners.map(v => v.clone().project(cam)), ys = p.map(v => v.y), xs = p.map(v => v.x), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const sy = (y1 - y0) / (topY - trayTop), sx = (x1 - x0) / (2 * sideX * 1.12), sc = Math.max(sy, sx); dist *= Math.pow(sc, .8);
      const mid = (y0 + y1) / 2, want = (topY + trayTop) / 2; t.addScaledVector(f, (want - mid) * dist * .35); }
    return { t, off: f.clone().multiplyScalar(dist * ce).add(new T.Vector3(0, dist * se, 0)) }; }
  const BASE = -2.2;   // the bottom of the diorama base
  function veil(q) { const w = (q.w || N()) / 2 + .3, Dd = DD() + .3, R = 600, g = new T.Group(), m = S.veilM = new T.MeshBasicMaterial({ color: 0xfbf3e4, transparent: true, opacity: .72, depthWrite: false });
    const dio = S.dioG = new T.Group(); dio.visible = false; g.add(dio);   // shown only in build mode
    const L = (c) => new T.MeshLambertMaterial({ color: c }), box = (w2, h, d2, c, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w2, h, d2), L(c)); b.position.set(x, y, z); dio.add(b); return b; };
    const PW = 2 * W() + 1.4, ST = 6.5, z0 = -DD() - .7, z1 = DD() + .7 + ST, PD = z1 - z0, zc = (z0 + z1) / 2;
    box(PW, .3 - BASE - .9, PD, '#8a5a36', 0, (BASE + .9 + .3) / 2, zc);   // soil (its top stays under the lawn)
    box(PW + .02, .9, PD + .02, '#6e4529', 0, BASE + .45, zc);   // darker bottom band (a chunky edge)
    box(PW - .02, .06, .7, '#5d8a3c', 0, .5, -DD() - .35); box(.7, .06, 2 * DD() + .7, '#5d8a3c', -W() - .35, .5, 0); box(.7, .06, 2 * DD() + .7, '#5d8a3c', W() + .35, .5, 0);   // grass rim round the plot
    box(PW - .02, .08, 1.6, '#e4ddd0', 0, .52, DD() + 1.5);   // the pavement
    box(PW - .02, .06, .25, '#c9c1b2', 0, .56, DD() + .78);   // kerb by the fence
    box(PW - .02, .06, ST - 1.9, '#7b8088', 0, .47, DD() + 2.3 + (ST - 1.9) / 2);   // the road
    for (let x = -W() + 1; x < W(); x += 3) box(1.5, .02, .16, '#f2e6c8', x, .51, DD() + 2.3 + (ST - 1.9) / 2);   // centre dashes
    // a soft shadow under the base
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = 128; const gx = cvs.getContext('2d'); gx.filter = 'blur(10px)'; gx.fillStyle = 'rgba(60,40,20,.55)'; gx.fillRect(22, 22, 84, 84);
    const sh = new T.Mesh(new T.PlaneGeometry(PW * 1.35, PD * 1.35), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cvs), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(.8, BASE + .02, zc + 1.5); sh.renderOrder = 6; dio.add(sh);
    S.vPlanes = [];
    [[-R, -R, R, -Dd], [-R, Dd, R, R], [-R, -Dd, -w, Dd], [w, -Dd, R, Dd]].forEach(([x0, zz0, x1, zz1]) => { const p = new T.Mesh(new T.PlaneGeometry(x1 - x0, zz1 - zz0), m); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, .45, (zz0 + zz1) / 2); p.renderOrder = 5; g.add(p); S.vPlanes.push(p); });
    return g; }
  // the build grid: soft 1 m lines, a little stronger every 4 m; only while building (never on the map)
  function gridLines() { const n = N(), j0 = J0(), j1 = J1() + 1, h = H(), a = [], b = [];
    for (let x = 0; x <= n; x++) (x % 4 ? a : b).push(x - h, 0, j0 - h, x - h, 0, j1 - h);
    for (let z = j0; z <= j1; z++) ((z - j0) % 4 ? a : b).push(-h, 0, z - h, n - h, 0, z - h);
    const g = new T.Group(), cv2 = document.createElement('canvas'); cv2.width = n; cv2.height = j1 - j0; const x2 = cv2.getContext('2d');   // soft checkered grass (Clash of Clans): alternate 1 m squares a shade apart
    for (let i = 0; i < n; i++) for (let j = 0; j < j1 - j0; j++) { x2.fillStyle = (i + j) % 2 ? '#93cb58' : '#9fd462'; x2.fillRect(i, j, 1, 1); }
    const tx = new T.CanvasTexture(cv2); tx.magFilter = T.NearestFilter; tx.minFilter = T.NearestFilter; tx.generateMipmaps = false;
    const ck = new T.Mesh(new T.PlaneGeometry(n, j1 - j0).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: tx })); ck.position.set(0, -.012, (j0 + j1) / 2 - h); g.add(ck);
    [[a, .06], [b, .13]].forEach(([v, op]) => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x24461a, transparent: true, opacity: op, depthWrite: false }))); });
    g.position.y = .535; g.visible = false; g.renderOrder = 2; return g; }
  function say(m, ms) { hint.textContent = m; hint.style.opacity = 1; hint.hidden = false; clearTimeout(S.hintO); clearTimeout(S.hintT); S.hintT = setTimeout(hideHint, ms); }
  function showHint() { say('☝️ One finger builds  ·  ✌️ Two fingers move the view', 6000); }
  function hideHint() { if (hint.hidden) return; hint.style.opacity = 0; clearTimeout(S.hintO); S.hintO = setTimeout(() => { hint.hidden = true; }, 500); }

  // ================= first-time tips (31 Dec, Dev): one small card at the step where you need it, each shown once =================
  // Fingers go straight through the card (only its buttons catch a tap) and it goes away the moment you draw, so it never blocks the plot. "?" shows them again.
  const FULL = () => `Your garden is full (${maxP()} pieces). Rub something out to make room`;
  function lowSay(left) { if (left > LOW) { S.lowSaid = false; return; } if (S.lowSaid || left <= 0 || (S.drip && S.drip.left.length)) return; S.lowSaid = true; say(`🌳 ${left} piece${left > 1 ? 's' : ''} left. Fences and paths are free`, 4500); }
  const tips = (() => {
    const KEY = 'vin_dh_tips', touch = navigator.maxTouchPoints > 0, seen = new Set((() => { try { return (localStorage.getItem(KEY) || '').split(',').filter(Boolean); } catch (e) { return []; } })());
    const keep = () => { try { localStorage.setItem(KEY, [...seen].join(',')); } catch (e) {} };
    // the little moving pictures: a lawn, the thing being drawn, a finger. They play a few times, then rest (nothing keeps running)
    const pic = (cls, inner, hand) => `<svg class="tp ${cls}" viewBox="0 0 84 64" aria-hidden="true"><rect width="84" height="64" rx="12" fill="#9fd462"/><path d="M0 16H84M0 32H84M0 48H84M21 0V64M42 0V64M63 0V64" stroke="#24461a" stroke-opacity=".1"/>${inner}${hand === 0 ? '' : '<text class="hd" x="-3" y="19" font-size="21">👆</text>'}</svg>`;
    const line = (c, w) => `<path class="ln" pathLength="1" d="M14 46V16H66" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const row = [16, 33, 50, 67].map((x, n) => `<g class="it" style="--n:${n}"><circle cx="${x}" cy="28" r="7" fill="#4f9a3e"/><circle cx="${x}" cy="26" r="3" fill="#e86f8a"/></g>`).join('');
    const box = c => `<rect class="bx" x="14" y="12" width="52" height="34" rx="3" fill="${c}" stroke="#fdfbf4" stroke-width="3"/>`;
    const TIP = {
      fence: ['Draw your fence', 'Drag one finger on the grass. Turn a corner and the fence turns too.', () => pic('t-line', line('#7a5236', 4))],
      path: ['Draw a path', 'Drag one finger where you want to walk.', () => pic('t-line', line('#e9d9b5', 9))],
      row: ['Plant a row', 'Drag for a straight row. Tap for just one.', () => pic('t-row', row)],
      pool: () => ['Make a ' + S.tool, 'Drag a box, then lift your finger. Green fits, red does not.', () => pic('t-box', box(S.tool === 'field' ? '#e0b84a' : '#4db4e6'))],
      place: () => ['Place your ' + S.tool, 'Slide it to the right spot, then lift your finger.', () => pic('t-place', '<rect class="mv" x="8" y="22" width="22" height="20" rx="3" fill="#b5543a" stroke="#fdfbf4" stroke-width="2"/>')],
      erase: ['Rub things out', 'Drag over anything to remove it. You get the pieces back.', () => pic('t-rub', row)],
      move: ['Look around', touch ? 'Use two fingers to move, zoom and turn.' : 'Scroll to zoom in and out.', () => pic('t-two', '<g class="mv"><path d="M28 24V13H46V24Z" fill="#fdfbf4"/><path d="M24 15 37 5 50 15Z" fill="#c0603c"/><text x="29" y="56" font-size="25">✌️</text></g>', 0)],
      limit: () => [`You have ${maxP()} pieces`, `Every ${S.farm ? 'plant, animal, field and barn' : 'plant, lamp and pool'} uses 1. Fences and paths are free.`, () => pic('', `<text x="42" y="28" font-size="17" text-anchor="middle">${S.farm ? '🌳 🐄' : '🌷 💡'}</text><text x="42" y="51" font-size="14" font-weight="800" fill="#2b2420" text-anchor="middle">1 each</text>`, 0)] };
    const OF = { fence: 'fence', path: 'path', tree: 'row', bush: 'row', flowers: 'row', lamp: 'row', animal: 'row', pool: 'pool', pond: 'pool', field: 'pool', barn: 'place', silo: 'place', erase: 'erase' };
    css.textContent += `
    #dhTip{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 56px);transform:translateX(-50%);width:min(358px,calc(100vw - 20px));box-sizing:border-box;z-index:82;display:flex;gap:10px;background:#fffaf0;color:#2b2420;border-radius:18px;padding:10px;box-shadow:0 6px 20px rgba(0,0,0,.2);font:600 13px/1.35 Poppins,system-ui,sans-serif;pointer-events:none;transition:opacity .15s}
    #dhTip[hidden]{display:none}#dhTip.away{opacity:0;visibility:hidden;transition:opacity .15s,visibility 0s .15s}#dhTip.away .tp *{animation:none}#dhTip.away button{pointer-events:none}#dhTip .tp{width:84px;height:64px;flex:none}#dhTip .tx{flex:1;min-width:0}#dhTip b{display:block;font:800 14.5px/1.25 Poppins,system-ui,sans-serif}
    #dhTip .bt{display:flex;align-items:center;gap:4px;margin-top:6px}#dhTip button{pointer-events:auto;border:0;border-radius:12px;min-height:36px;padding:0 14px;font:800 13px Poppins,system-ui,sans-serif;background:#ffcb3d;color:#2b2420}#dhTip button.sk{background:none;color:#7a6a58;font-weight:700;padding:0 10px}
    #dhQ{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);right:10px;z-index:84;border:0;border-radius:50%;width:38px;height:38px;background:rgba(255,250,240,.95);box-shadow:0 3px 10px rgba(0,0,0,.2);font:800 17px Poppins,system-ui,sans-serif;color:#2b2420}#dhQ[hidden]{display:none}
    body.dh-on #vtoast{z-index:90;bottom:auto;top:calc(env(safe-area-inset-top,0px) + 56px);width:max-content;max-width:min(330px,88vw);box-sizing:border-box}   /* it sat behind the tray while you build, so nobody could read "It doesn't fit there" or "garden is full" */
    @media (max-width:379px){#dhHint{font-size:11px;padding:7px 10px}#dhT .sl1{gap:4px}#dhT .tab{padding:6px 8px;white-space:nowrap;font-size:11.5px}#dhT .cnt{font-size:12px}#dhT .ib{min-width:32px;padding:0 5px}#dhT .dn2{padding:0 9px}#dhFs{gap:4px;padding:5px}#dhFs button{padding:4px 5px;font-size:10.5px;gap:3px;white-space:nowrap}#dhFs i{width:12px}}
    #dhTip .tp *{animation-duration:2.4s;animation-iteration-count:5;animation-timing-function:ease-in-out;animation-fill-mode:both}
    #dhTip .t-line .ln{stroke-dasharray:1;animation-name:tpL}@keyframes tpL{0%,8%{stroke-dashoffset:1}75%,100%{stroke-dashoffset:0}}#dhTip .t-line .hd{animation-name:tpH;animation-timing-function:linear}@keyframes tpH{0%,8%{transform:translate(6px,44px)}32%{transform:translate(6px,14px)}75%,100%{transform:translate(58px,14px)}}
    #dhTip .t-row .hd,#dhTip .t-rub .hd{animation-name:tpR}@keyframes tpR{0%,8%{transform:translate(8px,28px)}75%,100%{transform:translate(59px,28px)}}#dhTip .t-row .it{animation-name:tpI;animation-delay:calc(var(--n)*.42s)}@keyframes tpI{0%,8%{opacity:0}16%,100%{opacity:1}}#dhTip .t-rub .it{animation-name:tpO;animation-delay:calc(var(--n)*.42s)}@keyframes tpO{0%,10%{opacity:1}20%,100%{opacity:.12}}
    #dhTip .t-box .bx{transform-origin:14px 12px;animation-name:tpB}@keyframes tpB{0%,8%{transform:scale(.12)}75%,100%{transform:scale(1)}}#dhTip .t-box .hd{animation-name:tpD}@keyframes tpD{0%,8%{transform:translate(8px,12px)}75%,100%{transform:translate(56px,42px)}}
    #dhTip .t-place .mv{animation-name:tpP}@keyframes tpP{0%,8%{transform:none}75%,100%{transform:translate(38px,0)}}#dhTip .t-place .hd{animation-name:tpQ}@keyframes tpQ{0%,8%{transform:translate(12px,38px)}75%,100%{transform:translate(50px,38px)}}
    #dhTip .t-two .mv{animation-name:tpM}@keyframes tpM{0%,100%{transform:none}35%{transform:translate(14px,2px)}70%{transform:translate(-14px,-2px)}}
    @media (prefers-reduced-motion:reduce){#dhTip .tp *{animation:none}#dhTip .tp .hd{transform:translate(50px,30px)}}`;
    const el = mk('dhTip'), q = mk('dhQ', 'button'); q.textContent = '?'; q.setAttribute('aria-label', 'Show the tips again'); el.setAttribute('role', 'status');
    let cur = '', curTool = '', wait = 0, left = 0;
    const next = () => seen.has('skip') ? '' : [OF[S.tool], 'move', 'limit'].find(k => k && !seen.has(k)) || '';
    const ring = () => { const c = tr.querySelector('.cnt'); if (c) c.classList.toggle('ring', cur === 'limit' && !el.hidden); };
    function show(k) { clearTimeout(wait); wait = 0; el.classList.remove('away'); if (!k) { cur = ''; el.hidden = true; ring(); return; }
      if (k === cur && curTool === S.tool && !el.hidden) { ring(); return; } if (k !== cur) left = 3; cur = k; curTool = S.tool; hideHint(); const t = typeof TIP[k] === 'function' ? TIP[k]() : TIP[k];
      el.innerHTML = `${t[2]()}<div class="tx"><b>${t[0]}</b>${t[1]}<div class="bt"><button data-t="ok">Got it</button><button class="sk" data-t="skip">Skip tips</button></div></div>`; el.hidden = false; ring(); }
    const done = (k, ms) => { seen.add(k); keep(); clearTimeout(wait); if (!ms) return show(next()); wait = setTimeout(() => { wait = 0; sync(); }, ms); };
    function sync() { if (!building() || S.orbiting) return off(); q.hidden = false; if (S.stroke || g2 || wait) return; show(cur && !seen.has(cur) && (cur === 'move' || cur === 'limit') ? cur : next()); }
    function off() { clearTimeout(wait); wait = 0; cur = ''; el.hidden = true; q.hidden = true; }
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !cur) return; if (b.dataset.t === 'skip') { seen.add('skip'); keep(); return show(''); } done(cur); });
    q.addEventListener('click', () => { if (!building()) return; if (cur && !el.hidden) { seen.add('skip'); keep(); return show(''); } seen.clear(); keep(); show(next()); });
    return { sync, off, on: () => !el.hidden,
      away() { if (cur) el.classList.add('away'); },   // a finger is down: out of the way at once
      tool() { if (!building()) return; const k = OF[S.tool]; clearTimeout(wait); wait = 0; if (!seen.has('skip') && !seen.has(k)) show(k); else sync(); },
      stroke(tool, made) { const k = cur; if (!k) return; if (made && k === OF[tool]) return done(k, 700); if (made && k === 'limit' && --left <= 0) return done(k); sync(); el.classList.remove('away'); },
      moved() { if (cur === 'move') return done('move', 700); sync(); } }; })();

  // ================= the home on the plot =================
  function garden() { if (!S.L) return; S.L.set(S.rec, S.rec.b, S.house && S.house.userData.door); tagDio(); M.kick(); if (S.L.busy()) loop(); }
  function rebuild() { if (S.house) S.dirty = true; if (S.house) { S.grp.remove(S.house); S.house.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); }
    S.house = D.mesh(Object.assign({}, S.rec, { g: [], f: [], nodp: 1 }), 1); S.house.position.y = 0.32; S.grp.add(S.house); garden(); }
  function fresh() { const R = { v: 3, n: S.N, st: S.farm ? 'farm' : 'city', b: SIZES[S.farm ? 'farm' : 'city'].medium.map(x => x.slice()), r: 'gable', wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', fs: 'wood', fe: [], pt: [], s: [], a: [] };
    if (S.farm) { R.wc = '#f7f5ef'; R.rc = '#b5543a'; R.dc = '#47684a'; R.fs = 'wood'; } else D.hsApply(R, 'suburb'); return R; }
  // 18 Dec (Dev, one app): the phone's Back closes the builder first (asks once if not saved); inside the app the tab bar hides while you build
  addEventListener('popstate', () => { if (S.ignorePop) { S.ignorePop = false; return; } if (!S.on || !S.hist) return;
    if (S.dirty && !S.sure && !S.done) { S.sure = 1; toast('Not saved yet. Press Back again to leave without saving'); setTimeout(() => { S.sure = 0; }, 3500); try { history.pushState({ dh: 1 }, ''); } catch (e) {} return; }
    if (!S.keep && !S.busy) forget(); S.hist = false; close(); });
  function open(q, saved) { if (S.on) { if (S.q && S.q.id === q.id) return; close(true); } const farm = !/^NC/.test(q.id); if (window.VIN_APPSAY) window.VIN_APPSAY({ t: 'builder', on: true }); if (!S.hist) { try { history.pushState({ dh: 1 }, ''); S.hist = true; } catch (e) {} }
    Object.assign(S, { on: true, done: false, q, farm, N: farm ? 40 : 32, step: 0, seen: new Set([0]), busy: false, size: 'medium', undo: [], az: 0, camKey: '', houseShift: [0, 0], tool: 'fence', stroke: null, opt: { crop: 'wheat', animal: 'cow' }, orbiting: false, drip: null, lowSaid: false, sure: 0, keep: 0, run: (S.run || 0) + 1, base: saved && saved.t0 || 0, last: '',
      where: (farm ? (q.farm ? 'Countryside farm' : (q.town || 'Countryside')) : 'New City · ' + (q.district || '')) + ' · plot ' + (farm ? q.id : q.id.slice(2)) });
    { const v = document.getElementById('vtoast'); if (v) v.hidden = true; }   // "Opening your Dream Home…" is over
    const df = draft(q.id, S.base), R = df || (saved && Array.isArray(saved.b) ? JSON.parse(JSON.stringify(saved)) : fresh());
    if (!Array.isArray(R.a)) R.a = []; if (R.v !== 3 || !R.fe) { R.v = 3; R.fe = []; R.pt = []; R.s = []; R.a = []; if (!R.fs || R.fs === 'none') R.fs = 'wood'; delete R.g; delete R.f; delete R.fl; delete R.pl; }   // old test gardens are not carried over (Dev, 17 Dec)
    S.rec = R; S.rec.n = S.N;
    const base = SIZES[farm ? 'farm' : 'city'], m = S.rec.b; S.size = m.length > 1 ? 'large' : (m[0][4] > 1 ? 'medium' : 'small'); S.houseShift = [m[0][0] - base[S.size][0][0], m[0][1] - base[S.size][0][1]];
    if (window.DH3) DH3.drop(q.id); S.grp = new T.Group(); S.grp.position.set(q.x, 0, q.z); S.grp.rotation.y = q.ry; M.scene.add(S.grp); S.grp.add(S.veilG = veil(q)); S.gridG = gridLines(); S.grp.add(S.gridG);
    S.L = G3.Layer(S.N, farm); S.L.grp.position.y = .52; S.L.onPiece = onPiece; S.grp.add(S.L.grp); S.grp.updateMatrixWorld(); rebuild(); S.L.live = true; S.dirty = !!df; if (df) toast('Your unfinished design is back');
    if (M.hideCard) M.hideCard(); document.body.classList.add('dh-on'); back.hidden = false; tr.hidden = false; draw(); }
  // 24 Dec: the unfinished design is kept on this phone (a reload, a crash, a call or a lost login no longer throws it away). Gone once saved, or when you choose to leave without saving.
  const DK = id => 'vin_dh_draft_' + id, who = () => { const s = M.session(); return s ? String(s.user).toLowerCase() : ''; };
  function draft(id, base) { try { const d = JSON.parse(localStorage.getItem(DK(id)) || 'null'); if (!d) return null; if (Date.now() - d.at > 14 * 864e5 || (d.base || 0) !== base || (d.u && who() && d.u !== who()) || !d.rec || !Array.isArray(d.rec.b) || !d.rec.b.length || !['fe', 'pt', 's', 'a'].every(k => Array.isArray(d.rec[k]))) { localStorage.removeItem(DK(id)); return null; } return d.rec; } catch (e) { return null; } }
  function keepDraft() { if (!S.on || !S.dirty || S.done || S.stroke || !S.rec) return; const t = JSON.stringify(S.rec); if (t === S.last) return; S.last = t; try { localStorage.setItem(DK(S.q.id), JSON.stringify({ u: who() || S.u, at: Date.now(), base: S.base, rec: S.rec })); } catch (e) {} }
  function forget(id) { try { localStorage.removeItem(DK(id || S.q.id)); } catch (e) {} }
  setInterval(keepDraft, 1500); addEventListener('pagehide', keepDraft); document.addEventListener('visibilitychange', () => { if (document.hidden) keepDraft(); });
  function close(quiet) { farClip(false); diorama(false); const id = S.q && S.q.id; if (window.VIN_APPSAY) window.VIN_APPSAY({ t: 'builder', on: false }); if (S.hist && !quiet) { S.hist = false; S.ignorePop = true; try { history.back(); } catch (e) { S.ignorePop = false; } } document.body.classList.remove('dh-on'); back.hidden = true; hint.hidden = true; tips.off(); fsRow.hidden = true; S.dirty = false; S.stroke = null; S.on = false; S.done = false; tr.hidden = true; pick.hidden = true; M.controls.enabled = true; ptrs.clear(); g2 = null;
    if (S.grp) { M.scene.remove(S.grp); S.grp.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); });
      [S.veilG, S.gridG].forEach(g => g && g.traverse(o => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } })); S.veilG = S.gridG = S.ghost = S.dioG = S.veilM = null; S.drip = null; if (S.L) S.L.dispose(); S.grp = null; S.house = null; S.L = null; } if (id && M.closed) M.closed(id); if (!quiet) M.kick(); }
  function save() { if (S.busy) return; flush(); const se = M.session(), out = 'Your login ran out. Your design is kept: log in again on the Me tab, then open your plot'; if (!se) { S.keep = 1; S.dirty = true; keepDraft(); toast(out); return; } S.busy = true; draw();
    const id = S.q.id, run = S.run, here = () => S.on && S.run === run;   // you may leave (or open your other plot) before the answer comes
    const R = Object.assign({}, S.rec, { v: 3, t0: Math.floor(Date.now() / 1000) * 1000 + (S.rec.hs ? 700 + D.HSTYLES.findIndex(h => h[0] === S.rec.hs) : 0) }); delete R._open; S.dirty = true; keepDraft();
    const fail = m => { if (here()) { S.busy = false; S.keep = 1; draw(); } toast(m); };
    Promise.race([M.api({ action: 'land_build', token: se.token, plot: id, rec: R }), new Promise((_, no) => setTimeout(no, 25000))]).then(r => {
      if (r && r.ok) { forget(id); if (M.saved) M.saved(id, r.rec || R); if (here()) { S.busy = false; S.done = true; S.dirty = false; drawDone(); } else toast('Your Dream Home is saved'); }
      else fail(r && r.error === 'no session' ? out : r && r.msg ? r.msg : 'Could not save, try again in a minute. Your design is kept'); }).catch(() => fail('No internet right now. Your design is kept, try again')); }
  const _draw = draw; draw = function () { const was = S.inGarden; _draw(); S.inGarden = building(); tips.sync(); if (S.inGarden && !was && !S.hinted && !tips.on()) { S.hinted = 1; showHint(); } };   // eslint-disable-line no-func-assign

  // ---------- after Save: share a story picture of the home (16 Dec, Dev) ----------
  function drawDone() { tr.innerHTML = `<div class="hd"><b>🏡 Saved!</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div>
      <p class="q" style="margin:10px 0 12px;font-size:14px;color:#2b2420">Everyone can see your Dream Home on the map now.</p>
      <div class="ft"><button class="b" data-a="close">Done</button><button class="s" data-a="share">📸 Share my home</button></div>`; }
  tr.addEventListener('click', e => { const b = e.target.closest('[data-a=share]'); if (b && S.done) sharePic(); }, true);
  const STYLE_NAME = { suburb: 'Suburban', spanish: 'Spanish', modern: 'Modern' };
  function snap() {   // the home from a 3/4 angle, square, straight from the map's own picture
    const cam = M.camera, ctl = M.controls, q = S.q, c = Math.cos(q.ry), sn = Math.sin(q.ry), k = (S.farm ? 1.25 : 1) * Math.max(1, Math.min(1.85, .95 / cam.aspect)), L = (a, b) => [q.x + a * c + b * sn, q.z - a * sn + b * c];
    const keepP = cam.position.clone(), keepT = ctl.target.clone(), [px, pz] = L(-20 * k, 30 * k), [tx, tz] = L(0, 2);
    cam.position.set(px, 24 * k, pz); ctl.target.set(tx, 3, tz); cam.lookAt(ctl.target); cam.updateMatrixWorld();
    M.renderer.render(M.scene, cam); const src = M.renderer.domElement, side = Math.min(src.width, src.height * 0.8), out = document.createElement('canvas'); out.width = out.height = 900;
    out.getContext('2d').drawImage(src, (src.width - side) / 2, (src.height - side) / 2 - side * 0.02, side, side, 0, 0, 900, 900);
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
  window.VDH = { open, close, state: S, starter, fitPlot, undo };   // also used by the preview tests
})();
