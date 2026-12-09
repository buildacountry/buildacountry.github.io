// 9 Dec (Dev, STEP 1: levels and XP). ONE level table and ONE unlock table for the game and the lobby (the server, social/index.ts,
// has the same numbers: change both together). XP = vera_earned (Vera earned by playing; bought Vera and the welcome gift never count).
// Nobody's level ever goes down: state(xp, floor) never shows less than floor (the highest level the server or this phone has seen).
(function () {
  if (window.VLEVELS) return;
  const XP = [0, 0, 40, 150, 450, 800, 1700, 2400, 3000, 3800, 4500, 5600, 6800, 8100, 9500, 11000];   // index = level
  const xpOf = n => n <= 1 ? 0 : n < XP.length ? XP[n] : XP[15] + 1600 * (n - 15);   // after Level 15: +1,600 a level (placeholder)
  const levelOf = xp => { let n = 1; while (xpOf(n + 1) <= (+xp || 0)) n++; return n; };
  // 9 Dec (Dev): ONE table: the level each feature opens at, and whether it is built yet. When a feature ships, switch its built to true:
  // players who already passed that level then get a one-time "… is open!" card. Not built yet → "Coming soon" and no "Show me".
  // 9 Dec (Dev): built = a player can really use it IN THE GAME today. When unsure: not built.
  const FEATURES = {
    car:          { lv: 2,  built: true },
    shopVisits:   { lv: 2,  built: false },
    stamps:       { lv: 2,  built: true },
    jobCentre:    { lv: 3,  built: true },    // 9 Dec (STEP 4): the job board + Delivery Driver
    knockVisit:   { lv: 4,  built: false },
    friendsLobby: { lv: 4,  built: false },
    farmer:       { lv: 5,  built: false },
    busDriver:    { lv: 5,  built: false },
    missionSwap:  { lv: 5,  built: false },
    racing:       { lv: 6,  built: false },
    secondPlot:   { lv: 7,  built: false },
    hostParty:    { lv: 8,  built: false },
    specialJobs:  { lv: 10, built: false }
  };
  const UNLOCKS = {}; for (const k in FEATURES) UNLOCKS[k] = FEATURES[k].lv;   // (the server, social/index.ts, has the same levels)
  const builtLv = n => Object.values(FEATURES).some(f => f.lv === n && f.built);   // a level counts as built when something it opens really works (Level 2: car and stamps)
  // what each level brings, in words (profile card "Next" + "Coming up", level-up card)
  const NAME = { 2: 'Your car and stamps', 3: 'The Job Centre', 4: 'Knock and visit friends', 5: 'Farmer and Bus Driver jobs', 6: 'Racing missions and Sports Cups', 7: 'A second plot', 8: 'Host a party', 10: 'Special jobs' };
  const LINE = { 2: 'Your car is ready', 3: 'The Job Centre is open', 4: 'Knock and visit friends is open', 5: 'Farmer and Bus Driver jobs are open', 6: 'Racing missions and Sports Cups are open', 7: 'You can get a second plot', 8: 'You can host a party', 10: 'Special jobs are open' };
  const ICON = { 2: 'car', 3: 'job', 4: 'knock', 5: 'farm', 6: 'race', 7: 'plot', 8: 'party', 10: 'star' };
  const P = { car: 'M5 15h14l-1.6-5.2A2 2 0 0 0 15.5 8.4h-7a2 2 0 0 0-1.9 1.4L5 15zM5 15v3h3v-1.5h8V18h3v-3M7.5 13h.01M16.5 13h.01',
    job: 'M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M4 7h16v12H4zM4 12h16M11 12v2h2v-2',
    knock: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5M15.5 8.5l1.5-1.5',
    farm: 'M3 20h18M5 20V10l7-5 7 5v10M9 20v-6h6v6M9 14l6 6M15 14l-6 6',
    race: 'M5 21V4M5 4h11l-2 3.5L16 11H5M9 4v7M13 4v7',
    plot: 'M4 18l4-12h8l4 12zM10 6l-1 12M14 6l1 12M5.5 12h13',
    party: 'M4 20l4.5-12 7.5 7.5zM14 4l1 2M18 6l-2 1M19 11l-2-.5M11 5l.5 2',
    star: 'M12 3.5l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.8l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7z',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6zM12 15v2' };
  const svg = (k, cls) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[k] || P.star}"/></svg>`;
  const lvWith = () => [...new Set(Object.values(UNLOCKS))].sort((a, b) => a - b);   // levels that unlock something
  window.VLEVELS = {
    XP, FEATURES, UNLOCKS, NAME, LINE, ICON, xpOf, levelOf, svg, built: builtLv,
    // the level to show (never below floor), the bar (0..1) and how much XP is left to the next level
    state(xp, floor) { const n = Math.max(levelOf(xp), floor || 1), lo = xpOf(n), hi = xpOf(n + 1); return { n, lo, hi, p: Math.max(0, Math.min(1, ((+xp || 0) - lo) / (hi - lo))), left: Math.max(0, hi - (+xp || 0)) }; },
    open: (key, n) => n >= (UNLOCKS[key] || 1) && !!(FEATURES[key] && FEATURES[key].built),   // can you use this feature at level n? (built and reached)
    next: n => { const l = lvWith().find(v => v > n); return l ? { n: l, name: NAME[l], icon: ICON[l], built: builtLv(l) } : null; },   // the next level that unlocks something
    after: (n, k) => lvWith().filter(v => v > n).slice(1, 1 + (k || 2)).map(l => ({ n: l, name: NAME[l], built: builtLv(l) }))   // the ones after that ("Coming up")
  };
})();
