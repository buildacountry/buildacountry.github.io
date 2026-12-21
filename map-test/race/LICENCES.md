# Race mode: what we use, who made it, and its licence

Nothing ships here unless its licence is checked. Code libraries are MIT or Apache-2.0; every model, sky and sound is CC0.

| File | What | Author | Source | Licence |
|---|---|---|---|---|
| vendor/three.module.min.js, GLTFLoader.js, EXRLoader.js, BufferGeometryUtils.js | three.js r170 (race mode only) | three.js authors | npm `three@0.170.0` | MIT (vendor/three.LICENSE) |
| vendor/fflate.module.js | zip decoder used by EXRLoader | 101arrowz | shipped with three.js | MIT |
| vendor/cannon-es.js | physics (raycast vehicle) | pmndrs / Stefan Hedman | npm `cannon-es@0.20.0` | MIT (vendor/cannon-es.LICENSE) |
| car_kit.glb | the race car (raceCarRed), repainted in code | Kenney | Kenney Racing Kit, kenney.nl | CC0 |
| raceway_race.glb, track.json | the Fjord Loop (built from Kenney Racing Kit pieces by build_raceway.py) | Kenney + Vinland | studio `raceway/build_raceway.py --race` | CC0 (Kenney) / ours |
| sky.exr, park.exr | sky light + reflections (512 px HDRI) | Poly Haven | npm `@pmndrs/assets@1.7.0` (Poly Haven HDRIs, resized) | CC0 |

Sounds (build 2): each file is added here with its author, link and licence before it ships.
