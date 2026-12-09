/* 7 Dec (Dev, "A, one page"): the game's FRONT SCREENS. Shown at once, before the 3D world exists; the world builds behind them.
   title → (logged in? home : Instagram → code → found you → pick citizen → ID card → home) → PLAY gives you the world.
   While a front screen is up the game renders slowly (cozy2-test.js, VFRONT.on) and full speed once you walk.
   Test links only (?cozy&hud&lt). &nofront skips it; ?visit= (a friend's share link) skips it too. */
(function () {
  // 8 Dec (Dev: "everything is still too big on phones"): ONE UI scale for the front screens, the panel and the game HUD.
  // From the screen's short side (a phone in landscape ≈ 390 px → 0.85, i.e. ~15% smaller than before; text sizes are set so they land at 13–15 px body, 18–20 px titles), times the player's choice
  // in Settings (Small / Medium / Large, saved on this phone). Everything reads the CSS variable --uiz (and window.VUI.z).
  if (!window.VUI) { const K = { small: 0.86, medium: 1, large: 1.16 }, rd = () => { try { const v = JSON.parse(localStorage.getItem('vin_ui')); return K[v] ? v : 'medium'; } catch (e) { return 'medium'; } };
    const U = window.VUI = { size: rd(), z: 1, calc() { const s = Math.min(innerWidth, innerHeight) || 390; U.z = Math.round(0.85 * Math.max(0.88, Math.min(1.25, s / 390)) * K[U.size] * 1000) / 1000; U.lay(U.z, K[U.size]); return U.z; },
      // 8 Dec (Dev): THE LAYOUT SYSTEM. One edge margin (16), one spacing scale (4 8 12 16 24), one row height (44), in on-screen px at Medium,
      // times the UI size. --e/--g/--row… are for elements inside the scaled UI (zoomed), --ev/--gv/--rowv for unscaled ones (joystick, overlays).
      lay(z, k) { const st = document.documentElement.style, v = { e: 16, g1: 4, g: 8, g3: 12, g2: 16, g5: 24, row: 44, pie: 86, arcb: 38, rc: 18 }; st.setProperty('--uiz', z); st.setProperty('--uik', k);
        for (const n in v) { st.setProperty('--' + n, (v[n] * k / z).toFixed(2) + 'px'); st.setProperty('--' + n + 'v', (v[n] * k).toFixed(2) + 'px'); }
        ['top', 'right', 'bottom', 'left'].forEach(d => st.setProperty('--s' + d[0], `calc(env(safe-area-inset-${d}, 0px) / ${z})`)); },
      set(v) { if (!K[v]) return; U.size = v; try { localStorage.setItem('vin_ui', JSON.stringify(v)); } catch (e) {} U.calc(); dispatchEvent(new Event('vinui')); } };
    U.calc(); addEventListener('resize', () => { const z = U.z; if (U.calc() !== z) dispatchEvent(new Event('vinui')); }); }
  if (window.__vinShell) return;
  const Q = new URLSearchParams(location.search);
  if (!(Q.has('cozy') && Q.has('hud') && Q.has('lt')) || Q.has('visit') || Q.has('nofront') || Q.has('panel') || window.__czResume) return;   // 8 Dec: back from the 3D map (saved spot < 30 min): no title, no lobby

  const LOGIN_URL = 'https://whhohzvvxhzpcsdcyuks.supabase.co/functions/v1/vin-login', SOCIAL_URL = 'https://whhohzvvxhzpcsdcyuks.supabase.co/functions/v1/social', IG_DM = 'https://ig.me/m/buildacountry';
  const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { try { return localStorage.getItem(k); } catch (_) { return null; } } }, set(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} } };
  const SESS = () => { const v = LS.get('vin_session'); return v && v.token && v.user && (!v.exp || new Date(v.exp) > new Date()) ? v : null; };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const CH_OK = c => /^(fe)?male-[a-f]$/.test(c || '') && c !== 'male-c';
  const CHARS = ['female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f', 'male-a', 'male-b', 'male-d', 'male-e', 'male-f'];
  const thumb = c => 'kenney/chars/thumbs/' + (CH_OK(c) ? c : 'female-b') + '.png';
  const myChar = () => { const c = LS.get('vin_char'); return CH_OK(c) ? c : 'female-b'; };
  const LVN = n => n <= 1 ? 0 : n === 2 ? 40 : 50 * n * (n - 1), lvl = e => { let n = 1; while (LVN(n + 1) <= (+e || 0)) n++; return n; };   // 8 Dec (Dev): Level 2 = 40 Vera earned (Day 1's six tasks + the visit), then 50·n·(n−1)
  const num = n => (+n || 0).toLocaleString('en-IN');

  // 8 Dec (Dev): the lobby backdrop. Swap for events by adding a room here (same picture size, rug spot as fractions of the picture) and setting window.VIN_ROOM or &room=
  const ROOMS = { home: { src: 'lobby/living-room.jpg', rug: [0.5, 0.78] } };
  const ROOM = ROOMS[Q.get('room') || window.VIN_ROOM || 'home'] || ROOMS.home, RSTEPS = ['home', 'pick', 'id'];
  const F = { on: true, step: 'title', G: null, p: 4, user: '', typed: '', home: null, ch: myChar(), code: '', poll: '', exp: 0, st: '', w: null, newbie: false, warned: '', busy: false, t: 0 };
  const VF = window.VFRONT = { on: true, F };

  const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    look: SV('<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0z"/>'),
    town: SV('<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z"/>'),
    wallet: SV('<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7zM4 7l11-3v3"/><circle cx="16" cy="13.5" r="1.3"/>'),
    mail: SV('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    gear: SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    copy: SV('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>'),
    ig: SV('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'),
    share: SV('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
    back: SV('<path d="M15 18l-6-6 6-6"/>'),
    plus: SV('<path d="M12 5v14M5 12h14"/>'),
    pin: SV('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>')
  };

  const CSS = `
#vfront { position: fixed; inset: 0; z-index: 2147480000; font-family: Fredoka, Poppins, system-ui, sans-serif; color: #2B2420; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; overflow: hidden; }
#vfront[hidden] { display: none; }
#vfront .bg { position: absolute; inset: 0; background: url(load-wide.jpg) center/cover, linear-gradient(#1163a8, #7cb5d5 30%, #a9c7d6 46%, #93ac7d 60%, #557447); transition: opacity .6s; }
@media (orientation: portrait) { #vfront .bg { background: #135ea2 url(load-tall.jpg) center bottom/100% auto no-repeat; } }
#vfront .dim { position: absolute; inset: 0; background: rgba(28,38,48,.42); opacity: 0; transition: opacity .35s; pointer-events: none; }
#vfront.dimmed .dim { opacity: 1; } #vfront.live .bg { opacity: 0; pointer-events: none; transition: opacity .25s; }
#vfront.room .bg { background: #c99a6c var(--room) var(--rx) var(--ry)/cover no-repeat; }
#vfront.room .me, #vfront.room .vera, #vfront.room .ib, #vfront.room .rl button span, #vfront.room .today, #vfront.room .vote { box-shadow: 0 4px 0 #b48a5e, 0 0 0 1.5px rgba(90,58,36,.18); }
#vfront.room .rl button { text-shadow: 0 1px 3px rgba(60,30,10,.85); }
#vfront .fade { position: absolute; inset: 0; background: #fff3e0; opacity: 0; pointer-events: none; transition: opacity .35s; } #vfront .fade.on { opacity: 1; }
#vfront.room .idc.side { left: auto; right: max(14px, env(safe-area-inset-right)); transform: translateY(-50%); width: min(400px, 56%); animation: vfIn2 .3s ease-out; }
#vfront .idc.side .idb b { max-width: 210px; }
#vfront .ui { zoom: var(--uiz, 1); position: absolute; inset: 0; padding: max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); box-sizing: border-box; }
#vfront button, #vfront input { font-family: inherit; color: inherit; }
#vfront button { border: 0; cursor: pointer; white-space: nowrap; touch-action: manipulation; }
#vfront .vc { width: 1.2em; height: 1.2em; vertical-align: -.22em; pointer-events: none; }
/* 8 Dec (Dev: taps felt slow): pressed at the touch, not at the lift */
#vfront button.prs { transform: translateY(3px) scale(.97) !important; filter: brightness(.95); transition: none; }
#vfront .big.prs { box-shadow: 0 2px 0 #d99a1e !important; } #vfront .rl button.prs span, #vfront .ib.prs, #vfront .vera.prs, #vfront .me.prs { box-shadow: 0 1px 0 #b48a5e !important; }
#vfront .big.busy { pointer-events: none; } #vfront .big .spin { border-color: rgba(43,36,32,.25); border-top-color: #2B2420; }
#vfront .big { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 50px; padding: 0 26px; border-radius: 16px; background: #FFC446; box-shadow: 0 5px 0 #d99a1e; font-size: 20px; font-weight: 700; color: #2B2420; letter-spacing: .02em; transition: transform .08s, box-shadow .08s; }
#vfront .big:active { transform: translateY(3px); box-shadow: 0 2px 0 #d99a1e; }
#vfront .big[disabled] { filter: saturate(.5); opacity: .8; }
#vfront .big.teal { background: #2e9c8a; box-shadow: 0 5px 0 #1f7466; color: #fff; } #vfront .big.teal:active { box-shadow: 0 2px 0 #1f7466; }
#vfront .big.soft { background: #efe5d3; box-shadow: 0 5px 0 #d8c8ac; color: #5a3e2b; } #vfront .big.soft:active { box-shadow: 0 2px 0 #d8c8ac; }
#vfront .big svg { width: 20px; height: 20px; }
#vfront .sm { height: 42px; padding: 0 18px; font-size: 16.5px; border-radius: 14px; }
#vfront .card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(440px, calc(100% - 40px)); max-height: calc(100% - 20px); box-sizing: border-box; padding: 18px 20px 20px; border-radius: 24px; background: #faf5ea; box-shadow: 0 6px 0 #e3d5bb, 0 14px 40px rgba(0,0,0,.25); text-align: center; animation: vfIn .28s ease-out; }
@keyframes vfIn { from { opacity: 0; transform: translate(-50%, calc(-50% + 14px)); } }
#vfront .card h2 { margin: 0; font-size: 22px; font-weight: 700; line-height: 1.2; }
#vfront .card p { margin: 4px 0 0; font-size: 14.5px; color: #8a7360; }
#vfront .card .row { display: flex; gap: 12px; justify-content: center; margin-top: 14px; }
#vfront .bk { position: absolute; left: 10px; top: 10px; width: 36px; height: 36px; border-radius: 50%; background: transparent; color: #9a7b5f; display: grid; place-items: center; } #vfront .bk svg { width: 22px; height: 22px; }
#vfront .note { margin-top: 10px; font-size: 13.5px; color: #8a7360; display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 18px; }
#vfront .note.warn { color: #b0563c; }
#vfront .spin { width: 13px; height: 13px; border-radius: 50%; border: 2.2px solid #c9b79c; border-top-color: transparent; animation: vfSp .9s linear infinite; flex: none; }
@keyframes vfSp { to { transform: rotate(360deg); } }
/* title */
#vfront .ttl { position: absolute; left: 0; right: 0; top: 16%; text-align: center; color: #fff; }
#vfront .ttl b { display: block; font-size: clamp(52px, 17vh, 96px); font-weight: 700; letter-spacing: .06em; line-height: 1; text-shadow: 0 4px 0 #2a6b5c, 0 8px 22px rgba(10,30,60,.35); }
#vfront .ttl span { display: block; margin-top: 6px; font-size: clamp(15px, 5vh, 22px); font-weight: 600; text-shadow: 0 2px 8px rgba(10,30,60,.55); }
#vfront .ttl .big { margin-top: 7vh; height: 58px; min-width: 190px; font-size: 26px; border-radius: 18px; }
#vfront .cnt { position: absolute; left: max(14px, env(safe-area-inset-left)); bottom: max(10px, env(safe-area-inset-bottom)); color: #fff; font-size: 14px; font-weight: 600; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
/* instagram */
#vfront form { display: flex; gap: 10px; margin-top: 14px; }
#vfront .inp { flex: 1; min-width: 0; display: flex; align-items: center; height: 50px; padding: 0 14px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 2px #eadcc3; font-size: 19px; font-weight: 600; color: #9a7b5f; }
#vfront .inp:focus-within { box-shadow: inset 0 0 0 2px #2e9c8a; }
#vfront .inp input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; font-size: 19px; font-weight: 600; color: #2B2420; padding-left: 2px; -webkit-user-select: text; user-select: text; }
/* code */
#vfront .code { margin-top: 12px; padding: 10px; border-radius: 16px; background: #fff; font-size: 40px; font-weight: 700; letter-spacing: .16em; line-height: 1.1; }
#vfront .code.wait { color: #c9b79c; }
/* found you */
#vfront .pill { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); display: flex; align-items: center; gap: 6px; padding: 7px 14px 7px 9px; border-radius: 99px; background: #faf5ea; box-shadow: 0 4px 0 #e3d5bb; font-size: 17px; font-weight: 700; white-space: nowrap; transition: left .25s, top .25s; animation: vfPop .5s cubic-bezier(.3,1.6,.5,1); }
#vfront .pill::after { content: ''; position: absolute; left: 50%; bottom: -9px; margin-left: -7px; border: 7px solid transparent; border-top-color: #faf5ea; border-bottom: 0; }
#vfront .pill svg { width: 18px; height: 18px; color: #2e9c8a; }
@keyframes vfPop { from { transform: translate(-50%, -100%) scale(.4); opacity: 0; } }
#vfront .bot { position: absolute; left: 50%; bottom: max(14px, env(safe-area-inset-bottom)); transform: translateX(-50%); display: flex; align-items: center; gap: 18px; padding: 12px 12px 12px 20px; border-radius: 22px; background: #faf5ea; box-shadow: 0 5px 0 #e3d5bb, 0 10px 30px rgba(0,0,0,.2); white-space: nowrap; animation: vfUp .35s ease-out; }
@keyframes vfUp { from { opacity: 0; transform: translate(-50%, 16px); } }
#vfront .bot h2 { margin: 0; font-size: 21px; } #vfront .bot p { margin: 1px 0 0; font-size: 14px; color: #8a7360; }
/* pick */
#vfront .pick { position: absolute; right: max(14px, env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); width: min(380px, 52%); max-height: calc(100% - 20px); box-sizing: border-box; padding: 12px 16px 14px; border-radius: 24px; background: #faf5ea; box-shadow: 0 6px 0 #e3d5bb, 0 12px 30px rgba(0,0,0,.2); animation: vfIn2 .3s ease-out; display: flex; flex-direction: column; }
@keyframes vfIn2 { from { opacity: 0; transform: translate(16px, -50%); } }
#vfront .pick h2 { margin: 0 0 8px 2px; font-size: 22px; text-align: left; }
#vfront .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-bottom: 10px; }
#vfront .grid button { height: min(64px, 17vh); border-radius: 14px; background: #fff; padding: 4px 0 0; overflow: hidden; display: flex; align-items: flex-end; justify-content: center; box-shadow: 0 2px 0 #eadcc3; box-sizing: border-box; }
#vfront .grid button img { height: 128%; width: auto; margin-bottom: -12%; pointer-events: none; }
#vfront .grid button.on { box-shadow: inset 0 0 0 3px #2e9c8a, 0 2px 0 #1f7466; }
#vfront .pick .big { align-self: flex-end; height: 46px; padding: 0 24px; }
#vfront .stand { position: absolute; height: 46%; transform: translate(-50%, -96%); pointer-events: none; filter: drop-shadow(0 6px 10px rgba(60,30,10,.3)); }
/* id card */
#vfront .idc { width: min(470px, calc(100% - 40px)); padding: 14px 18px 18px; }
#vfront .idc .k { font-size: 13px; letter-spacing: .14em; color: #8a7360; font-weight: 600; }
#vfront .idb { display: flex; align-items: center; gap: 16px; margin-top: 8px; padding: 12px; border-radius: 18px; background: #fff; border: 2.5px dashed #eadcc3; text-align: left; }
#vfront .idb .av { flex: none; width: 86px; height: 86px; border-radius: 16px; background: #e3f3ef; overflow: hidden; display: grid; place-items: end center; } #vfront .idb .av img { width: 86%; }
#vfront .idb b { display: block; font-size: 22px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 300px; }
#vfront .idb small { display: block; margin-top: 1px; font-size: 14.5px; color: #8a7360; }
#vfront .badge { display: inline-block; margin-top: 7px; padding: 4px 11px; border-radius: 99px; background: #fff1c9; color: #9a6a00; font-size: 13.5px; font-weight: 600; white-space: nowrap; }
/* progress (only when the world is not ready yet) */
#vfront .mini { position: absolute; left: 50%; top: max(10px, env(safe-area-inset-top)); transform: translateX(-50%); display: flex; align-items: center; gap: 9px; padding: 7px 14px; border-radius: 99px; background: rgba(250,245,234,.95); box-shadow: 0 3px 0 #e3d5bb; font-size: 13.5px; font-weight: 600; color: #5a3e2b; white-space: nowrap; }
#vfront .mini i { display: block; width: 80px; height: 7px; border-radius: 99px; background: #efe5d3; overflow: hidden; } #vfront .mini i u { display: block; height: 100%; border-radius: 99px; background: #FFC446; transition: width .5s; }
/* home (lobby) */
#vfront .me { position: absolute; left: max(12px, env(safe-area-inset-left)); top: max(10px, env(safe-area-inset-top)); display: flex; align-items: center; gap: 9px; height: 52px; padding: 0 16px 0 4px; border-radius: 99px; background: #faf5ea; box-shadow: 0 4px 0 #e3d5bb; font-size: 17px; font-weight: 700; max-width: 280px; }
#vfront .me .av { position: relative; flex: none; width: 44px; height: 44px; border-radius: 50%; background: #e3f3ef; display: grid; place-items: end center; overflow: visible; } #vfront .me .av img { width: 80%; border-radius: 0 0 40% 40%; }
#vfront .me .av em { position: absolute; right: -5px; bottom: -3px; min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 5px; border-radius: 10px; background: #2e9c8a; color: #fff; font: 700 12px/20px Fredoka, sans-serif; font-style: normal; text-align: center; box-shadow: 0 0 0 2px #faf5ea; }
#vfront .me span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#vfront .tr { position: absolute; right: max(12px, env(safe-area-inset-right)); top: max(10px, env(safe-area-inset-top)); display: flex; gap: 10px; align-items: center; }
#vfront .vera { display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 5px 0 13px; border-radius: 99px; background: #faf5ea; box-shadow: 0 4px 0 #e3d5bb; font-size: 19px; font-weight: 700; }
#vfront .vera i { font-style: normal; font-size: 20px; } #vfront .vera u { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #2e9c8a; color: #fff; text-decoration: none; } #vfront .vera u svg { width: 18px; height: 18px; stroke-width: 3; }
#vfront .ib { position: relative; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 15px; background: #faf5ea; box-shadow: 0 4px 0 #e3d5bb; color: #5a3e2b; } #vfront .ib svg { width: 23px; height: 23px; }
#vfront .ib em { position: absolute; right: -6px; top: -6px; min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 5px; border-radius: 10px; background: #e8645a; color: #fff; font: 700 12px/20px Fredoka, sans-serif; font-style: normal; box-shadow: 0 0 0 2px #faf5ea; }
#vfront .ib:active, #vfront .vera:active, #vfront .me:active, #vfront .rl button:active { transform: translateY(2px); }
#vfront .rl { position: absolute; left: max(12px, env(safe-area-inset-left)); top: calc(max(10px, env(safe-area-inset-top)) + 64px); display: flex; flex-direction: column; gap: 6px; }
#vfront .rl button { display: flex; flex-direction: column; align-items: center; gap: 1px; width: 58px; padding: 0; background: transparent; color: #fff; font-size: 12.5px; font-weight: 600; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
#vfront .rl button span { display: grid; place-items: center; width: 50px; height: 50px; border-radius: 16px; background: #faf5ea; box-shadow: 0 4px 0 #e3d5bb; color: #5a3e2b; text-shadow: none; } #vfront .rl button span svg { width: 25px; height: 25px; }
#vfront .vote { position: absolute; right: max(12px, env(safe-area-inset-right)); top: calc(max(10px, env(safe-area-inset-top)) + 60px); max-width: 196px; padding: 7px 14px; border-radius: 16px; background: rgba(250,245,234,.95); box-shadow: 0 3px 0 #e3d5bb; text-align: left; }
#vfront .vote small { display: block; font-size: 11px; letter-spacing: .06em; color: #8a7360; font-weight: 600; } #vfront .vote b { display: block; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#vfront .today { position: absolute; left: max(84px, calc(env(safe-area-inset-left) + 84px)); bottom: max(12px, env(safe-area-inset-bottom)); width: 180px; padding: 8px 14px 10px; border-radius: 16px; background: rgba(250,245,234,.96); box-shadow: 0 3px 0 #e3d5bb; text-align: left; }
#vfront .today div { display: flex; justify-content: space-between; font-size: 15.5px; font-weight: 700; } #vfront .today div span { color: #8a7360; font-weight: 600; }
#vfront .today i { display: block; height: 8px; margin-top: 5px; border-radius: 99px; background: #efe5d3; overflow: hidden; } #vfront .today i u { display: block; height: 100%; border-radius: 99px; background: #2e9c8a; }
#vfront .play { position: absolute; right: max(14px, env(safe-area-inset-right)); bottom: max(14px, env(safe-area-inset-bottom)); height: 64px; min-width: 170px; font-size: 28px; border-radius: 20px; }
#vfront .play small { font-size: 15px; font-weight: 600; }
#vfront .play.pulse { animation: vfPulse 1.4s ease-in-out infinite; } @keyframes vfPulse { 50% { transform: scale(1.06); box-shadow: 0 5px 0 #d99a1e, 0 0 0 9px rgba(255,196,70,.35); } }
#vfront .mira { position: absolute; right: max(14px, env(safe-area-inset-right)); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 74px); display: flex; align-items: center; gap: 8px; max-width: 260px; padding: 7px 14px 7px 7px; border-radius: 18px; background: #faf5ea; box-shadow: 0 4px 0 #b48a5e; font-size: 14px; font-weight: 600; color: #5a3e2b; animation: vfUp2 .4s .5s both; }
#vfront .mira img { width: 40px; height: 40px; border-radius: 50%; background: #e3f3ef; object-fit: cover; object-position: top; } #vfront .mira b { display: block; font-size: 11.5px; color: #2e9c8a; } @keyframes vfUp2 { from { opacity: 0; transform: translateY(10px); } }
#vfront .mira::after { content: ''; position: absolute; right: 64px; bottom: -8px; border: 8px solid transparent; border-top-color: #faf5ea; border-bottom: 0; }
#vfront .wel { position: absolute; left: 50%; top: max(12px, env(safe-area-inset-top)); transform: translateX(-50%); z-index: 3; padding: 9px 22px; border-radius: 18px; background: #2e9c8a; color: #fff; box-shadow: 0 4px 0 #1f7466, 0 10px 24px rgba(0,0,0,.2); font-size: 19px; font-weight: 700; text-align: center; white-space: nowrap; animation: vfWel 4.6s ease both; pointer-events: none; }
#vfront .wel small { display: block; font-size: 13.5px; font-weight: 600; opacity: .92; } @keyframes vfWel { 0% { opacity: 0; transform: translate(-50%, -16px); } 8% { opacity: 1; transform: translate(-50%, 0); } 85% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -8px); } }
#vfront .conf { position: absolute; width: 0; height: 0; z-index: 2; pointer-events: none; } #vfront .conf i { position: absolute; width: 8px; height: 12px; border-radius: 2px; opacity: 0; animation: vfConf 1.7s cubic-bezier(.15,.7,.3,1) forwards; }
@keyframes vfConf { 0% { opacity: 1; transform: translate(0,0) rotate(0); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), calc(var(--y) + 120px)) rotate(var(--r)); } } #vfront .gr { position: absolute; right: max(14px, env(safe-area-inset-right)); bottom: calc(max(14px, env(safe-area-inset-bottom)) + 70px); min-width: 170px; text-align: center; font-size: 12.5px; font-weight: 600; color: #fff; text-shadow: 0 1px 3px rgba(60,30,10,.85); }
@media (max-height: 300px) { #vfront .rl button span { width: 44px; height: 44px; } #vfront .rl { gap: 2px; } #vfront .code { font-size: 32px; } }
@media (prefers-reduced-motion: reduce) { #vfront * { animation: none !important; transition: none !important; } }
/* 8 Dec (Dev: "everything is a size too big"): ~20% smaller on the lobby screens, buttons stay ≥44 px, PLAY stays big */
#vfront .me { height: 44px; gap: 7px; padding: 0 13px 0 4px; font-size: 15px; max-width: 230px; } #vfront .me .av { width: 36px; height: 36px; } #vfront .me .av em { min-width: 17px; height: 17px; font-size: 10.5px; line-height: 17px; right: -4px; bottom: -3px; }
#vfront .tr { gap: 8px; } #vfront .vera { height: 44px; font-size: 16px; gap: 6px; padding: 0 5px 0 11px; } #vfront .vera i { font-size: 17px; } #vfront .vera u { width: 32px; height: 32px; } #vfront .ib { width: 44px; height: 44px; border-radius: 14px; } #vfront .ib svg { width: 20px; height: 20px; }
#vfront .rl { top: calc(max(10px, env(safe-area-inset-top)) + 54px); gap: 3px; } #vfront .rl button { width: 50px; font-size: 11px; } #vfront .rl button span { width: 44px; height: 44px; border-radius: 14px; } #vfront .rl button span svg { width: 21px; height: 21px; }
#vfront .vote { top: calc(max(10px, env(safe-area-inset-top)) + 54px); padding: 5px 11px; max-width: 170px; } #vfront .vote small { font-size: 9.5px; } #vfront .vote b { font-size: 13px; }
#vfront .today { left: max(72px, calc(env(safe-area-inset-left) + 72px)); width: 140px; padding: 6px 11px 8px; } #vfront .today div { font-size: 13.5px; } #vfront .today i { height: 6px; margin-top: 4px; }
#vfront .pick { width: min(296px, 44%); padding: 10px 12px 12px; border-radius: 20px; } #vfront .pick h2 { font-size: 17px; margin-bottom: 6px; } #vfront .grid { gap: 5px; margin-bottom: 8px; } #vfront .grid button { height: max(44px, min(50px, 14vh)); border-radius: 12px; }
#vfront .pick .big { height: 44px; padding: 0 20px; font-size: 16.5px; border-radius: 14px; }
#vfront.room .idc.side { width: min(340px, 50%); padding: 10px 14px 14px; border-radius: 20px; } #vfront .idc .k { font-size: 10.5px; } #vfront .idb { gap: 11px; padding: 9px; margin-top: 6px; border-radius: 14px; } #vfront .idb .av { width: 60px; height: 60px; border-radius: 12px; }
#vfront .idb b { font-size: 17px; } #vfront .idc.side .idb b { max-width: 170px; } #vfront .idb small { font-size: 12.5px; } #vfront .badge { font-size: 11.5px; padding: 3px 9px; margin-top: 5px; } #vfront .idc .row { margin-top: 10px; gap: 9px; } #vfront .idc .sm { height: 44px; font-size: 15px; padding: 0 15px; }
#vfront .i3 { width: 34px; height: 34px; object-fit: contain; pointer-events: none; } #vfront .ib .i3 { width: 32px; height: 32px; } #vfront .ib em { z-index: 1; }
/* 8 Dec (Dev): sizes at the new scale. Main buttons ~50 px, never under 44 px on screen (44 / zoom here), PLAY ~21% of the screen wide */
#vfront .big { height: 60px; min-height: calc(44px / var(--uiz, 1)); }
#vfront .play, #vfront .ttl .big { width: calc(21vw / var(--uiz, 1)); min-width: calc(150px / var(--uiz, 1)); height: 62px; min-height: calc(46px / var(--uiz, 1)); font-size: 26px; border-radius: 18px; padding: 0 10px; }
#vfront .ttl .big { margin-top: 6vh; } #vfront .gr, #vfront .mira { min-width: 0; }
#vfront .ib, #vfront .rl button span, #vfront .vera, #vfront .me { min-height: calc(44px / var(--uiz, 1)); min-width: calc(44px / var(--uiz, 1)); }
#vfront .ib, #vfront .rl button span { width: 54px; height: 54px; } #vfront .vera, #vfront .me { height: 54px; } #vfront .rl button { width: 62px; }
#vfront .card { width: min(420px, calc(100% - 40px)); padding: 14px 18px 16px; } #vfront .card h2 { font-size: 21.5px; padding: 0 30px; } #vfront .card p { font-size: 16.5px; } #vfront .note { font-size: 15.5px; }
#vfront .vote small { font-size: 12.5px; } #vfront .vote b { font-size: 17px; } #vfront .rl button { font-size: 14.5px; } #vfront .today div { font-size: 17px; } #vfront .me { font-size: 18px; } #vfront .vera { font-size: 20px; }
#vfront .pick h2 { font-size: 22px; } #vfront .idc .k { font-size: 13px; } #vfront .idb b { font-size: 20px; } #vfront .idb small { font-size: 15px; } #vfront .badge { font-size: 13.5px; } #vfront .mira { font-size: 16px; max-width: 300px; } #vfront .mira b { font-size: 13px; } #vfront .gr { font-size: 14.5px; }
#vfront .code { font-size: 32px; padding: 8px; margin-top: 10px; } #vfront .card .row { margin-top: 12px; }
#vfront .wel { zoom: var(--uiz, 1); }
/* 8 Dec (Dev): LAYOUT SYSTEM. Everything sits on one edge margin (--e = 16), stacks with --g (8), groups with --g2 (16), top-row items are --row (44) tall.
   The vars are in the scaled UI's own units (see VUI.lay), so 16 px really is 16 px on screen at Medium. Safe areas: --sl/--st/--sr/--sb. */
#vfront .ui { padding: 0; }
#vfront .me { left: calc(var(--e) + var(--sl)); top: calc(var(--e) + var(--st)); height: var(--row); min-height: 0; box-sizing: border-box; padding: 0 var(--g3) 0 var(--g1); gap: var(--g); }
#vfront .me .av { width: calc(var(--row) - var(--g)); height: calc(var(--row) - var(--g)); }
#vfront .rl { left: calc(var(--e) + var(--sl)); top: calc(var(--e) + var(--st) + var(--row) + var(--g)); gap: var(--g); }
#vfront .rl button { width: var(--row); min-width: 0; gap: 2px; }
#vfront .rl button span { width: var(--row); height: var(--row); min-width: 0; min-height: 0; }
#vfront .rl.tight { gap: var(--g1); } #vfront .rl.tight button span { width: calc(var(--row) * 0.84); height: calc(var(--row) * 0.84); } #vfront .rl.tight button { width: var(--row); }
#vfront .rl button span .i3, #vfront .ib .i3 { width: calc(var(--row) * 0.62) !important; height: calc(var(--row) * 0.62) !important; }   /* 8 Dec (Dev): icons at ~62% of their box, centred, equal padding */
#vfront .tr { right: calc(var(--e) + var(--sr)); top: calc(var(--e) + var(--st)); gap: var(--g); }
#vfront .vera { height: var(--row); min-height: 0; box-sizing: border-box; padding: 0 var(--g1) 0 var(--g3); gap: var(--g); } #vfront .vera u { width: calc(var(--row) - var(--g)); height: calc(var(--row) - var(--g)); }
#vfront .ib { width: var(--row); height: var(--row); min-width: 0; min-height: 0; } #vfront .ib .i3 { width: calc(var(--row) * 0.7); height: calc(var(--row) * 0.7); }
#vfront .vote b, #vfront .vote small { overflow: visible !important; text-overflow: clip !important; white-space: nowrap !important; max-width: none !important; }   /* 8 Dec (Dev): the vote chip never wraps or cuts */
#vfront .vote { max-width: none; white-space: nowrap; overflow: visible; right: calc(var(--e) + var(--sr)); top: calc(var(--e) + var(--st) + var(--row) + var(--g)); padding: var(--g1) var(--g3) calc(var(--g1) + 2px); box-sizing: border-box; }
#vfront .today { left: calc(var(--e) + var(--sl)); bottom: calc(var(--e) + var(--sb)); padding: var(--g) var(--g3); box-sizing: border-box; }
#vfront .play { right: calc(var(--e) + var(--sr)); bottom: calc(var(--e) + var(--sb)); height: calc(var(--row) * 1.25); min-height: 0; }
#vfront .gr, #vfront .mira { right: calc(var(--e) + var(--sr)); bottom: calc(var(--e) + var(--sb) + var(--row) * 1.25 + var(--g)); }
#vfront .mira { padding: var(--g1) var(--g3) var(--g1) var(--g1); gap: var(--g); }
#vfront .pick, #vfront.room .idc.side { right: calc(var(--e) + var(--sr)); top: calc(var(--e) + var(--st)); transform: none; max-height: calc(100% - 2 * var(--e) - var(--st) - var(--sb)); padding: var(--g2); }
#vfront .pick .grid { gap: var(--g); margin-bottom: var(--g2); }
#vfront .card { padding: var(--g2); } #vfront .bk { left: var(--g); top: var(--g); width: var(--row); height: var(--row); } #vfront .card .row { margin-top: var(--g2); gap: var(--g); } #vfront .code { margin-top: var(--g); }
#vfront .mini, #vfront .wel { top: calc(var(--e) + var(--st)); }
/* 8 Dec: the loading screen before the lobby */
#vfront .ld { position: absolute; left: 50%; bottom: calc(var(--e, 16px) + var(--sb, 0px) + var(--g5, 24px)); transform: translateX(-50%); width: min(64vw, calc(360px * var(--uik, 1) / var(--uiz, 1))); display: grid; grid-template-columns: 1fr auto; align-items: end; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,.55); }
#vfront .ld b { font-size: 18px; font-weight: 700; } #vfront .ld .pc { font-size: 15px; font-weight: 700; }
#vfront .ld i { grid-column: 1 / 3; display: block; height: 10px; margin: var(--g, 8px) 0; border-radius: 99px; background: rgba(43,36,32,.35); box-shadow: inset 0 0 0 2px rgba(250,245,234,.9); overflow: hidden; }
#vfront .ld i u { display: block; height: 100%; border-radius: 99px; background: #FFC446; transition: width .4s ease-out; }
#vfront .ld small { grid-column: 1 / 3; text-align: center; font-size: 13px; font-weight: 500; }
/* the hidden layout check: add &grid to the link */
#vfront .lgrid { position: absolute; inset: 0; z-index: 50; pointer-events: none; zoom: var(--uiz, 1); }
#vfront .lgrid i { position: absolute; background: rgba(232,60,120,.55); } #vfront .lgrid b { position: absolute; border: 1px dashed rgba(232,60,120,.9); }
/* sunlight dust */
#vfront .dust { position: absolute; inset: 0; pointer-events: none; overflow: hidden; } #vfront .dust i { position: absolute; width: 3px; height: 3px; border-radius: 50%; background: #fff6dc; opacity: 0; box-shadow: 0 0 4px #ffe9b8; animation: vfDust linear infinite; }
@keyframes vfDust { 0% { opacity: 0; transform: translate(0, 0); } 20% { opacity: .55; } 80% { opacity: .45; } 100% { opacity: 0; transform: translate(var(--dx), -46px); } }
/* 8 Dec (Dev): DAY 1 gift → reveal card → Share your home */
#vfront .gift { position: absolute; transform: translate(-50%, -50%); border-radius: 50%; background: transparent; padding: 0; min-width: 0; min-height: 0; }
#vfront .me .av em.pop { animation: vfLv .9s cubic-bezier(.3,1.6,.5,1); } @keyframes vfLv { 40% { transform: scale(1.8); background: #FFC446; color: #2B2420; } }
#vfront .rv { left: auto; right: calc(var(--e) + var(--sr)); top: calc(var(--e) + var(--st) + var(--row) + var(--g)); width: 264px; padding: var(--g2); transform: none; max-height: calc(100vh - 2 * var(--e) - var(--st) - var(--sb) - var(--row) - var(--g));   /* 8 Dec (Dev): starts under the top row (16 + 44 + 8), never on the Vera pill, Mail or Settings */ overflow-y: auto; animation: vfRv .35s cubic-bezier(.3,1.4,.5,1); }
@keyframes vfRv { from { opacity: 0; transform: scale(.85); transform-origin: top right; } }
#vfront .rv .k { font-size: 13px; letter-spacing: .14em; color: #2e9c8a; font-weight: 700; }
#vfront .rv canvas { display: block; width: 200px; height: 125px; margin: var(--g1) auto 0; }
@media (max-height: 460px) { #vfront .rv canvas { width: 120px; height: 75px; margin-top: 0; } #vfront .rv h2 { margin-top: 0; } #vfront .rv .big.teal { margin-top: var(--g); } #vfront .rv .lt { margin-top: var(--g1); } }   /* 8 Dec: on a sideways phone the whole card fits under the top row */
#vfront .rv h2 { font-size: 18px; margin-top: var(--g1); }
#vfront .rv .gl { display: flex; justify-content: center; gap: var(--g2); margin-top: var(--g); font-size: 14px; font-weight: 600; color: #5a3e2b; white-space: nowrap; }
#vfront .rv .gl span { display: inline-flex; align-items: center; gap: var(--g1); height: 32px; }
#vfront .rv .st { width: 32px; height: 32px; border-radius: 50%; box-sizing: border-box; border: 2px solid #2b9b86; color: #2b9b86; display: grid; place-items: center; font: 700 7.5px/1 Fredoka, sans-serif; letter-spacing: .02em; text-align: center; transform: rotate(-12deg); background: #eaf6f2; }
#vfront .rv .vc { width: 22px; height: 22px; }
#vfront .rv .big.teal { width: 100%; height: 48px; min-height: 0; margin-top: var(--g2); font-size: 17px; padding: 0 var(--g2); } #vfront .rv .big svg { width: 20px; height: 20px; }
#vfront .rv .lt { display: block; margin: var(--g) auto 0; padding: 0; background: none; border: 0; font: 600 13px Fredoka, sans-serif; color: #9a6b3f; text-decoration: underline; cursor: pointer; }
#vfront .mira.tk { right: auto; left: calc(var(--e) + var(--sl)); bottom: calc(var(--e) + var(--sb)); max-width: 300px; z-index: 3; } #vfront .mira.tk::after { right: auto; left: 24px; } #vfront .mira.tk small { display: block; margin-top: 2px; font-size: 12px; color: #9a8573; }
#vfront .tkhit { position: absolute; inset: 0; z-index: 2; background: transparent; border-radius: 0; padding: 0; min-width: 0; min-height: 0; }
#vfront .sv { position: absolute; inset: 0; z-index: 20; background: rgba(43,36,32,.92); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--g2); padding: var(--g2); box-sizing: border-box; }
#vfront .sv img { max-height: calc(100% - 140px); max-width: 100%; border-radius: 12px; box-shadow: 0 8px 30px rgba(0,0,0,.4); -webkit-touch-callout: default; user-select: auto; }
#vfront .sv .row { display: flex; gap: var(--g); align-items: center; } #vfront .sv p { margin: 0; color: #faf5ea; font-size: 15px; font-weight: 600; } #vfront .sv .big { height: 48px; font-size: 16px; padding: 0 var(--g2); }
#vfront .sv a.big { text-decoration: none; }
@media (orientation: landscape) { #vfront .sv { flex-direction: row; gap: var(--g5); } #vfront .sv img { max-height: calc(100% - 2 * var(--e)); max-width: 46%; } #vfront .sv .row { flex-direction: column; align-items: stretch; } #vfront .sv .row p { text-align: center; max-width: 220px; } }   /* 8 Dec (Dev): the preview gets most of the screen height (buttons beside it) */
#vfront .sv .bk { position: absolute; left: calc(var(--e) + var(--sl)); top: calc(var(--e) + var(--st)); }
#vfront.reveal .rl, #vfront.reveal .today, #vfront.reveal .play, #vfront.reveal .vote, #vfront.reveal .gr { display: none !important; }`;
  // in a shadow root: the map page's own styles (.card, .pill, .vote …) can not leak in
  { const c = document.createElement('style'); c.textContent = 'html.vfr #czCover, html.vfr #czLoad { display: none !important; } #vfhost { position: fixed; inset: 0; z-index: 2147480000; } #vfhost[hidden] { display: none; }'; document.head.appendChild(c); }
  document.documentElement.classList.add('vfr');
  const host = document.createElement('div'); host.id = 'vfhost'; (document.body || document.documentElement).appendChild(host);
  const SR = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host; SR.innerHTML = '<style>' + CSS + '</style><div id="vfront"><div class="bg"></div><div class="dim"></div><div class="ui"></div><div class="fade"></div></div>';
  const el = SR.getElementById ? SR.getElementById('vfront') : SR.querySelector('#vfront');
  const ui = el.querySelector('.ui'), $ = s => ui.querySelector(s);

  // ---- the world behind: how far it is, and the game's hooks once it runs ----
  const ready = () => !!F.G;
  function prog() { if (F.G) return 100; const lb = document.getElementById('czLb'); if (lb) return Math.max(30, Math.min(97, parseFloat(lb.style.width) || 30)); return Math.max(4, Math.min(30, F.p)); }
  VF.prog = p => { F.p = Math.max(F.p, 4 + p * 0.26); };
  const mini = (t) => ready() ? '' : `<div class="mini"><span class="spin"></span>${t || 'Building your street'}<i><u style="width:${prog()}%"></u></i></div>`;
  const citizens = () => { try { const t = localStorage.getItem('vin_citizens') || '', n = (t.match(/,active\b/gi) || []).length; return n > 50 ? n : 0; } catch (e) { return 0; } };
  const inCSV = u => { try { const t = (localStorage.getItem('vin_citizens') || '').toLowerCase(); return !t ? null : t.includes(',' + u + ','); } catch (e) { return null; } };

  // ---- screens ----
  const I3 = n => `<img class="i3" src="lobby/icons/${n}-96.png" srcset="lobby/icons/${n}-96.png 2x, lobby/icons/${n}-144.png 3x" alt="" draggable="false">`;   // Dev's 3D icons (8 Dec)
  const COIN = '<img class="vc" src="lobby/icons/vera.svg" alt="" draggable="false">';   // 8 Dec (Dev): the gold Vera coin, the same one as in the game
  const S = {};
  const TIPS = ['Tap Today\'s tasks to see what to do today', 'Every follower gets a free home in Vinland', 'Wave at citizens you meet on the street', 'Vote each week for what Vinland builds next', 'Tap the map to find any citizen\'s home'];
  S.load = () => { const p = Math.round(prog()); return `<div class="ld"><b>Getting ready</b><span class="pc">${p}%</span><i><u style="width:${p}%"></u></i><small>${TIPS[Math.floor(performance.now() / 3500) % TIPS.length]}</small></div>`; };
  S.title = () => { const n = citizens(); return `<div class="ttl"><b>VINLAND</b><span>A country built by its followers</span><button class="big${F.starting ? ' busy' : ''}" id="vfPlay">${F.starting ? '<span class="spin"></span>Starting…' : 'PLAY'}</button></div>${n ? `<div class="cnt">${num(n)} citizens</div>` : ''}`; };
  S.ig = () => `<div class="card"><button class="bk" id="vfBack" aria-label="Back">${IC.back}</button><h2>What's your Instagram?</h2><p>It's your passport to Vinland</p>
    <form id="vfF" autocomplete="off"><label class="inp">@<input id="vfI" aria-label="Instagram name" placeholder="yourname" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="30" value="${esc(F.typed)}"></label><button class="big sm" type="submit" style="height:50px">${F.warned && F.warned === F.typed ? 'Continue anyway' : 'Continue'}</button></form>
    <div class="note${F.warned ? ' warn' : ''}" id="vfM">${F.warned ? `@${esc(F.warned)} is not a citizen yet. Follow @buildacountry and comment HOME on our latest reel.` : ''}</div></div>`;
  S.code = () => { const why = F.st === 'nofollow' ? 'Got it! Follow @buildacountry first, then send it again.' : F.st === 'building' ? 'Got it! Building your home…' : F.st === 'expired' ? 'That code expired. Tap for a new one.' : F.st === 'error' ? 'No internet. Tap to try again.' : '';
    return `<div class="card"><button class="bk" id="vfBack" aria-label="Back">${IC.back}</button><h2>DM this code to @buildacountry</h2><p>Tap Open Instagram, paste it and send</p>
    <div class="code${F.code ? '' : ' wait'}">${F.code ? 'VIN-' + esc(F.code) : 'VIN-····'}</div>
    <div class="row"><button class="big soft sm" id="vfCopy"${F.code ? '' : ' disabled'}>${IC.copy}Copy</button><button class="big teal sm" id="vfOpen"${F.code ? '' : ' disabled'}>${IC.ig}Open Instagram</button></div>
    <div class="note${why && F.st !== 'building' ? ' warn' : ''}" id="vfM">${why ? (F.st === 'expired' || F.st === 'error' ? `<button id="vfNew" style="background:none;color:inherit;font:inherit;text-decoration:underline">${why}</button>` : why) : `<span class="spin"></span>${F.back ? 'Waiting for your DM…' : "We'll continue by ourselves once it arrives"}`}</div></div>`; };
  S.found = () => { const h = F.home;
    if (!ready()) return `${mini('Finding your home')}<div class="bot"><div><h2>Found you, @${esc(F.user)}!</h2><p>Getting your street ready…</p></div><button class="big" disabled>That's my home</button></div>`;
    if (!h) return `<div class="card"><h2>Welcome, @${esc(F.user)}</h2><p>${F.st === 'building' ? 'Your home is being built right now. It shows up soon.' : "You don't have a home yet. Comment HOME on our latest reel and we'll build yours."}</p><div class="row"><button class="big" id="vfLook">Look around Vinland</button></div></div>`;
    return `<div class="pill" id="vfPin" style="left:50%;top:38%">${IC.pin}@${esc(h.user)}</div><div class="bot"><div><h2>Found you!</h2><p>Citizen № ${esc(h.n)}${h.area ? ' · ' + esc(street(h.area)) : ''}</p></div><button class="big" id="vfMine">That's my home</button></div>`; };
  S.pick = () => `<div class="pick"><h2>Pick your citizen</h2><div class="grid">${CHARS.map(c => `<button data-c="${c}" class="${c === F.ch ? 'on' : ''}" aria-label="${c}"><img src="${thumb(c)}" alt=""></button>`).join('')}</div><button class="big" id="vfMe">This is me</button></div>`;
  S.id = () => { const h = F.home || {};
    return `${mini()}<div class="card idc side"><div class="k">CITIZEN OF VINLAND</div><div class="idb"><div class="av"><img src="${thumb(F.ch)}" alt=""></div><div style="min-width:0"><b>@${esc(F.user)}</b><small>${h.n ? 'Citizen № ' + esc(h.n) : 'Citizen'}${h.area ? ' · ' + esc(street(h.area)) : ''}</small><span class="badge">Founding citizen</span></div></div>
    <div class="row"><button class="big soft sm" id="vfShare">${IC.share}Share</button><button class="big sm" id="vfEnter">Enter Vinland</button></div></div>`; };
  S.home = () => { const w = F.w || {}, coins = F.G && F.G.coins() != null ? F.G.coins() : w.coins != null ? w.coins : null, td = today(), vt = F.G && F.G.vote && F.G.vote(), ml = F.G && F.G.mail ? F.G.mail() : 0, r = ready();
    return `<button class="me" id="vfMeB"><span class="av"><img src="${thumb(F.ch)}" alt=""><em${F.lvPop ? ' class="pop"' : ''}>${lvl(earned())}</em></span><span>@${esc(F.user)}</span></button>
    <div class="tr"><button class="vera" id="vfVera" aria-label="Vera wallet"><i>${COIN}</i>${coins == null ? '' : num(coins)}<u>${IC.plus}</u></button><button class="ib" id="vfMail" aria-label="Mail">${I3('mail')}${ml ? `<em>${ml}</em>` : ''}</button><button class="ib" id="vfSet" aria-label="Settings">${I3('settings')}</button></div>
    <div class="rl"><button id="vfLk"><span>${I3('look')}</span>Look</button><button id="vfTw"><span>${I3('town')}</span>Town</button><button id="vfWl"><span>${I3('wallet')}</span>Wallet</button></div>
    ${vt ? `<div class="vote"><small>VOTE · ${daysLeft()}d left</small><b>${esc(vt)} leads</b></div>` : ''}
    <div class="today"><div>Today<span>${td[0]}/${td[1]}</span></div><i><u style="width:${td[1] ? Math.round(td[0] / td[1] * 100) : 0}%"></u></i></div>
    ${F.welcome && !F.want && !F.rv && !giftOn() ? `<div class="mira"><img src="kenney/chars/thumbs/female-c.png" alt=""><span><b>Mira</b>Tap PLAY to visit your street!</span></div>` : ''}${giftOn() && !F.rv ? '<button class="gift" id="vfGift" aria-label="Open your gift" style="left:-200px;top:-200px"></button>' : ''}${F.rv ? S.rv() : ''}
    <button class="big play${F.want ? ' busy' : ''}${F.welcome && !F.want ? ' pulse' : ''}" id="vfGo">${F.want ? '<span class="spin"></span>Starting…' : r ? 'PLAY' : `PLAY`}</button>${r || F.want || F.welcome ? '' : `<div class="gr">Getting ready ${Math.round(prog())}%</div>`}`; };
  // 8 Dec (Dev): DAY 1. Level 2 → a gift on the rug. Tap: it pops open, the reveal card (car keys = the teal starter car turning, First Day stamp, +50 Vera), Mira's two lines, then Share your home.
  const earned = () => { const w = F.w || {}; return w.earned != null ? w.earned : F.G && F.G.earned ? F.G.earned() || 0 : 0; };
  const giftOn = () => !!(F.G && F.G.giftReady && F.G.giftReady() && F.step === 'home' && !F.want);
  const MT = ['Level 2! You\'ve earned your own car.', 'Your car is waiting outside!'];
  S.rv = () => { const R = F.rv, talk = R.t < MT.length;
    return `<div class="card rv" role="dialog" aria-label="Your Level 2 gift"><div class="k">LEVEL 2</div><canvas width="400" height="250" aria-label="Your car: a teal sedan"></canvas><h2>Your own car</h2>
      <div class="gl"><span><i class="st" aria-hidden="true">FIRST<br>DAY</i>First Day stamp</span><span>${COIN}+50 Vera</span></div>
      ${talk ? '' : `<button class="big teal" id="vfShareH"${R.busy ? ' disabled' : ''}>${R.busy ? '<span class="spin"></span>Making your card…' : IC.share + 'Share your home'}</button><button class="lt" id="vfLater">Later</button>`}</div>
      ${talk ? `<button class="tkhit" id="vfTk" aria-label="Continue"></button><div class="mira tk" aria-live="polite"><img src="kenney/chars/thumbs/female-c.png" alt=""><span><b>Mira</b>${esc(MT[R.t])}<small>Tap to continue</small></span></div>` : ''}
      ${R.sv ? `<div class="sv" role="dialog" aria-label="Your story card"><button class="bk" id="vfSvX" aria-label="Back">${IC.back}</button><img src="${R.sv}" alt="Your Vinland story card">
        <div class="row">${/iPhone|iPad|iPod/.test(navigator.userAgent) ? '<p>Press and hold to save</p>' : `<a class="big soft" id="vfSave" href="${R.sv}" download="vinland-home.png">Save image</a>`}<button class="big teal" id="vfIG">${IC.ig}Open Instagram</button></div></div>` : ''}`; };
  function rvSpin() { const cv = $('.rv canvas'); if (!cv || !F.G || !F.G.carStrip) return; const go = st => { if (!st) return; let i = 0; const g = cv.getContext('2d'); clearInterval(F.rvT); const f = () => { const c = $('.rv canvas'); if (!c) { clearInterval(F.rvT); return; } const gg = c.getContext('2d'); gg.clearRect(0, 0, c.width, c.height); gg.drawImage(st.cv, i * st.w, 0, st.w, st.h, 0, 0, c.width, c.height); i = (i + 1) % st.n; }; f(); F.rvT = setInterval(f, 110); };
    F.G.carStrip().then(go).catch(() => {}); }
  function rvOpen() { if (F.rv || !F.G) return; F.rv = { t: 0 }; const b = $('#vfGift'); if (b) b.remove(); el.classList.add('reveal');
    F.G.giftTap().then(ok => { if (ok === false) { F.rv = null; el.classList.remove('reveal'); draw(); return; } F.lvPop = false; setTimeout(() => { if (F.rv) { draw(); rvSpin(); } }, 700); wallet(); }); }
  function rvEnd() { clearInterval(F.rvT); if (F.rv && F.rv.sv) URL.revokeObjectURL(F.rv.sv); F.rv = null; el.classList.remove('reveal'); draw(); }
  async function rvShare() { const R = F.rv; if (!R || R.busy) return; R.busy = true; draw(); rvSpin(); let blob = null; try { blob = await F.G.story(); } catch (e) {}
    R.busy = false; if (!blob) { draw(); rvSpin(); return; } T('share_card_made', { k: 'home' }); const file = new File([blob], 'vinland-home.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My home in Vinland' }); T('share_card_shared', { k: 'home' }); rvEnd(); return; } } catch (e) { if (e && e.name === 'AbortError') { draw(); rvSpin(); return; } }
    R.sv = URL.createObjectURL(blob); draw(); rvSpin(); }
  // 8 Dec (Dev): the first time in the lobby: confetti, a wave, a welcome banner, and Mira points at PLAY
  function welcome() { LS.set('vin_welcomed', 1); const h = F.home || {};
    const b = document.createElement('div'); b.className = 'wel'; b.innerHTML = `Welcome, @${esc(F.user)}!${h.n ? `<small>Citizen Nº ${esc(h.n)}${h.area ? ' · ' + esc(street(h.area)) : ''}</small>` : ''}`; el.appendChild(b);
    const c = document.createElement('div'); c.className = 'conf'; const COL = ['#FFC446', '#2e9c8a', '#e8645a', '#7cb5d5', '#f3c9c3', '#fff6dc'];
    c.innerHTML = Array.from({ length: 46 }, (_, i) => { const a = (i / 46) * Math.PI * 2 + Math.random() * 0.3, d = 90 + Math.random() * 170; return `<i style="background:${COL[i % COL.length]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 0.7 - 60)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;animation-delay:${Math.round(Math.random() * 120)}ms"></i>`; }).join(''); el.appendChild(c);
    const r = rugAt(); c.style.left = r[0] + 'px';   /* confetti sits outside the scaled UI */ c.style.top = (r[1] - innerHeight * 0.2) + 'px';
    setTimeout(() => { if (F.G) F.G.wave(); }, 250); setTimeout(() => c.remove(), 2200); setTimeout(() => b.remove(), 4600); }
  const street = a => String(a).replace(/^\s*\d+\s*,?\s*/, '').replace(/,\s*plot\s*\d+$/i, '').trim() || a;
  const today = () => { const t = LS.get('vin_today'), d = new Date().toLocaleDateString('en-CA'); return t && t.d === d && Array.isArray(t.list) ? [(t.done || []).length, t.list.length || 6] : [0, 6]; };
  const daysLeft = () => { const d = new Date().getDay(); return ((8 - d) % 7) || 7; };   // the weekly vote closes Sunday night

  // ---- what each screen does ----
  // 8 Dec (Dev: "like other games"): the lobby only opens when everything is loaded. Until then a loading screen with Getting ready N%, so PLAY is instant.
  function T(n, p, k) { try { if (window.VT) (k ? VT.once(n, p, k) : VT.ev(n, p)); } catch (e) {} }   // 9 Dec (Dev, STEP 2): analytics, see vtrack.js
  function go(step) { if (isRoom(step) && !ready()) { F.next = step; step = 'load'; } F.step = step; F.t = performance.now(); draw(); if (F.G) cam(); }
  function stepSeen(step) { const e = { code: 'dm_code_shown', id: 'id_card_seen', home: 'lobby_entered' }[step]; if (e) T(e, null, e); if (step === 'home' && !F.codeUsed) T('load_lobby', { ms: performance.now() }, 'load_lobby'); }   // load_lobby: page open → lobby, only when no code was needed
  VF.go = go;
  const isRoom = s => RSTEPS.includes(s);
  function live() { const s = F.step; return ready() && (s === 'found' ? !!F.home : isRoom(s) && F.G.roomOk()); }
  function rugAt() { const w = innerWidth, h = innerHeight, ia = 1536 / 688, sa = w / h; let rx = 1, ry = 1, l0 = 0, t0 = 0; if (sa > ia) { ry = ia / sa; t0 = (1 - ry) * ROOM.rug[1]; } else { rx = sa / ia; l0 = (1 - rx) * ROOM.rug[0]; }
    return [(ROOM.rug[0] - l0) / rx * w - (F.step === 'home' ? 0 : w * 0.14), (ROOM.rug[1] - t0) / ry * h]; }   // 8 Dec: beside a card you stand on the left part of the rug
  function draw() { const s = F.step, rm = isRoom(s); stepSeen(s); if (s === 'title') T('load_title', { ms: performance.now() }, 'load_title');
    el.classList.toggle('room', rm); el.classList.toggle('live', live()); el.classList.toggle('dimmed', ['ig', 'code', 'load'].includes(s) || (s === 'found' && !F.home && ready()));
    el.style.setProperty('--room', `url(${ROOM.src})`); el.style.setProperty('--rx', ROOM.rug[0] * 100 + '%'); el.style.setProperty('--ry', ROOM.rug[1] * 100 + '%');
    const r = rm ? rugAt() : null; ui.innerHTML = (rm ? dust() : '') + (rm && !live() ? `<img class="stand" src="${thumb(F.ch)}" alt="" style="left:${r[0] / VUI.z}px;top:${r[1] / VUI.z}px">` : '') + (S[s] ? S[s]() : ''); wire(); fitRail(); }
  // 8 Dec: on a short phone at Large the left rail ran into the Today card: tighten it (smaller gaps and icons) until it fits
  function fitRail() { const rl = $('.rl'), td = $('.today'); if (!rl || !td) return; rl.classList.remove('tight'); const g = 8 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uik')) || 1); if (rl.getBoundingClientRect().bottom + g > td.getBoundingClientRect().top) rl.classList.add('tight'); }
  const dust = () => '<div class="dust" aria-hidden="true">' + Array.from({ length: 12 }, (_, i) => { const r = n => ((Math.sin((i + 1) * 99.7 * n) + 1) / 2); return `<i style="left:${34 + r(1) * 32}%;top:${22 + r(2) * 50}%;--dx:${Math.round(r(3) * 30 - 15)}px;animation-duration:${7 + r(4) * 6}s;animation-delay:-${(r(5) * 9).toFixed(1)}s;transform:scale(${0.6 + r(6)})"></i>`; }).join('') + '</div>';   // a few specks floating in the window light
  function wire() { const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
    on('vfPlay', () => { if (F.starting) return; F.starting = true; T('title_play', null, 'title_play'); const b = $('#vfPlay'); if (b) { b.classList.add('busy'); b.innerHTML = '<span class="spin"></span>Starting…'; }
      setTimeout(() => { F.starting = false; const se = SESS(); if (se) { F.user = String(se.user).toLowerCase(); afterLogin(false); } else { if (!F.poll) newCode(); go('code'); } }, 30); });   // 8 Dec (Dev): no typing in the game (the keyboard opened sideways): straight to the code
    on('vfBack', () => { stopCode(); go('title'); });
    const f = $('#vfF'); if (f) { const i = $('#vfI'); i.oninput = () => { F.typed = i.value.trim().replace(/^@/, '').toLowerCase(); };
      f.onsubmit = e => { e.preventDefault(); const u = i.value.trim().replace(/^@/, '').toLowerCase(); F.typed = u; const m = $('#vfM');
        if (!/^[a-z0-9._]{1,30}$/.test(u)) { m.className = 'note warn'; m.textContent = 'Type your Instagram name, like @yourname.'; return; }
        if (inCSV(u) === false && F.warned !== u) { F.warned = u; draw(); return; }
        i.blur(); newCode(); go('code'); };
      if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => i.focus(), 200); }
    on('vfCopy', () => { copy('VIN-' + F.code); const b = $('#vfCopy'); if (b) b.lastChild.textContent = 'Copied'; });
    on('vfOpen', () => { copy('VIN-' + F.code); window.open(IG_DM, '_blank', 'noopener'); });
    on('vfNew', newCode);
    on('vfLook', () => play());
    on('vfMine', () => { F.newbie = true; go('pick'); });
    ui.querySelectorAll('.grid button').forEach(b => b.onclick = () => { F.ch = b.dataset.c; ui.querySelectorAll('.grid button').forEach(x => x.classList.toggle('on', x === b)); const st = $('.stand'); if (st) st.src = thumb(F.ch); if (F.G) F.G.char(F.ch); });
    on('vfMe', () => { saveChar(); T('citizen_picked', null, 'citizen_picked'); go('id'); });
    on('vfShare', share);
    on('vfEnter', () => { go('home'); if (F.welcome) welcome(); });
    on('vfGo', () => { if (F.want) return; F.want = true; F.goT = performance.now(); T('play_tapped', null, 'play_tapped'); const b = $('#vfGo'); if (b) { b.classList.add('busy'); b.innerHTML = '<span class="spin"></span>Starting…'; } const g = $('.gr'); if (g) g.remove(); if (ready()) setTimeout(play, 30); });   // 8 Dec: one tap is enough; it starts by itself once the street is ready
    on('vfGift', rvOpen); { const gb = $('#vfGift'); if (gb) gb.onpointerup = rvOpen; } on('vfTk', () => { if (F.rv) { F.rv.t++; draw(); rvSpin(); } }); on('vfLater', rvEnd); on('vfShareH', rvShare); on('vfSvX', () => { if (F.rv) { URL.revokeObjectURL(F.rv.sv); F.rv.sv = null; draw(); rvSpin(); } });
    on('vfIG', () => { const t = Date.now(); location.href = 'instagram://story-camera'; setTimeout(() => { if (Date.now() - t < 1600 && !document.hidden) window.open('https://www.instagram.com/', '_blank', 'noopener'); }, 900); });
    const pan = t => () => { if (F.G) F.G.panel(t, true); };   // 8 Dec (Dev): each opens its own screen (no rail)
    on('vfMeB', pan('profile')); on('vfVera', pan('wallet')); on('vfMail', pan('mail')); on('vfSet', pan('settings')); on('vfLk', pan('look')); on('vfTw', pan('town')); on('vfWl', pan('wallet')); }
  const copy = t => { try { navigator.clipboard.writeText(t).catch(() => {}); } catch (e) {} };
  { let dr = null; ui.addEventListener('pointerdown', e => { if (!isRoom(F.step) || !F.G || e.target.closest('button,.card,.pick,.today,.vote,input')) return; dr = { id: e.pointerId, x: e.clientX, x0: e.clientX }; try { ui.setPointerCapture(e.pointerId); } catch (_) {} });
    ui.addEventListener('pointermove', e => { if (!dr || e.pointerId !== dr.id) return; F.G.turn((e.clientX - dr.x) * 0.014); dr.x = e.clientX; });
    const up = e => { if (dr && e.pointerId === dr.id) { if (Math.abs(e.clientX - dr.x0) < 8 && F.G.hitMe && F.G.hitMe(e.clientX, e.clientY)) F.G.wave(); dr = null; } };   /* tap your citizen: a wave */ ui.addEventListener('pointerup', up); ui.addEventListener('pointercancel', up); }   // drag to turn your citizen
  ui.style.touchAction = 'none';
  // 8 Dec (Dev: "every button gives instant feedback on touch"): pressed at once, a soft tick and a short buzz on Android
  { let ac = null; const tickSnd = () => { try { if (localStorage.getItem('vin_snd') === '0') return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = ac || new AC(); if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.05); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.08); } catch (e) {} };
    let pb = null; const clr = () => { if (pb) pb.classList.remove('prs'); pb = null; };
    ui.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; clr(); pb = b; b.classList.add('prs'); tickSnd(); try { if (navigator.vibrate) navigator.vibrate(8); } catch (er) {} }, true);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => ui.addEventListener(t, () => setTimeout(clr, 60), true)); }
  // and the world being built behind waits while a finger is on the screen (see VYLD in index.html, CZ.Y in the game)
  addEventListener('pointerdown', () => { window.__vfDown = true; }, true);
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { window.__vfDown = false; window.__vfUp = performance.now(); }, true));

  // ---- login: the same code login as the website (DM a short code; we check every 3 s) ----
  async function newCode() { F.codeUsed = true; stopCode(); F.code = ''; F.st = ''; if (F.step === 'code') draw();
    try { const r = await post(LOGIN_URL, { action: 'code_new' }); if (!r || !r.ok) throw 0; F.code = r.code; F.poll = r.poll; F.exp = new Date(r.expires).getTime(); F.st = 'wait'; LS.set('vin_code', { code: F.code, poll: F.poll, exp: F.exp }); }
    catch (e) { F.st = 'error'; }
    if (F.step === 'code') draw(); loop(); }
  function stopCode() { clearTimeout(F.tm); F.poll = ''; LS.set('vin_code', ''); }
  function loop() { clearTimeout(F.tm); if (!F.poll) return; F.tm = setTimeout(async () => { await check(); loop(); }, 3000); }
  async function check() { if (!F.poll || F.busy) return; F.busy = true;
    try { if (Date.now() > F.exp) { stopCode(); F.st = 'expired'; if (F.step === 'code') draw(); return; }
      let r; try { r = await post(LOGIN_URL, { action: 'code_check', poll: F.poll }); } catch (e) { return; }
      if (r && r.ok && r.user && r.token) { F.user = String(r.user).toLowerCase(); T('dm_verified', null, 'dm_verified'); LS.set('vin_session', { user: F.user, token: r.token, exp: r.expires }); if (r.home === false || r.building) F.st = 'building'; stopCode(); afterLogin(true); return; }
      if (r && r.wait) { const st = r.nofollow ? 'nofollow' : r.building ? 'building' : 'wait'; if (st !== F.st) { F.st = st; if (F.step === 'code') draw(); } return; }
      if (r && r.error) { stopCode(); F.st = r.error === 'expired' ? 'expired' : 'error'; if (F.step === 'code') draw(); } } finally { F.busy = false; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && F.poll) check(); });   // back from Instagram: check at once
  addEventListener('focus', () => { if (F.poll) check(); }); addEventListener('pageshow', () => { if (F.poll) { check(); loop(); } });
  { const o = LS.get('vin_code'); if (o && o.poll && !SESS()) { Object.assign(F, { code: o.code, poll: o.poll, exp: o.exp, st: 'wait', back: true }); F.step = 'code'; check(); loop(); } }   // 8 Dec (Dev): came back through the bio link: the code screen, still waiting (or straight on if the DM arrived)   // came back after the phone dropped the page
  function afterLogin(fresh) { F.newbie = fresh; wallet(); if (F.G) F.home = F.G.login();
    if (fresh) { F.welcome = !LS.get('vin_welcomed'); go('pick'); } else { F.ch = myChar(); go('home'); } }   // 8 Dec (Dev): Found you is gone: code → Pick → ID → lobby
  async function wallet() { const se = SESS(); if (!se) return; try { const r = await post(SOCIAL_URL, { action: 'wallet', token: se.token }); if (r && r.ok) { const was = F.w ? lvl(F.w.earned) : null; F.w = { coins: r.coins, earned: r.vera_earned != null ? r.vera_earned : r.earned != null ? r.earned : 0 }; if (was != null && lvl(F.w.earned) > was) F.lvPop = true;
      try { if (window.VCOZY && VCOZY.coinSet) VCOZY.coinSet(r); if (window.VCOZY && VCOZY.day1) VCOZY.day1.fromWallet(r); } catch (e) {} if (r.look && F.G) F.G.saved(r.look); if (CH_OK(r.look && r.look.char) && !F.newbie) { F.ch = r.look.char; LS.set('vin_char', F.ch); if (F.G) F.G.char(F.ch); } if (F.step === 'home') draw(); } } catch (e) {} }
  async function saveChar() { LS.set('vin_char', F.ch); const se = SESS(); if (!se) return; const look = Object.assign({}, F.G ? F.G.look() : {}, { char: F.ch });
    try { await post(SOCIAL_URL, { action: 'look', token: se.token, look }); if (F.G) F.G.saved(look); } catch (e) {} }
  async function share() { const h = F.home || {}, url = F.G ? F.G.url(F.user) : 'https://buildacountry.github.io/map/?cozy&hud&visit=' + encodeURIComponent(F.user), text = `I'm citizen № ${h.n || ''} of Vinland 🏡`;
    T('share_card_made', { k: 'id' }); if (navigator.share) { try { await navigator.share({ title: 'My Vinland citizen ID', text, url }); T('share_card_shared', { k: 'id' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copy(text + ' ' + url); const b = $('#vfShare'); if (b) b.lastChild.textContent = 'Copied'; }
  function play() { if (!F.G || F.leaving) return; F.lv0 = lvl(earned()); F.lvPop = false; if (F.rv) rvEnd(); const G = F.G, fade = el.querySelector('.fade'), done = () => { F.want = false; F.welcome = false; F.on = VF.on = false; clearInterval(F.ti); G.release(F.newbie && !!F.home); if (F.goT) { T('load_play', { ms: performance.now() - F.goT }); F.goT = 0; } };   // load_play: PLAY → walking
    if (!isRoom(F.step) || !G.roomOk()) { host.hidden = true; done(); return; }
    F.leaving = true; ui.style.pointerEvents = 'none'; ui.style.transition = 'opacity .3s'; ui.style.opacity = 0; G.leave();   // you walk out of the room …
    fade.style.transition = 'opacity .55s'; setTimeout(() => fade.classList.add('on'), 450);
    setTimeout(() => { done(); el.classList.add('live'); el.classList.remove('room'); setTimeout(() => { fade.style.transition = ''; fade.classList.remove('on'); setTimeout(() => { host.hidden = true; F.leaving = false; ui.style.opacity = ''; ui.style.pointerEvents = ''; }, 400); }, 250); }, 1100); }   // … and out of your front door
  VF.home = () => { if (!F.G || !SESS()) return; F.on = VF.on = true; host.hidden = false; F.G.hold(); F.newbie = false; F.home = F.G.login(); { const e0 = F.lv0; F.lv0 = lvl(earned()); if (e0 != null && F.lv0 > e0) F.lvPop = true; } wallet(); go('home'); F.ti = setInterval(tick, 400); };   // back to the home screen from the game

  // ---- the game is running: show the world behind ----
  function cam() { const s = F.step, G = F.G; if (!G) return;
    if (isRoom(s)) G.room(ROOM.src, ROOM.rug, s === 'home' ? 'mid' : 'left'); else { G.room(null); if (s === 'found' && F.home) G.cam('house'); else G.cam('town'); } }
  VF.attach = G => { F.G = G; G.hold(); if (F.step === 'load') { const n = F.next || 'home'; F.next = null; F.step = n; F.t = performance.now(); }   // loaded: straight into the lobby
    if (SESS() && (F.step === 'found' || F.step === 'home' || F.step === 'pick' || F.step === 'id')) F.home = G.login();
    if (F.step === 'pick' || F.step === 'id' || F.step === 'home') G.char(F.ch); draw(); cam(); };
  function tick() { if (!F.on) return; const G = F.G;
    if (G && G.panOn()) { host.style.visibility = 'hidden'; return; } host.style.visibility = '';
    if (F.step === 'found' && F.home && G) { const p = $('#vfPin'), s = G.screen(F.home.x, 9, F.home.z); if (p && s) { p.style.left = s[0] + 'px'; p.style.top = Math.max(60, s[1]) + 'px'; } }
    if (F.step === 'load') { if (ready()) { const n = F.next || 'home'; F.next = null; go(n); return; } const u = ui.querySelector('.ld u'), c = ui.querySelector('.ld .pc'), t = ui.querySelector('.ld small'); if (u) u.style.width = prog() + '%'; if (c) c.textContent = Math.round(prog()) + '%'; if (t) { const tp = TIPS[Math.floor(performance.now() / 3500) % TIPS.length]; if (t.textContent !== tp) t.textContent = tp; } return; }
    if (!ready()) { const u = ui.querySelector('.mini u'); if (u) u.style.width = prog() + '%'; const g = $('.gr'); if (g) g.textContent = 'Getting ready ' + Math.round(prog()) + '%'; }
    if (F.step === 'title') { const c = ui.querySelector('.cnt'); if (!c && citizens()) draw(); }
    if (isRoom(F.step) && G && !el.classList.contains('live') && live()) draw();
    if (F.want && F.step === 'home' && ready() && !F.leaving) play();
    if (F.step === 'home' && G && !F.rv) { const on = giftOn(), b = $('#vfGift'); if (on !== !!b) draw(); else if (b && G.giftAt) { const a = G.giftAt(); if (a) { const z = VUI.z || 1; b.style.left = a[0] / z + 'px'; b.style.top = a[1] / z + 'px'; b.style.width = b.style.height = 2 * a[2] / z + 'px'; } } }   // PLAY was tapped while the street was still getting ready
    if (F.step === 'home' && ready() && !F.pre && G && G.pre && performance.now() - F.t > 1200) { F.pre = true; G.pre(); }   // the lobby screens' page loads quietly, so they open at once
    if (F.step === 'home' && G && performance.now() - F.t > 1500) { const k = JSON.stringify([today(), G.coins(), G.vote && G.vote(), G.mail && G.mail()]); if (k !== F.hk) { F.hk = k; if (F.hk0) draw(); F.hk0 = 1; } } }
  F.ti = setInterval(tick, 400);
  addEventListener('vinui', () => draw());
  if (/[?&]grid\b/.test(location.search)) { const g = document.createElement('div'); g.className = 'lgrid'; const E = 'calc(var(--e) + var(--s%))';   // margins (pink bands) and the 8 px rows grid
    g.innerHTML = `<i style="left:0;top:0;bottom:0;width:${E.replace('%', 'l')}"></i><i style="right:0;top:0;bottom:0;width:${E.replace('%', 'r')}"></i><i style="left:0;right:0;top:0;height:${E.replace('%', 't')}"></i><i style="left:0;right:0;bottom:0;height:${E.replace('%', 'b')}"></i>`
      + `<b style="left:${E.replace('%', 'l')};right:${E.replace('%', 'r')};top:${E.replace('%', 't')};bottom:${E.replace('%', 'b')};background:repeating-linear-gradient(transparent 0 calc(var(--g) - 1px), rgba(60,120,232,.18) calc(var(--g) - 1px) var(--g))"></b>`
      + `<b style="left:${E.replace('%', 'l')};right:${E.replace('%', 'r')};top:${E.replace('%', 't')};height:var(--row);border-color:rgba(60,120,232,.9)"></b>`; el.appendChild(g); }
  draw();
})();
