/* VINLAND RACEWAY · RACE MODE, Round 1 (21 Dec, Dev: "feel first", solo, test map only).
   Loaded only when you tap Race on the Raceway's card. Its own screen, renderer and scene (the map pauses behind it); Back returns to the map.
   - The Fjord Loop as built (map-test/race/raceway_race.glb: the Raceway without the parked grid cars) + one Kenney Racing Kit car.
   - Arcade handling with weight: auto-accelerate, easy steering, a drift you earn (hold DRIFT in a corner), a boost after a good drift,
     wall bumps (no wrecks), run-off, gravel and grass that slow you. The walls are where the Raceway's barriers are (track.json from build_raceway.py --race).
   - Chase camera that widens and shows speed lines at top speed, a small shake on hits.
   - Sound made in code (no files): engine pitch with speed, tyre screech, 3-2-1-GO, finish crowd; mute is remembered.
   - Portrait phone controls: hold the left / right half of the bottom to steer, the DRIFT button in the middle (no steering = brake). Keys: arrows/A-D, Space, M, Esc.
   - 3 laps, lap timer, results, Race again. No coins, nothing to buy. */
(function () {
  const T = window.THREE, LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const VMAX = 56, VBOOST = 70, LAPS = 3, CAR = 'raceCarRed';
  let R = null;   // the running race

  // ---------------------------------------------------------------- files (the Raceway's format: int16 positions x scale, linear colours, 3 materials)
  async function model(url, ox, oz) {
    const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))),
      b0 = 20 + jl + 8, at = a => b0 + (J.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0), Q = (J.nodes[0].scale || [0.01])[0], g = new T.Group();
    const MAT = { vin_main: new T.MeshLambertMaterial({ vertexColors: true }), vin_glass: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x5a5a5a, shininess: 46 }), vin_glow: new T.MeshBasicMaterial({ vertexColors: true }) };
    J.meshes[0].primitives.forEach(pr => { const pa = J.accessors[pr.attributes.POSITION], ca = J.accessors[pr.attributes.COLOR_0], ia = J.accessors[pr.indices];
      const po = at(pa), ps = J.bufferViews[pa.bufferView].byteStride || 6, co = at(ca), n = ia.count, I = ia.componentType === 5125 ? new Uint32Array(buf, at(ia), n) : new Uint16Array(buf, at(ia), n), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const v = I[i], o = po + v * ps, q = co + v * 4; P[i * 3] = ox + dv.getInt16(o, true) * Q; P[i * 3 + 1] = dv.getInt16(o + 2, true) * Q; P[i * 3 + 2] = oz + dv.getInt16(o + 4, true) * Q;
        for (let j = 0; j < 3; j++) C[i * 3 + j] = Math.pow(dv.getUint8(q + j) / 255, 1 / 2.2); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const m = new T.Mesh(geo, MAT[J.materials[pr.material].name] || MAT.vin_main); m.matrixAutoUpdate = false; g.add(m); });
    return g;
  }

  // ---------------------------------------------------------------- sound, made in code
  function makeAudio() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC(), out = ac.createGain(); out.gain.value = LS('vin_race_mute') === '1' ? 0 : 0.9; out.connect(ac.destination);
    const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const loopNoise = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(); return s; };
    // engine: two detuned oscillators through a low-pass that opens with the revs
    const eg = ac.createGain(); eg.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.5; lp.connect(eg); eg.connect(out);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1180; const g2 = ac.createGain(); g2.gain.value = 0.35;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); o1.start(); o2.start();
    // tyres: band-passed noise
    const sg = ac.createGain(); sg.gain.value = 0; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 4; loopNoise().connect(bp); bp.connect(sg); sg.connect(out);
    // rumble (kerbs, gravel, grass)
    const rg = ac.createGain(); rg.gain.value = 0; const rl = ac.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 240; loopNoise().connect(rl); rl.connect(rg); rg.connect(out);
    const beep = (f, d, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(v || 0.35, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d); o.connect(g); g.connect(out); o.start(); o.stop(ac.currentTime + d + 0.05); };
    const thud = k => { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 380; g.gain.setValueAtTime(0.9 * k, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35); s.connect(f); f.connect(g); g.connect(out); s.start(); s.stop(ac.currentTime + 0.4); beep(70, 0.25, 0.5 * k); };
    const crowd = () => { const s = loopNoise(), g = ac.createGain(), f = ac.createBiquadFilter(), m = ac.createOscillator(), mg = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.7;
      m.frequency.value = 5.5; mg.gain.value = 0.12; m.connect(mg); mg.connect(g.gain); m.start(); const t = ac.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 3.6);
      s.connect(f); f.connect(g); g.connect(out); setTimeout(() => { try { s.stop(); m.stop(); } catch (e) {} }, 3800); };
    return { ac, out, beep, thud, crowd,
      set(v, slip, rumble, boost) { const t = ac.currentTime, gearTop = [0, 16, 27, 38, 48, 58, 80], gi = gearTop.findIndex(x => v < x), lo = gearTop[Math.max(0, gi - 1)], hi = gearTop[gi] || 80, rpm = (v - lo) / (hi - lo);
        const f = 52 + rpm * 70 + gi * 9 + (boost ? 18 : 0); o1.frequency.setTargetAtTime(f, t, 0.05); o2.frequency.setTargetAtTime(f, t, 0.05); lp.frequency.setTargetAtTime(700 + rpm * 1500 + v * 12, t, 0.08);
        eg.gain.setTargetAtTime(0.12 + Math.min(0.1, v / 400), t, 0.1); sg.gain.setTargetAtTime(Math.min(0.32, slip * 0.05), t, 0.05); rg.gain.setTargetAtTime(rumble, t, 0.05); },
      mute(m) { out.gain.value = m ? 0 : 0.9; }, close() { try { ac.close(); } catch (e) {} } };
  }

  // ---------------------------------------------------------------- the screen
  const CSS = `#vrace{position:fixed;inset:0;z-index:9000;background:#dceef8;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Poppins,system-ui,sans-serif;color:#fff;overflow:hidden}
#vrace canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#vrace .vr-hud{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top) + 10px) 12px 0;display:flex;align-items:flex-start;gap:8px;pointer-events:none}
#vrace .vr-pill{background:rgba(20,28,40,.62);border-radius:14px;padding:6px 11px;font-weight:800;font-size:15px;line-height:1.15;text-shadow:none}
#vrace .vr-pill small{display:block;font-size:10px;font-weight:700;opacity:.75;letter-spacing:.06em}
#vrace .vr-btn{pointer-events:auto;border:0;background:rgba(20,28,40,.62);color:#fff;border-radius:14px;min-width:44px;height:44px;font-size:20px;font-weight:800}
#vrace .vr-grow{flex:1}
#vrace .vr-spd{position:absolute;left:14px;bottom:calc(34vh + 10px);font-weight:900;font-size:34px;text-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none}
#vrace .vr-spd small{font-size:13px;font-weight:700;margin-left:3px}
#vrace .vr-pad{position:absolute;left:0;right:0;bottom:0;height:34vh;display:flex;padding-bottom:env(safe-area-inset-bottom)}
#vrace .vr-zone{flex:1;display:flex;align-items:center;justify-content:center;font-size:44px;color:rgba(255,255,255,.55);background:linear-gradient(to top,rgba(20,28,40,.30),rgba(20,28,40,0))}
#vrace .vr-zone.on{color:#fff;background:linear-gradient(to top,rgba(20,28,40,.48),rgba(20,28,40,0))}
#vrace .vr-drift{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom) + 6vh);transform:translateX(-50%);width:92px;height:92px;border-radius:50%;border:3px solid rgba(255,255,255,.85);background:rgba(216,56,47,.78);font-weight:900;font-size:14px;letter-spacing:.06em;color:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column}
#vrace .vr-drift.on{background:rgba(255,140,40,.95);transform:translateX(-50%) scale(.94)}
#vrace .vr-drift i{font-style:normal;font-size:10px;opacity:.85;margin-top:2px}
#vrace .vr-big{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:84px;font-weight:900;text-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none}
#vrace .vr-toast{position:absolute;left:0;right:0;top:22%;text-align:center;font-size:22px;font-weight:900;text-shadow:0 3px 12px rgba(0,0,0,.4);pointer-events:none;transition:opacity .3s}
#vrace .vr-lines{position:absolute;inset:0;pointer-events:none}
#vrace .vr-res{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(88vw,360px);background:#fffaf0;color:#2b2b2b;border-radius:22px;padding:20px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3);text-align:center}
#vrace .vr-res h2{margin:0 0 2px;font-size:22px}#vrace .vr-res .t{font-size:40px;font-weight:900;margin:6px 0 10px}
#vrace .vr-res ol{list-style:none;padding:0;margin:0 0 14px;font-size:15px}#vrace .vr-res li{display:flex;justify-content:space-between;padding:5px 8px;border-radius:9px}#vrace .vr-res li.b{background:#ffe7a8;font-weight:800}
#vrace .vr-res button{width:100%;border:0;border-radius:14px;padding:13px;font-size:16px;font-weight:800;margin-top:8px}#vrace .vr-res .go{background:#d8382f;color:#fff}#vrace .vr-res .bk{background:#ece5d6;color:#2b2b2b}
#vrace .vr-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;color:#2b4a5e}`;
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

  async function start(opt) {
    if (R) return; opt = opt || {}; const base = opt.base || '/map-test/race/';
    if (!document.getElementById('vrace-css')) { const st = document.createElement('style'); st.id = 'vrace-css'; st.textContent = CSS; document.head.appendChild(st); }
    const root = document.createElement('div'); root.id = 'vrace'; root.innerHTML = `<div class="vr-load">Loading the Raceway…</div>`; document.body.appendChild(root);
    R = { root, keys: {}, touches: new Map(), alive: true }; window.VIN_APP && VIN_APP.hide();   // the map pauses behind the race
    history.pushState({ vinRace: 1 }, ''); R.onPop = () => stop(); window.addEventListener('popstate', R.onPop);
    try { R.audio = makeAudio(); } catch (e) { R.audio = null; }   // made inside the tap, so phones allow sound
    try {
      const [TJ, track, car] = await Promise.all([fetch(base + 'track.json?v=21dec').then(r => r.json()), model(base + 'raceway_race.glb?v=21dec', 1862, 420), model(base + CAR + '.glb?v=21dec', 0, 0)]);
      if (!R || !R.alive) return; build(TJ, track, car);
    } catch (e) { console.warn('race', e); root.querySelector('.vr-load').textContent = 'Could not load the race. Go back and try again.'; }
  }

  function build(TJ, track, carModel) {
    const root = R.root, L = TJ.line, N = L.length, H = TJ.h;
    // the line, its tangents and normals (NRM = (tan.z, -tan.x), as in the build script), distance along it
    const TX = new Float32Array(N), TZ = new Float32Array(N), CUM = new Float32Array(N + 1);
    for (let i = 0; i < N; i++) { const a = L[(i - 1 + N) % N], b = L[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; }
    for (let i = 0; i < N; i++) { const b = L[(i + 1) % N]; CUM[i + 1] = CUM[i] + Math.hypot(b[0] - L[i][0], b[1] - L[i][1]); }
    const LEN = CUM[N];
    // renderer: light on purpose (budget phones): no antialias, no shadows, pixel ratio capped and lowered if frames are slow
    const W = () => root.clientWidth, Hh = () => root.clientHeight;
    const ren = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); R.ren = ren; R.dpr = Math.min(window.devicePixelRatio || 1, 1.5); ren.setPixelRatio(R.dpr); ren.setSize(W(), Hh());
    ren.setClearColor(0xdceef8, 1); root.innerHTML = ''; root.appendChild(ren.domElement);
    const scene = new T.Scene(); scene.background = new T.Color('#dceef8'); scene.fog = new T.Fog('#dceef8', 260, 900);
    scene.add(new T.HemisphereLight(0xffffff, 0x88a070, 0.75)); const sun = new T.DirectionalLight(0xfff2dc, 0.75); sun.position.set(-0.5, 1, -0.4); scene.add(sun);
    const ground = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshLambertMaterial({ color: '#8fbf5a' })); ground.rotation.x = -Math.PI / 2; ground.position.set(1862, 0, 420); scene.add(ground);
    scene.add(track);
    // the kit car: centre it on (0, 0), wheels on the ground, nose to +z, and an F1 size (~5.6 x 3 m; the Raceway's parked cars are bigger)
    { const bb = new T.Box3().setFromObject(carModel), cxm = (bb.min.x + bb.max.x) / 2, czm = (bb.min.z + bb.max.z) / 2, k = 5.6 / (bb.max.z - bb.min.z);
      carModel.children.forEach(m => { m.geometry.translate(-cxm, -bb.min.y, -czm); m.geometry.scale(k, k, k); m.geometry.computeBoundingSphere(); m.updateMatrix(); }); }
    const car = new T.Group(), body = carModel; car.add(body); scene.add(car);
    // tyre smoke + boost flame (pooled sprites)
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx2 = cv.getContext('2d'), gr = cx2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx2.fillStyle = gr; cx2.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(cv), SMOKE = [];
    for (let i = 0; i < 46; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0xf2f2f2, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); SMOKE.push({ s, life: 0 }); }
    const blob = new T.Mesh(new T.PlaneGeometry(4.6, 7.6), new T.MeshBasicMaterial({ color: 0x000000, map: tex, transparent: true, opacity: 0.42, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.42; car.add(blob);   // a soft round shadow
    const flame = new T.Sprite(new T.SpriteMaterial({ map: tex, color: 0x6fc8ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); flame.scale.set(2.6, 2.6, 1); flame.position.set(0, 0.9, -3.4); car.add(flame);
    const cam = new T.PerspectiveCamera(70, W() / Hh(), 0.5, 1400);

    // HUD + controls
    const hud = document.createElement('div'); hud.className = 'vr-hud';
    hud.innerHTML = `<button class="vr-btn" data-a="back" aria-label="Back">←</button><div class="vr-pill"><small>LAP</small><b class="lap">1/${LAPS}</b></div><div class="vr-pill"><small>TIME</small><b class="tm">0:00.00</b></div><div class="vr-grow"></div><div class="vr-pill"><small>BEST LAP</small><b class="bst">–</b></div><button class="vr-btn" data-a="mute" aria-label="Sound">${LS('vin_race_mute') === '1' ? '🔇' : '🔊'}</button>`;
    const lines = document.createElement('canvas'); lines.className = 'vr-lines';
    const spd = document.createElement('div'); spd.className = 'vr-spd'; spd.innerHTML = '0<small>km/h</small>';
    const pad = document.createElement('div'); pad.className = 'vr-pad'; pad.innerHTML = `<div class="vr-zone" data-z="-1">◀</div><div class="vr-zone" data-z="1">▶</div>`;
    const drift = document.createElement('div'); drift.className = 'vr-drift'; drift.innerHTML = 'DRIFT<i>hold in a turn</i>';
    const big = document.createElement('div'); big.className = 'vr-big'; const toast = document.createElement('div'); toast.className = 'vr-toast'; toast.style.opacity = 0;
    [lines, hud, spd, pad, drift, big, toast].forEach(e => root.appendChild(e));
    const $ = s => hud.querySelector(s); let toastT = 0; const say = (t, c) => { toast.textContent = t; toast.style.color = c || '#fff'; toast.style.opacity = 1; toastT = 1.4; };
    hud.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'back') history.back(); if (b.dataset.a === 'mute') { const m = LS('vin_race_mute') !== '1'; LS('vin_race_mute', m ? '1' : '0'); b.textContent = m ? '🔇' : '🔊'; R.audio && R.audio.mute(m); } });
    // touch: each finger is steer-left, steer-right or the drift button, by where it is now (so a thumb can slide)
    const zoneOf = (x, y) => { const r = drift.getBoundingClientRect(); if (Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width * 0.62) return 'd'; if (y < root.clientHeight * 0.55) return null; return x < root.clientWidth / 2 ? 'l' : 'r'; };
    const onT = e => { e.preventDefault(); R.touches.clear(); for (const t of e.touches) { const z = zoneOf(t.clientX, t.clientY); if (z) R.touches.set(t.identifier, z); } };
    root.addEventListener('touchstart', onT, { passive: false }); root.addEventListener('touchmove', onT, { passive: false }); root.addEventListener('touchend', onT, { passive: false }); root.addEventListener('touchcancel', onT, { passive: false });
    let mouse = null; root.addEventListener('mousedown', e => { if (e.target.closest('.vr-btn,.vr-res')) return; mouse = zoneOf(e.clientX, e.clientY); }); window.addEventListener('mouseup', R.mu = () => { mouse = null; });
    R.kd = e => { R.keys[e.code] = true; if (e.code === 'Escape') history.back(); if (e.code === 'KeyM') hud.querySelector('[data-a=mute]').click(); if (/Arrow|Space/.test(e.code)) e.preventDefault(); };
    R.ku = e => { R.keys[e.code] = false; }; window.addEventListener('keydown', R.kd); window.addEventListener('keyup', R.ku);
    R.rs = () => { ren.setSize(W(), Hh()); cam.aspect = W() / Hh(); cam.updateProjectionMatrix(); lines.width = W(); lines.height = Hh(); }; window.addEventListener('resize', R.rs); R.rs();
    const input = () => { let l = !!(R.keys.ArrowLeft || R.keys.KeyA), r = !!(R.keys.ArrowRight || R.keys.KeyD), d = !!(R.keys.Space || R.keys.ShiftLeft || R.keys.ArrowDown || R.keys.KeyS);
      for (const z of R.touches.values()) { if (z === 'l') l = true; if (z === 'r') r = true; if (z === 'd') d = true; } if (mouse === 'l') l = true; if (mouse === 'r') r = true; if (mouse === 'd') d = true;
      pad.children[0].classList.toggle('on', l); pad.children[1].classList.toggle('on', r); drift.classList.toggle('on', d); return { s: (r ? 1 : 0) - (l ? 1 : 0), d }; };

    // ---------------------------------------------------------------- the car
    const g0 = TJ.grid[0]; let i0 = 0, b0 = 1e9; L.forEach((p, i) => { const d = (p[0] - g0[0]) ** 2 + (p[1] - g0[1]) ** 2; if (d < b0) { b0 = d; i0 = i; } });   // the grid slot's place on the line (just behind the start line)
    const toLine = ((TJ.sf - i0) + N) % N;   // line points from the grid to the start line
    const C = { x: g0[0], z: g0[1], a: Math.PI, v: 0, vs: 0, yaw: 0, steer: 0, idx: i0, prog: 0, drifting: false, charge: 0, boost: 0, shake: 0, roll: 0, pitch: 0 };
    const near = (x, z, i0) => {   // the nearest point of the line (searched around the last one), signed distance (+ = NRM side), the line index
      let best = 1e9, bi = i0, bd = 0;
      for (let k = -14; k <= 14; k++) { const i = (i0 + k + N) % N, j = (i + 1) % N, ax = L[i][0], az = L[i][1], bx = L[j][0], bz = L[j][1], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)), px = ax + ux * t, pz = az + uz * t, dd = (x - px) ** 2 + (z - pz) ** 2;
        if (dd < best) { best = dd; bi = i; const nx = TZ[i], nz = -TX[i]; bd = (x - px) * nx + (z - pz) * nz; } }
      return { i: bi, d: bd };
    };
    let state = 'count', clock = -3.6, lapStart = 0, lap = 0, laps = [], best = Infinity, lastBeep = 4, lastI = C.idx, prog = 0;
    const bestKey = 'vin_race_best', pb = +LS(bestKey) || 0; if (pb) $('.bst').textContent = fmt(pb);

    // ---------------------------------------------------------------- one physics step
    function step(dt, inp) {
      const go = state === 'race' || state === 'done';
      // steering: smooth, gentler at speed; reaches full lock in ~0.15 s
      C.steer += (inp.s - C.steer) * Math.min(1, dt * 7);
      const vr = Math.min(1, C.v / VMAX);
      // drift: hold DRIFT while turning at speed; no turn = brake
      const wantDrift = go && state === 'race' && inp.d && Math.abs(C.steer) > 0.3 && C.v > 22;
      if (wantDrift && !C.drifting) { C.drifting = true; C.dside = Math.sign(C.steer); C.charge = 0; }
      if (C.drifting && (!inp.d || C.v < 15)) {   // released: a boost if it was held long enough
        if (C.charge > 1.6) { C.boost = 1.5; say('SUPER BOOST!', '#ffb347'); } else if (C.charge > 0.8) { C.boost = 1.0; say('BOOST!', '#6fc8ff'); }
        C.drifting = false; }
      if (C.drifting) C.charge += dt * (0.6 + 0.6 * Math.abs(C.steer));
      // speed: auto accelerate (after GO), surfaces slow you, boost pushes past the top speed
      const n = near(C.x, C.z, C.idx), rail = TJ.rail[n.i][n.d >= 0 ? 0 : 1], ad = Math.abs(n.d), outside = rail > 20;
      let surf = 'road'; if (ad > H + 1.6) surf = outside ? (ad > TJ.run ? 'gravel' : 'runoff') : 'grass'; else if (ad > H - 0.4) surf = 'kerb';
      const top = (C.boost > 0 ? VBOOST : VMAX) * (surf === 'gravel' ? 0.45 : surf === 'grass' ? 0.6 : surf === 'runoff' ? 0.92 : 1);
      let acc = go ? 15 * Math.pow(Math.max(0, 1 - C.v / top), 0.75) : 0; if (C.v > top) acc = -(surf === 'road' || surf === 'kerb' ? 4 : 22);
      if (go && inp.d && !C.drifting && Math.abs(inp.s) < 0.3) acc = -24;   // brake
      if (C.drifting) acc -= 2.2; if (C.boost > 0) { acc += 18; C.boost -= dt; }
      C.v = Math.max(0, C.v + acc * dt);
      // turning: the drift turns tighter and slides the car sideways (you steer into it to hold it)
      const turnMax = (1.95 - 0.9 * vr) * Math.min(1, C.v / 9), yawT = C.drifting ? (C.dside * 0.55 + C.steer * 0.75) * turnMax * 1.25 : C.steer * turnMax;
      // grip: how hard the tyres can turn at this speed (sideways ~2.5 g on the road, less off it). Ask for more and the car runs wide and scrubs speed;
      // a drift lets it rotate past that (that is what the drift is for)
      const gLat = (C.drifting ? 44 : surf === 'road' || surf === 'kerb' ? 25 : 14), yawLim = gLat / Math.max(C.v, 6), over = Math.abs(yawT) / yawLim;
      const yawG = Math.max(-yawLim, Math.min(yawLim, yawT)); if (over > 1 && !C.drifting) { C.v = Math.max(0, C.v - Math.min(9, (over - 1) * 10) * dt); C.under = Math.min(1, over - 1); } else C.under = 0;
      C.yaw += (yawG - C.yaw) * Math.min(1, dt * (C.drifting ? 4 : 8)); C.a -= C.yaw * dt;   // steer right = turn right (clockwise seen from above)
      const slipT = C.drifting ? -C.dside * (6 + C.v * 0.16) : 0, grip = C.drifting ? 3.2 : (surf === 'road' || surf === 'kerb' ? 9 : 5);
      C.vs += (slipT - C.vs) * Math.min(1, dt * grip);
      const fx = Math.sin(C.a), fz = Math.cos(C.a), rx = -fz, rz = fx;   // forward, and the car's right
      C.x += (fx * C.v + rx * C.vs) * dt; C.z += (fz * C.v + rz * C.vs) * dt;
      // walls: where the Raceway's barriers are; you bounce off, no wreck
      const m = near(C.x, C.z, n.i), lim = TJ.rail[m.i][m.d >= 0 ? 0 : 1] - 1.3;
      if (Math.abs(m.d) > lim) { const sg = Math.sign(m.d), nx = TZ[m.i] * sg, nz = -TX[m.i] * sg, over = Math.abs(m.d) - lim; C.x -= nx * over; C.z -= nz * over;
        const vx = fx * C.v + rx * C.vs, vz = fz * C.v + rz * C.vs, vn = vx * nx + vz * nz;
        if (vn > 0) { const hit = Math.min(1, vn / 18); C.v *= 0.82 - 0.25 * hit; C.vs = -C.vs * 0.3; C.shake = Math.max(C.shake, 0.25 + hit * 0.6); C.drifting = false;
          const ta = Math.atan2(TX[m.i], TZ[m.i]); let da = ((ta - C.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(da) > Math.PI / 2) da -= Math.sign(da) * Math.PI; C.a += da * 0.35;   // turned back along the barrier
          if (R.audio && hit > 0.08) R.audio.thud(Math.min(1, 0.3 + hit)); } }
      C.idx = m.i;
      // progress along the line (only forward counts), laps over the start line
      let di = m.i - lastI; if (di > N / 2) di -= N; if (di < -N / 2) di += N; lastI = m.i; prog += di;
      if (state === 'race') { const done = prog >= toLine ? Math.floor((prog - toLine) / N) + 1 : 0;   // times you have crossed the start line: lap 1 starts at the first crossing
        if (done > lap) { if (lap >= 1) { const lt = clock - lapStart; laps.push(lt); if (lt < best) best = lt; if (lt < (+LS(bestKey) || 1e9)) { LS(bestKey, lt.toFixed(3)); say('New best lap ' + fmt(lt) + '!', '#ffe27a'); } else say('Lap ' + lap + '  ' + fmt(lt)); $('.bst').textContent = fmt(Math.min(best, +LS(bestKey) || best)); }
          lap = done; lapStart = clock; if (lap > LAPS) finish(); else $('.lap').textContent = lap + '/' + LAPS; } }
      // feel: body roll in turns, pitch on boost/brake, shake decays
      C.roll += ((-C.yaw * C.v * 0.0045) - (C.vs * 0.012) - C.roll) * Math.min(1, dt * 6); C.pitch += ((acc * -0.0035) - C.pitch) * Math.min(1, dt * 5); C.shake *= Math.pow(0.02, dt);
      C.surf = surf; C.slip = Math.abs(C.vs) + (acc < -20 ? 6 : 0) + C.under * 5;
    }
    function finish() {
      state = 'done'; R.audio && R.audio.crowd(); const total = laps.reduce((a, b) => a + b, 0), bi = laps.indexOf(Math.min(...laps));
      const res = document.createElement('div'); res.className = 'vr-res';
      res.innerHTML = `<h2>🏁 Finished!</h2><div class="sub">Vinland Raceway · the Fjord Loop · ${LAPS} laps</div><div class="t">${fmt(total)}</div><ol>${laps.map((t, i) => `<li class="${i === bi ? 'b' : ''}"><span>Lap ${i + 1}${i === bi ? ' · best' : ''}</span><b>${fmt(t)}</b></li>`).join('')}</ol>
        <div class="sub" style="font-size:13px;margin-bottom:6px">Your best lap ever: <b>${fmt(+LS(bestKey) || laps[bi])}</b></div><button class="go">Race again</button><button class="bk">Back to the map</button>`;
      root.appendChild(res); res.querySelector('.go').onclick = () => { res.remove(); restart(); }; res.querySelector('.bk').onclick = () => history.back();
    }
    function restart() { Object.assign(C, { x: g0[0], z: g0[1], a: Math.PI, v: 0, vs: 0, yaw: 0, steer: 0, idx: i0, drifting: false, charge: 0, boost: 0, shake: 0 }); lastI = C.idx; prog = 0; lap = 0; laps = []; best = Infinity; clock = -3.6; lastBeep = 4; state = 'count'; $('.lap').textContent = '1/' + LAPS; $('.tm').textContent = '0:00.00'; }

    // ---------------------------------------------------------------- the loop
    let last = performance.now(), slow = 0, frames = 0, smokeI = 0;
    const camPos = new T.Vector3(C.x, 7, C.z + 14), look = new T.Vector3();
    function frame(now) {
      if (!R || !R.alive) return; if (!R.manual) R.raf = requestAnimationFrame(frame);
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      // adaptive sharpness: if frames are slow for a while, lower the pixel ratio once
      if (dt > 0.038) slow++; else slow = Math.max(0, slow - 1); if (slow > 40 && R.dpr > 1) { R.dpr = 1; ren.setPixelRatio(1); R.rs(); slow = 0; }
      const inp = input();
      clock += dt;
      if (state === 'count') { const k = Math.ceil(-clock - 0.6); if (k < lastBeep && k >= 1 && k <= 3) { lastBeep = k; big.textContent = k; R.audio && R.audio.beep(520, 0.25); } if (clock >= -0.6) { state = 'race'; clock = 0; lapStart = 0; big.textContent = 'GO!'; R.audio && R.audio.beep(1040, 0.5, 0.45); setTimeout(() => { if (state !== 'count') big.textContent = ''; }, 700); } }
      for (let s = 0; s < 2; s++) step(dt / 2, inp);   // two small steps: steadier on slow frames
      if (state === 'race') $('.tm').textContent = fmt(Math.max(0, clock));
      // the car
      car.position.set(C.x, 0, C.z); car.rotation.y = C.a; body.rotation.z = C.roll; body.rotation.x = C.pitch; body.position.y = C.surf === 'gravel' || C.surf === 'grass' || C.surf === 'kerb' ? (Math.random() - 0.5) * (C.surf === 'kerb' ? 0.06 : 0.12) : 0;
      flame.material.opacity = C.boost > 0 ? 0.65 + Math.random() * 0.3 : 0; flame.material.color.set(C.boost > 0 && C.charge > 1.6 ? 0xffa040 : 0x6fc8ff);
      // smoke from the back wheels when sliding (and dust off the road)
      const sliding = C.drifting || C.slip > 5 || ((C.surf === 'gravel' || C.surf === 'grass') && C.v > 8);
      if (sliding && (frames++ & 1) === 0) for (const sx of [-1, 1]) { const p = SMOKE[smokeI++ % SMOKE.length], fx = Math.sin(C.a), fz = Math.cos(C.a); p.life = 1; p.s.visible = true;
        p.s.position.set(C.x - fx * 2.4 + fz * sx * 1.1, 0.7, C.z - fz * 2.4 - fx * sx * 1.1); p.s.material.color.set(C.surf === 'gravel' || C.surf === 'grass' ? 0xd8c49a : 0xf4f4f4); }
      SMOKE.forEach(p => { if (p.life <= 0) return; p.life -= dt * 1.1; const k = 1 - p.life; p.s.scale.setScalar(1.2 + k * 4.5); p.s.position.y += dt * 1.2; p.s.material.opacity = Math.max(0, p.life) * 0.55; if (p.life <= 0) p.s.visible = false; });
      // chase camera: behind and above, wider and lower at speed, shakes on hits
      const fx = Math.sin(C.a), fz = Math.cos(C.a), vr = C.v / VMAX, back = 9.5 + vr * 1.5, up = 4.4 - vr * 0.4;
      const want = new T.Vector3(C.x - fx * back, up, C.z - fz * back); camPos.lerp(want, 1 - Math.exp(-dt * 11));
      cam.position.copy(camPos); if (C.shake > 0.01) cam.position.add(new T.Vector3((Math.random() - 0.5) * C.shake, (Math.random() - 0.5) * C.shake, (Math.random() - 0.5) * C.shake));
      look.set(C.x + fx * 12, 0.4, C.z + fz * 12); cam.lookAt(look);
      const fov = 68 + Math.min(1.25, vr) * 12 + (C.boost > 0 ? 6 : 0); cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
      // speed lines at top speed / boost
      const lc = lines.getContext('2d'); lc.clearRect(0, 0, lines.width, lines.height); const sl = Math.max(0, (vr - 0.86) * 5) + (C.boost > 0 ? 0.8 : 0);
      if (sl > 0.05) { lc.strokeStyle = `rgba(255,255,255,${Math.min(0.5, sl * 0.35)})`; lc.lineWidth = 2; const cxl = lines.width / 2, cyl = lines.height * 0.42;
        for (let i = 0; i < 22; i++) { const an = Math.random() * Math.PI * 2, r0 = Math.max(lines.width, lines.height) * (0.32 + Math.random() * 0.2), r1 = r0 + 60 + Math.random() * 90; lc.beginPath(); lc.moveTo(cxl + Math.cos(an) * r0, cyl + Math.sin(an) * r0); lc.lineTo(cxl + Math.cos(an) * r1, cyl + Math.sin(an) * r1); lc.stroke(); } }
      R.fq = (R.fq || []); R.fq.push(dt); if (R.fq.length > 60) R.fq.shift();
      spd.innerHTML = Math.round(C.v * 3.6) + '<small>km/h</small>' + (/[?&]fps/.test(location.search) ? '<small style="display:block;font-size:12px">' + Math.round(R.fq.length / R.fq.reduce((a, b) => a + b, 0)) + ' fps · ' + R.dpr + 'x</small>' : '');
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.style.opacity = 0; }
      R.audio && R.audio.set(C.v, C.slip, C.surf === 'road' ? 0 : C.surf === 'kerb' ? 0.25 : 0.45, C.boost > 0);
      ren.render(scene, cam);
    }
    R.raf = requestAnimationFrame(frame);
    R.dump = () => ({ ...C, state, lap, laps, clock, prog });   // for testing
    R.tick = ms => frame(last + ms);   // for filming: one frame of exactly ms (with VinRace.manual(true) the game waits for these)
  }

  function stop() {
    if (!R) return; const r = R; R = null; r.alive = false; cancelAnimationFrame(r.raf);
    window.removeEventListener('popstate', r.onPop); window.removeEventListener('keydown', r.kd); window.removeEventListener('keyup', r.ku); window.removeEventListener('resize', r.rs); window.removeEventListener('mouseup', r.mu);
    try { r.audio && r.audio.close(); } catch (e) {} try { r.ren && (r.ren.dispose(), r.ren.forceContextLoss && r.ren.forceContextLoss()); } catch (e) {}
    r.root.remove(); window.VIN_APP && VIN_APP.show(); if (window.VIN3D_SEE) setTimeout(() => VIN3D_SEE('raceway'), 60);   // back on the map, at the Raceway
  }
  window.VinRace = { start, stop, get state() { return R && R.dump ? R.dump() : null; },
    manual(on) { if (!R) return; R.manual = on; cancelAnimationFrame(R.raf); if (!on) R.raf = requestAnimationFrame(t => R.tick(16)); }, tick(ms) { R && R.tick && R.tick(ms); } };
})();
