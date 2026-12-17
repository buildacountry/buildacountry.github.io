/* Vinland · DREAM HOME IN PLACE · TEST MAP ONLY (/map-test/). 16 Dec first version; 17 Dec DRAW TO BUILD (Dev: Clash of Clans walls + Tiny Glade feel).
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
  const TOOLS = [['fence', '🚧', 'Fence'], ['path', '🟫', 'Path'], ['tree', '🌳', 'Trees'], ['bush', '🌿', 'Bushes'], ['flowers', '🌷', 'Flowers']];   // Round 2: Pool, Lamps, Eraser (+ Fields, Pond in the Countryside)
  const MAX = { city: 80, farm: 120 };   // plants (later lamps + pools) count; fences and paths don't (asked Dev, 17 Dec)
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
  #dhRoof{width:46px;height:30px;display:block;margin:0 auto 2px}body.dh-on > *:not(#scene):not(#vtoast):not(#dhT):not(#dhPick):not(#dhBack):not(#dhFs):not(#dhHint):not(.dhShare):not(script):not(style){visibility:hidden!important}body.dh-on #labels{display:none!important}
  #dhBack{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;z-index:84;border:0;border-radius:18px;height:38px;padding:0 14px;background:rgba(255,250,240,.95);box-shadow:0 3px 10px rgba(0,0,0,.2);font:800 14px Poppins,system-ui;color:#2b2420}#dhBack[hidden]{display:none}
  #dhFs{position:fixed;left:50%;transform:translateX(-50%);z-index:81;display:flex;gap:6px;background:#fffaf0;border-radius:20px;padding:6px;box-shadow:0 6px 18px rgba(0,0,0,.22)}#dhFs[hidden]{display:none}
  #dhFs button{border:2px solid #eadfca;background:#fff;border-radius:14px;padding:4px 9px;font:800 11.5px Poppins,system-ui;color:#2b2420;display:flex;align-items:center;gap:5px}#dhFs button.on{border-color:#e0a91c;background:#fff6d8}#dhFs i{display:inline-block;width:18px;height:10px;border-radius:3px;border:1.5px solid #2b2420}
  #dhHint{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 14px);transform:translateX(-50%);z-index:83;background:rgba(43,36,32,.88);color:#fff;border-radius:16px;padding:7px 13px;font:700 12.5px Poppins,system-ui;white-space:nowrap;pointer-events:none;transition:opacity .5s}#dhHint[hidden]{display:none}
  #dhT .cnt.bump{animation:dhb .25s}@keyframes dhb{40%{transform:scale(1.18)}}#dhT .cnt.full{color:#b23a26}
  #dhT .row button.tl{width:62px}#dhT .row button.tl.on{border-color:#2b2420;background:#2b2420;color:#fff;box-shadow:0 3px 0 #000}`;
  document.head.appendChild(css);
  const mk = (id, tag) => { const e = document.createElement(tag || 'div'); e.id = id; e.hidden = true; document.body.appendChild(e); return e; };
  const tr = mk('dhT'), pick = mk('dhPick'), fsRow = mk('dhFs'), hint = mk('dhHint'), back = mk('dhBack', 'button'); back.textContent = '← Back';
  back.addEventListener('click', () => { if (S.dirty && !S.sure) { S.sure = 1; toast('Not saved yet. Tap Back again to leave without saving'); setTimeout(() => { S.sure = 0; }, 3500); return; } close(); });
  const roofSvg = k => `<svg id="dhRoof" viewBox="0 0 46 30"><rect x="9" y="15" width="28" height="13" fill="#f3e3c8" stroke="#2b2420" stroke-width="1.5"/>${k === 'gable' ? '<path d="M6 16 L23 3 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : k === 'hip' ? '<path d="M6 16 L16 5 L30 5 L40 16 Z" fill="#c0603c" stroke="#2b2420" stroke-width="1.5"/>' : '<rect x="7" y="11" width="32" height="5" fill="#3a3a3a" stroke="#2b2420" stroke-width="1.5"/>'}</svg>`;
  const sizeSvg = k => { const r = k === 'small' ? [16, 14, 14, 12] : k === 'medium' ? [12, 11, 22, 16] : [9, 10, 22, 18]; return `<svg viewBox="0 0 46 34" width="46" height="34"><rect x="1" y="1" width="44" height="32" rx="3" fill="#cfe3b4" stroke="#8aa86a"/><rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="#c0603c" stroke="#2b2420" stroke-width="1.2"/>${k === 'large' ? '<rect x="32" y="16" width="7" height="12" fill="#8d8a85" stroke="#2b2420" stroke-width="1.2"/>' : ''}</svg>`; };
  const toast = m => M.toast && M.toast(m, 2400);

  // ================= the trays =================
  function draw() { if (!S.on) return; const R = S.rec, st = STEPS[S.step] ? STEPS[S.step][0] : 'save';
    tr.classList.toggle('slim', SLIM(st)); setBuild(SLIM(st));
    if (SLIM(st)) return drawSlim();
    const chips = STEPS.map(([k, n], i) => `<button data-s="${i}" class="${i === S.step ? 'on' : S.seen.has(i) ? 'dn' : ''}">${i + 1} ${n}</button>`).join('');
    let body = '';
    if (st === 'style') body = S.farm ? `<p class="q">Your Countryside home is a farmhouse. Pick its colours in step 3.</p><div class="cards"><div class="cd on"><i>🏡</i>Farmhouse<small>wood and brick</small></div></div>`
      : `<p class="q">Pick a style</p><div class="cards">${CITY_STYLES.map(([k, n, e]) => `<button class="cd${R.hs === k ? ' on' : ''}" data-hs="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    else if (st === 'size') body = `<p class="q">How big? <span style="font-weight:600">Long-press the house to move it.</span></p><div class="cards">${SIZE_NAMES.map(([k, n, s]) => `<button class="cd${S.size === k ? ' on' : ''}" data-sz="${k}"><i>${sizeSvg(k)}</i>${n}<small>${s}</small></button>`).join('')}</div>`;
    else if (st === 'color') { const row = (lab, key) => `<p class="q">${lab}</p><div class="sw">${PAL[key].map(c => `<button data-c="${key}" data-v="${c}" class="${R[key] === c ? 'on' : ''}" style="background:${c}" aria-label="${lab} ${c}"></button>`).join('')}</div>`; body = row('Walls', 'wc') + row('Roof', 'rc') + row('Door', 'dc'); }
    else if (st === 'roof') body = `<p class="q">Roof shape</p><div class="cards">${ROOFS.map(([k, n]) => `<button class="cd${R.r === k ? ' on' : ''}" data-r="${k}">${roofSvg(k)}${n}</button>`).join('')}</div>`;
    else body = `<p class="q" style="font-size:14px;color:#2b2420">Your Dream Home is ready: ${R.s.length} plant${R.s.length === 1 ? '' : 's'}${R.fl.length ? ', a ' + R.fs + ' fence' : ''}${R.pl.length ? ', ' + R.pl.length + ' path' + (R.pl.length > 1 ? 's' : '') : ''}.</p>`;
    tr.innerHTML = `<div class="hd"><b>🏡 Dream Home</b><small>${esc(S.where)}</small><button class="x" data-a="close" aria-label="Close">✕</button></div>${st === 'save' ? '' : `<div class="st">${chips}</div>`}<div class="bd">${body}</div>
      <div class="ft">${S.step ? '<button class="b" data-a="back">‹ Back</button>' : ''}${st === 'save' ? `<button class="s" data-a="save">${S.busy ? 'Saving…' : '✓ Save my home'}</button>` : '<button class="n" data-a="next">Next ›</button>'}</div>`;
    { const on = tr.querySelector('.st .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    camFor(st); }
  const maxP = () => MAX[S.farm ? 'farm' : 'city'];
  function drawSlim() {
    tr.innerHTML = `<div class="sl1"><button class="tab" data-s="0">🏠 House</button><span class="cnt">🌳 ${S.rec.s.length}/${maxP()}</span>
      <button class="ib" data-a="mute" aria-label="Sound">${G3.SFX.muted ? '🔇' : '🔊'}</button><button class="ib" data-a="undo" aria-label="Undo" ${S.undo.length ? '' : 'disabled'}>↶</button><button class="dn2" data-a="done">Done</button></div>
      <div class="row"><button class="so" data-a="starter">✨ Start me off</button>${TOOLS.map(([k, e, n]) => `<button class="tl${S.tool === k ? ' on' : ''}" data-tool="${k}"><i>${e}</i>${n}</button>`).join('')}</div>`;
    drawFs(); camFor('garden'); }
  function drawFs() { if (!S.on || S.tool !== 'fence' || !SLIM(STEPS[S.step] ? STEPS[S.step][0] : '')) { fsRow.hidden = true; return; }
    fsRow.innerHTML = FENCES.map(([k, n, c]) => `<button data-fs="${k}" class="${S.rec.fs === k ? 'on' : ''}"><i style="background:${c}"></i>${n}</button>`).join('');
    fsRow.style.bottom = (innerHeight - tr.getBoundingClientRect().top + 10) + 'px'; fsRow.hidden = false; }
  fsRow.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; if (b.dataset.fs !== S.rec.fs) { snapshot(); S.rec.fs = b.dataset.fs; garden(); S.dirty = true; } drawFs(); drawUndo(); });
  function count(bump) { const c = tr.querySelector('.cnt'); if (!c) return; c.textContent = `🌳 ${S.rec.s.length}/${maxP()}`; c.classList.toggle('full', S.rec.s.length >= maxP());
    if (bump && c.animate) c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 250 }); }   // no forced page layout (slow phones)
  function drawUndo() { const u = tr.querySelector('[data-a=undo]'); if (u) u.disabled = !S.undo.length; }
  tr.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.on) return; const R = S.rec, d = b.dataset; G3.SFX.wake();
    if (d.a === 'close') return close(); if (S.done || d.a === 'share') return;
    if (d.a === 'next') { S.step++; S.seen.add(S.step); return draw(); } if (d.a === 'back') { S.step = S.step === SAVE ? GARDEN : S.step - 1; return draw(); } if (d.a === 'save') return save();
    if (d.a === 'done') { S.step = SAVE; return draw(); } if (d.a === 'undo') return undo();
    if (d.a === 'mute') { G3.SFX.muted = !G3.SFX.muted; b.textContent = G3.SFX.muted ? '🔇' : '🔊'; return; }
    if (d.a === 'starter') return openStarter();
    if (d.tool) { S.tool = d.tool; tr.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', x.dataset.tool === S.tool)); drawFs(); return; }
    if (d.s) { S.step = +d.s; S.seen.add(S.step); return draw(); }
    if (d.hs) { D.hsApply(R, d.hs); delete R.ds; }
    if (d.sz) { snapshot(); S.size = d.sz; const dx = S.houseShift || [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => [x[0] + dx[0], x[1] + dx[1], x[2] + dx[0], x[3] + dx[1], x[4], x[5]]); if (!houseOK(R.b)) { S.houseShift = [0, 0]; R.b = SIZES[S.farm ? 'farm' : 'city'][d.sz].map(x => x.slice()); } rebuild(); dropBlocked(); }
    if (d.c) R[d.c] = d.v; if (d.r) R.r = d.r;
    rebuild(); draw(); });

  // ================= the plot, in metres (x right, z toward the front gate), hidden 0.5 m grid =================
  const U = G3.U, N = () => S.N, H = () => S.N / 2, W = () => S.N / 2, DD = () => S.farm ? 20 : 14;
  const snapU = v => Math.round(v / U) * U, toH = v => Math.round((v + H()) / U), fromH = h => h * U - H();
  const J0 = () => S.farm ? 0 : 2, J1 = () => S.farm ? 39 : 29;
  function houseOK(b) { for (const x of b) if (x[0] < 2 || x[2] > N() - 3 || x[1] < J0() + 2 || x[3] > J1() - 4) return false; return true; }   // inside the fence + 1 m, at least 3 m of front garden
  const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0; return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
  function fenceSegs() { const out = []; S.rec.fl.forEach(ln => { for (let k = 0; k + 3 < ln.length; k += 2) out.push([fromH(ln[k]), fromH(ln[k + 1]), fromH(ln[k + 2]), fromH(ln[k + 3])]); }); if (S.stroke && S.stroke.tool === 'fence' && S.stroke.live) { const v = S.stroke.V, e = S.stroke.live; out.push([v[v.length - 1][0], v[v.length - 1][1], e[0], e[1]]); } return out; }
  // can a plant grow at (hx, hz)? (no pop-ups: a blocked spot just doesn't grow)
  function plantOK(k, hx, hz, o) { o = o || {}; const L = G3.look(k, hx, hz), r = G3.RAD[k] * L.size, x = fromH(hx) + L.dx, z = fromH(hz) + L.dz, m = r * .8 + .3;
    if (x < -W() + m || x > W() - m || z < -DD() + m || z > DD() - m) return false;
    if (S.L.inHouse(x, z, r * .7 + .3) || S.L.inCorr(x, z, r * .6)) return false;
    for (const s of o.fs || fenceSegs()) if (segD(x, z, s[0], s[1], s[2], s[3]) < r * .6 + .25) return false;
    for (const p of S.L.pathPts) if (Math.hypot(x - p[0], z - p[1]) < .62 + r * .55) return false;
    if (o.free) return true;
    if (S.rec.s.length >= maxP()) return false;
    for (const p of S.rec.s) { if (p[1] === hx && p[2] === hz) return false; const Lo = G3.look(p[0], p[1], p[2]), ro = G3.RAD[p[0]] * Lo.size; if (Math.hypot(x - fromH(p[1]) - Lo.dx, z - fromH(p[2]) - Lo.dz) < (r + ro) * .82) return false; }
    return true; }
  function dropBlocked() { S.L.live = false; S.L.set(S.rec, S.rec.b, S.house && S.house.userData.door); S.L.live = true; const fs = fenceSegs(), keep = S.rec.s.filter(p => plantOK(p[0], p[1], p[2], { free: true, fs })), n = S.rec.s.length - keep.length; S.rec.s = keep; if (n) toast(n + ' plant' + (n > 1 ? 's were' : ' was') + ' in the way and came off'); }
  function snapshot() { S.undo.push(JSON.stringify({ fl: S.rec.fl, pl: S.rec.pl, s: S.rec.s, b: S.rec.b, fs: S.rec.fs, sh: S.houseShift, size: S.size })); if (S.undo.length > 20) S.undo.shift(); }
  function restore(u, quiet) { const o = JSON.parse(u); Object.assign(S.rec, { fl: o.fl, pl: o.pl, s: o.s, b: o.b, fs: o.fs }); S.houseShift = o.sh; S.size = o.size; if (quiet) S.L.live = false; rebuild(); S.L.live = true; }
  function undo() { const u = S.undo.pop(); if (!u) return; restore(u, true); draw(); G3.SFX.pat(); }

  // ================= drawing: one finger =================
  const ray = new T.Raycaster(), ndc = new T.Vector2(), gplane = new T.Plane(new T.Vector3(0, 1, 0), -0.52), hitV = new T.Vector3(), cv = M.renderer.domElement;
  function worldAt(x, y) { const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, M.camera); return ray.ray.intersectPlane(gplane, hitV) ? hitV.clone() : null; }
  function localAt(x, y) { const w = worldAt(x, y); if (!w) return null; const q = S.q, dx = w.x - q.x, dz = w.z - q.z, c = Math.cos(q.ry), sn = Math.sin(q.ry); return [dx * c - dz * sn, dx * sn + dz * c]; }
  const clampP = p => [Math.max(-W(), Math.min(W(), p[0])), Math.max(-DD(), Math.min(DD(), p[1]))];
  function joinTo(p, skipLine) { let best = null, bd = .9; S.rec.fl.forEach((ln, li) => { if (li === skipLine) return; for (let k = 0; k + 1 < ln.length; k += 2) { const v = [fromH(ln[k]), fromH(ln[k + 1])], d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < bd) { bd = d; best = v; } } });
    if (!best) { const e = []; if (Math.abs(p[0] + W()) < .5) e.push(-W()); if (Math.abs(p[0] - W()) < .5) e.push(W()); const ez = []; if (Math.abs(p[1] + DD()) < .5) ez.push(-DD()); if (Math.abs(p[1] - DD()) < .5) ez.push(DD()); if (e.length || ez.length) best = [e.length ? e[0] : p[0], ez.length ? ez[0] : p[1]]; }
    return best; }
  const A45 = Math.PI / 4;
  function snapDir(dx, dz) { const a = Math.atan2(dz, dx), s = Math.round(a / A45) * A45; return Math.abs(a - s) < 0.21 ? [Math.cos(s), Math.sin(s)] : [dx / Math.hypot(dx, dz), dz / Math.hypot(dx, dz)]; }   // within ~12° of a straight or 45° line: snap to it
  function startStroke(x, y) { const p0 = localAt(x, y); if (!p0) return; const p = clampP(p0), t = S.tool;
    S.stroke = { tool: t, pre: JSON.stringify({ fl: S.rec.fl, pl: S.rec.pl, s: S.rec.s, b: S.rec.b, fs: S.rec.fs, sh: S.houseShift, size: S.size }), fx: x, fy: y, posts: 0, tTry: 0, got: 0, t0: performance.now() };
    if (t === 'fence') { const j = joinTo(p) || [snapU(p[0]), snapU(p[1])]; S.stroke.V = [j]; S.stroke.live = null; S.stroke.trail = []; S.stroke.idx = S.rec.fl.length; S.rec.fl.push(j.map(toH)); S.rec._open = S.stroke.idx; }
    else if (t === 'path') { S.stroke.raw = [p]; S.stroke.idx = S.rec.pl.length; S.rec.pl.push([toH(p[0]), toH(p[1])]); S.stroke.len = 0; }
    hideHint(); loop(); }
  function stepStroke(now) { const st = S.stroke; if (!st) return; const p0 = localAt(st.fx, st.fy); if (!p0) return; const p = clampP(p0);
    if (st.tool === 'fence') return fenceStep(st, p);
    if (st.tool === 'path') return pathStep(st, p);
    brushStep(st, p0, now); }
  function fenceStep(st, p) { const V = st.V, a = V[V.length - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d < .3 && !st.live) return;
    if (!st.dir && d > 1.2) st.dir = snapDir(p[0] - a[0], p[1] - a[1]);
    if (st.dir) { const proj = (p[0] - a[0]) * st.dir[0] + (p[1] - a[1]) * st.dir[1], perp = Math.abs((p[0] - a[0]) * st.dir[1] - (p[1] - a[1]) * st.dir[0]);
      if ((perp > 1.4 && proj > 1) || proj < -.6) {   // the finger turned: a corner where the straight part ended
        const L = Math.max(U, snapU(Math.max(proj, 0))), c = clampP([snapU(a[0] + st.dir[0] * L), snapU(a[1] + st.dir[1] * L)]);
        if (Math.hypot(c[0] - a[0], c[1] - a[1]) > .4 && V.length < 40) { V.push(c); st.dir = null; st.live = p; }
      } else st.live = [a[0] + st.dir[0] * Math.max(0, proj), a[1] + st.dir[1] * Math.max(0, proj)]; }
    else st.live = p;
    liveFence(st); garden(); }
  function liveFence(st) { const v = st.V.concat(st.live ? [st.live] : []); S.rec.fl[st.idx] = v.flatMap(q => [(q[0] + H()) / U, (q[1] + H()) / U]); }   // while drawing: exact (unsnapped) so posts stay put
  function pathStep(st, p) { const raw = st.raw, a = raw[raw.length - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d < .35) return; raw.push(p); st.len += d;
    if (raw.length > 400) return;
    let P = raw; for (let it = 0; it < 2; it++) { const o = [P[0]]; for (let k = 0; k + 1 < P.length; k++) { const A = P[k], B = P[k + 1]; o.push([A[0] * .75 + B[0] * .25, A[1] * .75 + B[1] * .25], [A[0] * .25 + B[0] * .75, A[1] * .25 + B[1] * .75]); } o.push(P[P.length - 1]); P = o; }   // Chaikin: wobbles out
    P = rdp(P, .28); const out = []; P.forEach(q => { const h = [toH(q[0]), toH(q[1])], l = out.length; if (!l || out[l - 2] !== h[0] || out[l - 1] !== h[1]) out.push(h[0], h[1]); }); S.rec.pl[st.idx] = out.slice(0, 160);
    if (st.len - (st.lastPat || 0) > 1.1) { st.lastPat = st.len; G3.SFX.pat(); S.L.puff(p[0], p[1], '#e3d3b0', 3); buzz(); } garden(); }
  function rdp(P, e) { if (P.length < 3) return P; let md = 0, mi = 0; const a = P[0], b = P[P.length - 1]; for (let k = 1; k < P.length - 1; k++) { const d = segD(P[k][0], P[k][1], a[0], a[1], b[0], b[1]); if (d > md) { md = d; mi = k; } }
    return md > e ? rdp(P.slice(0, mi + 1), e).slice(0, -1).concat(rdp(P.slice(mi), e)) : [a, b]; }
  function brushStep(st, p, now) { const k = st.tool, gap = k === 'tree' ? 70 : 45; if (now - st.tTry < gap) return; st.tTry = now;   // slow drag = more tries on the same spot = denser
    if (S.rec.s.length >= maxP()) { st.full = 1; return; }
    const fs = fenceSegs(); for (let n = 0; n < 3; n++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * G3.BRUSH[k], hx = toH(p[0] + Math.cos(a) * r), hz = toH(p[1] + Math.sin(a) * r);
      if (plantOK(k, hx, hz, { fs })) { S.rec.s.push([k, hx, hz]); st.got++; garden(); count(true); break; } } }
  function endStroke() { const st = S.stroke; if (!st) return; S.stroke = null;
    if (st.tool === 'fence') { let V = st.V.slice(); if (st.live) { let e = [snapU(st.live[0]), snapU(st.live[1])]; const j = joinTo(e, st.idx) || (V.length > 2 && Math.hypot(e[0] - V[0][0], e[1] - V[0][1]) < 1.2 ? V[0] : null); if (j) e = j; e = clampP(e); if (Math.hypot(e[0] - V[V.length - 1][0], e[1] - V[V.length - 1][1]) > .4) V.push(e); }
      delete S.rec._open; if (V.length < 2) S.rec.fl.splice(st.idx, 1); else S.rec.fl[st.idx] = V.flatMap(v => [toH(v[0]), toH(v[1])]);
      S.L.live = false; garden(); S.L.live = true; dropBlocked(); garden(); }   // settle on the hidden grid without popping again
    if (st.tool === 'path' && S.rec.pl[st.idx] && S.rec.pl[st.idx].length < 4) S.rec.pl.splice(st.idx, 1);
    if (st.full) toast(`Your garden is full (${maxP()} plants)`);
    if (st.pre !== JSON.stringify({ fl: S.rec.fl, pl: S.rec.pl, s: S.rec.s, b: S.rec.b, fs: S.rec.fs, sh: S.houseShift, size: S.size })) { S.undo.push(st.pre); if (S.undo.length > 20) S.undo.shift(); S.dirty = true; }   // one stroke = one undo
    garden(); drawUndo(); count(); }
  function cancelStroke() { const st = S.stroke; if (!st) return; S.stroke = null; delete S.rec._open; restore(st.pre, true); count(); }   // a second finger came: it was a camera move after all
  // pieces popping in: sound, puff, buzz
  let lastRustle = 0, lastBuzz = 0;
  const buzz = () => { const t = performance.now(); if (navigator.vibrate && t - lastBuzz > 45) { lastBuzz = t; try { navigator.vibrate(5); } catch (e) {} } };   // Android only; iPhones skip quietly
  function onPiece(kind, n, x, z) { const t = performance.now();
    if (kind === 'post') { if (S.stroke && S.stroke.tool === 'fence') G3.SFX.tok(S.stroke.posts++); else if (t - lastRustle > 50) { lastRustle = t; G3.SFX.tok(n % 12); } S.L.puff(x, z, '#d9c9a3', 4); buzz(); return; }
    if (t - lastRustle > 55) { lastRustle = t; G3.SFX.rustle(); } S.L.puff(x, z, kind === 'flowers' ? '#f2a7bd' : '#7aab55', kind === 'tree' ? 6 : 4); buzz(); }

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
  function setBuild(on) { M.controls.enabled = !on; if (!on) { ptrs.clear(); g2 = null; if (S.stroke) endStroke(); } farClip(on); diorama(on); }
  // 17 Dec: DIORAMA while drawing: the rest of the map goes away and your plot sits on a soft base (Tiny Glade feel). The map draws ~3.9 million
  // triangles here otherwise (most of its big meshes are never culled), far too much for a budget phone while you paint. Card steps keep the full map.
  const DL = 5;   // the diorama's own render layer
  function diorama(on) { if (!S.grp) return; const c = M.camera;
    if (on && !S.dio) { S.dio = { mask: c.layers.mask, sh: [] }; c.layers.set(DL);   // the camera sees only layer 5: your plot (the map can switch its areas on and off, it doesn't matter)
      M.scene.traverse(o => { if (o.isLight) { o.layers.enable(DL); if (o.shadow && o.shadow.camera) { S.dio.sh.push([o.shadow.camera, o.shadow.camera.layers.mask]); o.shadow.camera.layers.set(DL); } } });
      if (S.veilM) S.veilM.opacity = 1; if (S.plinth) S.plinth.visible = true; tagDio(); M.kick(); }
    else if (!on && S.dio) { c.layers.mask = S.dio.mask; S.dio.sh.forEach(([sc, m]) => { sc.layers.mask = m; }); S.dio = null; if (S.veilM) S.veilM.opacity = .72; if (S.plinth) S.plinth.visible = false; M.kick(); } }
  function tagDio() { if (S.dio && S.grp) S.grp.traverse(o => o.layers.enable(DL)); }
  function farClip(on) { const c = M.camera; if (on && !S.far0) { S.far0 = c.far; c.far = 420; c.updateProjectionMatrix(); } else if (!on && S.far0) { c.far = S.far0; S.far0 = 0; c.updateProjectionMatrix(); } }   // building: draw only ~400 m round your plot (much lighter on budget phones)
  cv.addEventListener('pointerdown', e => { if (!S.on || S.done) return;
    if (!building()) {   // card steps: the map's own camera; long-press the house to move it
      press = [e.clientX, e.clientY]; clearTimeout(lp); if (onHouse(e.clientX, e.clientY)) lp = setTimeout(() => startHouse(e.clientX, e.clientY), 450); return; }
    e.stopImmediatePropagation(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} G3.SFX.wake();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { clearTimeout(lp); press = null; cancelStroke(); g2 = g2State(); lock = true; loop(); return; }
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
    if (ptrs.size < 2) g2 = null; if (!ptrs.size) lock = false; if (S.stroke && !ptrs.size) endStroke(); };
  cv.addEventListener('pointerup', up, true); cv.addEventListener('pointercancel', up, true);
  // ---- the house: long-press and slide (1 m steps; the gate and the door path follow) ----
  function startHouse(x, y) { const c = cellAt(x, y); if (!c) return; houseDrag = { from: c, b: S.rec.b.map(v => v.slice()), shift: (S.houseShift || [0, 0]).slice() }; M.controls.enabled = false; snapshot(); drawUndo(); buzz(); toast('Slide to move your house'); }
  function moveHouse(x, y) { const c = cellAt(x, y); if (!c) return; const di = c[0] - houseDrag.from[0], dj = c[1] - houseDrag.from[1], nb = houseDrag.b.map(v => [v[0] + di, v[1] + dj, v[2] + di, v[3] + dj, v[4], v[5]]);
    if (JSON.stringify(nb) === JSON.stringify(S.rec.b)) return; if (houseOK(nb)) { S.rec.b = nb; S.houseShift = [houseDrag.shift[0] + di, houseDrag.shift[1] + dj]; rebuild(); G3.SFX.pat(); } else if (!houseDrag.warned) { houseDrag.warned = 1; toast('Your house stays inside the fence, 3 m from the front'); } }

  // ================= "Start me off" =================
  function openStarter() { pick.style.bottom = (innerHeight - tr.getBoundingClientRect().top + 10) + 'px';
    pick.innerHTML = `Start me off with a ready garden<div style="font:600 12px Poppins,system-ui;color:#7a6a58">It replaces your garden now. You can change everything after (or Undo).</div><div class="cards"><button class="cd" data-p="cosy"><i>🌳</i>Cosy</button><button class="cd" data-p="x"><i>✕</i>Not now</button></div>`; pick.hidden = false; }
  pick.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick.hidden = true; if (b.dataset.p !== 'x') starter(b.dataset.p); });
  function starter() { snapshot(); const w = W() - .5, d = DD() - .5, R = S.rec, x = R.b[0], dz = x[3] + 1 - H(), dx = (x[0] + x[2] + 1) / 2 - H();
    R.fl = [[-w, -d, w, -d, w, d, -w, d, -w, -d].map(toH)]; R.pl = [[dx + 1.5, dz + 2.5, dx + 4, dz + 3.2, dx + 6.5, dz + 5.5, w - 3, d - 2.5].map(toH)]; R.s = []; S.L.live = false; garden(); S.L.live = true;
    const plan = [], fs = fenceSegs(), add = (k, px, pz) => plan.push([k, toH(px), toH(pz)]);
    for (let px = -w + 2; px <= w - 2; px += 3.2) add('tree', px, -d + 1.8);   // trees along the back
    for (let pz = -d + 6; pz <= d - 3; pz += 4) { add('tree', -w + 1.8, pz); add('tree', w - 1.8, pz + 1.5); }   // and down the sides
    for (let pz = dz + 1.5; pz <= d - 1; pz += 1.5) { add('bush', dx - 2, pz); add('bush', dx + 2, pz); }   // bushes along the door path
    for (let px = -w + 1.2; px <= w - 1.2; px += 1.1) add('flowers', px, d - 1.1);   // flowers along the front fence
    for (let px = -w + 4; px <= dx - 4; px += 1.6) add('flowers', px, dz + 4);
    let n = 0; const ok = plan.filter(p => { if (n >= maxP() - 4) return false; if (plantOK(p[0], p[1], p[2], { fs })) { S.rec.s.push(p); n++; return true; } return false; }); S.rec.s = [];
    let k = 0; const drip = () => { if (!S.on) return; for (let m = 0; m < 2 && k < ok.length; m++) S.rec.s.push(ok[k++]); garden(); count(true); if (k < ok.length) setTimeout(drip, 45); else { S.dirty = true; drawUndo(); } };   // a little wave of pops
    drip(); }

  // ================= camera for the steps =================
  function camFor(st) { const key = (SLIM(st) ? 'top' : 'front') + S.az; if (S.camKey === key) return; S.camKey = key; const q = S.q, k = S.farm ? 1.25 : 1;
    if (SLIM(st)) { const v = fitPlot(); M.flyTo(v.t, v.off, 900); }
    else { const fx = Math.sin(q.ry), fz = Math.cos(q.ry); M.flyTo(new T.Vector3(q.x + fx * 17 * k, 2, q.z + fz * 17 * k), new T.Vector3(fx * 42 * k, 74 * k, fz * 42 * k), 900); } }
  function fitPlot() {   // the whole plot fills the width above the tray (a near-square plot can't fill a tall screen both ways); outside the fence is faded
    const q = S.q, a = q.ry + S.az * Math.PI / 2, f = new T.Vector3(Math.sin(a), 0, Math.cos(a)), EL = 60, ce = Math.cos(EL * Math.PI / 180), se = Math.sin(EL * Math.PI / 180), up = new T.Vector3(0, se, 0), c = Math.cos(q.ry), sn = Math.sin(q.ry);
    const w = W(), Dd = DD(), corners = [[-w, -Dd], [w, -Dd], [w, Dd], [-w, Dd]].map(([x, z]) => new T.Vector3(q.x + x * c + z * sn, .3, q.z - x * sn + z * c));
    const cam = M.camera.clone(), trayTop = -1 + 2 * (Math.min(.24, (tr.getBoundingClientRect().height || innerHeight * .17) / innerHeight) + 10 / innerHeight), topY = 1 - 2 * (60 / innerHeight), sideX = 1 - 2 * (10 / innerWidth);
    let t = new T.Vector3(q.x, 0, q.z), dist = 70;
    for (let n = 0; n < 40; n++) { cam.position.copy(t).addScaledVector(f, dist * ce).addScaledVector(up, dist); cam.lookAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const p = corners.map(v => v.clone().project(cam)), ys = p.map(v => v.y), xs = p.map(v => v.x), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
      const sy = (y1 - y0) / (topY - trayTop), sx = (x1 - x0) / (2 * sideX), sc = Math.max(sy, sx); dist *= Math.pow(sc, .8);
      const mid = (y0 + y1) / 2, want = (topY + trayTop) / 2; t.addScaledVector(f, (want - mid) * dist * .35); }
    return { t, off: f.clone().multiplyScalar(dist * ce).add(new T.Vector3(0, dist * se, 0)) }; }
  function veil(q) { const w = (q.w || N()) / 2 + .3, Dd = DD() + .3, R = 600, g = new T.Group(), m = S.veilM = new T.MeshBasicMaterial({ color: 0xfbf3e4, transparent: true, opacity: .72, depthWrite: false });
    const pl = S.plinth = new T.Mesh(new T.BoxGeometry(2 * W() + 1.6, 1.6, 2 * DD() + 1.6), new T.MeshLambertMaterial({ color: '#cfae80' })); pl.position.y = -.5; pl.visible = false; g.add(pl);   // the diorama base
    [[-R, -R, R, -Dd], [-R, Dd, R, R], [-R, -Dd, -w, Dd], [w, -Dd, R, Dd]].forEach(([x0, z0, x1, z1]) => { const p = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), m); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, .45, (z0 + z1) / 2); p.renderOrder = 5; g.add(p); });
    return g; }
  function showHint() { hint.textContent = '☝️ One finger draws  ·  ✌️ Two fingers move the view'; hint.style.opacity = 1; hint.hidden = false; clearTimeout(S.hintT); S.hintT = setTimeout(hideHint, 6000); }
  function hideHint() { if (hint.hidden) return; hint.style.opacity = 0; setTimeout(() => { hint.hidden = true; }, 500); }

  // ================= the home on the plot =================
  function garden() { if (!S.L) return; S.L.set(S.rec, S.rec.b, S.house && S.house.userData.door); tagDio(); M.kick(); if (S.L.busy()) loop(); }
  function rebuild() { if (S.house) S.dirty = true; if (S.house) { S.grp.remove(S.house); S.house.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); }
    S.house = D.mesh(Object.assign({}, S.rec, { g: [], f: [] }), 1); S.house.position.y = 0.32; S.grp.add(S.house); garden(); }
  function fresh() { const R = { v: 3, n: S.N, st: S.farm ? 'farm' : 'city', b: SIZES[S.farm ? 'farm' : 'city'].medium.map(x => x.slice()), r: 'gable', wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', fs: 'white', fl: [], pl: [], s: [] };
    if (S.farm) { R.wc = '#f7f5ef'; R.rc = '#b5543a'; R.dc = '#47684a'; R.fs = 'wood'; } else D.hsApply(R, 'suburb'); return R; }
  function open(q, saved) { if (S.on) close(true); const farm = !/^NC/.test(q.id);
    Object.assign(S, { on: true, done: false, q, farm, N: farm ? 40 : 32, step: 0, seen: new Set([0]), busy: false, size: 'medium', undo: [], az: 0, camKey: '', houseShift: [0, 0], tool: 'fence', stroke: null,
      where: (farm ? (q.farm ? 'Countryside farm' : (q.town || 'Countryside')) : 'New City · ' + (q.district || '')) + ' · plot ' + (farm ? q.id : q.id.slice(2)) });
    const R = saved && Array.isArray(saved.b) ? JSON.parse(JSON.stringify(saved)) : fresh();
    if (R.v !== 3) { R.v = 3; R.fl = []; R.pl = []; R.s = []; if (!R.fs || R.fs === 'none') R.fs = farm ? 'wood' : 'white'; delete R.g; delete R.f; }   // old (v1) test gardens are not carried over (Dev, 17 Dec)
    S.rec = R; S.rec.n = S.N;
    const base = SIZES[farm ? 'farm' : 'city'], m = S.rec.b; S.size = m.length > 1 ? 'large' : (m[0][4] > 1 ? 'medium' : 'small'); S.houseShift = [m[0][0] - base[S.size][0][0], m[0][1] - base[S.size][0][1]];
    if (window.DH3) DH3.drop(q.id); S.grp = new T.Group(); S.grp.position.set(q.x, 0, q.z); S.grp.rotation.y = q.ry; M.scene.add(S.grp); S.grp.add(veil(q));
    S.L = G3.Layer(S.N, farm); S.L.grp.position.y = .52; S.L.onPiece = onPiece; S.grp.add(S.L.grp); S.grp.updateMatrixWorld(); rebuild(); S.L.live = true; S.dirty = false;
    if (M.hideCard) M.hideCard(); document.body.classList.add('dh-on'); back.hidden = false; tr.hidden = false; draw(); }
  function close(quiet) { farClip(false); diorama(false); const id = S.q && S.q.id; document.body.classList.remove('dh-on'); back.hidden = true; hint.hidden = true; fsRow.hidden = true; S.dirty = false; S.stroke = null; S.on = false; S.done = false; tr.hidden = true; pick.hidden = true; M.controls.enabled = true; ptrs.clear(); g2 = null;
    if (S.grp) { M.scene.remove(S.grp); S.grp.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); if (S.L) S.L.dispose(); S.grp = null; S.house = null; S.L = null; } if (id && M.closed) M.closed(id); if (!quiet) M.kick(); }
  function save() { if (S.busy) return; toast('Test map: saving drawn gardens comes in Round 2 (it needs the server update)'); }
  const _draw = draw; draw = function () { const was = S.inGarden; _draw(); S.inGarden = building(); if (S.inGarden && !was && !S.hinted) { S.hinted = 1; showHint(); } };   // eslint-disable-line no-func-assign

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
  window.VDH = { open, close, state: S, starter, fitPlot, undo };   // also used by the preview tests
})();
