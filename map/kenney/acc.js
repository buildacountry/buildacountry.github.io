// 7 Dec (Dev): hats and extras as separate little models on top of a Kenney citizen (the bodies are whole models, so no modular parts yet).
// One file for the game (cozy2-test.js) and the lobby's My Look, so both show exactly the same thing.
// VinAcc.apply(root, look, mat) puts look.hat / look.acc on the citizen's head / torso bones. mat(hex) makes a material (the host decides
// the kind and its colour space). Every hat is fitted to THIS character's head, measured from the head vertices in the head bone's own space:
// the crown always covers the whole hair top, so hair never pokes through (tall buns just get a taller crown).
// VinAcc.HATS / VinAcc.EXTRAS = what can be drawn today (only these are offered in the shop tabs). Colours: look.hatColor (0-5), same list as the lobby.
(function () {
  // 7 Dec (Dev): only real Kenney items. These home-made shapes are switched off (empty lists = nothing drawn, no Hats/Extras tabs) until Kenney hats arrive.
  const HATS = [], EXTRAS = [], OLD = ['cap', 'beanie', 'sunhat', 'tophat', 'turban', 'glasses', 'sunglasses', 'backpack', 'scarf'];
  const HATC = ['#c8603f', '#3f5866', '#f6f0e2', '#2f2b28', '#c9922e', '#47684a'];   // = the lobby's KITC.hats (look.hatColor 0-5)
  const boxCache = new WeakMap();
  // the part of the body that a bone carries, as a box in that bone's space (bind pose), plus which way is forward and up there
  function partBox(root, bone) { const T = THREE; let c = boxCache.get(root); if (!c) boxCache.set(root, c = {});
    const key = bone + ':' + root.children.filter(o => o.isSkinnedMesh).map(o => o.geometry.uuid).join(','); if (c[key]) return c[key];
    const b = new T.Box3(), v = new T.Vector3(), M = new T.Matrix4(); let fwd = null, up = null;
    root.traverse(o => { if (!o.isSkinnedMesh) return; const sk = o.skeleton, hi = sk.bones.findIndex(x => x.name === bone); if (hi < 0) return;
      M.copy(sk.boneInverses[hi]).multiply(o.bindMatrix); const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight;
      for (let i = 0; i < P.count; i++) { let w = 0; const si = [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)], sw = [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)]; for (let k = 0; k < 4; k++) if (si[k] === hi) w += sw[k]; if (w < 0.5) continue; v.fromBufferAttribute(P, i).applyMatrix4(M); b.expandByPoint(v); }
      if (!fwd) { const R = new T.Matrix3().setFromMatrix4(M); fwd = new T.Vector3(0, 0, 1).applyMatrix3(R).normalize(); up = new T.Vector3(0, 1, 0).applyMatrix3(R).normalize(); } });
    if (b.isEmpty()) return null; return c[key] = { b, fwd: fwd || new T.Vector3(0, 0, 1), up: up || new T.Vector3(0, 1, 0) }; }
  function boneOf(root, n) { let f = null; root.traverse(o => { if (!f && o.isBone && o.name === n) f = o; }); return f; }
  // a group in the bone's space, turned so that x = right, y = up, z = forward of the character
  function frame(box) { const T = THREE, g = new T.Group(), up = box.up.clone(), fwd = box.fwd.clone().sub(up.clone().multiplyScalar(up.dot(box.fwd))).normalize(), rt = new T.Vector3().crossVectors(up, fwd).normalize();
    g.matrixAutoUpdate = false; g.matrix.makeBasis(rt, up, fwd); return g; }
  // the box seen in the character frame: x/y/z ranges
  function span(box, g) { const T = THREE, inv = new T.Matrix4().copy(g.matrix).invert(), b = new T.Box3(), c = box.b, v = new T.Vector3();
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? c.max.x : c.min.x, i & 2 ? c.max.y : c.min.y, i & 4 ? c.max.z : c.min.z).applyMatrix4(inv); b.expandByPoint(v); } return b; }
  const GEO = new Map(), geo = (k, f) => GEO.get(k) || GEO.set(k, f()).get(k);   // 9 Dec (perf): one shared shape per size: every driver's cap (and every hat of the same size) uses the same geometry
  const r3 = v => Math.round(v * 1000) / 1000;
  function bx(par, mat, w, h, d, x, y, z) { const T = THREE; w = r3(w); h = r3(h); d = r3(d); const m = new THREE.Mesh(geo('b' + w + ',' + h + ',' + d, () => new T.BoxGeometry(w, h, d)), mat); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; }
  function cyl(par, mat, r0, r1, h, x, y, z, seg) { const T = THREE; r0 = r3(r0); r1 = r3(r1); h = r3(h); const m = new T.Mesh(geo('c' + r0 + ',' + r1 + ',' + h + ',' + (seg || 16), () => new T.CylinderGeometry(r0, r1, h, seg || 16)), mat); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; }
  function hat(kind, s, mat, col) { const T = THREE, g = new T.Group(), W = s.max.x - s.min.x, H = s.max.y - s.min.y, D = s.max.z - s.min.z, cx = (s.max.x + s.min.x) / 2, cz = (s.max.z + s.min.z) / 2;
    const C = mat(col), dark = mat('#2b2420'), lite = mat('#fff8ec'), gold = mat('#c9a24a'), yb = s.min.y + H * 0.56, top = s.max.y + H * 0.04, ch = top - yb;   // crown from the hairline to just over the top of the hair
    if (kind === 'cap') { bx(g, C, W * 1.04, ch * 0.7, D * 1.04, cx, yb + ch * 0.35, cz); bx(g, C, W * 0.9, ch * 0.32, D * 0.9, cx, yb + ch * 0.84, cz); bx(g, C, W * 0.86, H * 0.05, D * 0.42, cx, yb + H * 0.02, s.max.z + D * 0.2); bx(g, lite, W * 0.16, H * 0.06, W * 0.16, cx, top + H * 0.02, cz); }
    else if (kind === 'beanie') { bx(g, C, W * 1.04, ch * 0.75, D * 1.04, cx, yb + ch * 0.375, cz); bx(g, C, W * 0.86, ch * 0.4, D * 0.86, cx, yb + ch * 0.9, cz); bx(g, C, W * 1.13, H * 0.13, D * 1.13, cx, yb + H * 0.05, cz).material = mat(shade(col, -0.18)); bx(g, lite, W * 0.2, W * 0.2, W * 0.2, cx, top + H * 0.16, cz); }
    else if (kind === 'sunhat') { bx(g, C, W * 1.06, ch, D * 1.06, cx, yb + ch / 2, cz); cyl(g, C, Math.max(W, D) * 0.82, Math.max(W, D) * 0.85, H * 0.05, cx, yb, cz, 20); bx(g, mat(shade(col, -0.25)), W * 1.08, H * 0.08, D * 1.08, cx, yb + H * 0.07, cz); }
    else if (kind === 'tophat') { const th = ch + H * 0.2; bx(g, C, W * 1.04, th, D * 1.04, cx, yb + th / 2, cz); cyl(g, C, Math.max(W, D) * 0.7, Math.max(W, D) * 0.7, H * 0.045, cx, yb, cz, 20); bx(g, gold, W * 1.06, H * 0.08, D * 1.06, cx, yb + H * 0.08, cz); }   // 7 Dec (Dev: 'far too big'): a short top hat
    else if (kind === 'turban') { bx(g, C, W * 1.12, ch + H * 0.08, D * 1.12, cx, yb + (ch + H * 0.08) / 2, cz); bx(g, mat(shade(col, -0.15)), W * 1.16, H * 0.1, D * 1.16, cx, yb + ch * 0.45, cz); bx(g, gold, W * 0.12, W * 0.12, D * 0.06, cx, yb + ch * 0.55, s.max.z + D * 0.08); }
    return g; }
  function face(kind, s, mat) { const g = new THREE.Group(), W = s.max.x - s.min.x, H = s.max.y - s.min.y, cx = (s.max.x + s.min.x) / 2, ey = s.min.y + H * 0.36, z = s.max.z + H * 0.015, fr = mat(kind === 'sunglasses' ? '#1d1a18' : '#3a2f28'), le = mat(kind === 'sunglasses' ? '#2a2f3a' : '#dfeef5');
    const lw = W * 0.27, lh = H * 0.16; for (const sx of [-1, 1]) { bx(g, fr, lw + H * 0.04, lh + H * 0.04, H * 0.02, cx + sx * W * 0.19, ey, z); { const l = bx(g, le, lw, lh, H * 0.025, cx + sx * W * 0.19, ey, z + H * 0.006); if (kind !== 'sunglasses') { l.material.transparent = true; l.material.opacity = 0.45; l.castShadow = false; } } bx(g, fr, H * 0.02, H * 0.03, H * 0.4, cx + sx * W * 0.5, ey + lh * 0.3, z - H * 0.2); }
    bx(g, fr, W * 0.1, H * 0.03, H * 0.02, cx, ey + lh * 0.25, z); return g; }
  function body(kind, s, mat, col) { const g = new THREE.Group(), W = s.max.x - s.min.x, H = s.max.y - s.min.y, D = s.max.z - s.min.z, cx = (s.max.x + s.min.x) / 2, cz = (s.max.z + s.min.z) / 2;
    if (kind === 'backpack') { const P = mat('#3f5866'), S = mat('#2f4250'); bx(g, P, W * 0.8, H * 0.78, D * 0.5, cx, s.min.y + H * 0.5, s.min.z - D * 0.22); bx(g, S, W * 0.6, H * 0.3, D * 0.18, cx, s.min.y + H * 0.36, s.min.z - D * 0.52); for (const sx of [-1, 1]) bx(g, S, W * 0.1, H * 0.86, D * 1.08, cx + sx * W * 0.26, s.min.y + H * 0.52, cz); }
    if (kind === 'scarf') { const C = mat(col); bx(g, C, W * 1.02, H * 0.16, D * 1.1, cx, s.max.y - H * 0.06, cz); bx(g, C, W * 0.2, H * 0.5, D * 0.12, cx + W * 0.2, s.max.y - H * 0.34, s.max.z + D * 0.06); }
    return g; }
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(c + (k < 0 ? c * k : (255 - c) * k)))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(c => c.toString(16).padStart(2, '0')).join(''); }
  function clear(root) { (root.userData.vacc || []).forEach(o => { if (o.parent) o.parent.remove(o); }); /* 9 Dec: shapes are shared now, so they are kept (never disposed) */ root.userData.vacc = []; }
  // put a look's hat and extra on a citizen; '' / 'none' / unknown = nothing. Safe to call again (replaces).
  function apply(root, look, mat) { if (!root || !window.THREE) return; clear(root); look = look || {}; const col = HATC[(look.hatColor | 0) % HATC.length] || HATC[0];
    const put = (boneName, make) => { const bone = boneOf(root, boneName), box = bone && partBox(root, boneName); if (!box) return; const f = frame(box), s = span(box, f), g = make(s); f.add(g); bone.add(f); root.userData.vacc.push(f); };
    if (look.job === 'driver') put('head', s => hat('cap', s, mat, '#2b9b86'));   // 9 Dec (Dev, STEP 4): the Delivery Driver's cap, the work uniform: everyone sees it (it takes the hat's place)
    else if (HATS.includes(look.hat)) put('head', s => hat(look.hat, s, mat, col));
    if (look.acc === 'glasses' || look.acc === 'sunglasses') put('head', s => face(look.acc, s, mat));
    if (look.acc === 'backpack' || look.acc === 'scarf') put('torso', s => body(look.acc, s, mat, look.acc === 'scarf' ? HATC[((look.hatColor | 0) + 1) % HATC.length] : col)); }
  window.VinAcc = { HATS, EXTRAS, HATC, apply, clear };
})();
