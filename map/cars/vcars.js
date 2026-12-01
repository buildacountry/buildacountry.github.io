/* Vinland cars (map/cars/vcars.js), 1 Dec 2026. Dev: "use these assets for cars ... no car from previous Vinland builds".
   Every vehicle on the map is a real CC0 model now (credits: map/vkit/CREDITS.md):
     town.json  Kenney Car Kit 3.1 (sedan, hatch, SUV, taxi, van, delivery, pickup, police, ambulance, fire truck, bin lorry, tractor) + Rgsdev bus
     hero.json  Designersoup Low Poly Car Pack (beetle, roamer, highlight, timecar, racer). Laptops only; phones get a Kenney car in its place.
   Models are stored small: Int16 vertices (mm), Uint16 index, one palette colour per triangle. Length runs along z, the front faces +z, wheels on y = 0.
   API: VCARS.mark(parent, model, x, y, z, ry)  a placeholder in any group; after the group is built (and baked) every placeholder becomes one
          instance of that model (one draw call per model for the whole map).
        VCARS.pick(role, seed)    'car' | 'parked' | 'sport' | 'police' | 'ambulance' | 'fire' | 'bus' | 'taxi' | 'van' | 'pickup' | 'bin' | 'tractor' | 'delivery'
        VCARS.geo(model)          BufferGeometry (flat shaded, vertex colours in sRGB). VCARS.mat() the shared material.
        VCARS.toKit(kit, model, at)  adds the model into a cozy kit piece (VCK.Kit), for the countryside towns and the game. */
