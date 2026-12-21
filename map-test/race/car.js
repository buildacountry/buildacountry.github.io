/* VINLAND RACEWAY · THE CAR (22 Dec, Dev: "the driving itself feels bad. Rewrite the handling only").
   A simple arcade controller, no physics engine. Four things describe the car: speed v, heading h (where the nose points),
   travel t (where it is really going), and ONE grip value that pulls travel towards heading.
     - driving: you turn the heading, high grip pulls the travel after it at once.
     - drifting: the same grip, turned down. The nose swings 25-36 degrees into the corner and the car slides round behind it.
   Lean, squat and bounce are only for the eyes: they never change how it drives.
   No three.js in here, so tools can run exactly this code (studio race/handling_bench.mjs). Angles: forward = (sin a, cos a); right = smaller a. */

export const TUNE = [   // key, label, min, max, step, default (6 sliders, no more)
  ['top', 'Top speed (km/h)', 140, 280, 5, 205],
  ['turn', 'Steering', 0.7, 2.2, 0.05, 1.4],
  ['grip', 'Grip', 3, 16, 0.5, 9],
  ['drift', 'Drift tightness', 0.6, 1.6, 0.05, 1],
  ['boost', 'Boost (km/h)', 10, 80, 2, 40],
  ['cam', 'Camera distance', 8, 20, 0.5, 13]];
export const defaults = () => Object.fromEntries(TUNE.map(d => [d[0], d[5]]));

