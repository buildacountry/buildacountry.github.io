/* Vinland: spot wishes that are the same idea in different words (18 Dec, Dev: "supporters are split").
   One file for the site (the "Already asked" card) and admin.html ("Possible duplicates"), so both always agree.
   VDUP.score(a, b): 0..1. Two wishes count as the same idea when they share at least one real word (not just "station" or "store")
   and most of the shorter wish's words are in the other one. Synonyms are folded first (cinema = theatre = movie hall, ISRO = space…). */
(function () {
  const STOP = new Set(('a an the and or of in on at to for with by near new some more please want need build make vinland we our my i is are be can could ' +
    'would should like have there place big bigger large huge nice good best cool proper real modern own one where people player players citizen citizens ' +
    'lot also very really just that this it its which who what us all every each other others so get got do go area city town country').split(' '));
  // the same thing in other words → one word
  const SYN = { shopping: 'mall', mall: 'mall', clinic: 'hospital', hospital: 'hospital', f1: 'race', formula: 'race', motogp: 'race', racing: 'race', race: 'race',
    raceway: 'race', track: 'race', circuit: 'race', karting: 'race', kart: 'race', cinema: 'cinema', theatre: 'cinema', theater: 'cinema', movie: 'cinema', multiplex: 'cinema',
    university: 'college', college: 'college', space: 'space', rocket: 'space', isro: 'space', nasa: 'space', satellite: 'space', astronaut: 'space', spaceport: 'space',
    observatory: 'space', planetarium: 'space', electronic: 'electronic', electronics: 'electronic', gadget: 'electronic', mobile: 'electronic', phone: 'electronic', laptop: 'electronic',
    tavern: 'tavern', pub: 'tavern', inn: 'tavern', bar: 'tavern', boxing: 'boxing', boxer: 'boxing', mma: 'boxing', ufc: 'boxing', wrestling: 'boxing', fight: 'boxing', fighting: 'boxing',
    pvp: 'boxing', gym: 'gym', fitness: 'gym', zoo: 'zoo', safari: 'zoo', aquarium: 'aquarium', airport: 'airport', aeroplane: 'airport', plane: 'airport', library: 'library', book: 'library',
    park: 'park', garden: 'park', bank: 'bank', atm: 'bank', school: 'school', temple: 'temple', mandir: 'temple', mosque: 'mosque', masjid: 'mosque', church: 'church', gurudwara: 'gurudwara',
    cafe: 'cafe', bakery: 'bakery', cake: 'bakery', pastry: 'bakery', patisserie: 'bakery', icecream: 'icecream', gelato: 'icecream', parlour: 'parlour', parlor: 'parlour', coffee: 'cafe', restaurant: 'restaurant', dhaba: 'restaurant', food: 'restaurant', eatery: 'restaurant', hotel: 'hotel', resort: 'hotel', motel: 'hotel',
    pool: 'pool', swimming: 'pool', waterpark: 'waterpark', amusement: 'funpark', theme: 'funpark', rollercoaster: 'funpark', coaster: 'funpark', carnival: 'funpark', fair: 'funpark',
    museum: 'museum', gallery: 'museum', art: 'museum', stadium: 'stadium', football: 'stadium', cricket: 'cricket', arcade: 'arcade', gaming: 'arcade', esport: 'arcade', esports: 'arcade',
    shop: 'store', store: 'store', showroom: 'store', outlet: 'store', market: 'market', bazaar: 'market', railway: 'train', rail: 'train', metro: 'train', petrol: 'gas', fuel: 'gas',
    centre: 'center', center: 'center', hq: 'hq', headquarter: 'hq', headquarters: 'hq', lab: 'research', laboratory: 'research', science: 'research', research: 'research' };
  // words that say what KIND of building it is, not what it is: sharing only these never makes two wishes the same ("police station" ≠ "space station")
  const GEN = new Set(['station', 'center', 'store', 'office', 'hq', 'building', 'house', 'complex', 'club', 'hall', 'room', 'shop', 'stop', 'team', 'studio', 'ground', 'zone',
    'arena', 'tower', 'street', 'road', 'lane', 'international', 'public', 'free', 'leaderboard', 'stat', 'top', 'compete', 'against', 'game', 'research']);
  // two-word names first (so "water park" is not "a park")
  const PHRASE = [[/\bwater ?parks?\b/g, 'waterpark'], [/\b(amusement|theme|fun) ?parks?\b/g, 'funpark'], [/\bice ?creams?\b/g, 'icecream'], [/\bgo ?-?kart\w*/g, 'race'],
    [/\bshopping (mall|center|centre|complex)s?\b/g, 'mall'], [/\bcar (showroom|dealer\w*)\b/g, 'carshowroom'], [/\bpet (shop|store)s?\b/g, 'petshop'], [/\bfire ?(station|brigade)s?\b/g, 'firestation'],
    [/\bpolice (station|hq|headquarters?)\b/g, 'police'], [/\bbus (station|stop|depot)s?\b/g, 'bus'], [/\btrain stations?\b/g, 'train'], [/\bgas stations?\b/g, 'gas'], [/\bspace ?ships?\b/g, 'space']];
  const words = t => new Set(PHRASE.reduce((v, [re, w]) => v.replace(re, ' ' + w + ' '), String(t || '').toLowerCase()).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
    .map(w => SYN[w] || (w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '') : w)).map(w => SYN[w] || w).filter(w => w.length > 1 && !STOP.has(w)));
  const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function score(a, b) {
    if (norm(a) && norm(a) === norm(b)) return 1;
    const x = words(a), y = words(b); if (!x.size || !y.size) return 0;
    const rx = [...x].filter(w => !GEN.has(w)), ry = [...y].filter(w => !GEN.has(w)); if (!rx.length || !ry.length) return 0;   // only the real words count
    let n = 0; rx.forEach(w => { if (y.has(w)) n++; }); return n / Math.min(rx.length, ry.length);
  }
  // wishes on the board that look like the one being typed (best first)
  const similar = (t, list, min) => (list || []).map(r => ({ r, sc: score(t, r.text) })).filter(x => x.sc >= (min || 0.6))
    .sort((p, q) => q.sc - p.sc || (q.r.supports || 0) - (p.r.supports || 0) || p.r.id - q.r.id);
  // admin: groups of the same idea. A group keeps its weekly winner if it has one, otherwise the OLDEST wish (lowest #); the others merge into it.
  function groups(open, won) {
    const used = new Set(), out = [];
    const take = (keep, pool) => { const g = pool.filter(r => !used.has(r.id) && r.id !== keep.id && score(keep.text, r.text) >= 0.75); if (!g.length) return;
      g.forEach(r => used.add(r.id)); used.add(keep.id); out.push({ keep, merge: g.sort((a, b) => a.id - b.id) }); };
    (won || []).forEach(w => take(w, open));
    [...open].sort((a, b) => a.id - b.id).forEach(r => { if (!used.has(r.id)) take(r, open); });
    return out;
  }
  window.VDUP = { words, norm, score, similar, groups };
})();
