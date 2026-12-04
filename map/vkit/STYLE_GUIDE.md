# Vinland look: premium low poly (style guide v1, 29 Nov 2026)

Goal: cozy, handmade, lived-in. Low poly, but never "cheap low poly".
Code: `map/vkit/cozykit.js` (the kit) and `map/vkit/lab.html` (before / after lab: `?s=home`, `?s=shop`, `?s=nature`, `?s=street`).

## 1. Audit: what looks cheapest on the map today
1. **Ranch Town service buildings** (General Store row, Town Hall, stables): plain boxes, one flat colour per face, grey slabs where signs should be, no trim, no depth.
2. **Market stalls and benches**: boxes on sticks, no awning shape, flat goods.
3. **Trees everywhere** (town, forest, ranch): one or two faceted 20-triangle balls on a stick; leaves are one flat green.
4. **Fences and plot posts**: thin white lines or bare sticks, no caps, no grass at the foot.
5. **Builder farmhouse**: box walls with painted lines, windows flush with the wall, flat roof slab with no thickness.
Best today: the town homes (shutters, balconies, trims). They are the bar to beat.

## 2. Palette
Warm, slightly dusty, never pure white, never pure black. Every colour has a light and dark partner for gradients.
| Use | Main | Dark partner |
|---|---|---|
| Walls (cream) | `#f3e7cf` | `#e6d5b4` |
| Trim | `#fbf5e8` | (shade only) |
| Ink (iron, cages) | `#3b2f2f` | |
| Barn red / doors | `#b4473a` | `#8e3530` |
| Butter (shops) | `#e9bd62` | `#d29d45` |
| Sage (shutters) | `#7fa08a` | `#5f8270` |
| Rust roof | `#9c4a38` | `#7f3b2e` |
| Slate roof | `#5f6b78` | `#4c5662` |
| Tin roof | `#9aa6ad` | `#7f8b93` |
| Wood / light wood | `#9a6b47` / `#c49a6c` | `#7a5236` |
| Stone | `#b9ae9c` | `#958a7a` |
| Brick | `#b0573f` | `#8f4533` |
| Glass (sky reflection, light at top) | `#5d8296` | `#9cc3d4` |
| Leaves (dark → sunny top) | `#3d6b39` | `#88b452` |
| Pine | `#2b5641` | `#7fae6a` |
| Flowers | pink `#f08fb0`, yellow `#f7d25a`, white `#fbf6ec`, blue `#8fa8f0` | |

## 3. Proportions
- Chunky: roofs 0.2–0.26 m thick with 0.5 m overhangs; trims 0.1–0.3 m wide; porch posts 0.22 m with a base and a cap.
- Doors 1.1 × 2.25 m; windows about 0.95 × 1.3 m, set inside a proud frame with a sill and a head trim.
- Floors 2.75 m; a two-floor home is about 8.4 × 6.4 m plus a 2.4 m porch. Shops have a tall false front (7.3 m).
- Fat silhouettes beat thin detail: if it can't be seen from the game camera, don't model it.

## 4. Detail recipe (what makes it premium)
1. **Bevels**: every chunky box has chamfered edges (`cbox`, 44 triangles). Pieces thinner than 11 cm stay plain boxes.
2. **Baked shading in vertex colours** (no textures, one material):
   - darker where things meet the ground (bottom 0.9 m),
   - undersides darker, tops a touch brighter,
   - shadow boxes under eaves, porches and awnings,
   - top-to-bottom gradients on walls, boards and leaves; tiny colour wobble per piece.
3. **Layering**: wall core + lap boards (each board darker at its lower edge), corner boards, floor band, eave band.
4. **Life**: flower boxes, pots, rocking chair, mailbox, lantern, worn dirt by the steps, stepping stones, grass tufts at fence feet, chimney smoke.
5. **Soft round shadow** under every piece (one shared texture), because phones have no real shadows.

## 5. Budgets (triangles; "draws" = separate pieces the phone draws)
| Piece | Near (0–60 m) | Far (`lod: 1`) |
|---|---|---|
| Home | ≤ 8,500 (now 8,386) | ≤ 3,000 (now 2,702) |
| Shop | ≤ 6,000 (now 5,872) | ≤ 3,000 (now 2,716) |
| Oak / pine / bush | ≤ 1,000 / 200 / 520 | 320 / 160 / 280 |
| Fence (10 m) | ≤ 1,100 | ≤ 550 |
- One piece = 1 mesh with up to 3 parts (lit, glass, glow) + 1 soft shadow + smoke if any.
- In the game, pieces are merged into each square's existing batches (`VCK.raw()` gives main / glass / glow lists), so they add **no extra draws**; repeats (trees, fences) use instancing.
- Rule of thumb on cheap Android: ≤ 150k triangles and ≤ 80 draws on screen.
- Far squares already snap shapes to a grid in cozy2.js (`lowShape`); `lod: 1` pieces feed that.