const DEG = Math.PI / 180, ACC = 15, EASE = 15;                 // m/s2: the engine; the automatic ease-off before corners
const DRIFT_MID = 32 * DEG, DRIFT_IN = 4 * DEG, DRIFT_OUT = 7 * DEG;   // nose angle in a drift: steer in = 36, hands off = 32, steer out = 25 (always clearly sideways)
const DRIFT_GRIP = 1.77;                                        // the grip while drifting (x the Drift tightness slider); the Grip slider is for normal driving, so tuning one never upsets the other
export const CHARGE = [0.7, 1.4];                               // seconds of drift for a boost / a super boost
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export function makeCar(TJ, T) {
  const L = TJ.line, N = L.length, H = TJ.h, TA = new Float64Array(N), DS = new Float64Array(N), CURV = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = L[(i - 1 + N) % N], b = L[(i + 1) % N], c = L[i]; TA[i] = Math.atan2(b[0] - a[0], b[1] - a[1]); DS[i] = Math.hypot(b[0] - c[0], b[1] - c[1]) || 0.01; }
  for (let i = 0; i < N; i++) { let d = 0, s = 0; for (let k = -5; k < 5; k++) { const p = (i + k + N) % N; d += wrap(TA[(p + 1) % N] - TA[p]); s += DS[p]; } CURV[i] = Math.abs(d / s); }
  // walls: the Raceway's barriers, minus half a car. Where a far tyre wall steps in to the near guard rail it closes as a gentle funnel, so nothing jumps
  const LIM = [0, 1].map(sd => { const w = Float64Array.from(TJ.rail, r => r[sd] - 1.7);
    for (let r = 0; r < 2; r++) { for (let i = 0; i < N; i++) w[(i + 1) % N] = Math.min(w[(i + 1) % N], w[i] + 0.35 * DS[i]); for (let i = N - 1; i >= 0; i--) w[i] = Math.min(w[i], w[(i + 1) % N] + 0.35 * DS[i]); } return w; });

  // how fast full steering turns the car at a speed (rad/s): quick at low speed, calmer when fast
  const turnRate = v => T.turn * Math.min(1, v / 10) * (1 - 0.4 * Math.min(1.2, v / 57));
  // the ease-off: the speed at which each corner can be taken with 80% steering, carried back up the road at a gentle braking rate
  let CAP = null, capKey = '';
  const caps = () => { const k = T.turn + '|' + T.top; if (k === capKey) return CAP; capKey = k; const top = T.top / 3.6, c = new Float64Array(N);
    for (let i = 0; i < N; i++) { const R = 1 / Math.max(CURV[i], 1e-4) + 5; let v = top; while (v > 18 && v / turnRate(v) > R * 0.8) v -= 0.25; c[i] = v; }
    for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) c[i] = Math.min(c[i], Math.sqrt(c[(i + 1) % N] ** 2 + 2 * EASE * 0.8 * DS[i]));
    return CAP = c; };

  const S = { x: 0, z: 0, h: 0, t: 0, v: 0, steer: 0, idx: 0, d: 0, surf: 'road', drifting: false, side: 0, charge: 0, hold: 0, boost: 0, level: 0, rec: 1, wall: 0, wrong: 0,
    y: 0, vy: 0, roll: 0, vroll: 0, pitch: 0, vpitch: 0, sink: 0, vsink: 0, spin: 0, wheel: 0, rate: 0, ev: [] };

  function near(x, z, i0, span) { let best = 1e18, bi = i0, bt = 0; for (let k = -span; k <= span; k++) { const i = (i0 + k + N * 4) % N, j = (i + 1) % N, ux = L[j][0] - L[i][0], uz = L[j][1] - L[i][1];
      const q = Math.max(0, Math.min(1, ((x - L[i][0]) * ux + (z - L[i][1]) * uz) / (ux * ux + uz * uz || 1))), px = L[i][0] + ux * q, pz = L[i][1] + uz * q, dd = (x - px) ** 2 + (z - pz) ** 2;
      if (dd < best) { best = dd; bi = i; bt = q; } }
    const j = (bi + 1) % N, a = TA[bi] + wrap(TA[j] - TA[bi]) * bt, px = L[bi][0] + (L[j][0] - L[bi][0]) * bt, pz = L[bi][1] + (L[j][1] - L[bi][1]) * bt;
    return { i: bi, q: bt, a, d: (x - px) * Math.cos(a) - (z - pz) * Math.sin(a) }; }   // d > 0 = the (tan.z, -tan.x) side

  function place(x, z, a) { Object.assign(S, { x, z, h: a, t: a, v: 0, steer: 0, drifting: false, charge: 0, hold: 0, boost: 0, level: 0, rec: 1, wall: 0, wrong: 0, y: 0, vy: 0, roll: 0, vroll: 0, pitch: 0, vpitch: 0, sink: 0, vsink: 0, rate: 0 });
    const n = near(x, z, 0, N >> 1); S.idx = n.i; S.d = n.d; }

  // one step. inp: { s: -1..1 steering (already shaped), d: DRIFT held }. go: the race is on
  function step(dt, inp, go) {
    const top0 = T.top / 3.6, v0 = S.v, t0 = S.t; S.steer += (inp.s - S.steer) * ease(16, dt);
    // ---- drift: DRIFT held + any steering, in either order. Never brakes
    if (go && inp.d && !S.drifting && Math.abs(S.steer) > 0.12 && S.v > 12 && S.rec >= 0.5) { S.drifting = true; S.side = Math.sign(S.steer); S.charge = 0; S.hold = S.v; S.vy = 2.3; S.ev.push('drift'); }   // the hop
    if (S.drifting && (!inp.d || S.v < 9 || !go)) { S.level = S.charge > CHARGE[1] ? 2 : S.charge > CHARGE[0] ? 1 : 0; S.drifting = false; S.rec = 0;
      if (S.level && go) { S.boost = S.level > 1 ? 1.5 : 0.9; S.v += T.boost / 3.6 * (S.level > 1 ? 0.6 : 0.42); S.vpitch -= 1.5; S.ev.push(S.level > 1 ? 'super' : 'boost'); } }   // the kick: speed at once, not slowly
    S.rec = Math.min(1, S.rec + dt / 0.4);
    // ---- heading and travel
    let slip = S.h - S.t;
    if (S.drifting) { const into = S.steer * S.side, want = -S.side * (DRIFT_MID + (into > 0 ? DRIFT_IN : DRIFT_OUT) * into);
      S.t += slip * ease(DRIFT_GRIP * T.drift * (1 + (into > 0 ? 0.18 : 0.53) * into), dt);   // steer in = tighter, steer out = a much wider line
      slip += (want - slip) * ease(7.5, dt); S.h = S.t + slip; S.charge += dt; }
    else { S.h -= S.steer * turnRate(S.v) * dt; const k = S.rec * S.rec, g = DRIFT_GRIP + (T.grip - DRIFT_GRIP) * k;
      S.t += (S.h - S.t) * ease(g, dt); if (S.rec < 1) S.h += (S.t - S.h) * ease(6, dt); }   // just after a drift the grip comes back over 0.4 s and the nose settles: no snap
    // ---- speed: drives itself. Eases off before tight corners, unless you drift (that is what the drift is for)
    const n1 = near(S.x, S.z, S.idx, 12), ad = Math.abs(n1.d), far = TJ.rail[n1.i][n1.d >= 0 ? 0 : 1] > 20;
    S.surf = ad > H + 1.6 ? (far ? (ad > TJ.run ? 'gravel' : 'runoff') : 'grass') : ad > H - 0.4 ? 'kerb' : 'road';
    const sf = S.surf === 'grass' ? 0.72 : S.surf === 'gravel' ? 0.5 : 1, C = caps(), cap = C[n1.i] + (C[(n1.i + 1) % N] - C[n1.i]) * n1.q;
    let top = (top0 + (S.boost > 0 ? T.boost / 3.6 : 0)) * sf; if (!inp.d && !S.drifting) top = Math.min(top, cap * (S.boost > 0 ? 1.18 : 1));
    if (!go) S.v = Math.max(0, S.v - 14 * dt);
    else if (S.v < top) S.v = Math.min(top, S.v + (ACC * (1 - 0.8 * (S.v / Math.max(top0, 1)) ** 2) + 1 + (S.boost > 0 ? 22 : 0)) * dt);
    else S.v = Math.max(top, S.v - (sf < 1 ? 20 : S.v > top0 * 1.01 ? 7 : EASE) * dt);
    if (S.drifting && sf === 1) S.v = Math.max(S.v, Math.min(S.hold, top0 * 1.2));   // a drift never costs speed on the road
    if (S.boost > 0) S.boost -= dt;
    S.x += Math.sin(S.t) * S.v * dt; S.z += Math.cos(S.t) * S.v * dt;
    // ---- walls: slide along them. Only the part of the speed that goes INTO the wall is lost
    const n = near(S.x, S.z, n1.i, 12), sd = n.d >= 0 ? 0 : 1, sg = sd ? -1 : 1, lim = LIM[sd][n.i] + (LIM[sd][(n.i + 1) % N] - LIM[sd][n.i]) * n.q; S.idx = n.i; S.d = n.d; S.wall = Math.max(0, S.wall - dt * 4);
    if (Math.abs(n.d) > lim) { const over = Math.abs(n.d) - lim; S.x -= Math.cos(n.a) * sg * over; S.z += Math.sin(n.a) * sg * over; S.d = sg * lim;
      const rel = wrap(S.t - n.a), fwd = Math.abs(rel) < Math.PI / 2, out = Math.sin(rel) * sg;   // out > 0 = moving into the wall
      if (out > 0) { S.v *= 1 - 0.9 * out * out; S.v = Math.max(0, S.v - 3 * dt); const al = S.t + wrap((fwd ? n.a : n.a + Math.PI) - S.t), nose = S.h - S.t; S.t = al;
        if (S.drifting && out > 0.4) { S.drifting = false; S.rec = 0; }
        const keep = S.drifting ? nose : nose * (1 - ease(10, dt)); S.h = S.t + Math.max(-0.7, Math.min(0.7, keep)); if (out > 0.12) { S.ev.push('hit'); S.vroll += sg * out * 1.5; } S.wall = 1; } }
    // facing the wrong way for a while: back on the track
    S.wrong = go && Math.abs(wrap(S.t - n.a)) > 1.9 ? S.wrong + dt : 0; if (S.wrong > 1.2) { const p = L[n.i]; place(p[0], p[1], TA[n.i]); S.v = 12; S.ev.push('back'); }
    // ---- for the eyes only: hop, lean out of the turn, squat / dip, a soft landing, wheels
    S.rate = (S.t - t0) / dt; const lat = S.rate * S.v, lon = (S.v - v0) / dt;
    if (S.y > 0 || S.vy > 0) { S.vy -= 19 * dt; S.y += S.vy * dt; if (S.y <= 0) { S.vsink -= Math.min(1.2, -S.vy * 0.5); S.y = 0; S.vy = 0; } }
    const sp = (x, v, to, k, c) => { v += ((to - x) * k - v * c) * dt; return [x + v * dt, v]; };
    [S.roll, S.vroll] = sp(S.roll, S.vroll, Math.max(-0.13, Math.min(0.13, lat * 0.0021)), 130, 14);
    [S.pitch, S.vpitch] = sp(S.pitch, S.vpitch, Math.max(-0.06, Math.min(0.06, -lon * 0.0026)), 110, 12);
    [S.sink, S.vsink] = sp(S.sink, S.vsink, 0, 240, 15);
    S.spin += S.v / 0.587 * dt; S.wheel += ((S.drifting ? Math.max(-0.5, Math.min(0.5, S.t - S.h)) : -S.steer * 0.36) - S.wheel) * ease(14, dt);   // in a drift the front wheels point where the car is going
  }
  const KEYS = ['x', 'z', 'h', 't', 'v', 'y', 'roll', 'pitch', 'sink', 'spin', 'wheel', 'rate'];
  const snap = o => { for (const k of KEYS) o[k] = S[k]; return o; };                                  // the state to draw from
  const blend = (a, b, q, o) => { for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * q; return o; };   // between two steps
  return { S, step, place, near, snap, blend, caps, turnRate, L, N, TA };
}

// thumb travel (-1..1) -> steering: fine near the middle, full at the end, no dead spot you can feel
export const curve = x => { const a = Math.min(1, Math.abs(x)); return Math.sign(x) * (0.45 * a + 0.55 * a * a); };
