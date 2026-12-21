/* VINLAND RACEWAY · RACE MODE, build 1 of the "feel" rework (22 Dec, Dev: "real physics, real lighting"). TEST MAP ONLY.
   Loaded only when you tap Race (an ES module with its own modern three.js r170 + cannon-es; the map's own three.js is not touched).
   - PHYSICS: cannon-es RaycastVehicle: a real chassis on 4 sprung wheels (suspension bounce, body roll, nose dip, wheels that steer and spin),
     with an arcade layer on top (grip help, downforce, drift = looser rear tyres + a push into the turn, boost after a good drift, never flips).
   - ?tune: a hidden panel with sliders for every feel number; Dev finds the feel on his phone and copies the numbers.
   - LIGHT: Poly Haven sky HDRI (CC0) for sky light + reflections, ACES tone mapping, a warm sun, ONE soft shadow (the car only),
     a glossy Vinland-red car with white stripes. Budget phones get a smaller shadow and pixel ratio; strong phones a sharper image.
   - The flicker on the start straight is fixed in the track model itself (build_raceway.py: flat layers >= 3 cm apart).
   Sound comes in build 2 (real CC0 recordings). Licences: map-test/race/LICENCES.md */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { EXRLoader } from './vendor/EXRLoader.js';
import * as CANNON from './vendor/cannon-es.js';

const BASE = new URL('./', import.meta.url).href, V = '?v=22dec';
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const LAPS = 3, TRACK_Y = 0.38;

// ---------------------------------------------------------------- the feel numbers (?tune changes them; Dev sends back the ones he likes)
const TUNE_DEF = [   // key, label, min, max, step, default
  ['top', 'Top speed (km/h)', 120, 300, 5, 205], ['accel', 'Acceleration', 4, 30, 0.5, 13], ['grip', 'Grip (tyres)', 1, 10, 0.1, 3.6],
  ['assist', 'Grip help (less sliding)', 0, 15, 0.5, 6], ['steer', 'Steering lock', 0.15, 0.8, 0.01, 0.42], ['steerSpd', 'Steering speed', 1, 16, 0.5, 6],
  ['steerRet', 'Steering return', 1, 20, 0.5, 9], ['drift', 'Drift turn rate', 0.3, 2.5, 0.05, 0.9], ['driftGrip', 'Rear grip in a drift', 0.05, 1, 0.01, 0.42],
  ['boost', 'Boost power (km/h)', 0, 80, 1, 34], ['down', 'Downforce', 0, 3, 0.05, 0.8], ['susp', 'Suspension stiffness', 10, 90, 1, 38],
  ['damp', 'Suspension damping', 1, 8, 0.1, 3.2], ['roll', 'Body roll', 0, 0.3, 0.005, 0.2], ['grav', 'Gravity x', 1, 3, 0.05, 1.6],
  ['camDist', 'Camera distance', 4, 18, 0.25, 9.5], ['camH', 'Camera height', 1.5, 9, 0.1, 3.8], ['camLag', 'Camera lag', 2, 20, 0.5, 8], ['fov', 'Camera FOV', 45, 90, 1, 64]];
