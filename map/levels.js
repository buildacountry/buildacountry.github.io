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
  const P = window.VICONS.level;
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
