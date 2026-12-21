/* VINLAND RACEWAY · RACE MODE. TEST MAP ONLY. Loaded only when you tap Race (an ES module with its own modern three.js r170; the map's own three.js is not touched).
   - THE CAR: car.js, a simple arcade controller (22 Dec, Dev: "rewrite the handling only"; cannon-es is gone). 120 steps a second, and every drawn frame
     is placed exactly between two steps, so it is smooth on 60, 90 and 120 Hz phones.
   - CONTROLS: thumb down anywhere, slide left / right (analog). DRIFT with the other thumb, or press DRIFT and slide that same thumb. Never brakes.
   - CAMERA: follows where the car is GOING, not where the nose points, so a drift shows the car swung sideways.
   - ?tune: 6 sliders, saved on the phone, Copy numbers.
   - LIGHT: Poly Haven sky HDRI (CC0), ACES tone mapping, one soft shadow (the car only), glossy Vinland-red car. Licences: LICENCES.md */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { EXRLoader } from './vendor/EXRLoader.js';
import { makeCar, TUNE as TUNE_DEF, defaults, curve, CHARGE } from './car.js?v=22dec2';

const BASE = new URL('./', import.meta.url).href, V = '?v=22dec2';
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const LAPS = 3, TRACK_Y = 0.38;

// ---------------------------------------------------------------- the feel numbers (?tune changes them; Dev sends back the ones he likes)
const T = defaults();
try { const o = JSON.parse(LS('vin_race_tune3') || '{}'); for (const k in T) if (isFinite(o[k])) T[k] = +o[k]; } catch (e) {}
const tuneSave = () => LS('vin_race_tune3', JSON.stringify(T));

let R = null;   // the running race

// ---------------------------------------------------------------- files
async function trackModel(url) {   // the Raceway's own format (int16 positions x scale, linear colours, materials main/glass/glow)
  const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))),
    b0 = 20 + jl + 8, at = a => b0 + (J.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0), Q = (J.nodes[0].scale || [0.02])[0], g = new THREE.Group();
  const MAT = { vin_main: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }), vin_glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.45 }),
    vin_glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
  J.meshes[0].primitives.forEach(pr => { const pa = J.accessors[pr.attributes.POSITION], ca = J.accessors[pr.attributes.COLOR_0], ia = J.accessors[pr.indices];
    const po = at(pa), ps = J.bufferViews[pa.bufferView].byteStride || 6, co = at(ca), n = ia.count, I = ia.componentType === 5125 ? new Uint32Array(buf, at(ia), n) : new Uint16Array(buf, at(ia), n), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    const glow = J.materials[pr.material].name === 'vin_glow';
    for (let i = 0; i < n; i++) { const v = I[i], o = po + v * ps, q = co + v * 4; P[i * 3] = 1862 + dv.getInt16(o, true) * Q; P[i * 3 + 1] = dv.getInt16(o + 2, true) * Q; P[i * 3 + 2] = 420 + dv.getInt16(o + 4, true) * Q;
      const r = dv.getUint8(q) / 255, g = dv.getUint8(q + 1) / 255, b = dv.getUint8(q + 2) / 255, lu = 0.2126 * r + 0.7152 * g + 0.0722 * b, SAT = 1.28, DK = 0.86;   // the grade: richer colours, a touch darker (ACES pales bright flats)
      C[i * 3] = Math.max(0, lu + (r - lu) * SAT) * DK * (glow ? 2 : 1); C[i * 3 + 1] = Math.max(0, lu + (g - lu) * SAT) * DK * (glow ? 2 : 1); C[i * 3 + 2] = Math.max(0, lu + (b - lu) * SAT) * DK * (glow ? 2 : 1); }   // colours are stored linear
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, MAT[J.materials[pr.material].name] || MAT.vin_main); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); });
  return g;
}
function paintCar(scene) {   // Kenney's car, repainted: glossy Vinland red with two white stripes, dark carbon parts, rubber tyres, tinted glass
  const red = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#d0202a'), roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 });
  let body = null; scene.traverse(o => { if (o.isMesh && o.name.toLowerCase().includes('body')) body = o; if (o.isMesh && !body && o.parent && o.parent.name === 'body') body = o; });
  if (body) { body.geometry.computeBoundingBox(); const bb = body.geometry.boundingBox, cx = (bb.min.x + bb.max.x) / 2, w = bb.max.x - bb.min.x;
    red.onBeforeCompile = sh => {   // the stripes: in the car's own space, on surfaces that face up
      sh.uniforms.sCx = { value: cx }; sh.uniforms.sW = { value: w };
      sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
      sh.fragmentShader = 'uniform float sCx; uniform float sW; varying vec3 vOP; varying vec3 vON;\n' + sh.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n float sx = abs(vOP.x - sCx) / sW; float st = step(0.035, sx) * step(sx, 0.105) * step(0.25, vON.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), st);'); }; }
  scene.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; const nm = (ms[0] && ms[0].name || '').toLowerCase();
    o.material = nm.includes('red') ? red : nm.includes('tire') ? new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.92 }) : nm.includes('glass') ? new THREE.MeshPhysicalMaterial({ color: '#1d2733', roughness: 0.05, metalness: 0.2, clearcoat: 1 })
      : new THREE.MeshStandardMaterial({ color: '#2c2f35', roughness: 0.45, metalness: 0.6 });
    o.castShadow = true; o.receiveShadow = true; });
}