## 5b. Pass 2 pieces (29 Nov evening)
| Piece | Near | Far |
|---|---|---|
| Town Hall + clock tower | 8,786 | 2,492 |
| Stables | 4,908 | 1,324 |
| Market stall | 1,096 | 360 |
| Street lamp (with flower basket) / bench / bin / planter | 584 / 276 / 220 / 228 | 436 / 276 / 160 / 76 |
| Bus shelter | 440 | 280 |
| Fountain (animated spray) / willow | 1,258 / 569 | 1,018 / 269 |
Tour notes: the next cheapest on the map are the park trees (big flat balls, used everywhere: swap for the new oak/pine, instanced), Haybrook's market barn (a flat roof on sticks), Willow Bend's café box and the beach flower beds.

## 6. Files and licences
- Everything in `vkit/` is made in code by us. No outside art yet. Any CC0 asset later goes in `map/vkit/CREDITS.md` with source + licence.
- Never copy another game's look, assets or names.

## 7. Next (after Dev OKs the direction)
1. Ranch Town: Town Hall + clock tower, stables, Feed & Seed, Vet, Café, market stalls, benches, lamps; builder farmhouse uses the same recipe.
2. Forest: log cabin, treehouse, campfire, pines and oaks swapped for the new trees.
3. Dream Home builder pieces: walls, windows, doors, roofs, porch, fences, garden bits.
4. New City: townhouses and modern homes with far versions from day one.

## 8. City set (4 Dec 2026, preview only: `vkit/citykit.js` + `vkit/citylab.html`)
Same recipe as the cozy kit (bevels, baked shading, one material, near + far versions). Not loaded by the map or game yet.
**Look: "warm brick and sandstone city".** Brick and cream stone at street level, painted shopfronts with striped awnings,
pastel stucco homes, flat roofs with parapets, cornices, rooftop water tanks and roof gardens; towers in sandstone + blue-green
glass with stepped copper crowns. Cozy, not corporate. No brands: signs say plain words (BAKERY, BOOKS, CAFE).

City colours (VCK.CITY_PAL): brick `#b8664a`/`#9a5340`, sandstone `#e2cfa6`/`#cdb68a`, stone `#d8d0c2`, tar roof `#6b6660`,
copper `#5f9c88`, tower glass `#4c7a8c`→`#a8d2dc`; stucco pairs mint, butter, rose, sky, cream, lilac.
Rules: storeys 3.0 m (homes, shops above) / 3.6 m (offices); shop ground floor 4.6 m; every building faces the street (+z);
one shop sign = 1 extra draw (canvas texture); repeats (trees, lights) get instanced when placed.

| Piece | Near tris | Far tris |
|---|---|---|
| Townhouse (3 floors, flat or mansard, bay window, stoop) | ~3,800 | ~1,000 |
| Shop house (shop + 2 flats, corner option) | ~4,500–6,100 | ~1,500–1,900 |
| Apartments (7 floors, 5 bays, balconies) | ~12,600 | ~4,500 |
| Office tower (16–24 floors, podium + crown) | ~4,900 | ~2,100–2,400 |
| Street tree / traffic light / kiosk | 458 / 464 / 516 | 122 / 272 / 188 |
A full lab street (14 buildings + props): 57k near, 19.5k far.

### Asset list (proposed order)
1. **Downtown + New City core (batch 1 done as preview):** townhouse, shop house, apartments, office tower, street tree, traffic light, kiosk.
2. **City batch 2:** modern home (flat roof, wood + white render), corner café with terrace, small hotel, cinema/theatre (Vinland words only),
   library, clinic, metro/bus stop, plaza pieces (clock, statue plinth, steps), crosswalk + road paint kit, bike rack, parking garage.
3. **Landmarks:** Vinland Tower (the "rises every 1,000 citizens" tower: floors added by count), City Hall (New City), Central Station.
4. **House parts for the builder (other thread builds the mechanic):** wall panel 1/2/3 m (cream, brick, wood, stucco), window (3 sizes),
   door, bay window, porch, roof pieces (gable, hip, flat + parapet, mansard), chimney, balcony, fence runs. All on a 1 m grid, same colours.
5. **Farm + ranch fill-ins:** barn v2, silo, greenhouse, farm stand, chicken coop, tractor shed (the ranch set already exists in cozykit).