const T = {}; TUNE_DEF.forEach(d => T[d[0]] = d[5]);
try { Object.assign(T, JSON.parse(LS('vin_race_tune') || '{}')); } catch (e) {}
const tuneSave = () => LS('vin_race_tune', JSON.stringify(T));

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
#vrace .vr-spd{position:absolute;left:14px;bottom:calc(34vh + 10px);font-weight:900;font-size:34px;text-shadow:0 2px 8px rgba(0,0,0,.35);pointer-events:none}
#vrace .vr-spd small{font-size:13px;font-weight:700;margin-left:3px}
#vrace .vr-pad{position:absolute;left:0;right:0;bottom:0;height:34vh;display:flex;padding-bottom:env(safe-area-inset-bottom)}
#vrace .vr-zone{flex:1;display:flex;align-items:center;justify-content:center;background:linear-gradient(to top,rgba(20,28,40,.34),rgba(20,28,40,0))}
#vrace .vr-zone svg{width:96px;height:96px;opacity:.62;filter:drop-shadow(0 3px 6px rgba(0,0,0,.35));transition:transform .08s,opacity .08s}
#vrace .vr-zone.on svg{opacity:1;transform:scale(1.12)}
#vrace .vr-zone.on{background:linear-gradient(to top,rgba(20,28,40,.5),rgba(20,28,40,0))}
#vrace .vr-drift{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom) + 6vh);transform:translateX(-50%);width:96px;height:96px;border-radius:50%;border:3px solid rgba(255,255,255,.9);background:rgba(208,32,42,.85);font-weight:900;font-size:15px;letter-spacing:.06em;color:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:0 6px 18px rgba(0,0,0,.3)}
#vrace .vr-drift.on{background:rgba(255,140,40,.95);transform:translateX(-50%) scale(.93)}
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
const ARROW = d => `<svg viewBox="0 0 100 100"><path d="${d < 0 ? 'M66 12 L26 50 L66 88' : 'M34 12 L74 50 L34 88'}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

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
    const wbb = new THREE.Box3().setFromObject(m), wc = wbb.getCenter(new THREE.Vector3()); m.position.sub(wc); holder.add(m); scene.add(holder); wheelVis.push(holder); w.visible = false; });
  const body = car.getObjectByName('body') || car; const bodyHolder = new THREE.Group(); const bclone = body.clone(true); body.updateMatrixWorld(true);
  bclone.matrix.copy(body.matrixWorld); bclone.matrix.decompose(bclone.position, bclone.quaternion, bclone.scale); bclone.position.sub(ctr).multiplyScalar(K); bclone.scale.multiplyScalar(K); bodyHolder.add(bclone); chassisVis.add(bodyHolder); scene.add(chassisVis);
  const CHY = 0.40, REST = 0.42;   // the physics centre of mass sits 0.4 m up (like a real F1 car), so it never wheelies or flips; the visual car is unchanged
  bodyHolder.position.y = -CHY;   // the visual body: its bottom on the ground when the chassis sits at rest
  const connY = () => wr - CHY + (REST - 9.82 * T.grav / (4 * T.susp));   // where each spring hangs, so the wheels touch the ground at rest

  // ---- physics: cannon-es, a real raycast vehicle
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82 * T.grav, 0) }); world.broadphase = new CANNON.SAPBroadphase(world); world.allowSleep = false; world.defaultContactMaterial.friction = 0.02;
  const groundMat = new CANNON.Material('ground'), wallMat = new CANNON.Material('wall'), carMat = new CANNON.Material('car');
  world.addContactMaterial(new CANNON.ContactMaterial(wallMat, carMat, { friction: 0.04, restitution: 0.25 }));
  const gb = new CANNON.Body({ mass: 0, material: groundMat }); gb.addShape(new CANNON.Plane()); gb.quaternion.setFromEuler(-Math.PI / 2, 0, 0); gb.position.set(0, TRACK_Y, 0); world.addBody(gb);
  for (const sd of [1, -1]) for (let i = 0; i < N; i += 2) {   // the barriers, where the Raceway's guard rails / tyre walls are
    const j = (i + 2) % N, ra = TJ.rail[i][sd > 0 ? 0 : 1], rb = TJ.rail[j][sd > 0 ? 0 : 1];
    const ax = L[i][0] + TZ[i] * sd * ra, az = L[i][1] - TX[i] * sd * ra, bx = L[j][0] + TZ[j] * sd * rb, bz = L[j][1] - TX[j] * sd * rb, len = Math.hypot(bx - ax, bz - az);
    if (len < 0.1) continue; const w = new CANNON.Body({ mass: 0, material: wallMat }); w.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 1.2, len / 2 + 0.35)));
    w.position.set((ax + bx) / 2 + TZ[i] * sd * 0.4, TRACK_Y + 1.2, (az + bz) / 2 - TX[i] * sd * 0.4); w.quaternion.setFromEuler(0, Math.atan2(bx - ax, bz - az), 0); world.addBody(w); }
  const chassis = new CANNON.Body({ mass: 760, material: carMat, angularDamping: 0.35, linearDamping: 0.01 });
  chassis.addShape(new CANNON.Box(new CANNON.Vec3(1.15, 0.3, 2.7)), new CANNON.Vec3(0, 0.45, 0));   // the box sits above the centre of mass (low centre = stable)
  const g0 = TJ.grid[0]; chassis.position.set(g0[0], TRACK_Y + CHY + 0.05, g0[1]); chassis.quaternion.setFromEuler(0, Math.PI, 0); world.addBody(chassis);
  const veh = new CANNON.RaycastVehicle({ chassisBody: chassis, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
  wheelPos.forEach((p, k) => veh.addWheel({ radius: wr, directionLocal: new CANNON.Vec3(0, -1, 0), axleLocal: new CANNON.Vec3(-1, 0, 0), chassisConnectionPointLocal: new CANNON.Vec3(p.x, connY(), p.z),
    suspensionRestLength: REST, suspensionStiffness: T.susp, dampingRelaxation: T.damp * 0.8, dampingCompression: T.damp, maxSuspensionForce: 1e6, maxSuspensionTravel: 0.32, frictionSlip: T.grip,
    rollInfluence: T.roll, useCustomSlidingRotationalSpeed: true, customSlidingRotationalSpeed: -30 }));
  veh.addToWorld(world);
  const applyTune = () => { world.gravity.set(0, -9.82 * T.grav, 0); veh.wheelInfos.forEach(w => { w.chassisConnectionPointLocal.y = connY(); w.suspensionStiffness = T.susp; w.dampingCompression = T.damp; w.dampingRelaxation = T.damp * 0.8; w.rollInfluence = T.roll; }); };
  const ENG = -1, WHEELSHARE = 0.3;   // cannon's engine sign (tested); 30% of the drive goes through the rear tyres (squat, wheelspin look), 70% straight to the car (no wheelies)

  // ---- particles: tyre smoke (pooled sprites)
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv), SMOKE = [];
  for (let i = 0; i < 48; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xf2f2f2, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); SMOKE.push({ s, life: 0 }); }
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x6fc8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); flame.scale.set(2.4, 2.4, 1); chassisVis.add(flame); flame.position.set(0, 0.1 - CHY + 0.9, -3.0);
  const cam = new THREE.PerspectiveCamera(T.fov, W() / Hh(), 0.3, 2600);

  // ---- HUD + controls
  const hud = document.createElement('div'); hud.className = 'vr-hud'; const tuneOn = /[?&]tune\b/.test(location.search);
  hud.innerHTML = `<button class="vr-btn" data-a="back" aria-label="Back">←</button><div class="vr-pill"><small>LAP</small><b class="lap">1/${LAPS}</b></div><div class="vr-pill"><small>TIME</small><b class="tm">0:00.00</b></div><div class="vr-grow"></div><div class="vr-pill"><small>BEST LAP</small><b class="bst">–</b></div>${tuneOn ? '<button class="vr-btn" data-a="tune" aria-label="Tune">⚙</button>' : ''}`;
  const spd = document.createElement('div'); spd.className = 'vr-spd'; spd.innerHTML = '0<small>km/h</small>';
  const pad = document.createElement('div'); pad.className = 'vr-pad'; pad.innerHTML = `<div class="vr-zone" data-z="-1">${ARROW(-1)}</div><div class="vr-zone" data-z="1">${ARROW(1)}</div>`;
  const drift = document.createElement('div'); drift.className = 'vr-drift'; drift.innerHTML = 'DRIFT<i>hold in a turn</i>';
  const big = document.createElement('div'); big.className = 'vr-big'; const toast = document.createElement('div'); toast.className = 'vr-toast'; toast.style.opacity = 0;
  [hud, spd, pad, drift, big, toast].forEach(e => root.appendChild(e));
  const $ = s => hud.querySelector(s); let toastT = 0; const say = (t, c) => { toast.textContent = t; toast.style.color = c || '#fff'; toast.style.opacity = 1; toastT = 1.4; };
  // ?tune: the slider panel
  let tunePanel = null;
  const tuneOpen = () => { if (tunePanel) { tunePanel.remove(); tunePanel = null; return; } tunePanel = document.createElement('div'); tunePanel.className = 'vr-tune';
    tunePanel.innerHTML = '<b>Feel (saved on this phone)</b>' + TUNE_DEF.map(([k, l, a, b, st]) => `<label>${l} <b data-v="${k}">${T[k]}</b><input type="range" min="${a}" max="${b}" step="${st}" value="${T[k]}" data-k="${k}"></label>`).join('') +
      '<button data-t="copy">Copy numbers</button><button data-t="reset" style="background:#777">Reset</button><textarea readonly></textarea>';
    tunePanel.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; T[k] = +e.target.value; tunePanel.querySelector(`[data-v="${k}"]`).textContent = T[k]; tuneSave(); applyTune(); });
    tunePanel.addEventListener('click', e => { const t = e.target.dataset.t; if (t === 'copy') { const s = 'Race tune ' + JSON.stringify(T); const ta = tunePanel.querySelector('textarea'); ta.value = s; ta.select(); try { navigator.clipboard.writeText(s); say('Copied!'); } catch (er) {} }
      if (t === 'reset') { TUNE_DEF.forEach(d => T[d[0]] = d[5]); tuneSave(); applyTune(); tuneOpen(); tuneOpen(); } });
    ['touchstart', 'touchmove', 'touchend'].forEach(ev => tunePanel.addEventListener(ev, e => e.stopPropagation(), { passive: true })); root.appendChild(tunePanel); };
  hud.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'back') history.back(); if (b.dataset.a === 'tune') tuneOpen(); });
  const zoneOf = (x, y) => { const r = drift.getBoundingClientRect(); if (Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width * 0.62) return 'd'; if (y < root.clientHeight * 0.55) return null; return x < root.clientWidth / 2 ? 'l' : 'r'; };
  const onT = e => { if (e.target.closest && e.target.closest('.vr-tune,.vr-res,.vr-btn')) return; e.preventDefault(); R.touches.clear(); for (const t of e.touches) { const z = zoneOf(t.clientX, t.clientY); if (z) R.touches.set(t.identifier, z); } };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(ev => root.addEventListener(ev, onT, { passive: false }));
  let mouse = null; root.addEventListener('mousedown', e => { if (e.target.closest('.vr-btn,.vr-res,.vr-tune')) return; mouse = zoneOf(e.clientX, e.clientY); }); window.addEventListener('mouseup', R.mu = () => { mouse = null; });
  R.kd = e => { R.keys[e.code] = true; if (e.code === 'Escape') history.back(); if (/Arrow|Space/.test(e.code)) e.preventDefault(); }; R.ku = e => { R.keys[e.code] = false; };
  window.addEventListener('keydown', R.kd); window.addEventListener('keyup', R.ku);
  R.rs = () => { ren.setSize(W(), Hh()); cam.aspect = W() / Hh(); cam.updateProjectionMatrix(); }; window.addEventListener('resize', R.rs); R.rs();
  const input = () => { let l = !!(R.keys.ArrowLeft || R.keys.KeyA), r = !!(R.keys.ArrowRight || R.keys.KeyD), d = !!(R.keys.Space || R.keys.ShiftLeft || R.keys.ArrowDown || R.keys.KeyS);
    for (const z of R.touches.values()) { if (z === 'l') l = true; if (z === 'r') r = true; if (z === 'd') d = true; } if (mouse === 'l') l = true; if (mouse === 'r') r = true; if (mouse === 'd') d = true;
    pad.children[0].classList.toggle('on', l); pad.children[1].classList.toggle('on', r); drift.classList.toggle('on', d); return { s: (r ? 1 : 0) - (l ? 1 : 0), d }; };

  // ---- the track line: nearest point + signed distance
  const near = (x, z, i0) => { let best = 1e9, bi = i0, bd = 0;
    for (let k = -16; k <= 16; k++) { const i = (i0 + k + N) % N, j = (i + 1) % N, ax = L[i][0], az = L[i][1], ux = L[j][0] - ax, uz = L[j][1] - az, l2 = ux * ux + uz * uz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)), px = ax + ux * t, pz = az + uz * t, dd = (x - px) ** 2 + (z - pz) ** 2;
      if (dd < best) { best = dd; bi = i; bd = (x - px) * TZ[i] + (z - pz) * -TX[i]; } } return { i: bi, d: bd }; };
  let i0 = 0, b0 = 1e9; L.forEach((p, i) => { const d = (p[0] - g0[0]) ** 2 + (p[1] - g0[1]) ** 2; if (d < b0) { b0 = d; i0 = i; } });
  const toLine = ((TJ.sf - i0) + N) % N;
  const S = { idx: i0, steer: 0, drifting: false, dside: 0, charge: 0, boost: 0, surf: 'road', slip: 0, v: 0, upT: 0 };
  let state = 'count', clock = -3.6, lapStart = 0, lap = 0, laps = [], best = Infinity, lastBeep = 4, lastI = i0, prog = 0;
  const bestKey = 'vin_race_best2'; if (+LS(bestKey)) $('.bst').textContent = fmt(+LS(bestKey));
  const fwd = new CANNON.Vec3(), right = new CANNON.Vec3(), up = new CANNON.Vec3();
  const reset = (idx) => { const p = L[idx], a = Math.atan2(TX[idx], TZ[idx]); chassis.position.set(p[0], TRACK_Y + CHY + 0.3, p[1]); chassis.quaternion.setFromEuler(0, a, 0); chassis.velocity.set(0, 0, 0); chassis.angularVelocity.set(0, 0, 0); S.drifting = false; };

  // ---- one physics step (60 Hz): the arcade layer on top of the real car
  function step(dt, inp) {
    const go = state === 'race';
    chassis.quaternion.vmult(new CANNON.Vec3(0, 0, 1), fwd); chassis.quaternion.vmult(new CANNON.Vec3(-1, 0, 0), right); chassis.quaternion.vmult(new CANNON.Vec3(0, 1, 0), up);
    const vel = chassis.velocity, vF = vel.dot(fwd), vR = vel.dot(right), top = T.top / 3.6 + (S.boost > 0 ? T.boost / 3.6 : 0);
    const n = near(chassis.position.x, chassis.position.z, S.idx), ad = Math.abs(n.d), rail = TJ.rail[n.i][n.d >= 0 ? 0 : 1], outside = rail > 20; S.idx = n.i;
    S.surf = ad > H + 1.6 ? (outside ? (ad > TJ.run ? 'gravel' : 'runoff') : 'grass') : ad > H - 0.4 ? 'kerb' : 'road';
    const sf = { road: 1, kerb: 1, runoff: 0.92, grass: 0.6, gravel: 0.42 }[S.surf];
    // steering: quick in, quick back to centre; less lock at speed
    const want = inp.s, rate = want !== 0 && Math.sign(want) === Math.sign(S.steer || want) ? T.steerSpd : T.steerRet; S.steer += Math.max(-rate * dt, Math.min(rate * dt, want - S.steer));
    // drift: hold DRIFT in a turn at speed. The rear tyres let go and the drift turns the car at a steady rate (steer to tighten or widen it); let go after ~1 s for a boost
    const wantDrift = go && inp.d && Math.abs(S.steer) > 0.3 && vF > 14;
    if (wantDrift && !S.drifting) { S.drifting = true; S.dside = Math.sign(S.steer); S.charge = 0; S.v0 = vF; }
    if (S.drifting && (!inp.d || vF < 9)) { if (S.charge > 1.7) { S.boost = 1.5; say('SUPER BOOST!', '#ffb347'); } else if (S.charge > 0.8) { S.boost = 1.0; say('BOOST!', '#7fd0ff'); } S.drifting = false; }
    if (S.drifting) S.charge += dt * (0.6 + 0.6 * Math.abs(S.steer));
    veh.wheelInfos.forEach((w, k) => { w.frictionSlip = T.grip * sf * (S.drifting && k >= 2 ? T.driftGrip : 1); });
    const lock = T.steer * (1 - 0.55 * Math.min(1, Math.abs(vF) / (T.top / 3.6))) * (S.drifting ? 0.25 : 1); for (const k of [0, 1]) veh.setSteeringValue(-S.steer * lock, k);   // negative = right (tested)
    if (S.drifting) { const wy = -S.dside * T.drift * (0.7 + 0.5 * S.steer * S.dside); chassis.angularVelocity.y += (wy - chassis.angularVelocity.y) * Math.min(1, 10 * dt);
      const vT = S.v0 * 0.95; if (vF < vT) chassis.velocity.vadd(fwd.scale((vT - vF) * Math.min(1, 4 * dt)), chassis.velocity); }
    // engine: the car drives itself; brake = DRIFT without steering
    const braking = go && inp.d && !S.drifting && Math.abs(inp.s) < 0.3;
    let f = 0; if (go && !braking && vF < top * sf) f = T.accel * chassis.mass * Math.pow(Math.max(0, 1 - vF / (top * sf)), 0.55) / 2;
    if (S.boost > 0) { f += T.accel * chassis.mass * 0.6; S.boost -= dt; }
    for (const k of [2, 3]) veh.applyEngineForce(ENG * f * WHEELSHARE, k); chassis.applyForce(fwd.scale(2 * f * (1 - WHEELSHARE)));   // (cannon-es: the point is relative to the centre; none = the centre)
    for (let k = 0; k < 4; k++) veh.setBrake(braking ? 26 : !go ? 60 : 0, k);
    if (vF > top * sf * 1.02) chassis.velocity.vsub(fwd.scale((vF - top * sf) * Math.min(1, dt * 2.5)), chassis.velocity);   // over the limit (off the road, after a boost): ease back
    // grip help: takes away part of the sideways slide (more when not drifting) so the car goes where you point it
    const assist = (S.drifting ? 0.25 : 1) * T.assist; chassis.velocity.vsub(right.scale(vR * Math.min(1, assist * dt)), chassis.velocity);
    // downforce: presses the car down with speed (more grip, flatter at speed)
    chassis.applyForce(up.scale(-T.down * vF * vF * 2.2));
    // never stuck upside down / far off: back on the track line
    if (up.y < 0.35) { S.upT += dt; if (S.upT > 1.4) { reset(S.idx); S.upT = 0; } } else S.upT = 0;
    if (go && vel.length() < 1.2) { S.stuckT = (S.stuckT || 0) + dt; if (S.stuckT > 2.5) { reset((S.idx + 3) % N); S.stuckT = 0; say('Back on track'); } } else S.stuckT = 0;   // stopped against a wall: back on the track line
    S.v = Math.max(0, vF); S.slip = Math.abs(vR) + (S.drifting ? 6 : 0); S.vR = vR;
  }
  // progress + laps (after each frame)
  function laps_() { let di = S.idx - lastI; if (di > N / 2) di -= N; if (di < -N / 2) di += N; lastI = S.idx; prog += di; if (state !== 'race') return;
    const done = prog >= toLine ? Math.floor((prog - toLine) / N) + 1 : 0;
    if (done > lap) { if (lap >= 1) { const lt = clock - lapStart; laps.push(lt); if (lt < best) best = lt; if (lt < (+LS(bestKey) || 1e9)) { LS(bestKey, lt.toFixed(3)); say('New best lap ' + fmt(lt) + '!', '#ffe27a'); } else say('Lap ' + lap + '  ' + fmt(lt)); $('.bst').textContent = fmt(+LS(bestKey) || best); }
      lap = done; lapStart = clock; if (lap > LAPS) finish(); else $('.lap').textContent = lap + '/' + LAPS; } }
  function finish() { state = 'done'; const total = laps.reduce((a, b) => a + b, 0), bi = laps.indexOf(Math.min(...laps)); const res = document.createElement('div'); res.className = 'vr-res';
    res.innerHTML = `<h2>🏁 Finished!</h2><div class="sub">Vinland Raceway · the Fjord Loop · ${LAPS} laps</div><div class="t">${fmt(total)}</div><ol>${laps.map((t, i) => `<li class="${i === bi ? 'b' : ''}"><span>Lap ${i + 1}${i === bi ? ' · best' : ''}</span><b>${fmt(t)}</b></li>`).join('')}</ol>
      <div class="sub" style="font-size:13px;margin-bottom:6px">Your best lap ever: <b>${fmt(+LS(bestKey) || laps[bi])}</b></div><button class="go">Race again</button><button class="bk">Back to the map</button>`;
    root.appendChild(res); res.querySelector('.go').onclick = () => { res.remove(); restart(); }; res.querySelector('.bk').onclick = () => history.back(); }
  function restart() { reset(i0); chassis.position.set(g0[0], TRACK_Y + CHY + 0.15, g0[1]); chassis.quaternion.setFromEuler(0, Math.PI, 0); Object.assign(S, { idx: i0, steer: 0, drifting: false, charge: 0, boost: 0 });
    lastI = i0; prog = 0; lap = 0; laps = []; best = Infinity; clock = -3.6; lastBeep = 4; state = 'count'; $('.lap').textContent = '1/' + LAPS; $('.tm').textContent = '0:00.00'; }

  // ---- the loop
  let last = performance.now(), slow = 0, frames = 0, smokeI = 0, acc = 0;
  const camPos = new THREE.Vector3(g0[0], 6, g0[1] + 12), look = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  function frame(now) {
    if (!R || !R.alive) return; if (!R.manual) R.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (dt > 0.038) slow++; else slow = Math.max(0, slow - 1); if (slow > 45 && R.dpr > 1) { R.dpr = Math.max(1, R.dpr - 0.25); ren.setPixelRatio(R.dpr); R.rs(); slow = 0; if (R.dpr <= 1 && sun.shadow.mapSize.x > 512) { sun.shadow.mapSize.set(512, 512); sun.shadow.map && (sun.shadow.map.dispose(), sun.shadow.map = null); } }
    const inp = input(); clock += dt;
    if (state === 'count') { const k = Math.ceil(-clock - 0.6); if (k < lastBeep && k >= 1 && k <= 3) { lastBeep = k; big.textContent = k; } if (clock >= -0.6) { state = 'race'; clock = 0; lapStart = 0; big.textContent = 'GO!'; setTimeout(() => { if (state !== 'count') big.textContent = ''; }, 700); } }
    acc += dt; let n = 0; while (acc >= 1 / 60 && n < 4) { step(1 / 60, inp); world.step(1 / 60); acc -= 1 / 60; n++; } if (n === 4) acc = 0;
    laps_(); if (state === 'race') $('.tm').textContent = fmt(Math.max(0, clock));
    // visuals follow physics
    chassisVis.position.copy(chassis.position); chassisVis.quaternion.copy(chassis.quaternion);
    for (let k = 0; k < veh.wheelInfos.length; k++) { veh.updateWheelTransform(k); const t = veh.wheelInfos[k].worldTransform; wheelVis[k].position.copy(t.position); wheelVis[k].quaternion.copy(t.quaternion); }
    flame.material.opacity = S.boost > 0 ? 0.7 + Math.random() * 0.3 : 0; flame.material.color.set(S.charge > 1.7 && S.boost > 0 ? 0xffa040 : 0x6fc8ff);
    // smoke from the back wheels when sliding; dust off the road
    const sliding = S.drifting || S.slip > 4 || ((S.surf === 'gravel' || S.surf === 'grass') && S.v > 8);
    if (sliding && (frames++ & 1) === 0) for (const k of [2, 3]) { const p = SMOKE[smokeI++ % SMOKE.length], t = veh.wheelInfos[k].worldTransform.position; p.life = 1; p.s.visible = true; p.s.position.set(t.x, TRACK_Y + 0.4, t.z); p.s.material.color.set(S.surf === 'gravel' || S.surf === 'grass' ? 0xd8c49a : 0xf4f4f4); }
    SMOKE.forEach(p => { if (p.life <= 0) return; p.life -= dt * 1.1; const k = 1 - p.life; p.s.scale.setScalar(1.2 + k * 4.5); p.s.position.y += dt * 1.2; p.s.material.opacity = Math.max(0, p.life) * 0.5; if (p.life <= 0) p.s.visible = false; });
    // chase camera: behind the car's heading (not its roll), with lag; wider at speed
    const yaw = Math.atan2(2 * (chassis.quaternion.w * chassis.quaternion.y + chassis.quaternion.x * chassis.quaternion.z), 1 - 2 * (chassis.quaternion.y ** 2 + chassis.quaternion.x ** 2));
    const hx = Math.sin(yaw), hz = Math.cos(yaw), vr = S.v / (T.top / 3.6);
    const want = new THREE.Vector3(chassis.position.x - hx * (T.camDist + vr * 1.2), TRACK_Y + T.camH, chassis.position.z - hz * (T.camDist + vr * 1.2)); camPos.lerp(want, 1 - Math.exp(-dt * T.camLag));
    cam.position.copy(camPos); look.set(chassis.position.x + hx * 10, TRACK_Y + 0.8, chassis.position.z + hz * 10); cam.lookAt(look);
    const fov = T.fov + Math.min(1.2, vr) * 9 + (S.boost > 0 ? 6 : 0); cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
    // the sun and its small shadow box follow the car
    sun.position.set(chassis.position.x - 26, chassis.position.y + 48, chassis.position.z - 18); sun.target.position.copy(chassis.position); sun.target.updateMatrixWorld();
    R.fq = (R.fq || []); R.fq.push(dt); if (R.fq.length > 60) R.fq.shift();
    spd.innerHTML = Math.round(S.v * 3.6) + '<small>km/h</small>' + (/[?&](fps|tune)\b/.test(location.search) ? '<small style="display:block;font-size:12px">' + Math.round(R.fq.length / R.fq.reduce((a, b) => a + b, 0)) + ' fps · ' + R.dpr + 'x · ' + R.tier + '</small>' : '');
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.style.opacity = 0; }
    ren.render(scene, cam);
  }
  R.raf = requestAnimationFrame(frame);
  R.dump = () => ({ x: chassis.position.x, y: chassis.position.y, z: chassis.position.z, a: Math.atan2(2 * (chassis.quaternion.w * chassis.quaternion.y + chassis.quaternion.x * chassis.quaternion.z), 1 - 2 * (chassis.quaternion.y ** 2 + chassis.quaternion.x ** 2)),
    v: S.v, idx: S.idx, drifting: S.drifting, surf: S.surf, state, lap, laps, clock, prog, tier: R.tier, eng: ENG, geo: { wheels: wheelPos.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]), wr: +wr.toFixed(3), chy: +CHY.toFixed(3), K: +K.toFixed(3) } });
  R.tick = ms => frame(last + ms);
  R.pose = (x, z, a) => { chassis.position.set(x, TRACK_Y + CHY, z); chassis.quaternion.setFromEuler(0, a, 0); chassis.velocity.set(0, 0, 0); chassis.angularVelocity.set(0, 0, 0); const n2 = near(x, z, S.idx); S.idx = n2.i; lastI = n2.i;
    camPos.set(x - Math.sin(a) * T.camDist, TRACK_Y + T.camH, z - Math.cos(a) * T.camDist); };
}

export function stop() {
  if (!R) return; const r = R; R = null; r.alive = false; cancelAnimationFrame(r.raf);
  window.removeEventListener('popstate', r.onPop); window.removeEventListener('keydown', r.kd); window.removeEventListener('keyup', r.ku); window.removeEventListener('resize', r.rs); window.removeEventListener('mouseup', r.mu);
  try { r.ren && (r.ren.dispose(), r.ren.forceContextLoss && r.ren.forceContextLoss()); } catch (e) {}
  r.root.remove(); window.VIN_APP && VIN_APP.show(); if (window.VIN3D_SEE) setTimeout(() => VIN3D_SEE('raceway'), 60);
}
export const VinRace = { start, stop, get state() { return R && R.dump ? R.dump() : null; },
  manual(on) { if (!R) return; R.manual = on; cancelAnimationFrame(R.raf); if (!on) R.raf = requestAnimationFrame(t => R.tick(16)); }, tick(ms) { R && R.tick && R.tick(ms); }, pose(x, z, a) { R && R.pose && R.pose(x, z, a); } };
window.VinRace = VinRace;