// ---------------------------------------------------------------- screen
const CSS = `#vrace{position:fixed;inset:0;z-index:9000;background:#cfe3ee;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Poppins,system-ui,sans-serif;color:#fff;overflow:hidden}
#vrace canvas.vr-c{position:absolute;inset:0;width:100%;height:100%;display:block}
#vrace .vr-hud{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top) + 10px) 12px 0;display:flex;align-items:flex-start;gap:8px;pointer-events:none}
#vrace .vr-pill{background:rgba(20,28,40,.62);border-radius:14px;padding:6px 11px;font-weight:800;font-size:15px;line-height:1.15}
#vrace .vr-pill small{display:block;font-size:10px;font-weight:700;opacity:.75;letter-spacing:.06em}
#vrace .vr-btn{pointer-events:auto;border:0;background:rgba(20,28,40,.62);color:#fff;border-radius:14px;min-width:44px;height:44px;font-size:20px;font-weight:800}
#vrace .vr-grow{flex:1}
#vrace .vr-spd{position:absolute;left:14px;bottom:calc(env(safe-area-inset-bottom) + 22vh);font-weight:900;font-size:34px;text-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none}
#vrace .vr-spd small{font-size:13px;font-weight:700;margin-left:3px}
#vrace .vr-ring{position:absolute;width:150px;height:56px;margin:-28px 0 0 -75px;border-radius:28px;background:rgba(20,28,40,.34);border:2px solid rgba(255,255,255,.55);pointer-events:none;transition:opacity .15s}
#vrace .vr-ring i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:#fff;box-shadow:0 3px 10px rgba(0,0,0,.35)}
#vrace .vr-ring.idle{opacity:.6}
#vrace .vr-tip{position:absolute;left:0;right:0;top:46%;text-align:center;font-size:17px;font-weight:800;text-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none;transition:opacity .4s}
#vrace .vr-drift{position:absolute;right:18px;bottom:calc(env(safe-area-inset-bottom) + 7vh);width:108px;height:108px;border-radius:50%;border:3px solid rgba(255,255,255,.9);background:rgba(208,32,42,.85);font-weight:900;font-size:15px;letter-spacing:.06em;color:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:0 6px 18px rgba(0,0,0,.3)}
#vrace .vr-drift.on{background:rgba(150,18,28,.95);transform:scale(.93)}
#vrace .vr-drift.c1{background:rgba(40,140,255,.95)}#vrace .vr-drift.c2{background:rgba(255,120,20,.98)}
#vrace .vr-drift i{font-style:normal;font-size:10px;opacity:.85;margin-top:2px}
#vrace .vr-big{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:84px;font-weight:900;text-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:none}
#vrace .vr-toast{position:absolute;left:0;right:0;top:22%;text-align:center;font-size:22px;font-weight:900;text-shadow:0 3px 12px rgba(0,0,0,.45);pointer-events:none;transition:opacity .3s}
#vrace .vr-res{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(88vw,360px);background:#fffaf0;color:#2b2b2b;border-radius:22px;padding:20px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3);text-align:center}
#vrace .vr-res h2{margin:0 0 2px;font-size:22px}#vrace .vr-res .t{font-size:40px;font-weight:900;margin:6px 0 10px}
#vrace .vr-res ol{list-style:none;padding:0;margin:0 0 14px;font-size:15px}#vrace .vr-res li{display:flex;justify-content:space-between;padding:5px 8px;border-radius:9px}#vrace .vr-res li.b{background:#ffe7a8;font-weight:800}
#vrace .vr-res button{width:100%;border:0;border-radius:14px;padding:13px;font-size:16px;font-weight:800;margin-top:8px}#vrace .vr-res .go{background:#d0202a;color:#fff}#vrace .vr-res .bk{background:#ece5d6;color:#2b2b2b}
#vrace .vr-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;color:#2b4a5e}
#vrace .vr-tune{position:absolute;right:8px;top:calc(env(safe-area-inset-top) + 62px);bottom:36vh;width:min(78vw,300px);overflow:auto;background:rgba(255,250,240,.95);color:#222;border-radius:16px;padding:10px 12px;font-size:12px;pointer-events:auto;box-shadow:0 6px 24px rgba(0,0,0,.25)}
#vrace .vr-tune label{display:block;margin:6px 0 0;font-weight:700}#vrace .vr-tune label b{float:right;font-weight:800}
#vrace .vr-tune input{width:100%}#vrace .vr-tune button{border:0;border-radius:10px;padding:8px 10px;font-weight:800;margin:8px 6px 0 0;background:#d0202a;color:#fff}
#vrace .vr-tune textarea{width:100%;height:84px;font-size:11px;margin-top:6px}`;
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