(function (root) {
  'use strict';
  const T = root.THREE, FAST = !/[?&]old=1/.test(location.search) && matchMedia('(hover: none) and (pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;   // the map's own phone rule (index.html FAST)
  const HERO_FALLBACK = { beetle: 'hatch', roamer: 'suv', highlight: 'pickup', timecar: 'sedanSport', racer: 'sedanSport' };
  const ROLES = { car: ['sedan', 'hatch', 'suv', 'suvLux', 'sedanSport', 'van', 'pickup', 'sedan', 'hatch'], parked: ['sedan', 'hatch', 'suv', 'suvLux', 'sedanSport', 'van', 'pickup', 'beetle', 'roamer'],
    sport: ['racer', 'sedanSport', 'beetle', 'timecar', 'hatch'], police: ['police'], ambulance: ['ambulance'], fire: ['firetruck'], bus: ['bus'], taxi: ['taxi'], van: ['van', 'delivery'],
    pickup: ['pickup', 'highlight'], bin: ['garbage'], tractor: ['tractor'], delivery: ['delivery'], farm: ['pickup', 'roamer', 'tractor', 'highlight'] };
  const D = {}, geos = {}, V = {
    data: D, fast: FAST, root: null, ready: null,
    pick(role, seed) { const l = ROLES[role] || [role]; return l[Math.abs((seed | 0) * 7 + 3) % l.length]; },
    id(m) { if (!D[m] && HERO_FALLBACK[m]) return HERO_FALLBACK[m]; return D[m] ? m : (ROLES[m] ? V.id(ROLES[m][0]) : 'sedan'); },
    has: m => !!D[V.id(m)], size: m => (D[V.id(m)] || {}).s
  };
  const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  function unpack(m, lite) { const d = D[m], key = lite && d.lv ? 'L' : 'F'; if (d[key]) return d[key]; const v = new Int16Array(b64(key === 'L' ? d.lv : d.v)), I = new Uint16Array(b64(key === 'L' ? d.li : d.i)), F = new Uint8Array(b64(key === 'L' ? d.lf : d.f)), n = I.length;
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const vi = I[k] * 3, c = d.pal[F[(k / 3) | 0]], y = v[vi + 1] / 1000, ao = 0.7 + 0.3 * Math.min(1, y / 0.55);   // a touch darker at the wheels and the ground
      P[k * 3] = v[vi] / 1000; P[k * 3 + 1] = y; P[k * 3 + 2] = v[vi + 2] / 1000; C[k * 3] = (c >> 16 & 255) / 255 * ao; C[k * 3 + 1] = (c >> 8 & 255) / 255 * ao; C[k * 3 + 2] = (c & 255) / 255 * ao; }
    return (d[key] = { P, C }); }
  // geo(model, lite): the full model, or the far version (about 300 triangles; phones only ever load this one)
  V.geo = (m, lite) => { m = V.id(m); const k = m + (lite ? ':L' : ''); if (geos[k]) return geos[k]; const d = unpack(m, lite), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d.P, 3)); g.setAttribute('color', new T.BufferAttribute(d.C, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return (geos[k] = g); };
  let MAT = null; V.mat = () => MAT || (MAT = new T.MeshLambertMaterial({ vertexColors: true }));
  V.toKit = (k, m, at) => { m = V.id(m); if (!D[m]) return k; const d = unpack(m, k.lod >= 1), b = k.B.main, M = k.m.clone(), v = new T.Vector3();
    if (at) M.multiply(new T.Matrix4().compose(new T.Vector3(at[0] || 0, at[1] || 0, at[2] || 0), new T.Quaternion().setFromEuler(new T.Euler(0, at[3] || 0, 0)), new T.Vector3(1, 1, 1)));
    for (let i = 0; i < d.P.length; i += 3) { v.set(d.P[i], d.P[i + 1], d.P[i + 2]).applyMatrix4(M); b.p.push(v.x, v.y, v.z); b.c.push(d.C[i], d.C[i + 1], d.C[i + 2]); b.ao.push(0); }
    return k; };
  // ---- placeholders -> one InstancedMesh per model ----
  const pend = [], mats = {}; let timer = 0, group = null; V.pend = pend; V.mats = mats;
  V.mark = (p, m, x, y, z, ry, sc) => { const o = new T.Object3D(); o.position.set(x || 0, y || 0, z || 0); o.rotation.y = ry || 0; if (sc) o.scale.setScalar(sc); o.userData.vcar = m; o.userData.tries = 0; if (p) p.add(o); pend.push(o); V.kick(); return o; };
  V.drop = o => { const i = pend.indexOf(o); if (i >= 0) pend.splice(i, 1); if (o.parent) o.parent.remove(o); };
  V.live = m => { const g = new T.Group(); g.name = 'vcarLive'; const go = () => { const me = new T.Mesh(V.geo(m, FAST), V.mat()); me.castShadow = !FAST; me.frustumCulled = false; g.add(me); };
    if (V.loaded) go(); else V.ready.then(() => V.loaded && go()); return g; };
  V.kick = () => { if (!timer) timer = setTimeout(() => { timer = 0; V.flush(); }, 60); };
  V.flush = () => { if (!V.root || !V.loaded) { if (pend.length) setTimeout(V.kick, 300); return; } let added = 0;
    for (let i = pend.length - 1; i >= 0; i--) { const o = pend[i]; let r = o, vis = true; while (r.parent) { if (!r.visible) vis = false; r = r.parent; }
      const ok = (r === V.root && vis) || (r.userData && r.userData.baked);
      if (!ok) { if (++o.userData.tries > 40) pend.splice(i, 1); continue; }
      let owner = null; if (r === V.root) { let q = o; while (q.parent && q.parent !== V.root) q = q.parent; owner = q; } else owner = r.userData.bakedInto || null;   // when the owner leaves the map (a villa redrawn), its cars go too
      o.updateWorldMatrix(true, false); const m = V.id(o.userData.vcar), M = o.matrixWorld.clone(); M.owner = owner; (mats[m] = mats[m] || []).push(M); if (o.parent) o.parent.remove(o); pend.splice(i, 1); added++; }
    if (pend.length) setTimeout(V.kick, 500);
    if (!added) return; V.build(); };
  // the parked cars, cut into 250 m squares (only the squares in view are drawn); each square has the full model near the camera and the
  // 300-triangle far version further out (V.lod, called by the map before each frame). Phones have only the far version.
  const TILE = 250, chunks = [];
  const wrapGeo = (g, sph) => { const w = new T.BufferGeometry(); ['position', 'color', 'normal'].forEach(a => w.setAttribute(a, g.attributes[a])); w.boundingSphere = sph; return w; };
  V.build = () => { if (!group) { group = new T.Group(); group.name = 'vcars'; V.root.add(group); V.group = group; }
    group.children.slice().forEach(c => group.remove(c)); chunks.length = 0; let tris = 0, cars = 0;
    const live = M => { if (!M.owner || M.owner === group) return true; let q = M.owner; while (q.parent) q = q.parent; return q === V.root; };
    Object.keys(mats).forEach(m => { mats[m] = mats[m].filter(live); if (!mats[m].length) delete mats[m]; });
    Object.keys(mats).forEach(m => { const by = new Map(); mats[m].forEach(M => { const e = M.elements, k = Math.floor(e[12] / TILE) + ',' + Math.floor(e[14] / TILE); (by.get(k) || by.set(k, []).get(k)).push(M); });
      by.forEach(L => { const c = new T.Vector3(); L.forEach(M => c.add(new T.Vector3().setFromMatrixPosition(M))); c.divideScalar(L.length); let r = 0; L.forEach(M => r = Math.max(r, new T.Vector3().setFromMatrixPosition(M).distanceTo(c))); const sph = new T.Sphere(c, r + 12);
        const mk = (g, near) => { const im = new T.InstancedMesh(wrapGeo(g, sph), V.mat(), L.length); L.forEach((M, i) => im.setMatrixAt(i, M)); im.instanceMatrix.needsUpdate = true; im.castShadow = near && !FAST; im.name = 'vcar:' + m + (near ? '' : ':far'); im.userData.vcar = m; group.add(im); return im; };
        const ch = { c, near: FAST ? null : mk(V.geo(m), true), far: mk(V.geo(m, true), false) }; if (ch.near) ch.near.visible = false; chunks.push(ch); cars += L.length; tris += L.length * V.geo(m, true).attributes.position.count / 3; }); });
    V.stats = { models: Object.keys(mats).length, cars, chunks: chunks.length, farTris: tris };
    if (root.__vinKick) root.__vinKick(); };
  const NEAR = 170; V.lod = (cam, force) => { if (!chunks.length) return; const p = cam && cam.position;
    for (const ch of chunks) { const near = force === 'near' || (!force && p && ch.near && p.distanceTo(ch.c) < NEAR + ch.near.geometry.boundingSphere.radius); if (ch.near) ch.near.visible = !!near && !!ch.near; ch.far.visible = !(near && ch.near); } };
  // ---- load ----
  const base = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '') || 'cars/';
  const get = f => fetch(base + f + '?v=1dec2').then(r => r.json()).then(j => Object.assign(D, j));
  V.ready = get(FAST ? 'town-lite.json' : 'town.json').then(() => FAST ? null : get('hero.json').catch(e => console.warn('vcars hero', e))).then(() => { V.loaded = true; V.kick(); }).catch(e => console.warn('vcars', e));
  root.VCARS = V;
})(window);
