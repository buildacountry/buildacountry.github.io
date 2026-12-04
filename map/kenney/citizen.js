// 1 Dec: one Kenney citizen for the lobby's "My look" (the same characters and rig as the game, cozy2.js makeCitizen).
// window.VinCitizen.make(name) → { root, mixer, play(clip) }. Needs THREE r128 and kenney/glb.js.
(function () {
  const BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
  const CHARS = ['female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f', 'male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f'];
  const lib = {}; let mat = null;
  const get = n => lib[n] || (lib[n] = loadGLB(BASE + 'chars/' + n + '.gltf.json'));
  async function make(name) {
    const T = THREE; if (!CHARS.includes(name)) name = 'female-b';
    const [anim, don] = await Promise.all([get('anim'), get(name)]);
    if (!mat) { let tex; anim.scene.traverse(o => { if (o.isSkinnedMesh && !tex) tex = o.material.map; }); if (tex) tex.encoding = T.sRGBEncoding; mat = new T.MeshStandardMaterial({ map: tex, skinning: true, roughness: 0.86, metalness: 0 }); }
    const r = anim.scene.clone(true), bones = {}, old = []; r.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) old.push(o); }); old.forEach(o => o.parent.remove(o)); r.updateMatrixWorld(true);
    don.scene.traverse(o => { if (!o.isSkinnedMesh) return; const m = new T.SkinnedMesh(o.geometry, mat); m.frustumCulled = false; r.add(m); const sk = new T.Skeleton(o.skeleton.bones.map(b => bones[b.name])); sk.calculateInverses(); m.bind(sk, m.matrixWorld); });
    const mixer = new T.AnimationMixer(r), acts = {}; anim.animations.forEach(c => acts[c.name] = mixer.clipAction(c));
    const sized = []; r.traverse(o => { if (o.isBone && /^(arm-left|arm-right|head)$/.test(o.name)) sized.push([o, o.scale.clone(), o.name === 'head' ? 0.78 : 0.8]); });   // same small arms + head as the game (LOOK)
    let cur = null;
    return { root: r, play(n) { if (cur === n || !acts[n]) return; acts[n].reset().fadeIn(0.2).play(); if (cur) acts[cur].fadeOut(0.2); cur = n; },
      step(dt) { sized.forEach(s => s[0].scale.copy(s[1])); mixer.update(dt); sized.forEach(s => s[0].scale.multiplyScalar(s[2])); } };
  }
  window.VinCitizen = { CHARS, make, preload: names => Promise.all(['anim', ...names].map(n => get(n).catch(() => null))) };
})();