export async function start(opt) {
  if (R) return; opt = opt || {};
  if (!document.getElementById('vrace2-css')) { const st = document.createElement('style'); st.id = 'vrace2-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div'); root.id = 'vrace'; root.innerHTML = `<div class="vr-load">Loading the Raceway…</div>`; document.body.appendChild(root);
  R = { root, keys: {}, touches: new Map(), alive: true }; window.VIN_APP && VIN_APP.hide();
  history.pushState({ vinRace: 1 }, ''); R.onPop = () => stop(); window.addEventListener('popstate', R.onPop);
  try {
    const [TJ, track, gltf, sky] = await Promise.all([fetch(BASE + 'track.json' + V).then(r => r.json()), trackModel(BASE + 'raceway_race.glb' + V),
      new GLTFLoader().loadAsync(BASE + 'car_kit.glb' + V), new EXRLoader().loadAsync(BASE + 'sky.exr' + V).catch(e => (console.warn('race sky', e), null))]);
    if (!R || !R.alive) return; build(TJ, track, gltf, sky);
  } catch (e) { console.warn('race', e); root.querySelector('.vr-load').textContent = 'Could not load the race. Go back and try again.'; }
}

function build(TJ, track, gltf, sky) {
  const root = R.root, L = TJ.line, N = L.length, H = TJ.h;
  const TX = new Float32Array(N), TZ = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = L[(i - 1 + N) % N], b = L[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; }
  // ---- phone tier: strong phones get a sharper picture and shadow; budget phones stay light (and drop further if frames are slow)
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4, strong = /[?&]hq\b/.test(location.search) || (mem >= 6 && cores >= 8), budget = !strong && (mem <= 3 || cores <= 4);
  R.tier = strong ? 'strong' : budget ? 'budget' : 'mid';
  const W = () => root.clientWidth, Hh = () => root.clientHeight;
  const ren = new THREE.WebGLRenderer({ antialias: strong, powerPreference: 'high-performance' }); R.ren = ren; R.dpr = Math.min(window.devicePixelRatio || 1, strong ? 2 : budget ? 1.25 : 1.5);
  ren.setPixelRatio(R.dpr); ren.setSize(W(), Hh()); ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 0.92; ren.outputColorSpace = THREE.SRGBColorSpace;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.domElement.className = 'vr-c'; root.innerHTML = ''; root.appendChild(ren.domElement);
  const scene = new THREE.Scene();
  if (sky) { sky.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(ren); scene.environment = pm.fromEquirectangular(sky).texture; pm.dispose(); scene.background = sky; scene.backgroundIntensity = 0.95; scene.environmentIntensity = 0.7; }
  else scene.background = new THREE.Color('#cfe3ee');
  scene.fog = new THREE.Fog('#d9e6ea', 320, 1300);
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.1), SH = strong ? 2048 : budget ? 512 : 1024; sun.castShadow = true; sun.shadow.mapSize.set(SH, SH);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x6f7f45, 0.35));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), new THREE.MeshStandardMaterial({ color: '#4f8a2c', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(1862, 0.2, 420); ground.receiveShadow = true; scene.add(ground);
  scene.add(track);

  // ---- the car (Kenney Racing Kit, repainted): sized to a real F1 car, wheels taken out so they can steer and spin
  const car = gltf.scene; paintCar(car); car.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(car), K = 5.6 / (bb.max.z - bb.min.z), ctr = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2);
  const chassisVis = new THREE.Group(), WN = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight'], wheelVis = [], wheelPos = [];
  let wr = 0.5;
  WN.forEach(n => { const w = car.getObjectByName(n); if (!w) return; const p = new THREE.Vector3(); w.getWorldPosition(p); wheelPos.push(p.clone().sub(ctr).multiplyScalar(K));
    const wb = new THREE.Box3().setFromObject(w); wr = (wb.max.y - wb.min.y) / 2 * K; const holder = new THREE.Group(), m = w.clone(true); m.position.set(0, 0, 0); m.scale.multiplyScalar(K); m.updateMatrixWorld(true);
    const wbb = new THREE.Box3().setFromObject(m), wc = wbb.getCenter(new THREE.Vector3()); m.position.sub(wc); holder.add(m); holder.rotation.order = 'YXZ'; chassisVis.add(holder); wheelVis.push(holder); w.visible = false; });
  const body = car.getObjectByName('body') || car; const bodyHolder = new THREE.Group(); const bclone = body.clone(true); body.updateMatrixWorld(true);
  bclone.matrix.copy(body.matrixWorld); bclone.matrix.decompose(bclone.position, bclone.quaternion, bclone.scale); bclone.position.sub(ctr).multiplyScalar(K); bclone.scale.multiplyScalar(K); bodyHolder.add(bclone); chassisVis.add(bodyHolder); scene.add(chassisVis);
  wheelPos.forEach((q, k) => wheelVis[k].position.set(q.x, wr, q.z));
  bodyHolder.rotation.order = 'YXZ';

  // ---- the car itself: car.js
  const g0 = TJ.grid[0], CAR = makeCar(TJ, T), S = CAR.S; CAR.place(g0[0], g0[1], Math.PI);
  const A = CAR.snap({}), B = CAR.snap({}), D = CAR.snap({});   // the last two steps, and the state drawn between them

  // ---- particles: tyre smoke (pooled sprites)
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv), SMOKE = [];
  for (let i = 0; i < 48; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xf2f2f2, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); SMOKE.push({ s, life: 0 }); }
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x6fc8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); flame.scale.set(2.4, 2.4, 1); chassisVis.add(flame); flame.position.set(0, 1.0, -3.0);
  const cam = new THREE.PerspectiveCamera(62, W() / Hh(), 0.3, 2600);

  // ---- HUD + controls
  const hud = document.createElement('div'); hud.className = 'vr-hud'; const tuneOn = /[?&]tune\b/.test(location.search);
  hud.innerHTML = `<button class="vr-btn" data-a="back" aria-label="Back">←</button><div class="vr-pill"><small>LAP</small><b class="lap">1/${LAPS}</b></div><div class="vr-pill"><small>TIME</small><b class="tm">0:00.00</b></div><div class="vr-grow"></div><div class="vr-pill"><small>BEST LAP</small><b class="bst">–</b></div>${tuneOn ? '<button class="vr-btn" data-a="tune" aria-label="Tune">⚙</button>' : ''}`;
  const spd = document.createElement('div'); spd.className = 'vr-spd'; spd.innerHTML = '0<small>km/h</small>';
  const ring = document.createElement('div'); ring.className = 'vr-ring idle'; ring.innerHTML = '<i></i>'; const knob = ring.firstChild;
  const drift = document.createElement('div'); drift.className = 'vr-drift'; drift.innerHTML = 'DRIFT<i>hold + slide</i>';
  const tip = document.createElement('div'); tip.className = 'vr-tip'; tip.textContent = 'Thumb down anywhere, slide to steer';
  const big = document.createElement('div'); big.className = 'vr-big'; const toast = document.createElement('div'); toast.className = 'vr-toast'; toast.style.opacity = 0;
  [hud, spd, ring, tip, drift, big, toast].forEach(e => root.appendChild(e));
  const $ = s => hud.querySelector(s); let toastT = 0; const say = (t, c) => { toast.textContent = t; toast.style.color = c || '#fff'; toast.style.opacity = 1; toastT = 1.4; };
  // ?tune: the slider panel
  let tunePanel = null;
  const tuneOpen = () => { if (tunePanel) { tunePanel.remove(); tunePanel = null; return; } tunePanel = document.createElement('div'); tunePanel.className = 'vr-tune';
    tunePanel.innerHTML = '<b>Feel (saved on this phone)</b>' + TUNE_DEF.map(([k, l, a, b, st]) => `<label>${l} <b data-v="${k}">${T[k]}</b><input type="range" min="${a}" max="${b}" step="${st}" value="${T[k]}" data-k="${k}"></label>`).join('') +
      '<button data-t="copy">Copy numbers</button><button data-t="reset" style="background:#777">Reset</button><textarea readonly></textarea>';
    tunePanel.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; T[k] = +e.target.value; tunePanel.querySelector(`[data-v="${k}"]`).textContent = T[k]; tuneSave(); });
    tunePanel.addEventListener('click', e => { const t = e.target.dataset.t; if (t === 'copy') { const s = 'Race tune ' + JSON.stringify(T); const ta = tunePanel.querySelector('textarea'); ta.value = s; ta.select(); try { navigator.clipboard.writeText(s); say('Copied!'); } catch (er) {} }
      if (t === 'reset') { TUNE_DEF.forEach(d => T[d[0]] = d[5]); tuneSave(); tuneOpen(); tuneOpen(); } });
    ['touchstart', 'touchmove', 'touchend'].forEach(ev => tunePanel.addEventListener(ev, e => e.stopPropagation(), { passive: true })); root.appendChild(tunePanel); };
  hud.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'back') history.back(); if (b.dataset.a === 'tune') tuneOpen(); });
  // steering: a finger down anywhere (not on a button) is the steering wheel; how far it slides is how much you steer. The middle follows the thumb
  // when it goes past the end, so turning back always answers at once. A finger on DRIFT drifts, and steers too if no other finger does
  const REACH = () => Math.min(78, root.clientWidth * 0.19), F = new Map();
  const down = (id, x, y) => { const r = drift.getBoundingClientRect(), d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width * 0.62; F.set(id, { x0: x, y0: y, x, d }); tip.style.opacity = 0; };
  const move = (id, x) => { const f = F.get(id); if (!f) return; f.x = x; const m = REACH(); if (x - f.x0 > m) f.x0 = x - m; if (x - f.x0 < -m) f.x0 = x + m; };
  const ui = e => e.target.closest && e.target.closest('.vr-tune,.vr-res,.vr-btn');
  root.addEventListener('touchstart', e => { if (ui(e)) return; e.preventDefault(); for (const t of e.changedTouches) down(t.identifier, t.clientX, t.clientY); }, { passive: false });
  root.addEventListener('touchmove', e => { if (ui(e)) return; e.preventDefault(); for (const t of e.changedTouches) move(t.identifier, t.clientX); }, { passive: false });
  const up = e => { for (const t of e.changedTouches) F.delete(t.identifier); if (!e.touches.length) F.clear(); }; root.addEventListener('touchend', up); root.addEventListener('touchcancel', up);
  root.addEventListener('mousedown', e => { if (!ui(e)) down('m', e.clientX, e.clientY); }); window.addEventListener('mousemove', R.mm = e => move('m', e.clientX)); window.addEventListener('mouseup', R.mu = () => { F.delete('m'); });
  window.addEventListener('blur', R.bl = () => { F.clear(); R.keys = {}; });
  R.kd = e => { R.keys[e.code] = true; if (e.code === 'Escape') history.back(); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }; R.ku = e => { R.keys[e.code] = false; };
  window.addEventListener('keydown', R.kd); window.addEventListener('keyup', R.ku);
  R.rs = () => { ren.setSize(W(), Hh()); cam.aspect = W() / Hh(); cam.updateProjectionMatrix(); }; window.addEventListener('resize', R.rs); R.rs();
  let keyS = 0;
  const input = dt => { let st = null, d = !!(R.keys.Space || R.keys.ShiftLeft || R.keys.ArrowDown || R.keys.KeyS); for (const f of F.values()) { if (f.d) d = true; else st = f; } if (!st) for (const f of F.values()) st = f;
    const k = (R.keys.ArrowRight || R.keys.KeyD ? 1 : 0) - (R.keys.ArrowLeft || R.keys.KeyA ? 1 : 0); keyS += Math.max(-5 * dt, Math.min(5 * dt, k - keyS));   // keys (computer): ramp in over 0.2 s
    const x = R.bot ? R.bot.s : st ? (st.x - st.x0) / REACH() : keyS; if (R.bot) d = !!R.bot.d;
    ring.classList.toggle('idle', !st); if (st) { ring.style.left = st.x0 + 'px'; ring.style.top = st.y0 - (st.d ? 96 : 0) + 'px'; } else { ring.style.left = '32%'; ring.style.top = '86%'; }
    knob.style.transform = `translateX(${(x * 50).toFixed(1)}px)`; drift.classList.toggle('on', d); drift.classList.toggle('c1', S.drifting && S.charge > CHARGE[0] && S.charge <= CHARGE[1]); drift.classList.toggle('c2', S.drifting && S.charge > CHARGE[1]);
    return { s: curve(x), d }; };

  const i0 = S.idx, toLine = ((TJ.sf - i0) + N) % N;
  let state = 'count', clock = -3.6, lapStart = 0, lap = 0, laps = [], best = Infinity, lastBeep = 4, lastI = i0, prog = 0;
  const bestKey = 'vin_race_best3'; if (+LS(bestKey)) $('.bst').textContent = fmt(+LS(bestKey));
  const said = { boost: ['BOOST!', '#7fd0ff'], super: ['SUPER BOOST!', '#ffb347'], back: ['Back on track', '#fff'] };
  // progress + laps (after each frame)
  function laps_() { let di = S.idx - lastI; if (di > N / 2) di -= N; if (di < -N / 2) di += N; lastI = S.idx; prog += di; if (state !== 'race') return;
    const done = prog >= toLine ? Math.floor((prog - toLine) / N) + 1 : 0;
    if (done > lap) { if (lap >= 1) { const lt = clock - lapStart; laps.push(lt); if (lt < best) best = lt; if (lt < (+LS(bestKey) || 1e9)) { LS(bestKey, lt.toFixed(3)); say('New best lap ' + fmt(lt) + '!', '#ffe27a'); } else say('Lap ' + lap + '  ' + fmt(lt)); $('.bst').textContent = fmt(+LS(bestKey) || best); }
      lap = done; lapStart = clock; if (lap > LAPS) finish(); else $('.lap').textContent = lap + '/' + LAPS; } }
  function finish() { state = 'done'; const total = laps.reduce((a, b) => a + b, 0), bi = laps.indexOf(Math.min(...laps)); const res = document.createElement('div'); res.className = 'vr-res';
    res.innerHTML = `<h2>🏁 Finished!</h2><div class="sub">Vinland Raceway · the Fjord Loop · ${LAPS} laps</div><div class="t">${fmt(total)}</div><ol>${laps.map((t, i) => `<li class="${i === bi ? 'b' : ''}"><span>Lap ${i + 1}${i === bi ? ' · best' : ''}</span><b>${fmt(t)}</b></li>`).join('')}</ol>
      <div class="sub" style="font-size:13px;margin-bottom:6px">Your best lap ever: <b>${fmt(+LS(bestKey) || laps[bi])}</b></div><button class="go">Race again</button><button class="bk">Back to the map</button>`;
    root.appendChild(res); res.querySelector('.go').onclick = () => { res.remove(); restart(); }; res.querySelector('.bk').onclick = () => history.back(); }
  function restart() { CAR.place(g0[0], g0[1], Math.PI); CAR.snap(A); CAR.snap(B); camYaw = S.t; kick = 0;
    lastI = i0; prog = 0; lap = 0; laps = []; best = Infinity; clock = -3.6; lastBeep = 4; state = 'count'; $('.lap').textContent = '1/' + LAPS; $('.tm').textContent = '0:00.00'; }

  // ---- the loop
  let last = performance.now(), slow = 0, frames = 0, smokeI = 0, acc = 0, camYaw = Math.PI, kick = 0, bobT = 0, spdN = -1;
  const STEP = 1 / 120, look = new THREE.Vector3(), showFps = /[?&](fps|tune)\b/.test(location.search);
  function frame(now) {
    if (!R || !R.alive) return; if (!R.manual) R.raf = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    if (dt > 0.038) slow++; else slow = Math.max(0, slow - 1); if (slow > 45 && R.dpr > 1) { R.dpr = Math.max(1, R.dpr - 0.25); ren.setPixelRatio(R.dpr); R.rs(); slow = 0; if (R.dpr <= 1 && sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); sun.shadow.map && (sun.shadow.map.dispose(), sun.shadow.map = null); } }
    const inp = input(dt); clock += dt;
    if (state === 'count') { const k = Math.ceil(-clock - 0.6); if (k < lastBeep && k >= 1 && k <= 3) { lastBeep = k; big.textContent = k; } if (clock >= -0.6) { state = 'race'; clock = 0; lapStart = 0; big.textContent = 'GO!'; setTimeout(() => { tip.style.opacity = 0; }, 2500); setTimeout(() => { if (state !== 'count') big.textContent = ''; }, 700); } }
    acc += dt; while (acc >= STEP) { CAR.snap(A); CAR.step(STEP, inp, state === 'race'); CAR.snap(B); acc -= STEP; }
    for (const e of S.ev) { if (said[e]) say(...said[e]); if (e === 'back') { CAR.snap(A); camYaw = S.t; } if (e === 'boost' || e === 'super') kick = e === 'super' ? 1 : 0.7; } S.ev.length = 0;
    laps_(); if (state === 'race') $('.tm').textContent = fmt(Math.max(0, clock));
    // draw the car exactly where it is between the last two steps
    CAR.blend(A, B, acc / STEP, D); bobT += dt * Math.min(40, D.v); const rough = S.surf === 'kerb' ? 0.03 : S.surf === 'grass' || S.surf === 'gravel' ? 0.05 : 0.006, bob = Math.sin(bobT * 1.7) * rough * Math.min(1, D.v / 20);
    chassisVis.position.set(D.x, TRACK_Y + D.y, D.z); chassisVis.rotation.y = D.h; bodyHolder.rotation.set(D.pitch, 0, D.roll); bodyHolder.position.y = D.sink + bob;
    wheelVis.forEach((w, k) => { w.rotation.set(D.spin % (Math.PI * 2), k < 2 ? D.wheel : 0, 0); });
    flame.material.opacity = S.boost > 0 ? 0.7 + Math.random() * 0.3 : 0; flame.material.color.set(S.level > 1 ? 0xffa040 : 0x6fc8ff);
    // smoke from the back wheels when sliding; dust off the road
    const sliding = S.drifting || ((S.surf === 'gravel' || S.surf === 'grass') && S.v > 8) || S.wall > 0.5;
    if (sliding && (frames++ & 1) === 0) for (const k of [2, 3]) { const p = SMOKE[smokeI++ % SMOKE.length], q = wheelPos[k], sn = Math.sin(D.h), cs = Math.cos(D.h), t = { x: D.x + q.x * cs + q.z * sn, z: D.z - q.x * sn + q.z * cs }; p.life = 1; p.s.visible = true; p.s.position.set(t.x, TRACK_Y + 0.4, t.z); p.s.material.color.set(S.surf === 'gravel' || S.surf === 'grass' ? 0xd8c49a : S.drifting && S.charge > CHARGE[1] ? 0xffb060 : S.drifting && S.charge > CHARGE[0] ? 0x9fd4ff : 0xf4f4f4); }   // smoke turns blue, then orange: that is the boost you get if you let go now
    SMOKE.forEach(p => { if (p.life <= 0) return; p.life -= dt * 1.1; const k = 1 - p.life; p.s.scale.setScalar(1.2 + k * 4.5); p.s.position.y += dt * 1.2; p.s.material.opacity = Math.max(0, p.life) * 0.5; if (p.life <= 0) p.s.visible = false; });
    // chase camera: behind the direction of TRAVEL (never the nose), a touch ahead of the turn so you see into the corner. It sits at a fixed
    // distance from the car, so the car never trembles on the screen; only the angle and the distance are eased
    const aim = D.t + D.rate * 0.16, vr = D.v / (T.top / 3.6); camYaw += Math.atan2(Math.sin(aim - camYaw), Math.cos(aim - camYaw)) * (1 - Math.exp(-dt * 7)); kick *= Math.exp(-dt * 2.6);
    const hx = Math.sin(camYaw), hz = Math.cos(camYaw), dist = T.cam + Math.min(1.2, vr) * 1.5 + kick * 2.6, hgt = T.cam * 0.46;
    cam.position.set(D.x - hx * dist, TRACK_Y + hgt, D.z - hz * dist); look.set(D.x + hx * 11, TRACK_Y + 0.6, D.z + hz * 11); cam.lookAt(look);
    const fov = 60 + Math.min(1.25, vr) * 9 + kick * 13; cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 9)); cam.updateProjectionMatrix();
    // the sun and its small shadow box follow the car
    sun.position.set(D.x - 26, TRACK_Y + 48, D.z - 18); sun.target.position.set(D.x, TRACK_Y, D.z); sun.target.updateMatrixWorld();
    R.fq = (R.fq || []); R.fq.push(dt); if (R.fq.length > 60) R.fq.shift();
    const kmh = Math.round(D.v * 3.6); if (kmh !== spdN) { spdN = kmh; spd.innerHTML = kmh + '<small>km/h</small>' + (showFps ? '<small style="display:block;font-size:12px">' + Math.round(R.fq.length / R.fq.reduce((a, b) => a + b, 0)) + ' fps · ' + R.dpr + 'x · ' + R.tier + '</small>' : ''); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.style.opacity = 0; }
    ren.render(scene, cam);
  }
  R.raf = requestAnimationFrame(frame);
  R.dump = () => ({ x: S.x, z: S.z, a: S.h, t: S.t, v: S.v, d: S.d, steer: S.steer, idx: S.idx, drifting: S.drifting, side: S.side, charge: S.charge, surf: S.surf, state, lap, laps, clock, prog, tier: R.tier, cam: camYaw, draw: { ...D } });
  R.tick = ms => frame(last + ms);
  R.pose = (x, z, a) => { CAR.place(x, z, a); CAR.snap(A); CAR.snap(B); lastI = S.idx; camYaw = a; };
}

export function stop() {
  if (!R) return; const r = R; R = null; r.alive = false; cancelAnimationFrame(r.raf);
  window.removeEventListener('popstate', r.onPop); window.removeEventListener('keydown', r.kd); window.removeEventListener('keyup', r.ku); window.removeEventListener('resize', r.rs); window.removeEventListener('mouseup', r.mu); window.removeEventListener('mousemove', r.mm); window.removeEventListener('blur', r.bl);
  try { r.ren && (r.ren.dispose(), r.ren.forceContextLoss && r.ren.forceContextLoss()); } catch (e) {}
  r.root.remove(); window.VIN_APP && VIN_APP.show(); if (window.VIN3D_SEE) setTimeout(() => VIN3D_SEE('raceway'), 60);
}
export const VinRace = { start, stop, get state() { return R && R.dump ? R.dump() : null; },
  manual(on) { if (!R) return; R.manual = on; cancelAnimationFrame(R.raf); if (!on) R.raf = requestAnimationFrame(t => R.tick(16)); }, tick(ms) { R && R.tick && R.tick(ms); }, pose(x, z, a) { R && R.pose && R.pose(x, z, a); }, bot(b) { if (R) R.bot = b; } };
window.VinRace = VinRace;
