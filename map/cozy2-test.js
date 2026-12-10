// COZY VINLAND (27 Nov, Dev OK'd): /map/?cozy
// The map builds the whole country from the live sheet as always. This file then copies what it built (every home, shop,
// fence, tree, road and the plaza) and draws it in the cozy low-poly style on its own screen: flat colours, soft light,
// day and night by the clock, glowing windows. The country is cut into 128 m squares; only the squares near you are built,
// each one as a handful of merged meshes, so a phone draws ~20-60 things a frame instead of ~1,200.
// The layout is never touched: positions, shapes and colours come straight from the map.
(async () => {
if (window.VCOZY) return;
const CZ = window.VCOZY = { phase: 'start' }; if (!window.VUI) { const st = document.documentElement.style; st.setProperty('--uiz', 1); Object.entries({ e: 16, g1: 4, g: 8, g3: 12, g2: 16, g5: 24, row: 44, pie: 86, arcb: 38, rc: 18 }).forEach(([n, v]) => { st.setProperty('--' + n, v + 'px'); st.setProperty('--' + n + 'v', v + 'px'); }); ['top', 'right', 'bottom', 'left'].forEach(d => st.setProperty('--s' + d[0], `env(safe-area-inset-${d}, 0px)`)); }   // layout vars when the front screens are off (&nofront)
const afterStart = ms => new Promise(ok => { const w = () => CZ.phase === 'running' ? setTimeout(ok, ms) : setTimeout(w, 400); w(); });   // 4 Dec: nice-to-have things (farm animals) load after you can already walk
const T = THREE, wait = ms => new Promise(r => setTimeout(r, ms));
// 8 Dec (Dev: taps felt slow while the world loads): building gives the phone back between pieces, and waits while a finger is on the screen
const touching = () => window.__vfDown || performance.now() - (window.__vfUp || -1e9) < 250;
CZ.Y = async () => { await (window.scheduler && scheduler.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0))); let n = 0; while (touching() && n++ < 40) await wait(50); };
const QS = new URLSearchParams(location.search);
// 1 Dec (Dev's UI plan, step A): first visit, welcome home, the 3-step guide. LS0 reads this phone's saved things before LS exists.
const LS0 = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const SESS = () => { try { const v = JSON.parse(localStorage.getItem('vin_session') || 'null'); return v && v.token && v.user && (!v.exp || new Date(v.exp) > new Date()) ? v : null; } catch (e) { return null; } };   // 1 Dec (Dev: 'anyone can use anyone's name'): YOU = the real login only
const FIRSTV = !LS0('vin_seen'), VISIT = (QS.get('visit') || '').replace(/^@/, '').toLowerCase();

// ---------- 0. a screen of our own on top of the map ----------
const css = document.createElement('style'); css.textContent = `
#cozy { position: fixed; inset: 0; z-index: 200; background: #b6d8ef; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; font: 600 15px/1.3 Poppins, system-ui, sans-serif; color: #fff; }
#cozy canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#cozy .chip { position: absolute; z-index: 3; background: rgba(20,26,44,.72); color: #fff; border-radius: 14px; padding: 6px 12px; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
#cozy { --cr: rgba(251,246,236,.96); --ink: #2B2420; --gold: #FFC446; --goldD: #D9961C; --sh: 0 2px 8px rgba(43,36,32,.22); --t: env(safe-area-inset-top); --l: env(safe-area-inset-left); --r: env(safe-area-inset-right); --b: env(safe-area-inset-bottom); }
#cozy .pill { position: absolute; z-index: 3; display: flex; align-items: center; gap: 8px; height: 40px; box-sizing: border-box; padding: 0 14px; border: 0; border-radius: 999px; background: var(--cr); color: var(--ink); box-shadow: var(--sh); font: 700 14px Poppins, system-ui, sans-serif; white-space: nowrap; }
#czMe { top: calc(12px + var(--t)); left: calc(16px + var(--l)); padding-left: 5px !important; cursor: pointer; max-width: 40vw; }
@media (orientation: portrait) { #czMe { max-width: calc(100vw - 140px); } }
#czMe .av { flex: none; width: 30px; height: 30px; border-radius: 50%; background: #2e9c8a; color: #fff; display: grid; place-items: center; }
#czMe span:last-of-type { overflow: hidden; text-overflow: ellipsis; }
#czClock { top: calc(12px + var(--t)); left: 50%; transform: translateX(-50%); }
#czMap { position: absolute; z-index: 3; top: calc(12px + var(--t)); right: calc(16px + var(--r)); width: 92px; height: 92px; pointer-events: none; }
#czMapC { width: 100%; height: 100%; border-radius: 50%; display: block; background: #dde6c4; box-shadow: var(--sh), 0 0 0 3px rgba(251,246,236,.96); }
#czN { position: absolute; left: 0; top: 0; width: 18px; height: 18px; border-radius: 50%; background: var(--ink); color: #FBF6EC; font: 700 10px/18px Poppins, system-ui, sans-serif; text-align: center; }
#czWhere { position: absolute; right: 0; top: calc(100% + 9px); max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: var(--cr); color: var(--ink); border-radius: 999px; padding: 2px 10px; font: 700 12px/1.5 Poppins, system-ui, sans-serif; box-shadow: var(--sh); }
#czWhere:empty { display: none; }
#czToday { position: absolute; z-index: 3; top: calc(64px + var(--t)); left: calc(16px + var(--l)); width: 214px; box-sizing: border-box; background: var(--cr); color: var(--ink); border-radius: 16px; box-shadow: var(--sh); padding: 2px 12px 10px; }
#czTodayH { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; cursor: pointer; font: 800 14px Poppins, system-ui, sans-serif; }
#czTodayH small { margin-left: auto; font-weight: 600; font-size: 12px; opacity: .65; }
#czTodayH i { font-style: normal; font-size: 12px; transition: transform .2s; }
#czToday.fold { padding-bottom: 2px; } #czToday.fold ol { display: none; } #czToday.fold #czTodayH i { transform: rotate(-90deg); }
#czTasks { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
#czTasks li { cursor: pointer; display: flex; gap: 8px; align-items: center; font: 600 13px/1.25 Poppins, system-ui, sans-serif; }
#czTasks li::before { content: ''; flex: none; width: 17px; height: 17px; box-sizing: border-box; border-radius: 50%; border: 2px solid #b9ad97; }
#czTasks li.ok { opacity: .6; } #czTasks li.ok span { text-decoration: line-through; }
#czTasks li.ok::before { border: 0; background: #2e9c8a url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/12px no-repeat; }
#czTasks li.new::before { animation: czPop .5s ease-out; } @keyframes czPop { 0% { transform: scale(.3); } 60% { transform: scale(1.35); } 100% { transform: scale(1); } }
#czFps { bottom: calc(4px + var(--b)); left: 50%; transform: translateX(-50%); font-size: 10px; padding: 1px 8px !important; opacity: .7; white-space: nowrap; }
#czStick { position: absolute; left: calc(40px + var(--l)); bottom: calc(26px + var(--b)); width: 112px; height: 112px; box-sizing: border-box; border-radius: 50%; background: rgba(43,36,32,.22); border: 3px solid rgba(251,246,236,.9); z-index: 3; touch-action: none; }
#czKnob { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: rgba(251,246,236,.95); box-shadow: 0 2px 6px rgba(43,36,32,.3); }
#cozy:not(.touch) #czStick { display: none; } #czStick { opacity: .6; transition: opacity .15s; } #czStick.on { opacity: 1; } #cozy.touch #czKeys, #cozy.touch kbd { display: none; }
#czKeys { left: calc(16px + var(--l)); bottom: calc(22px + var(--b)); height: 32px !important; font-size: 12px !important; font-weight: 600 !important; }
#cozy .rb { position: absolute; z-index: 3; width: 50px; height: 50px; padding: 0; border: 0; border-radius: 50%; background: var(--cr); color: var(--ink); box-shadow: var(--sh); display: grid; place-items: center; cursor: pointer; }
#cozy .rb[aria-pressed=true] { background: var(--gold); box-shadow: 0 3px 0 var(--goldD); }
#cozy .rb[hidden] { display: none; }
#czRun { right: calc(128px + var(--r)); bottom: calc(26px + var(--b)); } #czJump { right: calc(196px + var(--r)); bottom: calc(26px + var(--b)); }
@media (max-height: 500px) { #czTasks li.ok { display: none; } #czTasks li:nth-child(n+5) { display: none; } } #czCarB { right: calc(120px + var(--r)); bottom: calc(98px + var(--b)); } #czPhoto { right: calc(42px + var(--r)); bottom: calc(124px + var(--b)); }
#czAct { position: absolute; z-index: 3; right: calc(26px + var(--r)); bottom: calc(22px + var(--b)); width: 88px; height: 88px; padding: 0; border: 0; border-radius: 50%; background: var(--gold); color: var(--ink); box-shadow: 0 5px 0 var(--goldD), 0 0 0 6px rgba(255,196,70,.35); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; cursor: pointer; font: 800 17px/1.1 Poppins, system-ui, sans-serif; }
#czAct small { font: 600 10px/1.2 Poppins, system-ui, sans-serif; max-width: 74px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #czAct small:empty { display: none; }
#czAct:active, #cozy .rb:active, #czMe:active { transform: translateY(2px); }
#cozy kbd { position: absolute; top: -3px; right: -3px; min-width: 18px; height: 18px; box-sizing: border-box; padding: 0 4px; border-radius: 6px; background: var(--ink); color: #FBF6EC; font: 700 10px/18px Poppins, system-ui, sans-serif; text-align: center; }
#czMe kbd { position: static; margin-left: 2px; }
#czMenu { position: absolute; inset: 0; z-index: 6; display: flex; background: rgba(43,36,32,.35); color: var(--ink); }
#czMenu[hidden] { display: none; }
#czMenu .sh { width: min(340px, 88vw); height: 100%; overflow-y: auto; box-sizing: border-box; padding: calc(12px + var(--t)) 16px calc(16px + var(--b)) calc(16px + var(--l)); background: #FBF6EC; box-shadow: 4px 0 16px rgba(43,36,32,.25); }
#czMenu .mh { display: flex; align-items: center; justify-content: space-between; font: 800 18px Poppins, system-ui, sans-serif; }
#czMenu .x { width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgba(43,36,32,.08); color: var(--ink); font: 700 16px Poppins, system-ui, sans-serif; cursor: pointer; }
#czMenu h3 { margin: 14px 0 6px; font: 700 11px Poppins, system-ui, sans-serif; text-transform: uppercase; letter-spacing: .07em; opacity: .6; }
#czFind { display: flex; gap: 6px; margin: 0; }
#czFind input { flex: 1; min-width: 0; height: 42px; box-sizing: border-box; border: 2px solid #e2d8c4; border-radius: 12px; padding: 0 12px; background: #fff; color: var(--ink); font: 600 15px Poppins, system-ui, sans-serif; }
#czFind button { height: 42px; padding: 0 16px; border: 0; border-radius: 12px; background: var(--gold); box-shadow: 0 3px 0 var(--goldD); color: var(--ink); font: 800 15px Poppins, system-ui, sans-serif; cursor: pointer; }
#czFindMsg { display: block; margin-top: 6px; min-height: 1em; font: 600 12px/1.4 Poppins, system-ui, sans-serif; opacity: .8; }
#czBus { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#czBus button, #czTimes button { min-height: 40px; border: 0; border-radius: 12px; background: #fff; color: var(--ink); box-shadow: 0 1px 3px rgba(43,36,32,.18); font: 700 13px/1.2 Poppins, system-ui, sans-serif; cursor: pointer; text-align: left; padding: 6px 10px; }
#czTimes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } #czTimes button { text-align: center; padding: 6px 2px; }
#czTimes button[aria-pressed=true] { background: var(--gold); box-shadow: 0 2px 0 var(--goldD); }
#czFade { position: absolute; inset: 0; z-index: 7; background: #FBF6EC; opacity: 0; pointer-events: none; transition: opacity .35s; } #czFade.on { opacity: 1; }
#czFlash { position: absolute; inset: 0; z-index: 7; background: #fff; opacity: 0; pointer-events: none; transition: opacity .5s; } #czFlash.on { opacity: .85; transition: none; }
#czTurn { left: 50%; bottom: calc(160px + var(--b)); transform: translateX(-50%); transition: opacity .4s; } #czTurn.off { opacity: 0; pointer-events: none; }
@media (orientation: portrait) { #czClock { top: calc(60px + var(--t)); left: calc(16px + var(--l)); transform: none; height: 32px; padding: 0 10px; font-size: 12px; } #czToday { top: calc(100px + var(--t)); width: 200px; } #czMap { width: 80px; height: 80px; } }
@media (max-height: 360px) and (orientation: landscape) { #czToday { width: 200px; } #czTasks { gap: 5px; } #czTasks li { font-size: 12px; } #czStick { width: 100px; height: 100px; bottom: calc(14px + var(--b)); } }
@media (prefers-reduced-motion: reduce) { #czFade, #czFlash, #czTurn, #czTodayH i { transition: none; } #czTasks li.new::before { animation: none; } }
#czLoad { position: absolute; inset: 0; z-index: 9; background: #135ea2 url(load-tall.jpg) center bottom/100% auto no-repeat; color: #2B2420; text-align: center; transition: opacity .4s; font-family: Poppins, system-ui, sans-serif; }   /* 1 Dec: Dev's loading pictures (citizens on the hill) */
@media (orientation: landscape) { #czLoad { background: #135ea2 url(load-wide.jpg) center/cover; } }
#czLoad .lc { position: absolute; left: 0; right: 0; top: 9vh; } #czLoad .lh { display: none; }
#czLoad b { display: block; font: 700 40px Fredoka, Poppins, system-ui, sans-serif; letter-spacing: .01em; color: #fff; text-shadow: 0 3px 12px rgba(20,40,80,.45); } #czLoad .ls { display: block; margin-top: 4px; font-size: 14px; font-weight: 600; color: #fff; text-shadow: 0 2px 8px rgba(20,40,80,.5); }
#czLoad .lbx { position: absolute; left: 50%; right: auto; top: auto; bottom: 7vh; transform: translateX(-50%); width: min(340px, 86vw); background: rgba(251,246,236,.93); border-radius: 20px; padding: 14px 16px; box-shadow: 0 8px 24px rgba(0,0,0,.18); }
#czLoad .lb { height: 10px; margin: 0 0 8px; border-radius: 99px; background: #efe6d2; box-shadow: inset 0 1px 2px rgba(43,36,32,.15); overflow: hidden; } #czLoad .lb i { display: block; height: 100%; width: 8%; border-radius: 99px; background: #FFC446; transition: width .6s ease; }
#czLoad small { display: block; font: 600 13px Fredoka, Poppins, sans-serif; opacity: .7; } #czLoad .lt { margin-top: 10px; min-height: 2.8em; padding: 10px 12px; border-radius: 14px; background: #fff; font-size: 13.5px; font-weight: 600; line-height: 1.4; transition: opacity .3s; }
@media (prefers-reduced-motion: reduce) { #czLoad { transition: none; } }`;
document.head.appendChild(css);
const VI = window.VICONS;   // 9 Dec (Dev): every game icon lives in map/icons.js (one file to swap for branding)
const root = document.createElement('div'); root.id = 'cozy';
const SVG = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const IC = { jump: SVG(VI.hud.jump), menu: SVG(VI.hud.menu), run: SVG(VI.hud.run), car: SVG(VI.hud.car),
  walk: SVG(VI.hud.walk), cam: SVG(VI.hud.cam), home: SVG(VI.hud.home) };
root.innerHTML = `<div id="czLoad"><div class="lc"><div class="lh" aria-hidden="true">🏡</div><b>Life in Vinland</b><span class="ls">A country built by its followers</span></div><div class="lc lbx"><div class="lb"><i id="czLb"></i></div><small id="czLt">Unpacking the country…</small><div class="lt" id="czLtip"></div></div></div>
<button class="pill" id="czMe" type="button" aria-label="Menu"><span class="av">${IC.menu}</span><span id="czMeName">Find your home</span><kbd>M</kbd></button>
<div class="pill" id="czClock"><span id="czIco">☀️</span><span id="czCt">…</span></div>
<div id="czMap" aria-hidden="true"><canvas id="czMapC"></canvas><b id="czN">N</b><span id="czWhere"></span></div>
<div id="czToday"><button type="button" id="czTodayH" aria-expanded="true"><span><b id="czTodayU">Visitor</b></span><small id="czTodayN"></small><i aria-hidden="true">▾</i></button><ol id="czTasks"></ol></div>
<div class="chip" id="czFps">…</div><div id="czStick"><div id="czKnob"></div></div><div class="pill" id="czKeys">WASD walk · drag to look</div>
<button class="rb" id="czJump" type="button" aria-label="Jump">${IC.jump}<kbd>␣</kbd></button><button class="rb" id="czRun" type="button" aria-pressed="false" aria-label="Run">${IC.run}<kbd>⇧</kbd></button>
<button class="rb" id="czCarB" type="button" aria-pressed="false" aria-label="Call my car">${IC.car}<kbd>C</kbd></button>
<button class="rb" id="czPhoto" type="button" aria-label="Take a photo">${IC.cam}<kbd>P</kbd></button>
<button id="czAct" type="button"><span id="czActJ" aria-hidden="true">${IC.jump}</span><span id="czActI" aria-hidden="true"></span><b id="czActL">Wave</b><small id="czActS"></small><kbd>E</kbd></button>
<div class="pill off" id="czTurn" aria-live="polite">Turn your phone sideways to play</div>
<div id="czMenu" hidden><div class="sh" role="dialog" aria-modal="true" aria-label="Menu">
  <div class="grab" aria-hidden="true"></div><div class="mh"><a class="lobby" href="${/[?&]lt\b/.test(location.search) ? '../lobby-test/' : '../'}" aria-label="Back to the lobby">‹ Lobby</a>Life in Vinland<button type="button" class="x" id="czMenuX" aria-label="Close menu">✕</button></div>
  <section data-p="me"><h3>Your home</h3><div id="czMeCard"></div><button type="button" id="czLogin" class="big">🔑 Log in with Instagram</button><button type="button" id="czGoHome" class="big2">🏡 Go to my home</button><button type="button" id="czShare" class="big2">📤 Share my home</button><button type="button" id="czDream" class="big">🎨 Style my home</button></section>
  <section data-p="go"><h3 id="czFindT">Find a home</h3>
  <form id="czFind" autocomplete="off"><input id="czFindI" aria-labelledby="czFindT" placeholder="Instagram name" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="submit">Go</button></form>
  <small id="czFindMsg"></small>
  <h3>Free bus to</h3><div id="czBus"></div></section>
  <section data-p="set"><h3>Time of day</h3>
  <div id="czTimes" role="group" aria-label="Time of day"><button type="button" data-h="live" aria-pressed="true">Live</button><button type="button" data-h="12" aria-pressed="false">Noon</button><button type="button" data-h="17.4" aria-pressed="false">Sunset</button><button type="button" data-h="21" aria-pressed="false">Night</button></div></section>
</div></div><div id="czFade"></div><div id="czFlash"></div>`;
if (!window.VLEVELS) await new Promise(ok => { const sc = document.createElement('script'); sc.src = 'levels.js?v=9dece'; sc.onload = sc.onerror = ok; document.head.appendChild(sc); });   /* 9 Dec (Dev, STEP 1): the level + unlock table, shared with the lobby */
document.body.appendChild(root); { const cv = document.getElementById('czCover'); if (cv) cv.remove(); } /* 28 Nov: one loading screen only */
{ const L = document.getElementById('labels'); if (L) L.remove(); }   /* 9 Dec (Dev: lag): the map's ~8,000 name tags are never shown in the game: off the page, so the browser stops laying them out */
const $ = id => document.getElementById(id), lt0 = $('czLt');
if (!/[?&](fps|debug)\b/.test(location.search)) $('czFps').style.display = 'none';   // 4 Dec: the fps line is for us (?fps), not for players
const LTIPS = ['Every home here belongs to a real follower of @buildacountry.', 'On a phone, tap anywhere on the ground to walk there.', 'Walk up to a bench and the big button turns into Sit.', 'Wave to citizens. Some of them wave back.', 'Comment HOME on our latest reel to get your own home.', 'Free buses go everywhere: open the menu.'];
// 7 Dec (Dev): the card turns between a follower fact, a gameplay tip and the current vote
const LFACT = [(() => { try { const t = localStorage.getItem('vin_citizens') || '', n = (t.match(/,active\b/gi) || []).length; return n > 100 ? n.toLocaleString('en-IN') + ' followers already live in Vinland. Every home is a real person.' : ''; } catch (e) { return ''; } })() || LTIPS[0]], LVOTE = [];
let ltI = Math.floor(Math.random() * LTIPS.length), ltK = 0; const ltTip = () => { const e = $('czLtip'); if (!e) return; const k = ltK++ % 3, t = k === 0 ? LFACT[0] : k === 2 && LVOTE[0] ? LVOTE[0] : LTIPS[1 + ltI++ % (LTIPS.length - 1)]; e.style.opacity = 0; setTimeout(() => { e.textContent = t; e.style.opacity = 1; }, 250); };
{ const e = $('czLtip'); if (e) e.textContent = LFACT[0]; ltK = 1; } const ltTimer = setInterval(ltTip, 3800);
const LOADP = { 'Unpacking the country…': 30, 'Planting the trees…': 45, 'Waking up the citizens…': 62, 'Building your street…': 80 };
let ltW = 30, ltCap = 44; const ltSet = w => { ltW = w; const b = $('czLb'); if (b) b.style.width = w.toFixed(1) + '%'; }; ltSet(30);
setInterval(() => { if (ltW < ltCap) ltSet(ltW + (ltCap - ltW) * 0.06); }, 200);   // 7 Dec (Dev: "a nice loading screen with progress"): the bar creeps between steps, never stands still
if (window.__czResume && lt0) lt0.textContent = 'Back to your street…';   // 8 Dec (Dev): back from the 3D map
const lt = { set textContent(t) { lt0.textContent = window.__czResume ? 'Back to your street…' : t; if (LOADP[t]) { ltSet(Math.max(ltW, LOADP[t])); const nx = Object.values(LOADP).find(v => v > LOADP[t]); ltCap = (nx || 99) - 1; } } };   // 1 Dec: the loading steps move a real bar

// ---------- 1. wait until the map has built everything (homes, street life, downtown, looks) ----------
const t0 = performance.now();
while (!(LIFE.on || performance.now() - t0 > 9000)) await wait(250);
await wait(window.__czGame ? 150 : 1200);   // 7 Dec: the game test link doesn't wait for map frames (the map no longer draws there)
try { if (window.VIN_CITY && VIN_CITY.buildKit) VIN_CITY.buildKit(0); } catch (e) { console.warn('cozy: new city kit', e); }
try { if (window.VIN_CITY && VIN_CITY.buildHall) await VIN_CITY.buildHall(0); } catch (e) { console.warn('cozy: city hall', e); }   // 4 Dec: the cozy City Hall joins the map before we copy it   // 1 Dec: the New City's buildings (cozy kit, near version) join the map before we copy it
const skip = new Set();   // things the game does not draw: walkers, moving and parked cars, scooters, buses, the train, the ferry
try { const wb = walkers.batches || {}; Object.values(wb).forEach(list => (list || []).forEach(x => skip.add(x.im || x))); } catch (e) {}
try { LIFE.cars.forEach(c => (c.meshes || []).forEach(m => { skip.add(m); if (m.parent) skip.add(m.parent); })); ['carHatch', 'carSedan', 'carSUV', 'carTaxi', 'carVan', 'carPickup', 'carSports', 'scooter', 'autoRickshaw'].forEach(k => LIFE.inst && LIFE.inst[k] && skip.add(LIFE.inst[k])); } catch (e) {}
try { TRANSIT.list.forEach(l => l.cars.forEach(c => skip.add(c.m))); } catch (e) {}
try { peopleObjs.forEach(x => skip.add(x.im || x)); } catch (e) {}   // shop owners, staff, police: Kenney citizens take their places (section 6d)
const hidW = []; skip.forEach(o => { if (o && o.isObject3D && o.visible) { o.visible = false; hidW.push(o); } });   // 27 Nov: the game does not draw these, so they are not walls either (a bus waiting at the Market stop when the game loaded left an invisible wall on the pavement)
try { const t0 = performance.now(); await buildWalkGrid({ step: 0.85, slopes: true, yld: CZ.Y }); console.log('cozy: walk grid ' + Math.round(performance.now() - t0) + ' ms'); } catch (e) { console.warn('cozy: walk grid', e); }   // the map's own "where can you walk" rule, built before we take its meshes away. 27 Nov: plus grid2 for walking, where bridge ramps, pier decks and canal bridges (up to 0.85 m) are not walls
hidW.forEach(o => { o.visible = true; });
let forestFree = null, ranchFree = null, FARMA = null;   // FARMA: the real animated farm animals once they load (29 Nov)   // 28 Nov: Vinland Forest (6i) has its own walking rule, outside the built land
const G2 = WALK.grid2, blocked2 = (x, z) => { if (window.VIN_CITY && VIN_CITY.free && VIN_CITY.free(x, z)) return false; if (x < BUILT.x0 || x > BUILT.x1 || z < COAST.shore + 6 || z > BUILT.z1) return !((forestFree && forestFree(x, z)) || (ranchFree && ranchFree(x, z)) || (window.VIN_CITY && VIN_CITY.free && VIN_CITY.free(x, z))); if (!G2) return blockedAt(x, z); const i = Math.floor((x - WG.x0) / WG.s), j = Math.floor((z - WG.z0) / WG.s); return i < 0 || j < 0 || i >= WG.w || j >= WG.h || G2[j * WG.w + i] === 1; };
// 1 Dec (Dev: "I can't come out of my villa"): the villa's name sign sits across the front path, so with a long @name it closed the only way out
// of the front garden. Open a walking lane on the garden path (villa lots only; mansions and custom villas have their own gates).
try { if (G2) (homes || []).filter(h => h.villa && LOTS[h.villa] && !LOTS[h.villa].mansion).forEach(h => { const L = LOTS[h.villa], c = Math.cos(L.ry || 0), sn = Math.sin(L.ry || 0);
  for (const [x0, x1, z0, z1] of [[-4.0, -1.0, 6, 14.5], [13.6, 18.0, 9, 14.5]]) for (let lx = x0; lx <= x1; lx += WG.s * 0.5) for (let lz = z0; lz <= z1; lz += WG.s * 0.5) { const x = L.x + lx * c + lz * sn, z = L.z - lx * sn + lz * c, i = Math.floor((x - WG.x0) / WG.s), j = Math.floor((z - WG.z0) / WG.s); if (i >= 0 && j >= 0 && i < WG.w && j < WG.h) G2[j * WG.w + i] = 0; } }); } catch (e) { console.warn('cozy: villa lanes', e); }
const walkFree = (x, z) => !blocked2(x - RAD, z - RAD) && !blocked2(x + RAD, z - RAD) && !blocked2(x - RAD, z + RAD) && !blocked2(x + RAD, z + RAD) && !blocked2(x, z);   // you (the player) walk by grid2; trees, flowers and walkers keep the old grid   // the map's own "where can you walk" rule, built before we take its meshes away
renderer.render = () => {};   // the map stops drawing: everything below is drawn by the cozy screen
renderer.domElement.style.visibility = 'hidden';
lt.textContent = 'Planting the trees…';
await wait(30);

// test link ?cozy&far (27 Nov): see far, a game camera that looks ahead (landscape) and the map-walk fixes. Normal players keep the old game until Dev says OK.
const FARV = /[?&]far(=|&|$)/.test(location.search) || !PHONE;   // far view + look-ahead camera: laptops for everyone (Dev, 27 Nov), phones only on the test link (?far) until tested sideways
// ---------- 2. copy the map: each shape once, each place it stands, cut into squares ----------
const TILE = 128, KOFF = 1000, kOf = (ix, iz) => (ix + KOFF) * 10000 + (iz + KOFF), tkey = (x, z) => kOf(Math.floor(x / TILE), Math.floor(z / TILE)), kX = k => Math.floor(k / 10000) - KOFF, kZ = k => k % 10000 - KOFF;   // square numbers are always positive
const B_MAIN = 0, B_MAIND = 1, B_GLASS = 2, B_WARM = 3, B_LAMP = 4, B_WATER = 5, B_TEX = 16;
const GLASS = 0x3f5866, WARM = 0xf0c36a, LAMPS = new Set([0xf6d27a, 0xffd98a]), WATERS = new Set([0x3fa3c4, 0x4aa3cf, 0x3a8fc2, 0x2f7db3, 0x7fd0de, 0x3f9cc2, 0x4ab3dc, 0x5fb3c8]);   // 27 Nov: canal + pools (kept their colour), river + lake (3 depths), sea, beach pools, tanks: all water now (it moves, and you can't walk on it)
const REMAP = { 0x5ab4d0: 0x3fa3c4, 0x86ab5c: 0x8fc25a, 0x76a052: 0x84b74f, 0x93b865: 0x9ccb63, 0x3f6f3a: 0x3f7a45, 0x45474d: 0x55585f };
const shapes = [], shapeOf = new Map(), textures = [], texOf = new Map();
const pS = [], pB = [], pC = [], pM = [];   // each place: shape, bucket, colour, and where it stands (12 numbers); packed into typed arrays below
const chimTops = [];   // the real top of every chimney, found in the copied shapes (the small highest part of a home's stone-coloured piece)
function chimOf(S) { if (S.chim !== undefined) return S.chim; let my = -1e9; for (let i = 0; i < S.n; i++) my = Math.max(my, S.P[i * 3 + 1]);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < S.n; i++) if (S.P[i * 3 + 1] > my - 0.02) { x0 = Math.min(x0, S.P[i * 3]); x1 = Math.max(x1, S.P[i * 3]); z0 = Math.min(z0, S.P[i * 3 + 2]); z1 = Math.max(z1, S.P[i * 3 + 2]); n++; }
  return (S.chim = n && x1 - x0 < 1.2 && z1 - z0 < 1.2 && my > 6 ? [(x0 + x1) / 2, my, (z0 + z1) / 2] : null); }
const addPlace = (sid, b, rgb, e) => { if (rgb === 0xd9c49a && b === B_MAIN) { const c = chimOf(shapes[sid]); if (c) chimTops.push(e[0] * c[0] + e[4] * c[1] + e[8] * c[2] + e[12], e[1] * c[0] + e[5] * c[1] + e[9] * c[2] + e[13] + 0.1, e[2] * c[0] + e[6] * c[1] + e[10] * c[2] + e[14]); } pS.push(sid); pB.push(b); pC.push(rgb); pM.push(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], e[12], e[13], e[14]); };
const chunks = new Map();   // tile -> list of world-space pieces {b, P(Float32), C(Uint8 sRGB), U}
const huge = [];   // giant triangles (ground, sea): drawn always
const hex = c => (Math.round(c.r * 255) << 16) | (Math.round(c.g * 255) << 8) | Math.round(c.b * 255);
const bucketOf = (rgb, m) => m.map ? B_TEX + texId(m) : rgb === GLASS ? B_GLASS : rgb === WARM ? B_WARM : LAMPS.has(rgb) ? B_LAMP : WATERS.has(rgb) ? B_WATER : m.side === T.DoubleSide ? B_MAIND : B_MAIN;
function texId(m) { const k = m.map.uuid + (m.transparent ? 't' : '') + (m.type === 'MeshBasicMaterial' ? 'b' : '') + (m.side === T.DoubleSide ? 'd' : '') + (m.userData.cutout ? 'c' : ''); if (texOf.has(k)) return texOf.get(k);
  const id = textures.length; textures.push({ image: m.map.image, flipY: m.map.flipY, wrapS: m.map.wrapS, wrapT: m.map.wrapT, repeat: m.map.repeat.clone(), offset: m.map.offset.clone(), tr: m.transparent, op: m.opacity, basic: m.type === 'MeshBasicMaterial', ds: m.side === T.DoubleSide, cut: !!m.userData.cutout }); texOf.set(k, id); return id; }
function shapeId(g, gi, start, count, withUv) { const k = g.uuid + ':' + gi + ':' + (withUv ? 1 : 0); if (shapeOf.has(k)) return shapeOf.get(k);
  const pos = g.attributes.position, idx = g.index, col = g.attributes.color, uv = g.attributes.uv, P = new Float32Array(count * 3), C = col ? new Uint8Array(count * 3) : null, U = withUv && uv ? new Float32Array(count * 2) : null; const cs = colScale(col);
  for (let i = 0; i < count; i++) { const v = idx ? idx.getX(start + i) : start + i; P[i * 3] = pos.getX(v); P[i * 3 + 1] = pos.getY(v); P[i * 3 + 2] = pos.getZ(v);
    if (C) { C[i * 3] = Math.round(Math.min(1, col.getX(v) * cs) * 255); C[i * 3 + 1] = Math.round(Math.min(1, col.getY(v) * cs) * 255); C[i * 3 + 2] = Math.round(Math.min(1, col.getZ(v) * cs) * 255); }
    if (U) { U[i * 2] = uv.getX(v); U[i * 2 + 1] = uv.getY(v); } }
  let r2 = 0; for (let i = 0; i < count; i++) r2 = Math.max(r2, P[i * 3] ** 2 + P[i * 3 + 1] ** 2 + P[i * 3 + 2] ** 2);
  const id = shapes.length; shapes.push({ P, C, U, n: count, r: Math.sqrt(r2) }); shapeOf.set(k, id); return id; }
const V = new T.Vector3(), CEN = new T.Vector3(), M4 = new T.Matrix4(), CL = new T.Color();
const colScale = a => !a ? 1 : a.normalized ? (a.array instanceof Uint8Array || a.array instanceof Uint8ClampedArray ? 1 / 255 : a.array instanceof Uint16Array ? 1 / 65535 : a.array instanceof Int8Array ? 1 / 127 : 1) : 1;   // colours stored as small whole numbers (0-255) are read as 0-1
function worldPieces(g, start, count, mw, rgb, b, withUv) {   // a mesh that covers a big area: its triangles go to the squares they sit in
  const pos = g.attributes.position, idx = g.index, col = g.attributes.color, uv = g.attributes.uv, n = count / 3; const cs = colScale(col);
  const P = new Float32Array(count * 3); for (let i = 0; i < count; i++) { const v = idx ? idx.getX(start + i) : start + i; V.fromBufferAttribute(pos, v).applyMatrix4(mw); P[i * 3] = V.x; P[i * 3 + 1] = V.y; P[i * 3 + 2] = V.z; }
  const byTile = new Map();
  for (let t = 0; t < n; t++) { const o = t * 9; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < 3; j++) { x0 = Math.min(x0, P[o + j * 3]); x1 = Math.max(x1, P[o + j * 3]); z0 = Math.min(z0, P[o + j * 3 + 2]); z1 = Math.max(z1, P[o + j * 3 + 2]); }
    const k = (x1 - x0 > 260 || z1 - z0 > 260) ? 'huge' : tkey((x0 + x1) / 2, (z0 + z1) / 2); (byTile.get(k) || byTile.set(k, []).get(k)).push(t); }
  for (const [k, list] of byTile) { const m = list.length * 3, Pp = new Float32Array(m * 3), Cc = new Uint8Array(m * 3), Uu = withUv && uv ? new Float32Array(m * 2) : null;
    const r = (rgb >> 16 & 255) / 255, gg = (rgb >> 8 & 255) / 255, bb = (rgb & 255) / 255;
    list.forEach((t, q) => { for (let j = 0; j < 3; j++) { const s = t * 3 + j, d = q * 3 + j, v = idx ? idx.getX(start + s) : start + s; Pp[d * 3] = P[s * 3]; Pp[d * 3 + 1] = P[s * 3 + 1]; Pp[d * 3 + 2] = P[s * 3 + 2];
      const cr = col ? col.getX(v) * cs : 1, cg = col ? col.getY(v) * cs : 1, cb = col ? col.getZ(v) * cs : 1; Cc[d * 3] = Math.round(Math.min(1, r * cr) * 255); Cc[d * 3 + 1] = Math.round(Math.min(1, gg * cg) * 255); Cc[d * 3 + 2] = Math.round(Math.min(1, bb * cb) * 255);
      if (Uu) { Uu[d * 2] = uv.getX(v); Uu[d * 2 + 1] = uv.getY(v); } } });
    const piece = { b, P: Pp, C: Cc, U: Uu }; if (k === 'huge') huge.push(piece); else (chunks.get(k) || chunks.set(k, []).get(k)).push(piece); }
}
scene.updateMatrixWorld(true);
const keep = [];
scene.traverseVisible(o => { if (skip.has(o)) return; let p = o.parent; while (p) { if (skip.has(p)) return; p = p.parent; } keep.push(o); });
const instTag = new Map(), homePl = new Map();   /* 28 Nov: which copied places are which home (Dream Home hides the old house) */
try { FX.reg.forEach((e, key) => { if (key[0] === 'h') e.inst.forEach(([im, j]) => (instTag.get(im) || instTag.set(im, new Map()).get(im)).set(j, key)); }); } catch (e) {}
let yT = performance.now(); for (const o of keep) { if (performance.now() - yT > 30) { await CZ.Y(); yT = performance.now(); }   // 8 Dec: small pieces, taps answer
  if (!o.isMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position) continue;
  const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material], total = g.index ? g.index.count : g.attributes.position.count;
  const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
  if (o.isInstancedMesh) {
    const extra = Object.values(g.attributes).some(a => a.isInstancedBufferAttribute);
    for (const gr of groups) { const m = mats[gr.materialIndex] || mats[0]; if (!m || m.visible === false) continue; const cnt = Math.min(gr.count, total - gr.start); if (cnt < 3) continue;
      const tex = !!m.map && !extra, base = m.color || CL.setRGB(1, 1, 1); let sid = -1;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); const e = M4.elements; if (e[0] === 0 && e[5] === 0 && e[10] === 0) continue; M4.premultiply(o.matrixWorld);
        if (sid < 0) sid = shapeId(g, gr.materialIndex, gr.start, cnt, tex);
        CL.copy(base); if (o.instanceColor) { const ic = colScale(o.instanceColor); CL.multiply(new T.Color(o.instanceColor.getX(i) * ic, o.instanceColor.getY(i) * ic, o.instanceColor.getZ(i) * ic)); }
        let rgb = hex(CL); rgb = REMAP[rgb] || rgb; { const tg = instTag.get(o), hk = tg && tg.get(i); if (hk) (homePl.get(hk) || homePl.set(hk, []).get(hk)).push(pS.length); }
        addPlace(sid, tex ? B_TEX + texId(m) : bucketOf(rgb, m.map && !tex ? Object.assign({}, m, { map: null }) : m), rgb, M4.elements); } }
    continue;
  }
  if (!g.boundingSphere) g.computeBoundingSphere(); const rad = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
  const bc = CEN.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld), mw = o.matrixWorld.elements, baked = Math.hypot(bc.x - mw[12], bc.z - mw[14]) > 20;   // a baked group: shapes far from the mesh's own centre go to the squares they cover, not all to the plaza's square (Dev OK 27 Nov)
  for (const gr of groups) { const m = mats[gr.materialIndex] || mats[0]; if (!m || m.visible === false) continue; const cnt = Math.min(gr.count, total - gr.start); if (cnt < 3) continue;
    let rgb = m.color ? hex(m.color) : 0xffffff; rgb = REMAP[rgb] || rgb; const b = bucketOf(rgb, m);
    if (rad > 30 || baked) worldPieces(g, gr.start, cnt, o.matrixWorld, rgb, b, !!m.map);
    else addPlace(shapeId(g, gr.materialIndex, gr.start, cnt, !!m.map), b, rgb, o.matrixWorld.elements); }
}
// places grouped by square
const tilePlaces = new Map();
const PL = { s: Int32Array.from(pS), b: Uint8Array.from(pB), c: Uint32Array.from(pC), m: Float32Array.from(pM), n: pS.length }; pS.length = pB.length = pC.length = pM.length = 0;
for (let i = 0; i < PL.n; i++) { const k = tkey(PL.m[i * 12 + 9], PL.m[i * 12 + 11]); (tilePlaces.get(k) || tilePlaces.set(k, []).get(k)).push(i); }
for (const [k, l] of tilePlaces) tilePlaces.set(k, Int32Array.from(l));
CZ.stats = { shapes: shapes.length, places: PL.n, squares: new Set([...tilePlaces.keys(), ...chunks.keys()]).size, huge: huge.length, textures: textures.length };
console.log('cozy: copied', JSON.stringify(CZ.stats));
// the map's own meshes are no longer drawn: take them out of its scene and free them
keep.forEach(o => { if (!o.isMesh || o.isSkinnedMesh) return; if (o.geometry && o.geometry.dispose) o.geometry.dispose(); if (o.parent) o.parent.remove(o); });
keep.length = 0;
CZ.phase = 'copied';

// ---------- 3. our renderer, light, sky ----------
const PH = PHONE;
let LFOV = 50, LDIST = 24;   /* 7 Dec: a bit further */   // landscape camera on the test link: wider view, a bit closer
const MOB0 = (matchMedia('(pointer: coarse)').matches || PHONE);
const camFov = () => innerWidth > innerHeight ? (MOB0 ? 52 : FARV ? LFOV : 40) : MOB0 ? 62 : 46;   // 30 Nov: phones upright see wider (the camera is closer now)
// haze by real distance, not by depth on screen: with a wide, low camera the edge of the built world would show at the sides
// (worked out per pixel, because the ground and the sea are giant triangles and a per-corner distance would wash them out)
if (FARV) { const SC = T.ShaderChunk, V = 'varying float fogDepth;', ch = {
    fog_pars_vertex: SC.fog_pars_vertex.replace(V, V + ' varying vec3 vFogPos;'), fog_vertex: SC.fog_vertex.replace('fogDepth = - mvPosition.z;', 'fogDepth = - mvPosition.z; vFogPos = mvPosition.xyz;'),
    fog_pars_fragment: SC.fog_pars_fragment.replace(V, V + ' varying vec3 vFogPos;'), fog_fragment: SC.fog_fragment.replace(/fogDepth/g, 'length( vFogPos )') };
  if (Object.keys(ch).every(k => ch[k] !== SC[k])) Object.assign(SC, ch); }
const R3 = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });   // 7 Dec (Dev): smooth edges on phones too
let QCAP = 9;   // 28 Nov: auto quality lowers this when the game runs slow
const fitR3 = () => { const pr = Math.min(devicePixelRatio || 1, 2, QCAP);   /* 7 Dec (Dev): sharp like the UI; auto quality (section 7) still steps down on a slow phone */ if (R3.getPixelRatio() !== pr) R3.setPixelRatio(pr); R3.setSize(innerWidth, innerHeight); };   // test link: phones draw a little less sharp (fewer pixels to fill). 27 Nov: real screen size again after every resize or browser zoom (a hidden setSize made laptops blurry)
fitR3();
R3.outputEncoding = T.sRGBEncoding; R3.toneMapping = T.NoToneMapping;
R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFSoftShadowMap;
root.prepend(R3.domElement);
const S3 = new T.Scene(), CAM = new T.PerspectiveCamera(camFov(), innerWidth / innerHeight, 0.5, 900);
addEventListener('resize', () => { fitR3(); CAM.aspect = innerWidth / innerHeight; CAM.fov = camFov(); CAM.updateProjectionMatrix(); });
const lin = h => new T.Color(h).convertSRGBToLinear();
// far view (Dev, 27 Nov: the old 165 m haze felt like a "gas chamber"). Squares out to VIEW are built in full;
// from VIEW out to FAR they are built as cheap outlines (big shapes only, corners snapped, one mesh per square).
// 7 Dec (Dev): Settings → Graphics also sets how far you see. Low = 65% distance and no far outlines, High = 115%. Read at start (a change in the panel cuts the view at once and builds less from the next start).
const GFX0 = (() => { try { return JSON.parse(localStorage.getItem('vin_gfx')) || 'auto'; } catch (e) { return 'auto'; } })(), GDIST = GFX0 === 'low' ? 0.65 : GFX0 === 'high' ? 1.15 : 1;
const VIEW = Math.round((PH ? 165 : 215) * GDIST);   // squares within this distance are built in full
const FAR = FARV && GFX0 !== 'low' ? Math.round((PH ? 380 : 560) * GDIST) : VIEW;    // far squares out to here (test link only for now)
S3.fog = FARV ? new T.Fog(0xb6d8ef, PH ? 140 : 190, FAR + 10) : new T.Fog(0xb6d8ef, PH ? 85 : 110, PH ? 165 : 205);
// one material for everything solid; vertex colours are stored as small sRGB bytes and made linear in the shader
// 8 Dec (Dev): a house or tree that blocks the camera's view of you fades as a WHOLE to ~32% with real transparency, and back after.
// Solid pass: fragments inside a fading box are skipped. A see-through copy (OCCG) draws only those, blended, after the solid world, no depth write.
// Up to 6 boxes at a time: uOb = x0 z0 x1 z1, uOt = y0 y1 alpha. Every solid material gets this.
const OCC = { b: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 0, 0, 0)) }, t: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 0, 1, 0)) } }; let OCCREC = null;
const OCCV = '#include <project_vertex>\n{ vec4 ow = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\now = instanceMatrix * ow;\n#endif\nvOcW = (modelMatrix * ow).xyz; }';
const OCCF = '#include <clipping_planes_fragment>\nfloat oa = 1.0; for (int i = 0; i < 6; i++) { vec4 b = uOb[i]; vec4 t = uOt[i]; if (t.z < 0.999 && vOcW.x > b.x && vOcW.x < b.z && vOcW.z > b.y && vOcW.z < b.w && vOcW.y > t.x && vOcW.y < t.y) oa = min(oa, t.z); }\n/*OCC*/if (oa < 0.999) discard;/*OCCE*/';
// the see-through copy: draws ONLY the fading object, with real alpha, after everything solid, without writing depth
const OCCG = m => { const g = m.clone(), b = m.onBeforeCompile; g.onBeforeCompile = (s, r) => { b.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('/*OCC*/if (oa < 0.999) discard;/*OCCE*/', 'if (oa > 0.999) discard;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= oa;'); };
  const k0 = m.customProgramCacheKey; g.customProgramCacheKey = () => (k0 ? k0.call(m) : '') + '|ghost'; g.transparent = true; g.depthWrite = false; g.userData.src = m; return g; };
const occify = s => { s.uniforms.uOb = OCC.b; s.uniforms.uOt = OCC.t; s.vertexShader = 'varying vec3 vOcW;\n' + s.vertexShader.replace('#include <project_vertex>', OCCV); s.fragmentShader = 'uniform vec4 uOb[6];\nuniform vec4 uOt[6];\nvarying vec3 vOcW;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', OCCF); };
const srgbColors = m => { m.userData.occ = 1; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = pow(color.rgb, vec3(2.2));\n#endif'); occify(s); }; return m; };
// moving water (Dev, 27 Nov: "soothing water movement"): small ripples drift with the flow (the river and the canal run to the sea, the sea rolls in, lakes and pools just breathe).
// Only the shine and shade move, in the water's own shader: a few sums per pixel, nothing extra to draw, so phones stay fast. Ripples fade out by 140 m.
const WT = { value: 0 }, WNIGHT = new T.Color(0.3, 0.19, 0.34);   // water clock; night tint (the same deep blue as before)
const RIPPLE = `{ vec3 nw = (vec4(normal, 0.0) * viewMatrix).xyz; float fd = (1.0 - smoothstep(45.0, 140.0, distance(vWP, cameraPosition))) * step(0.6, nw.y);
  if (fd > 0.0) { vec2 fl = vec2(0.0);
    if (vWP.x > 395.0 && vWP.x < 545.0) fl = vec2(0.0, -0.7); else if (abs(vWP.x) < 10.0 && vWP.z > -582.0 && vWP.z < -286.0) fl = vec2(0.0, -0.35); else if (vWP.z < -800.0) fl = vec2(0.0, 0.45);
    vec2 q = vWP.xz - fl * uWT; float a1 = dot(q, vec2(0.8, 0.6)) * 1.3 + uWT * 1.1, a2 = dot(q, vec2(-0.5, 0.86)) * 2.1 + uWT * 1.6, a3 = dot(q, vec2(0.2, -0.98)) * 3.4 - uWT * 2.0, a4 = dot(q, vec2(-0.9, -0.44)) * 5.0 + uWT * 2.6;
    vec2 gr = vec2(0.8, 0.6) * (0.65 * cos(a1)) + vec2(-0.5, 0.86) * (0.63 * cos(a2)) + vec2(0.2, -0.98) * (0.51 * cos(a3)) + vec2(-0.9, -0.44) * (0.3 * cos(a4));
    normal = normalize((viewMatrix * vec4(normalize(vec3(-gr.x * 0.08 * fd, 1.0, -gr.y * 0.08 * fd)), 0.0)).xyz);
    diffuseColor.rgb *= 1.0 + 0.09 * fd * (0.45 * sin(a1) + 0.3 * sin(a2) + 0.15 * sin(a3) + 0.1 * sin(a4)); } }`;
const SEA_R = { value: new T.Vector4(1e9, 1e9, 1e9, 1e9) };   // 29 Nov late: the old flat sea is not drawn where the swimmable sea patch (6o) is
const waterMat = m => { m.onBeforeCompile = s => { s.uniforms.uWT = WT; s.uniforms.uSeaR = SEA_R;
  s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = pow(color.rgb, vec3(2.2));\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = 'uniform float uWT;\nuniform vec4 uSeaR;\nvarying vec3 vWP;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif (vWP.x > uSeaR.x && vWP.x < uSeaR.y && vWP.z > uSeaR.z && vWP.z < uSeaR.w) discard;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + RIPPLE); }; return m; };
// 29 Nov (Dev: "make it alive"): wind. Leaves, bushes and grass sway, a soft gust rolls across the land every few seconds,
// and grass + bushes lean away when you walk through them. Only green things above the ground move (trunks, flowers, lawns stay put). GPU only, almost free.
const UPL = { value: new T.Vector3(0, -99, 0) };
const WIND = `#include <begin_vertex>
#ifdef USE_COLOR
{ vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; float h = wp.y, gr = clamp((color.g - max(color.r, color.b) * 0.92) * 8.0, 0.0, 1.0) * step(h, 14.0);
  float up = clamp((h - 0.26) * 2.5, 0.0, 1.0) * gr;
  if (up > 0.0) { float k = min(h, 5.0), wave = sin(dot(wp.xz, vec2(0.045, 0.03)) - uWT * 0.9), gust = smoothstep(0.25, 1.0, wave);
    vec2 d = vec2(0.82, 0.57) * (sin(uWT * 1.9 + wp.x * 0.37 + wp.z * 0.29) * 0.022 + sin(uWT * 3.7 + wp.z * 0.8) * 0.008 + gust * 0.055) * k * up;
    vec2 pv = wp.xz - uPl.xz; float pd = length(pv) + 1e-4, push = (1.0 - smoothstep(0.45, 1.8, pd)) * (1.0 - smoothstep(1.1, 1.8, h - uPl.y)) * clamp((h - 0.24) * 6.0, 0.0, 1.0) * gr;
    d += pv / pd * push * 0.38 * min(h, 1.2);
    vec3 D = vec3(d.x, -push * 0.14 * min(h, 1.2), d.y); float s2 = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
    transformed += vec3(dot(modelMatrix[0].xyz, D), dot(modelMatrix[1].xyz, D), dot(modelMatrix[2].xyz, D)) / s2; } }
#endif`;
let windN = 0; const windify = m => { const base = m.onBeforeCompile, id = 'wind' + (windN++);
  m.onBeforeCompile = sh => { if (base) base(sh); sh.uniforms.uWT = WT; sh.uniforms.uPl = UPL; sh.vertexShader = 'uniform float uWT;\nuniform vec3 uPl;\n' + sh.vertexShader.replace('#include <begin_vertex>', WIND); };
  m.customProgramCacheKey = () => id; return m; };
// 29 Nov (Dev: "water like this", with a beach picture): along every shore a band of light shallow water, foam hugging the edge,
// and soft foam lines that roll in and fade. Built from the 1 m ground grid of each near square; one small see-through mesh per square.
const SHU = { uT: WT, uLit: { value: 1 }, uSeaR: SEA_R };   // 30 Nov: no shore foam strip inside the swimmable sea (it has its own wash), that was the hard white line
const shoreMat = new T.ShaderMaterial({ uniforms: SHU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
  vertexShader: 'attribute float sd; varying float vD; varying vec2 vW; void main(){ vD = sd; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uT; uniform float uLit; uniform vec4 uSeaR; varying float vD; varying vec2 vW;
    void main(){ if (vW.x > uSeaR.x && vW.x < uSeaR.y && vW.y > uSeaR.z && vW.y < uSeaR.w + 3.0) discard; float d = vD, n = sin(vW.x * 0.9 + uT * 0.7) * sin(vW.y * 0.8 - uT * 0.5) + 0.5 * sin(vW.x * 2.3 - vW.y * 1.9 + uT * 1.3);
      float shallow = 1.0 - smoothstep(0.0, 4.2, d);
      float w1 = fract(uT * 0.16 + n * 0.05), w2 = fract(uT * 0.16 + 0.5 + n * 0.05);
      float b1 = (1.0 - smoothstep(0.0, 0.22, abs(d - 0.3 - w1 * 2.6))) * (1.0 - w1) * w1 * 4.0, b2 = (1.0 - smoothstep(0.0, 0.22, abs(d - 0.3 - w2 * 2.6))) * (1.0 - w2) * w2 * 4.0;   // 29 Nov eve: thinner lines that fade in and out
      float edge = (1.0 - smoothstep(0.05, 0.4 + 0.2 * n, d)) * (0.55 + 0.25 * n);   // a lacy wet edge, not a white stripe
      float foam = clamp(edge + (b1 + b2) * 0.4 * smoothstep(-0.2, 0.6, n + 0.4), 0.0, 1.0);
      vec3 col = mix(vec3(0.42, 0.86, 0.84), vec3(1.0), foam) * uLit;
      gl_FragColor = vec4(col, shallow * 0.3 + foam * 0.55); }` });
CZ.shore = (k, ox, oz, Gr, F) => { if (!Gr || !F) return; let any = false; for (let i = 0; i < Gr.length; i++) if (Gr[i] === 3) { any = true; break; } if (!any) return;
  const N = TILE, D = new Float32Array(N * N).fill(99), q = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i; if (Gr[c] !== 3) continue;
    if ((i > 0 && Gr[c - 1] !== 3 ) || (i < N - 1 && Gr[c + 1] !== 3 ) || (j > 0 && Gr[c - N] !== 3 ) || (j < N - 1 && Gr[c + N] !== 3 )) { D[c] = 0.5; q.push(c); } }
  if (!q.length) return;
  for (let h = 0; h < q.length; h++) { const c = q[h], i = c % N, j = (c / N) | 0, d = D[c] + 1; if (d > 5) continue;
    for (const nc of [i > 0 ? c - 1 : -1, i < N - 1 ? c + 1 : -1, j > 0 ? c - N : -1, j < N - 1 ? c + N : -1]) if (nc >= 0 && Gr[nc] === 3 && D[nc] > d) { D[nc] = d; q.push(nc); } }
  const P = [], S = [], at = (i, j) => { let m = 99; for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { if (a < 0 || b < 0 || a >= N || b >= N) continue; const c = b * N + a; m = Math.min(m, Gr[c] === 3 ? D[c] : 0); } return m === 99 ? 5 : m; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i; if (Gr[c] !== 3 || D[c] > 4.6) continue;
    const fc = ((j + FM) * FW + i + FM) * 3, y = (F[fc + 2] !== FNO ? F[fc + 2] / 100 : 0.05) + 0.03, x0 = ox + i, z0 = oz + j;
    const d00 = at(i, j), d10 = at(i + 1, j), d01 = at(i, j + 1), d11 = at(i + 1, j + 1);
    P.push(x0, y, z0, x0, y, z0 + 1, x0 + 1, y, z0, x0 + 1, y, z0, x0, y, z0 + 1, x0 + 1, y, z0 + 1); S.push(d00, d01, d10, d10, d01, d11); }
  if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sd', new T.Float32BufferAttribute(S, 1)); g.computeBoundingSphere();
  const m = new T.Mesh(g, shoreMat); m.renderOrder = 2; m.userData.world = true; S3.add(m); (tilesExtra.get(k) || tilesExtra.set(k, []).get(k)).push(m); };
const MAT = o => srgbColors(PH ? new T.MeshLambertMaterial(o) : new T.MeshStandardMaterial(Object.assign({ roughness: 0.86, metalness: 0, flatShading: true }, o)));
const MS = { [B_MAIN]: MAT({ vertexColors: true }), [B_MAIND]: MAT({ vertexColors: true, side: T.DoubleSide }),
  [B_GLASS]: new T.MeshBasicMaterial({ color: lin('#2c3644') }), glassLow: new T.MeshBasicMaterial({ color: lin('#3f5866') }), [B_WARM]: new T.MeshBasicMaterial({ color: lin('#e8b45e') }), [B_LAMP]: new T.MeshBasicMaterial({ color: lin('#f6d27a') }),
  [B_WATER]: waterMat(PH ? new T.MeshPhongMaterial({ vertexColors: true, specular: 0x5a5a5a, shininess: 46, transparent: true, opacity: 0.95 }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, transparent: true, opacity: 0.95 })) };   // phones: the lighter shine (same look, less work per pixel)
[B_GLASS, B_WARM, B_LAMP, 'glassLow'].forEach(b => { const m = MS[b]; m.userData.occ = 1; m.onBeforeCompile = sh => occify(sh); m.customProgramCacheKey = () => 'occb'; });   // 8 Dec: windows fade with their house
// 29 Nov late: inside the swimmable sea patch (6o) the flat ground sheet under the old sea is cut away too, so you see the new sea floor
// 30 Nov: and the painted white/cyan shore bands at the waterline (the hard 'white line'), so sand runs straight into the new water
const seaCut = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); s.uniforms.uSeaR = SEA_R;
  s.vertexShader = 'varying vec3 vSeaW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSeaW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = 'uniform vec4 uSeaR;\nvarying vec3 vSeaW;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif (vSeaW.x > uSeaR.x - 40.0 && vSeaW.x < uSeaR.y + 40.0 && vSeaW.z > uSeaR.z - 60.0 && vSeaW.y < 0.2 && vSeaW.z < uSeaR.w + 1.0) discard;'); };
  const k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => (k0 ? k0.call(m) : '') + 'seacut'; return m; };
seaCut(MS[B_MAIN]); seaCut(MS[B_MAIND]);
// 30 Nov (Dev: "make our country like natural formation ... it should not look like someone pasted that area from nowhere"), beach first.
// A sand map of the coast strip (1 m a pixel; red = sand, green = grass, blue = sand tone; filled from top-down photos of each beach square in 6p)
// lets the ground shader turn the ruler-straight sand/grass edges into a wavy, mixed edge, melt the two sand tones into one gradient,
// and darken wet sand at the water. Only colours change: no plot, road or building moves.
const BCH = (() => { const XA = BUILT.x0 - 900, ZA = COAST.shore - 4, W = Math.min(4096, Math.ceil(BUILT.x1 + 900 - XA)), H = 128, data = new Uint8Array(W * H * 4);
  const tex = new T.DataTexture(data, W, H, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { XA, ZA, W, H, data, tex, U: { uBT: { value: tex }, uBOn: { value: 1 }, uBWin: { value: new T.Vector4(XA, ZA, W, H) }, uBSh: { value: COAST.shore } } }; })();
const beachify = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); Object.assign(s.uniforms, BCH.U);
  s.fragmentShader = 'uniform sampler2D uBT;\nuniform float uBOn;\nuniform vec4 uBWin;\nuniform float uBSh;\nvec4 bTap(vec2 p) { return texture2D(uBT, (p - uBWin.xy) / uBWin.zw); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (uBOn > 0.5 && vSeaW.y < 0.25) { vec2 bp = vSeaW.xz, bu = (bp - uBWin.xy) / uBWin.zw;
    if (bu.x > 0.002 && bu.x < 0.998 && bu.y > 0.01 && bu.y < 0.99) { vec3 sc = pow(max(diffuseColor.rgb, vec3(1e-4)), vec3(0.4545));
      float isS = step(0.45, sc.r) * step(sc.b, sc.r * 0.85) * step(sc.r * 0.82, sc.g) * step(sc.g, sc.r * 0.99) * step(sc.b, sc.g) * step(sc.r * 0.5, sc.b), isG = step(sc.r * 1.06, sc.g) * step(sc.b * 1.2, sc.g);
      float n1 = sin(bp.x * 0.115 + sin(bp.y * 0.19) * 1.8) * sin(bp.y * 0.13 + sin(bp.x * 0.07) * 2.1), n2 = sin(bp.x * 0.29 - bp.y * 0.23 + n1 * 2.0) * 0.6 + sin(bp.x * 0.71 + bp.y * 0.67) * 0.4;
      vec2 wp = bp + vec2(n1, n2) * 2.4; vec4 t = (bTap(wp + vec2(1.3, 0.5)) + bTap(wp + vec2(-0.5, 1.3)) + bTap(wp + vec2(-1.3, -0.5)) + bTap(wp + vec2(0.5, -1.3))) * 0.25;
      if (isS + isG > 0.5 && t.r + t.g > 0.12) { float sp = (sin(bp.x * 1.7 + sin(bp.y * 1.3) * 2.0) * sin(bp.y * 1.9 + sin(bp.x * 1.1) * 2.0)) * 0.5;
        vec3 sandC = mix(vec3(0.76, 0.62, 0.34), vec3(0.87, 0.75, 0.46), clamp(t.b / max(t.r, 0.05), 0.0, 1.0)), g0 = isG > 0.5 ? diffuseColor.rgb : vec3(0.2, 0.36, 0.095);
        float f = t.r / (t.r + t.g) + n1 * 0.13 + n2 * 0.05 + sp * 0.2, mS = smoothstep(0.3, 0.7, f);   // 0 = grass ... 1 = sand, with a wavy, speckled edge
        vec3 col = mix(g0, sandC, mS); col = mix(col, mix(g0, sandC, 0.45) * vec3(1.05, 1.0, 0.8), (1.0 - abs(mS * 2.0 - 1.0)) * 0.55);   // sandy grass in between
        if (isS > 0.5 && mS > 0.98) col = mix(diffuseColor.rgb, sandC, 0.8);
        float wz = uBSh + 4.8 + n1 * 1.3 + n2 * 0.6; col = mix(col, col * vec3(0.74, 0.73, 0.7), (1.0 - smoothstep(wz - 1.4, wz + 0.9, bp.y)) * mS);   // wet sand by the water
        diffuseColor.rgb = col; } } }`); };
  const k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => (k0 ? k0.call(m) : '') + 'beach'; return m; };
beachify(MS[B_MAIN]); beachify(MS[B_MAIND]);
// 30 Nov: where the terrain tool (6q) digs below the ground, the flat ground there is cut away (a 1 m map of dug spots around you)
const TCUT = (() => { const W = 384, data = new Uint8Array(W * W * 4), tex = new T.DataTexture(data, W, W, T.RGBAFormat); tex.magFilter = tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { W, data, tex, U: { uTC: { value: tex }, uTWin: { value: new T.Vector4(1e9, 1e9, W, W) } } }; })();
const terCut = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); Object.assign(s.uniforms, TCUT.U);
  s.fragmentShader = 'uniform sampler2D uTC;\nuniform vec4 uTWin;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n{ vec2 tu = (vSeaW.xz - uTWin.xy) / uTWin.zw; if (vSeaW.y < 0.3 && tu.x > 0.0 && tu.x < 1.0 && tu.y > 0.0 && tu.y < 1.0 && texture2D(uTC, tu).r > 0.5) discard; }'); };
  const k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => (k0 ? k0.call(m) : '') + 'tcut'; return m; };
terCut(MS[B_MAIN]); terCut(MS[B_MAIND]);
// (30 Nov) a cut-out sheet (the countryside land, t.cut) is solid where painted: no blending, no pull towards the camera, so it never draws over a road lying on it
// 8 Dec (Dev, See in 3D: "no white void"): the countryside sheet is pale paper where nothing is painted; from the 3D view that reads as emptiness,
// so while the view is up (CZ.uMeadow 0 → 1) those pale, colourless spots turn meadow green. On the ground nothing changes (0).
CZ.uMeadow = { value: 0 }; const MEADOW = { value: lin('#9fcd66') };
const meadow = m => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { if (prev) prev.call(m, s, r); s.uniforms.uMeadow = CZ.uMeadow; s.uniforms.uMeadowC = MEADOW;
  s.fragmentShader = 'uniform float uMeadow;\nuniform vec3 uMeadowC;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (uMeadow > 0.0) { float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, uMeadowC, uMeadow * smoothstep(0.55, 0.7, mn) * (1.0 - smoothstep(0.07, 0.14, mx - mn))); }'); };
  const k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => (k0 ? k0.call(m) : '') + 'meadow'; };
textures.forEach((t, i) => { const tx = new T.Texture(t.image); tx.needsUpdate = true; tx.encoding = T.sRGBEncoding; tx.flipY = t.flipY; tx.wrapS = t.wrapS; tx.wrapT = t.wrapT; tx.repeat.copy(t.repeat); tx.offset.copy(t.offset); tx.anisotropy = 4;
  const side = t.ds ? T.DoubleSide : T.FrontSide, m = t.basic ? new T.MeshBasicMaterial({ map: tx, transparent: t.tr, opacity: t.op, side, vertexColors: true }) : MAT({ map: tx, vertexColors: true, transparent: t.tr, opacity: t.op, side });
  if (t.basic) srgbColors(m); if (t.cut) { m.transparent = false; m.alphaTest = 0.5; meadow(m); } else if (t.tr) { m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; } MS[B_TEX + i] = m; });
const skyU = { top: { value: lin('#76a9dc') }, mid: { value: lin('#b3d6ee') }, bot: { value: lin('#f1f4ee') } };
const sky = new T.Mesh(new T.SphereGeometry(700, 32, 16), new T.ShaderMaterial({ uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying float h; void main(){ vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, h)) : mix(bot, mid, smoothstep(-0.05, 0.18, h)); gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}' }));
sky.renderOrder = -1; S3.add(sky);
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
const GT = glowTex();
const disc = new T.Sprite(new T.SpriteMaterial({ map: GT, color: 0xfff3d0, fog: false, depthWrite: false, transparent: true, blending: T.AdditiveBlending })); S3.add(disc);
const sp = []; for (let i = 0; i < 700; i++) { const u = Math.random() * Math.PI * 2, v = 0.12 + Math.random() * 0.88, r = 650; sp.push(Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r); }
const stG = new T.BufferGeometry(); stG.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
const stars = new T.Points(stG, new T.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false })); S3.add(stars);
const glowMat = new T.PointsMaterial({ map: GT, color: lin('#ffcc73'), size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0.1, depthWrite: false, blending: T.AdditiveBlending, fog: false });
const hemi = new T.HemisphereLight(0xdcecff, 0x6f7a55, 0.64); S3.add(hemi);
const sun = new T.DirectionalLight(0xffffff, 1.4); S3.add(sun); S3.add(sun.target);
{ sun.castShadow = true; const k = PH ? 34 : 80; sun.shadow.mapSize.set(PH ? 1024 : 2048, PH ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; const s = sun.shadow.camera; s.left = -k; s.right = k; s.top = k; s.bottom = -k; s.near = 1; s.far = 420; }   // 7 Dec (Dev): shadows on phones too, only close round you

// ---------- 4. building a square: everything in it merged, a few meshes per square ----------
const tiles = new Map(); let built = 0; const HIDE = new Set();   /* places not drawn (a home replaced by its Dream Home) */
const LOWGLASS = 1.75;
const PA = new T.Vector3(), PB = new T.Vector3(), PC = new T.Vector3(), NA = new T.Vector3(), NB = new T.Vector3(), MM = new T.Matrix4();
// far squares leave out small details (pots, fence bits, small props): you cannot see them from there, and it halves the work.
// Windows and lamps always stay, so the night still glows.
const NEAR = Math.round((PHONE ? 75 : 135) * Math.min(1, GDIST)), SMALL = 0.95, TINY = 0.5;
const keepFar = b => b === B_GLASS || b === B_WARM || b === B_LAMP || b === B_WATER || b >= B_TEX;
const LOCELL = 0.7;
const BIG = 1.6, FARCELL = 1.4, TINY2 = 1.6;   // far squares: only shapes this big (m), corners on a 1.4 m grid, no triangles smaller than 1.6 m
const L2C = { [B_GLASS]: [44, 54, 68], [B_WARM]: [232, 180, 94], [B_LAMP]: [246, 210, 122] };   // far squares use one material, so these get their colour baked in
function lowShape(S, cell = LOCELL, key = 'lo') {   // the same shape with its corners snapped to a grid (70 cm near, 1.4 m far): details melt away, the outline and colours stay
  if (S[key]) return S[key]; const P = S.P, keep = [], q = v => Math.round(v / cell) * cell;
  for (let t = 0; t < S.n; t += 3) { const a = [q(P[t * 3]), q(P[t * 3 + 1]), q(P[t * 3 + 2])], b = [q(P[t * 3 + 3]), q(P[t * 3 + 4]), q(P[t * 3 + 5])], c = [q(P[t * 3 + 6]), q(P[t * 3 + 7]), q(P[t * 3 + 8])];
    const same = (u, v) => u[0] === v[0] && u[1] === v[1] && u[2] === v[2]; if (same(a, b) || same(b, c) || same(a, c)) continue;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-4) continue;
    keep.push(t, a, b, c); }
  const n = keep.length / 4 * 3, P2 = new Float32Array(n * 3), C2 = S.C ? new Uint8Array(n * 3) : null; const seen = new Set(); let o = 0;
  for (let i = 0; i < keep.length; i += 4) { const t = keep[i], key = [keep[i + 1], keep[i + 2], keep[i + 3]].map(v => v.join(',')).sort().join('|'); if (seen.has(key)) continue; seen.add(key);
    for (let j = 0; j < 3; j++) { P2.set(keep[i + 1 + j], (o + j) * 3); if (C2) C2.set(S.C.subarray((t + j) * 3, (t + j) * 3 + 3), (o + j) * 3); } o += 3; }
  return (S[key] = { P: P2.subarray(0, o * 3), C: C2 ? C2.subarray(0, o * 3) : null, U: null, n: o, r: S.r }); }
// what the ground is, metre by metre, in each square: 1 = grass (green), 2 = anything else (sand, paving, plaza, water). Nature only grows on 1.
const ground = new Map();
const floors = new Map(), FNO = -32768, GND = 0.22, FM = 16, FW = TILE + 2 * FM;   // 27 Nov: per square, per 1 m: [highest floor up to 3.5 m, highest floor up to 0.6 m, water surface] in cm, so people walk ON bridges and piers (GND = normal ground)
function rasterFloor(F, ox, oz, ax, ay, az, bx, by, bz, cx, cy, cz, water) {
  if (Math.min(ay, by, cy) > 3.5) return; const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, den = ux * vz - uz * vx;
  if (Math.abs(den) < 1e-6 || Math.abs(den) / Math.hypot(uy * vz - uz * vy, den, ux * vy - uy * vx) < 0.8) return;   // only floors: walls and steep slopes don't count
  const i0 = Math.max(-FM, Math.floor(Math.min(ax, bx, cx) - ox)), i1 = Math.min(TILE + FM - 1, Math.floor(Math.max(ax, bx, cx) - ox)), j0 = Math.max(-FM, Math.floor(Math.min(az, bz, cz) - oz)), j1 = Math.min(TILE + FM - 1, Math.floor(Math.max(az, bz, cz) - oz));   // 16 m past the square's edge: a bridge owned by the next square still counts here
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const px = ox + i + 0.5 - ax, pz = oz + j + 0.5 - az, s1 = (px * vz - pz * vx) / den, s2 = (ux * pz - uz * px) / den; if (s1 < -0.01 || s2 < -0.01 || s1 + s2 > 1.01) continue;
    const y = ay + s1 * uy + s2 * vy; if (y > 3.5) continue; const h = Math.round(y * 100), c = ((j + FM) * FW + i + FM) * 3;
    if (water) { if (y <= 0.7 && h > F[c + 2]) F[c + 2] = h; } else { if (h > F[c]) F[c] = h; if (y <= 0.6 && h > F[c + 1]) F[c + 1] = h; } } }
function rasterGround(Gr, Hy, ox, oz, ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b, wet) {
  if (Math.max(ay, by, cy) > 0.7) return; const ux = bx - ax, uz = bz - az, vx = cx - ax, vz = cz - az, den = ux * vz - uz * vx; if (Math.abs(den) < 1e-6) return;
  const ny = ((by - ay) * vz - (bz - az) * (cy - ay)); // only roughly flat faces matter; steep ones are walls
  if (Math.abs((by - ay)) > 0.3 || Math.abs(cy - ay) > 0.3) return;
  const grassy = wet ? 3 : g > r * 1.04 && g > b * 1.15 ? 1 : 2, y = (ay + by + cy) / 3;   // 3 = water: you can't walk on it (Dev, 27 Nov)
  const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - ox)), i1 = Math.min(TILE - 1, Math.floor(Math.max(ax, bx, cx) - ox)), j0 = Math.max(0, Math.floor(Math.min(az, bz, cz) - oz)), j1 = Math.min(TILE - 1, Math.floor(Math.max(az, bz, cz) - oz));
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const px = ox + i + 0.5 - ax, pz = oz + j + 0.5 - az, s1 = (px * vz - pz * vx) / den, s2 = (ux * pz - uz * px) / den; if (s1 < -0.01 || s2 < -0.01 || s1 + s2 > 1.01) continue;
    const c = j * TILE + i; if (y >= Hy[c]) { Hy[c] = y; Gr[c] = grassy; } } }
const onRoadW = (x, z) => ROADS.some(([w, d, rx, rz]) => Math.abs(x - rx) <= w / 2 + 0.6 && Math.abs(z - rz) <= d / 2 + 0.6);   // a road over water is a bridge
const FLV = [0, 0, 0];
const fget = (x, z) => { const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), lx = x - tx * TILE, lz = z - tz * TILE; let any = false; FLV[0] = FLV[1] = FLV[2] = FNO;   // floors here, from this square and any next square whose edge strip covers it
  for (let dx = lx < FM ? -1 : 0; dx <= (lx >= TILE - FM ? 1 : 0); dx++) for (let dz = lz < FM ? -1 : 0; dz <= (lz >= TILE - FM ? 1 : 0); dz++) { const F = floors.get(kOf(tx + dx, tz + dz)); if (!F) continue; any = true;
    const c = ((Math.floor(lz - dz * TILE) + FM) * FW + Math.floor(lx - dx * TILE) + FM) * 3; if (F[c] > FLV[0]) FLV[0] = F[c]; if (F[c + 1] > FLV[1]) FLV[1] = F[c + 1]; if (F[c + 2] > FLV[2]) FLV[2] = F[c + 2]; }
  return any ? FLV : null; };
const decked = (x, z) => { const f = fget(x, z); return !!f && f[0] > f[2] + 20; };   // a bridge or pier deck above the water: you can walk there
const floor1 = (x, z, foot) => { const f = fget(x, z); if (!f) return GND; return f[0] !== FNO && f[0] <= (foot + 0.6) * 100 ? f[0] / 100 : f[1] !== FNO ? f[1] / 100 : GND; };   // the floor you can step onto here (up to 0.6 m up)
const apFloor = (x, z) => x < 900 || x > 1040 || z < 829 || z > 872.8 ? null : (z < 858.5 ? 0.68 : z < 869.5 ? 0.44 : 0.64) + (CZ.terrain && CZ.terrain.hAt ? CZ.terrain.hAt(975, 968) : 0);   // 8 Dec (Dev): the airport forecourt (a model, not map tiles): grass bed, drop-off road, terminal pavement, so you stand on them, not in them
const floorAt = (x, z, foot) => { const ap = apFloor(x, z); if (ap !== null) return ap; const a = [floor1(x, z, foot), floor1(x + 1, z, foot), floor1(x - 1, z, foot), floor1(x, z + 1, foot), floor1(x, z - 1, foot)].sort((p, q) => p - q); return a[2]; };   // the middle of 5 cells: a bench or railing next to you doesn't lift or drop you, ramps still do
const wetAt = (x, z) => { const k = tkey(x, z), Gr = ground.get(k); return !!Gr && Gr[Math.floor(z - kZ(k) * TILE) * TILE + Math.floor(x - kX(k) * TILE)] === 3 && !onRoadW(x, z) && !decked(x, z); };
function buildTile(k, lod) {
  const ox = kX(k) * TILE, oz = kZ(k) * TILE;
  let all = tilePlaces.get(k) || []; const pieces = (chunks.get(k) || []).concat(window.__czTilePieces ? window.__czTilePieces(ox, oz, lod) : []);   // 8 Dec: + the district travel stops if (HIDE.size) all = all.filter(i => !HIDE.has(i));
  const L2 = lod === 2, bk = b => L2 ? B_MAIND : b;
  const list = L2 ? all.filter(i => { if (PL.b[i] >= B_TEX) return false; const q = i * 12, m = PL.m, sc = Math.sqrt(m[q] ** 2 + m[q + 1] ** 2 + m[q + 2] ** 2); return shapes[PL.s[i]].r * sc >= BIG; })
    : lod ? all.filter(i => { const q = i * 12, m = PL.m, sc = Math.sqrt(m[q] ** 2 + m[q + 1] ** 2 + m[q + 2] ** 2); return keepFar(PL.b[i]) || shapes[PL.s[i]].r * sc >= SMALL; }) : all;
  const tiny = (P, t, lim = TINY) => { let e = 0; for (let j = 0; j < 3; j++) { const a = t * 3 + j * 3, b = t * 3 + ((j + 1) % 3) * 3; e = Math.max(e, Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2])); } return e < lim; };
  // count vertices per bucket
  const cnt = {}; const add = (b, n) => cnt[b] = (cnt[b] || 0) + n;
  const shapeFor = i => { const S = shapes[PL.s[i]]; return L2 ? (S.n > 12 ? lowShape(S, FARCELL, 'lo2') : S) : lod && !keepFar(PL.b[i]) && S.n > 24 ? lowShape(S) : S; };
  for (const i of list) add(bk(PL.b[i]), shapeFor(i).n);
  for (const p of pieces) { if (L2) { if (p.b >= B_TEX) continue; let n = 0; for (let t = 0; t < p.P.length / 3; t += 3) if (!tiny(p.P, t, TINY2)) n += 3; add(B_MAIND, n); continue; }
    if (!lod || keepFar(p.b)) { add(p.b, p.P.length / 3); continue; } let n = 0; for (let t = 0; t < p.P.length / 3; t += 3) if (!tiny(p.P, t)) n += 3; add(p.b, n); }
  const out = {};
  for (const b in cnt) out[b] = { P: new Int16Array(cnt[b] * 3), N: new Int8Array(cnt[b] * 3), C: new Uint8Array(cnt[b] * 3), U: +b >= B_TEX ? new Float32Array(cnt[b] * 2) : null, o: 0, far: [] };
  const glow = new Map(), addGlow = (x, y, z) => { const g = Math.round(x / 1.1) + ',' + Math.round(y / 1.1) + ',' + Math.round(z / 1.1); if (!glow.has(g)) glow.set(g, [x, y, z]); };
  const put = (b, ax, ay, az, bx, by, bz, cx, cy, cz, r1, g1, b1, r2, g2, b2, r3, g3, b3, u) => { const O = out[b]; const lx = [ax - ox, bx - ox, cx - ox], ly = [ay, by, cy], lz = [az - oz, bz - oz, cz - oz];
    if (lx.some(v => Math.abs(v) > 320) || lz.some(v => Math.abs(v) > 320) || ly.some(v => Math.abs(v) > 320)) { if (!L2) O.far.push([ax, ay, az, bx, by, bz, cx, cy, cz, r1, g1, b1]); return; }
    PA.set(bx - ax, by - ay, bz - az); PB.set(cx - ax, cy - ay, cz - az); NA.crossVectors(PA, PB).normalize();
    const n0 = Math.round(NA.x * 127), n1 = Math.round(NA.y * 127), n2 = Math.round(NA.z * 127), o = O.o;
    for (let j = 0; j < 3; j++) { const d = (o + j) * 3; O.P[d] = Math.round(lx[j] * 100); O.P[d + 1] = Math.round(ly[j] * 100); O.P[d + 2] = Math.round(lz[j] * 100); O.N[d] = n0; O.N[d + 1] = n1; O.N[d + 2] = n2; }
    O.C[o * 3] = r1; O.C[o * 3 + 1] = g1; O.C[o * 3 + 2] = b1; O.C[o * 3 + 3] = r2; O.C[o * 3 + 4] = g2; O.C[o * 3 + 5] = b2; O.C[o * 3 + 6] = r3; O.C[o * 3 + 7] = g3; O.C[o * 3 + 8] = b3;
    if (u && O.U) O.U.set(u, o * 2); O.o += 3;
    if ((b === B_GLASS || b === B_WARM) && (ay + by + cy) / 3 >= LOWGLASS || b === B_LAMP) addGlow((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3); };
  const UV = new Float32Array(6);
  const Gr = new Uint8Array(TILE * TILE), Hy = new Float32Array(TILE * TILE).fill(-9), F = L2 ? null : new Int16Array(FW * FW * 3).fill(FNO);
  if (!L2) for (const p of huge) { if (p.b === B_GLASS || p.b === B_WARM || p.b === B_LAMP) continue; const P = p.P; for (let t = 0; t < P.length / 3; t += 3) rasterFloor(F, ox, oz, P[t * 3], P[t * 3 + 1], P[t * 3 + 2], P[t * 3 + 3], P[t * 3 + 4], P[t * 3 + 5], P[t * 3 + 6], P[t * 3 + 7], P[t * 3 + 8], p.b === B_WATER); }
  if (!L2) for (const p of huge) { if (p.b >= B_TEX) continue; const P = p.P, C = p.C; for (let t = 0; t < P.length / 3; t += 3) rasterGround(Gr, Hy, ox, oz, P[t * 3], P[t * 3 + 1], P[t * 3 + 2], P[t * 3 + 3], P[t * 3 + 4], P[t * 3 + 5], P[t * 3 + 6], P[t * 3 + 7], P[t * 3 + 8], C[t * 3], C[t * 3 + 1], C[t * 3 + 2], p.b === B_WATER); }
  const Tx = L2 ? null : new Uint8Array(TILE * TILE), HyT = L2 ? null : new Float32Array(TILE * TILE).fill(-9);   // 29 Nov: where paving with a picture on it lies (the grass keeps off it)
  if (Tx) for (const p of huge) { if (p.b < B_TEX) continue; const P = p.P; for (let t = 0; t < P.length / 3; t += 3) { const q = t * 3, e = Math.max(Math.hypot(P[q] - P[q + 3], P[q + 2] - P[q + 5]), Math.hypot(P[q] - P[q + 6], P[q + 2] - P[q + 8]));
    if (e < 300) rasterGround(Tx, HyT, ox, oz, P[q], P[q + 1], P[q + 2], P[q + 3], P[q + 4], P[q + 5], P[q + 6], P[q + 7], P[q + 8], 200, 200, 200, false); } }   // big painted paving (not the land sheet itself)
  const put0 = put; const putG = (b, ax, ay, az, bx, by, bz, cx, cy, cz, r1, g1, b1, ...rest) => { if (b !== B_GLASS && b !== B_WARM && b !== B_LAMP) rasterFloor(F, ox, oz, ax, ay, az, bx, by, bz, cx, cy, cz, b === B_WATER); if (b >= B_TEX && Tx) rasterGround(Tx, HyT, ox, oz, ax, ay, az, bx, by, bz, cx, cy, cz, 200, 200, 200, false); if (b === B_MAIN || b === B_MAIND || b === B_WATER) rasterGround(Gr, Hy, ox, oz, ax, ay, az, bx, by, bz, cx, cy, cz, r1, g1, b1, b === B_WATER); put0(b, ax, ay, az, bx, by, bz, cx, cy, cz, r1, g1, b1, ...rest); };
  for (const i of list) { const sid = PL.s[i], b = PL.b[i], rgb = PL.c[i], S = shapeFor(i), q = i * 12, m = PL.m; MM.set(m[q], m[q + 3], m[q + 6], m[q + 9], m[q + 1], m[q + 4], m[q + 7], m[q + 10], m[q + 2], m[q + 5], m[q + 8], m[q + 11], 0, 0, 0, 1); const flip = MM.determinant() < 0, e = MM.elements;
    const lc = L2 && L2C[b], R = lc ? lc[0] : rgb >> 16 & 255, G = lc ? lc[1] : rgb >> 8 & 255, Bc = lc ? lc[2] : rgb & 255, putP = L2 ? put0 : putG, bb = bk(b);
    for (let t = 0; t < S.n; t += 3) { const ia = t, ib = flip ? t + 2 : t + 1, ic = flip ? t + 1 : t + 2, P = S.P;
      const tr = (q, v) => { const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]; v.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); };
      tr(ia, PA); tr(ib, PB); tr(ic, PC); const ax = PA.x, ay = PA.y, az = PA.z, bx = PB.x, by = PB.y, bz = PB.z, cx = PC.x, cy = PC.y, cz = PC.z;
      const cc = (q, ch, base) => S.C ? Math.round(S.C[q * 3 + ch] * base / 255) : base;
      if (S.U) { UV[0] = S.U[ia * 2]; UV[1] = S.U[ia * 2 + 1]; UV[2] = S.U[ib * 2]; UV[3] = S.U[ib * 2 + 1]; UV[4] = S.U[ic * 2]; UV[5] = S.U[ic * 2 + 1]; }
      putP(bb, ax, ay, az, bx, by, bz, cx, cy, cz, cc(ia, 0, R), cc(ia, 1, G), cc(ia, 2, Bc), cc(ib, 0, R), cc(ib, 1, G), cc(ib, 2, Bc), cc(ic, 0, R), cc(ic, 1, G), cc(ic, 2, Bc), S.U ? UV : null); } }
  for (const p of pieces) { if (L2 && p.b >= B_TEX) continue; const P = p.P, C = L2 && L2C[p.b] ? new Uint8Array(P.length).map((_, i) => L2C[p.b][i % 3]) : p.C, skipTiny = lod && !keepFar(p.b);
    for (let t = 0; t < P.length / 3; t += 3) { if (L2 ? tiny(P, t, TINY2) : skipTiny && tiny(P, t)) continue; if (p.U && !L2) UV.set(p.U.subarray(t * 2, t * 2 + 6));
    (L2 ? put0 : putG)(bk(p.b), P[t * 3], P[t * 3 + 1], P[t * 3 + 2], P[t * 3 + 3], P[t * 3 + 4], P[t * 3 + 5], P[t * 3 + 6], P[t * 3 + 7], P[t * 3 + 8], C[t * 3], C[t * 3 + 1], C[t * 3 + 2], C[t * 3 + 3], C[t * 3 + 4], C[t * 3 + 5], C[t * 3 + 6], C[t * 3 + 7], C[t * 3 + 8], p.U && !L2 ? UV : null); } }
  const grp = new T.Group(); grp.position.set(ox, 0, oz); grp.scale.setScalar(0.01);
  for (const b in out) { const O = out[b]; if (!O.o) continue; const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(O.P.subarray(0, O.o * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(O.N.subarray(0, O.o * 3), 3, true)); g.setAttribute('color', new T.BufferAttribute(O.C.subarray(0, O.o * 3), 3, true));
    if (O.U) g.setAttribute('uv', new T.BufferAttribute(O.U.subarray(0, O.o * 2), 2));
    g.computeBoundingSphere();
    if (+b === B_GLASS || +b === B_WARM) {   // glass low to the ground (car windscreens, things people hold) stays dark at night
      const lo = new Uint8Array(O.o / 3); let nlo = 0; for (let t = 0; t < O.o; t += 3) if ((O.P[t * 3 + 1] + O.P[t * 3 + 4] + O.P[t * 3 + 7]) / 300 < LOWGLASS) { lo[t / 3] = 1; nlo++; }
      if (nlo) { const split = (want) => { const n = (want ? nlo : O.o / 3 - nlo) * 3, P2 = new Int16Array(n * 3), N2 = new Int8Array(n * 3), C2 = new Uint8Array(n * 3); let q = 0;
          for (let t = 0; t < O.o / 3; t++) if (!!lo[t] === want) { P2.set(O.P.subarray(t * 9, t * 9 + 9), q * 9); N2.set(O.N.subarray(t * 9, t * 9 + 9), q * 9); C2.set(O.C.subarray(t * 9, t * 9 + 9), q * 9); q++; }
          const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(P2, 3)); g2.setAttribute('normal', new T.BufferAttribute(N2, 3, true)); g2.setAttribute('color', new T.BufferAttribute(C2, 3, true)); g2.computeBoundingSphere(); return g2; };
        grp.add(new T.Mesh(split(true), MS.glassLow)); if (O.o / 3 - nlo > 0) grp.add(new T.Mesh(split(false), MS[b])); continue; } }
    const mesh = new T.Mesh(g, MS[b]); mesh.castShadow = !L2 && (+b === B_MAIN || +b === B_MAIND); mesh.receiveShadow = !L2 && +b !== B_GLASS && +b !== B_WARM && +b !== B_LAMP; grp.add(mesh);
    if (O.far.length) { const F = new Float32Array(O.far.length * 9), FC = new Uint8Array(O.far.length * 9); O.far.forEach((f, q) => { F.set(f.slice(0, 9), q * 9); for (let j = 0; j < 3; j++) { FC[q * 9 + j * 3] = f[9]; FC[q * 9 + j * 3 + 1] = f[10]; FC[q * 9 + j * 3 + 2] = f[11]; } });
      const gf = new T.BufferGeometry(); gf.setAttribute('position', new T.BufferAttribute(F, 3)); gf.setAttribute('color', new T.BufferAttribute(FC, 3, true)); gf.computeVertexNormals(); const mf = new T.Mesh(gf, MS[b]); mf.receiveShadow = true; mf.userData.world = true; S3.add(mf); (tilesExtra.get(k) || tilesExtra.set(k, []).get(k)).push(mf); } }
  if (glow.size) { const gp = []; for (const [x, y, z] of glow.values()) gp.push((x - ox) * 100, y * 100, (z - oz) * 100); const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.computeBoundingSphere(); const pts = new T.Points(gg, glowMat); grp.add(pts); }
  if (!lod && CZ.shore) CZ.shore(k, ox, oz, Gr, F);   // 29 Nov: foam + shallow water along the shores of this square
  grp.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); }); grp.updateMatrixWorld(true);
  if (!L2) { ground.set(k, Gr); floors.set(k, F); texGround.set(k, Tx); } else { floors.delete(k); texGround.delete(k); }
  grp.userData.lod = lod; S3.add(grp); tiles.set(k, grp); built++;
}
const tilesExtra = new Map();
// nature is small, so it is only built close to you (the haze hides it further away)
const NVIEW = PHONE ? 95 : 140, natTiles = new Map(), natOcc = new Map();
function buildNature(k, M0) { if (!ground.has(k)) return; const ox = kX(k) * TILE, oz = kZ(k) * TILE; let tris = []; const tl = tiles.get(k), ready = tiles.has(k) && (!tl || tl.userData.lod <= 1), kept = natKeep.get(k);
  let M = kept || M0 || (ready && CZ.topMask ? CZ.topMask(ox, oz) : null);   /* 9 Dec (perf, Dev: lag on shifts): a square's finished photo is kept, so driving back past it reads nothing from the GPU */   // 29 Nov eve: a photo from above, so no tree or flower lands on a car park or a painted path
  const sc = kept ? 1 : M ? natScore(ox, oz, M) : 0; if (M && sc < 0.35) M = null;   // almost no green where the map says green: the ground's picture had not loaded yet
  if (!kept) { const tr = (natTry.get(k) || 0) + 1; natTry.set(k, tr); if (tr <= 4) natCheck.set(k, [performance.now() + (M ? 2500 : 900), sc, M]); else { natCheck.delete(k); if (M) keepMask(k, M); } }   // look again soon: big painted pieces of the next squares may still be coming in
  CZ.natMask = M; OCCREC = []; if (CZ.nature) CZ.nature(k, ox, oz, (...a) => tris.push(a)); CZ.natMask = null; natOcc.set(k, OCCREC); OCCREC = null; if (!tris.length) { natTiles.set(k, null); return; }
  if (CZ.apMask) { tris = tris.filter(a => !CZ.apMask((a[1] + a[4] + a[7]) / 3, (a[3] + a[6] + a[9]) / 3)); if (!tris.length) { natTiles.set(k, null); return; } }   // 6 Dec: nothing grows on the airport
  const TH = CZ.terrain && CZ.terrain.sq.size ? CZ.terrain : null; if (TH) tris = tris.filter(a => TH.wDepth((a[1] + a[4] + a[7]) / 3, (a[3] + a[6] + a[9]) / 3) < 0.05);   // 30 Nov: nothing grows in a lake
  if (TH) for (const a of tris) for (let j = 0; j < 3; j++) a[2 + j * 3] += TH.hAt(a[1 + j * 3], a[3 + j * 3]);   // and trees and flowers sit on hills
  if (!tris.length) { natTiles.set(k, null); return; }
  const n = tris.length * 3, P = new Int16Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 3);
  tris.forEach((a, t) => { PA.set(a[4] - a[1], a[5] - a[2], a[6] - a[3]); PB.set(a[7] - a[1], a[8] - a[2], a[9] - a[3]); NA.crossVectors(PA, PB).normalize();
    for (let j = 0; j < 3; j++) { const d = (t * 3 + j) * 3; P[d] = Math.round((a[1 + j * 3] - ox) * 100); P[d + 1] = Math.round(a[2 + j * 3] * 100); P[d + 2] = Math.round((a[3 + j * 3] - oz) * 100); N[d] = NA.x * 127; N[d + 1] = NA.y * 127; N[d + 2] = NA.z * 127; C[d] = a[10]; C[d + 1] = a[11]; C[d + 2] = a[12]; } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3, true)); g.computeBoundingSphere();
  const m = new T.Mesh(g, (CZ.natMat && CZ.natMat(k)) || (MS.wind || (MS.wind = windify(MAT({ vertexColors: true }))))); m.position.set(ox, 0, oz); m.scale.setScalar(0.01); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); S3.add(m); natTiles.set(k, m); }
const natCheck = new Map(), natTry = new Map(), natKeep = new Map(); let natRetryT = 0;
const keepMask = (k, M) => { natKeep.delete(k); natKeep.set(k, M); if (natKeep.size > 80) natKeep.delete(natKeep.keys().next().value); };   // up to 80 squares (~1.7 MB)
function natScore(ox, oz, M) { let a = 0, b = 0; for (let i = 2; i < TILE; i += 4) for (let j = 2; j < TILE; j += 4) if (CZ.greenAt(ox + i, oz + j)) { a++; if (M(ox + i, oz + j)) b++; } return a > 20 ? b / a : 1; }
function streamNature(px, pz, all) { let n = 0; const now = performance.now(); if (now > natRetryT) for (const [k, [t, sc]] of natCheck) { if (!natTiles.has(k)) { natCheck.delete(k); natTry.delete(k); continue; } if (now < t) continue;
    natRetryT = now + 400; const tl = tiles.get(k), ox = kX(k) * TILE, oz = kZ(k) * TILE; if (!(tiles.has(k) && (!tl || tl.userData.lod <= 1))) { natCheck.set(k, [now + 900, sc]); break; }
    const M2 = CZ.topMask(ox, oz), s2 = natScore(ox, oz, M2); if (Math.abs(s2 - sc) < 0.015) { natCheck.delete(k); natTry.delete(k); if (s2 >= 0.35) keepMask(k, M2); break; }   // same photo as before: done (and kept)
    const m = natTiles.get(k); if (m) { S3.remove(m); m.geometry.dispose(); } natTiles.delete(k); buildNature(k, M2); break; }   /* the new photo is used as it is: no second read-back */ const r = Math.ceil(NVIEW / TILE) + 1, cx = Math.floor(px / TILE), cz = Math.floor(pz / TILE), need = new Set();
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const x0 = (cx + i) * TILE, z0 = (cz + j) * TILE, d = Math.hypot(Math.max(x0 - px, 0, px - x0 - TILE), Math.max(z0 - pz, 0, pz - z0 - TILE)); if (d > NVIEW) continue; const k = kOf(cx + i, cz + j); need.add(k); if (!natTiles.has(k) && (all === 1 ? d < 30 && n++ < 1 : all ? d < 30 : n++ < 1)) buildNature(k); }   /* 7 Dec (load time): at the start only the squares right round you; the rest come one a frame */
  for (const [k, m] of natTiles) { if (need.has(k)) continue; const d = Math.hypot(Math.max(kX(k) * TILE - px, 0, px - kX(k) * TILE - TILE), Math.max(kZ(k) * TILE - pz, 0, pz - kZ(k) * TILE - TILE)); if (d > NVIEW + 90) { if (m) { S3.remove(m); m.geometry.dispose(); } natTiles.delete(k); } } return n; }
const texGround = new Map();
function dropTile(k) { texGround.delete(k); ground.delete(k); floors.delete(k); const g = tiles.get(k); if (!g) return; S3.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); tiles.delete(k); (tilesExtra.get(k) || []).forEach(m => { S3.remove(m); m.geometry.dispose(); }); tilesExtra.delete(k); }
// giant triangles (the ground under everything, the sea): one mesh each, always drawn
huge.forEach(p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.P, 3)); g.setAttribute('color', new T.BufferAttribute(p.C, 3, true)); if (p.U) g.setAttribute('uv', new T.BufferAttribute(p.U, 2)); g.computeVertexNormals(); const m = new T.Mesh(g, MS[p.b] || MS[B_MAIN]); m.receiveShadow = true; S3.add(m); });
function wanted(px, pz) { const out = []; const r = Math.ceil(FAR / TILE) + 1, cx = Math.floor(px / TILE), cz = Math.floor(pz / TILE);
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const x0 = (cx + i) * TILE, z0 = (cz + j) * TILE, dx = Math.max(x0 - px, 0, px - x0 - TILE), dz = Math.max(z0 - pz, 0, pz - z0 - TILE), d = Math.hypot(dx, dz); if (d < FAR) out.push([kOf(cx + i, cz + j), d]); }
  return out.sort((a, b) => a[1] - b[1]); }
const V3on = () => !!(CZ.v3 && CZ.v3.on);
let streamN = 0, STRM = null;   // 8 Dec (Dev, See in 3D): STRM = { list, ms }: build what the 3D view's camera sees (far squares, a time budget per frame), keep what is near you
function stream(px, pz, all) { const w = STRM ? STRM.list : wanted(px, pz), need = new Set(w.map(a => a[0])), t0 = performance.now(); let n = 0; streamN++;
  for (const [k, d] of w) { const want = STRM ? 2 : d < NEAR ? 0 : d < VIEW ? 1 : 2, have = tiles.get(k);
    if (have === null || (have && have.userData.lod === want) || (STRM && have)) continue; if (!have && !tilePlaces.has(k) && !chunks.has(k)) { if (want === 2) continue; tiles.set(k, null); if (!ground.has(k)) { const ox = kX(k) * TILE, oz = kZ(k) * TILE, Gr = new Uint8Array(TILE * TILE), Hy = new Float32Array(TILE * TILE).fill(-9); for (const p of huge) { if (p.b >= B_TEX) continue; const P = p.P, C = p.C; for (let t = 0; t < P.length / 3; t += 3) rasterGround(Gr, Hy, ox, oz, P[t * 3], P[t * 3 + 1], P[t * 3 + 2], P[t * 3 + 3], P[t * 3 + 4], P[t * 3 + 5], P[t * 3 + 6], P[t * 3 + 7], P[t * 3 + 8], C[t * 3], C[t * 3 + 1], C[t * 3 + 2], p.b === B_WATER); } ground.set(k, Gr); } continue; }
    if (all && (want === 2 || (want === 1 && d > NEAR + TILE * 0.5))) continue;   // far squares come in one per frame after the start, so loading is not slower. 7 Dec (Dev: load time): the middle ring too, except the first one round you
    if (want === 2 && !STRM && streamN % 3) break;   // and at most one every 3 frames, so walking doesn't stutter (everything nearer is already done: the list is nearest first)
    if (have) dropTile(k); buildTile(k, want); n++; if (STRM ? performance.now() - t0 > STRM.ms : (!all || all === 1) && n >= 1) break; }
  if (STRM) return n;   // up in the 3D view nothing is dropped here (CZ.v3 keeps the count down)
  const KEEP = CZ.v3 && CZ.v3.keep;   // 8 Dec: squares built early for the 3D view (while the big map is open) stay
  for (const k of [...tiles.keys()]) { const g = tiles.get(k); if (FARV && g) g.visible = need.has(k);   // squares past the haze stay ready but are not drawn
    if (need.has(k) || (KEEP && KEEP.has(k))) continue; const kx = kX(k), kz = kZ(k); const dx = Math.max(kx * TILE - px, 0, px - kx * TILE - TILE), dz = Math.max(kz * TILE - pz, 0, pz - kz * TILE - TILE); if (Math.hypot(dx, dz) > FAR + 140) { if (tiles.get(k)) dropTile(k); else tiles.delete(k); } } return n; }

// ---------- 4b. nature on free land (Dev, 27 Nov) ----------
// Small things (flowers, grass tufts, bushes, rocks, lighter grass patches) on free grass, never on a road, a plaza, a garden
// or a home. Big trees only where no home can ever go (not on any plot, present or future), away from roads.
// It is made fresh from the live map every time, so when a new citizen gets a plot, the nature there makes way.
{
  const hash = (cell, list, pad) => { const H = new Map(); list.forEach(it => { const [x0, z0, x1, z1] = it; for (let i = Math.floor((x0 - pad) / cell); i <= Math.floor((x1 + pad) / cell); i++) for (let j = Math.floor((z0 - pad) / cell); j <= Math.floor((z1 + pad) / cell); j++) { const k = i * 100003 + j; (H.get(k) || H.set(k, []).get(k)).push(it); } }); return (x, z) => H.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell)) || []; };
  const inBox = (list, x, z, pad) => list.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
  const roadBoxes = ROADS.map(([w, d, x, z]) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]), roadsAt = hash(16, roadBoxes, 6);
  const MD = window.VIN_MAPDATA || {}, paved = [...(MD.flat || []).filter(f => f[0] !== 'g').map(f => [f[1], f[2], f[1] + f[3], f[2] + f[4]]), ...(MD.places || []).filter(p => p[0]).map(p => [p[1], p[2], p[1] + p[3], p[2] + p[4]]), ...(MD.slots || []).map(([x, z]) => [x - 7, z - 7, x + 7, z + 7])], pavedAt = hash(16, paved, 2);
  const homeBoxes = homes.filter(h => h.status !== 'abandoned').map(h => [h.x - 6, h.z - 6, h.x + 6, h.z + 6]), homesAt = hash(16, homeBoxes, 1);
  const plotBoxes = (typeof PLOTS !== 'undefined' ? PLOTS : []).map(p => [p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7]), plotsAt = hash(16, plotBoxes, 1);
  const greenAt = (x, z) => { const k = tkey(x, z), Gr = ground.get(k); if (!Gr) return false; const i = Math.floor(x - kX(k) * TILE), j = Math.floor(z - kZ(k) * TILE); return Gr[j * TILE + i] < 2; };   // 0 = only the textured grass sheet underneath: grass
  CZ.greenAt = greenAt; CZ._hugeDbg = () => JSON.stringify(huge.map(p => { let mx = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < p.P.length; i += 3) { mx[0] = Math.min(mx[0], p.P[i]); mx[1] = Math.max(mx[1], p.P[i]); mx[2] = Math.min(mx[2], p.P[i + 1]); mx[3] = Math.max(mx[3], p.P[i + 1]); mx[4] = Math.min(mx[4], p.P[i + 2]); mx[5] = Math.max(mx[5], p.P[i + 2]); } return [p.b, p.P.length / 9, Array.from(p.C.slice(0, 3)), mx.map(Math.round)]; }).filter(h => h[3][2] > 0.1 || h[2][0] > 240)); CZ.pieceDbg = (x, z) => JSON.stringify((chunks.get(tkey(x, z)) || []).map(p => [p.b, p.P.length / 9, Array.from(p.C.slice(0, 9)), Array.from(p.P.slice(0, 3)).map(v => +v.toFixed(2))]).slice(0, 12)); CZ.groundStats = (x, z) => { const Gr = ground.get(tkey(x, z)); if (!Gr) return 'no ground'; let a = 0, b = 0, c = 0; Gr.forEach(v => v === 1 ? a++ : v === 2 ? b++ : c++); return { green: a, other: b, none: c }; };
  const okSmall = (x, z) => greenAt(x, z) && (!CZ.natMask || CZ.natMask(x, z)) && freeAt(x, z) && !inBox(roadsAt(x, z), x, z, 1.6) && !inBox(pavedAt(x, z), x, z, 0.5) && !inBox(homesAt(x, z), x, z, 0.5);
  CZ.okLand = (x, z) => greenAt(x, z) && freeAt(x, z) && !inBox(roadsAt(x, z), x, z, 4) && !inBox(pavedAt(x, z), x, z, 2) && !inBox(homesAt(x, z), x, z, 3) && !inBox(plotsAt(x, z), x, z, 3);   // 30 Nov: empty land (terrain tool)
  const okTree = (x, z) => okSmall(x, z) && !inBox(roadsAt(x, z), x, z, 4.5) && !inBox(plotsAt(x, z), x, z, 2.5) && freeAt(x + 1.5, z) && freeAt(x - 1.5, z) && freeAt(x, z + 1.5) && freeAt(x, z - 1.5);
  // little shapes, built in code (the style guide's recipes): lists of [9 numbers, colour]
  const tri = (out, a, b, c, col) => out.push([a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col]);
  const box = (out, w, h, d, x, y, z, col) => { const X = [x - w / 2, x + w / 2], Y = [y, y + h], Zs = [z - d / 2, z + d / 2], v = (i, j, k) => [X[i], Y[j], Zs[k]];
    const f = (a, b, c, d2) => { tri(out, a, b, c, col); tri(out, a, c, d2, col); };
    f(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)); f(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)); f(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)); f(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)); f(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)); };
  const ICO = (() => { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position, out = []; for (let i = 0; i < p.count; i += 3) out.push([p.getX(i), p.getY(i), p.getZ(i), p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1), p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)]); return out; })();
  const ball = (out, r, sy, x, y, z, col, jit) => ICO.forEach(t => { const q = t.slice(); for (let j = 0; j < 9; j += 3) { const w = jit ? 1 + (Math.sin(q[j] * 12.9 + q[j + 2] * 7.1) * jit) : 1; q[j] = q[j] * r * w + x; q[j + 1] = q[j + 1] * r * sy * w + y; q[j + 2] = q[j + 2] * r * w + z; } out.push([...q, col]); });
  const cone = (out, r, h, x, y, z, sides, col) => { for (let i = 0; i < sides; i++) { const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2; tri(out, [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x, y + h, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], col); tri(out, [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x, y, z], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], col); } };
  const cyl = (out, r, h, x, y, z, sides, col) => { for (let i = 0; i < sides; i++) { const a0 = i / sides * Math.PI * 2, a1 = (i + 1) / sides * Math.PI * 2, A = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], Bv = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], A2 = [A[0], y + h, A[2]], B2 = [Bv[0], y + h, Bv[2]]; tri(out, A, A2, B2, col); tri(out, A, B2, Bv, col); } };
  const disc = (out, r, x, y, z, col) => { for (let i = 0; i < 9; i++) { const a0 = i / 9 * Math.PI * 2, a1 = (i + 1) / 9 * Math.PI * 2; tri(out, [x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], col); } };
  const FLOWER = [0xffd24a, 0xff7fa8, 0xffffff, 0xb48cff, 0xff9a4d];
  const S = {
    flowers: c => { const o = []; for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 0.25 + (i % 2) * 0.2; cone(o, 0.04, 0.2, Math.cos(a) * r, 0, Math.sin(a) * r, 3, 0x4f8a3a); box(o, 0.15, 0.12, 0.15, Math.cos(a) * r, 0.18, Math.sin(a) * r, FLOWER[(c + i) % 5]); } return o; },
    tuft: () => { const o = []; [[0, 0], [0.18, 0.1], [-0.15, 0.12]].forEach(([x, z], i) => cone(o, 0.09, 0.34 + i * 0.06, x, 0, z, 4, i ? 0x6fae48 : 0x5f9e3e)); return o; },
    bush: () => { const o = []; ball(o, 0.7, 0.75, 0, 0.45, 0, 0x4f9a46, 0.06); ball(o, 0.45, 0.8, 0.5, 0.35, 0.2, 0x5fa848, 0.06); return o; },
    rock: () => { const o = []; ball(o, 0.45, 0.6, 0, 0.15, 0, 0xa19c94, 0.12); return o; },
    patch: c => { const o = []; disc(o, 1.4 + c * 0.2, 0, 0.035 + c * 0.012, 0, c % 2 ? 0x93c45d : 0x86b850); return o; },
    roundTree: () => { const o = []; cyl(o, 0.22, 1.7, 0, 0, 0, 6, 0x6b4a32); ball(o, 1.5, 0.85, 0, 2.6, 0, 0x5fa848, 0.07); ball(o, 0.9, 0.85, 0.9, 2.4, 0.5, 0x70b852, 0.07); return o; },
    fruitTree: () => { const o = []; cyl(o, 0.2, 1.5, 0, 0, 0, 6, 0x6b4a32); ball(o, 1.35, 0.85, 0, 2.35, 0, 0x5c9a44, 0.07); for (let i = 0; i < 7; i++) { const a = i * 0.9; box(o, 0.16, 0.16, 0.16, Math.cos(a) * 1.15, 2.1 + (i % 3) * 0.35, Math.sin(a) * 1.15, 0xe0402e); } return o; },
    pine: () => { const o = []; cyl(o, 0.2, 1.1, 0, 0, 0, 6, 0x6b4a32); [0x2f6b4f, 0x357656, 0x3d815e, 0x448a64].forEach((c, i) => cone(o, 1.45 - i * 0.3, 1.5, 0, 0.9 + i * 0.85, 0, 7, c)); return o; } };
  const shapesN = { flowers: [0, 1, 2, 3, 4].map(S.flowers), tuft: [S.tuft()], bush: [S.bush()], rock: [S.rock()], patch: [0, 1, 2, 3].map(S.patch), roundTree: [S.roundTree()], fruitTree: [S.fruitTree()], pine: [S.pine()] };
  const emit = (put, list, x, z, rot, s) => { const c = Math.cos(rot), sn = Math.sin(rot);
    for (const t of list) { const r = t[9] >> 16 & 255, g = t[9] >> 8 & 255, b = t[9] & 255, P = [];
      for (let j = 0; j < 9; j += 3) { const lx = t[j] * s, ly = t[j + 1] * s, lz = t[j + 2] * s; P.push(x + lx * c + lz * sn, ly, z - lx * sn + lz * c); }
      put(B_MAIN, P[0], P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[8], r, g, b, r, g, b, r, g, b, null); }
    if (OCCREC) { let y1 = 0, rr = 0; for (const t of list) for (let j = 0; j < 9; j += 3) { y1 = Math.max(y1, t[j + 1] * s); rr = Math.max(rr, Math.hypot(t[j], t[j + 2]) * s); } if (y1 > 2.2) OCCREC.push([x - rr, z - rr, x + rr, z + rr, 0, y1]); } };   // 8 Dec: tall ones (trees) can fade when they block the view
  // Where nature belongs (Dev, 27 Nov: random scatter on lawns looked post-apocalyptic):
  //  - parks and open countryside (no plot within 22 m): groves = a few trees together, bushes at their feet, wildflowers beside them
  //  - lawns in town: kept clean, with now and then one neat round flower bed
  const parkRects = (MD.flat || []).filter(f => f[0] === 'g').map(f => [f[1], f[2], f[1] + f[3], f[2] + f[4]]), parksAt = hash(32, parkRects, 0);
  const inPark = (x, z) => inBox(parksAt(x, z), x, z, -1);
  const CIVIC = /^(School|Library|Hospital|Mall|Parliament|Embassy|Central Bank|Police HQ|Fire Station|Transport Hub|Beach Resort|Vinland National Stadium)$/;
  const bigRects = (MD.places || []).filter(p => CIVIC.test(p[0])).map(p => [p[1], p[2], p[1] + p[3], p[2] + p[4]]), bigAt = hash(32, bigRects, 32);
  const wild = (x, z) => !inBox(plotsAt(x, z), x, z, 15) && !inBox(homesAt(x, z), x, z, 15);
  const kept = (x, z) => FARV && inBox(bigAt(x, z), x, z, 30);   // test link: land around the big civic buildings is a kept lawn, no wild groves
  CZ.groves = new Map();   // grove centres per square: where butterflies and fireflies gather
  const CELL = 15;
  CZ.nature = (k, ox, oz, put) => { let sd = (k * 2654435761) >>> 0 || 1; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; const groves = [];
    const tryPut = (kind, x, z, s, rot, tree) => { if (tree ? !okTree(x, z) : !okSmall(x, z)) return false; const set = shapesN[kind]; emit(put, set[Math.floor(rnd() * set.length)], x, z, rot == null ? rnd() * 6.283 : rot, s); return true; };
    for (let x = ox; x < ox + TILE; x += CELL) for (let z = oz; z < oz + TILE; z += CELL) {
      const cx = x + 2 + rnd() * (CELL - 4), cz = z + 2 + rnd() * (CELL - 4), roll = rnd();
      if (Math.abs(cx) > 7800 || cz < COAST.shore + 14 || !greenAt(cx, cz)) continue;
      const town = kept(cx, cz), park = !town && inPark(cx, cz), open = !town && !park && wild(cx, cz);
      if (park || open) {
        if (roll > (park ? 0.78 : 0.5)) continue;
        let trees = 0; const nT = 1 + Math.floor(rnd() * 3);
        for (let t = 0; t < nT; t++) { const a = rnd() * 6.283, r = t ? 3 + rnd() * 3 : 0, tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r, kind = rnd() < (open ? 0.5 : 0.3) ? 'pine' : rnd() < 0.85 ? 'roundTree' : 'fruitTree';
          if (tryPut(kind, tx, tz, 0.8 + rnd() * 0.45, null, true)) { trees++; for (let b = 0; b < 2; b++) { const ba = rnd() * 6.283, br = 1.8 + rnd() * 1.2; tryPut('bush', tx + Math.cos(ba) * br, tz + Math.sin(ba) * br, 0.7 + rnd() * 0.4); } } }
        if (!trees && !park) continue;
        const fa = rnd() * 6.283, fx = cx + Math.cos(fa) * 4.5, fz = cz + Math.sin(fa) * 4.5;   // wildflowers beside the grove
        for (let f = 0; f < 6; f++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 2.4; tryPut('flowers', fx + Math.cos(a) * r, fz + Math.sin(a) * r, 0.9); }
        for (let g = 0; g < 4; g++) { const a = rnd() * 6.283, r = 1 + rnd() * 3; tryPut('tuft', cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.9 + rnd() * 0.3); }
        if (rnd() < 0.25) tryPut('rock', cx + 2.2, cz - 1.4, 0.8 + rnd() * 0.4);
        groves.push([cx, cz, park ? 1 : 0]);
      } else if (roll < 0.06) {   // a lawn in town: one neat round flower bed, nothing else
        if (!okSmall(cx, cz) || !okSmall(cx + 1.6, cz) || !okSmall(cx - 1.6, cz)) continue;
        tryPut('bush', cx, cz, 0.6, 0);
        for (let f = 0; f < 10; f++) { const a = f / 10 * 6.283; tryPut('flowers', cx + Math.cos(a) * 1.3, cz + Math.sin(a) * 1.3, 0.75, a); }
      } }
    CZ.groves.set(k, groves); };
  CZ.shp = { tri, box, ball, cone, cyl, disc, emit };
  CZ.okGrass = okSmall;   // 29 Nov: where the lush grass (6l) may grow in town: the same free grass as the small nature things   // 28 Nov: the forest (6i) uses the same recipes
}

// ---------- 5. day and night (the style guide's table) ----------
const TOD = [
  [0, '#2a3566', '#151d40', '#0b1129', '#a9bdff', 0.42, '#4a5c98', '#1a1f30', 0.66, 1], [5.3, '#2c3466', '#151d40', '#0b112a', '#a9bdff', 0.40, '#4a5c98', '#1a1f30', 0.64, 1],
  [6.4, '#f2b08c', '#8a7fb0', '#33406e', '#ffb27a', 0.75, '#9aa5cc', '#4b4038', 0.60, 0.5], [7.4, '#f7dcc0', '#a9cdea', '#6f9fd2', '#ffd9ad', 1.10, '#c4d8ef', '#6b6b55', 0.62, 0.08],
  [9.5, '#eef4f2', '#b6d8ef', '#79acdd', '#fff3e0', 1.35, '#d8e9fb', '#6f7a55', 0.64, 0], [14, '#f1f4ee', '#b3d6ee', '#76a9dc', '#ffffff', 1.40, '#dcecff', '#6f7a55', 0.64, 0],
  [16, '#f6e6cc', '#b9d1e6', '#7fa6d4', '#ffe6c0', 1.25, '#d9e2f0', '#776d55', 0.62, 0], [17.0, '#ffc690', '#e8a9a2', '#7d84bf', '#ffad66', 1.00, '#cfc4da', '#6b5245', 0.58, 0.12],
  [17.8, '#f38a68', '#7a5c97', '#2c3468', '#ff8a5c', 0.60, '#a291bd', '#3f3240', 0.56, 0.5], [18.7, '#3b3f78', '#1d2550', '#0d1330', '#a9bdff', 0.42, '#4f5e99', '#1a1f30', 0.62, 0.9],
  [20, '#2a3566', '#151d40', '#0b1129', '#a9bdff', 0.42, '#4a5c98', '#1a1f30', 0.66, 1], [24, '#2a3566', '#151d40', '#0b1129', '#a9bdff', 0.42, '#4a5c98', '#1a1f30', 0.66, 1]];
const LIGHT = PH ? 0.8 : 0.78, SUND = new T.Vector3(0, 1, 0); let night = 0, fixedHour = null;
const mixHex = (a, b, t, out) => out.copy(lin(a)).lerp(lin(b), t);
function applyTime(h) { let i = 0; while (i < TOD.length - 2 && TOD[i + 1][0] <= h) i++; const A = TOD[i], B = TOD[i + 1], t = Math.min(1, Math.max(0, (h - A[0]) / (B[0] - A[0])));
  mixHex(A[1], B[1], t, skyU.bot.value); mixHex(A[2], B[2], t, skyU.mid.value); mixHex(A[3], B[3], t, skyU.top.value);
  mixHex(A[4], B[4], t, sun.color); sun.intensity = (A[5] + (B[5] - A[5]) * t) * LIGHT; mixHex(A[6], B[6], t, hemi.color); mixHex(A[7], B[7], t, hemi.groundColor); hemi.intensity = (A[8] + (B[8] - A[8]) * t) * LIGHT;
  night = A[9] + (B[9] - A[9]) * t; SHU.uLit.value = 1 - night * 0.65; S3.fog.color.copy(skyU.bot.value).lerp(skyU.mid.value, 0.35);
  { const k = 0.6 * Math.max(0, 1 - night * 1.6);   // 7 Dec (Dev): keep the sunset sky, but light the world more neutrally (ground, walls and people stay apart)
    if (k > 0) { sun.color.lerp(lin('#ffeccc'), k); hemi.color.lerp(lin('#dcecff'), k); hemi.groundColor.lerp(lin('#6f7a55'), k); sun.intensity = Math.max(sun.intensity, 1.2 * LIGHT * k / 0.6); hemi.intensity = Math.max(hemi.intensity, 0.62 * LIGHT * k / 0.6); S3.fog.color.lerp(lin('#e6e0d0'), k * 0.6); } }
  MS[B_GLASS].color.copy(lin('#2c3644')).lerp(lin('#ffcc73'), night); MS[B_WARM].color.copy(lin('#e8b45e')).lerp(lin('#ffd890'), night); MS[B_LAMP].color.copy(lin('#f6d27a')).lerp(lin('#fff0c0'), night); MS[B_WATER].color.setRGB(1, 1, 1).lerp(WNIGHT, night);
  glowMat.opacity = 0.12 + 0.88 * night; stars.material.opacity = Math.max(0, night - 0.3) / 0.7;
  if (FARV) { glowMat.visible = night > 0.04; stars.visible = stars.material.opacity > 0; }   // test link: by day the window glow and stars are not drawn at all (one less draw per square)
  const day = h > 6.2 && h < 18.1, a = Math.min(1, Math.max(0, (h - 6.4) / 11.5)) * Math.PI; SUND.set(day ? -Math.cos(a) : 0.35, day ? Math.max(0.12, Math.sin(a)) : 0.85, day ? 0.35 : -0.4).normalize();
  disc.material.color.set(day ? '#fff1c8' : '#dfe6ff'); disc.scale.setScalar(day ? 80 : 46);
  $('czIco').textContent = night > 0.6 ? '🌙' : (h > 16.5 && h < 18.5) || (h > 5.5 && h < 7.5) ? '🌇' : '☀️'; }
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
function tick() { const h = fixedHour == null ? hourNow() : fixedHour; applyTime(h); const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60), d = new Date();
  $('czCt').textContent = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + ((hh % 12) || 12) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' am' : ' pm'); }
document.querySelectorAll('#czTimes button').forEach(b => b.onclick = () => { document.querySelectorAll('#czTimes button').forEach(x => x.setAttribute('aria-pressed', x === b)); fixedHour = b.dataset.h === 'live' ? null : +b.dataset.h; tick(); });
if (FIRSTV) { fixedHour = 17; document.querySelectorAll('#czTimes button').forEach(x => x.setAttribute('aria-pressed', false)); }   // 1 Dec: nobody's first look at Vinland is a dark night (live time after that)
// 8 Dec (Dev): the game always starts by day; Settings has Day / Night (saved on this phone)
CZ.dn = v => { v = v === 'night' ? 'night' : 'day'; LS.set('vin_dn', v); fixedHour = v === 'night' ? 21.5 : 13; document.querySelectorAll('#czTimes button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.h === fixedHour)); tick(); };
if (window.__czGame) { fixedHour = LS0('vin_dn') === 'night' ? 21.5 : 13; document.querySelectorAll('#czTimes button').forEach(x => x.setAttribute('aria-pressed', false)); }
tick(); setInterval(tick, 5000);

// ---------- 6. you: a Kenney citizen, walking with the map's own rule ----------
lt.textContent = 'Waking up the citizens…';
if (!window.loadGLB) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'kenney/glb.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const DONORS = ['female-a', 'female-b', 'female-d', 'male-a', 'male-b', 'male-e'];
// 1 Dec: you are the citizen you picked in the lobby's My look (saved look.char, or this phone's vin_char); female-b until you pick
const MYCHAR = (() => { const ok = c => /^(fe)?male-[a-f]$/.test(c || '') && c !== 'male-c'; let c = null; try { c = localStorage.getItem('vin_char'); } catch (e) {} if (ok(c)) return c; const u = SESS() && String(SESS().user).toLowerCase(), l = u && window.VLOOKS && window.VLOOKS[u]; return l && ok(l.char) ? l.char : 'female-b'; })();
CZ.meChar = MYCHAR; const lib = {}; await Promise.all(['anim', MYCHAR].map(async n => { lib[n] = await loadGLB(`kenney/chars/${n}.gltf.json`); }));   // 4 Dec (Dev: lighter first load): only you before the game starts; the other citizens come in the background
const libMore = Promise.all(DONORS.filter(n => !lib[n]).map(n => loadGLB(`kenney/chars/${n}.gltf.json`).then(g => { lib[n] = g; }).catch(() => {})));
let ctex; lib.anim.scene.traverse(o => { if (o.isSkinnedMesh && !ctex) ctex = o.material.map; }); if (ctex) ctex.encoding = T.sRGBEncoding;
const cmat = PH ? new T.MeshLambertMaterial({ map: ctex, skinning: true }) : new T.MeshStandardMaterial({ map: ctex, skinning: true, roughness: 0.86, metalness: 0 });
const LOOK = { arm: 0.8, head: 0.78 };   // Dev chose option 3 (27 Nov): person-sized next to our homes, small arms, smaller head
const CLIPS = ['idle', 'walk', 'sprint', 'sit', 'emote-yes', 'emote-no', 'interact-right', 'pick-up'], sizeOfDonor = {};
const blobG = new T.CircleGeometry(0.3, 14), blobM = new T.MeshBasicMaterial({ color: 0x1a2030, transparent: true, opacity: 0.22, depthWrite: false });
function makeCitizen(donor, shadow) { const base = lib.anim, r = base.scene.clone(true), bones = {}, old = []; r.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) old.push(o); }); old.forEach(o => o.parent.remove(o)); r.updateMatrixWorld(true);
  lib[donor].scene.traverse(o => { if (!o.isSkinnedMesh) return; const m = new T.SkinnedMesh(o.geometry, cmat); m.frustumCulled = false; m.castShadow = !!shadow; r.add(m); const sk = new T.Skeleton(o.skeleton.bones.map(b => bones[b.name])); sk.calculateInverses(); m.bind(sk, m.matrixWorld); });
  if (PH || !shadow) { const b = new T.Mesh(blobG, blobM); b.rotation.x = -Math.PI / 2; b.position.y = 0.02; b.userData.blob = 1; b.visible = !shadow; r.add(b); }
  if (!sizeOfDonor[donor]) { r.updateMatrixWorld(true); let y0 = 1e9, y1 = -1e9; const vv = new T.Vector3(); r.traverse(o => { if (!o.isSkinnedMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { vv.fromBufferAttribute(p, i); o.boneTransform(i, vv); vv.applyMatrix4(o.matrixWorld); y0 = Math.min(y0, vv.y); y1 = Math.max(y1, vv.y); } }); sizeOfDonor[donor] = Math.max(0.1, y1 - y0); }
  r.scale.setScalar(2.15 / sizeOfDonor[donor] * (1 + (1 - LOOK.head) * 0.35)); S3.add(r);
  const mixer = new T.AnimationMixer(r), acts = {}; for (const cl of base.animations) if (CLIPS.includes(cl.name)) acts[cl.name] = mixer.clipAction(cl);
  const sized = {}; r.traverse(o => { if (o.isBone && (o.name === 'arm-left' || o.name === 'arm-right' || o.name === 'head')) sized[o.name] = { b: o, rest: o.scale.clone(), k: o.name === 'head' ? LOOK.head : LOOK.arm }; });
  const rest = {}; for (const n in bones) rest[n] = { r: bones[n].rotation.clone(), p: bones[n].position.clone() };   /* 10 Dec (STEP 8): the rest pose, for the code-made emotes */
  const step = dt => { for (const n in sized) sized[n].b.scale.copy(sized[n].rest); mixer.update(dt); if (c.fx && window.VEMO) window.VEMO.fx(c, dt); for (const n in sized) sized[n].b.scale.multiplyScalar(sized[n].k); };   // reset, animate, then shrink once (no stacking)
  const c = { root: r, mixer, step, cur: null, busy: 0, bones, rest, fx: null,
    play(n) { if (c.cur === n || !acts[n]) return; acts[n].reset().setLoop(T.LoopRepeat).fadeIn(0.2).play(); if (c.cur && acts[c.cur]) acts[c.cur].fadeOut(0.2); c.cur = n; },
    once(n) { const a = acts[n]; if (!a) return; if (c.cur && acts[c.cur]) acts[c.cur].fadeOut(0.15); a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.fadeIn(0.15).play(); c.cur = n; c.busy = a.getClip().duration; } };
  c.play('idle'); return c; }
const me = makeCitizen(MYCHAR, true);
let px = 0, pz = 30, yaw = Math.PI, pitch = FARV && innerWidth > innerHeight ? 0.52 : 0.72;   /* 7 Dec (Dev): ~30 degrees down */ me.root.rotation.y = Math.PI;
{ const want = (QS.get('visit') || '').replace(/^@/, '').toLowerCase(), h = want && homes.find(x => (x.user || '').toLowerCase() === want); const mh = !h && !FIRSTV && String((SESS() || {}).user || '').toLowerCase(), hm = mh && homes.find(x => x.status === 'active' && (x.user || '').toLowerCase() === mh);   /* 1 Dec: coming back, you start at your own gate */
  if (h) { px = h.x; pz = h.z + 9; } else if (hm) { px = hm.x; pz = hm.z + 9; } else if ((matchMedia('(pointer: coarse)').matches || PHONE)) { pz = 6; px = 4.5; }   /* 4 Dec: a step to the side, so the first view is the plaza and the city, not the flagpole */   /* 30 Nov: phones start inside the plaza, so the close camera is not behind the welcome arch */ const f = nearestFree(px, pz); px = f[0]; pz = f[1]; }
const keys = {}; addEventListener('blur', () => { for (const k in keys) keys[k] = false; });   // 27 Nov: a key held while you switch windows (or take a screenshot) no longer stays pressed
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; }); addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);   // 28 Nov: typing a name in the menu does not walk you
const stick = $('czStick'), knob = $('czKnob'), joy = { x: 0, y: 0, id: null, cx: 0, cy: 0, t: 0, moved: 0 };
// 30 Nov (Dev: "on mobile ... the controls or the angle its very confusing"): phone controls like the big phone games.
// Left half: put your thumb down anywhere and the stick appears there. Right half: drag to turn the camera, two fingers to zoom.
// A quick tap (no drag) walks you to that spot. While you walk the camera slowly swings in behind you.
const MOB = (matchMedia('(pointer: coarse)').matches || PHONE);   // a phone or tablet (not a laptop with a touch screen)
root.classList.toggle('mob', MOB);
let CBH = null; const camBlockers = (x, z) => {   // standalone things in the scene (the welcome arch, signs, statues): found once, by 32 m cells
  if (!CBH) { CBH = new Map(); const skip = new Set([...tiles.values(), ...natTiles.values()]), bx = new T.Box3(), sp = new T.Sphere();
    for (const o of S3.children) { if (skip.has(o) || o.isLight || o.isCamera || o.isPoints || o.isSprite || o === me.root || !(o.isMesh || o.isGroup) || o.isInstancedMesh) continue; bx.setFromObject(o); if (bx.isEmpty()) continue; bx.getBoundingSphere(sp); if (sp.radius > 40 || sp.radius < 0.5 || bx.max.y < 2.5) continue;
      const k = Math.floor(sp.center.x / 32) + ',' + Math.floor(sp.center.z / 32); (CBH.get(k) || CBH.set(k, []).get(k)).push(o); } }
  const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of CBH.get((Math.floor(x / 32) + i) + ',' + (Math.floor(z / 32) + j)) || []) out.push(o); return out; };
const CCOL = { rc: new T.Raycaster(), o: new T.Vector3(), d: new T.Vector3(), n: 0, k: 1, s: 1 }, TMPV = new T.Vector3();
const PT = { pts: new Map(), pinch: 0, zoom: 1, lookT: 0, tap: null, goal: null };
function stickAt(x, y) { const r = stick.getBoundingClientRect(); stick.style.left = (x - r.width / 2) + 'px'; stick.style.top = (y - r.height / 2) + 'px'; stick.style.bottom = 'auto'; joy.cx = x; joy.cy = y; }
function stickHome() { stick.style.left = stick.style.top = stick.style.bottom = ''; }
function joyStart(e, floating) { joy.id = e.pointerId; joy.t = performance.now(); joy.moved = 0; joy.sx = e.clientX; joy.sy = e.clientY; try { (floating ? R3.domElement : stick).setPointerCapture(e.pointerId); } catch (_) {}
  if (floating) stickAt(e.clientX, e.clientY); else { const r = stick.getBoundingClientRect(); joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2; } stick.classList.add('on'); PT.goal = null; mj(e); }
stick.addEventListener('pointerdown', e => joyStart(e, false));
stick.addEventListener('pointermove', e => { if (e.pointerId === joy.id) mj(e); });
const ej = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; stick.classList.remove('on'); stickHome();
  if (joy.moved < 12 && performance.now() - joy.t < 260) tapWalk(e.clientX, e.clientY); }; stick.addEventListener('pointerup', ej); stick.addEventListener('pointercancel', ej);
function mj(e) { const r = stick.getBoundingClientRect(); let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; joy.moved = Math.max(joy.moved, Math.hypot(e.clientX - joy.sx, e.clientY - joy.sy)); const d = Math.hypot(dx, dy), m = r.width / 2 - 12; if (d > m) { dx *= m / d; dy *= m / d; } joy.x = dx / m; joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; }
let dragged = false; if (FARV || MOB0) addEventListener('resize', () => { if (!dragged) pitch = MOB0 ? (innerWidth > innerHeight ? 0.52 : 0.56) : innerWidth > innerHeight ? 0.52 : 0.72; });   // test link: turning the phone sideways gives the look-ahead camera
if (MOB) pitch = innerWidth > innerHeight ? 0.52 : 0.56;
const WV = { on: false, w: 0 };   // 7 Dec (Dev): at a job the camera rises to a work view, and glides back when you walk away
R3.domElement.addEventListener('wheel', e => { if (DR.on || MOB) return; e.preventDefault(); PT.zoom = Math.max(0.55, Math.min(2.2, PT.zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });   // laptops: scroll to zoom
let look = null; R3.domElement.addEventListener('pointerdown', e => {
  if (MOB && e.pointerType !== 'mouse' && !DR.on) { if (e.clientX < innerWidth * 0.45 && joy.id == null && !PT.pts.size) { joyStart(e, true); return; }
    PT.pts.set(e.pointerId, [e.clientX, e.clientY]); if (PT.pts.size === 2) { const [a, b] = [...PT.pts.values()]; PT.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); look = null; PT.tap = null; return; }
    PT.tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; }
  look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (e.pointerId === joy.id && !stick.contains(e.target)) { mj(e); return; }
  if (PT.pts.has(e.pointerId)) { PT.pts.set(e.pointerId, [e.clientX, e.clientY]); if (PT.pts.size === 2) { const [a, b] = [...PT.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (PT.pinch > 0 && d > 0) PT.zoom = Math.max(0.55, Math.min(2.2, PT.zoom * PT.pinch / d)); PT.pinch = d; return; } }
  if (PT.tap && PT.tap.id === e.pointerId && Math.hypot(e.clientX - PT.tap.x, e.clientY - PT.tap.y) > 12) PT.tap = null;
  if (!look || e.pointerId !== look.id) return; dragged = true; PT.lookT = performance.now(); yaw -= (e.clientX - look.x) * (MOB ? 0.008 : 0.006); pitch = Math.min(1.15, Math.max(FARV || MOB ? 0.14 : 0.3, pitch + (e.clientY - look.y) * 0.004)); look.x = e.clientX; look.y = e.clientY; });
addEventListener('pointerup', e => { if (e.pointerId === joy.id && !stick.contains(e.target)) ej(e); if (PT.pts.delete(e.pointerId) && PT.pts.size < 2) PT.pinch = 0;
  if (PT.tap && PT.tap.id === e.pointerId) { if (performance.now() - PT.tap.t < 260) tapWalk(e.clientX, e.clientY); PT.tap = null; } if (look && e.pointerId === look.id) look = null; });
addEventListener('pointercancel', e => { if (e.pointerId === joy.id) ej(e); PT.pts.delete(e.pointerId); if (PT.pts.size < 2) PT.pinch = 0; PT.tap = null; if (look && e.pointerId === look.id) look = null; });
// tap to walk: a small ring shows where you are going; any stick or key cancels it
const goalRing = new T.Mesh(new T.RingGeometry(0.55, 0.8, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false })); goalRing.visible = false; goalRing.renderOrder = 4; S3.add(goalRing);
const tapRC = new T.Raycaster(), tapN = new T.Vector2(), tapPl = new T.Plane(new T.Vector3(0, 1, 0), -0.12), tapP = new T.Vector3();
function tapWalk(cx, cy) { if (driving || DR.on || sitting) return; const r = R3.domElement.getBoundingClientRect(); tapN.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); tapRC.setFromCamera(tapN, CAM);
  if (!tapRC.ray.intersectPlane(tapPl, tapP)) return; const d = Math.hypot(tapP.x - px, tapP.z - pz); if (d < 1.2 || d > 90) return; PT.goal = { x: tapP.x, z: tapP.z, best: d, t: 0 }; goalRing.position.set(tapP.x, 0.16 + (CZ.terrain ? CZ.terrain.hAt(tapP.x, tapP.z) : 0), tapP.z); goalRing.visible = true; }
let running = false; $('czRun').onclick = () => { running = !running; $('czRun').setAttribute('aria-pressed', running); };

// ---------- 6b. names over shops and homes near you (the same names the map shows) ----------
const tagCss = document.createElement('style'); tagCss.textContent = `#czTags { position: absolute; inset: 0; pointer-events: none; z-index: 2; overflow: hidden; }
#czTags div { position: absolute; left: 0; top: 0; white-space: nowrap; border-radius: 999px; padding: 2px 9px; font: 600 11px/1.3 Poppins, system-ui, sans-serif; background: rgba(255,250,240,.9); color: #14233f; will-change: transform; }
#czTags div.shop { background: #2f2b28; color: #fbf6ec; font-size: 12px; } #czTags div.shop b { font-weight: 700; margin-right: 4px; }`;
document.head.appendChild(tagCss);
const tagsEl = document.createElement('div'); tagsEl.id = 'czTags'; root.appendChild(tagsEl);
const labelled = [];
try { shops.forEach(s => s.lp && s.el && labelled.push({ x: s.x + Math.sin(s.ry || 0) * 4.4, y: 4.2, z: s.z + Math.cos(s.ry || 0) * 4.4, el: s.el, shop: true, sp: s.n })); } catch (e) {}   /* 10 Dec (STEP 7): the game's sign sits above the door (the map's label floats over the roof, too high for the game camera) */
homes.forEach(h => { if (h.lp && h.el && h.status === 'active' && !h.shopRef) labelled.push({ x: h.lp.x, y: Math.min(h.lp.y, 8.5), z: h.lp.z, el: h.el, shop: false }); });
const lgrid = new Map(); labelled.forEach(l => { const k = Math.floor(l.x / 40) * 100003 + Math.floor(l.z / 40); (lgrid.get(k) || lgrid.set(k, []).get(k)).push(l); });
const tagPool = []; for (let i = 0; i < 14; i++) { const d = document.createElement('div'); d.hidden = true; tagsEl.appendChild(d); tagPool.push(d); }
const PV = new T.Vector3();
function drawTags() { const near = [], gx = Math.floor(px / 40), gz = Math.floor(pz / 40);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) (lgrid.get((gx + i) * 100003 + gz + j) || []).forEach(l => { const d = Math.hypot(l.x - px, l.z - pz); if (d < (l.shop ? 70 : 42)) near.push([d * (l.shop ? 0.5 : 1), l]); });
  near.sort((a, b) => a[0] - b[0]); let k = 0;
  for (const [, l] of near) { if (k >= tagPool.length) break; PV.set(l.x, l.y, l.z).project(CAM); if (PV.z > 1 || Math.abs(PV.x) > 1.05 || Math.abs(PV.y) > 1.05 || (1 - PV.y) / 2 * innerHeight < 74 || onHud((PV.x + 1) / 2 * innerWidth, (1 - PV.y) / 2 * innerHeight, tagW(l.el.textContent) * (l.shop ? 1.1 : 1), l.shop ? 26 : 22)) continue; /* 28 Nov: not under the top bar; 8 Dec: never on the HUD */
    const si = l.sp && CZ.shopv && CZ.shopv.info.get(l.sp), src = l.el.textContent + (si ? ':' + si.name + si.level : '');   /* 10 Dec (STEP 7): shop type + stars for the shop level */
    const el = tagPool[k++]; if (el.dataset.src !== src) { el.dataset.src = src; el.textContent = ''; const kids = l.el.querySelectorAll('b, span');
      if (l.shop && kids.length) kids.forEach((c, ci) => { const n = document.createElement(c.tagName.toLowerCase()); n.textContent = si ? (ci === 0 ? (si.named ? si.name : si.type) : '@' + si.owner) : c.textContent;   /* named by the owner: the name on the sign */ el.appendChild(n); }); else el.textContent = l.el.textContent;
      if (si) el.insertAdjacentHTML('beforeend', CZ.shopv.stars(si.level)); }
    el.className = l.shop ? 'shop' : ''; el.hidden = false; el.style.transform = `translate(${((PV.x + 1) / 2 * innerWidth).toFixed(0)}px,${((1 - PV.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%,-100%)`; }
  for (; k < tagPool.length; k++) if (!tagPool[k].hidden) tagPool[k].hidden = true; }

// ---------- 6c. chimney smoke from the homes around you ----------
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const chimneys = []; for (let i = 0; i < chimTops.length; i += 3) chimneys.push([chimTops[i], chimTops[i + 1], chimTops[i + 2]]);
const PUFFS = 4, MAXCH = PH ? 10 : 18, smoke = new T.InstancedMesh(new T.IcosahedronGeometry(0.42, 0), MAT({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), MAXCH * PUFFS);
smoke.frustumCulled = false; smoke.count = 0; S3.add(smoke); let smokeT = 0, nearCh = [];
const SQ = new T.Quaternion(), SV = new T.Vector3(), SS = new T.Vector3();
function drawSmoke(dt) { if (RM) return; smokeT += dt;
  if (!nearCh.length || Math.floor(smokeT * 2) !== Math.floor((smokeT - dt) * 2)) nearCh = chimneys.map(c => [Math.hypot(c[0] - px, c[2] - pz), c]).filter(a => a[0] < 70).sort((a, b) => a[0] - b[0]).slice(0, MAXCH).map(a => a[1]);
  let n = 0; nearCh.forEach((c, ci) => { for (let p = 0; p < PUFFS; p++) { const life = ((smokeT * 0.4 + p / PUFFS + ci * 0.37) % 1), s = 0.5 + life * 1.3;
    smoke.setMatrixAt(n++, M4.compose(SV.set(c[0] + Math.sin(life * 3 + ci) * 0.5 + life * 0.8, c[1] + life * 3.2, c[2] + life * 0.5), SQ.identity(), SS.set(s, s, s))); } });
  smoke.count = n; smoke.instanceMatrix.needsUpdate = true; smoke.material.opacity = 0.5 - night * 0.25; }

// ---------- 6d. people: real citizens near you (Kenney), in the map's own places ----------
// Shop owners at their shop door, staff beside them, police in front of HQ, people on the map's own benches, walkers on pavements.
// A small pool is reused as you move, so a phone only ever animates a dozen people.
const hashS = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const CHAR_OK = c => /^(fe)?male-[a-f]$/.test(c || '') && c !== 'male-c', libWant = new Set();
const donorOf = u => { const l = u && window.VLOOKS && window.VLOOKS[String(u).toLowerCase()], c = l && l.char;   /* 7 Dec (Dev: "other players see my look"): the citizen they picked in My Look */
  if (CHAR_OK(c)) { if (lib[c]) return c; if (!libWant.has(c)) { libWant.add(c); loadGLB(`kenney/chars/${c}.gltf.json`).then(g => { lib[c] = g; }).catch(() => {}); } }
  const d = DONORS[hashS(u || 'x') % DONORS.length]; return lib[d] ? d : MYCHAR; };   // until the others load, people near you borrow your look
const LOOKALIKE = { 'female-b': 'female-d', 'female-d': 'female-b' };   // 9 Dec (Dev: "same look"): same orange hair, so too close to tell apart from behind
const likeMe = d => d === CZ.meChar || d === LOOKALIKE[CZ.meChar];
const donorAlt = u => { const d = donorOf(u); if (!likeMe(d)) return d; const alt = DONORS.filter(n => !likeMe(n) && lib[n]); return alt.length ? alt[hashS(u || 'x') % alt.length] : d; };   // 8 Dec (Dev): people near you never wear your look (9 Dec: the look you wear NOW, not the one you started with)
CZ.reLook = () => { placed.forEach(c => give(c.d, c)); placed.clear(); walkersK.forEach(w => { if (w.c) give(w.d, w.c); w.c = null; }); refreshPeople(); };   // you changed your look: re-dress the people near you   // 8 Dec (Dev): people near you don't wear your exact look when another citizen model is there
const UPV3 = new T.Vector3(0, 1, 0), spots = [];
try { shops.forEach(s => { if (!s.owner) return; const o = new T.Vector3(1.9, 0, 3.6).applyAxisAngle(UPV3, s.ry || 0); spots.push({ x: s.x + o.x, z: s.z + o.z, ry: (s.ry || 0) + 0.25, user: s.owner.user, role: s.job || 'Shop owner', pose: 'idle', own: !!s.el });
  (s.staff || []).forEach((w, j) => { const q = new T.Vector3(j ? 3.2 : -1.9, 0, j ? 4.2 : 3.6).applyAxisAngle(UPV3, s.ry || 0); spots.push({ x: s.x + q.x, z: s.z + q.z, ry: (s.ry || 0) - 0.3, user: w.user, role: 'works here', pose: 'idle' }); }); }); } catch (e) {}
try { (standers || []).forEach(st => spots.push({ x: st.x, z: st.z, ry: 0, user: st.h.user, role: 'Police', pose: 'idle' })); } catch (e) {}
const activeUsers = homes.filter(h => h.status === 'active' && h.user).map(h => h.user);
const pickUser = () => activeUsers[Math.floor(Math.random() * activeUsers.length)] || 'citizen';
// 8 Dec (Dev): walkers are citizens who live near where they walk, and their tag shows their number. Grouped by map square once, here.
const NUMOF = new Map(), LIVE = new Map(); homes.forEach(h => { if (h.status !== 'active' || !h.user || /^(_mrdevsingh|padhalikhajaatt)$/i.test(h.user)) return; const n = h.cn || h.n; if (n) NUMOF.set(h.user, n); const k = tkey(h.x, h.z); (LIVE.get(k) || LIVE.set(k, []).get(k)).push(h.user); if (h.el && !h.shopRef) h.el.textContent = '@' + h.user + (n ? ' · Nº ' + n : ''); });   // 8 Dec (Dev): house tags in the game use the one name-tag format too: "@handle · Nº 1234"
const pickNear = (x, z) => { const L = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = LIVE.get(tkey(x + i * TILE, z + j * TILE)); if (a) L.push(a); } const n = L.reduce((s, a) => s + a.length, 0); if (!n) return pickUser();
  let r = Math.floor(Math.random() * n); for (const a of L) { if (r < a.length) return a[r]; r -= a.length; } return pickUser(); };
try { const bp = new T.Vector3(), bq = new T.Quaternion(), bs = new T.Vector3(); (LIFE.mats && LIFE.mats.bench || []).forEach((m, i) => { m.decompose(bp, bq, bs); const ry = new T.Euler().setFromQuaternion(bq, 'YXZ').y;
  if (i % 3 === 0) spots.push({ x: bp.x, z: bp.z, ry, user: activeUsers[hashS('bench' + i) % Math.max(1, activeUsers.length)], role: '', pose: 'sit', y: 0.22 }); }); } catch (e) {}
const spotGrid = new Map(); spots.forEach(sp => { const k = Math.floor(sp.x / 50) * 100003 + Math.floor(sp.z / 50); (spotGrid.get(k) || spotGrid.set(k, []).get(k)).push(sp); });
const freeBy = {}, fb = d => freeBy[d] || (freeBy[d] = []);
const take = d => { const c = fb(d).pop() || makeCitizen(d, false); c.d = d; return c; }, give = (d, c) => { c.root.visible = false; if (c.spK && window.VEMO) window.VEMO.special(c, ''); if (c.acc) { if (window.VinAcc) VinAcc.clear(c.root); c.acc = ''; } fb(c.d || d).push(c); };
// 7 Dec (Dev): hats and extras (kenney/acc.js) on every citizen whose saved look has them, so everyone sees yours
const ACCM = new Map(), accMat = h => ACCM.get(h) || ACCM.set(h, new T.MeshLambertMaterial({ color: lin(h) })).get(h);
function dressUp(c, u) { const lu = String(u || '').toLowerCase(), j = CZ.JOBS && CZ.JOBS[lu], l0 = u && window.VLOOKS && window.VLOOKS[lu], l = j ? Object.assign({}, l0, { job: j[0] }) : l0, k = l && (l.job || l.hat && l.hat !== 'none' || l.acc && l.acc !== 'none') ? [l.hat, l.acc, l.hatColor, l.job].join('|') : '';   // 9 Dec (STEP 4): a job's uniform (the driver's cap) too
  { const sp = (l0 && l0.special) || ''; if (window.VEMO && (c.spK || '') !== sp) window.VEMO.special(c, sp); }   // 10 Dec (STEP 8): everyone sees your special look
  if (c.acc === k || !window.VinAcc) return; if (k) VinAcc.apply(c.root, l, accMat); else VinAcc.clear(c.root); c.acc = k; }
const STATIC_N = PH ? 6 : 12, WALK_N = PH ? 6 : 10, RD = ROADS.concat((window.VIN_DRIVE || []).map(r => [r.x1 - r.x0 - 3, r.z1 - r.z0 - 3, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2])).map(([w, d, x, z]) => ({ w, d, x, z, ax: w >= d, L: Math.max(w, d), W: Math.min(w, d) })).filter(r => r.L > 20 && r.W >= 4);   // 8 Dec: + the New City, highway and Brookhaven streets, so every stop has people walking by
const placed = new Map(), walkersK = [];
libMore.then(() => CZ.reLook());   // the real looks are here: re-place the people near you
let TSQ = null; const townSq = () => TSQ || (TSQ = ((CZ.day1 && CZ.day1.stops) || []).filter(s => s.id === 'brook' || s.id === 'ash').map(s => { const dx = s.fx - s.x, dz = s.fz - s.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, ax = Math.abs(ux) < Math.abs(uz); return { x: s.x - ux * 7, z: s.z - uz * 7, w: ax ? 40 : 4, d: ax ? 4 : 40, ax, L: 40, W: 4 }; }));   // 8 Dec (Dev): the market towns' streets are not in the road list, so people stroll across the square behind the bus stop
function refreshPeople() { const gx = Math.floor(px / 50), gz = Math.floor(pz / 50), near = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) (spotGrid.get((gx + i) * 100003 + gz + j) || []).forEach(sp => { const d = Math.hypot(sp.x - px, sp.z - pz); if (d < 75) near.push([d, sp]); });
  near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, STATIC_N).map(a => a[1]));
  for (const [sp, c] of placed) if (!want.has(sp)) { give(donorOf(sp.user), c); placed.delete(sp); }
  for (const sp of want) if (!placed.has(sp)) { if (sp.pose !== 'sit' && !sp.fixed) { const f = nearestFree(sp.x, sp.z); sp.x = f[0]; sp.z = f[1]; sp.fixed = true; } const c = take(donorAlt(sp.user)); dressUp(c, sp.user); c.root.position.set(sp.x, sp.y || 0.12, sp.z); c.root.rotation.y = sp.ry; c.root.visible = true; c.play(sp.pose); c.spot = sp; placed.set(sp, c); }
  // walkers: each on a pavement near you, real names
  while (walkersK.length < WALK_N) walkersK.push({ c: null });
  for (const w of walkersK) { const far = !w.c || Math.hypot(w.c.root.position.x - px, w.c.root.position.z - pz) > 95;
    if (!far) continue; let rs = RD.filter(r => Math.abs(r.x - px) < 70 + r.w / 2 && Math.abs(r.z - pz) < 70 + r.d / 2); if (!rs.length) rs = townSq().filter(r => Math.hypot(r.x - px, r.z - pz) < 70); if (!rs.length) continue;
    if (w.c) give(w.d, w.c); const r0 = rs[Math.floor(Math.random() * rs.length)]; w.user = pickNear(r0.x, r0.z); for (let t = 0; t < 4 && CZ.hid && CZ.hid.has(String(w.user).toLowerCase()); t++) w.user = pickUser(); w.d = donorAlt(w.user); w.c = take(w.d); dressUp(w.c, w.user); w.c.root.visible = true; w.r = r0; w.side = Math.random() < 0.5 ? 1 : -1; for (let tr = 0; tr < 8; tr++) { w.s = Math.random() - 0.5; const ax = r0.ax, q = w.s * r0.L, wx = ax ? r0.x + q : r0.x, wz = ax ? r0.z : r0.z + q; if (!walkersK.some(o => o !== w && o.c && o.r && (o.r === r0 ? Math.abs(o.s - w.s) * r0.L < 6 : Math.hypot(o.c.root.position.x - wx, o.c.root.position.z - wz) < 5))) break; }   /* 8 Dec: start a few metres from the others, so each one's tag has room */ w.dir = Math.random() < 0.5 ? 1 : -1; w.v = 1.1 + Math.random() * 0.5; w.pause = 0; w.lat = 0; w.latT = 0; w.clr = 0; } }
// 8 Dec (Dev): walkers keep ~1 m from you, from each other and from people standing still: they step aside to walk round, or wait a moment
const GAP = 1.6;   // 9 Dec (Dev): nobody comes closer to you than this (walkers and people standing)
const blockerAt = (w, x, z) => { if (!driving && Math.hypot(x - px, z - pz) < GAP) return [px, pz]; for (const o of walkersK) if (o !== w && o.c && Math.hypot(o.c.root.position.x - x, o.c.root.position.z - z) < 1.05) return [o.c.root.position.x, o.c.root.position.z];
  for (const c of placed.values()) if (Math.hypot(c.root.position.x - x, c.root.position.z - z) < 1.05) return [c.root.position.x, c.root.position.z]; return null; };
const crowdAt = (w, x, z) => { if (!driving && Math.hypot(x - px, z - pz) < GAP && Math.hypot(x - px, z - pz) < Math.hypot(w.c.root.position.x - px, w.c.root.position.z - pz)) return true;   // 9 Dec: only blocks a step that comes closer, so a walker you land on walks away
  if (!driving && Math.hypot(x - px, z - pz) < GAP) return false; for (const o of walkersK) if (o !== w && o.c && Math.hypot(o.c.root.position.x - x, o.c.root.position.z - z) < 1.05) return true;
  for (const c of placed.values()) if (Math.hypot(c.root.position.x - x, c.root.position.z - z) < 1.05) return true; return false; };
function stepPeople(dt) {
  for (const w of walkersK) { if (!w.c) continue; const r = w.r, c = w.c, posAt = (s2, lat) => { const off = w.side * (r.W / 2 + 0.9 + lat), along = s2 * r.L; return [r.ax ? r.x + along : r.x + off, r.ax ? r.z + off : r.z + along]; };
    w.lat += Math.max(-dt * 1.6, Math.min(dt * 1.6, w.latT - w.lat));
    if (w.pause > 0) { w.pause -= dt; c.play('idle'); } else { const ns = w.s + w.dir * w.v * dt / r.L, [nx, nz] = posAt(ns, w.lat);
      if (Math.abs(ns) > 0.48 || !freeAt(nx, nz)) { w.dir *= -1; w.pause = 1 + Math.random() * 3; }
      else { const ah = posAt(w.s + w.dir * 1.3 / r.L, w.lat); if (crowdAt(w, ah[0], ah[1]) || crowdAt(w, nx, nz)) { w.clr = 0;
          // 9 Dec (Dev: a walker got stuck behind you): step far enough to the side of whoever is in the way (~1.45 m from them), the nearer free side first; still stuck after 2.5 s → turn back
          const ob = blockerAt(w, ah[0], ah[1]) || blockerAt(w, nx, nz), base = r.ax ? r.z : r.x, lo = ob ? ((r.ax ? ob[1] : ob[0]) - base) / w.side - (r.W / 2 + 0.9) : 0;
          const ts = ob ? [lo + GAP + 0.15, lo - GAP - 0.15].sort((p, q) => Math.abs(p) - Math.abs(q)) : [w.latT ? 0 : 1.15]; for (const t of ts) { const q = posAt(w.s, t); if (t > -0.7 && t < 3 && freeAt(q[0], q[1]) && !crowdAt(w, q[0], q[1])) { w.latT = t; break; } }
          if (crowdAt(w, nx, nz)) { w.pause = 0.5; c.play('idle'); if ((w.stk = (w.stk || 0) + 0.5) > 2.5) { w.dir *= -1; w.stk = 0; } } else { w.s = ns; w.stk = 0; c.play('walk'); } }
        else { w.s = ns; c.play('walk'); if (w.latT && (w.clr += dt) > 2) { const q = posAt(w.s, 0); if (!crowdAt(w, q[0], q[1])) w.latT = 0; } } } }
    const [x, z] = posAt(w.s, w.lat); c.root.position.set(x, 0.12, z); c.root.rotation.y = r.ax ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (w.dir > 0 ? 0 : Math.PI);
    c.step(dt); }
  // 9 Dec (Dev: a citizen stood inside you): someone standing still steps back to ~1.3 m when you come close, and goes back to their spot once you leave
  for (const [sp, c] of placed) { if (sp.pose === 'sit') continue; const P = c.root.position, dx = P.x - px, dz = P.z - pz, d = Math.hypot(dx, dz);
    if (!driving && d < GAP) { const ux = d > 0.05 ? dx / d : Math.sin(sp.ry || 0), uz = d > 0.05 ? dz / d : Math.cos(sp.ry || 0), nx = px + ux * GAP, nz = pz + uz * GAP; if (freeAt(nx, nz)) P.set(nx, P.y, nz); else { const f = nearestFree(px + ux * 1.6, pz + uz * 1.6); P.set(f[0], P.y, f[1]); } }
    else if ((P.x !== sp.x || P.z !== sp.z) && Math.hypot(sp.x - px, sp.z - pz) > GAP + 0.4) { const k = Math.min(1, dt * 2); P.set(P.x + (sp.x - P.x) * k, P.y, P.z + (sp.z - P.z) * k); if (Math.hypot(sp.x - P.x, sp.z - P.z) < 0.02) P.set(sp.x, P.y, sp.z); } }
  { const C = CAM.position, dm = Math.hypot(px - C.x, pz - C.z), far = P => { const d = Math.hypot(P.x - C.x, P.z - C.z); return d > 4.5 || d > dm; };   // 9 Dec: someone between the camera and you, close to the camera, would fill a corner of the screen: hidden till the camera moves on
    for (const c of placed.values()) c.root.visible = far(c.root.position); for (const w of walkersK) if (w.c) w.c.root.visible = far(w.c.root.position); }
  for (const c of placed.values()) { if (c.busy > 0) { c.busy -= dt; if (c.busy <= 0) c.play(c.spot.pose); } else if (c.spot.pose === 'idle' && Math.random() < dt * 0.04) c.once('emote-yes'); c.step(dt); } }
// names over people close to you
const ppl = document.createElement('style'); ppl.textContent = '#czTags div.npc { background: rgba(255,250,240,.85); font-size: 11px; font-weight: 600; } #czTags div.npc i { font-style: normal; opacity: .65; margin-left: 4px; }'
  + ' #czTags div.npc b { font-weight: inherit; } #czTags div.npc.nn { display: flex; white-space: nowrap; max-width: 168px; } #czTags div.npc.nn b { font: inherit; min-width: 0; overflow: hidden; text-overflow: ellipsis; } #czTags div.npc.nn i { flex: none; margin-left: 0; } #czTags div.npc.nn.jb { max-width: 320px; }';   /* 8 Dec (Dev): "@handle · Nº 1234" on one line; a long handle ends in … before the number */ document.head.appendChild(ppl);
const npcPool = []; for (let i = 0; i < 14; i++) { const d = document.createElement('div'); d.className = 'npc'; d.hidden = true; tagsEl.appendChild(d); npcPool.push(d); }
// 8 Dec (Dev): a world name tag never sits on any HUD piece (Mira's face, the tasks, the buttons, the map...). Tag box: centre x, bottom y, width, height.
const HUDR = { t: 0, r: [] }; const HUDIDS = ['czMap', 'czToday', 'czMis', 'czGuide', 'czCit', 'czPurse', 'czMe', 'czMailB', 'czAct', 'czRun', 'czCarB', 'czEmo', 'czPhoto', 'czEmoM', 'czMiraR', 'czHint', 'czStick', 'czTip'];   // 8 Dec: not czPins (it covers the whole screen, so it hid every name tag)
const onHud = (x, y, w = 90, h = 22) => { const n = performance.now(); if (n - HUDR.t > 300) { HUDR.t = n; HUDR.r = HUDIDS.map(id => document.getElementById(id)).filter(e => e && !e.hidden && e.offsetParent && !e.classList.contains('off')).filter(e => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; }).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height); }
  const l = x - w / 2, t = y - h; return HUDR.r.some(r => l < r.right + 6 && l + w > r.left - 6 && t < r.bottom + 6 && y > r.top - 6); };
const tagW = t => String(t).length * 6.8 + 22;
function drawPeopleTags() { const list = [];
  const tagOff = u => { const l = window.VLOOKS && window.VLOOKS[String(u).toLowerCase()]; return !!(l && l.tag === 'hide'); };   /* 7 Dec (Dev): Settings, hide my handle on the map */
  const nn = u => { const j = CZ.JOBS && CZ.JOBS[String(u).toLowerCase()]; if (j && j[0] === 'driver') return '\u00a0· Delivery Driver · ' + j[1]; return NUMOF.has(u) ? '\u00a0· Nº ' + NUMOF.get(u) : ''; };   // 9 Dec (STEP 4): a job holder's tag shows the job and rank
  for (const [sp, c] of placed) if (!(FARV && sp.own) && c.root.visible && !tagOff(sp.user)) list.push([Math.hypot(c.root.position.x - px, c.root.position.z - pz), c.root.position, '@' + sp.user, nn(sp.user), true, sp.pose === 'sit' ? 1.85 : 2.45]);   // 9 Dec: just over the head (lower for someone sitting)   /* 8 Dec (Dev): one format for everyone, only true info: no job/role text until real jobs exist */
  for (const w of walkersK) if (w.c && w.c.root.visible && !tagOff(w.user)) list.push([Math.hypot(w.c.root.position.x - px, w.c.root.position.z - pz), w.c.root.position, '@' + w.user, nn(w.user), true, 2.45]);
  if (CZ.hid && CZ.hid.size) for (let i = list.length - 1; i >= 0; i--) if (CZ.hid.has(String(list[i][2]).slice(1).toLowerCase())) list.splice(i, 1);   // PRE-BETA Part 2: blocked (either way): no name tag
  if (CZ.mp && CZ.mp.others.size) { const sh = CZ.mp.shown(), lv = new Set(sh.map(o => o.u)); for (let i = list.length - 1; i >= 0; i--) if (lv.has(String(list[i][2]).slice(1).toLowerCase())) list.splice(i, 1);   // LIGHT MULTIPLAYER: the live one wears the name, not a walker
    for (const o of sh) { const P = o.d ? o.car && o.car.visible && o.car.position : o.c && o.c.root.visible && o.c.root.position; if (P) list.push([Math.hypot(P.x - px, P.z - pz), P, '@' + o.u, nn(o.u), true, o.d ? 2.6 : 2.45, 1]); } }
  list.sort((a, b) => (a[0] - (a[6] ? 1000 : 0)) - (b[0] - (b[6] ? 1000 : 0))); /* live players' tags first (LIGHT MULTIPLAYER), then the nearest */ let k = 0, PR = null; const TR = [];
  { const P = me.root.position; PV.set(P.x, P.y + 0.2, P.z).project(CAM); const fx = (PV.x + 1) / 2 * innerWidth, fy = (1 - PV.y) / 2 * innerHeight; PV.set(P.x, P.y + 2.3, P.z).project(CAM); const hy = (1 - PV.y) / 2 * innerHeight;   // 9 Dec (Dev): someone else's name never sits on YOUR body (it read as if you were them)
    PR = driving ? null : [fx - Math.max(12, (fy - hy) * 0.24), fx + Math.max(12, (fy - hy) * 0.24), hy, fy + 6]; }   // your body on screen (left, right, head top, feet)   // your body's width on screen   // 8 Dec: tags never sit on top of each other (a nearer one keeps its place, a farther one moves up a line, or waits)
  for (const [d, p, name, role, num, th, lv] of list) { if (k >= npcPool.length || d > (lv ? 60 : 26)) break; PV.set(p.x, p.y + (th || 2.6), p.z).project(CAM); if (PV.z > 1 || Math.abs(PV.x) > 1.05 || Math.abs(PV.y) > 1.05) continue;
    const tx = (PV.x + 1) / 2 * innerWidth, tw = Math.min(num ? (/Driver/.test(role) ? 320 : 168) : 1e9, tagW(name + (role ? ' ' + role : ''))); let ty = (1 - PV.y) / 2 * innerHeight, n = 0;
    const hit = () => TR.some(r => Math.abs(r[0] - tx) < (r[2] + tw) / 2 + 4 && Math.abs(r[1] - ty) < 21) || (PR && tx - tw / 2 < PR[1] && tx + tw / 2 > PR[0] && ty > PR[2] + 2 && ty - 21 < PR[3]); if (hit()) continue;   // 9 Dec (Dev): a tag stays right above its own person; if it would cover you, another tag or the HUD it hides (it never moves away)
    if (ty < 34 || tx - tw / 2 < 8 || tx + tw / 2 > innerWidth - 8 || onHud(tx, ty, tw)) continue; TR.push([tx, ty, tw]);
    const el = npcPool[k++], key = name + '|' + role + (lv ? '|live' : ''); if (el.dataset.k !== key) { el.dataset.k = key; el.textContent = ''; el.classList.toggle('nn', !!num); el.classList.toggle('lv', !!lv); el.classList.toggle('jb', /Driver/.test(role || '')); const b = document.createElement('b'); b.textContent = name; el.appendChild(b); if (role) { const i = document.createElement('i'); i.textContent = role; el.appendChild(i); } }
    el.hidden = false; el.style.transform = `translate(${tx.toFixed(0)}px,${ty.toFixed(0)}px) translate(-50%,-100%)`; }
  for (; k < npcPool.length; k++) if (!npcPool[k].hidden) npcPool[k].hidden = true; }
// 9 Dec (Dev: "so it can't come back"): a quick check of the people near you, once every 5 s in the test game; it says so in the console if anyone is inside you or wears your look
CZ.peopleCheck = () => { const bad = []; const look = d => likeMe(d);
  for (const [sp, c] of placed) { const d = Math.hypot(c.root.position.x - px, c.root.position.z - pz); if (sp.pose !== 'sit' && d < GAP - 0.1 && !driving) bad.push('too close: @' + sp.user); if (look(c.d) && DONORS.some(n => !likeMe(n) && lib[n])) bad.push('your look: @' + sp.user); }
  for (const w of walkersK) if (w.c) { const d = Math.hypot(w.c.root.position.x - px, w.c.root.position.z - pz); if (d < GAP - 0.1 && !driving) bad.push('too close: @' + w.user); if (look(w.c.d) && DONORS.some(n => !likeMe(n) && lib[n])) bad.push('your look: @' + w.user); }
  return bad; };
setInterval(() => { if (document.hidden) return; const b = CZ.peopleCheck(); if (b.length) console.warn('people check:', b.join(', ')); }, 5000);
let peopleT = 0, lifeT = 0;

// ---------- 6e. driving (Dev, 27 Nov): your own car on the real roads, with the map's own road rule ----------
const driveCss = document.createElement('style'); driveCss.textContent = `#czDrive { position: absolute; right: calc(24px + env(safe-area-inset-right)); bottom: 104px; height: 46px; padding: 0 16px; border: 0; border-radius: 999px; background: #fff; color: #1c2238; font: 800 15px Poppins, system-ui, sans-serif; box-shadow: 0 3px 0 rgba(0,0,0,.2); z-index: 3; cursor: pointer; }
@media (orientation: landscape) and (max-height: 520px) { #czToast { max-width: max(220px, calc(100vw - 560px)) !important; } }   /* 4 Dec: never over the tasks card on a sideways phone */
#czDrive:active { transform: translateY(2px); } #czToast { position: absolute; left: 50%; top: calc(60px + env(safe-area-inset-top)); transform: translateX(-50%); background: rgba(20,26,44,.8); color: #fff; border-radius: 12px; padding: 6px 14px; font: 600 14px Poppins, system-ui, sans-serif; z-index: 8; max-width: min(460px, 56vw); opacity: 0; transition: opacity .3s; pointer-events: none; text-align: center; }
#czToast.on { opacity: 1; }`; document.head.appendChild(driveCss);
const driveBtn = $('czCarB');
const noRoad = () => { const t = 'Your car can\'t get here. Walk to a road first.'; if (CZ.mira && CZ.mira.hint) CZ.mira.hint(t); else toast(t); };   // 8 Dec (Dev)   // 28 Nov: the round car button on the game screen (section 6g)
const toastEl = document.createElement('div'); toastEl.id = 'czToast'; root.appendChild(toastEl); let toastT = 0;
const toast = t => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); };
const CARF = { carHatch: 'hatchback-sports', carSedan: 'sedan', carSUV: 'suv', carVan: 'van', carSports: 'sedan-sports', carPickup: 'truck' };   // 4 Dec: the car you chose in the Shop (My look) is the car you drive
const myCarF = () => { const u = SESS() && String(SESS().user).toLowerCase(), l = u && window.VLOOKS && window.VLOOKS[u]; return CARF[l && l.car] || 'sedan'; };   /* 8 Dec (Dev): no Shop car = the teal starter sedan (the Level 2 gift) */
const STARTER = myCarF() === 'sedan' && !(SESS() && window.VLOOKS && (window.VLOOKS[String(SESS().user).toLowerCase()] || {}).car);
let carLib = await loadGLB('kenney/cars/' + myCarF() + '.gltf.json').catch(() => loadGLB('kenney/cars/sedan.gltf.json')).catch(() => null);
let car = null; const CAR = { x: 0, z: 0, a: 0, v: 0, W: 2, L: 4.4 }; const SUS = { p: 0, vp: 0, r: 0, vr: 0, y: 0, vy: 0, pv: 0, pa: 0, py: 0 }; let driving = false;
function makeCar() { if (car || !carLib) return car; car = carLib.scene.clone(true);
  const tealMap = STARTER ? (() => { const t = new T.TextureLoader().load('kenney/cars/Textures/colormap-teal.png'); t.flipY = false; t.encoding = T.sRGBEncoding; return t; })() : null;
  car.traverse(o => { if (!o.isMesh) return; const m0 = o.material; if (m0 && m0.map) m0.map.encoding = T.sRGBEncoding; if (tealMap && m0 && m0.map && /body/.test(o.name)) { o.material = PH ? new T.MeshLambertMaterial({ map: tealMap }) : new T.MeshStandardMaterial({ map: tealMap, roughness: 0.6, metalness: 0.05 }); o.castShadow = !PH; return; } o.material = PH ? new T.MeshLambertMaterial({ map: m0 && m0.map, color: m0 && m0.color }) : new T.MeshStandardMaterial({ map: m0 && m0.map, color: m0 && m0.color, roughness: 0.6, metalness: 0.05 }); o.castShadow = !PH; });
  { const u = SESS() && String(SESS().user).toLowerCase(), pt = !STARTER && u && window.VLOOKS && (window.VLOOKS[u] || {}).paint; if (pt && CZ.paintMap) CZ.paintMap(pt, myCarF(), car).then(tex => car.traverse(o => { if (o.isMesh && /body/.test(o.name)) o.material = PH ? new T.MeshLambertMaterial({ map: tex }) : new T.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: pt === 'Chrome' || pt === 'Gold' ? 0.5 : 0.1 }); })).catch(() => {}); }   /* LIGHT MULTIPLAYER (10 Dec): your Shop paint is drawn on your car in the game too */
  const b = new T.Box3().setFromObject(car), sz = b.getSize(new T.Vector3()), long = Math.max(sz.x, sz.z), k = 4.4 / long; car.scale.setScalar(k);
  CAR.W = Math.min(sz.x, sz.z) * k; CAR.L = 4.4; car.userData.faceX = sz.x > sz.z;   // Kenney cars point along +z; if not, turn them
  if (PH) { const sh = new T.Mesh(new T.PlaneGeometry(CAR.W * 1.05 / k, 4.6 / k), blobM); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03 / k; car.add(sh); }
  S3.add(car); return car; }
const carOn = (x, z) => DRV.grid ? onRoad(x, z) : onRoadW(x, z);   // 27 Nov: the car drives where the map's car does: roads, the pavement beside them (Dev, 18 Nov), level crossings and the bridge decks
const corners = (x, z, a) => { const hw = CAR.W / 2 - 0.22, hl = CAR.L / 2 - 0.3, s = Math.sin(a), c = Math.cos(a);   // how many of the car's 4 corners are on the road
  return carOn(x + s * hl + c * hw, z + c * hl - s * hw) + carOn(x + s * hl - c * hw, z + c * hl + s * hw) + carOn(x - s * hl + c * hw, z - c * hl - s * hw) + carOn(x - s * hl - c * hw, z - c * hl + s * hw); };
const fits = (x, z, a) => corners(x, z, a) === 4;
function enterCar() { try { driveRoads(); } catch (e) {} if (!DRV.grid || !makeCar()) { toast('Driving is not ready here yet'); return; }
  if (!DRV.car) DRV.car = { userData: { W: CAR.W, L: CAR.L } };   // the map's nearestRoadSpot reads the car size from here
  const parked = car.visible && Math.hypot(CAR.x - px, CAR.z - pz) < 7 && car.userData.placed;
  if (!parked) { const sp = nearestRoadSpot(px, pz); if (!sp || Math.hypot(sp[0] - px, sp[1] - pz) > 28) { noRoad(); return; } CAR.x = sp[0]; CAR.z = sp[1]; CAR.a = sp[2]; }
  CAR.v = 0; car.userData.placed = true; car.visible = true; driving = true; me.root.visible = false; hudCar(true); if (CZ.day1) CZ.day1.inCar(); $('czRun').hidden = true; toast(PED.el ? 'Hold Gas to drive, ◀ ▶ to steer' : 'Up on the stick to drive, sideways to steer'); }
function leaveCar() { driving = false; CAR.v = 0; const s = Math.sin(CAR.a), c = Math.cos(CAR.a), f = nearestFree(CAR.x + c * 2.6, CAR.z - s * 2.6); px = f[0]; pz = f[1]; footY = carY; me.root.visible = true; hudCar(false); $('czRun').hidden = false; }
// 7 Dec (Dev): C = "call my car". It pulls up on the nearest road; the main button then says Drive. Next to your car, C gets you in.
function callCar() { try { driveRoads(); } catch (e) {} if (!DRV.grid || !makeCar()) { toast('Driving is not ready here yet'); return; }
  if (car.visible && car.userData.placed && Math.hypot(CAR.x - px, CAR.z - pz) < 7) { enterCar(); return; }
  if (!DRV.car) DRV.car = { userData: { W: CAR.W, L: CAR.L } }; const sp = nearestRoadSpot(px, pz); if (!sp || Math.hypot(sp[0] - px, sp[1] - pz) > 28) { noRoad(); return; }
  CAR.x = sp[0]; CAR.z = sp[1]; CAR.a = sp[2]; CAR.v = 0; car.userData.placed = true; car.visible = true; actT = 0; car.position.set(CAR.x, 0.02, CAR.z); car.rotation.y = CAR.a + (car.userData.faceX ? Math.PI / 2 : 0); try { SFX.play && SFX.play('pop'); } catch (e) {} toast('Your car is here. Tap Drive'); }
driveBtn.onclick = () => driving ? leaveCar() : (!CZ.day1 || CZ.day1.carOk()) && callCar();
function stepCar(dt, ix, iz) { const thr = -iz, steer = ix, MAX = 17, REV = -6;
  CAR.v += (thr > 0.1 ? thr * 9 : thr < -0.1 ? (CAR.v > 0.3 ? thr * 16 : thr * 5) : -Math.sign(CAR.v) * Math.min(Math.abs(CAR.v), 4 * dt) / dt) * dt;
  CAR.v = Math.max(REV, Math.min(MAX, CAR.v));
  if (Math.abs(CAR.v) > 0.5) { const fx = Math.sin(CAR.a) * Math.sign(CAR.v), fz = Math.cos(CAR.a) * Math.sign(CAR.v); let cap = 1e9;   // people on the pavement ahead: brake gently (nobody gets hit, ever)
    for (const w of walkersK) { if (!w.c) continue; const p = w.c.root.position, ox = p.x - CAR.x, oz = p.z - CAR.z, ahead = ox * fx + oz * fz;
      if (ahead > 0 && ahead < CAR.L / 2 + 6 && Math.abs(ox * fz - oz * fx) < 1.6) cap = Math.min(cap, Math.max(0, (ahead - CAR.L / 2 - 1.2) * 1.4)); }
    if (Math.abs(CAR.v) > cap) CAR.v = Math.sign(CAR.v) * cap; }
  // 27 Nov (Dev: "stuck on the bridge ... sticking when it touches the pavement"): steer only if the car still fits; at a kerb, slide along it and slow down a little (like the map's car)
  const na = Math.abs(CAR.v) > 0.2 ? CAR.a - steer * 1.6 * dt * Math.min(1, Math.abs(CAR.v) / 6) * Math.sign(CAR.v) : CAR.a;
  const nx = CAR.x + Math.sin(na) * CAR.v * dt, nz = CAR.z + Math.cos(na) * CAR.v * dt, here = corners(CAR.x, CAR.z, CAR.a);
  const ok = (x, z, a) => { const n = corners(x, z, a); return n === 4 || (here < 4 && n >= here); };   // a car already part off the road may make any move that is not worse, so it never gets stuck
  const scrape = ax => { const t = ax ? Math.round((CAR.a - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2 : Math.round(CAR.a / Math.PI) * Math.PI, d = t - CAR.a, sa = CAR.a + d * Math.min(1, dt * 4);   // scraping along a kerb: lose a little speed (more when you hit it steeply) and turn to run along it
    CAR.v *= 1 - Math.min(1, dt * 2.5 * Math.abs(Math.sin(d))); if (ok(CAR.x, CAR.z, sa)) CAR.a = sa; };
  if (ok(nx, nz, na)) { CAR.x = nx; CAR.z = nz; CAR.a = na; } else if (Math.abs(nx - CAR.x) > 1e-3 && ok(nx, CAR.z, CAR.a)) { CAR.x = nx; scrape(true); } else if (Math.abs(nz - CAR.z) > 1e-3 && ok(CAR.x, nz, CAR.a)) { CAR.z = nz; scrape(false); }
  else if (ok(CAR.x, CAR.z, na)) { CAR.a = na; CAR.v *= 0.5; } else CAR.v *= 0.3;
  carY += (floorAt(CAR.x, CAR.z, carY) - carY) * Math.min(1, dt * 8); car.position.set(CAR.x, 0.02 + Math.max(0, carY - GND), CAR.z); car.rotation.y = CAR.a + (car.userData.faceX ? Math.PI / 2 : 0);
  { const S = SUS, acc = (CAR.v - S.pv) / Math.max(dt, 1e-3), da = CAR.a - S.pa, w = Math.abs(da) < 1 ? da / Math.max(dt, 1e-3) : 0, dy = carY - S.py; S.pv = CAR.v; S.pa = CAR.a; S.py = carY;   // 29 Nov eve: the body sits on springs: it dips when you brake, squats when you speed off, leans out in turns, bounces over kerbs
    const tp = Math.max(-0.06, Math.min(0.06, -acc * 0.0055)), tr = Math.max(-0.055, Math.min(0.055, CAR.v * w * 0.0035));
    S.vp += ((tp - S.p) * 70 - S.vp * 8) * dt; S.p += S.vp * dt; S.vr += ((tr - S.r) * 60 - S.vr * 7) * dt; S.r += S.vr * dt; if (Math.abs(dy) > 0.015) S.vy -= dy * 6; S.vy += (-S.y * 90 - S.vy * 9) * dt; S.y += S.vy * dt;
    const hum = Math.sin(performance.now() * 0.031) * 0.004 * Math.min(1, Math.abs(CAR.v) / 10); car.rotation.order = 'YXZ'; car.position.y += S.y + hum;
    if (car.userData.faceX) { car.rotation.z = S.p; car.rotation.x = -S.r; } else { car.rotation.x = S.p; car.rotation.z = S.r; } }
  px = CAR.x; pz = CAR.z; let d = CAR.a - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 2.5); }

// ---------- 6f. flags, butterflies and fireflies (Dev, 27 Nov: "flags and butterflies, in parks and natural dense areas more") ----------
// Bunting on poles around the plaza and along every park's edge, swaying in the wind (one mesh, moved by the GPU).
const ACCENT = [0xff6b57, 0x4b9bff, 0x3fca85, 0xb07cf0, 0xffd24a, 0xe85d9a, 0x2e9c8a];
const MDp = window.VIN_MAPDATA || {}, buntGroups = []; let buntP, buntC, buntS, buntD;
const newBuntGroup = () => { buntP = []; buntC = []; buntS = []; buntD = []; buntGroups.push({ P: buntP, C: buntC, S: buntS, D: buntD }); };
const btri = (a, b, c, col, sa, sb, sc, d) => { buntP.push(...a, ...b, ...c); for (let j = 0; j < 3; j++) buntC.push(col >> 16 & 255, col >> 8 & 255, col & 255); buntS.push(sa, sb, sc); for (let j = 0; j < 3; j++) buntD.push(...d); };
function pole(x, z, h) { const w = 0.07, col = 0x7a5233; [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dz], i) => { const [ex, ez] = [[0, 1], [-1, 0], [0, -1], [1, 0]][i]; const a = [x + dx * w + ex * w, 0, z + dz * w + ez * w], b = [x + dx * w - ex * w, 0, z + dz * w - ez * w];
  btri(a, b, [b[0], h, b[2]], col, 0, 0, 0, [0, 0, 0]); btri(a, [b[0], h, b[2]], [a[0], h, a[2]], col, 0, 0, 0, [0, 0, 0]); }); }
function bunting(x0, z0, x1, z1, h, seed) { const L = Math.hypot(x1 - x0, z1 - z0); if (L < 4) return; const ux = (x1 - x0) / L, uz = (z1 - z0) / L, d = [-uz, 0, ux], n = Math.max(3, Math.floor(L / 0.9)), sag = Math.min(1.1, L * 0.045);
  const at = t => [x0 + (x1 - x0) * t, h - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t];
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, A = at(t0), B = at(t1);   // the string
    btri(A, B, [B[0], B[1] - 0.04, B[2]], 0xfbf6ec, 0, 0, 0.1, d); btri(A, [B[0], B[1] - 0.04, B[2]], [A[0], A[1] - 0.04, A[2]], 0xfbf6ec, 0, 0.1, 0.1, d);
    if (i % 1 === 0) { const m0 = at(t0 + 0.12 / n), m1 = at(t1 - 0.12 / n), tip = at((t0 + t1) / 2); tip[1] -= 0.5;   // a little flag hanging under it
      const col = ACCENT[(i + seed) % ACCENT.length]; btri(m0, m1, tip, col, 0, 0, 1, d); btri(m1, m0, tip, col, 0, 0, 1, d); } } }
function lineOfBunting(x0, z0, x1, z1, seed) { const L = Math.hypot(x1 - x0, z1 - z0), segs = Math.max(1, Math.round(L / 22)), H = 3.6;
  for (let i = 0; i <= segs; i++) { const t = i / segs, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (freeAt(x, z)) pole(x, z, H + 0.15); }
  for (let i = 0; i < segs; i++) { const a = i / segs, b = (i + 1) / segs; bunting(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b, H, seed + i); } }
{ const pl = (MDp.places || []).find(p => /Citizens' Plaza/.test(p[0])); if (pl) { newBuntGroup(); const [, x, z, w, d] = pl, i = 1.2, X0 = x + i, X1 = x + w - i, Z0 = z + i, Z1 = z + d - i;
    lineOfBunting(X0, Z0, X1, Z0, 0); lineOfBunting(X1, Z0, X1, Z1, 2); lineOfBunting(X1, Z1, X0, Z1, 4); lineOfBunting(X0, Z1, X0, Z0, 6); } }
(MDp.flat || []).filter(f => f[0] === 'g' && f[3] > 14 && f[4] > 14).forEach(([, x, z, w, d], k) => { newBuntGroup(); const i = 1.5; lineOfBunting(x + i, z + i, x + w - i, z + i, k); lineOfBunting(x + i, z + d - i, x + w - i, z + d - i, k + 3);
  if (w * d < 9000) { lineOfBunting(x + i, z + i, x + i, z + d - i, k + 1); lineOfBunting(x + w - i, z + i, x + w - i, z + d - i, k + 5); } });
const buntU = { uT: { value: 0 } };
const buntMeshes = [];
const buntMat = PH ? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) : new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9, flatShading: true });
buntMat.onBeforeCompile = sh => { sh.uniforms.uT = buntU.uT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;\nattribute vec3 sdir;\nuniform float uT;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += sdir * sin(uT * 2.6 + position.x * 0.35 + position.z * 0.35) * 0.22 * sway;')
  .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = pow(color.rgb, vec3(2.2));\n#endif'); };
buntGroups.forEach(gr => { if (!gr.P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(gr.P, 3)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(gr.C), 3, true)); g.setAttribute('sway', new T.Float32BufferAttribute(gr.S, 1)); g.setAttribute('sdir', new T.Float32BufferAttribute(gr.D, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new T.Mesh(g, buntMat); m.castShadow = !PH; m.matrixAutoUpdate = false; S3.add(m); buntMeshes.push(m); });   // one mesh per park: only the ones near you are drawn
CZ.bunting = buntGroups.reduce((a, g) => a + g.P.length / 9, 0);
// butterflies by day and fireflies at night, around the groves and in the parks near you
const BN = PH ? 14 : 26, wingG = new T.BufferGeometry();
wingG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -0.5, 0.03, 0.3, -0.48, 0.03, -0.32, 0, 0, 0, 0.48, 0.03, -0.32, 0.5, 0.03, 0.3], 3)); wingG.computeVertexNormals();
const flies = new T.InstancedMesh(wingG, new T.MeshBasicMaterial({ side: T.DoubleSide }), BN); flies.instanceColor = new T.InstancedBufferAttribute(new Float32Array(BN * 3).fill(1), 3); flies.frustumCulled = false; S3.add(flies);
for (let i = 0; i < BN; i++) flies.setColorAt(i, lin('#' + ([0xffd24a, 0xffffff, 0xff9a4d, 0x7fb8ff, 0xff7fa8][i % 5]).toString(16).padStart(6, '0')));
const FF = PH ? 24 : 44, ffG = new T.BufferGeometry(); ffG.setAttribute('position', new T.BufferAttribute(new Float32Array(FF * 3), 3));
const fireflies = new T.Points(ffG, new T.PointsMaterial({ map: GT, color: lin('#d9ff8a'), size: 1.3, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); fireflies.frustumCulled = false; S3.add(fireflies);
const anchors = []; let anchorT = 0;
const parkRects = (MDp.flat || []).filter(f => f[0] === 'g');
function refreshAnchors() { anchors.length = 0; const cx = Math.floor(px / TILE), cz = Math.floor(pz / TILE);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) (CZ.groves && CZ.groves.get(kOf(cx + i, cz + j)) || []).forEach(g => { if (Math.hypot(g[0] - px, g[1] - pz) < 80) anchors.push([g[0], g[1]]); });
  parkRects.forEach(([, x, z, w, d]) => { for (let k = 0; k < 4; k++) { const ax = x + w * (0.2 + 0.6 * ((k * 0.37) % 1)), az = z + d * (0.2 + 0.6 * ((k * 0.61) % 1)); if (Math.hypot(ax - px, az - pz) < 80) anchors.push([ax, az]); } });
  anchors.sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz)); anchors.length = Math.min(anchors.length, 14); }
const FQ = new T.Quaternion(), FE = new T.Euler(), FS = new T.Vector3(), FV = new T.Vector3();
function stepLife(dt, t) { buntU.uT.value = t;
  if (anchorT <= dt) buntMeshes.forEach(m => { const c = m.geometry.boundingSphere.center; m.visible = Math.hypot(c.x - px, c.z - pz) - m.geometry.boundingSphere.radius < VIEW; });
  anchorT -= dt; if (anchorT <= 0) { anchorT = 2; refreshAnchors(); }
  const day = night < 0.5, n = anchors.length;
  flies.visible = day && n > 0; fireflies.material.opacity = n ? Math.max(0, night - 0.4) / 0.6 : 0;
  if (flies.visible) { for (let i = 0; i < BN; i++) { const a = anchors[i % n], ph = i * 1.7, r = 1.6 + (i % 4) * 0.6, s = t * (0.5 + (i % 3) * 0.15) + ph;
      const x = a[0] + Math.cos(s) * r + Math.sin(s * 2.3) * 0.6, z = a[1] + Math.sin(s * 1.3) * r, y = 0.8 + (i % 3) * 0.45 + Math.sin(s * 3.1) * 0.35, flap = 0.25 + Math.abs(Math.cos(t * 16 + ph)) * 0.75;
      flies.setMatrixAt(i, M4.compose(FV.set(x, y, z), FQ.setFromEuler(FE.set(0, -s + Math.PI / 2, 0)), FS.set(flap, 1, 1))); } flies.instanceMatrix.needsUpdate = true; }
  if (fireflies.material.opacity > 0) { const P = ffG.attributes.position.array; for (let i = 0; i < FF; i++) { const a = anchors[i % n], s = t * 0.3 + i * 2.1; P[i * 3] = a[0] + Math.cos(s + i) * (2 + (i % 5)); P[i * 3 + 1] = 0.6 + (i % 4) * 0.5 + Math.sin(t * 1.7 + i) * 0.4; P[i * 3 + 2] = a[1] + Math.sin(s * 1.2 + i) * (2 + (i % 4)); } ffG.attributes.position.needsUpdate = true; } }

// ---------- 6g. the sideways game screen (Dev chose it, 28 Nov): minimap, today's tasks, one big action button, menu with a free bus ----------
// Layout from the design canvas (GameHUD): joystick bottom left, big gold button bottom right with Run / Car / Photo round it, clock top middle,
// minimap top right, today's tasks top left under the menu. Nothing here gives coins yet: tasks are only ticked, until the coin system exists.
const TOUCH = matchMedia('(any-pointer: coarse)').matches || matchMedia('(hover: none)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); root.classList.toggle('touch', TOUCH);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') root.classList.add('touch'); else if (e.pointerType === 'mouse' && !TOUCH) root.classList.remove('touch'); }, { capture: true, passive: true });   // 7 Dec (Dev): no keyboard letters on phones, whatever the browser says about its pointer
const MDX = window.VIN_MAPDATA || { roads: [], flat: [], places: [], slots: [] };
// 29 Nov: the game's own line to the server (the map's socApi lives inside the 2D map's code, where the game can not reach it)
const SOC_URL = 'https://whhohzvvxhzpcsdcyuks.supabase.co/functions/v1/social';
// 8 Dec (Dev: the vote chip cut off): a short title for each vote, "A PvP boxing arena where…" → "Boxing arena" (a request's own title wins when it has one)
const voteTitle = t => { let s = String(t || '').trim().split(/[,.!?;:(—–-]| (?:where|with|that|which|for|near|in|on|at|so|to|by|and|of|from|like|because|connecting|linking|between|across|around|under|over|inside|outside|behind|along|through)\b/i)[0].replace(/^(a|an|the|new|more|some|our|build|make|add|please)\s+/gi, '').replace(/^(a|an|the)\s+/i, '').trim();
  const w = s.split(/\s+/).filter(Boolean); s = w.slice(-2).join(' ') || String(t || '').slice(0, 18); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); };
CZ.voteTitle = voteTitle;   // test hook
const capi = body => fetch(SOC_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
capi({ action: 'req_list' }).then(r => { const top = r && r.ok && (r.open || []).slice().sort((x, y) => (y.supports || 0) - (x.supports || 0))[0]; if (top) CZ.vote = voteTitle(top.title || top.text); if (top) LVOTE[0] = 'This week\'s vote: "' + String(top.text).slice(0, 60) + '" leads with ' + (top.supports || 0) + ' supports.'; }).catch(() => {});   // the loading card's vote line
const csess = () => { try { const v = JSON.parse(localStorage.getItem('vin_session') || 'null'); return v && v.token && v.user && (!v.exp || new Date(v.exp) > new Date()) ? v : null; } catch (e) { return null; } };
const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const findFree = (x, z) => { const ok = (a, b) => walkFree(a, b) && !wetAt(a, b); if (ok(x, z)) return [x, z];   // the nearest spot you can stand on (the player's own walking rule)
  for (let r = 0.75; r < 60; r += 0.75) for (let a = 0; a < 6.283; a += 0.6 / r) { const qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (ok(qx, qz)) return [qx, qz]; } return nearestFree(x, z); };
// --- minimap: the same shapes as the phone Maps mode (mapdata.js), turned so that where you face is up
const mapC = $('czMapC'), mg = mapC.getContext('2d'), nEl = $('czN'), whereEl = $('czWhere');
const FCOL = { w: '#a5d3e8', g: '#c3dc9f', p: '#f1e8d2' }, homePts = homes.filter(h => h.status === 'active').map(h => [h.x, h.z]);
let mapT = 0, mapK = '';
function paintMap(g, P, px, pz, R, yaw, PH2) { const HH = PH2 || P, RX = R * Math.max(1, HH / P);   // 7 Dec: the minimap and the big map (6n) draw the same world
  const k = P / 2 / R, cy = Math.cos(yaw), sy = Math.sin(yaw), a = -k * cy, b = -k * sy, c = k * sy, d = -k * cy, x0 = px - RX * 1.45, x1 = px + RX * 1.45, z0 = pz - RX * 1.45, z1 = pz + RX * 1.45;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#dde6c4'; g.fillRect(0, 0, P, HH);
  g.setTransform(a, b, c, d, P / 2 - (a * px + c * pz), HH / 2 - (b * px + d * pz));
  if (z0 < COAST.beach0) { g.fillStyle = '#f4e6bb'; g.fillRect(x0, z0, x1 - x0, COAST.beach0 - z0); g.fillStyle = '#a5d3e8'; g.fillRect(x0, z0, x1 - x0, COAST.shore - z0); }
  for (const f of MDX.flat) { if (f[1] > x1 || f[1] + f[3] < x0 || f[2] > z1 || f[2] + f[4] < z0) continue; g.fillStyle = FCOL[f[0]] || '#c3dc9f';
    if (f[7]) { g.beginPath(); g.arc(f[1] + f[3] / 2, f[2] + f[4] / 2, f[3] / 2, 0, 7); g.fill(); } else g.fillRect(f[1], f[2], f[3], f[4]); }
  const rd = (e, col) => { g.fillStyle = col; for (const r of MDX.roads) { const rx = r[2] - r[0] / 2, rz = r[3] - r[1] / 2; if (rx > x1 || rx + r[0] < x0 || rz > z1 || rz + r[1] < z0) continue; g.fillRect(rx - e, rz - e, r[0] + 2 * e, r[1] + 2 * e); } };
  if (window.VIN_CITY && VIN_CITY.blocks && x1 > VIN_CITY.x0 && x0 < VIN_CITY.x1 && z1 > VIN_CITY.z0 && z0 < VIN_CITY.z1) { const C = VIN_CITY; g.fillStyle = '#cbbf9f'; g.fillRect(C.xa - 14, C.za - 14, C.xb - C.xa + 28, C.zb - C.za + 28);   // 7 Dec: New City on the minimap (streets = the gaps between blocks, darker so the blocks read)
    for (const b of C.blocks) { if (b.xa > x1 || b.xb < x0 || b.za > z1 || b.zb < z0) continue; g.fillStyle = '#fffaf0'; g.fillRect(b.xa - 2, b.za - 2, b.xb - b.xa + 4, b.zb - b.za + 4);   /* the pavement */
      g.fillStyle = b.kind === 'park' ? '#a8d27a' : b.kind === 'shops' || b.kind === 'plaza' || b.kind === 'services' ? '#f4cf8a' : '#efe2c4'; g.fillRect(b.xa + 2, b.za + 2, b.xb - b.xa - 4, b.zb - b.za - 4); } }
  rd(1.6, '#bfb49a'); rd(0, '#fffdf6');
  if (BLD && !BLD.done) { g.fillStyle = '#c9a476'; g.fillRect(BLD.P.x - 22, BLD.P.z - 26, 44, 52); g.fillStyle = '#FFC446'; g.beginPath(); g.arc(BLD.P.x, BLD.P.z, 10, 0, 7); g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#d99a1c'; g.stroke(); }   // the Post Office site
  g.fillStyle = '#ead7ae'; for (const q of MDX.places) { if (q[1] > x1 || q[1] + q[3] < x0 || q[2] > z1 || q[2] + q[4] < z0) continue; g.fillRect(q[1], q[2], q[3], q[4]); }
  g.fillStyle = '#c9744f'; for (const h of homePts) { if (h[0] < x0 || h[0] > x1 || h[1] < z0 || h[1] > z1) continue; g.fillRect(h[0] - 2.2, h[1] - 2.2, 4.4, 4.4); }
  if (meHome) { g.fillStyle = '#2e9c8a'; g.beginPath(); g.arc(meHome.x, meHome.z, 6, 0, 7); g.fill(); }
  return { cy, sy, a, b, c, d, e: P / 2 - (a * px + c * pz), f: HH / 2 - (b * px + d * pz) }; }
function drawMap(force) { const W = mapC.clientWidth || 92, dpr = Math.min(2, devicePixelRatio || 1), P = Math.round(W * dpr), R = driving ? 170 : 105;
  const key = Math.round(px * 2) + ',' + Math.round(pz * 2) + ',' + Math.round(yaw * 60) + ',' + P + ',' + R; if (!force && key === mapK) return; mapK = key;
  if (mapC.width !== P) { mapC.width = mapC.height = P; }
  const g = mg, { cy, sy } = paintMap(mg, P, px, pz, R, yaw);
  g.setTransform(1, 0, 0, 1, 0, 0); const m = P / 2, u = P / 92;   // you: a gold arrow in the middle, pointing where you face
  g.beginPath(); g.moveTo(m, m - 9 * u); g.lineTo(m + 7 * u, m + 7 * u); g.lineTo(m, m + 3.5 * u); g.lineTo(m - 7 * u, m + 7 * u); g.closePath(); g.fillStyle = '#FFC446'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#2B2420'; g.stroke();
  const rr = W / 2 - 11; nEl.style.transform = `translate(${(W / 2 - 9 - sy * rr).toFixed(1)}px,${(W / 2 - 9 + cy * rr).toFixed(1)}px)`; }   // north (towards the sea) on the rim
// --- where you are: the same names as the map (places, markets, the beach); nothing new is named here
const MKT = [['m', 'Market'], ['se', 'New Market'], ['beach', 'Beach shops']].map(([kk, t]) => { const l = MDX.slots.filter(q => q[2] === kk); return l.length ? { t, l, x: l[0][0], z: l[0][1] } : null; }).filter(Boolean);   // shop spots (Market 1-24 ring round the plaza, New Market, Beach shops); the bus stops at spot 1
const placeAt = (x, z) => MDX.places.find(q => q[0] && x > q[1] && x < q[1] + q[3] && z > q[2] && z < q[2] + q[4]);
function whereNow() { if (RAN.inside(px, pz)) { const t = RAN.townAt(px, pz); return t ? t.name : (window.VIN_RANCH && VIN_RANCH.name) || 'Vinland Countryside'; } if (FOR.inside(px, pz)) return Math.hypot(px + 2600, pz - 2200) < 330 ? 'Forest Lake' : Math.hypot(px - FOR.hub.x, pz - FOR.hub.z) < 40 ? 'Forest Square' : 'Vinland Forest'; const q = placeAt(px, pz); if (q) return q[0]; if (pz < COAST.beach0 + 8) return 'Vinland Beach';
  for (const m of MKT) if (m.l.some(q => Math.hypot(q[0] - px, q[1] - pz) < 14)) return m.t; if (((px > 395 && px < 545) || (Math.abs(px) < 12 && pz > -582 && pz < -286)) && decked(px, pz)) return 'On a bridge'; /* only over the river or the canal */ return ''; }
let where = '';
// --- today's tasks: 4 a day from a small list, each one something you can really do in the game today. Ticked here, saved on this phone.
let sitting = null, wavedNear = false, photoTaken = false, visitedHome = false, emoted = false;
const TASKS = { plaza: ["Travel to Citizens' Plaza", () => (CZ.day1 && CZ.day1.plazaTrip) || where === "Citizens' Plaza", 'Go to a travel stop (or Menu, then Free bus) and pick Citizens\' Plaza'], drive: ['Take a drive', () => driving, 'Walk to a road and tap the car button'],
  beach: ['Walk down to the beach', () => !driving && pz < COAST.beach0 + 2, 'Menu, then Free bus to Beach shops, and walk to the sand'], bridge: ['Cross the river on a bridge', () => CZ.day1 ? CZ.day1.bridgeTick() : px > 395 && px < 545 && decked(px, pz), 'The river is east of the Plaza: walk over a bridge (on foot)'],
  bench: ['Sit on a bench', () => !!sitting, 'Walk right up to a bench: the big button turns into Sit'], wave: ['Wave to a citizen', () => wavedNear, 'Walk up to someone, tap the smile button and Wave'],
  market: ['Visit the Market', () => where === 'Market', 'Menu, then Free bus to Market'], photo: ['Take a photo', () => photoTaken, 'Tap the camera button'], visit: ['Find a home and visit it', () => visitedHome, 'Menu, then type an Instagram name'],
  emote: ['Use an emote', () => emoted, 'Tap the smile button and pick one'], hello: ['Wave or use an emote', () => wavedNear || emoted, 'Tap the smile button: wave to someone or pick an emote'],
  home: ['Go home', () => !!(CZ.day1 && CZ.day1.wentIn), 'Menu, then Free bus, then My home. Walk in through your front door'] };   /* 8 Dec (Dev): Day 1 tasks */   /* 7 Dec: the jump button is gone (Dev), so no jump task */
const NTASK = 6;
const dayKey = new Date().toLocaleDateString('en-CA');
let TD = LS.get('vin_today'); if (!TD || TD.d !== dayKey || !Array.isArray(TD.list)) { const ids = Object.keys(TASKS); let h = hashS(dayKey);
  for (let i = ids.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; const j = h % (i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const D1L = ['plaza', 'bench', 'hello', 'bridge', 'beach', 'home'], pool = ids.filter(id => id !== 'hello' && id !== 'home');
  // 8 Dec (Dev): Day 1 = the six tour tasks in this order; Day 2 starts with "Take a drive" (the car comes with Level 2); then a mix (no drive while there is no car)
  const d1 = LS.get('vin_day1'), first0 = !LS.get('vin_seen') || (/[?&]day1\b/.test(location.search) && !(LS.get('vin_d1') || {}).done);
  const list = first0 && (!d1 || d1 === dayKey) ? D1L : d1 && d1 !== dayKey && !LS.get('vin_day2') ? ['drive', ...pool.filter(id => id !== 'drive').slice(0, NTASK - 1)] : pool.slice(0, NTASK);
  if (list === D1L) LS.set('vin_day1', dayKey); else if (list[0] === 'drive' && d1) LS.set('vin_day2', dayKey);
  TD = { d: dayKey, list: list.slice(), done: [] }; LS.set('vin_today', TD); LS.set('vin_seen', 1); }
TD.list = TD.list.map(id => id === 'jump' ? 'emote' : id).filter(id => TASKS[id]);
if (TD.list.length < NTASK) { for (const id of Object.keys(TASKS)) if (TD.list.length < NTASK && !TD.list.includes(id)) TD.list.push(id); LS.set('vin_today', TD); }   /* 28 Nov: 6 a day (was 4) */
const todayEl = $('czToday'), tasksEl = $('czTasks');
function renderTasks(fresh) { tasksEl.textContent = ''; [...TD.list.filter(id => !TD.done.includes(id)), ...TD.list.filter(id => TD.done.includes(id))].forEach(id => { const t = TASKS[id]; if (!t) return; const li = document.createElement('li'), sp = document.createElement('span'); sp.textContent = t[0]; li.appendChild(sp);
  li.title = t[2] || ''; li.onclick = () => toast(t[2] || t[0]); if (TD.done.includes(id)) li.className = 'ok' + (id === fresh ? ' new' : ''); tasksEl.appendChild(li); });   /* not done first; tap a task for how to do it */
  $('czTodayN').textContent = TD.done.length + '/' + TD.list.length; }
renderTasks();
const setFold = f => { todayEl.classList.toggle('fold', f); root.classList.toggle('tasksopen', !f); $('czTodayH').setAttribute('aria-expanded', !f); };
// 8 Dec (Dev): closed by default (just the chip). A tap opens it; it closes again after 5 s or as soon as you start moving.
let foldT = 0, foldAt = null; setFold(true);
$('czTodayH').onclick = () => { const f = !todayEl.classList.contains('fold'); setFold(f); clearTimeout(foldT); foldAt = null; if (!f) { foldAt = [px, pz]; foldT = setTimeout(() => { setFold(true); foldAt = null; }, 5000); } };
setInterval(() => { if (foldAt && Math.hypot(px - foldAt[0], pz - foldAt[1]) > 0.4) { clearTimeout(foldT); foldAt = null; setFold(true); } }, 150);
function checkTasks() { if (CZ.dm && CZ.dm.shown) return;   /* 9 Dec (STEP 5): the daily missions replace these after Day 1 */ for (const id of TD.list) { if (TD.done.includes(id) || !TASKS[id] || !TASKS[id][1]()) continue; TD.done.push(id); LS.set('vin_today', TD); renderTasks(id); if (CZ.day1) CZ.day1.pay(id);   /* 8 Dec: +5 Vera per task (server) */
  if (TD.done.length === TD.list.length) { if (window.__czToday) window.__czToday(); else toast('All done for today! New tasks tomorrow 🌙'); } else toast('✓ ' + TASKS[id][0]); break; } }
// --- you and the menu name: the home you found for yourself (saved on this phone, no login yet)
let meName = SESS() ? String(SESS().user).toLowerCase() : null, meHome = null; LS.set('vin_me', meName);   /* 1 Dec: typed names only visit; your own home needs the login */
const homeOf = u => { u = String(u || '').trim().replace(/^@/, '').toLowerCase(); return u ? homes.find(h => h.status === 'active' && (h.user || '').toLowerCase() === u) : null; };
const FREE_STYLE = false;   /* 5 Dec (Dev): "no free home style". Building is only for claimed plots (Ranch Town, Forest, New City). true brings it back. */
function showMe() { meHome = homeOf(meName); { const db = $('czDream'); if (db) try { db.hidden = !(meHome && canDream(meHome)); } catch (e) { db.hidden = !meHome || !FREE_STYLE; } }   /* canDream is made further down: the first call at load must not crash */ if (!meHome) meName = null; $('czMeName').textContent = meName ? '@' + meHome.user : 'Find your home'; $('czFindT').textContent = 'Visit a home'; { const se = SESS(), c = $('czMeCard'); $('czTodayU').textContent = 'Today’s tasks';   /* 7 Dec: your name is on the citizen card (6l) */ $('czGoHome').hidden = !meHome; { const sb = $('czShare'); if (sb) sb.hidden = !meHome; }
    c.innerHTML = '<div class="fc" aria-hidden="true">' + (se ? '🙂' : '👋') + '</div><div><b></b><small></small></div>'; c.querySelector('b').textContent = se ? '@' + se.user : 'Visitor'; c.querySelector('small').textContent = meHome ? 'Citizen of Vinland' + (meHome.cn ? ' · № ' + meHome.cn : '') : se ? 'Home on the way' : 'Log in to find your home'; } { const li = $('czLogin'), lo = $('czOut'); if (li) li.hidden = !!SESS(); if (lo) { lo.hidden = !SESS(); lo.textContent = 'Log out' + (SESS() ? ' @' + SESS().user : ''); } } renderBus(); }
// --- the big button: what you can do right here
const benches = []; try { const bp = new T.Vector3(), bq = new T.Quaternion(), bs = new T.Vector3(); (LIFE.mats && LIFE.mats.bench || []).forEach(m => { m.decompose(bp, bq, bs); benches.push({ x: bp.x, z: bp.z, ry: new T.Euler().setFromQuaternion(bq, 'YXZ').y, sy: 0.22, fw: 0 }); }); } catch (e) {}
try { const bp = new T.Vector3(), bq = new T.Quaternion(), bs = new T.Vector3(), seen = new Set(benches.map(b => Math.round(b.x) + ',' + Math.round(b.z)));   /* 28 Nov (Dev: "I can't sit here", beach bench): every bench the map built, not only the street ones */
  (typeof BENCHES !== 'undefined' ? BENCHES : []).forEach(g => { g.updateWorldMatrix(true, false); g.matrixWorld.decompose(bp, bq, bs); const k = Math.round(bp.x) + ',' + Math.round(bp.z); if (seen.has(k)) return; seen.add(k); benches.push({ x: bp.x, z: bp.z, ry: new T.Euler().setFromQuaternion(bq, 'YXZ').y, big: 1 }); }); } catch (e) {}
const SITY = { big: 0.92, fw: 0.2 };   /* 28 Nov: the map's park/beach benches have a seat ~1.1 m up (street benches are lower) */
const nearBench = () => { let b = null, bd = 3.6; for (const q of benches) { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd && ![...placed.keys()].some(sp => sp.pose === 'sit' && Math.hypot(sp.x - q.x, sp.z - q.z) < 0.5)) { bd = d; b = q; } } return b; };
function nearPerson() { let best = null, bd = 5; for (const [sp, c] of placed) { const p = c.root.position, d = Math.hypot(p.x - px, p.z - pz); if (d < bd) { bd = d; best = { name: sp.user, c, sp }; } }
  for (const w of walkersK) { if (!w.c) continue; const p = w.c.root.position, d = Math.hypot(p.x - px, p.z - pz); if (d < bd) { bd = d; best = { name: w.user, c: null }; } } return best; }
let act = ['wave', 'Wave', ''], actK = '', actT = 0;
function pickAct() { const ja = CZ.jobs && CZ.jobs.act(); if (ja) return ja; { const sa = CZ.shopv && CZ.shopv.act(); if (sa) return sa; }   /* 10 Dec (STEP 7): Visit a citizen's shop */   /* 9 Dec (STEP 4): Deliver at the door (even from the car), the Job Centre, the depot */
  if (driving) return ['out', 'Get out', 'of the car']; if (sitting) return ['stand', 'Stand up', ''];
  const ba = BLD && BLD.act(); if (ba) return ba;   /* 7 Dec: Builder job (6k) */
  const fa = forestAct() || ranchAct() || ncAct(); if (fa) return fa;   /* 28 Nov: forest plots */
  const da = CZ.day1 && CZ.day1.act(); if (da) return da;   /* 8 Dec (Dev): Travel at a stop, Go inside at your own front door */
  if (nearMyHome()) return ['edit', 'Style', 'my home'];   /* 1 Dec: the free home is styled */   /* 28 Nov: Dream Home v1 */
  if (nearMall()) return ['shop', 'Shop', ''];   /* 10 Dec (STEP 8): the Vera shop (the TODAY sign shows what is new) */   /* 5 Dec (Dev): the shop lives in the Mall */
  const b = nearBench(); if (b) return ['sit', 'Sit', 'on the bench', b];
  /* 7 Dec eve (Dev): the smart button. After job/place actions: my parked car, then someone to wave at, else Jump (small cream, no label) */
  if (car && car.visible && car.userData.placed && Math.hypot(CAR.x - px, CAR.z - pz) < 7 && (!CZ.day1 || CZ.day1.carOk())) return ['drive', 'Drive', 'my car'];
  const o = nearPerson(); if (o) return ['wave', 'Wave', '@' + o.name, o]; return ['jump', '', '']; }
function showAct() { const k = act[0] + act[2]; if (k === actK) return; actK = k; $('czAct').classList.toggle('none', act[0] === 'none'); $('czAct').classList.toggle('jump', act[0] === 'jump'); { const kb = $('czAct').querySelector('kbd'); if (kb) kb.textContent = act[0] === 'jump' ? '␣' : 'E'; } $('czActL').textContent = act[1]; $('czActS').textContent = act[2]; $('czAct').setAttribute('aria-label', act[0] === 'none' ? 'Jump' : (act[1] + ' ' + act[2]).trim()); $('czActI').innerHTML = actIcon(act[0]); }
// 8 Dec (Dev): a small icon above the action's label
const AIC = VI.act;
const actIcon = k => { const d = k === 'shopv' ? VI.shops.store : /^(wave)$/.test(k) ? AIC.wave : /^(drive|out)$/.test(k) ? AIC.car : /^(sit|stand)$/.test(k) ? AIC.sit : /^b/.test(k) ? AIC.box : /^shop$/.test(k) ? AIC.bag : /^(deliver|van)$/.test(k) ? AIC.box : k === 'job' ? AIC.case : k === 'depot' ? AIC.truck : /(claim|have|edit|who|wait|inside)$/.test(k) ? AIC.home : k === 'travel' ? AIC.bus : AIC.star;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`; };
function sitDown(b) { sitting = b; const sy = b.big ? SITY.big : b.sy, fw = b.big ? SITY.fw : b.fw; px = b.x + Math.sin(b.ry) * fw; pz = b.z + Math.cos(b.ry) * fw; sitting.y = sy; me.root.rotation.y = b.ry; me.busy = 0; me.play('sit'); }
function standUp() { const b = sitting; sitting = null; if (!b) return; const f = findFree(b.x + Math.sin(b.ry) * 1.1, b.z + Math.cos(b.ry) * 1.1); px = f[0]; pz = f[1]; me.play('idle'); }
function doAct() { if (DR.on || YARD.on) return; act = pickAct(); const [kind, , , o] = act; if (kind === 'none' || kind === 'jump') { jump(); return; }   /* 8 Dec (Dev): nothing to do = the pie jumps */ if (kind === 'drive') { enterCar(); actT = 0; return; }
  if (kind === 'edit') { openEditor(); actT = 0; return; }
  if (CZ.jobs && CZ.jobs.doAct(kind, o)) { actT = 0; return; }
  if (CZ.shopv && CZ.shopv.doAct(kind)) { actT = 0; return; }
  if (CZ.day1 && CZ.day1.doAct(kind, o)) { actT = 0; return; }
  if (kind === 'shop') { if (CZ.store) CZ.store.open('mall'); else shopOpen(); actT = 0; return; }   /* 10 Dec (STEP 8): the Vera shop */
  if ((BLD && BLD.do(kind)) || forestDo(kind, o) || ranchDo(kind, o) || ncDo(kind, o)) { actT = 0; return; }
  if (kind === 'out') leaveCar(); else if (kind === 'stand') standUp(); else if (kind === 'sit') sitDown(o);
  else { me.once('emote-yes'); if (o) { const p = o.c ? o.c.root.position : null; if (p) me.root.rotation.y = Math.atan2(p.x - px, p.z - pz);
      wavedNear = true; if (CZ.waved && o.name) CZ.waved(o.name); if (o.c && o.c.busy <= 0) { setTimeout(() => o.c.once('emote-yes'), 450); toast('@' + o.name + ' waves back'); } } }
  actT = 0; }
$('czAct').onclick = doAct;
// --- car button (section 6e does the driving)
// 30 Nov (Dev: phone driving was confusing): on phones the car gets its own controls like phone racing games: steer left/right with the left thumb, gas and brake with the right.
const PED = { l: 0, r: 0, g: 0, b: 0, el: null };
if (MOB) { const css = document.createElement('style'); css.textContent = '#czPed{position:absolute;inset:0;pointer-events:none;z-index:4}#czPed button{position:absolute;pointer-events:auto;touch-action:none;border:3px solid rgba(251,246,236,.92);background:rgba(43,36,32,.32);color:#fff;font:700 15px Poppins,system-ui,sans-serif;border-radius:22px;width:78px;height:78px;bottom:calc(26px + var(--b));-webkit-user-select:none;user-select:none}#czPed button.on{background:rgba(47,143,111,.75)}#czPed [data-k=l]{left:calc(18px + var(--l))}#czPed [data-k=r]{left:calc(106px + var(--l))}#czPed [data-k=g]{right:calc(18px + var(--r));height:110px;bottom:calc(26px + var(--b));border-radius:18px}#czPed [data-k=b]{right:calc(106px + var(--r));width:70px;height:70px;bottom:calc(26px + var(--b))}#cozy.driving #czStick,#cozy.driving #czRun,#cozy.driving #czJump,#cozy.driving #czCarB,#cozy.driving #czPhoto{display:none}#cozy.driving #czAct{bottom:calc(152px + var(--b));right:calc(18px + var(--r))}';
  document.head.appendChild(css); const d = document.createElement('div'); d.id = 'czPed'; d.hidden = true; d.innerHTML = '<button data-k="l" aria-label="Steer left">◀</button><button data-k="r" aria-label="Steer right">▶</button><button data-k="b" aria-label="Brake">Brake</button><button data-k="g" aria-label="Gas">Gas</button>'; root.appendChild(d); PED.el = d;
  d.querySelectorAll('button').forEach(b => { const k = b.dataset.k, on = v => e => { e.preventDefault(); e.stopPropagation(); PED[k] = v; b.classList.toggle('on', !!v); if (v) try { b.setPointerCapture(e.pointerId); } catch (_) {} };
    b.addEventListener('pointerdown', on(1)); b.addEventListener('pointerup', on(0)); b.addEventListener('pointercancel', on(0)); b.addEventListener('lostpointercapture', on(0)); }); }
function hudCar(on) { if (PED.el) { PED.el.hidden = !on; root.classList.toggle('driving', !!on); if (!on) PED.l = PED.r = PED.g = PED.b = 0; } driveBtn.innerHTML = (on ? IC.walk : IC.car) + '<kbd>C</kbd>'; driveBtn.setAttribute('aria-label', on ? 'Get out of the car' : 'Call my car'); driveBtn.setAttribute('aria-pressed', on); if (on && sitting) standUp(); actT = 0; }
// --- photo: the 3D picture plus a small Vinland caption, then share (phones) or save (laptops)
function photo() { try { R3.render(S3, CAM); const src = R3.domElement, w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(src, 0, 0);
    const fs = Math.round(Math.max(14, h * 0.032)), txt = 'Life in Vinland · @buildacountry'; g.font = `700 ${fs}px Poppins, system-ui, sans-serif`; const tw = g.measureText(txt).width, pad = fs * 0.7, bx = fs, by = h - fs * 2.6;
    g.fillStyle = 'rgba(251,246,236,.94)'; g.beginPath(); g.roundRect ? g.roundRect(bx, by, tw + pad * 2, fs * 1.8, fs * 0.9) : g.rect(bx, by, tw + pad * 2, fs * 1.8); g.fill(); g.fillStyle = '#2B2420'; g.textBaseline = 'middle'; g.fillText(txt, bx + pad, by + fs * 0.92);
    const fl = $('czFlash'); fl.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.remove('on')));
    cv.toBlob(bl => { if (!bl) return; const file = typeof File === 'function' ? new File([bl], 'vinland.jpg', { type: 'image/jpeg' }) : null;
      VTe('share_card_made', { k: 'photo' }); if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).then(() => VTe('share_card_shared', { k: 'photo' })).catch(() => {});
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'vinland.jpg'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Photo saved'); } }, 'image/jpeg', 0.9);
    photoTaken = true; if (CZ.onPhoto) CZ.onPhoto(); } catch (e) { toast('Could not take a photo here'); } }
$('czPhoto').onclick = photo;
// --- menu: find a home, free bus, time of day
const menuEl = $('czMenu'); let menuFor = '';
let menuTab = 'me'; function menuShow(t) { menuTab = t; }   /* 4 Dec (Dev OK'd): one short menu, no tabs: Your home, Find, Time + Sound, and ‹ Lobby at the top. Passport, look, wallet and shop live in the lobby. */
function openMenu(focus) { menuShow(focus ? 'go' : menuTab); menuEl.hidden = false; $('czFindMsg').textContent = ''; for (const k in keys) keys[k] = false; if (focus) setTimeout(() => $('czFindI').focus(), 60); else $('czMenuX').focus(); }
const closeMenu = () => { menuEl.hidden = true; $('czFindI').blur(); };
$('czMe').onclick = () => openMenu(!meName); $('czMenuX').onclick = closeMenu; menuEl.addEventListener('pointerdown', e => { if (e.target === menuEl) closeMenu(); });
function VTe(n, p, k) { try { if (window.VT) (k ? VT.once(n, p, k) : VT.ev(n, p)); } catch (e) {} }   // 9 Dec (Dev, STEP 2): analytics (map/vtrack.js), test game only
// 9 Dec (Dev, STEP 3): visiting a home by name and the Shop's ride to the Mall count as 1 free-bus trip (same 5 a day, same chip, same "no trips" card)
function busPay(id, go) { const D = CZ.day1; if (!D || !D.busGo) return go(); D.busGo(id, go); }
function busTo(x, z, label, then) { VTe('travel', { f: where || '', t: String(label || '') }); closeMenu(); if (driving) leaveCar(); if (sitting) standUp(); const fd = $('czFade'); fd.classList.add('on');
  setTimeout(() => { const f = findFree(x, z); px = f[0]; pz = f[1]; footY = floorAt(px, pz, GND); stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); refreshPeople(); first = true; mapK = '';
    setTimeout(() => { fd.classList.remove('on'); toast(label); if (then) then(); }, 120); }, RM ? 0 : 360); }
const roadNear = (x, z) => { let best = [x, z], bd = 1e9; for (const r of MDX.roads) { const qx = Math.max(r[2] - r[0] / 2, Math.min(r[2] + r[0] / 2, x)), qz = Math.max(r[3] - r[1] / 2, Math.min(r[3] + r[1] / 2, z)), d = Math.hypot(qx - x, qz - z); if (d < bd) { bd = d; best = [qx, qz]; } } return best; };
const STOPS = [["Citizens' Plaza", "Citizens' Plaza"], ['Market', 'Market'], ['New Market', 'New Market'], ['Beach shops', 'Beach shops'], ['Mall', 'Mall'], ['Hospital', 'Hospital'], ['School', 'School'], ['Parliament', 'Parliament'], ['Vinland National Stadium', 'Stadium'], ['Beach Resort', 'Beach Resort']]
  .map(([n, t]) => { const q = MDX.places.find(q => q[0] === n); if (q) return { t, x: q[1] + q[3] / 2, z: q[2] + q[4] / 2, place: n }; const m = MKT.find(m => m.t === n); return m ? { t, x: m.x, z: m.z } : null; }).filter(Boolean);
function renderBus() { if (CZ.day1) return CZ.day1.fillMenu(); const box = $('czBus'); box.textContent = '';   /* 8 Dec (Dev): one travel list (section DAY 1) */ const list = (meHome ? [{ t: 'My home', home: meHome }] : []).concat(STOPS);
  list.forEach(s => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = s.t;
    bt.onclick = () => { if (s.home) return busTo(s.home.x, s.home.z + 9, 'Welcome home, @' + s.home.user); const p = s.place === "Citizens' Plaza" ? [0, 32] : s.raw ? [s.x, s.z] : roadNear(s.x, s.z); busTo(p[0], p[1], 'Free bus: ' + s.t); };
    box.appendChild(bt); }); }
$('czFind').onsubmit = e => { e.preventDefault(); const raw = $('czFindI').value.trim().replace(/^@/, ''), h = homeOf(raw), msg = $('czFindMsg');
  if (!raw) { msg.textContent = 'Type an Instagram name, like your own.'; return; }
  if (!h) { msg.textContent = 'No home for @' + raw.slice(0, 30) + ' yet. Follow @buildacountry and comment HOME to get yours.'; return; }
  const mine = meHome === h; $('czFindI').value = '';   /* 1 Dec: a typed name is a visit; only the login makes a home yours */
  const goV = () => busTo(h.x, h.z + 9, mine ? 'Welcome home, @' + h.user : "This is @" + h.user + "'s home", () => { visitedHome = true; if (!mine && !SESS()) setTimeout(() => toast('Is this you? Log in from the menu to make it yours'), 2800); }); if (mine) goV(); else busPay('visit', goV); };
showMe();
// --- keys on laptops: E action, C car, P photo, M menu, Esc closes
addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape') closeMenu(); return; } if (e.repeat || (window.VFRONT && VFRONT.on)) return; const k = e.key.toLowerCase();
  if (k === 'escape' && !menuEl.hidden) closeMenu(); else if (k === 'm') menuEl.hidden ? openMenu(!meName) : closeMenu(); else if (!menuEl.hidden) return; else if (k === ' ') { e.preventDefault(); jump(); } else if (k === 'e' || (k === 'enter' && (e.target === document.body || e.target === R3.domElement))) { e.preventDefault(); doAct(); } else if (k === 'c') driveBtn.click(); else if (k === 'p') photo(); });
// --- phones held upright: a gentle hint to turn sideways (the game still works upright)
const turnEl = $('czTurn'); let turnT = 0;
function turnHint() { const up = TOUCH && innerHeight > innerWidth * 1.15; clearTimeout(turnT); turnEl.classList.toggle('off', !up); if (up) turnT = setTimeout(() => turnEl.classList.add('off'), 6000); }
addEventListener('resize', () => { turnHint(); mapK = ''; });
let hudT = 0, whereT = 0;
// --- jump (Dev, 28 Nov: "add jump, it gets stuck sometimes"): a hop that clears benches and kerbs; if you land somewhere you can't stand, you step out to the nearest free spot
let jumpT = 0, jumpD = 0, jumps = 0; const JUMP = 0.55;
function jump() { if (driving || jumpT > 0) return; if (sitting) standUp(); jumpT = JUMP; jumpD = 0; jumps++; me.busy = 0; }
// 29 Nov eve (physics pass 1): walking has weight. WK.v = your speed now (it builds up and eases off), WK.a = the way you are going; lean into turns, tip forward when you speed up, squash a little when you land
const WK = { v: 0, a: 0, pv: 0, ry: 0, lean: 0, tilt: 0, sq: 0, base: null }; CZ.wk = WK;
function land() { jumpT = 0; CZ.sfx && CZ.sfx('thud'); if (!(WK.sq > 0)) WK.base = me.root.scale.clone(); WK.sq = 1; CZ.buildFx && CZ.buildFx(px, pz, 'path'); if ((!walkFree(px, pz) || wetAt(px, pz)) && !SEA.inSea(px, pz)) { const a = me.root.rotation.y, f = findFree(px + Math.sin(a) * 0.8, pz + Math.cos(a) * 0.8); px = f[0]; pz = f[1]; } }
const jumpY = () => { if (jumpT <= 0) return 0; const t = 1 - jumpT / JUMP; return 3.6 * t * (1 - t); };
$('czJump').onclick = jump;
function hudStep(dt) { mapT -= dt; if (mapT <= 0) { mapT = 0.12; drawMap(); }
  whereT -= dt; if (whereT <= 0) { whereT = 0.5; const w = whereNow(); if (w !== where) { where = w; whereEl.textContent = w; } if (meHome && Math.hypot(meHome.x - px, meHome.z - pz) < 14) visitedHome = true; }
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; checkTasks(); }
  actT -= dt; if (actT <= 0) { actT = 0.2; act = pickAct(); showAct(); if (TOUCH) { const rn = roadNear(px, pz); driveBtn.classList.toggle('far', !driving && Math.hypot(rn[0] - px, rn[1] - pz) > 9); } } }   // 1 Dec: on phones the car button shows only near a road

// ---------- 6h. DREAM HOME v1 (Dev chose it, 28 Nov poll winner): build your own home on your own plot ----------
// Clash-of-Clans part (Dev): a 1 m grid on the 10 x 10 m plot. Drag room blocks (up to 3), drag fences (they join up), drop trees, flowers, lamps, paths.
// Tiny Glade part: you never place a wall, window or roof. The house builds itself on your blocks: walls, windows, door, roof, and a path to the gate.
// Only your own home, only inside your own plot: the map layout never changes. Saved on this phone for now (online saving comes with login).
const YARD = { on: false, cam: null, p: null, box: new Map() };   // 5 Dec: the kit home + yard designer (map/yard.js) on the new-cut plots
const DR = { on: false, rec: null, saved: null, g: null, home: null, tool: 'room', drag: null, sel: -1, yaw: 0, pit: null, zm: 1, pan: [0, 0] };
const DCOL = { wall: ['#f6f0e2', '#f3e2a0', '#f2cfb3', '#cfe0d8', '#d9d2ea', '#e9c7c0', '#c9d8ec', '#8a5a3a'], roof: ['#c8603f', '#5b5f66', '#3f6f8f', '#47684a', '#8a5a3a', '#b5543a', '#2f2b28'], door: ['#47684a', '#3f5866', '#b5543a', '#c9922e', '#7a4f34', '#f6f3ea'] };
const DFENCE = ['stone', 'white', 'wood', 'hedge', 'none'];
// 6 Dec (Dev: "american suburb style, spanish style, modern homes"): New City house styles. Picking one sets its walls, windows, door, porch, roof and colours; every part can still be tapped and changed
const HSTYLES = [['', 'Classic'], ['suburb', 'American'], ['spanish', 'Spanish'], ['modern', 'Modern']];
const HSDEF = { suburb: { wall: 'siding', window: 'hung', door: 'sidelights', porch: 'veranda' }, spanish: { wall: 'stucco', window: 'grille', door: 'arched', porch: 'arcade' }, modern: { wall: 'render', window: 'glass', door: 'pivot', porch: 'canopy' } };
const HSP = { suburb: { wc: '#c9d8ec', rc: '#4a4e55', dc: '#2f3e4e', r: 'gable', wall: ['#c9d8ec', '#f6f3ea', '#e9e2cf', '#b9c7b0', '#8fa3b8', '#d8c3a5', '#9aa3ab', '#b5523a'], roof: ['#4a4e55', '#5b5f66', '#3a3530', '#6b5a4a', '#3f4b3f', '#7a2e22'], door: ['#2f3e4e', '#2f2b28', '#7a2e22', '#47684a', '#3f5866', '#f6f3ea'] },
  spanish: { wc: '#f3e3c8', rc: '#c0603c', dc: '#5a3a28', r: 'hip', wall: ['#f3e3c8', '#f4ede1', '#efe0c4', '#f2d6b8', '#e8c9a8', '#f6f3ea', '#e6d3b3'], roof: ['#c0603c', '#b5543a', '#a8482e', '#cf7a4a', '#9a4a32'], door: ['#5a3a28', '#3d2a1e', '#47684a', '#2f3e4e', '#7a2e22'] },
  modern: { wc: '#f2f0ea', rc: '#3a3a3a', dc: '#a8754a', r: 'flat', wall: ['#f2f0ea', '#e6e4de', '#cfcac0', '#8d8a85', '#3a3a3a', '#c9d2d6'], roof: ['#3a3a3a', '#2b2b2b', '#8d8a85', '#f2f0ea', '#5b5f66'], door: ['#a8754a', '#8a5a3a', '#c49a6c', '#5a4636', '#2b2b2b'] } };
const HSCODE = { 701: 'suburb', 702: 'spanish', 703: 'modern' };
const NC_HSC = 1.3;   // 6 Dec (Dev chose): New City houses 1.3x on the map; in the builder they stay true to the grid
const hsApply = (R, v) => { R.hs = v; ['wm', 'ws', 'ds', 'pc'].forEach(k => delete R[k]); const p = HSP[v] || { wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', r: 'gable' }; R.wc = p.wc; R.rc = p.rc; R.dc = p.dc; R.r = p.r; if (!v) delete R.hs; };
DCOL.farm = ['#f3eee2', '#b5452f', '#e8d9a8', '#9fb7c9', '#cfe0d8', '#8a5a3a']; DCOL.froof = ['#5b5f66', '#7a2e22', '#3e4a3d', '#2f2b28', '#8a5a3a', '#3f6f8f'];   // ranch farmhouses
DCOL.log = ['#a0703f', '#8a5a3a', '#6b4a32', '#c49a6c', '#5a4636', '#b98a5a']; DCOL.croof = ['#4a3b30', '#5b5f66', '#47684a', '#7a3b2a', '#2f2b28', '#3f6f8f'];   // forest cabins
const canDream = h => FREE_STYLE && h && h.status === 'active' && !h.flat && !h.villa && !h.fp && !h.kind;
const dreamKey = u => 'vin_dream_' + String(u || '').toLowerCase();
function dreamDefault() { const f = []; for (let i = 0; i < 10; i++) { f.push([i, 0], [i, 9]); } for (let j = 1; j < 9; j++) f.push([0, j], [9, j]);   // stone wall round the plot, gate in the middle of the front
  return { v: 1, b: [[2, 1, 7, 6, 2]], r: 'gable', wc: '#f6f0e2', rc: '#c8603f', dc: '#47684a', fs: 'stone', f: f.filter(([i, j]) => !(j === 9 && (i === 4 || i === 5))), g: [['tree', 1, 8], ['bush', 8, 7], ['flowers', 2, 7], ['flowers', 7, 7]] }; }
function dreamLoad(u) { try { const r = LS.get(dreamKey(u)); return r && r.v === 1 && Array.isArray(r.b) ? r : null; } catch (e) { return null; } }
// --- geometry: one main mesh (vertex colours) + glass + warm lamps, in plot space (x right, z to the front gate, metres) ---
const ELLG = new T.SphereGeometry(1, 9, 6).toNonIndexed();
function dreamMesh(rec, hsc = 1) {   // hsc (6 Dec, Dev: "houses look tiny next to the city centre"): New City houses are drawn bigger (1.3) round their middle; the garden, fence and plot stay where they were built
  const P = { m: [], mc: [], g: [], w: [], d: [], dc: [] }, cc = new T.Color();
  const tri = (L, C, a, b, c, col) => { L.push(...a, ...b, ...c); if (C) { cc.set(col); const r = Math.round(cc.r * 255), g = Math.round(cc.g * 255), bl = Math.round(cc.b * 255); for (let k = 0; k < 3; k++) C.push(r, g, bl); } };
  const quad = (L, C, a, b, c, d, col) => { tri(L, C, a, b, c, col); tri(L, C, a, c, d, col); };
  const box = (x0, y0, z0, x1, y1, z1, col, L = P.m, C = P.mc) => { const A = [x0, y0, z1], B = [x1, y0, z1], Cc = [x1, y1, z1], D = [x0, y1, z1], E = [x0, y0, z0], F = [x1, y0, z0], G = [x1, y1, z0], H = [x0, y1, z0];
    quad(L, C, A, B, Cc, D, col); quad(L, C, F, E, H, G, col); quad(L, C, B, F, G, Cc, col); quad(L, C, E, A, D, H, col); quad(L, C, D, Cc, G, H, col); quad(L, C, E, F, B, A, col); };
  const N = rec.n || 10, H2 = N / 2, FARM = rec.st === 'farm', CAB = rec.st === 'cabin', Y0 = 0.2, FH = 2.9, tx = i => -H2 + i, tz = j => -H2 + j;   // 28 Nov: any plot size (forest plots are 30 x 30), CAB = forest log cabin
  const shade = (c, k) => { const q = new T.Color(c); return '#' + q.setRGB(q.r * k, q.g * k, q.b * k).getHexString(); };
  // 6 Dec (Dev: "make it how real homes are designed, be an architect"): New City house styles. '' = Classic (drawn exactly as before), suburb = American suburb, spanish, modern.
  // DB = how high the ground floor sits (American homes stand on a raised foundation, the others on a slab), Yd = the door sill
  const HS = rec.hs || '', SUB = HS === 'suburb', SPA = HS === 'spanish', MOD = HS === 'modern', HD = HSDEF[HS] || {}, DB = SUB ? 0.35 : HS ? 0.15 : 0, Yd = Y0 + DB, TRIM = '#f6f3ea', IRON = '#2b2622';
  const bxs = (ax, ay, az, bx2, by, bz, col, L, C) => box(Math.min(ax, bx2), Math.min(ay, by), Math.min(az, bz), Math.max(ax, bx2), Math.max(ay, by), Math.max(az, bz), col, L, C);   // a box from any two corners
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vlrp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], voff = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
  const vnrm = (a, b, c) => { const u = vsub(b, a), v = vsub(c, a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  // a roof face: p0-p1 = the eave, q0-q1 = the ridge (q0 = q1 on a hip end). courses = shingle rows across it; ribs = barrel tiles / metal seams running down it, cut off at the hips
  const courses = (p0, p1, q0, q1, gap, col) => { const n = vnrm(p0, p1, q1), S = Math.hypot(...vsub(vlrp(q0, q1, 0.5), vlrp(p0, p1, 0.5))), c = Math.floor(S / gap), dt = 0.05 / S;
    for (let i = 1; i < c; i++) { const t = i / c; quad(P.m, P.mc, voff(vlrp(p0, q0, t), n, 0.02), voff(vlrp(p1, q1, t), n, 0.02), voff(vlrp(p1, q1, t + dt), n, 0.02), voff(vlrp(p0, q0, t + dt), n, 0.02), col); } };
  const ribs = (p0, p1, q0, q1, gap, hw, h, c1, c2) => { const n = vnrm(p0, p1, q1), E = vsub(p1, p0), EL = Math.hypot(E[0], E[1], E[2]), e = [E[0] / EL, E[1] / EL, E[2] / EL];
    const pj = q => ((q[0] - p0[0]) * e[0] + (q[1] - p0[1]) * e[1] + (q[2] - p0[2]) * e[2]) / EL, s0 = pj(q0), s1 = pj(q1), U = vsub(q0, vlrp(p0, p1, s0)), cnt = Math.floor(EL / gap);
    for (let k = 0; k < cnt; k++) { const s = (k + 0.5) / cnt; let t = 1; if (s0 > 0.01) t = Math.min(t, s / s0); if (s1 < 0.99) t = Math.min(t, (1 - s) / (1 - s1)); if (t < 0.06) continue;
      const B = vlrp(p0, p1, s), Tp = voff(B, U, t), B0 = voff(B, e, -hw), B1 = voff(B, e, hw), T0 = voff(Tp, e, -hw), T1 = voff(Tp, e, hw), Bm = voff(B, n, h), Tm = voff(Tp, n, h);
      quad(P.m, P.mc, B0, Bm, Tm, T0, c1); quad(P.m, P.mc, Bm, B1, T1, Tm, c2); } };
  // a sloped slab (porch roofs): top a-b-c-d, th thick, cu = the colour of its underside
  const slab = (a, b, c, d, th, col, cu) => { if (vnrm(a, b, c)[1] < 0) [a, b, c, d] = [b, a, d, c]; const dn = p => [p[0], p[1] - th, p[2]], A = dn(a), B = dn(b), C2 = dn(c), D = dn(d);
    quad(P.m, P.mc, a, b, c, d, col); quad(P.m, P.mc, B, A, D, C2, cu || col); quad(P.m, P.mc, A, B, b, a, col); quad(P.m, P.mc, B, C2, c, b, col); quad(P.m, P.mc, C2, D, d, c, col); quad(P.m, P.mc, D, A, a, d, col); };
  const btop = b => (b[5] || 0) === 2 ? Y0 + 0.9 : Y0 + ((b[5] || 0) === 3 ? 1 : Math.max(1, Math.min(3, (b[4] || 1) + ((b[5] || 0) === 1 ? 1 : 0)))) * FH;
  const pyr = (cx, cy, cz, r, h, col) => { const A = [cx - r, cy, cz - r], B = [cx + r, cy, cz - r], C = [cx + r, cy, cz + r], D = [cx - r, cy, cz + r], Tp = [cx, cy + h, cz]; tri(P.d, P.dc, A, B, Tp, col); tri(P.d, P.dc, B, C, Tp, col); tri(P.d, P.dc, C, D, Tp, col); tri(P.d, P.dc, D, A, Tp, col); };
  // 28 Nov (Dev, "Tiny Glade feel"): soft round shapes. puck = a flat round slab, bar = a slab from one point to another. Squares next to each other melt into one shape.
  const hsh = (i, j, k = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  const puck = (cx, cz, r, y0, y1, col, n = 10, L = P.m, C = P.mc) => { const st = Math.PI * 2 / n, pt = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    for (let k = 0; k < n; k++) { const a = k * st, b = a - st; tri(L, C, [cx, y1, cz], pt(a, y1), pt(b, y1), col); quad(L, C, pt(a, y0), pt(b, y0), pt(b, y1), pt(a, y1), col); } };
  const bar = (ax, az, bx, bz, w, y0, y1, col, L = P.m, C = P.mc) => { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    const A = [ax + nx, 0, az + nz], B = [bx + nx, 0, bz + nz], Cq = [bx - nx, 0, bz - nz], D = [ax - nx, 0, az - nz], at = (p, y) => [p[0], y, p[2]];
    const top = [A, B, Cq, D].map(p => at(p, y1)), bot = [A, B, Cq, D].map(p => at(p, y0)); const up = (nx * dz - nz * dx) < 0;
    if (up) quad(L, C, top[0], top[1], top[2], top[3], col); else quad(L, C, top[3], top[2], top[1], top[0], col);
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; if (up) quad(L, C, bot[k], bot[k2], top[k2], top[k], col); else quad(L, C, bot[k2], bot[k], top[k], top[k2], col); } };
  const NB8 = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const blob = (set, r, w, y0, y1, col, n) => set.forEach(sk => { const [i, j] = sk.split(',').map(Number), cx = tx(i) + 0.5, cz = tz(j) + 0.5; puck(cx, cz, r * (0.92 + 0.16 * hsh(i, j)), y0, y1, col, n);
    NB8.forEach(([a, b]) => { if (!set.has((i + a) + ',' + (j + b))) return; if (a && b && (set.has((i + a) + ',' + j) || set.has(i + ',' + (j + b)))) { if (set.has((i + a) + ',' + j) && set.has(i + ',' + (j + b))) puck(cx + a * 0.5, cz + b * 0.5, r * 0.9, y0, y1, col, n); return; } bar(cx, cz, cx + a, cz + b, w, y0, y1, col); }); });
  const AGE = rec.t0 ? Math.max(0, (Date.now() - rec.t0) / 864e5) : 0, GROW = Math.min(1, 0.4 + AGE / 5);   // little life grows in over ~3 days
  box(-H2, 0, -H2 + JR(N)[0], H2, Y0, -H2 + JR(N)[1], CAB ? '#86b850' : '#8fc25a');   // lawn (New City new-cut plots: only the 28 m deep plot)
  const inBlock = (x, z, skip) => rec.b.some((b, k) => k !== skip && x > tx(b[0]) + 0.02 && x < tx(b[2] + 1) - 0.02 && z > tz(b[1]) + 0.02 && z < tz(b[3] + 1) - 0.02);
  // door: on the front wall of the block whose front is nearest the gate, at the column nearest the middle
  let door = null; { let best = -1e9; rec.b.forEach((b, k) => { if ((b[5] === 1 || b[5] === 3) && rec.b.some(q => q[5] !== 1 && q[5] !== 3)) return; const fz = tz(b[3] + 1); for (let i = b[0]; i <= b[2]; i++) { const x = tx(i) + 0.5; if (inBlock(x, fz + 0.3, k)) continue; const sc = fz * 10 - Math.abs(x) * 3; if (sc > best) { best = sc; door = { x, z: fz, k }; } } }); }
  const BIGK = rec.b.reduce((m, b, k) => (b[2] - b[0] + 1) * (b[3] - b[1] + 1) * (b[5] ? 0.5 : 1) > (rec.b[m][2] - rec.b[m][0] + 1) * (rec.b[m][3] - rec.b[m][1] + 1) * (rec.b[m][5] ? 0.5 : 1) ? k : m, 0);   // chimney on the biggest room
  // 6 Dec: the style windows. P2 = a box in window space: u along the wall, y up, d out from the wall
  const win2 = (WS, wx, wz, nx, nz, yf, f) => { const P2 = (u0, y0, d0, u1, y1, d1, col, L, C) => nz !== 0 ? bxs(wx + u0, y0, wz + nz * d0, wx + u1, y1, wz + nz * d1, col, L, C) : bxs(wx + nx * d0, y0, wz + u0, wx + nx * d1, y1, wz + u1, col, L, C);
    if (WS === 'hung') { const yb = yf + DB + 0.6, yt = yb + 1.5, hw = 0.45, ym = (yb + yt) / 2;   // American double-hung sash: white casing, a sill and a head cap, the meeting rail across the middle, louvred shutters half the window wide
      P2(-hw - 0.12, yb - 0.06, 0, hw + 0.12, yt + 0.2, 0.07, TRIM); P2(-hw, yb, 0.07, hw, yt, 0.1, '#3f5866', P.g, null); P2(-hw - 0.17, yb - 0.12, 0, hw + 0.17, yb - 0.02, 0.16, TRIM); P2(-hw - 0.16, yt + 0.2, 0, hw + 0.16, yt + 0.28, 0.11, TRIM);
      P2(-hw, ym - 0.04, 0.07, hw, ym + 0.04, 0.13, TRIM); P2(-0.02, yb, 0.07, 0.02, yt, 0.12, TRIM);
      [-1, 1].forEach(sg => { P2(sg * (hw + 0.14), yb, 0.02, sg * (hw + 0.57), yt, 0.07, rec.dc); P2(sg * (hw + 0.2), ym - 0.03, 0.07, sg * (hw + 0.51), ym + 0.03, 0.09, shade(rec.dc, 0.75)); }); return; }
    if (WS === 'grille') { const yb = yf + 0.95, yt = yb + 1.2, hw = 0.42, SC = shade(rec.wc, 0.93), WD = '#5a3a28';   // Spanish: a deep opening in a thick wall, a round arch head, a tiled sill, dark wood frame; an iron grille downstairs, a little iron balcony upstairs
      P2(-hw - 0.2, yb - 0.1, 0, -hw, yt + 0.35, 0.16, SC); P2(hw, yb - 0.1, 0, hw + 0.2, yt + 0.35, 0.16, SC); P2(-hw, yt + 0.22, 0, hw, yt + 0.35, 0.16, SC);
      P2(-hw, yt + 0.08, 0, -hw + 0.2, yt + 0.22, 0.16, SC); P2(hw - 0.2, yt + 0.08, 0, hw, yt + 0.22, 0.16, SC); P2(-hw, yt - 0.04, 0, -hw + 0.07, yt + 0.08, 0.16, SC); P2(hw - 0.07, yt - 0.04, 0, hw, yt + 0.08, 0.16, SC);
      P2(-hw - 0.24, yb - 0.16, 0, hw + 0.24, yb, 0.2, '#b9714f'); P2(-hw, yb, 0, hw, yt + 0.22, 0.03, WD); P2(-hw + 0.06, yb + 0.06, 0.03, hw - 0.06, yt + 0.16, 0.05, '#3f5866', P.g, null); P2(-0.025, yb, 0.03, 0.025, yt + 0.2, 0.07, WD);
      if (f === 0) { for (let q = -2; q <= 2; q++) P2(q * hw / 2.6 - 0.015, yb, 0.13, q * hw / 2.6 + 0.015, yt + 0.06, 0.16, IRON); [yb + 0.3, yt - 0.2].forEach(y => P2(-hw, y - 0.015, 0.13, hw, y + 0.015, 0.16, IRON)); }
      else { const bw = hw + 0.28; P2(-bw, yb - 0.12, 0, bw, yb, 0.58, SC); P2(-bw, yb + 0.88, 0.52, bw, yb + 0.92, 0.56, IRON); [-1, 1].forEach(sg => P2(sg * bw - 0.02, yb + 0.88, 0.16, sg * bw + 0.02, yb + 0.92, 0.56, IRON));
        for (let q = -3; q <= 3; q++) P2(q * bw / 3.2 - 0.012, yb, 0.53, q * bw / 3.2 + 0.012, yb + 0.9, 0.555, IRON); [-1, 1].forEach(sg => [0.25, 0.42].forEach(d => P2(sg * bw - 0.012, yb, d, sg * bw + 0.012, yb + 0.9, d + 0.025, IRON))); }
      return; }
    if (WS === 'glass') { const yb = yf + (f ? 0.9 : 0.3), yt = yf + 2.55, hw = 1.05, FR = '#2b2b2b';   // Modern: big glass, thin black frames; floor-to-ceiling downstairs, a deep picture-frame box round the upstairs windows
      P2(-hw - 0.05, yb - 0.05, 0, hw + 0.05, yt + 0.05, 0.05, FR); P2(-hw, yb, 0.05, hw, yt, 0.08, '#3f5866', P.g, null); P2(-0.025, yb, 0.05, 0.025, yt, 0.1, FR);
      if (f) { P2(-hw - 0.13, yt + 0.05, 0, hw + 0.13, yt + 0.13, 0.32, FR); P2(-hw - 0.13, yb - 0.13, 0, hw + 0.13, yb - 0.05, 0.32, FR); [-1, 1].forEach(sg => P2(sg * (hw + 0.05), yb - 0.13, 0, sg * (hw + 0.13), yt + 0.13, 0.32, FR)); } } };
  const HSR = [], hsMark = () => [P.m.length, P.g.length, P.w.length, P.d.length];   // vertex ranges that belong to the house (scaled by hsc at the end)
  const HAX = (Math.min(...rec.b.map(b => tx(b[0]))) + Math.max(...rec.b.map(b => tx(b[2] + 1)))) / 2, HAZ = (Math.min(...rec.b.map(b => tz(b[1]))) + Math.max(...rec.b.map(b => tz(b[3] + 1)))) / 2;
  const hsIn = (x, z) => { const S = hsc, sx = v => HAX + (v - HAX) * S, sz = v => HAZ + (v - HAZ) * S; return rec.b.some(b => x > sx(tx(b[0])) - 0.3 && x < sx(tx(b[2] + 1)) + 0.3 && z > sz(tz(b[1])) - 0.3 && z < sz(tz(b[3] + 1)) + 0.3) || (door && Math.abs(x - sx(door.x)) < 2.8 * S && z > sz(door.z) - 0.3 && z < sz(door.z) + 2.6 * S); };   // a garden piece the bigger house now covers is left out
  let hs0 = hsMark();
  rec.b.forEach((b, k) => { const x0 = tx(b[0]), x1 = tx(b[2] + 1), z0 = tz(b[1]), z1 = tz(b[3] + 1), KIND = b[5] || 0, fl = KIND === 2 || KIND === 3 ? 1 : Math.max(1, Math.min(3, (b[4] || 1) + (KIND === 1 ? 1 : 0))), top = KIND === 2 ? Y0 + 0.9 : Y0 + fl * FH;   // KIND 0 room, 1 tower, 2 A-frame
    box(x0, Y0, z0, x1, top, z1, rec.wc);
    const WM = rec.wm || HD.wall || (CAB ? 'logs' : FARM ? 'boards' : 'plain'), ring = (y, h, t, col) => { box(x0 - t, y, z1, x1 + t, y + h, z1 + t, col); box(x0 - t, y, z0 - t, x1 + t, y + h, z0, col); box(x1, y, z0 - t, x1 + t, y + h, z1 + t, col); box(x0 - t, y, z0 - t, x0, y + h, z1 + t, col); };   // 5 Dec: tap a wall to change what it is made of
    if (WM === 'brick') { const mo = shade(rec.wc, 1.25), qd = shade(rec.wc, 0.8); for (let y = Y0 + 0.62; y < top - 0.1; y += 0.32) ring(y, 0.035, 0.02, mo); [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz]) => { for (let y = Y0 + 0.35, q = 0; y < top - 0.2; y += 0.32, q++) { const w = q % 2 ? 0.2 : 0.32; box(cx - w, y, cz - w, cx + w, y + 0.28, cz + w, qd); } }); }
    if (WM === 'stone') { const ln = shade(rec.wc, 0.86), qd = shade(rec.wc, 0.74); for (let y = Y0 + 0.9; y < top - 0.1; y += 0.62) ring(y, 0.06, 0.03, ln); [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz]) => { for (let y = Y0 + 0.35, q = 0; y < top - 0.3; y += 0.5, q++) { const w = q % 2 ? 0.26 : 0.42; box(cx - w, y, cz - w, cx + w, y + 0.44, cz + w, qd); } }); }
    if (WM === 'logs') { const dk = shade(rec.wc, 0.8), ends = shade(rec.wc, 0.68); for (let y = Y0 + 0.4; y < top - 0.1; y += 0.36) { box(x0 - 0.05, y, z1, x1 + 0.05, y + 0.07, z1 + 0.05, dk); box(x0 - 0.05, y, z0 - 0.05, x1 + 0.05, y + 0.07, z0, dk); box(x1, y, z0 - 0.05, x1 + 0.05, y + 0.07, z1 + 0.05, dk); box(x0 - 0.05, y, z0 - 0.05, x0, y + 0.07, z1 + 0.05, dk); }   // log lines
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz]) => box(cx - 0.22, Y0, cz - 0.22, cx + 0.22, top, cz + 0.22, ends)); }   // crossed log ends at the corners
    if (WM === 'boards') { const ln = shade(rec.wc, 0.88); for (let y = Y0 + 0.5; y < top - 0.1; y += 0.3) { box(x0 - 0.03, y, z1, x1 + 0.03, y + 0.03, z1 + 0.03, ln); box(x0 - 0.03, y, z0 - 0.03, x1 + 0.03, y + 0.03, z0, ln); box(x1, y, z0 - 0.03, x1 + 0.03, y + 0.03, z1 + 0.03, ln); box(x0 - 0.03, y, z0 - 0.03, x0, y + 0.03, z1 + 0.03, ln); }   // farmhouse: clapboard lines + white corner boards
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz]) => box(cx - 0.12, Y0, cz - 0.12, cx + 0.12, top, cz + 0.12, '#f6f3ea')); }
    if (WM === 'siding') { const ln = shade(rec.wc, 0.86); for (let y = Y0 + 0.6; y < top - 0.34; y += 0.24) ring(y, 0.03, 0.025, ln); ring(top - 0.3, 0.3, 0.035, TRIM); for (let f = 1; f < fl; f++) ring(Y0 + f * FH - 0.06, 0.16, 0.035, TRIM);   // American lap siding: a shadow line every 24 cm, a white frieze board under the eaves and between floors,
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz]) => box(cx - 0.1, Y0, cz - 0.1, cx + 0.1, top, cz + 0.1, TRIM)); }   // white corner boards
    if (WM === 'stucco') ring(Y0, 0.55, 0.02, shade(rec.wc, 0.86));   // Spanish: smooth lime render, a darker band at the foot where the rain splashes
    if (WM === 'render' && KIND !== 2) { const clad = (ya, yb) => { const ln = shade(rec.dc, 0.72); ring(ya, yb - ya, 0.04, rec.dc);   // Modern: white render, with whole volumes (and the upper floor) clad in vertical timber slats
        for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.3) { box(x - 0.025, ya, z1 + 0.04, x + 0.025, yb, z1 + 0.065, ln); box(x - 0.025, ya, z0 - 0.065, x + 0.025, yb, z0 - 0.04, ln); }
        for (let z = z0 + 0.15; z < z1 - 0.1; z += 0.3) { box(x1 + 0.04, ya, z - 0.025, x1 + 0.065, yb, z + 0.025, ln); box(x0 - 0.065, ya, z - 0.025, x0 - 0.04, yb, z + 0.025, ln); } };
      if (KIND === 0 && door && k !== door.k) clad(Y0 + 0.15, top); else if (fl > 1) clad(Y0 + FH, top); }
    if (SUB) box(x0 - 0.08, Y0, z0 - 0.08, x1 + 0.08, Y0 + DB, z1 + 0.08, '#b9b4aa');   // American: a poured concrete foundation wall
    else if (MOD) box(x0 - 0.03, Y0, z0 - 0.03, x1 + 0.03, Y0 + 0.15, z1 + 0.03, '#4a4a4a');   // Modern: a dark shadow gap, the house seems to float
    else if (!SPA) box(x0 - 0.12, Y0, z0 - 0.12, x1 + 0.12, Y0 + 0.35, z1 + 0.12, CAB ? '#8f8a82' : FARM ? '#9a5a42' : '#d9c49a');   // plinth (stone under a cabin)
    if (KIND === 3 && !inBlock((x0 + x1) / 2, z1 + 0.3, k)) { const gx = (x0 + x1) / 2, gw = Math.min(x1 - x0 - 0.8, x1 - x0 >= 5.6 ? 4.9 : 2.7), gh = 2.2, GD = MOD ? '#3a3a3a' : SUB ? TRIM : rec.dc, ln = shade(GD, 0.82), TR = MOD ? '#2b2b2b' : SPA ? shade(rec.wc, 0.9) : TRIM;   // 6 Dec: a garage room: its door faces the street, a concrete drive runs out to the front
      box(gx - gw / 2 - 0.16, Y0, z1 - 0.02, gx + gw / 2 + 0.16, Y0 + gh + 0.16, z1 + 0.16, TR); box(gx - gw / 2, Y0, z1 + 0.16, gx + gw / 2, Y0 + gh, z1 + 0.2, GD);
      if (SPA) for (let u = gx - gw / 2 + 0.3; u < gx + gw / 2 - 0.1; u += 0.3) box(u - 0.015, Y0, z1 + 0.2, u + 0.015, Y0 + gh, z1 + 0.22, ln);   // Spanish: wooden carriage doors
      else for (let r = 1; r < 4; r++) box(gx - gw / 2 + 0.04, Y0 + r * gh / 4 - 0.02, z1 + 0.2, gx + gw / 2 - 0.04, Y0 + r * gh / 4 + 0.02, z1 + 0.22, ln);   // a sectional door: 4 panels
      if (MOD) for (let r = 0; r < 4; r++) box(gx - gw / 2 + 0.08, Y0 + r * gh / 4 + 0.08, z1 + 0.2, gx + gw / 2 - 0.08, Y0 + (r + 1) * gh / 4 - 0.08, z1 + 0.215, '#5a6a74', P.g, null);   // frosted glass panels
      else if (!SPA) { const nw = Math.max(2, Math.round(gw / 0.62)), cw = (gw - 0.24) / nw; for (let q = 0; q < nw; q++) { const u0 = gx - gw / 2 + 0.12 + q * cw; box(u0 + 0.04, Y0 + gh * 0.78, z1 + 0.2, u0 + cw - 0.04, Y0 + gh * 0.93, z1 + 0.215, '#3f5866', P.g, null); } }   // a row of little windows along the top
      if (gw / 2 + 0.45 < (x1 - x0) / 2) [-1, 1].forEach(s => box(gx + s * (gw / 2 + 0.34) - 0.09, Y0 + 2.0, z1 + 0.05, gx + s * (gw / 2 + 0.34) + 0.09, Y0 + 2.3, z1 + 0.22, '#ffd98a', P.w, null));   // a light each side
      box(gx - gw / 2 - 0.4, Y0, z1 + 0.05, gx + gw / 2 + 0.4, Y0 + 0.04, tz(JR(N)[1]), '#c9c0ae'); }
    if (!HS) for (let f = 1; f < fl; f++) box(x0 - 0.1, Y0 + f * FH - 0.08, z0 - 0.1, x1 + 0.1, Y0 + f * FH + 0.12, z1 + 0.1, CAB ? shade(rec.wc, 0.7) : '#e8d5b0');   // floor bands
    // windows along each side, one every other metre, not where another block covers the wall, not on the door
    const sides = [[x0, z1, x1, z1, 0, 1], [x1, z1, x1, z0, 1, 0], [x1, z0, x0, z0, 0, -1], [x0, z0, x0, z1, -1, 0]];
    const WS0 = rec.ws || HD.window || (CAB ? 'plain' : 'shutters'), WX = { hung: 1.05, grille: 0.65, glass: 1.1 }[WS0], DX = { sidelights: 1.05, pivot: 1.25, double: 1.0 }[rec.ds || HD.door] || 0.65;   // WX = how far a window reaches each side (with shutters), DX = the same for the door
    let chim = null; if (SUB && k === BIGK && KIND === 0 && rec.r !== 'flat') { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;   // American: the brick chimney stands outside, against a gable end wall (not next to another room)
      if (x1 - x0 >= z1 - z0) { if (!inBlock(x0 - 0.5, cz, k)) chim = { nx: -1, nz: 0, c: cz }; else if (!inBlock(x1 + 0.5, cz, k)) chim = { nx: 1, nz: 0, c: cz }; } else if (!inBlock(cx, z0 - 0.5, k)) chim = { nx: 0, nz: -1, c: cx }; }
    if (KIND !== 2) sides.forEach(([ax, az, bx, bz, nx, nz]) => { const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(len / ({ hung: 2.4, grille: 2.6, glass: 3.2 }[WS0] || 1.9))), step = len / n;
      if (KIND === 3 && nz === 1) return;   // the garage door wall
      for (let q = 0; q < n; q++) { const u = (q + 0.5) * step / len, wx = ax + (bx - ax) * u, wz = az + (bz - az) * u; if (inBlock(wx + nx * 0.3, wz + nz * 0.3, k)) continue;
        if (chim && chim.nx === nx && chim.nz === nz && Math.abs((nz ? wx : wz) - chim.c) < 0.85 + (WX || 0.6)) continue;
        for (let f = 0; f < fl; f++) { if (door && door.k === k && nz === 1 && f === 0 && Math.abs(wx - door.x) < (WX ? WX + DX + 0.1 : 1.1)) continue;
          const WS = WS0, FRc = CAB ? '#6b4a32' : '#f6f3ea';
          if (WX) { win2(WS, wx, wz, nx, nz, Y0 + f * FH, f); continue; }   // 5 Dec: tap a window to change the style of every window
          const yb = Y0 + f * FH + (WS === 'tall' ? 0.65 : WS === 'wide' ? 1.1 : WS === 'round' ? 1.25 : 1.0), yt = yb + (WS === 'tall' ? 1.75 : WS === 'wide' ? 1.0 : WS === 'round' ? 0.8 : 1.25), hw = WS === 'tall' ? 0.36 : WS === 'wide' ? 0.85 : WS === 'round' ? 0.4 : 0.45, ox = nx * 0.06, oz = nz * 0.06, px2 = nz !== 0 ? hw : 0.08, pz2 = nx !== 0 ? hw : 0.08;
          box(wx - px2 - 0.1 * Math.abs(nz) + ox, yb - 0.12, wz - pz2 - 0.1 * Math.abs(nx) + oz, wx + px2 + 0.1 * Math.abs(nz) + ox, yt + 0.12, wz + pz2 + 0.1 * Math.abs(nx) + oz, FRc);   // frame
          box(wx - px2 + ox * 2, yb, wz - pz2 + oz * 2, wx + px2 + ox * 2, yt, wz + pz2 + oz * 2, '#3f5866', P.g, null);   // glass
          const wb = (a, y0, b, y1, col, L, C) => box(wx - (nz !== 0 ? a : 0.08 * b) + ox * 3, y0, wz - (nx !== 0 ? a : 0.08 * b) + oz * 3, wx + (nz !== 0 ? a : 0.08 * b) + ox * 3, y1, wz + (nx !== 0 ? a : 0.08 * b) + oz * 3, col, L, C);   // a piece across the window, a little in front
          if (WS === 'arch') { box(wx - (nz !== 0 ? hw * 0.75 + 0.1 : 0.08) + ox, yt + 0.1, wz - (nx !== 0 ? hw * 0.75 + 0.1 : 0.08) + oz, wx + (nz !== 0 ? hw * 0.75 + 0.1 : 0.08) + ox, yt + 0.42, wz + (nx !== 0 ? hw * 0.75 + 0.1 : 0.08) + oz, FRc); box(wx - (nz !== 0 ? hw * 0.4 + 0.1 : 0.08) + ox, yt + 0.42, wz - (nx !== 0 ? hw * 0.4 + 0.1 : 0.08) + oz, wx + (nz !== 0 ? hw * 0.4 + 0.1 : 0.08) + ox, yt + 0.6, wz + (nx !== 0 ? hw * 0.4 + 0.1 : 0.08) + oz, FRc);
            box(wx - (nz !== 0 ? hw * 0.75 : 0.08) + ox * 2, yt, wz - (nx !== 0 ? hw * 0.75 : 0.08) + oz * 2, wx + (nz !== 0 ? hw * 0.75 : 0.08) + ox * 2, yt + 0.3, wz + (nx !== 0 ? hw * 0.75 : 0.08) + oz * 2, '#3f5866', P.g, null); box(wx - (nz !== 0 ? hw * 0.4 : 0.08) + ox * 2, yt + 0.3, wz - (nx !== 0 ? hw * 0.4 : 0.08) + oz * 2, wx + (nz !== 0 ? hw * 0.4 : 0.08) + ox * 2, yt + 0.48, wz + (nx !== 0 ? hw * 0.4 : 0.08) + oz * 2, '#3f5866', P.g, null); }
          if (WS === 'cross' || WS === 'tall') { wb(0.04, yb, 1, yt, FRc); wb(hw, (yb + yt) / 2 - 0.04, 1, (yb + yt) / 2 + 0.04, FRc); }
          if (WS === 'wide') [-1, 1].forEach(sg => box(wx + (nz !== 0 ? sg * hw / 3 : 0) - (nz !== 0 ? 0.04 : 0.08) + ox * 3, yb, wz + (nx !== 0 ? sg * hw / 3 : 0) - (nx !== 0 ? 0.04 : 0.08) + oz * 3, wx + (nz !== 0 ? sg * hw / 3 : 0) + (nz !== 0 ? 0.04 : 0.08) + ox * 3, yt, wz + (nx !== 0 ? sg * hw / 3 : 0) + (nx !== 0 ? 0.04 : 0.08) + oz * 3, FRc));
          if (WS === 'round') [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const cx2 = wx + (nz !== 0 ? a * (hw - 0.1) : 0), cz2 = wz + (nx !== 0 ? a * (hw - 0.1) : 0), cy = b < 0 ? yb + 0.1 : yt - 0.1; box(cx2 - (nz !== 0 ? 0.12 : 0.09) + ox * 3, cy - 0.12, cz2 - (nx !== 0 ? 0.12 : 0.09) + oz * 3, cx2 + (nz !== 0 ? 0.12 : 0.09) + ox * 3, cy + 0.12, cz2 + (nx !== 0 ? 0.12 : 0.09) + oz * 3, FRc); });
          if (WS === 'shutters') [-1, 1].forEach(sg => { const sx = wx + (nz !== 0 ? sg * (hw + 0.32) : 0) + ox * 2, sz = wz + (nx !== 0 ? sg * (hw + 0.32) : 0) + oz * 2; box(sx - (nz !== 0 ? 0.24 : 0.05), yb, sz - (nx !== 0 ? 0.24 : 0.05), sx + (nz !== 0 ? 0.24 : 0.05), yt, sz + (nx !== 0 ? 0.24 : 0.05), rec.dc); });   // shutters
          if (WS === 'shutters' || WS === 'plain' || WS === 'cross') { box(wx - px2 - 0.05 + nx * 0.2, yb - 0.25, wz - pz2 - 0.05 + nz * 0.2, wx + px2 + 0.05 + nx * 0.2, yb - 0.05, wz + pz2 + 0.05 + nz * 0.2, '#7a4f34');   // flower box
          box(wx - px2 + nx * 0.2, yb - 0.08, wz - pz2 + nz * 0.2, wx + px2 + nx * 0.2, yb + 0.06, wz + pz2 + nz * 0.2, f % 2 ? '#d88fb0' : '#f2c14e'); } } } });
    // roof
    const ov = 0.35, rx0 = x0 - ov, rx1 = x1 + ov, rz0 = z0 - ov, rz1 = z1 + ov, w = x1 - x0, d = z1 - z0;
    if (KIND === 1) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.max(w, d) / 2 + 0.4; box(x0 - 0.2, top - 0.05, z0 - 0.2, x1 + 0.2, top + 0.15, z1 + 0.2, CAB ? shade(rec.wc, 0.7) : '#e8d5b0'); pyr(cx, top + 0.1, cz, r, r * 2.1, rec.rc); box(cx - 0.04, top + r * 2.1, cz - 0.04, cx + 0.04, top + r * 2.1 + 0.6, cz + 0.04, '#2f2b28');   // tower: tall pointy roof and a little spike
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([nx, nz]) => { const wx = cx + nx * (w / 2 + 0.06), wz = cz + nz * (d / 2 + 0.06), yb = top - 1.7; box(wx - (nz ? 0.35 : 0.04), yb, wz - (nx ? 0.35 : 0.04), wx + (nz ? 0.35 : 0.04), yb + 1.0, wz + (nx ? 0.35 : 0.04), '#3f5866', P.g, null); }); return; }
    if (KIND === 2) { const cx = (x0 + x1) / 2, half = w / 2 + ov, rh = half * 1.9, ry = top + rh, F = z1 + ov, B = z0 - ov;   // A-frame: the roof comes almost down to the ground, big glass triangle at the front
      quad(P.m, P.mc, [rx0, top, B], [rx0, top, F], [cx, ry, F], [cx, ry, B], rec.rc); quad(P.m, P.mc, [rx1, top, F], [rx1, top, B], [cx, ry, B], [cx, ry, F], rec.rc);
      tri(P.m, P.mc, [x0, top, z1], [x1, top, z1], [cx, ry - ov * 1.9, z1], rec.wc); tri(P.m, P.mc, [x1, top, z0], [x0, top, z0], [cx, ry - ov * 1.9, z0], rec.wc);
      const gy = Y0 + 2.6, gt = ry - ov * 1.9 - 0.5, gw = (w / 2) * (1 - (gy - top) / (ry - ov * 1.9 - top)) - 0.25; if (gw > 0.3) tri(P.g, null, [cx - gw, gy, z1 + 0.06], [cx + gw, gy, z1 + 0.06], [cx, gt, z1 + 0.06], '#3f5866');
      box(cx - 0.12, top, z1 + 0.02, cx + 0.12, ry - ov * 1.9, z1 + 0.12, shade(rec.wc, 0.7)); return; }
    if (rec.r === 'flat' && MOD) { box(x0 - 0.55, top, z0 - 0.55, x1 + 0.55, top + 0.3, z1 + 0.55, rec.rc); box(x0 - 0.25, top + 0.3, z0 - 0.25, x1 + 0.25, top + 0.32, z1 + 0.25, shade(rec.rc, 1.35)); }   // Modern: one thin slab that runs out past the walls
    else if (rec.r === 'flat') { box(x0 - 0.15, top, z0 - 0.15, x1 + 0.15, top + 0.25, z1 + 0.15, rec.rc); box(x0 - 0.15, top + 0.25, z0 - 0.15, x1 + 0.15, top + 0.6, z0 + 0.1, rec.wc); box(x0 - 0.15, top + 0.25, z1 - 0.1, x1 + 0.15, top + 0.6, z1 + 0.15, rec.wc); box(x0 - 0.15, top + 0.25, z0, x0 + 0.1, top + 0.6, z1, rec.wc); box(x1 - 0.1, top + 0.25, z0, x1 + 0.15, top + 0.6, z1, rec.wc); if (SPA) { box(x0 - 0.2, top + 0.6, z0 - 0.2, x1 + 0.2, top + 0.7, z0 + 0.15, rec.rc); box(x0 - 0.2, top + 0.6, z1 - 0.15, x1 + 0.2, top + 0.7, z1 + 0.2, rec.rc); box(x0 - 0.2, top + 0.6, z0, x0 + 0.15, top + 0.7, z1, rec.rc); box(x1 - 0.15, top + 0.6, z0, x1 + 0.2, top + 0.7, z1, rec.rc); } }
    else { const alongX = w >= d, half = (alongX ? d : w) / 2 + ov, rh = Math.min(4.6, half * (SUB ? 0.6 : SPA ? 0.4 : 0.8)), ry = top + rh, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;   // pitch: American 7 in 12, Spanish tile 5 in 12
      const RF = [], rq = (L, C, a, b, c, d, col) => { quad(L, C, a, b, c, d, col); RF.push([a, b, d, c]); }, rt = (L, C, a, b, c, col) => { tri(L, C, a, b, c, col); RF.push([a, b, c, c]); };   // keep each roof face for the shingles / tiles
      box(x0 - 0.2, top - 0.05, z0 - 0.2, x1 + 0.2, top + 0.12, z1 + 0.2, SUB ? TRIM : SPA ? rec.wc : MOD ? '#2b2b2b' : '#e8d5b0');   // eaves band (American: a white fascia)
      if (rec.r === 'hip') { const inset = Math.min(half, (alongX ? w : d) / 2 + ov - 0.05), a = alongX ? [rx0 + inset, ry, cz] : [cx, ry, rz0 + inset], bR = alongX ? [rx1 - inset, ry, cz] : [cx, ry, rz1 - inset];
        const c00 = [rx0, top, rz0], c10 = [rx1, top, rz0], c11 = [rx1, top, rz1], c01 = [rx0, top, rz1];
        if (alongX) { rq(P.m, P.mc, c01, c11, bR, a, rec.rc); rq(P.m, P.mc, c10, c00, a, bR, rec.rc); rt(P.m, P.mc, c00, c01, a, rec.rc); rt(P.m, P.mc, c11, c10, bR, rec.rc); }
        else { rq(P.m, P.mc, c00, c01, bR, a, rec.rc); rq(P.m, P.mc, c11, c10, a, bR, rec.rc); rt(P.m, P.mc, c10, c00, a, rec.rc); rt(P.m, P.mc, c01, c11, bR, rec.rc); } }
      else { if (alongX) { const r0 = [rx0, ry, cz], r1 = [rx1, ry, cz]; rq(P.m, P.mc, [rx0, top, rz1], [rx1, top, rz1], r1, r0, rec.rc); rq(P.m, P.mc, [rx1, top, rz0], [rx0, top, rz0], r0, r1, rec.rc);
          tri(P.m, P.mc, [x0, top, z1], [x0, ry - ov * 0.85, cz], [x0, top, z0], rec.wc); tri(P.m, P.mc, [x1, top, z0], [x1, ry - ov * 0.85, cz], [x1, top, z1], rec.wc); }
        else { const r0 = [cx, ry, rz0], r1 = [cx, ry, rz1]; rq(P.m, P.mc, [rx1, top, rz1], [rx1, top, rz0], r0, r1, rec.rc); rq(P.m, P.mc, [rx0, top, rz0], [rx0, top, rz1], r1, r0, rec.rc);
          tri(P.m, P.mc, [x1, top, z1], [cx, ry - ov * 0.85, z1], [x0, top, z1], rec.wc); tri(P.m, P.mc, [x0, top, z0], [cx, ry - ov * 0.85, z0], [x1, top, z0], rec.wc); } }
      const ridge = (c, t2) => { if (rec.r === 'hip') { const ia = Math.min(half, (alongX ? w : d) / 2 + ov - 0.05); if (alongX) bxs(rx0 + ia, ry - 0.05, cz - t2, rx1 - ia, ry + t2 * 0.6, cz + t2, c); else bxs(cx - t2, ry - 0.05, rz0 + ia, cx + t2, ry + t2 * 0.6, rz1 - ia, c); }
        else if (alongX) box(rx0, ry - 0.05, cz - t2, rx1, ry + t2 * 0.6, cz + t2, c); else box(cx - t2, ry - 0.05, rz0, cx + t2, ry + t2 * 0.6, rz1, c); };
      if (SUB) { RF.forEach(f => courses(...f, 0.36, shade(rec.rc, 0.78))); ridge(shade(rec.rc, 0.72), 0.14);   // asphalt shingles: a shadow line every course, a ridge cap
        if (rec.r !== 'hip' && WM === 'siding') { const aT = ry - ov * 0.85, ln = shade(rec.wc, 0.86); for (let y = top + 0.24; y < aT - 0.2; y += 0.24) { const hf = (alongX ? d : w) / 2 * (1 - (y - top) / (aT - top));   // the siding carries on up the gable ends
          if (alongX) { bxs(x0, y, cz - hf, x0 - 0.025, y + 0.03, cz + hf, ln); bxs(x1, y, cz - hf, x1 + 0.025, y + 0.03, cz + hf, ln); } else { bxs(cx - hf, y, z1, cx + hf, y + 0.03, z1 + 0.025, ln); bxs(cx - hf, y, z0, cx + hf, y + 0.03, z0 - 0.025, ln); } } } }
      if (SPA) { RF.forEach(f => ribs(...f, 0.3, 0.075, 0.07, shade(rec.rc, 1.12), shade(rec.rc, 0.9))); ridge(shade(rec.rc, 0.95), 0.17);   // clay barrel tiles in rows down the slope, a row of ridge tiles
        if (alongX) for (let x = x0 + 0.3; x < x1; x += 0.6) { box(x - 0.05, top - 0.17, z1, x + 0.05, top - 0.03, z1 + ov * 0.9, '#5a3a28'); box(x - 0.05, top - 0.17, z0 - ov * 0.9, x + 0.05, top - 0.03, z0, '#5a3a28'); }   // wooden rafter tails under the eaves
        else for (let z = z0 + 0.3; z < z1; z += 0.6) { box(x1, top - 0.17, z - 0.05, x1 + ov * 0.9, top - 0.03, z + 0.05, '#5a3a28'); box(x0 - ov * 0.9, top - 0.17, z - 0.05, x0, top - 0.03, z + 0.05, '#5a3a28'); } }
      if (MOD) { RF.forEach(f => ribs(...f, 0.5, 0.02, 0.04, shade(rec.rc, 1.25), shade(rec.rc, 1.05))); ridge(shade(rec.rc, 0.9), 0.1); }   // standing-seam metal
      if (chim) { const BR = '#9a4a3a', CR = '#8d8780', o = chim.nx || chim.nz, c = chim.c, e0 = chim.nx > 0 ? x1 : chim.nx < 0 ? x0 : z0, cT = ry + 0.95;   // American: an outside brick chimney, wide at the hearth, a shoulder, then the stack up past the ridge
        const C3 = (a0, a1, y0, y1, c0, c1, col) => chim.nx ? bxs(e0 + o * a0, y0, c + c0, e0 + o * a1, y1, c + c1, col) : bxs(c + c0, y0, e0 + o * a0, c + c1, y1, e0 + o * a1, col);
        C3(0, 0.72, Y0, top - 0.6, -0.8, 0.8, BR); C3(0, 0.62, top - 0.6, top - 0.35, -0.65, 0.65, BR); C3(0, 0.55, top - 0.35, cT, -0.48, 0.48, BR); C3(-0.03, 0.6, cT, cT + 0.12, -0.55, 0.55, CR); C3(0.12, 0.3, cT + 0.12, cT + 0.38, -0.3, -0.06, '#7a4a3a'); C3(0.12, 0.3, cT + 0.12, cT + 0.3, 0.06, 0.3, '#7a4a3a');
        for (let y = Y0 + 0.6; y < cT - 0.2; y += 0.6) C3(y < top - 0.6 ? 0.72 : 0.55, y < top - 0.6 ? 0.74 : 0.57, y, y + 0.025, y < top - 0.6 ? -0.8 : -0.48, y < top - 0.6 ? 0.8 : 0.48, '#b06a58'); }
      if (k === BIGK && !SUB && !MOD) { const chx = alongX ? x1 - 1.1 : cx + 0.9, chz = alongX ? cz - 0.7 : z0 + 1.1; const chT = ry + (CAB ? 1.6 : 0.9), chC = CAB ? '#8f8a82' : FARM ? '#9a5a42' : SPA ? rec.wc : '#d9c49a'; box(chx - (CAB ? 0.5 : 0.35), top, chz - (CAB ? 0.5 : 0.35), chx + (CAB ? 0.5 : 0.35), chT, chz + (CAB ? 0.5 : 0.35), chC); box(chx - 0.45 - (CAB ? 0.15 : 0), chT, chz - 0.45 - (CAB ? 0.15 : 0), chx + 0.45 + (CAB ? 0.15 : 0), chT + 0.15, chz + 0.45 + (CAB ? 0.15 : 0), CAB ? '#77736c' : SPA ? rec.rc : '#b5a27e'); if (SPA) pyr(chx, chT + 0.15, chz, 0.5, 0.35, rec.rc); } } });
  // door, step and porch lamp
  if (door) { const { x, z } = door, DS = rec.ds || HD.door || 'plain', dw = DS === 'double' ? 0.85 : DS === 'pivot' ? 0.6 : DS === 'sidelights' ? 0.48 : 0.5, dh = DS === 'arched' ? 2.35 : DS === 'pivot' ? 2.4 : DS === 'sidelights' ? 2.15 : 2.2, dk = shade(rec.dc, 0.72), FRD = SPA ? shade(rec.wc, 0.9) : MOD ? '#2b2b2b' : '#f6f3ea';   // 5 Dec: tap the door to change it, tap the front step for porch / awning / none
    if (DS === 'sidelights') { box(x - dw - 0.6, Yd, z - 0.02, x + dw + 0.6, Yd + dh + 0.62, z + 0.09, TRIM); [-1, 1].forEach(sg => bxs(x + sg * (dw + 0.16), Yd + 0.45, z + 0.09, x + sg * (dw + 0.46), Yd + dh, z + 0.12, '#3f5866', P.g, null)); box(x - dw - 0.46, Yd + dh + 0.2, z + 0.09, x + dw + 0.46, Yd + dh + 0.5, z + 0.12, '#3f5866', P.g, null);   // American: a panel door with glass sidelights and a transom
      box(x - dw + 0.1, Yd + 0.25, z + 0.16, x + dw - 0.1, Yd + 0.95, z + 0.19, dk); box(x - dw + 0.1, Yd + 1.15, z + 0.16, x + dw - 0.1, Yd + dh - 0.18, z + 0.19, dk); }
    if (DS === 'pivot') { box(x - dw - 0.67, Yd, z - 0.02, x - dw - 0.12, Yd + dh + 0.15, z + 0.06, '#2b2b2b'); box(x - dw - 0.62, Yd + 0.05, z + 0.06, x - dw - 0.17, Yd + dh + 0.1, z + 0.09, '#3f5866', P.g, null);   // Modern: a tall wide pivot door in wood, a long bar handle, a full-height glass panel beside it
      [-0.3, 0, 0.3].forEach(o => box(x + o - 0.012, Yd + 0.05, z + 0.16, x + o + 0.012, Yd + dh - 0.05, z + 0.18, dk)); box(x + dw - 0.2, Yd + 0.6, z + 0.26, x + dw - 0.16, Yd + 1.9, z + 0.3, '#c9c9c9'); [0.7, 1.8].forEach(y => box(x + dw - 0.2, Yd + y - 0.02, z + 0.16, x + dw - 0.16, Yd + y + 0.02, z + 0.26, '#c9c9c9')); }
    if (DS === 'arched' && SPA) [[-0.25, 0.6], [0.25, 0.6], [-0.25, 1.3], [0.25, 1.3], [-0.25, 2.0], [0.25, 2.0]].forEach(([u, y]) => box(x + u - 0.035, Yd + y - 0.035, z + 0.16, x + u + 0.035, Yd + y + 0.035, z + 0.2, IRON));   // Spanish: heavy wood with iron studs
    box(x - dw - 0.12, Yd, z - 0.02, x + dw + 0.12, Yd + dh + 0.15, z + 0.1, FRD); box(x - dw, Yd, z + 0.08, x + dw, Yd + dh, z + 0.16, rec.dc);
    if (DS === 'arched') { box(x - dw * 0.65 - 0.12, Yd + dh + 0.1, z - 0.02, x + dw * 0.65 + 0.12, Yd + dh + 0.42, z + 0.1, FRD); box(x - dw * 0.65, Yd + dh, z + 0.08, x + dw * 0.65, Yd + dh + 0.3, z + 0.16, rec.dc); }
    if (DS === 'double') { box(x - 0.03, Yd, z + 0.16, x + 0.03, Yd + dh, z + 0.19, dk); box(x - 0.22, Yd + 1.05, z + 0.16, x - 0.12, Yd + 1.15, z + 0.24, '#c9922e'); box(x + 0.12, Yd + 1.05, z + 0.16, x + 0.22, Yd + 1.15, z + 0.24, '#c9922e'); }
    else if (DS !== 'pivot') box(x + dw - 0.22, Yd + 1.05, z + 0.16, x + dw - 0.12, Yd + 1.15, z + 0.24, '#c9922e');
    if (DS === 'glass') { box(x - 0.32, Yd + 1.3, z + 0.17, x + 0.32, Yd + 2.0, z + 0.2, '#3f5866', P.g, null); box(x - 0.36, Yd + 0.35, z + 0.16, x + 0.36, Yd + 0.95, z + 0.19, dk); }
    if (DS === 'barn') { const L = Math.hypot(dw * 2, dh) ; box(x - dw, Yd + dh - 0.14, z + 0.16, x + dw, Yd + dh, z + 0.2, FRD); box(x - dw, Yd, z + 0.16, x + dw, Yd + 0.14, z + 0.2, FRD); for (let q = 0; q <= 8; q++) { const u = q / 8; box(x - dw + u * dw * 2 - 0.06, Yd + u * dh - 0.06, z + 0.16, x - dw + u * dw * 2 + 0.06, Yd + u * dh + 0.06, z + 0.2, FRD); box(x + dw - u * dw * 2 - 0.06, Yd + u * dh - 0.06, z + 0.16, x + dw - u * dw * 2 + 0.06, Yd + u * dh + 0.06, z + 0.2, FRD); } }
    const PCH = rec.pc || HD.porch || (CAB || FARM ? 'porch' : 'step'), db = rec.b[door.k], tall = btop(db) > Y0 + FH + 0.1;
    if (PCH === 'porch') { const PW = FARM ? 3.2 : 1.9, PC = CAB ? '#6b4a32' : '#f6f3ea'; box(x - PW, Y0, z, x + PW, Y0 + 0.3, z + 2.2, CAB ? '#8a5a3a' : '#c8b89a'); for (let q = 0; q < 6; q++) box(x - PW, Y0 + 0.3, z + 0.1 + q * 0.36, x + PW, Y0 + 0.31, z + 0.12 + q * 0.36, CAB ? '#6b4a32' : '#b3a284');   // a wooden porch with posts and its own roof
      (FARM ? [-3.0, -1.0, 1.0, 3.0] : [-1.72, 1.72]).forEach(o => box(x + o - 0.1, Y0 + 0.3, z + 1.95, x + o + 0.1, Y0 + 2.7, z + 2.15, PC)); if (FARM) box(x - PW, Y0 + 1.1, z + 2.0, x + PW, Y0 + 1.18, z + 2.1, PC); box(x - PW - 0.2, Y0 + 2.7, z - 0.1, x + PW + 0.2, Y0 + 2.86, z + 2.45, rec.rc); box(x + 1.4, Y0 + 2.2, z + 0.15, x + 1.58, Y0 + 2.5, z + 0.33, '#ffd98a', P.w, null); }
    else if (PCH === 'awning') { box(x - 0.9, Y0, z, x + 0.9, Y0 + 0.16, z + 0.8, '#d9c49a'); for (let q = 0; q < 6; q++) { const a = -1.2 + q * 0.4, col = q % 2 ? '#f6f3ea' : rec.dc; box(x + a, Y0 + 2.62, z + 0.05, x + a + 0.4, Y0 + 2.72, z + 0.6, col); box(x + a, Y0 + 2.42, z + 0.6, x + a + 0.4, Y0 + 2.62, z + 1.15, col); box(x + a, Y0 + 2.2, z + 1.12, x + a + 0.4, Y0 + 2.45, z + 1.2, col); } box(x + 1.25, Y0 + 2.0, z + 0.1, x + 1.43, Y0 + 2.3, z + 0.28, '#ffd98a', P.w, null); }
    else if (PCH === 'veranda') { const px0 = Math.min(tx(db[0]), x - 1.9), px1 = Math.max(tx(db[2] + 1), x + 1.9), PD = 2.4, dk2 = Y0 + 0.32, hA = tall ? Y0 + 3.45 : Y0 + FH - 0.25, hF = hA - (tall ? 0.5 : 0.35), ZF = z + PD;   // American: a covered front porch the width of the house
      box(px0, Y0, z, px1, dk2, ZF, '#9aa0a6'); for (let q = 1; q < 7; q++) box(px0, dk2, z + q * PD / 7 - 0.01, px1, dk2 + 0.005, z + q * PD / 7 + 0.01, '#878d93'); box(px0 - 0.02, Y0, ZF - 0.03, px1 + 0.02, dk2 - 0.03, ZF + 0.02, TRIM);   // grey painted boards, a white skirt
      const g0 = x - 0.85, g1 = x + 0.85, nc = Math.max(2, Math.round((px1 - px0) / 2.4) + 1), cols = []; for (let q = 0; q < nc; q++) { let c = px0 + 0.15 + q * (px1 - px0 - 0.3) / (nc - 1); if (c > g0 - 0.15 && c < g1 + 0.15) c = c < x ? g0 - 0.15 : g1 + 0.15; cols.push(c); }   // square columns, the steps kept clear
      cols.forEach(c => { box(c - 0.11, dk2, ZF - 0.33, c + 0.11, hF, ZF - 0.11, TRIM); box(c - 0.15, dk2, ZF - 0.37, c + 0.15, dk2 + 0.14, ZF - 0.07, TRIM); box(c - 0.15, hF - 0.16, ZF - 0.37, c + 0.15, hF, ZF - 0.07, TRIM); });
      const rail = (a, b2, zz, alongZ) => { if (b2 - a < 0.25) return; const B3 = (u0, y0, u1, y1, t) => alongZ ? box(zz - t, y0, u0, zz + t, y1, u1, TRIM) : box(u0, y0, zz - t, u1, y1, zz + t, TRIM); B3(a, dk2 + 0.84, b2, dk2 + 0.9, 0.05); B3(a, dk2 + 0.08, b2, dk2 + 0.13, 0.04); for (let u = a + 0.15; u < b2 - 0.05; u += 0.15) B3(u - 0.02, dk2 + 0.13, u + 0.02, dk2 + 0.84, 0.02); };
      cols.sort((a, b2) => a - b2); for (let q = 0; q + 1 < cols.length; q++) { const a = cols[q] + 0.11, b2 = cols[q + 1] - 0.11; if (b2 <= g0 || a >= g1) rail(a, b2, ZF - 0.22); else { rail(a, Math.min(b2, g0), ZF - 0.22); rail(Math.max(a, g1), b2, ZF - 0.22); } }
      rail(z + 0.1, ZF - 0.33, cols[0], true); rail(z + 0.1, ZF - 0.33, cols[cols.length - 1], true);
      box(px0 - 0.1, hF - 0.3, ZF - 0.4, px1 + 0.1, hF, ZF - 0.04, TRIM); slab([px0 - 0.3, hA + 0.12, z - 0.05], [px1 + 0.3, hA + 0.12, z - 0.05], [px1 + 0.3, hF + 0.06, ZF + 0.3], [px0 - 0.3, hF + 0.06, ZF + 0.3], 0.12, rec.rc, TRIM);   // a beam on the columns, a shed roof
      courses([px0 - 0.3, hF + 0.06, ZF + 0.3], [px1 + 0.3, hF + 0.06, ZF + 0.3], [px0 - 0.3, hA + 0.12, z - 0.05], [px1 + 0.3, hA + 0.12, z - 0.05], 0.36, shade(rec.rc, 0.78));
      box(x - 0.85, Y0, ZF, x + 0.85, Y0 + 0.21, ZF + 0.32, '#b9b4aa'); box(x - 0.85, Y0, ZF + 0.32, x + 0.85, Y0 + 0.1, ZF + 0.64, '#b9b4aa');   // two concrete steps
      box(x - 0.13, hA - 0.5, z + 0.9, x + 0.13, hA - 0.32, z + 1.16, '#ffd98a', P.w, null); door.pw = Math.max(x - px0, px1 - x) + 0.3; door.pd = PD + 0.9; }
    else if (PCH === 'arcade') { const px0 = Math.max(tx(db[0]), x - 2.7), px1 = Math.min(tx(db[2] + 1), x + 2.7), PD = 2.2, fl0 = Y0 + 0.15, hA = tall ? Y0 + 3.35 : Y0 + FH - 0.15, hF = hA - 0.3, yo = hF - 0.5, ZF = z + PD, WC = rec.wc;   // Spanish: a loggia, stucco piers and round arches, a terracotta floor and a tiled roof
      box(px0, Y0, z, px1, fl0, ZF, '#b9714f'); for (let u = px0 + 0.5; u < px1; u += 0.5) box(u - 0.01, fl0, z, u + 0.01, fl0 + 0.004, ZF, '#a0603f');
      const np = Math.max(2, Math.round((px1 - px0) / 2.6) + 1), pr = []; for (let q = 0; q < np; q++) { let c = px0 + 0.25 + q * (px1 - px0 - 0.5) / (np - 1); if (Math.abs(c - x) < 0.95) c = c < x ? x - 0.95 : x + 0.95; pr.push(c); }
      pr.sort((a, b2) => a - b2).forEach(c => box(c - 0.25, Y0, ZF - 0.5, c + 0.25, hF, ZF, WC)); box(px0, yo, ZF - 0.5, px1, hF, ZF, WC);
      for (let q = 0; q + 1 < pr.length; q++) { const a = pr[q] + 0.25, b2 = pr[q + 1] - 0.25; if (b2 - a < 1.0) { box(a, Y0 + 0.9, ZF - 0.5, b2, yo, ZF, WC); continue; }   // the arch: steps that round the corners of each opening
        [[0.5, 0.16], [0.24, 0.32], [0.1, 0.52]].forEach(([wd, ht]) => { box(a, yo - ht, ZF - 0.5, a + wd, yo, ZF, WC); box(b2 - wd, yo - ht, ZF - 0.5, b2, yo, ZF, WC); }); }
      slab([px0 - 0.25, hA + 0.1, z - 0.05], [px1 + 0.25, hA + 0.1, z - 0.05], [px1 + 0.25, hF + 0.1, ZF + 0.3], [px0 - 0.25, hF + 0.1, ZF + 0.3], 0.1, rec.rc, '#5a3a28');
      ribs([px0 - 0.25, hF + 0.1, ZF + 0.3], [px1 + 0.25, hF + 0.1, ZF + 0.3], [px0 - 0.25, hA + 0.1, z - 0.05], [px1 + 0.25, hA + 0.1, z - 0.05], 0.3, 0.075, 0.07, shade(rec.rc, 1.12), shade(rec.rc, 0.9));
      box(x - 0.02, yo - 0.4, z + 1.0, x + 0.02, hA - 0.2, z + 1.04, IRON); box(x - 0.12, yo - 0.75, z + 0.9, x + 0.12, yo - 0.4, z + 1.14, '#ffd98a', P.w, null); door.pw = Math.max(x - px0, px1 - x) + 0.3; door.pd = PD + 0.5; }   // an iron lantern
    else if (PCH === 'canopy') { box(x - 1.5, Y0, z, x + 1.5, Y0 + 0.15, z + 1.5, '#c9c6bf'); box(x - 1.9, Yd + 2.6, z, x + 1.9, Yd + 2.72, z + 1.8, '#2b2b2b'); box(x - 1.7, Yd + 2.56, z + 1.55, x + 1.7, Yd + 2.6, z + 1.65, '#ffd98a', P.w, null);   // Modern: a thin black canopy with a line of light, a wide stone step, a timber screen
      for (let q = 0; q < 7; q++) box(x + 1.05 + q * 0.12, Y0 + 0.15, z + 1.3, x + 1.1 + q * 0.12, Yd + 2.6, z + 1.38, rec.dc); door.pw = 2.1; door.pd = 2.0; }
    else if (PCH === 'step') { box(x - 0.8, Y0, z, x + 0.8, Y0 + Math.max(0.16, DB), z + 0.7, '#d9c49a'); box(x - 0.85, Y0 + 2.45, z, x + 0.85, Y0 + 2.6, z + 0.9, rec.rc); box(x + 0.8, Y0 + 2.0, z + 0.1, x + 0.98, Y0 + 2.3, z + 0.28, '#ffd98a', P.w, null); }
    else box(x + dw + 0.3, Y0 + 2.0, z + 0.1, x + dw + 0.48, Y0 + 2.3, z + 0.28, '#ffd98a', P.w, null); }
  HSR.push([hs0, hsMark()]);
  // fence pieces: a post on each tile, rails to the fence tiles next to it (they join up by themselves)
  const fset = new Set(rec.f.map(([i, j]) => i + ',' + j)), FS = rec.fs || 'stone';
  if (FS !== 'none') rec.f.forEach(([i, j]) => { const cx = tx(i) + 0.5, cz = tz(j) + 0.5, fh = (a, b) => fset.has((i + a) + ',' + (j + b)); if (hsc > 1 && hsIn(cx, cz)) return;
    const nb = NB8.filter(([a, b]) => fh(a, b) && !(a && b && (fh(a, 0) || fh(0, b))));   // 28 Nov: fences bend: diagonal squares join too
    const rails = (w, ys, col) => nb.forEach(([a, b]) => ys.forEach(([y, h]) => bar(cx, cz, cx + a, cz + b, w, Y0 + y, Y0 + y + h, col)));
    if (FS === 'stone') { box(cx - 0.3, Y0, cz - 0.3, cx + 0.3, Y0 + 0.75, cz + 0.3, '#d9c49a'); box(cx - 0.34, Y0 + 0.75, cz - 0.34, cx + 0.34, Y0 + 0.85, cz + 0.34, '#e8d5b0'); rails(0.5, [[0, 0.7]], '#d9c49a'); }
    else if (FS === 'hedge') { puck(cx, cz, 0.42, Y0, Y0 + 1.05, '#4f8a42', 8); rails(0.72, [[0, 1.0]], '#4f8a42'); }
    else if (FS === 'log') { box(cx - 0.15, Y0, cz - 0.15, cx + 0.15, Y0 + 1.05, cz + 0.15, '#6b4a32'); rails(0.2, [[0.32, 0.2], [0.72, 0.2]], '#8a5a3a'); }
    else { const col = FS === 'white' ? '#f6f3ea' : '#8a5a3a'; box(cx - 0.07, Y0, cz - 0.07, cx + 0.07, Y0 + 1.0, cz + 0.07, col); box(cx - 0.09, Y0 + 1.0, cz - 0.09, cx + 0.09, Y0 + 1.08, cz + 0.09, col); rails(0.06, [[0.35, 0.08], [0.75, 0.08]], col);
      if (FS === 'white') nb.forEach(([a, b]) => [0.33, 0.66].forEach(t => box(cx + a * t - 0.04, Y0, cz + b * t - 0.04, cx + a * t + 0.04, Y0 + 0.85, cz + b * t + 0.04, col))); }
    if (FS !== 'hedge') { const h1 = hsh(i, j, 1), h2 = hsh(i, j, 2);   // moss and wild flowers find the fence by themselves
      if (h1 < 0.55 * GROW) puck(cx + (h2 - 0.5) * 0.4, cz + (h1 - 0.3) * 0.5, 0.2 + 0.12 * h2, Y0, Y0 + 0.12 + 0.1 * h1, h2 > 0.5 ? '#5f8f3e' : '#6f9e48', 6);
      if (h2 < 0.3 * GROW) { const fx = cx + 0.28, fz = cz + 0.22; box(fx - 0.02, Y0, fz - 0.02, fx + 0.02, Y0 + 0.36, fz + 0.02, '#4f8a42'); box(fx - 0.08, Y0 + 0.34, fz - 0.08, fx + 0.08, Y0 + 0.44, fz + 0.08, ['#f2c14e', '#d88fb0', '#f6f3ea', '#a084c8'][Math.floor(h1 * 4)]); } } });
  // garden: path tiles, then the auto path from the door to the gate (Tiny Glade: it grows by itself)
  const taken = new Set(rec.g.filter(x => x[0] !== 'path').map(x => x[1] + ',' + x[2])), pathT = new Set(rec.g.filter(x => x[0] === 'path').map(x => x[1] + ',' + x[2]));
  if (door) { const di = Math.max(0, Math.min(N - 1, Math.floor(door.x + H2))); let j = Math.floor(door.z + H2); for (; j <= JR(N)[1] - 1; j++) if (!fset.has(di + ',' + j) && !taken.has(di + ',' + j) && !inBlock(di - H2 + 0.5, j - H2 + 0.5)) pathT.add(di + ',' + j);
    const gi = [H2 - 1, H2].sort((a, b) => Math.abs(a - di) - Math.abs(b - di))[0], lj = JR(N)[1] - 1; for (let i = Math.min(di, gi); i <= Math.max(di, gi); i++) if (!fset.has(i + ',' + lj) && !taken.has(i + ',' + lj)) pathT.add(i + ',' + lj); }
  blob(pathT, 0.56, 0.95, Y0, Y0 + 0.045, CAB ? '#c9ad7f' : '#e3d3b0', 9);   // 28 Nov: one soft winding path, not square tiles
  pathT.forEach(sk => { const [i, j] = sk.split(',').map(Number), cx = tx(i) + 0.5, cz = tz(j) + 0.5, h1 = hsh(i, j, 3), h2 = hsh(i, j, 4);
    if (h1 < 0.6) puck(cx + (h2 - 0.5) * 0.35, cz + (h1 - 0.3) * 0.35, 0.17 + 0.08 * h2, Y0, Y0 + 0.065, CAB ? '#a99f92' : '#cdbf9f', 6);   // stepping stones
    if (h2 < 0.35) puck(cx + (h1 > 0.5 ? 0.55 : -0.55), cz + (h2 - 0.17) * 2, 0.07 + 0.05 * h1, Y0, Y0 + 0.08, '#9a958c', 5); });   // pebbles at the edge
  const sph = (cx, cy, cz, r, col) => { const g = new T.IcosahedronGeometry(r, 1), a = g.attributes.position.array; for (let k = 0; k < a.length; k += 9) tri(P.m, P.mc, [a[k] + cx, a[k + 1] + cy, a[k + 2] + cz], [a[k + 3] + cx, a[k + 4] + cy, a[k + 5] + cz], [a[k + 6] + cx, a[k + 7] + cy, a[k + 8] + cz], col); g.dispose(); };
  const sph2 = (cx, cy, cz, r, col) => { const T6 = [cx, cy + r, cz], B6 = [cx, cy - r * 0.6, cz], R4 = [[r, 0], [0, r], [-r, 0], [0, -r]].map(([a, b]) => [cx + a, cy, cz + b]); for (let k = 0; k < 4; k++) { const a = R4[k], b = R4[(k + 1) % 4]; tri(P.m, P.mc, a, T6, b, col); tri(P.m, P.mc, b, B6, a, col); } };
  const ell = (cx, cy, cz, rx, ry, rz, col, ay = 0) => { const P0 = ELLG.attributes.position.array, ca = Math.cos(ay), sa = Math.sin(ay); for (let k = 0; k < P0.length; k += 9) { const v = [0, 3, 6].map(o => { const x = P0[k + o] * rx, y = P0[k + o + 1] * ry, z = P0[k + o + 2] * rz; return [cx + x * ca + z * sa, cy + y, cz - x * sa + z * ca]; }); tri(P.m, P.mc, v[0], v[1], v[2], col); } };   // 29 Nov: a soft round body (hens)
  const cone = (cx, cy, cz, r, h, col) => { const n = 7; for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2; tri(P.d, P.dc, [cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r], [cx, cy + h, cz], [cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r], col); } };
  // 29 Nov: ranch pieces. rb = a box turned by quarter turns round (cx, cz), so animals face different ways
  const rb = (cx, cz, q, ax, y0, az, bx, y1, bz, col) => { const R = (x, z) => q === 1 ? [z, -x] : q === 2 ? [-x, -z] : q === 3 ? [-z, x] : [x, z], A = R(ax, az), B = R(bx, bz); box(cx + Math.min(A[0], B[0]), y0, cz + Math.min(A[1], B[1]), cx + Math.max(A[0], B[0]), y1, cz + Math.max(A[1], B[1]), col); };
  const farmItem = (t, i, j, cx, cz) => { if (FARMA && FARMA[t]) return;   // 29 Nov: a real animated animal stands here instead (RAN.place)
    const h1 = hsh(i, j, 70), h2 = hsh(i, j, 71), q = Math.floor(h1 * 4);
    if (t === 'barn') { const W = 3.3, D = 4.3, H = 4.2, RD = '#b5452f', TR = '#f6f3ea', RF = '#5b5f66'; box(cx - W, Y0, cz - D, cx + W, Y0 + H, cz + D, RD); [[-W, -D], [W, -D], [-W, D], [W, D]].forEach(([a, b]) => box(cx + a - 0.12, Y0, cz + b - 0.12, cx + a + 0.12, Y0 + H, cz + b + 0.12, TR));
      const pr = [[-W - 0.35, H - 0.05], [-W * 0.72, H + 1.8], [0, H + 2.8], [W * 0.72, H + 1.8], [W + 0.35, H - 0.05]], F = cz + D + 0.35, B = cz - D - 0.35;
      for (let k = 0; k < 4; k++) { const [ax, ay] = pr[k], [bx, by] = pr[k + 1]; quad(P.m, P.mc, [cx + ax, Y0 + ay, B], [cx + ax, Y0 + ay, F], [cx + bx, Y0 + by, F], [cx + bx, Y0 + by, B], RF); }
      const pw = [[-W, H], [-W * 0.72, H + 1.7], [0, H + 2.7], [W * 0.72, H + 1.7], [W, H]], C0 = [cx, Y0 + H, 0]; for (let k = 0; k < 4; k++) { const [ax, ay] = pw[k], [bx, by] = pw[k + 1]; tri(P.m, P.mc, [cx + bx, Y0 + by, cz + D], [cx + ax, Y0 + ay, cz + D], [cx, Y0 + H, cz + D], RD); tri(P.m, P.mc, [cx + ax, Y0 + ay, cz - D], [cx + bx, Y0 + by, cz - D], [cx, Y0 + H, cz - D], RD); }
      box(cx - 1.4, Y0, cz + D, cx + 1.4, Y0 + 3.0, cz + D + 0.06, '#8f3324'); box(cx - 1.5, Y0 + 2.95, cz + D, cx + 1.5, Y0 + 3.12, cz + D + 0.1, TR); box(cx - 1.5, Y0, cz + D, cx - 1.36, Y0 + 3.1, cz + D + 0.1, TR); box(cx + 1.36, Y0, cz + D, cx + 1.5, Y0 + 3.1, cz + D + 0.1, TR); box(cx - 0.06, Y0, cz + D, cx + 0.06, Y0 + 3.0, cz + D + 0.1, TR); box(cx - 1.4, Y0 + 1.45, cz + D, cx + 1.4, Y0 + 1.57, cz + D + 0.1, TR);
      box(cx - 0.6, Y0 + 4.5, cz + D, cx + 0.6, Y0 + 5.5, cz + D + 0.06, '#5a3e2c'); box(cx - 0.7, Y0 + 4.4, cz + D, cx + 0.7, Y0 + 4.5, cz + D + 0.1, TR); box(cx - 0.7, Y0 + 5.5, cz + D, cx + 0.7, Y0 + 5.6, cz + D + 0.1, TR); return; }
    if (t === 'silo') { puck(cx, cz, 1.25, Y0, Y0 + 7, '#d9dcd8', 12); puck(cx, cz, 1.3, Y0 + 2.3, Y0 + 2.45, '#a9adb0', 12); puck(cx, cz, 1.3, Y0 + 4.7, Y0 + 4.85, '#a9adb0', 12); cone(cx, Y0 + 7, cz, 1.4, 1.2, '#7a8088'); for (let y = Y0 + 0.3; y < Y0 + 7; y += 0.4) box(cx - 0.25, y, cz + 1.24, cx + 0.25, y + 0.05, cz + 1.3, '#6b6f78'); return; }
    if (t === 'windmill') { for (let k = 0; k < 4; k++) puck(cx, cz, 1.2 - k * 0.18, Y0 + k * 1.5, Y0 + (k + 1) * 1.5, k % 2 ? '#e8e1d1' : '#f1ece0', 8); cone(cx, Y0 + 6, cz, 0.9, 1.1, '#8a4a35'); box(cx - 0.45, Y0, cz + 1.05, cx + 0.45, Y0 + 1.3, cz + 1.2, '#7a5638');
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, ex = Math.cos(a) * 2.8, ey = Math.sin(a) * 2.8; const n = 5; for (let s2 = 1; s2 <= n; s2++) { const u = s2 / n, x = cx + ex * u, y = Y0 + 5.3 + ey * u; box(x - 0.28, y - 0.28, cz + 1.0, x + 0.28, y + 0.28, cz + 1.08, s2 === 1 ? '#7a5638' : '#f4efe2'); } } return; }
    if (t === 'wheat') { box(cx - 0.5, Y0, cz - 0.5, cx + 0.5, Y0 + 0.03, cz + 0.5, '#9c7a4b'); const c1 = h2 > 0.5 ? '#e3c35c' : '#dcb94e'; box(cx - 0.46, Y0, cz - 0.4, cx + 0.46, Y0 + 0.62 + h1 * 0.12, cz - 0.08, c1); box(cx - 0.46, Y0, cz + 0.08, cx + 0.46, Y0 + 0.62 + h2 * 0.12, cz + 0.4, c1); box(cx - 0.46, Y0 + 0.6, cz - 0.4, cx + 0.46, Y0 + 0.74 + h1 * 0.12, cz - 0.08, '#f0d877'); box(cx - 0.46, Y0 + 0.6, cz + 0.08, cx + 0.46, Y0 + 0.74 + h2 * 0.12, cz + 0.4, '#f0d877'); return; }
    if (t === 'corn') { box(cx - 0.5, Y0, cz - 0.5, cx + 0.5, Y0 + 0.03, cz + 0.5, '#8a6a42'); [[-0.22, -0.22], [0.22, 0.2]].forEach(([a, b], k) => { const h = 1.7 + (k ? h1 : h2) * 0.4; box(cx + a - 0.04, Y0, cz + b - 0.04, cx + a + 0.04, Y0 + h, cz + b + 0.04, '#5f9a3e'); box(cx + a - 0.3, Y0 + h * 0.5, cz + b - 0.03, cx + a + 0.3, Y0 + h * 0.5 + 0.06, cz + b + 0.03, '#6fa84a'); box(cx + a - 0.03, Y0 + h * 0.7, cz + b - 0.25, cx + a + 0.03, Y0 + h * 0.7 + 0.06, cz + b + 0.25, '#6fa84a'); box(cx + a + 0.04, Y0 + h * 0.6, cz + b - 0.05, cx + a + 0.14, Y0 + h * 0.6 + 0.3, cz + b + 0.05, '#f0c94a'); box(cx + a - 0.06, Y0 + h, cz + b - 0.06, cx + a + 0.06, Y0 + h + 0.18, cz + b + 0.06, '#d8c070'); }); return; }
    if (t === 'veg') { box(cx - 0.5, Y0, cz - 0.5, cx + 0.5, Y0 + 0.05, cz + 0.5, '#6e5134'); [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(([a, b], k) => { const r = hsh(i, j, 72 + k); sph2(cx + a, Y0 + 0.14, cz + b, 0.17, '#4f8f3f'); if (r < 0.3) box(cx + a - 0.08, Y0 + 0.05, cz + b - 0.08, cx + a + 0.08, Y0 + 0.2, cz + b + 0.08, r < 0.15 ? '#e07a2e' : '#d0453a'); }); return; }
    if (t === 'cow') { const Wt = '#f4f1ea', Bk = '#2f2b28'; rb(cx, cz, q, -0.33, Y0 + 0.55, -0.7, 0.33, Y0 + 1.25, 0.65, Wt); rb(cx, cz, q, 0.32, Y0 + 0.75, -0.3, 0.35, Y0 + 1.15, 0.15, Bk); rb(cx, cz, q, -0.35, Y0 + 0.8, 0.0, -0.32, Y0 + 1.2, 0.45, Bk); rb(cx, cz, q, -0.1, Y0 + 1.24, -0.4, 0.2, Y0 + 1.27, -0.05, Bk);
      [[-0.22, -0.55], [0.22, -0.55], [-0.22, 0.5], [0.22, 0.5]].forEach(([a, b]) => rb(cx, cz, q, a - 0.08, Y0, b - 0.08, a + 0.08, Y0 + 0.58, b + 0.08, Wt)); rb(cx, cz, q, -0.2, Y0 + 0.95, 0.62, 0.2, Y0 + 1.35, 1.05, Wt); rb(cx, cz, q, -0.16, Y0 + 0.92, 0.98, 0.16, Y0 + 1.1, 1.12, '#e8a8a0'); rb(cx, cz, q, -0.3, Y0 + 1.3, 0.75, -0.18, Y0 + 1.42, 0.82, '#e6dcc8'); rb(cx, cz, q, 0.18, Y0 + 1.3, 0.75, 0.3, Y0 + 1.42, 0.82, '#e6dcc8'); rb(cx, cz, q, -0.03, Y0 + 0.7, -0.75, 0.03, Y0 + 1.2, -0.68, Bk); return; }
    if (t === 'sheep') { const Wl = h2 > 0.85 ? '#3a3a3a' : '#f2efe6', Hd = '#3a3a3a'; rb(cx, cz, q, -0.3, Y0 + 0.35, -0.42, 0.3, Y0 + 0.85, 0.4, Wl); rb(cx, cz, q, -0.24, Y0 + 0.82, -0.32, 0.24, Y0 + 0.95, 0.3, Wl); [[-0.17, -0.3], [0.17, -0.3], [-0.17, 0.28], [0.17, 0.28]].forEach(([a, b]) => rb(cx, cz, q, a - 0.05, Y0, b - 0.05, a + 0.05, Y0 + 0.38, b + 0.05, Hd)); rb(cx, cz, q, -0.13, Y0 + 0.6, 0.38, 0.13, Y0 + 0.88, 0.65, Hd); rb(cx, cz, q, -0.22, Y0 + 0.78, 0.45, -0.12, Y0 + 0.84, 0.52, Hd); rb(cx, cz, q, 0.12, Y0 + 0.78, 0.45, 0.22, Y0 + 0.84, 0.52, Hd); return; }
    if (t === 'horse') { const Br = h2 > 0.6 ? '#3d2a1e' : h2 > 0.3 ? '#8a5a3a' : '#c9b08a', Mn = '#2a1d16'; rb(cx, cz, q, -0.28, Y0 + 0.95, -0.75, 0.28, Y0 + 1.5, 0.7, Br); [[-0.18, -0.6], [0.18, -0.6], [-0.18, 0.55], [0.18, 0.55]].forEach(([a, b]) => rb(cx, cz, q, a - 0.07, Y0, b - 0.07, a + 0.07, Y0 + 1.0, b + 0.07, Br));
      rb(cx, cz, q, -0.15, Y0 + 1.35, 0.55, 0.15, Y0 + 2.05, 0.85, Br); rb(cx, cz, q, -0.13, Y0 + 1.8, 0.8, 0.13, Y0 + 2.08, 1.25, Br); rb(cx, cz, q, -0.04, Y0 + 1.45, 0.5, 0.04, Y0 + 2.15, 0.62, Mn); rb(cx, cz, q, -0.05, Y0 + 0.75, -0.85, 0.05, Y0 + 1.45, -0.74, Mn); return; }
    if (t === 'chicken') { [[-0.22, -0.15, 0.3], [0.2, 0.18, 2.2], [0.05, -0.3, 4.1]].forEach(([a, b, r], k) => { if (k === 2 && h2 < 0.5) return; const c = hsh(i, j, 80 + k) > 0.45 ? '#f6f3ea' : '#b5703a', x = cx + a, z = cz + b, ay = r + h1 * 6, fx = Math.sin(ay), fz = Math.cos(ay);   // 29 Nov: round hens (a plump body, a raised tail, a head, a red comb and wattle, a beak, two legs)
      ell(x, Y0 + 0.25, z, 0.13, 0.12, 0.17, c, ay); ell(x - fx * 0.14, Y0 + 0.33, z - fz * 0.14, 0.06, 0.1, 0.06, c, ay); ell(x + fx * 0.13, Y0 + 0.41, z + fz * 0.13, 0.065, 0.075, 0.07, c, ay);
      ell(x + fx * 0.13, Y0 + 0.49, z + fz * 0.13, 0.015, 0.035, 0.04, '#d0453a', ay); ell(x + fx * 0.18, Y0 + 0.36, z + fz * 0.18, 0.015, 0.025, 0.015, '#d0453a', ay); ell(x + fx * 0.2, Y0 + 0.41, z + fz * 0.2, 0.02, 0.015, 0.035, '#f0b030', ay);
      [-0.045, 0.045].forEach(o => box(x + fz * o - 0.012, Y0, z - fx * o - 0.012, x + fz * o + 0.012, Y0 + 0.15, z - fx * o + 0.012, '#f0b030')); }); return; }
    if (t === 'pig') { const Pk = '#e8a3a0'; rb(cx, cz, q, -0.22, Y0 + 0.22, -0.4, 0.22, Y0 + 0.6, 0.4, Pk); [[-0.13, -0.3], [0.13, -0.3], [-0.13, 0.3], [0.13, 0.3]].forEach(([a, b]) => rb(cx, cz, q, a - 0.05, Y0, b - 0.05, a + 0.05, Y0 + 0.24, b + 0.05, Pk)); rb(cx, cz, q, -0.12, Y0 + 0.3, 0.4, 0.12, Y0 + 0.5, 0.52, '#d98a88'); return; }
    if (t === 'hay') { rb(cx, cz, q, -0.48, Y0, -0.3, 0.48, Y0 + 0.5, 0.3, '#d9b45a'); rb(cx, cz, q, -0.2, Y0, -0.31, -0.15, Y0 + 0.51, 0.31, '#b8923e'); rb(cx, cz, q, 0.15, Y0, -0.31, 0.2, Y0 + 0.51, 0.31, '#b8923e'); if (h2 > 0.55) rb(cx, cz, q, -0.45, Y0 + 0.5, -0.28, 0.45, Y0 + 1.0, 0.28, '#dcb95f'); return; }
    if (t === 'trough') { rb(cx, cz, q, -0.75, Y0, -0.3, 0.75, Y0 + 0.5, 0.3, '#7a5638'); rb(cx, cz, q, -0.68, Y0 + 0.3, -0.23, 0.68, Y0 + 0.47, 0.23, '#5ab4d0'); return; }
    if (t === 'scarecrow') { box(cx - 0.05, Y0, cz - 0.05, cx + 0.05, Y0 + 1.9, cz + 0.05, '#7a5638'); box(cx - 0.7, Y0 + 1.35, cz - 0.04, cx + 0.7, Y0 + 1.43, cz + 0.04, '#7a5638'); box(cx - 0.3, Y0 + 0.9, cz - 0.14, cx + 0.3, Y0 + 1.5, cz + 0.14, h2 > 0.5 ? '#c0453a' : '#3f6f8f'); box(cx - 0.65, Y0 + 1.3, cz - 0.1, cx - 0.3, Y0 + 1.48, cz + 0.1, h2 > 0.5 ? '#c0453a' : '#3f6f8f'); box(cx + 0.3, Y0 + 1.3, cz - 0.1, cx + 0.65, Y0 + 1.48, cz + 0.1, h2 > 0.5 ? '#c0453a' : '#3f6f8f'); sph2(cx, Y0 + 1.7, cz, 0.2, '#e8c890'); box(cx - 0.3, Y0 + 1.86, cz - 0.3, cx + 0.3, Y0 + 1.9, cz + 0.3, '#8a6a3a'); box(cx - 0.15, Y0 + 1.9, cz - 0.15, cx + 0.15, Y0 + 2.12, cz + 0.15, '#8a6a3a'); return; }
    if (t === 'apple') { box(cx - 0.14, Y0, cz - 0.14, cx + 0.14, Y0 + 1.4, cz + 0.14, '#6b4a32'); sph(cx, Y0 + 2.1, cz, 1.0, '#5a9a44'); for (let k = 0; k < 7; k++) { const a = k * 0.9 + h1 * 6, r = 0.85 + hsh(i, j, 80 + k) * 0.2, y = Y0 + 1.7 + hsh(i, j, 90 + k) * 0.9; box(cx + Math.cos(a) * r - 0.07, y, cz + Math.sin(a) * r - 0.07, cx + Math.cos(a) * r + 0.07, y + 0.14, cz + Math.sin(a) * r + 0.07, '#d0392b'); } return; } };
  const PONDS = new Set(rec.g.filter(g => g[0] === 'pond').map(g => g[1] + ',' + g[2])), pn = (i, j) => PONDS.has(i + ',' + j);   // 28 Nov: pond squares next to each other join into one pond
  rec.g.forEach(([t, i, j]) => { const cx = tx(i) + 0.5, cz = tz(j) + 0.5; if (hsc > 1 && t !== 'pool' && t !== 'pond' && t !== 'path' && hsIn(cx, cz)) return;
    if (t === 'tree') { box(cx - 0.12, Y0, cz - 0.12, cx + 0.12, Y0 + 1.6, cz + 0.12, '#7a4f34'); sph(cx, Y0 + 2.3, cz, 0.95, '#5e9a4e'); sph(cx + 0.35, Y0 + 2.8, cz - 0.2, 0.6, '#6aa957'); }
    else if (t === 'pine') { box(cx - 0.1, Y0, cz - 0.1, cx + 0.1, Y0 + 0.7, cz + 0.1, '#7a4f34'); cone(cx, Y0 + 0.6, cz, 0.85, 1.6, '#3d6b3a'); cone(cx, Y0 + 1.5, cz, 0.62, 1.4, '#467a42'); }
    else if (t === 'bush') sph(cx, Y0 + 0.45, cz, 0.55, '#4f8a42');
    else if (t === 'flowers') { box(cx - 0.42, Y0, cz - 0.42, cx + 0.42, Y0 + 0.12, cz + 0.42, '#6b4a33'); [[-0.22, -0.2, '#d88fb0'], [0.2, -0.18, '#f2c14e'], [-0.15, 0.2, '#f6f3ea'], [0.22, 0.22, '#c8603f'], [0, 0, '#a084c8']].forEach(([a, b, c]) => { box(cx + a - 0.03, Y0 + 0.1, cz + b - 0.03, cx + a + 0.03, Y0 + 0.4, cz + b + 0.03, '#4f8a42'); box(cx + a - 0.1, Y0 + 0.38, cz + b - 0.1, cx + a + 0.1, Y0 + 0.52, cz + b + 0.1, c); }); }
    else if (t === 'lamp') { box(cx - 0.06, Y0, cz - 0.06, cx + 0.06, Y0 + 2.1, cz + 0.06, '#2f2b28'); box(cx - 0.18, Y0 + 2.05, cz - 0.18, cx + 0.18, Y0 + 2.4, cz + 0.18, '#ffd98a', P.w, null); box(cx - 0.22, Y0 + 2.4, cz - 0.22, cx + 0.22, Y0 + 2.48, cz + 0.22, '#2f2b28'); }
    else if (t === 'oak') { box(cx - 0.3, Y0, cz - 0.3, cx + 0.3, Y0 + 2.6, cz + 0.3, '#5a3e2c'); sph(cx, Y0 + 3.8, cz, 1.9, '#4f8f3f'); sph(cx + 1.1, Y0 + 3.3, cz + 0.4, 1.2, '#5a9a44'); sph(cx - 1.0, Y0 + 3.4, cz - 0.5, 1.2, '#4a8a48'); }
    else if (t === 'campfire') { for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283, sx = cx + Math.cos(a) * 0.62, sz = cz + Math.sin(a) * 0.62; box(sx - 0.13, Y0, sz - 0.13, sx + 0.13, Y0 + 0.2, sz + 0.13, '#8f8a82'); }
      box(cx - 0.5, Y0, cz - 0.08, cx + 0.5, Y0 + 0.16, cz + 0.08, '#6b4a32'); box(cx - 0.08, Y0, cz - 0.5, cx + 0.08, Y0 + 0.16, cz + 0.5, '#6b4a32'); cone(cx, Y0 + 0.1, cz, 0.35, 0.8, '#ffa23a'); cone(cx + 0.05, Y0 + 0.12, cz, 0.2, 0.55, '#ffd24a'); box(cx - 0.1, Y0 + 0.3, cz - 0.1, cx + 0.1, Y0 + 0.5, cz + 0.1, '#ffd98a', P.w, null); }
    else if (t === 'wood') { for (let r = 0; r < 3; r++) for (let q = 0; q < 3 - r; q++) box(cx - 0.42, Y0 + r * 0.24, cz - 0.36 + q * 0.24 + r * 0.12, cx + 0.42, Y0 + r * 0.24 + 0.22, cz - 0.14 + q * 0.24 + r * 0.12, q % 2 ? '#8a5a3a' : '#a0703f'); }
    else if (t === 'lantern') { box(cx - 0.07, Y0, cz - 0.07, cx + 0.07, Y0 + 1.9, cz + 0.07, '#6b4a32'); box(cx - 0.07, Y0 + 1.8, cz - 0.07, cx + 0.5, Y0 + 1.9, cz + 0.07, '#6b4a32'); box(cx + 0.32, Y0 + 1.35, cz - 0.12, cx + 0.56, Y0 + 1.7, cz + 0.12, '#ffd98a', P.w, null); box(cx + 0.3, Y0 + 1.7, cz - 0.14, cx + 0.58, Y0 + 1.78, cz + 0.14, '#2f2b28'); }
    else if (t === 'hammock') { [-1.2, 1.2].forEach(o => box(cx + o - 0.1, Y0, cz - 0.1, cx + o + 0.1, Y0 + 1.6, cz + 0.1, '#6b4a32')); for (let q = 0; q < 6; q++) { const x = cx - 1.2 + q * 0.4, y = Y0 + 0.95 - Math.sin((q + 0.5) / 6 * Math.PI) * 0.35; box(x, y, cz - 0.38, x + 0.4, y + 0.06, cz + 0.38, q % 2 ? '#e8604c' : '#f2c14e'); } }
    else if (t === 'treehouse') { const py = Y0 + 4.0; box(cx - 0.55, Y0, cz - 0.55, cx + 0.55, Y0 + 7, cz + 0.55, '#5a3e2c'); box(cx - 2.1, py, cz - 2.1, cx + 2.1, py + 0.25, cz + 2.1, '#8a5a3a');   // a hut up in an old tree, with a ladder
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([a, b]) => box(cx + a - 0.08, py, cz + b - 0.08, cx + a + 0.08, py + 1.0, cz + b + 0.08, '#6b4a32'));
      box(cx - 2.05, py + 0.9, cz - 2.05, cx + 2.05, py + 1.0, cz - 1.95, '#6b4a32'); box(cx - 2.05, py + 0.9, cz + 1.95, cx - 0.55, py + 1.0, cz + 2.05, '#6b4a32'); box(cx + 0.55, py + 0.9, cz + 1.95, cx + 2.05, py + 1.0, cz + 2.05, '#6b4a32'); box(cx - 2.05, py + 0.9, cz - 2.05, cx - 1.95, py + 1.0, cz + 2.05, '#6b4a32'); box(cx + 1.95, py + 0.9, cz - 2.05, cx + 2.05, py + 1.0, cz + 2.05, '#6b4a32');
      box(cx - 1.3, py + 0.25, cz - 1.5, cx + 1.3, py + 2.4, cz + 0.9, '#a0703f'); box(cx - 0.4, py + 0.25, cz + 0.9, cx + 0.4, py + 1.9, cz + 0.97, '#47684a'); box(cx + 0.6, py + 1.1, cz + 0.9, cx + 1.1, py + 1.6, cz + 0.97, '#3f5866', P.g, null); box(cx + 0.65, py + 1.0, cz + 0.97, cx + 1.05, py + 1.05, cz + 1.05, '#ffd98a', P.w, null);
      pyr(cx, py + 2.4, cz - 0.3, 1.9, 1.4, '#4a3b30'); sph(cx - 0.9, Y0 + 7.6, cz - 1.5, 2.0, '#4f8f3f'); sph(cx + 1.5, Y0 + 7.0, cz - 0.9, 1.5, '#5a9a44');
      box(cx - 0.5, Y0, cz + 2.1, cx - 0.42, py + 0.25, cz + 2.18, '#6b4a32'); box(cx + 0.42, Y0, cz + 2.1, cx + 0.5, py + 0.25, cz + 2.18, '#6b4a32'); for (let y = Y0 + 0.4; y < py; y += 0.45) box(cx - 0.45, y, cz + 2.1, cx + 0.45, y + 0.07, cz + 2.18, '#8a5a3a'); }
    else if (t === 'barn' || t === 'silo' || t === 'windmill' || t === 'wheat' || t === 'corn' || t === 'veg' || t === 'cow' || t === 'sheep' || t === 'horse' || t === 'pig' || t === 'chicken' || t === 'hay' || t === 'trough' || t === 'scarecrow' || t === 'apple') farmItem(t, i, j, cx, cz);
    else if (t === 'pond') { const h1 = hsh(i, j, 5), h2 = hsh(i, j, 6);   // shape drawn below as one blob; here: reeds, stones and lily pads
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b], q) => { if (pn(i + a, j + b)) return; const hq = hsh(i, j, 10 + q), ex = cx + a * 0.66, ez = cz + b * 0.66;
        if (hq < 0.3) puck(ex, ez, 0.14 + 0.1 * hsh(i, j, 20 + q), Y0, Y0 + 0.16 + 0.1 * hq, hq < 0.15 ? '#9a958c' : '#b0aa9e', 6);
        else if (hq < 0.48 && !(a && b)) for (let r = 0; r < 4; r++) { const rx = ex + (hsh(i, j, 30 + r + q) - 0.5) * 0.35, rz = ez + (hsh(i, j, 40 + r + q) - 0.5) * 0.35, rh = 0.6 + 0.5 * hsh(i, j, 50 + r); box(rx - 0.025, Y0, rz - 0.025, rx + 0.025, Y0 + rh, rz + 0.025, '#6f9a45'); if (r % 2) box(rx - 0.045, Y0 + rh - 0.22, rz - 0.045, rx + 0.045, Y0 + rh - 0.04, rz + 0.045, '#7a4f34'); } });
      if (h1 < 0.3 && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => pn(i + a, j + b))) { puck(cx + (h2 - 0.5) * 0.4, cz + (h1 - 0.15) * 0.8, 0.17, Y0 + 0.08, Y0 + 0.1, '#5e9a4e', 7); if (h2 > 0.6) box(cx - 0.05 + (h2 - 0.5) * 0.4, Y0 + 0.1, cz - 0.05, cx + 0.05 + (h2 - 0.5) * 0.4, Y0 + 0.16, cz + 0.05, '#f6c6d8'); } } });
  blob(PONDS, 0.74, 1.4, Y0, Y0 + 0.055, '#bfb39a', 12); blob(PONDS, 0.62, 1.18, Y0, Y0 + 0.085, '#5ab4d0', 12);
  // 6 Dec (Dev: "a pool option too"): a swimming pool. Squares next to each other make one pool: a stone deck round the edge, a white coping, tiled blue water with a darker deep line, a steel ladder
  { const PO = new Set(rec.g.filter(g => g[0] === 'pool').map(g => g[1] + ',' + g[2])), po = (i, j) => PO.has(i + ',' + j); let lad = null;
    PO.forEach(sk => { const [i, j] = sk.split(',').map(Number), x0 = tx(i), z0 = tz(j), x1 = x0 + 1, z1 = z0 + 1, e = [!po(i - 1, j), !po(i + 1, j), !po(i, j - 1), !po(i, j + 1)], c = 0.32;
      box(x0, Y0, z0, x1, Y0 + 0.02, z1, '#d8d2c4');   // stone deck under it all
      box(x0 + (e[0] ? c : 0), Y0 + 0.02, z0 + (e[2] ? c : 0), x1 - (e[1] ? c : 0), Y0 + 0.07, z1 - (e[3] ? c : 0), (i + j) % 2 ? '#4fc0e4' : '#58c6e8');   // water
      box(x0 + 0.48, Y0 + 0.07, z0 + (e[2] ? c : 0), x0 + 0.52, Y0 + 0.074, z1 - (e[3] ? c : 0), '#3aa8d0');   // a tile line along the floor
      if (e[0]) box(x0, Y0, z0, x0 + c, Y0 + 0.16, z1, '#f4f1ea'); if (e[1]) box(x1 - c, Y0, z0, x1, Y0 + 0.16, z1, '#f4f1ea'); if (e[2]) box(x0, Y0, z0, x1, Y0 + 0.16, z0 + c, '#f4f1ea'); if (e[3]) box(x0, Y0, z1 - c, x1, Y0 + 0.16, z1, '#f4f1ea');   // coping
      if (e[2] && !lad && !e[0]) lad = [x0 + 0.5, z0 + c]; });
    if (!lad && PO.size) { const [i, j] = [...PO][0].split(',').map(Number); lad = [tx(i) + 0.5, tz(j) + 0.32]; }
    if (lad && PO.size > 1) [-0.22, 0.22].forEach(o => { box(lad[0] + o - 0.025, Y0 + 0.07, lad[1] - 0.05, lad[0] + o + 0.025, Y0 + 0.95, lad[1] + 0.02, '#c9cdd2'); box(lad[0] + o - 0.025, Y0 + 0.9, lad[1] - 0.35, lad[0] + o + 0.025, Y0 + 0.95, lad[1], '#c9cdd2'); }); }   // 28 Nov: round pond with a sandy rim; squares melt together
  // 28 Nov: little life that grows in over the first days: ivy up the walls, flowers along the walls
  hs0 = hsMark();
  rec.b.forEach((b, k) => { const x0 = tx(b[0]), x1 = tx(b[2] + 1), z0 = tz(b[1]), z1 = tz(b[3] + 1), top = Y0 + Math.max(1, Math.min(2, b[4] || 1)) * FH;
    [[x0, z0, -1, -1], [x1, z0, 1, -1], [x0, z1, -1, 1], [x1, z1, 1, 1]].forEach(([cx, cz, sx, sz], q) => { if (hsh(k, q, 60) > 0.55) return; const hh = (top - Y0) * GROW * (0.55 + 0.4 * hsh(k, q, 61));
      for (let y = Y0; y < Y0 + hh; y += 0.32) { const w = 0.18 + 0.14 * hsh(k, q + y, 62), o = (hsh(k, q, y) - 0.5) * 0.3; box(cx + sx * 0.24 - w + o * (sz ? 1 : 0), y, cz + sz * 0.02 - 0.02, cx + sx * 0.24 + w + o * (sz ? 1 : 0), y + 0.3, cz + sz * 0.3, '#4f7f3a');
        if (hsh(k, q + y, 63) > 0.5) box(cx + sx * 0.02 - 0.02, y + 0.05, cz + sz * 0.24 - w, cx + sx * 0.3, y + 0.28, cz + sz * 0.24 + w, '#5a8f40'); } });
    const fz = z1 + 0.25, n = b[5] === 3 || (door && door.k === k && door.pd) ? 0 : Math.floor((x1 - x0) / 0.9); for (let q = 0; q < n; q++) { const fx = x0 + 0.45 + q * 0.9; if (door && Math.abs(fx - door.x) < (CAB ? 2.1 : 1.0) && door.k === k) continue; if (hsh(k, q, 64) > GROW) continue; if (inBlock(fx, fz + 0.2, k)) continue;
      sph2(fx, Y0 + 0.2, fz + 0.12, 0.26, hsh(k, q, 65) > 0.5 ? '#5b9548' : '#4f8a42'); box(fx - 0.06, Y0 + 0.36, fz + 0.06, fx + 0.06, Y0 + 0.48, fz + 0.18, ['#f2c14e', '#d88fb0', '#f6f3ea', '#c8603f'][Math.floor(hsh(k, q, 66) * 4)]); } });
  HSR.push([hs0, hsMark()]);
  if (hsc !== 1) { const zA = tz(JR(N)[0]), zB = tz(JR(N)[1]); HSR.forEach(([a, b]) => [P.m, P.g, P.w, P.d].forEach((L, q) => { for (let k = a[q]; k < b[q]; k += 3) {
    L[k] = Math.max(-H2, Math.min(H2, HAX + (L[k] - HAX) * hsc)); L[k + 1] = Math.max(0, Y0 + (L[k + 1] - Y0) * hsc); L[k + 2] = Math.max(zA, Math.min(zB, HAZ + (L[k + 2] - HAZ) * hsc)); } })); }   // the drive and anything else that would reach past the plot edge stops at it
  const grp = new T.Group(), mk = (L, C, mat) => { if (!L.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L, 3)); if (C) g.setAttribute('color', new T.BufferAttribute(new Uint8Array(C), 3, true)); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); };
  mk(P.m, P.mc, MS[B_MAIN]); mk(P.d, P.dc, MS[B_MAIND]); mk(P.g, null, MS[B_GLASS]); mk(P.w, null, MS[B_LAMP]); grp.userData.door = door; grp.userData.dream = 1; return grp; }
// --- put a dream home on the map: hide the old house (its copied pieces), rebuild that square, fix where you can walk ---
const dreamOn = new Map();   // home key -> group
function dreamPlace(h, rec) { if (h.land) return h.land.place(h, rec); const key = 'h' + h.n, old = dreamOn.get(key); if (old) { S3.remove(old); old.traverse(o => o.geometry && o.geometry.dispose()); dreamOn.delete(key); }
  const had = (homePl.get(key) || []).some(i => HIDE.has(i)); (homePl.get(key) || []).forEach(i => rec ? HIDE.add(i) : HIDE.delete(i));
  if (rec) { const g = dreamMesh(rec); g.position.set(h.x, 0, h.z); g.rotation.y = h.ry; g.scale.setScalar(0.92); S3.add(g); dreamOn.set(key, g); }
  if (!!rec !== had) { const k = tkey(h.x, h.z); if (DR.batch) DR.batch.add(k); else if (tiles.get(k)) { const lod = tiles.get(k).userData.lod; dropTile(k); buildTile(k, lod); } }
  dreamWalk(h, rec); }
// everyone's saved dream homes (online). Your own design on this phone wins until you log in and save it.
function dreamsOnline() { try { capi({ action: 'dreams' }).then(r => { if (!r || !r.ok || !r.dreams) return; DR.batch = new Set(); const mine = String(LS.get('vin_me') || '').toLowerCase();
  Object.entries(r.dreams).forEach(([u, rec]) => { const h = homeOf(u); if (!canDream(h) || !rec || !Array.isArray(rec.b)) return; if (u === mine && DR.saved) return; if (DR.on && DR.home === h) return; dreamPlace(h, rec); });
  DR.batch.forEach(k => { if (tiles.get(k)) { const lod = tiles.get(k).userData.lod; dropTile(k); buildTile(k, lod); } }); DR.batch = null; }).catch(() => {}); } catch (e) {} }
dreamsOnline();
function dreamWalk(h, rec) { const G = WALK.grid2; if (!G || !rec) return; const c = Math.cos(h.ry), s = Math.sin(h.ry), loc = (x, z) => { const dx = (x - h.x) / 0.92, dz = (z - h.z) / 0.92; return [dx * c - dz * s, dx * s + dz * c]; };
  const solid = (lx, lz) => { const i = Math.floor(lx + 5), j = Math.floor(lz + 5); if (i < 0 || j < 0 || i > 9 || j > 9) return null;
    if (rec.b.some(b => i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3])) return 1; if (rec.fs !== 'none' && rec.f.some(f => f[0] === i && f[1] === j)) return 1; if (rec.g.some(g => g[1] === i && g[2] === j && (g[0] === 'tree' || g[0] === 'pine' || g[0] === 'pond'))) return 1; return 0; };
  const i0 = Math.floor((h.x - 7.5 - WG.x0) / WG.s), i1 = Math.floor((h.x + 7.5 - WG.x0) / WG.s), j0 = Math.floor((h.z - 7.5 - WG.z0) / WG.s), j1 = Math.floor((h.z + 7.5 - WG.z0) / WG.s);
  for (let j = Math.max(0, j0); j <= Math.min(WG.h - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(WG.w - 1, i1); i++) { const [lx, lz] = loc(WG.x0 + (i + 0.5) * WG.s, WG.z0 + (j + 0.5) * WG.s); const v = solid(lx, lz); if (v !== null) G[j * WG.w + i] = v; } }
// my saved dream home shows from the start (other people's come with online saving)
{ const mh = homeOf(LS.get('vin_me')), r = mh && canDream(mh) ? dreamLoad(mh.user) : null; if (r) { DR.saved = r; dreamPlace(mh, r); } }
// --- the editor ---
const edCss = document.createElement('style'); edCss.textContent = `
#czEd { position: absolute; inset: 0; z-index: 6; pointer-events: none; font: 600 13px/1.2 Poppins, system-ui, sans-serif; color: var(--ink); }
#czEd[hidden] { display: none; } #czEd > * { pointer-events: auto; }
#czEdTop { position: absolute; left: 50%; top: calc(10px + var(--t, 0px)); transform: translateX(-50%); display: flex; gap: 8px; align-items: center; background: rgba(255,250,240,.95); border-radius: 999px; padding: 6px 8px 6px 16px; box-shadow: 0 3px 10px rgba(20,30,60,.2); white-space: nowrap; }
#czEdTop b { font: 800 14px/1 Poppins, system-ui, sans-serif; } #czEdTop button { border: 0; border-radius: 999px; padding: 9px 14px; font: 700 13px/1 Poppins, system-ui, sans-serif; cursor: pointer; }
#czEdSave { background: var(--gold); box-shadow: 0 3px 0 var(--goldD); } #czEdX, #czEdTop .ur { background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.2); } #czEdTop .ur:disabled { opacity: .4; cursor: default; }
#czEdTools { position: absolute; left: calc(10px + var(--l, 0px)); top: 50%; transform: translateY(-50%); display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: rgba(255,250,240,.95); border-radius: 18px; padding: 8px; box-shadow: 0 3px 10px rgba(20,30,60,.2); }
#czEdTools button { width: 46px; height: 46px; border: 0; border-radius: 12px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.18); font-size: 20px; line-height: 1; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
#czEdTools button small { font: 600 8.5px/1 Poppins, system-ui, sans-serif; color: #5d5249; } #czEdTools button[aria-pressed="true"] { background: var(--gold); box-shadow: 0 2px 0 var(--goldD); }
#czEdSide { position: absolute; right: calc(10px + var(--r, 0px)); top: 56px; bottom: 12px; width: 178px; overflow: auto; background: rgba(255,250,240,.95); border-radius: 18px; padding: 10px; box-shadow: 0 3px 10px rgba(20,30,60,.2); }
#czEdSide h4 { margin: 8px 0 5px; font: 700 11px/1 Poppins, system-ui, sans-serif; letter-spacing: .06em; text-transform: uppercase; color: #8a7a6a; } #czEdSide h4:first-child { margin-top: 0; }
#czEdSide .seg { display: flex; flex-wrap: wrap; gap: 5px; } #czEdSide .seg button { flex: 1 0 auto; border: 0; border-radius: 10px; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.18); padding: 7px 6px; font: 700 11.5px/1 Poppins, system-ui, sans-serif; cursor: pointer; }
#czEdSide .seg button[aria-pressed="true"] { background: var(--gold); } #czEdSide .sw { display: flex; flex-wrap: wrap; gap: 6px; }
#czEdSide .sw button { width: 26px; height: 26px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); cursor: pointer; padding: 0; } #czEdSide .sw button[aria-pressed="true"] { outline: 3px solid var(--ink); outline-offset: 1px; }
#czEdHint { position: absolute; left: 50%; bottom: calc(12px + var(--b, 0px)); transform: translateX(-50%); background: rgba(20,30,50,.78); color: #fff; border-radius: 999px; padding: 7px 14px; font: 600 12px/1.2 Poppins, system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
#czEdRot { position: absolute; right: calc(200px + var(--r, 0px)); bottom: calc(12px + var(--b, 0px)); display: flex; gap: 6px; } #czEdRot button { width: 42px; height: 42px; border-radius: 50%; border: 0; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,.25); font-size: 18px; cursor: pointer; }
#czEdPad { position: absolute; inset: 0; z-index: -1; touch-action: none; }
/* 30 Nov (Dev: building on the phone is confusing): phones get a phone layout. The plot fills the screen, tools sit in one bar at the bottom,
   colours and shapes open as a sheet from the 🎨 Style button, one finger outside the plot moves the view. */
#czEdSty { display: none; }
#cozy.mob #czEdSty { display: inline-block; } #cozy.mob #czEdSide { display: none; } #cozy.mob #czEd.sheet #czEdSide { display: block; } #cozy.mob #czEd.sheet #czEdSty { background: var(--gold); }
@media (orientation: portrait) {
  #cozy.mob #czEdTop { left: 8px; right: 8px; transform: none; padding: 6px; gap: 6px; justify-content: space-between; } #cozy.mob #czEdTop b { display: none; } #cozy.mob #czEdTop button { padding: 9px 11px; }
  #cozy.mob #czEdTools, #cozy.mob #czEdTools.f3, #cozy.mob #czEdTools.f4 { left: 8px; right: 8px; top: auto; bottom: calc(8px + var(--b, 0px)); transform: none; display: flex; gap: 6px; overflow-x: auto; padding: 7px; border-radius: 16px; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
  #cozy.mob #czEdTools button { flex: 0 0 auto; width: 54px; height: 54px; font-size: 21px; } #cozy.mob #czEdTools button small { font-size: 9px; }
  #cozy.mob #czEd.sheet #czEdSide { left: 8px; right: 8px; width: auto; top: auto; bottom: calc(84px + var(--b, 0px)); max-height: 46vh; }
  #cozy.mob #czEdHint { bottom: calc(86px + var(--b, 0px)); white-space: normal; text-align: center; width: max-content; max-width: calc(100vw - 32px); font-size: 11.5px; }
  #cozy.mob #czEdRot { right: 10px; bottom: calc(130px + var(--b, 0px)); flex-direction: column; } }
#cozy.mob #czEd.sheet #czEdRot, #cozy.mob #czEd.sheet #czEdHint { display: none; }
@media (orientation: landscape) { #cozy.mob #czEd.sheet #czEdSide { top: 60px; } #cozy.mob #czEdRot { right: 12px; } }
#czEdTools.f4 { grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 7px; } #czEdTools.f4 button { width: 41px; height: 41px; font-size: 17px; } #czEdTools.f4 button small { font-size: 7.5px; }
#czEdTools.f3 { grid-template-columns: 1fr 1fr 1fr; gap: 5px; } #czEdTools.f3 button { width: 44px; height: 44px; font-size: 18px; } #czEdTools.f3 button small { font-size: 8px; }
#cozy.editing > :not(#czEd):not(#yd):not(canvas):not(#czTags):not(#czFade):not(#czFlash):not(#czToast) { display: none !important; } #cozy.editing #czTags { display: none; }`;
document.head.appendChild(edCss);
const TOOLS = [['room', '🏠', 'Room'], ['fence', '🧱', 'Fence'], ['path', '🪨', 'Path'], ['tree', '🌳', 'Tree'], ['pine', '🌲', 'Pine'], ['bush', '🌿', 'Bush'], ['flowers', '🌷', 'Flowers'], ['lamp', '💡', 'Lamp'], ['pond', '💧', 'Pond'], ['pool', '🏊', 'Pool'], ['erase', '🧽', 'Remove']];
const HINTS = { room: 'Drag on the grass to draw a room · tap a wall, window, door, step or roof to change it · drag the house to move it', room0: 'Drag on grass to add a room · drag a room to move it · drag its edge to stretch it', fence: 'Draw the fence with your finger · it bends and joins up by itself · tap a post to remove it', path: 'Draw a path with your finger · it comes out soft and winding · tap to remove a bit', erase: 'Tap anything to remove it · drag a box to clear an area', pond: 'Draw the pond with your finger · any shape you like · tap to remove a bit', pool: 'Drag a box for a swimming pool · tap a square to remove it', flowers: 'Drag a box for a flower bed · tap to plant one', bush: 'Drag a box for a row of bushes · tap to plant one' };
const ed = document.createElement('div'); ed.id = 'czEd'; ed.hidden = true;
ed.innerHTML = `<div id="czEdPad"></div><div id="czEdTop"><b>🏡 Your dream home</b><button type="button" id="czEdSty" class="ur" aria-label="Colours and shapes">🎨 Style</button><button type="button" id="czEdU" class="ur" aria-label="Undo" title="Undo">↶ Undo</button><button type="button" id="czEdRd" class="ur" aria-label="Redo" title="Redo">↷</button><button type="button" id="czEdX">Cancel</button><button type="button" id="czEdSave">Save</button></div>
<div id="czEdTools">${TOOLS.map(([k, i, t]) => `<button type="button" data-t="${k}" aria-pressed="${k === 'room'}" aria-label="${t}">${i}<small>${t}</small></button>`).join('')}</div>
<div id="czEdSide"><h4 id="czEdShH">Start from a shape</h4><div class="seg" id="czEdSh"></div><h4 id="czEdSelH">Picked room</h4><div class="seg" id="czEdSel"></div><h4 id="czEdHsH">House style</h4><div class="seg" id="czEdHs"></div><h4>Roof</h4><div class="seg" id="czEdRoof"></div><h4>Roof colour</h4><div class="sw" id="czEdRc"></div><h4>Walls</h4><div class="sw" id="czEdWc"></div><h4 id="czEdDcH">Door + shutters</h4><div class="sw" id="czEdDc"></div><h4>Fence</h4><div class="seg" id="czEdFs"></div><h4>Start again</h4><div class="seg"><button type="button" id="czEdReset">Normal home</button></div><div class="seg" id="czEdLeaveS"><button type="button" id="czEdLeave">Give back my plots</button></div></div>
<div id="czEdRot"><button type="button" id="czEdL" aria-label="Turn left">⟲</button><button type="button" id="czEdR" aria-label="Turn right">⟳</button></div><div id="czEdHint"></div>`;
root.appendChild(ed);
const gridMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }), selMat = new T.MeshBasicMaterial({ color: 0xffc446, transparent: true, opacity: 0.35, depthTest: false, depthWrite: false });
let gridObj = null, ghost = null;
const GN = h => h.gn || 10, GS = h => h.gs || 0.92, JR = n => n === 32 ? [2, 30] : [0, n];   // 6 Dec: JR = the rows you can build on (New City new-cut plots: 32 wide x 28 deep, so a 32 grid with rows 2-29)   // grid size and scale: homes 10 at 0.92, forest plots 30 at 1
function edGrid(h) { if (gridObj) { S3.remove(gridObj); gridObj.traverse(o => o.geometry && o.geometry.dispose()); } const L = [], n = GN(h), m = n / 2, jr = JR(n); for (let k = 0; k <= n; k++) L.push(-m + k, 0.24, -m + jr[0], -m + k, 0.24, -m + jr[1]); for (let k = jr[0]; k <= jr[1]; k++) L.push(-m, 0.24, -m + k, m, 0.24, -m + k);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L, 3)); gridObj = new T.Group(); const ls = new T.LineSegments(g, gridMat); ls.renderOrder = 5; gridObj.add(ls);
  ghost = new T.Mesh(new T.BoxGeometry(1, 0.1, 1), selMat); ghost.renderOrder = 6; ghost.visible = false; gridObj.add(ghost);
  gridObj.position.set(h.x, h.lift || 0, h.z); gridObj.rotation.y = h.ry; gplane.constant = -0.25 - (h.lift || 0); gridObj.scale.setScalar(GS(h)); S3.add(gridObj); }
const ray = new T.Raycaster(), ndc = new T.Vector2(), gplane = new T.Plane(new T.Vector3(0, 1, 0), -0.25), hit = new T.Vector3();
function tileAt(e) { const r = R3.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, CAM); if (!ray.ray.intersectPlane(gplane, hit)) return null;
  const h = DR.home, n = GN(h), c = Math.cos(h.ry), s = Math.sin(h.ry), dx = (hit.x - h.x) / GS(h), dz = (hit.z - h.z) / GS(h), lx = dx * c - dz * s, lz = dx * s + dz * c, i = Math.floor(lx + n / 2), j = Math.floor(lz + n / 2), jr = JR(n); return i < 0 || j < jr[0] || i > n - 1 || j > jr[1] - 1 ? null : [i, j]; }
const blockAt = (i, j) => { const R = DR.rec; for (let k = R.b.length - 1; k >= 0; k--) { const b = R.b[k]; if (i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3]) return k; } return -1; };
function showGhost(a, b) { if (!ghost) return; if (!a) { ghost.visible = false; return; } const i0 = Math.min(a[0], b[0]), i1 = Math.max(a[0], b[0]), j0 = Math.min(a[1], b[1]), j1 = Math.max(a[1], b[1]);
  const m = GN(DR.home) / 2; ghost.visible = true; ghost.scale.set(i1 - i0 + 1, 1, j1 - j0 + 1); ghost.position.set(-m + (i0 + i1 + 1) / 2, 0.3, -m + (j0 + j1 + 1) / 2); }
let rebuildT = 0; const redraw = () => { clearTimeout(rebuildT); rebuildT = setTimeout(() => { dreamPlace(DR.home, DR.rec); }, 40); };
function edPanel() { const R = DR.rec, sel = R.b[DR.sel];
  const maxR = DEV ? 12 : (R.n || 10) > 10 ? 6 : 3; $('czEdSelH').textContent = sel ? 'Picked room' : 'Rooms: ' + R.b.length + ' of ' + maxR; const S = $('czEdSel'); S.textContent = '';
  const btn = (E, t, f, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', on); b.onclick = () => { f(); edPanel(); redraw(); }; E.appendChild(b); };
  // 28 Nov (Dev): start from a ready shape, then stretch it
  const SH = $('czEdSh'), roomT = DR.tool === 'room' && !DR.free; $('czEdSelH').style.display = S.style.display = DR.free ? 'none' : ''; SH.textContent = ''; $('czEdShH').style.display = SH.style.display = roomT ? '' : 'none';
  if (roomT) EDSHAPES.forEach(([k, t]) => btn(SH, t, () => edShape(k), false));
  if (sel) { const kind = sel[5] || 0; if (kind !== 2 && kind !== 3) [1, 2, 3].forEach(n => btn(S, n + (n > 1 ? ' floors' : ' floor'), () => { sel[4] = n; }, (sel[4] || 1) === n));
    [[0, 'Room'], [1, 'Tower'], [2, 'A-frame']].concat(DR.home && DR.home.city ? [[3, 'Garage']] : []).forEach(([v, t]) => btn(S, t, () => { sel[5] = v; if (v === 3) sel[4] = 1; if (v === 1) { const c = [(sel[0] + sel[2]) / 2, (sel[1] + sel[3]) / 2]; sel[0] = Math.floor(c[0] - 0.5); sel[2] = sel[0] + (sel[2] - sel[0] > 3 ? 2 : 1); sel[1] = Math.floor(c[1] - 0.5); sel[3] = sel[1] + (sel[3] - sel[1] > 3 ? 2 : 1); } }, kind === v));
    btn(S, 'Remove', () => { if (R.b.length > 1) { R.b.splice(DR.sel, 1); DR.sel = -1; } else toast('A home needs at least one room'); }, false); }
  else { const p = document.createElement('small'); p.textContent = (R.b.length < maxR ? 'Drag on the grass to add a room. ' : '') + 'Drag a room to move it, drag its edge to stretch it, tap it to change it.'; S.appendChild(p); }
  const seg = (id, list, cur, set) => { const E = $(id); E.textContent = ''; list.forEach(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', v === cur); b.onclick = () => { set(v); edPanel(); redraw(); }; E.appendChild(b); }); };
  const sw = (id, list, cur, set) => { const E = $(id); E.textContent = ''; list.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', c); b.setAttribute('aria-pressed', c === cur); b.onclick = () => { set(c); edPanel(); redraw(); }; E.appendChild(b); }); };
  const city = !!(DR.home && DR.home.city), HP = HSP[R.hs]; $('czEdLeaveS').style.display = city && LAND.st === 'on' ? '' : 'none'; $('czEdHsH').style.display = $('czEdHs').style.display = city ? '' : 'none'; if (city) seg('czEdHs', HSTYLES, R.hs || '', v => hsApply(R, v));   // 6 Dec: house style (New City)
  seg('czEdRoof', [['gable', 'Pointed'], ['hip', 'Hip'], ['flat', 'Flat']], R.r, v => R.r = v); $('czEdDcH').textContent = R.hs === 'modern' ? 'Door + wood' : R.hs === 'spanish' ? 'Door + wood' : 'Door + shutters';
  sw('czEdRc', HP ? HP.roof : R.st === 'cabin' ? DCOL.croof : R.st === 'farm' ? DCOL.froof : DCOL.roof, R.rc, c => R.rc = c); sw('czEdWc', HP ? HP.wall : R.st === 'cabin' ? DCOL.log : R.st === 'farm' ? DCOL.farm : DCOL.wall, R.wc, c => R.wc = c); sw('czEdDc', HP ? HP.door : DCOL.door, R.dc, c => R.dc = c);
  seg('czEdFs', (R.st === 'cabin' ? ['log', 'wood', 'stone', 'hedge', 'none'] : R.st === 'farm' ? ['white', 'wood', 'log', 'stone', 'hedge', 'none'] : DFENCE).map(f => [f, f[0].toUpperCase() + f.slice(1)]), R.fs, v => R.fs = v);
  $('czEdHint').textContent = HINTS[DR.tool] || (EAREA[DR.tool] ? 'Tap to plant · drag a box to plant many' : 'Tap a square to place it · tap again to remove'); }
const RTOOLS = [['room', '🏠', 'House'], ['fence', '🚧', 'Fence'], ['path', '🟫', 'Path'], ['barn', '🛖', 'Barn'], ['silo', '🛢️', 'Silo'], ['windmill', '🌬️', 'Windmill'], ['wheat', '🌾', 'Wheat'], ['corn', '🌽', 'Corn'], ['veg', '🥕', 'Veggies'], ['cow', '🐄', 'Cow'], ['sheep', '🐑', 'Sheep'], ['horse', '🐎', 'Horse'], ['pig', '🐖', 'Pig'], ['chicken', '🐔', 'Hens'], ['hay', '🟨', 'Hay'], ['trough', '🪣', 'Trough'], ['apple', '🍎', 'Apple tree'], ['scarecrow', '🎃', 'Scarecrow'], ['pond', '💧', 'Pond'], ['erase', '🧽', 'Remove']];
const FTOOLS = [['room', '🪵', 'Cabin'], ['fence', '🚧', 'Fence'], ['path', '🟫', 'Path'], ['treehouse', '🛖', 'Treehouse'], ['oak', '🌳', 'Big tree'], ['pine', '🌲', 'Pine'], ['bush', '🌿', 'Bush'], ['flowers', '🌷', 'Flowers'], ['campfire', '🔥', 'Campfire'], ['hammock', '🏝️', 'Hammock'], ['wood', '🪓', 'Firewood'], ['lantern', '🏮', 'Lantern'], ['pond', '💧', 'Pond'], ['erase', '🧽', 'Remove']];
// 1 Dec (Dev: 'why design your free home, there is very little space'): the free home is STYLED, not built: colours, roof, fence and the garden. Building rooms is for estate plots.
function edTools(land) { const forest = !!land, E = $('czEdTools'), list = land ? land.tools() : TOOLS.filter(t => t[0] !== 'room'); DR.free = !land; E.classList.toggle('f3', !!forest && list.length <= 15); E.classList.toggle('f4', list.length > 15); E.innerHTML = list.map(([k, i, t]) => `<button type="button" data-t="${k}" aria-pressed="${k === (land ? 'room' : 'flowers')}" aria-label="${t}">${i}<small>${t}</small></button>`).join('');
  E.querySelectorAll('button').forEach(b => b.onclick = () => { DR.tool = b.dataset.t; E.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); DR.sel = -1; edPanel(); }); DR.tool = land ? 'room' : 'flowers';
  $('czEdTop').querySelector('b').textContent = land ? land.title : '🏡 Style your home'; $('czEdReset').textContent = forest ? 'Start again' : 'Normal home'; }
edTools(null);
function edApply(a, b, done, paint) { const R = DR.rec, t = DR.tool; const was = done ? JSON.stringify([R.b, R.f, R.g]) : '';
  if (t === 'room') { if (!done) return showGhost(a, b); showGhost(null); const tap = a[0] === b[0] && a[1] === b[1], k = blockAt(a[0], a[1]);
    const n = R.n || 10, maxR = DEV ? 12 : n > 10 ? 6 : 3; if (tap && k >= 0) { DR.sel = k; edPanel(); return; } if (R.b.length >= maxR) { nope('Up to ' + maxR + ' rooms on this plot · remove one first'); return; }
    let i0 = Math.min(a[0], b[0]), i1 = Math.max(a[0], b[0]), j0 = Math.min(a[1], b[1]), j1 = Math.min(JR(n)[1] - 2, Math.max(a[1], b[1])); if (i1 - i0 < 1) i1 = Math.min(n - 1, i0 + 1), i0 = i1 - 1; if (j1 - j0 < 1) j1 = Math.min(JR(n)[1] - 2, j0 + 1), j0 = j1 - 1;
    R.b.push([i0, j0, i1, j1, 1]); edFx('room', [[(i0 + i1) / 2, (j0 + j1) / 2]]); DR.sel = R.b.length - 1; R.f = R.f.filter(([i, j]) => !(i >= i0 && i <= i1 && j >= j0 && j <= j1)); R.g = R.g.filter(g => { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (covers(g, i, j)) return false; return true; }); edPanel(); redraw(); return; }
  const cells = []; const AS = EAREA[t];
  if (AS) { // 28 Nov (Dev): drag a box to fill it in one go (pond, flowers, bushes, remove; trees get spaced out)
    const i0 = Math.min(a[0], b[0]), i1 = Math.max(a[0], b[0]), j0 = Math.min(a[1], b[1]), j1 = Math.max(a[1], b[1]);
    if (!done) { showGhost(a, b); return; } showGhost(null);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (((i - i0) % AS === 0 && (j - j0) % AS === 0) || (i0 === i1 && j0 === j1)) cells.push([i, j]); }
  else if (t === 'fence' || t === 'path') { let [i, j] = a; const [i2, j2] = b, straight = Math.abs(i2 - i) >= Math.abs(j2 - j); while (true) { cells.push([i, j]); if (straight ? i === i2 : j === j2) break; if (straight) i += Math.sign(i2 - i); else j += Math.sign(j2 - j); } if (!done) { showGhost(a, straight ? [i2, a[1]] : [a[0], j2]); return; } showGhost(null); } else { if (!done) return; cells.push(b); }
  let full = false; cells.forEach(([i, j]) => { const hasF = R.f.findIndex(f => f[0] === i && f[1] === j), hasG = R.g.findIndex(g => covers(g, i, j)), inB = blockAt(i, j);
    if (t === 'erase') { if (hasG >= 0) R.g.splice(hasG, 1); else if (hasF >= 0) R.f.splice(hasF, 1); else if (inB >= 0 && cells.length === 1) { if (R.b.length > 1) R.b.splice(inB, 1); else toast('A home needs at least one room'); } return; }
    if (inB >= 0) { if (cells.length === 1 && !paint) nope('That spot is inside the house · build on the grass around it'); return; } if (t === 'fence') { if (hasF < 0) { if (hasG >= 0) R.g.splice(hasG, 1); R.f.push([i, j]); } else if (cells.length === 1 && !paint) R.f.splice(hasF, 1); return; }
    if (hasF >= 0) R.f.splice(hasF, 1); const cur = R.g.findIndex(g => covers(g, i, j)); if (EBIG[t] && cur < 0) { const [ri, rj] = EBIG[t], n2 = R.n || 10; if (i - ri < 0 || i + ri > n2 - 1 || j - rj < 0 || j + rj > n2 - 2) { nope('Too close to the edge · move it further in'); return; } for (let a2 = -ri; a2 <= ri; a2++) for (let b2 = -rj; b2 <= rj; b2++) if (blockAt(i + a2, j + b2) >= 0 || R.g.some(g => covers(g, i + a2, j + b2))) { nope('Needs more space here · something is in the way'); return; } }
    if (cur >= 0 && R.g[cur][0] === t) { if (cells.length === 1 && !paint) { R.g.splice(cur, 1); toast('Removed · tap again to put it back'); } return; } if (cur >= 0 && (cells.length > 1 || paint) && !(t === 'pool' && !EBIG[R.g[cur][0]])) return;   /* 6 Dec: a pool clears small things in its way */ if (cur >= 0) R.g.splice(cur, 1); const cap = DEV ? 5000 : (R.n || 10) > 10 ? 320 : 100; if (R.g.length < cap) R.g.push([t, i, j]); else if (!full) { full = true; nope('Garden full: ' + cap + ' pieces is the most for this plot · remove some to add more'); } });
  DR.sel = -1; edPanel(); redraw(); if (cells.length && JSON.stringify([R.b, R.f, R.g]) !== was) edFx(t, cells); }
// 29 Nov: where a plot square is in the world, and the sound + dust puff when you place something there
const cellW = (i, j) => { const h = DR.home, n = GN(h), c = Math.cos(h.ry), sn = Math.sin(h.ry), u = (i + 0.5 - n / 2) * GS(h), v = (j + 0.5 - n / 2) * GS(h); return [h.x + u * c + v * sn, h.z - u * sn + v * c]; };
const edFx = (t, cells) => { if (!DR.home || !cells.length) return; const [i, j] = cells[cells.length - 1], [x, z] = cellW(i, j); CZ.sfx && CZ.sfx('build', t, cells.length); CZ.buildFx && CZ.buildFx(x, z, t); };
// 28 Nov (Dev): ready house shapes. Made for a 30 x 30 plot (centre 15), squeezed for the small 10 x 10 home plot.
const EDSHAPES = [['small', 'Small cabin'], ['l', 'L-shaped'], ['lodge', 'Long lodge'], ['aframe', 'A-frame'], ['tower', 'With a tower']];
const EDSH = { small: [[11, 11, 18, 17, 1, 0]], l: [[9, 10, 19, 15, 1, 0], [9, 16, 13, 20, 1, 0]], lodge: [[6, 11, 11, 16, 1, 0], [12, 10, 17, 17, 2, 0], [18, 11, 23, 16, 1, 0]], aframe: [[11, 9, 17, 18, 1, 2]], tower: [[10, 11, 18, 17, 1, 0], [19, 10, 21, 12, 2, 1]] };
function edShape(k) { const R = DR.rec, N = R.n || 10, sc = N >= 20 ? 1 : 0.42, H = N / 2, cv = v => Math.round(H + (v - 15) * sc);
  R.b = EDSH[k].map(b => { const o = [cv(b[0]), cv(b[1]), cv(b[2] + 1) - 1, cv(b[3] + 1) - 1, b[4], b[5]]; if (o[2] - o[0] < 1) o[2] = o[0] + 1; if (o[3] - o[1] < 1) o[3] = o[1] + 1; o[0] = Math.max(1, o[0]); o[1] = Math.max(1, o[1]); o[2] = Math.min(N - 2, o[2]); o[3] = Math.min(N - 3, o[3]); return o; });
  edClearUnder(); DR.sel = -1; CZ.sfx && CZ.sfx('build', 'shape'); }
const edClearUnder = () => { const R = DR.rec, inb = (i, j) => R.b.some(b => i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3]); R.f = R.f.filter(([i, j]) => !inb(i, j)); R.g = R.g.filter(g => { const f = EBIG[g[0]] || [0, 0]; for (let i = g[1] - f[0]; i <= g[1] + f[0]; i++) for (let j = g[2] - f[1]; j <= g[2] + f[1]; j++) if (inb(i, j)) return false; return true; }); };
// grab a room: near its edge = stretch that edge, in the middle = move it
function tileAtF(e) { const r = R3.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, CAM); if (!ray.ray.intersectPlane(gplane, hit)) return null;
  const h = DR.home, n = GN(h), c = Math.cos(h.ry), s = Math.sin(h.ry), dx = (hit.x - h.x) / GS(h), dz = (hit.z - h.z) / GS(h); return [dx * c - dz * s + n / 2, dx * s + dz * c + n / 2]; }
function roomGrab(e, t) { const R = DR.rec, k = blockAt(t[0], t[1]); if (k < 0) return null; const f = tileAtF(e), b = R.b[k], m = Math.min(0.75, (Math.min(b[2] - b[0], b[3] - b[1]) + 1) / 3.2);
  const ed = { l: f[0] - b[0] < m, r: b[2] + 1 - f[0] < m, t: f[1] - b[1] < m, b: b[3] + 1 - f[1] < m }; const any = ed.l || ed.r || ed.t || ed.b;
  return { k, f0: f, orig: b.slice(), mode: any && b[5] !== 1 ? 'size' : 'move', ed }; }
function roomDrag(g, e) { const f = tileAtF(e); if (!f) return; const R = DR.rec, N = R.n || 10, b = R.b[g.k], o = g.orig, di = Math.round(f[0] - g.f0[0]), dj = Math.round(f[1] - g.f0[1]);
  if (g.mode === 'move') { const w = o[2] - o[0], d = o[3] - o[1], i0 = Math.max(0, Math.min(N - 1 - w, o[0] + di)), j0 = Math.max(JR(N)[0], Math.min(JR(N)[1] - 2 - d, o[1] + dj)); b[0] = i0; b[2] = i0 + w; b[1] = j0; b[3] = j0 + d; }
  else { const mn = 1; if (g.ed.l) b[0] = Math.max(0, Math.min(o[2] - mn, o[0] + di)); if (g.ed.r) b[2] = Math.min(N - 1, Math.max(o[0] + mn, o[2] + di)); if (g.ed.t) b[1] = Math.max(JR(N)[0], Math.min(o[3] - mn, o[1] + dj)); if (g.ed.b) b[3] = Math.min(JR(N)[1] - 2, Math.max(o[1] + mn, o[3] + dj)); }
  showGhost([b[0], b[1]], [b[2], b[3]]); redraw(); }
const EBIG = { treehouse: [1, 1], hammock: [1, 0], barn: [3, 4], silo: [1, 1], windmill: [1, 1] };   // big pieces: half-size in squares (across, deep)
const EAREA = { pool: 1, pond: 1, flowers: 1, bush: 1, erase: 1, tree: 2, pine: 2, oak: 3, wheat: 1, corn: 1, veg: 1, hay: 1, apple: 3, cow: 3, sheep: 2, chicken: 2, horse: 4, pig: 2 };   // box-fill tools and their spacing   // 3 x 3 and 3 x 1 pieces
const covers = (g, i, j) => { const f = EBIG[g[0]]; return f ? Math.abs(g[1] - i) <= f[0] && Math.abs(g[2] - j) <= f[1] : g[1] === i && g[2] === j; };
// 5 Dec (Dev picked drawing): on a plot the house itself is the menu. Tap a wall, a window, the door, the front step or the roof and it changes, with a little pop.
const PARTS = { wall: ['plain', 'boards', 'brick', 'stone', 'logs', 'siding', 'stucco', 'render'], window: ['shutters', 'plain', 'cross', 'tall', 'arch', 'wide', 'round', 'hung', 'grille', 'glass'], door: ['plain', 'double', 'glass', 'arched', 'barn', 'sidelights', 'pivot'], porch: ['step', 'porch', 'awning', 'none', 'veranda', 'arcade', 'canopy'], roof: ['gable', 'hip', 'flat'] };
const PNAME = { wall: { plain: 'Painted walls', boards: 'Wood boards', brick: 'Brick', stone: 'Stone', logs: 'Logs', siding: 'Lap siding', stucco: 'Stucco', render: 'White render + wood' }, window: { shutters: 'Windows with shutters', plain: 'Plain windows', cross: 'Cross windows', tall: 'Tall windows', arch: 'Arched windows', wide: 'Wide windows', round: 'Round-corner windows', hung: 'Sash windows with shutters', grille: 'Arched windows with iron grilles', glass: 'Big glass windows' },
  door: { plain: 'Plain door', double: 'Double door', glass: 'Glass door', arched: 'Arched door', barn: 'Barn door', sidelights: 'Door with side windows', pivot: 'Tall pivot door' }, porch: { step: 'Front step', porch: 'Porch', awning: 'Awning', none: 'No porch', veranda: 'Front porch with columns', arcade: 'Arches (loggia)', canopy: 'Flat canopy' }, roof: { gable: 'Pointed roof', hip: 'Hip roof', flat: 'Flat roof' } };
const PKEY = { wall: 'wm', window: 'ws', door: 'ds', porch: 'pc', roof: 'r' };
const PCUR = (R, kind) => R[PKEY[kind]] || (HSDEF[R.hs] && HSDEF[R.hs][kind]) || (kind === 'wall' ? (R.st === 'cabin' ? 'logs' : R.st === 'farm' ? 'boards' : 'plain') : kind === 'window' ? (R.st === 'cabin' ? 'plain' : 'shutters') : kind === 'door' ? 'plain' : kind === 'porch' ? (R.st ? 'porch' : 'step') : 'gable');
function partAt(e) { const g = DR.lastG; if (!g || !g.parent || !DR.home || !DR.home.land) return null; const r = R3.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, CAM);
  const hs = ray.intersectObjects(g.children.filter(o => o.isMesh), false); if (!hs.length) return null; const h0 = hs[0], p = g.worldToLocal(h0.point.clone()), R = DR.rec, N = R.n || 10, H2 = N / 2, Y0 = 0.2, FH = 2.9, dr = g.userData.door;
  const foot = (b, m) => p.x > -H2 + b[0] - m && p.x < -H2 + b[2] + 1 + m && p.z > -H2 + b[1] - m && p.z < -H2 + b[3] + 1 + m, topOf = b => (b[5] || 0) === 2 ? Y0 + 0.9 : Y0 + ((b[5] || 0) === 3 ? 1 : Math.max(1, Math.min(3, (b[4] || 1) + ((b[5] || 0) === 1 ? 1 : 0)))) * FH;
  if (dr && Math.abs(p.x - dr.x) < 1.0 && p.z > dr.z - 0.1 && p.z < dr.z + 0.3 && p.y < Y0 + 3.0) return { kind: 'door', k: dr.k };
  if (dr && p.z >= dr.z + 0.3 && p.z < dr.z + (dr.pd || 2.6) && Math.abs(p.x - dr.x) < (dr.pw || (R.st === 'farm' ? 3.5 : 2.1)) && p.y < Y0 + (dr.pd ? 3.8 : 3.0)) return { kind: 'porch', k: dr.k };
  if (h0.object.material === MS[B_GLASS]) { const k = R.b.findIndex(b => foot(b, 0.5)); return k >= 0 ? { kind: 'window', k } : null; }
  for (let k = R.b.length - 1; k >= 0; k--) { const b = R.b[k]; if (foot(b, 0.6) && p.y >= topOf(b) - 0.08) return { kind: 'roof', k }; }
  for (let k = R.b.length - 1; k >= 0; k--) { const b = R.b[k]; if (foot(b, 0.45) && p.y > Y0 + 0.05) return { kind: 'wall', k }; }
  return null; }
function partNext(pt) { const R = DR.rec, L = PARTS[pt.kind], cur = PCUR(R, pt.kind), nx = L[(L.indexOf(cur) + 1) % L.length]; R[PKEY[pt.kind]] = nx; if (pt.kind === 'wall') R.wc = { plain: '#f6f0e2', boards: '#f3eee2', brick: '#b5523a', stone: '#cfc6b4', logs: '#a0703f', siding: '#c9d8ec', stucco: '#f3e3c8', render: '#f2f0ea' }[nx];   /* each material starts in its own colour; Walls colours still change it */
  DR.sel = pt.k; DR.pop = true; toast(PNAME[pt.kind][nx]); CZ.sfx && CZ.sfx('build', pt.kind === 'roof' ? 'room' : pt.kind === 'window' || pt.kind === 'door' ? 'lamp' : 'fence', 1); try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} edPanel(); redraw(); setTimeout(edSnap, 0); }
// tiny tweens for the pop and the build moment (run only while something moves)
const TWN = []; const twRun = () => { const now = performance.now(); for (let i = TWN.length - 1; i >= 0; i--) { const w = TWN[i]; let u = Math.min(1, (now - w.t0) / w.d); try { w.f(u); } catch (e) { u = 1; } if (u >= 1) TWN.splice(i, 1); } if (TWN.length) requestAnimationFrame(twRun); };
const tween = (d, f) => { TWN.push({ t0: performance.now(), d, f }); if (TWN.length === 1) requestAnimationFrame(twRun); };
const popG = g => { const s0 = g.scale.x; tween(320, u => { const w = Math.sin(u * Math.PI * 2.2) * (1 - u); g.scale.set(s0 * (1 + 0.035 * w), s0 * (1 - 0.06 * w), s0 * (1 + 0.035 * w)); }); };
const riseG = g => { const s0 = g.scale.x; g.scale.set(s0, 0.02 * s0, s0); tween(1500, u => { const e = u < 0.65 ? 1 - Math.pow(1 - u / 0.65, 3) : 1, o = u < 0.65 ? 0 : Math.sin((u - 0.65) / 0.35 * Math.PI) * 0.07 * (1 - (u - 0.65) / 0.35); g.scale.set(s0 * (1 - o * 0.4), s0 * Math.max(0.02, e * (1 + o)), s0 * (1 - o * 0.4)); }); };
function edPlaced(t, g) { if (DR.build && DR.build.id === t.id) { const b = DR.build; DR.build = null; riseG(g); [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].forEach(([a, c], q) => setTimeout(() => CZ.buildFx && CZ.buildFx(t.x + a * 5, t.z + c * 5, q % 2 ? 'room' : 'fence'), 150 + q * 180)); CZ.sfx && CZ.sfx('build', 'room', 6);
    const was = fixedHour; setTimeout(() => { fixedHour = 18.9; tick(); toast(b.msg); }, 1600); setTimeout(() => { if (fixedHour === 18.9) { fixedHour = was; tick(); } }, 5200); return; }
  if (!DR.on || !DR.home || DR.home.id !== t.id) return; DR.lastG = g; if (DR.pop) { DR.pop = false; popG(g); } }
CZ.edTest = { part: (kind, k = 0) => partNext({ kind, k }), at: (x, y) => partAt({ clientX: x, clientY: y }), save: () => closeEditor(true), focus: (zm = 0.38) => { const b = DR.rec.b[0], [x, z] = cellW((b[0] + b[2]) / 2, (b[1] + b[3]) / 2 + 1.5); DR.pan = [x - DR.home.x, z - DR.home.z]; DR.zm = zm; DR.pit = 0.62; }, shape: k => { edShape(k); edPanel(); redraw(); } };   // test hooks
const pad = $('czEdPad'); let pdown = null;
$('czEdSty').onclick = () => ed.classList.toggle('sheet');
// 28 Nov (Dev): move the builder camera like the map. One finger / mouse on the grid = build. Drag outside the grid or right mouse = turn + tilt.
// Two fingers = pinch to zoom, twist to turn, slide to move. Mouse wheel = zoom.
const EP = new Map(); let emode = null, e2 = null;
const twoInfo = () => { const [a, b] = [...EP.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
const edPan = (dx, dy) => { const h = DR.home, c = dreamCam(), k = c.dist * 0.0016, f = [Math.sin(c.yaw), Math.cos(c.yaw)], r = [-f[1], f[0]], lim = GN(h) * GS(h) * 0.6;
  DR.pan[0] = Math.max(-lim, Math.min(lim, DR.pan[0] - r[0] * dx * k + f[0] * dy * k)); DR.pan[1] = Math.max(-lim, Math.min(lim, DR.pan[1] - r[1] * dx * k + f[1] * dy * k)); };
const edZoom = m => { DR.zm = Math.max(0.3, Math.min(1.8, DR.zm * m)); };
pad.addEventListener('contextmenu', e => e.preventDefault());
pad.addEventListener('wheel', e => { e.preventDefault(); edZoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
pad.addEventListener('pointerdown', e => { EP.set(e.pointerId, { x: e.clientX, y: e.clientY }); pad.setPointerCapture(e.pointerId);
  if (EP.size >= 2) { if (pdown) { pdown = null; showGhost(null); redraw(); } emode = 'two'; e2 = twoInfo(); return; }
  const t = e.button === 2 ? null : (tileAt(e) || (DR.tool === 'room' && partAt(e) ? Object.assign([0, 0], { fake: 1 }) : null)); if (!t || (t.fake && !(DR.tool === 'room'))) { emode = 'look'; lookTap = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; return; }
  if (DR.tool === 'room') { const pt = partAt(e); let g = pt && pt.kind === 'wall' ? roomGrab(e, t) : null; if (pt && (!g || g.k !== pt.k)) { const f0 = tileAtF(e); if (f0) g = { k: pt.k, f0, orig: DR.rec.b[pt.k].slice(), mode: 'move', ed: {} }; }
    if (!g && !t.fake) g = roomGrab(e, t); if (g) { emode = 'room'; pdown = { id: e.pointerId, a: t, b: t, grab: g, moved: false, part: pt }; DR.sel = g.k; return; } }
  if (t.fake) { emode = 'look'; return; }
  emode = 'paint'; pdown = { id: e.pointerId, a: t, b: t, stroke: ESTROKE.has(DR.tool), moved: false }; if (!pdown.stroke) edApply(t, t, false); });
// 28 Nov (Dev, Tiny Glade feel): paths and fences follow your finger freely, corners and bends included
const ESTROKE = new Set(['path', 'fence', 'pond']);   // 6 Dec (Dev: "let pond be freestyle"): the pond is drawn with your finger too, 2 squares wide
const edLine = (a, b) => { const out = []; let [i, j] = a; const [i2, j2] = b; while (i !== i2 || j !== j2) { i += Math.sign(i2 - i); j += Math.sign(j2 - j); out.push([i, j]); } return out; };
pad.addEventListener('pointermove', e => { const P = EP.get(e.pointerId); if (!P) return; const dx = e.clientX - P.x, dy = e.clientY - P.y; P.x = e.clientX; P.y = e.clientY;
  if (emode === 'look' && MOB) { edPan(dx, dy); return; }   // 30 Nov: on phones one finger outside the plot moves the view (turn with ⟲ ⟳ or two fingers)
  if (emode === 'look') { DR.yaw -= dx * 0.006; DR.pit = Math.max(0.35, Math.min(1.5, (DR.pit == null ? dreamCam().pitch : DR.pit) + dy * 0.004)); return; }
  if (emode === 'two') { const n = twoInfo(); edZoom(e2.d / n.d); let da = n.a - e2.a; da = Math.atan2(Math.sin(da), Math.cos(da)); DR.yaw -= da; edPan(n.mx - e2.mx, n.my - e2.my); e2 = n; return; }
  if (pdown && pdown.grab && e.pointerId === pdown.id) { const f = tileAtF(e), g = pdown.grab; if (f && (pdown.moved || Math.hypot(f[0] - g.f0[0], f[1] - g.f0[1]) > 0.45)) { pdown.moved = true; roomDrag(g, e); } return; }
  if (!pdown || e.pointerId !== pdown.id) return; const t = tileAt(e); if (!t || (t[0] === pdown.b[0] && t[1] === pdown.b[1])) return;
  if (pdown.stroke) { if (!pdown.moved) { pdown.moved = true; edApply(pdown.a, pdown.a, true, true); } edLine(pdown.b, t).forEach(c => (DR.tool === 'pond' ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]).forEach(([a, b2]) => { const n = GN(DR.home), q = [c[0] + a, c[1] + b2]; if (q[0] < n && q[1] < JR(n)[1]) edApply(q, q, true, true); })); pdown.b = t; return; }
  pdown.b = t; edApply(pdown.a, t, false); });
let lookTap = null; const nope = m => { toast(m); CZ.sfx && CZ.sfx('no'); };
const pup = e => { if (lookTap && lookTap.id === e.pointerId) { if (Math.hypot(e.clientX - lookTap.sx, e.clientY - lookTap.sy) < 8 && e.button !== 2 && EP.size <= 1) nope('That is outside your plot · tap inside the grid to build'); lookTap = null; } EP.delete(e.pointerId); if (emode === 'two') { if (EP.size < 2) emode = EP.size ? 'none' : null; return; } if (!EP.size) emode = null;
  if (!pdown || e.pointerId !== pdown.id) return; const d = pdown; pdown = null; if (d.grab) { showGhost(null); if (!d.moved && d.part) { partNext(d.part); return; } if (d.moved) { edClearUnder(); const b = DR.rec.b[d.grab.k]; if (b) edFx('room', [[(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]); } edPanel(); redraw(); return; } if (d.stroke) { if (!d.moved) edApply(d.a, d.a, true); return; } edApply(d.a, d.b, true); };
pad.addEventListener('pointerup', pup); pad.addEventListener('pointercancel', e => { EP.delete(e.pointerId); if (!EP.size) emode = null; if (pdown) { pdown = null; showGhost(null); redraw(); } });
let edBack = null;
// 6 Dec: a design saved on a smaller grid (New City plots were 24 m, the new-cut ones are now 28 m) moves to the middle of the bigger grid
const regrid = (r, n) => { if (!r || !Array.isArray(r.b) || (r.n || 10) === n || (r.n || 10) > n) return r; const o = Math.floor((n - (r.n || 10)) / 2), c = JSON.parse(JSON.stringify(r));
  c.b = c.b.map(q => [q[0] + o, q[1] + o, q[2] + o, q[3] + o, ...q.slice(4)]); c.f = (c.f || []).map(q => [q[0] + o, q[1] + o]); c.g = (c.g || []).map(q => [q[0], q[1] + o, q[2] + o, ...q.slice(3)]); c.n = n; return c; };
function openEditor(fp) { const h = fp || meHome; if (!h) { openMenu(true); toast('Find your home first'); return; } if (!fp && !canDream(h)) { toast('Dream homes are for houses first · flats and villas come next'); return; }
  if (driving) leaveCar(); if (sitting) standUp(); DR.home = h; DR.rec = JSON.parse(JSON.stringify(fp ? (regrid((r => r && r.v !== 2 ? r : null)(fp.land.designs.get(fp.id)), GN(fp)) || fp.land.def(fp)) : (DR.saved || dreamDefault()))); DR.sel = -1; DR.on = true; DR.yaw = 0; DR.pit = null; DR.zm = 1; DR.pan = [0, 0]; edTools(fp ? fp.land : null); ed.classList.toggle("sheet", !fp && MOB); edHour = fixedHour; if (night > 0.35) { fixedHour = 15.5; tick(); } EH = [JSON.stringify(DR.rec)]; EHi = 0; edUR(); toast(matchMedia('(pointer: coarse)').matches ? 'Drag outside the plot to turn · pinch to zoom · two fingers to move' : 'Drag outside the plot or right-drag to turn · scroll to zoom');
  edBack = { px, pz, yaw, pitch }; root.classList.add('editing'); ed.hidden = false; me.root.visible = false; edGrid(h); dreamPlace(h, DR.rec); edPanel(); first = true; }
let edHour = null, EH = [], EHi = -1;
// 28 Nov (Dev): undo / redo. A snapshot of the design after every finished change (build, remove, colour, roof, start again).
const edUR = () => { $('czEdU').disabled = EHi <= 0; $('czEdRd').disabled = EHi >= EH.length - 1; };
const edSnap = () => { if (!DR.on) return; const j = JSON.stringify(DR.rec); if (j === EH[EHi]) return; EH = EH.slice(0, EHi + 1); EH.push(j); if (EH.length > 60) EH.shift(); EHi = EH.length - 1; edUR(); };
const edGo = k => { const n = EHi + k; if (n < 0 || n >= EH.length) return; EHi = n; DR.rec = JSON.parse(EH[n]); DR.sel = -1; showGhost(null); edPanel(); redraw(); edUR(); };
$('czEdU').onclick = () => edGo(-1); $('czEdRd').onclick = () => edGo(1);
ed.addEventListener('pointerup', () => setTimeout(edSnap, 0)); ed.addEventListener('click', () => setTimeout(edSnap, 0));
addEventListener('keydown', e => { if (!DR.on || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return; e.preventDefault(); edGo(e.shiftKey ? 1 : -1); });
function closeEditor(save) { const h = DR.home;
  if (save && h && h.land && !DR.held) { DR.held = true; ed.hidden = true; showGhost(null); if (gridObj) gridObj.visible = false;   // 5 Dec: the build moment. Stay on the plot, the house rises, evening comes and the lights go on, then back to walking
    DR.build = { id: h.id, msg: 'Your house is ready' + (h.user ? ', @' + h.user : '') + ' 🏡' }; h.land.save(h, DR.rec); const onl = LAND.st === 'on'; if (onl) landBuild(h.land, h.id, DR.rec); dreamPlace(h, h.land.designs.get(h.id) || DR.rec);
    const y0 = DR.yaw, p0 = DR.pit == null ? dreamCam().pitch : DR.pit; tween(4600, u => { DR.yaw = y0 + u * 0.7; DR.pit = p0 + (0.62 - p0) * Math.min(1, u * 3); }); setTimeout(() => { DR.held = false; closeEditor(false); if (!onl) toast(h.land.savedMsg); }, 4800); return; }
  if (DR.held) return; DR.on = false; if (h && h.land === NCL && NCL.refit) NCL.refit(h); if (fixedHour !== edHour) { fixedHour = edHour; tick(); } ed.hidden = true; root.classList.remove('editing'); me.root.visible = true; showGhost(null); if (gridObj) { S3.remove(gridObj); gridObj = null; }
  if (save && h.land) { h.land.save(h, DR.rec); if (LAND.st === 'on') landBuild(h.land, h.id, DR.rec); else toast(h.land.savedMsg); }
  else if (save) { if (!DR.rec.t0) DR.rec.t0 = Date.now(); DR.saved = DR.rec; LS.set(dreamKey(h.user), DR.rec); const se = csess();
    if (se && String(se.user).toLowerCase() === h.user.toLowerCase()) capi({ action: 'dream', token: se.token, rec: DR.rec }).then(r => toast(r && r.ok ? 'Saved! Everyone can see your dream home now 🏡' : 'Saved on this phone · could not reach the server, try again later')).catch(() => toast('Saved on this phone · no internet right now'));
    else toast(se ? 'Saved on this phone · you are logged in as @' + se.user + ', not @' + h.user : 'Saved on this phone 🏡 Log in on our website so everyone can see it'); }
  dreamPlace(h, h.land ? h.land.designs.get(h.id) || null : DR.saved);
  if (edBack) { px = edBack.px; pz = edBack.pz; yaw = edBack.yaw; pitch = edBack.pitch; if (!walkFree(px, pz)) { const f = findFree(px, pz); px = f[0]; pz = f[1]; } } first = true; }
$('czEdSave').onclick = () => closeEditor(true); $('czEdX').onclick = () => closeEditor(false);
// 6 Dec (Dev: remove the houses devsinghbuilds made and the plots he took): give back every plot you hold (server land_leave), tap twice to be sure
$('czEdLeave').onclick = () => { const b = $('czEdLeave'); if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again: remove ALL my plots + homes'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Give back my plots'; }, 4000); return; }
  const se = landSess(); if (!se) { landLogin(); return; } b.disabled = true;
  capi({ action: 'land_leave', token: se.token }).then(r => { b.disabled = false; if (!r || !r.ok) { toast('Could not remove · ' + landErr(r)); return; } const me = String(se.user).toLowerCase();
    try { localStorage.removeItem('vin_nplot'); localStorage.removeItem('vin_ndream_' + me); Object.keys(localStorage).filter(k => k.startsWith('vin_ndream_' + me + '_')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    [FOR, RAN, NCL].forEach(A => (A.plots || []).forEach(p => { if (p.user && p.user.toLowerCase() === me && A.designs) { A.designs.delete(p.id); if (A.placed(p.id)) A.place({ id: p.id }, null); } }));
    closeEditor(false); toast('Done · your plots are free again'); landLoad(); }).catch(() => { b.disabled = false; toast('No internet right now, try again'); }); };
$('czEdReset').onclick = () => { DR.rec = DR.home && DR.home.land ? DR.home.land.def(DR.home) : dreamDefault(); DR.sel = -1; edPanel(); redraw(); };
$('czEdL').onclick = () => { DR.yaw += Math.PI / 2; }; $('czEdR').onclick = () => { DR.yaw -= Math.PI / 2; };
addEventListener('keydown', e => { if (!DR.on) return; if (e.key === 'Escape') closeEditor(false); if (e.key === 'q') $('czEdL').click(); if (e.key === 'e') $('czEdR').click(); }, true);
const dreamCam = () => { const h = DR.home, up = innerWidth < innerHeight, yaw = h.ry + Math.PI + DR.yaw;
  const dist = DR.zm * (innerWidth > innerHeight ? 23 : 32) * (MOB && up ? 1.05 : Math.max(1, 1.6 * innerHeight / innerWidth * (innerWidth > innerHeight ? 1 : 0.5))) * Math.pow(GN(h) * GS(h) / 9.2, 0.85);
  const off = MOB && up && ed.classList.contains('sheet') ? dist * 0.42 : 0;   // 30 Nov: with the Style sheet open on a phone, the plot moves up above it
  return { x: h.x + DR.pan[0] - Math.sin(yaw) * off, z: h.z + DR.pan[1] - Math.cos(yaw) * off, yaw, pitch: DR.pit != null ? DR.pit : innerWidth > innerHeight ? 1.0 : 1.15, dist }; };
$('czDream').onclick = () => { closeMenu(); openEditor(); };
edCss.textContent += '#czDream { width: 100%; min-height: 44px; margin: 10px 0 2px; border: 0; border-radius: 12px; background: var(--gold); box-shadow: 0 3px 0 var(--goldD); color: var(--ink); font: 800 14px/1.2 Poppins, system-ui, sans-serif; cursor: pointer; }';
const nearMyHome = () => meHome && canDream(meHome) && !driving && Math.hypot(meHome.x - px, meHome.z - pz) < 11;

// ---------- 6i. VINLAND FOREST (Dev, 28 Nov: the new land. Claim a plot and the trees there make way) ----------
// One big wild forest west of town (index.html VIN_FOREST, soft wobbly edge). Dirt trails wind through it; plots sit along the trails.
// A free plot is still full of trees (corner stakes + a little sign). Claim it and the trees fall away, leaving a lawn to build on.
// Near you: full trees (built with the nature squares). Further away: cheap tree tops, so the forest still looks thick to the horizon.
// Test link only. Claims are saved on this phone for now (online claims wait for Dev's OK, like Dream Home saving).
// 29 Nov (Dev): ONE free plot in total (forest or ranch, later the new city). The plot next door is kept for that person for HOLD days,
// so a second plot (bought later with coins) sits right beside the first. After that anyone can claim it.
const TESTERS = ['devsinghbuilds'], TESTER = () => TESTERS.includes(landMe() || '');   // TESTING ONLY (Dev, 5 Dec): may claim more than one free plot (the server lets them too)
const HOLD = 30, freePlot = () => (FOR.mine && FOR.mine()) || (RAN.mine && RAN.mine()) || (typeof NCL !== 'undefined' && NCL.mine && NCL.mine()) || null;
const nextDoor = (plots, p, ps) => { if (p.twin) return p.twin.user || p.twin.held ? null : p.twin; let best = null, bd = 1e9; plots.forEach(q => { if (q === p || q.user || q.held) return; let a = q.ry - p.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); const d = Math.hypot(q.x - p.x, q.z - p.z); if (Math.abs(a) < 0.5 && d < ps * 2.2 && d < bd) { bd = d; best = q; } }); return best; };
const holdOn = rec => rec && rec.next && rec.t && Date.now() - rec.t < HOLD * 864e5;
// 29 Nov (Dev OK'd): ONLINE LAND. Forest + Ranch Town claims and designs live on the server (social function: land, land_designs, land_claim,
// land_build). The server checks every rule (logged in, a citizen, one free plot, not taken, not kept for someone else); the page only shows.
// LAND.st: 'wait' (asking) · 'on' (online) · 'off' (server does not know land yet = old phone-only test mode) · 'net' (no internet: no claims).
// Everyone's claims come in one small list. Designs load per area when you go there, and are only drawn within ~260 m, so phones stay fast.
const LAND = { st: 'wait', rows: [], got: new Set(), t: 0 };
// 29 Nov (Dev): TEST MODE, add &dev to the test link. Your own sandbox on this phone: claim as many plots as you like, no build limits,
// nothing goes online (so the real one-plot rule and limits stay for everyone else).
const DEV = /[?&]dev\b/.test(location.search); if (DEV) LAND.st = 'off';
const landSess = csess;
const landMe = () => { if (DEV) return String(meName || 'tester').toLowerCase(); const s = LAND.st === 'on' ? landSess() : null; return String(s ? s.user : LAND.st === 'on' ? '' : meName || '').toLowerCase(); };
const nextList = (plots, p, ps) => p.twin ? [p.twin.id] : plots.filter(q => { if (q === p) return false; let a = q.ry - p.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < 0.5 && Math.hypot(q.x - p.x, q.z - p.z) < ps * 2.2; })
  .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).map(q => q.id);
const landArea = id => /^NC/.test(id) ? NCL : /^F/.test(id) ? FOR : /^R/.test(id) ? RAN : null;   // 5 Dec: NC = New City homes (online since the server update)
function landApply(rows) { LAND.rows = rows; [FOR, RAN, NCL].forEach(A => { if (!A.plots || !A.plots.length || !A.redoMany) return; const was = new Map(A.plots.map(p => [p.id, (p.user || '') + '|' + (p.held || '')]));
    A.plots.forEach(p => { delete p.user; delete p.held; delete p.heldUntil; }); A.claimed.length = 0;
    rows.forEach(([id, u, nx, until]) => { if (landArea(id) !== A) return; const p = A.byId(id); if (!p) return; p.user = u; A.claimed.push(p); });   // until: when the hold ends (5 Dec, server)
    A.plots.forEach(p => { if (p.held && p.user) delete p.held; });
    const ch = A.plots.filter(p => was.get(p.id) !== (p.user || '') + '|' + (p.held || ''));
    A.designs.forEach((rec, id) => { const p = A.byId(id); if (!p || !p.user) { A.designs.delete(id); if (A.placed(id)) A.place({ id }, null); } });   // a design only stays while its plot is claimed
    if (ch.length) A.redoMany(ch); }); }
function landLoad() { LAND.t = Date.now(); if (DEV) { LAND.st = 'off'; return; }
  capi({ action: 'land' }).then(r => { if (r && r.ok && Array.isArray(r.plots)) { LAND.st = 'on'; landApply(r.plots); landDesigns(true); } else if (LAND.st !== 'on') LAND.st = r && (r.error === 'bad request' || r.error === 'no session') ? 'off' : 'net'; })   // the server answers but does not know 'land' yet
    .catch(() => { if (LAND.st !== 'on') LAND.st = 'net'; }); }
// designs: once per area when you are near it (and again with each refresh), then drawn by distance in landTick
function landDesigns(again) { if (LAND.st !== 'on') return; if (again) LAND.got.clear(); [['F', FOR], ['R', RAN], ['N', NCL]].forEach(([k, A]) => { if (LAND.got.has(k) || !A.inside || !A.plots.length || !A.near(px, pz)) return; LAND.got.add(k);
  capi({ action: 'land_designs', area: k }).then(r => { if (!r || !r.ok || !r.designs) return; const ch = [];
    Object.entries(r.designs).forEach(([id, rec]) => { const p = A.byId(id); if (!p || !p.user || !rec || !Array.isArray(rec.b)) return;   // 6 Dec: old yard saves (v 2) are ignored, that designer is gone
    if (A === NCL) { const me = landMe(), u = String(p.user).toLowerCase(), loc = me === u ? LS.get('vin_ndream_' + u + '_' + id) || LS.get('vin_ndream_' + u) : null;   // 6 Dec eve (Dev again): on EVERY New City plot your own full save wins over the server's cut-down copy   // 6 Dec (Dev: "my house went away in a few seconds"): the server still keeps New City homes as 24 m and drops
      rec = me && loc && loc.plot === id && Array.isArray(loc.b) ? Object.assign({}, loc) : p.cut && rec.n !== 32 ? Object.assign({}, rec, { n: 32 }) : rec; if (rec.plot) { rec = Object.assign({}, rec); delete rec.plot; }
      if (!rec.hs && rec.t0) { const h = HSCODE[rec.t0 % 1000]; if (h) rec = Object.assign({}, rec, { hs: h }); } }   // the house style rides in the last 3 digits of t0 (the server drops hs)   // the style + garage; the owner sees their own full save from this phone, others the server copy on the right grid
    if (DR.on && DR.home && DR.home.id === id) return; const had = A.designs.has(id), old = JSON.stringify(A.designs.get(id) || null);
      if (old === JSON.stringify(rec)) return; A.designs.set(id, rec); if (A.placed(id)) A.place(A.target(p), rec); if (!had) ch.push(p); });
    if (ch.length) A.redoMany(ch); }).catch(() => LAND.got.delete(k)); }); }
// every 1.5 s: draw designs near you, take away far ones; refresh everyone's claims every 2 minutes while you are in the new land
function landTick() { if (window.VYARD) VYARD.night(night); [FOR, RAN, NCL].forEach(A => { if (!A.designs) return; let n = 0; A.designs.forEach((rec, id) => { const p = A.byId(id); if (!p) return; const d = Math.hypot(p.x - px, p.z - pz), on = A.placed(id);
    if (!on && d < 260 && n < 3) { n++; A.place(A.target(p), rec); } else if (on && d > 360 && !(DR.on && DR.home && DR.home.id === id)) A.place({ id }, null); }); });
  if (LAND.st === 'on') { landDesigns(false); if (Date.now() - LAND.t > 120e3 && (FOR.near(px, pz) || RAN.near(px, pz) || NCL.near(px, pz))) landLoad(); } else if (LAND.st === 'net' && Date.now() - LAND.t > 60e3) landLoad(); }
const landErr = r => r && r.msg ? r.msg : r && r.error === 'no session' ? 'Please log in again (Me tab on our website)' : r && r.error === 'not a citizen' ? 'Only citizens can claim land. Comment HOME on our latest reel first' : 'Could not reach the server, try again in a minute';
function landClaim(A, p, done) { const se = landSess(); if (!se) { landLogin(); return; } if (LAND.busy) return; LAND.busy = true; toast('Claiming ' + (p.where || 'plot ' + p.id) + '…');
  capi({ action: 'land_claim', token: se.token, plot: p.id }).then(r => { LAND.busy = false;
    if (r && r.ok) { const u = String(se.user).toLowerCase(); A.claim(p, u, r.next || null); LAND.rows.push([p.id, u, r.next || null]); done(); return; }
    if (r && (r.error === 'taken' || r.error === 'held' || r.error === 'have')) landLoad(); toast(landErr(r)); }).catch(() => { LAND.busy = false; toast('No internet right now, try again'); }); }
function landBuild(A, id, rec) { const se = landSess(); if (!se) { toast('Saved on this phone. Log in so everyone can see it'); return; }
  capi({ action: 'land_build', token: se.token, plot: id, rec }).then(r => toast(r && r.ok ? 'Saved! Everyone can see it now ' + (A === RAN ? '🐄' : A === NCL ? '🏡' : '🌲') : 'Saved on this phone · ' + landErr(r))).catch(() => toast('Saved on this phone · no internet right now')); }
function landLogin() { toast('Log in first (it takes a minute), then come back here to claim'); setTimeout(() => { try { window.open('../#me', '_blank'); } catch (e) {} }, 1400); }
const FO = window.VIN_FOREST, FOR = { plots: [], claimed: [], far: new Map(), falling: [] };
{
  const hsh = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const LAKE = [-2600, 2200, 260, Math.cos(0.4), Math.sin(0.4)];
  const lakeIn = (x, z, m) => { const dx = x - LAKE[0], dz = z - LAKE[1], u = dx * LAKE[3] + dz * LAKE[4], v = -dx * LAKE[4] + dz * LAKE[3]; return (u / (LAKE[2] + m)) ** 2 + (v / (LAKE[2] * 0.7 + m)) ** 2 < 1; };
  const HUB = FOR.hub = { x: -2750, z: 1700, r: 26 };
  const crs = pts => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
    for (let s = 0; s < n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } } out.push(pts[pts.length - 1].slice()); return out; };
  const TRAILS = [[[-1850, 675], [-2000, 800], [-2200, 960], [-2420, 1150], [-2600, 1420], [-2750, 1700]],   // the old country road in from town, now a forest trail to Forest Square
    [[-2750, 1700], [-2900, 1900], [-2930, 2150], [-2800, 2420], [-2550, 2470], [-2330, 2340], [-2220, 2150], [-2350, 1950], [-2550, 1820], [-2750, 1700]],   // round the lake: lakeside cabins
    [[-2750, 1700], [-2950, 1400], [-3050, 1050], [-3000, 700], [-2850, 400], [-2700, 100], [-2650, -200], [-2500, -450]],   // the long trail south
    [[-2420, 1150], [-2350, 850], [-2400, 550], [-2550, 300], [-2700, 100]], [[-3050, 1050], [-3250, 1150], [-3300, 1450], [-3200, 1800]],
    [[-2200, 960], [-2150, 600], [-2100, 250], [-2250, 0], [-2450, -150], [-2650, -200]], [[-3200, 1800], [-3150, 2150], [-2930, 2150]],   // (28 Nov) more trails, so the bigger plots still give lots of homes
    [[-2850, 400], [-3150, 300], [-3300, 0], [-3200, -350], [-2900, -500], [-2650, -200]], [[-2420, 1150], [-2150, 1350], [-2100, 1700], [-2220, 2150]], [[-3050, 1050], [-3300, 800], [-3330, 450], [-3150, 300]]].map(crs);
  FOR.trails = TRAILS;
  const SEG = new Map(), sc = 16, skey = (i, j) => i * 100003 + j;
  TRAILS.forEach(T2 => { for (let q = 0; q < T2.length - 1; q++) { const [x1, z1] = T2[q], [x2, z2] = T2[q + 1], s = [x1, z1, x2, z2];
    for (let i = Math.floor((Math.min(x1, x2) - 8) / sc); i <= Math.floor((Math.max(x1, x2) + 8) / sc); i++) for (let j = Math.floor((Math.min(z1, z2) - 8) / sc); j <= Math.floor((Math.max(z1, z2) + 8) / sc); j++) { const k = skey(i, j); (SEG.get(k) || SEG.set(k, []).get(k)).push(s); } } });
  const trailD = (x, z) => { let b = 99; for (const [x1, z1, x2, z2] of SEG.get(skey(Math.floor(x / sc), Math.floor(z / sc))) || []) { const ux = x2 - x1, uz = z2 - z1, L = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - x1) * ux + (z - z1) * uz) / L)); b = Math.min(b, Math.hypot(x1 + ux * t - x, z1 + uz * t - z)); } return b; };
  FOR.trailD = trailD;
  // plots: 16 x 16 m, along both sides of every trail, facing it
  const PS = FOR.PS = 30, PH2 = PS / 2;   // Dev, 28 Nov: "make it big for plots" (30 x 30 m, about 9 home plots)
  const toLocal = (p, x, z) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.ry), s = Math.sin(p.ry); return [dx * c - dz * s, dx * s + dz * c]; };
  const toWorld = (p, lx, lz) => { const c = Math.cos(p.ry), s = Math.sin(p.ry); return [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; };
  FOR.toLocal = toLocal; FOR.toWorld = toWorld;
  const inPlot = (p, x, z, m) => { const [lx, lz] = toLocal(p, x, z); return Math.abs(lx) < PH2 + m && Math.abs(lz) < PH2 + m; };
  FOR.inPlot = inPlot;
  TRAILS.forEach(T2 => { let acc = 14; for (let q = 1; q < T2.length - 1; q++) { acc += Math.hypot(T2[q][0] - T2[q - 1][0], T2[q][1] - T2[q - 1][1]); if (acc < PS + 8) continue; acc = 0;
    const [x, z] = T2[q], ax = T2[q + 1][0] - T2[q - 1][0], az = T2[q + 1][1] - T2[q - 1][1], L = Math.hypot(ax, az), nx = az / L, nz = -ax / L;
    for (const sd of [1, -1]) { const p = { x: x + nx * sd * (6 + PH2), z: z + nz * sd * (6 + PH2), ry: Math.atan2(-nx * sd, -nz * sd) };   // front (+z) faces the trail
      const pts = [[0, 0], [-PH2, -PH2], [PH2, -PH2], [-PH2, PH2], [PH2, PH2], [0, -PH2], [-PH2, 0], [PH2, 0]].map(([a, b]) => toWorld(p, a, b));
      if (pts.some(([a, b]) => FO.d(a, b) > 0.93 || lakeIn(a, b, 14)) || Math.hypot(p.x - HUB.x, p.z - HUB.z) < HUB.r + PH2 + 8) continue;
      if (pts.slice(1, 5).concat(pts.slice(5)).some(([a, b]) => trailD(a, b) < 4.2) || trailD(p.x, p.z) < 6 + PH2 - 0.5) continue;
      if (FOR.plots.some(o => Math.hypot(o.x - p.x, o.z - p.z) < PS * 1.3)) continue;
      p.id = 'F' + (FOR.plots.length + 1); p.sign = toWorld(p, -PH2 + 1.2, PH2 + 1.6); FOR.plots.push(p); } } });
  FOR.ps = PS; const PG = new Map(); FOR.plots.forEach(p => { const k = skey(Math.floor(p.x / 32), Math.floor(p.z / 32)); (PG.get(k) || PG.set(k, []).get(k)).push(p); });
  const plotsNear = (x, z) => { const out = [], i0 = Math.floor(x / 32), j0 = Math.floor(z / 32); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(PG.get(skey(i0 + i, j0 + j)) || [])); return out; };
  FOR.plotsNear = plotsNear;
  const mineRec = LS.get('vin_fplot'); if (mineRec && mineRec.id && mineRec.v === 2) { const p = FOR.plots.find(q => q.id === mineRec.id); if (p) { p.user = mineRec.user; FOR.claimed.push(p); } }
  // trees: one chance per 6.2 m cell; thinner near the edge so the forest fades out naturally
  const CT = 6.2, tcache = new Map();
  const treeAt = (i, j) => { const key = skey(i, j); if (tcache.has(key)) return tcache.get(key); if (tcache.size > 40000) tcache.clear();
    let t = null; const r1 = hsh(i, j, 1), x = (i + 0.15 + 0.7 * hsh(i, j, 2)) * CT, z = (j + 0.15 + 0.7 * hsh(i, j, 3)) * CT, d = FO.d(x, z);
    if ((d < 1 ? r1 < (d > 0.88 ? (1 - d) * 7 : 0.84) : d < 1.18 && r1 < 0.075 * (1.18 - d) / 0.18 && CZ.greenAt(x, z)) && trailD(x, z) > 5.2 && Math.hypot(x - HUB.x, z - HUB.z) > HUB.r + 3 && !lakeIn(x, z, 10) && !FOR.claimed.some(p => inPlot(p, x, z, 1.5))) {
      const r3 = hsh(i, j, 4); t = [x, z, r3 < 0.5 ? 0 : r3 < 0.82 ? 1 : 2, 0.95 + hsh(i, j, 5) * 0.65, hsh(i, j, 6) * 6.283, hsh(i, j, 8) * 3 | 0]; }
    tcache.set(key, t); return t; };
  FOR.treeAt = treeAt; FOR.CT = CT;
  const treesIn = (x0, z0, x1, z1, cb) => { for (let i = Math.floor(x0 / CT); i <= Math.floor(x1 / CT); i++) for (let j = Math.floor(z0 / CT); j <= Math.floor(z1 / CT); j++) { const t = treeAt(i, j); if (t && t[0] >= x0 && t[0] < x1 && t[1] >= z0 && t[1] < z1) cb(t); } };
  FOR.inside = (x, z) => FO.d(x, z) < 1.02;
  // forest homes (built with the Dream Home editor on a 30 x 30 grid)
  FOR.designs = new Map(); const SOLID = new Set(['oak', 'pine', 'tree', 'pond', 'campfire', 'wood']);
  const solidAt = (x, z) => { if (!FOR.designs.size) return false; for (const p of FOR.claimed) { const rec = FOR.designs.get(p.id); if (!rec || !inPlot(p, x, z, 0)) continue; const [lx, lz] = toLocal(p, x, z), i = Math.floor(lx + PH2), j = Math.floor(lz + PH2);
      if (rec.b.some(b => i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3])) return true; if (rec.fs !== 'none' && rec.f.some(f => f[0] === i && f[1] === j)) return true;
      return rec.g.some(g => (SOLID.has(g[0]) && g[1] === i && g[2] === j) || (g[0] === 'treehouse' && g[1] === i && g[2] === j) || (g[0] === 'hammock' && Math.abs(g[1] - i) === 1 && g[2] === j)); } return false; };
  FOR.tools = () => FTOOLS; FOR.title = '🌲 Your forest home'; FOR.savedMsg = 'Saved on this phone 🌲 Everyone sees it once online saving is on';
  FOR.target = p => ({ forest: true, land: FOR, id: p.id, x: p.x, z: p.z, ry: p.ry, gn: PS, gs: 1, user: p.user });
  FOR.fdefault = t => { const f = []; for (let i = 0; i < PS; i++) if (i !== PH2 - 1 && i !== PH2) f.push([i, PS - 1]);   // a log fence along the front, gate in the middle; a few old forest trees stay
    return { v: 1, n: PS, st: 'cabin', b: [[11, 11, 18, 17, 1]], r: 'gable', wc: '#a0703f', rc: '#4a3b30', dc: '#47684a', fs: 'log', f,
      g: [['oak', 3, 3], ['pine', 26, 4], ['pine', 23, 2], ['pine', 4, 23], ['oak', 25, 22], ['campfire', 21, 23], ['wood', 20, 15], ['flowers', 12, 21], ['flowers', 17, 21], ['lantern', 13, 26], ['bush', 9, 12], ['bush', 21, 12]] }; };
  FOR.def = t => FOR.fdefault(t);
  const dOn = new Map();
  const FBY = new Map(FOR.plots.map(p => [p.id, p])); FOR.byId = id => FBY.get(id) || null; FOR.placed = id => dOn.has(id); FOR.near = (x, z) => FO.d(x, z) < 1.25;
  FOR.place = (t, rec) => { const old = dOn.get(t.id); if (old) { S3.remove(old); old.traverse(o => o.geometry && !o.userData.keep && o.geometry.dispose()); dOn.delete(t.id); } if (!rec) return; const g = dreamMesh(rec); g.position.set(t.x, 0, t.z); g.rotation.y = t.ry; g.userData.birds = birds(g, t.id); S3.add(g); dOn.set(t.id, g); };
  // 28 Nov: a few birds live around every forest home (they circle, glide and flap; only animated when you are near)
  const BMAT = new T.MeshLambertMaterial({ color: '#3d3a40', side: T.DoubleSide }), BBODY = new T.BoxGeometry(0.14, 0.12, 0.4), BWING = new T.BufferGeometry();
  BWING.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.42, 0, 0.02], 3)); BWING.computeVertexNormals();
  function birds(g, id) { const out = []; let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 997;
    for (let q = 0; q < 3; q++) { const b = new T.Group(), body = new T.Mesh(BBODY, BMAT), wl = new T.Mesh(BWING, BMAT), wr = new T.Mesh(BWING, BMAT); wr.scale.x = -1; body.userData.keep = wl.userData.keep = wr.userData.keep = 1; b.add(body, wl, wr); b.visible = false;
      b.userData = { a: (h + q * 2.1) % 6.283, r: 5 + q * 2 + (h % 3), y: 7.5 + q * 1.3, sp: (0.35 + 0.1 * q) * (q % 2 ? -1 : 1), wl, wr, ph: q * 1.7 }; g.add(b); out.push(b); } return out; }
  FOR.birdT = 0;
  FOR.save = (t, rec) => { if (!rec.t0) rec.t0 = Date.now(); const had = FOR.designs.has(t.id); FOR.designs.set(t.id, rec); LS.set('vin_fdream_' + String(t.user || meName || '').toLowerCase(), Object.assign({ plot: t.id }, rec)); const p = FOR.plots.find(q => q.id === t.id); if (p && !had) redo(p); };
  forestFree = (x, z) => { if (FO.d(x, z) > 0.995 || lakeIn(x, z, 0) || solidAt(x, z)) return false; const i = Math.floor(x / CT), j = Math.floor(z / CT);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const t = treeAt(i + a, j + b); if (t && Math.hypot(t[0] - x, t[1] - z) < 0.42 * t[3]) return false; } return true; };
  // shapes (the nature recipes from 4b)
  const { box, ball, cone, cyl, disc, tri, emit } = CZ.shp;
  const GREENS = [[0x2c5f45, 0x336b4c, 0x3a7653, 0x41805a], [0x2f6640, 0x377247, 0x3f7d4e, 0x478856], [0x2a5a48, 0x316650, 0x387157, 0x3f7c5e]], LEAF = [0x4f8f3f, 0x5a9a44, 0x4a8a48];
  const near = [0, 1, 2].map(v => [
    (() => { const o = []; cyl(o, 0.22, 1.3, 0, 0, 0, 6, 0x5e4130); GREENS[v].forEach((c, q) => cone(o, 1.55 - q * 0.32, 1.7, 0, 1.0 + q * 0.95, 0, 7, c)); return o; })(),
    (() => { const o = []; cyl(o, 0.25, 2.0, 0, 0, 0, 6, 0x664632); ball(o, 1.75, 0.85, 0, 3.0, 0, LEAF[v], 0.08); ball(o, 1.05, 0.85, 1.0, 2.7, 0.5, LEAF[(v + 1) % 3], 0.08); return o; })(),
    (() => { const o = []; cyl(o, 0.36, 2.4, 0, 0, 0, 7, 0x5a3e2c); ball(o, 2.1, 0.8, 0, 3.6, 0, LEAF[v] - 0x080808, 0.08); ball(o, 1.4, 0.8, 1.4, 3.1, 0.3, LEAF[(v + 2) % 3], 0.08); ball(o, 1.3, 0.8, -1.2, 3.2, -0.6, LEAF[(v + 1) % 3], 0.08); return o; })()]);
  const far = [0, 1, 2].map(v => [(() => { const o = []; cone(o, 1.6, 4.8, 0, 0.9, 0, 5, GREENS[v][1]); return o; })(), (() => { const o = []; ball(o, 1.8, 0.85, 0, 3.0, 0, LEAF[v], 0); return o; })(), (() => { const o = []; ball(o, 2.4, 0.8, 0, 3.5, 0, LEAF[v] - 0x080808, 0); return o; })()]);
  FOR.nearShape = t => near[t[5]][t[2]];
  const bush = (() => { const o = []; ball(o, 0.75, 0.7, 0, 0.42, 0, 0x3f7f3e, 0.08); ball(o, 0.5, 0.75, 0.55, 0.32, 0.2, 0x4b8c42, 0.08); return o; })();
  const fern = (() => { const o = []; for (let q = 0; q < 5; q++) { const a = q * 1.256; const A = [Math.cos(a) * 0.75, 0.55, Math.sin(a) * 0.75], B = [Math.cos(a + 0.4) * 0.5, 0.25, Math.sin(a + 0.4) * 0.5]; tri(o, [0, 0, 0], A, B, 0x4f9a46); tri(o, [0, 0, 0], B, A, 0x4f9a46); } return o; })();
  const mush = (() => { const o = []; cyl(o, 0.05, 0.18, 0, 0, 0, 5, 0xf2e8d4); cone(o, 0.16, 0.12, 0, 0.16, 0, 6, 0xd5432f); return o; })();
  const stump = (() => { const o = []; cyl(o, 0.34, 0.38, 0, 0, 0, 7, 0x7a5638); disc(o, 0.3, 0, 0.385, 0, 0xd9b98a); return o; })();
  const rock = (() => { const o = []; ball(o, 0.55, 0.55, 0, 0.12, 0, 0x9a968e, 0.14); return o; })();
  const log = (() => { const o = []; const g = []; cyl(g, 0.28, 3.2, 0, 0, 0, 7, 0x7a5638); g.forEach(t => { const q = t.slice(); for (let j = 0; j < 9; j += 3) { const y = q[j + 1]; q[j + 1] = -q[j] + 0.28; q[j] = y - 1.6; } o.push(q); }); return o; })();
  // ground: dirt trails, Forest Square, lawns on claimed plots
  const DIRT = 0xb59a6c, DIRT2 = 0xa88d60;
  const flat4 = (put, ax, az, bx, bz, cx, cz, dx, dz, y, col) => { const r = col >> 16 & 255, g = col >> 8 & 255, b = col & 255; put(B_MAIN, ax, y, az, cx, y, cz, bx, y, bz, r, g, b, r, g, b, r, g, b, null); put(B_MAIN, ax, y, az, dx, y, dz, cx, y, cz, r, g, b, r, g, b, r, g, b, null); };
  function groundIn(ox, oz, put) {
    TRAILS.forEach(T2 => { for (let q = 0; q < T2.length - 1; q++) { const [x1, z1] = T2[q], [x2, z2] = T2[q + 1], mx = (x1 + x2) / 2, mz = (z1 + z2) / 2; if (mx < ox || mx >= ox + TILE || mz < oz || mz >= oz + TILE) continue;
      const L = Math.hypot(x2 - x1, z2 - z1) || 1, nx = (z2 - z1) / L * 2.3, nz = -(x2 - x1) / L * 2.3, ex = (x2 - x1) / L * 0.6, ez = (z2 - z1) / L * 0.6;
      flat4(put, x1 + nx - ex, z1 + nz - ez, x2 + nx + ex, z2 + nz + ez, x2 - nx + ex, z2 - nz + ez, x1 - nx - ex, z1 - nz - ez, 0.17, q % 7 ? DIRT : DIRT2); } });
    if (HUB.x + HUB.r > ox && HUB.x - HUB.r < ox + TILE && HUB.z + HUB.r > oz && HUB.z - HUB.r < oz + TILE) { const n = 24;
      for (let q = 0; q < n; q++) { const a0 = q / n * 6.283, a1 = (q + 1) / n * 6.283, r = HUB.r - 4; const c = DIRT >> 16 & 255, g = DIRT >> 8 & 255, b = DIRT & 255; put(B_MAIN, HUB.x, 0.18, HUB.z, HUB.x + Math.cos(a1) * r, 0.18, HUB.z + Math.sin(a1) * r, HUB.x + Math.cos(a0) * r, 0.18, HUB.z + Math.sin(a0) * r, c, g, b, c, g, b, c, g, b, null); } }
    FOR.claimed.forEach(p => { if (p.x < ox || p.x >= ox + TILE || p.z < oz || p.z >= oz + TILE) return; const c = [[-PH2, -PH2], [PH2, -PH2], [PH2, PH2], [-PH2, PH2]].map(([a, b]) => toWorld(p, a, b)); flat4(put, ...c[0], ...c[1], ...c[2], ...c[3], 0.19, 0x86b850);
      const f = [[-1.1, PH2], [1.1, PH2], [1.1, PH2 + 6], [-1.1, PH2 + 6]].map(([a, b]) => toWorld(p, a, b)); flat4(put, ...f[0], ...f[1], ...f[2], ...f[3], 0.18, DIRT); }); }   // a little dirt drive from the trail to the lawn
  // plot markers: free = 4 stakes with red ribbon tops + a sign; claimed = 4 white posts + sign
  function plotMarks(ox, oz, put) { FOR.plots.forEach(p => { if (p.x < ox || p.x >= ox + TILE || p.z < oz || p.z >= oz + TILE) return; const mine = FOR.claimed.includes(p), hold = !mine && p.held;
    [[-PH2, -PH2], [PH2, -PH2], [PH2, PH2], [-PH2, PH2]].forEach(([a, b]) => { const [x, z] = toWorld(p, a, b), o = []; cyl(o, 0.07, 0.9, 0, 0, 0, 4, mine ? 0xf2efe6 : 0x8a6440); box(o, 0.2, 0.16, 0.2, 0, 0.86, 0, mine ? 0xf2efe6 : hold ? 0xf2b630 : 0xd8432f); emit(put, o, x, z, 0, 1); });
    const o = []; cyl(o, 0.07, 1.25, 0, 0, 0, 5, 0x7a5638); box(o, 0.95, 0.55, 0.08, 0, 1.0, 0, mine ? 0xf6d27a : 0xe9dcc0); emit(put, o, p.sign[0], p.sign[1], p.ry, 1);
    if (mine && !FOR.designs.has(p.id)) for (let q = 0; q < 46; q++) { const e = q % 4, u = (hsh(q, 3, 7) - 0.5) * (PS - 1.4), w = PH2 - 0.5 - hsh(q, 4, 7) * 0.9, [lx, lz] = e === 0 ? [u, -w] : e === 1 ? [w, u] : e === 2 ? [-w, u] : [u, w]; if (e === 3 && Math.abs(lx) < 1.8) continue;   // a soft wild edge round the new lawn (not in front of the drive)
      const [x, z] = toWorld(p, lx, lz), r = hsh(q, 5, 7); emit(put, r < 0.45 ? fern : r < 0.75 ? bush : stump, x, z, r * 9, 0.7 + r * 0.4); } }); }
  function hubThings(ox, oz, put) { if (HUB.x < ox || HUB.x >= ox + TILE || HUB.z < oz || HUB.z >= oz + TILE) return; const o = [];
    for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283; ball(o, 0.32, 0.6, Math.cos(a) * 1.15, 0.1, Math.sin(a) * 1.15, 0x8f8a82, 0.1); }
    [0, 1.05, 2.1].forEach(a => { const c = Math.cos(a), s = Math.sin(a); box(o, 1.6 * Math.abs(c) + 0.22, 0.22, 1.6 * Math.abs(s) + 0.22, 0, 0.16, 0, 0x6b4a32); });
    cone(o, 0.55, 1.1, 0, 0.25, 0, 6, 0xffa23a); cone(o, 0.3, 0.8, 0.1, 0.3, 0.05, 5, 0xffd24a);
    [0, 1.57, 3.14, 4.71].forEach(a => { const g = []; log.forEach(t => { const q = t.slice(); for (let j = 0; j < 9; j += 3) { const x = q[j], z = q[j + 2]; q[j] = x * Math.cos(a + 1.57) - z * Math.sin(a + 1.57) + Math.cos(a) * 4.2; q[j + 2] = x * Math.sin(a + 1.57) + z * Math.cos(a + 1.57) + Math.sin(a) * 4.2; } g.push(q); }); o.push(...g); });
    cyl(o, 0.1, 2.2, 7.5, 0, -6, 5, 0x6b4a32); cyl(o, 0.1, 2.2, 9.5, 0, -6, 5, 0x6b4a32); box(o, 2.6, 1.3, 0.12, 8.5, 1.3, -6, 0xe9dcc0); cone(o, 1.8, 0.6, 8.5, 2.2, -6, 4, 0x8a5a3a);
    emit(put, o, HUB.x, HUB.z, 0, 1); }
  // near: everything; far: tree tops + ground only
  function fill(k, ox, oz, put, lod) { const x1 = ox + TILE, z1 = oz + TILE;
    let any = false; for (let a = 0; a <= 4 && !any; a++) for (let b = 0; b <= 4; b++) if (FO.d(ox + a * TILE / 4, oz + b * TILE / 4) < 1.2) { any = true; break; } if (!any) return false; FOR.ftiles.add(k);
    for (let x = ox; x < x1; x += 8) for (let z = oz; z < z1; z += 8) { const cx = x + 4, cz = z + 4, dc = FO.d(cx, cz); if (dc > 1.12 || lakeIn(cx, cz, 30)) continue;   // the forest floor (the map's painted sheet is see-through here, see index.html)
      const nn = Math.sin(cx * 0.013 + Math.sin(cz * 0.009) * 2) * Math.sin(cz * 0.011) * 0.5 + 0.5, fr = 74 + nn * 18, fg = 120 + nn * 22, fb = 58 + nn * 10;
      if (dc < 0.95) { flat4(put, x, z, x + 8, z, x + 8, z + 8, x, z + 8, 0.14, (fr | 0) << 16 | (fg | 0) << 8 | (fb | 0)); continue; }
      // 30 Nov (Dev: "natural formation"): at the edge the floor is laid in 2 m pieces with a wobbly outline and its colour fades into the meadow, no more 8 m steps
      for (let a = 0; a < 8; a += 2) for (let b = 0; b < 8; b += 2) { const sx = x + a + 1, sz = z + b + 1, dn = FO.d(sx, sz) + (Math.sin(sx * 0.21 + Math.sin(sz * 0.17) * 2) * Math.sin(sz * 0.19 + sx * 0.05) * 0.03 + Math.sin(sx * 0.9 + sz * 1.3) * 0.012);
        if (dn > 1.05) continue; const e = Math.max(0, Math.min(1, (dn - 0.95) / 0.1)), t = e * e * (3 - 2 * e) * 0.85;
        flat4(put, x + a, z + b, x + a + 2, z + b, x + a + 2, z + b + 2, x + a, z + b + 2, 0.14, (fr + (124 - fr) * t | 0) << 16 | (fg + (162 - fg) * t | 0) << 8 | (fb + (86 - fb) * t | 0)); } }
    let n = 0; treesIn(ox, oz, x1, z1, t => { n++; emit(put, (lod ? far : near)[t[5]][t[2]], t[0], t[1], t[4], t[3]); });
    groundIn(ox, oz, put);
    if (!lod) { plotMarks(ox, oz, put); hubThings(ox, oz, put);
      for (let i = Math.floor(ox / CT); i < Math.ceil(x1 / CT); i++) for (let j = Math.floor(oz / CT); j < Math.ceil(z1 / CT); j++) { const r = hsh(i, j, 9), x = (i + hsh(i, j, 10)) * CT, z = (j + hsh(i, j, 11)) * CT; const fd = FO.d(x, z); if (r > (fd > 0.97 ? 0.42 * (1.12 - fd) / 0.15 : 0.42) || fd > 1.12 || (fd > 1 && !CZ.greenAt(x, z)) || lakeIn(x, z, 4) || Math.hypot(x - HUB.x, z - HUB.z) < HUB.r - 3 || FOR.claimed.some(p => inPlot(p, x, z, 0.5))) continue;
        const td = trailD(x, z); if (td < 2.9) continue; emit(put, r < 0.2 ? bush : r < 0.36 ? fern : r < 0.39 ? rock : r < 0.41 ? mush : log, x, z, hsh(i, j, 12) * 6.283, 0.8 + hsh(i, j, 13) * 0.5); } }
    return n > 0; }
  FOR.fill = fill;
  // trees between the camera and you are cut away (a soft tube from the camera to you), so you never get lost behind a trunk
  const uP = { value: new T.Vector3() }, uC = { value: new T.Vector3() }, FMAT = MAT({ vertexColors: true }), base = FMAT.onBeforeCompile;
  FMAT.onBeforeCompile = sh => { base(sh); sh.uniforms.uP = uP; sh.uniforms.uC = uC;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform vec3 uP;\nuniform vec3 uC;\nvarying vec3 vWP;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec3 ab = uP - uC; float t = clamp(dot(vWP - uC, ab) / dot(ab, ab), 0.0, 1.0); if (t < 0.97 && vWP.y > 0.45 && distance(vWP, uC + ab * t) < 1.2 + 3.0 * t) discard; }'); };
  windify(FMAT); const FPLAIN = windify(MAT({ vertexColors: true })); FOR.ftiles = new Set(); FOR.mat = FPLAIN;
  CZ.natMat = k => FOR.ftiles.has(k) ? FPLAIN : null;
  FOR.cut = () => { uP.value.set(px, 1.6 + Math.max(0, footY - GND), pz); uC.value.copy(CAM.position);
    FOR.ftiles.forEach(k => { const m = natTiles.get(k); if (!m || !m.material) return; const x0 = kX(k) * TILE, z0 = kZ(k) * TILE, dx = Math.max(x0 - px, 0, px - x0 - TILE), dz = Math.max(z0 - pz, 0, pz - z0 - TILE), w = !DR.on && dx * dx + dz * dz < 900 ? FMAT : FPLAIN; if (m.material !== w) m.material = w; }); };
  const prevNature = CZ.nature; CZ.nature = (k, ox, oz, put) => { fill(k, ox, oz, put, 0); prevNature(k, ox, oz, put); };
  // far tree tops: their own squares, shown only where the full near square is not built yet
  const triMesh = (tris, ox, oz) => { const n = tris.length * 3, P = new Int16Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 3);
    tris.forEach((a, t) => { PA.set(a[4] - a[1], a[5] - a[2], a[6] - a[3]); PB.set(a[7] - a[1], a[8] - a[2], a[9] - a[3]); NA.crossVectors(PA, PB).normalize();
      for (let j = 0; j < 3; j++) { const d = (t * 3 + j) * 3; P[d] = Math.round((a[1 + j * 3] - ox) * 100); P[d + 1] = Math.round(a[2 + j * 3] * 100); P[d + 2] = Math.round((a[3 + j * 3] - oz) * 100); N[d] = NA.x * 127; N[d + 1] = NA.y * 127; N[d + 2] = NA.z * 127; C[d] = a[10]; C[d + 1] = a[11]; C[d + 2] = a[12]; } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3, true)); g.computeBoundingSphere();
    const m = new T.Mesh(g, FOR.mat); m.position.set(ox, 0, oz); m.scale.setScalar(0.01); m.matrixAutoUpdate = false; m.updateMatrix(); return m; };
  FOR.triMesh = triMesh;
  const FFAR = Math.max(FAR, 300);
  FOR.stream = (px, pz, all) => { let n = 0; const r = Math.ceil(FFAR / TILE) + 1, cx = Math.floor(px / TILE), cz = Math.floor(pz / TILE);
    if (FO.d(px, pz) > 1 + (FFAR + 200) / FO.a && !FOR.far.size) return;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = kOf(cx + i, cz + j); if (FOR.far.has(k)) continue; const x0 = (cx + i) * TILE, z0 = (cz + j) * TILE, d = Math.hypot(Math.max(x0 - px, 0, px - x0 - TILE), Math.max(z0 - pz, 0, pz - z0 - TILE)); if (d > FFAR) continue;
      if (!all && n++ >= 1) continue; const tris = []; FOR.far.set(k, fill(k, x0, z0, (...a) => tris.push(a), 1) && tris.length ? (() => { const m = triMesh(tris, x0, z0); m.receiveShadow = true; S3.add(m); return m; })() : null); }
    for (const [k, m] of FOR.far) { const d = Math.hypot(Math.max(kX(k) * TILE - px, 0, px - kX(k) * TILE - TILE), Math.max(kZ(k) * TILE - pz, 0, pz - kZ(k) * TILE - TILE));
      if (d > FFAR + 140) { if (m) { S3.remove(m); m.geometry.dispose(); } FOR.far.delete(k); continue; } if (m) m.visible = !natTiles.get(k); } };
  const redo = p => { const ks = new Set(); [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].forEach(([a, b]) => ks.add(tkey(p.x + a * (PH2 + 8), p.z + b * (PH2 + 8))));
    ks.forEach(k => { const m = natTiles.get(k); if (m) { S3.remove(m); m.geometry.dispose(); } natTiles.delete(k); buildNature(k); const f = FOR.far.get(k); if (f) { S3.remove(f); f.geometry.dispose(); } FOR.far.delete(k); }); FOR.stream(px, pz, true); };
  FOR.redoMany = ps => { const ks = new Set(); ps.forEach(p => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].forEach(([a, b]) => ks.add(tkey(p.x + a * (PH2 + 8), p.z + b * (PH2 + 8))))); tcache.clear();   // many plots at once (online list): only rebuild squares already drawn
    ks.forEach(k => { const m = natTiles.get(k); if (m) { S3.remove(m); m.geometry.dispose(); natTiles.delete(k); buildNature(k); } const f = FOR.far.get(k); if (f) { S3.remove(f); f.geometry.dispose(); } FOR.far.delete(k); }); FOR.stream(px, pz, true); };
  // claiming: the trees on the plot fall over one by one, puff, and are gone
  const puffMat = new T.MeshBasicMaterial({ color: 0xf4efe2, transparent: true, opacity: 0.85, depthWrite: false }), puffG = new T.IcosahedronGeometry(1, 0);
  FOR.claim = (p, user, nxId) => { if (FOR.claimed.includes(p)) return; const fall = []; treesIn(p.x - PH2 - 8, p.z - PH2 - 8, p.x + PH2 + 8, p.z + PH2 + 8, t => { if (inPlot(p, t[0], t[1], 1.5)) fall.push(t); });
    p.user = user; FOR.claimed.push(p); tcache.clear(); const nx = nxId !== undefined ? (nxId && FOR.byId(nxId)) || null : nextDoor(FOR.plots, p, PS); FOR.ps = PS; LS.set('vin_fplot', { id: p.id, user, t: Date.now(), v: 2, next: nx ? nx.id : null }); redo(p); if (nx) redo(nx);
    if ((meName && String(user).toLowerCase() === String(meName).toLowerCase())) CZ.sfx && CZ.sfx('fell', fall.length);
    fall.sort((a, b) => Math.hypot(a[0] - px, a[1] - pz) - Math.hypot(b[0] - px, b[1] - pz)).forEach((t, q) => { const tris = []; emit((...a) => tris.push(a), near[t[5]][t[2]], 0, 0, t[4], t[3]); const m = triMesh(tris, 0, 0); m.matrixAutoUpdate = true; m.position.set(t[0], 0, t[1]); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(t[0] - p.x, t[1] - p.z) + (hsh(q, 1, 2) - 0.5); m.castShadow = true; S3.add(m); FOR.falling.push({ m, t: -0.25 - q * 0.14, s: t[3], puff: null }); });
    return fall.length; };
  FOR.step = dt => { FOR.birdT += dt; const bt = FOR.birdT; dOn.forEach(g => { const near = !RM && Math.hypot(g.position.x - px, g.position.z - pz) < 90; (g.userData.birds || []).forEach(b => { b.visible = near; if (!near) return; const u = b.userData;
      u.a += u.sp * dt; const glide = Math.sin(bt * 0.6 + u.ph) > 0.3; b.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(bt * 0.9 + u.ph) * 0.6, Math.sin(u.a) * u.r); b.rotation.y = -u.a + (u.sp > 0 ? Math.PI : 0); b.rotation.z = (u.sp > 0 ? -0.25 : 0.25);
      const f = glide ? 0.15 : Math.sin(bt * 15 + u.ph) * 0.8; u.wl.rotation.z = f; u.wr.rotation.z = -f; }); }); for (let q = FOR.falling.length - 1; q >= 0; q--) { const f = FOR.falling[q]; f.t += dt; if (f.t < 0) continue;
    if (f.t < 0.75) { const k = f.t / 0.75; f.m.rotation.x = k * k * 1.5; }
    else if (!f.puff) { f.puff = new T.Group(); const s = f.s, a = f.m.rotation.y; for (let i = 0; i < 7; i++) { const b = new T.Mesh(puffG, puffMat.clone()); b.position.set(Math.sin(a) * (1.5 + i * 0.5) * s + (hsh(i, q, 3) - 0.5) * 1.6, 0.4 + hsh(i, q, 4) * 0.8, Math.cos(a) * (1.5 + i * 0.5) * s + (hsh(i, q, 5) - 0.5) * 1.6); b.scale.setScalar(0.3); f.puff.add(b); } f.puff.position.copy(f.m.position); S3.add(f.puff); }
    else { const k = (f.t - 0.75) / 0.45; f.m.scale.setScalar(0.01 * Math.max(0.001, 1 - k)); f.puff.children.forEach(b => { b.scale.setScalar(0.3 + k * 0.9); b.material.opacity = 0.85 * (1 - k); b.position.y += dt * 0.8; });
      if (k >= 1) { S3.remove(f.m); f.m.geometry.dispose(); S3.remove(f.puff); f.puff.children.forEach(b => b.material.dispose()); FOR.falling.splice(q, 1); } } } };
  FOR.reset = () => { const p = FOR.claimed.pop(); try { localStorage.removeItem('vin_fplot'); } catch (e) {} if (p) { const h = FOR.plots.find(q => q.held === p.user); delete p.user; tcache.clear(); redo(p); if (h) { delete h.held; redo(h); } } };
  FOR.mine = () => { const m = landMe(); return m ? FOR.claimed.find(p => p.user && p.user.toLowerCase() === m) || null : null; };
  FOR.plotHere = (x, z) => { let best = null, bd = 1e9; for (const p of plotsNear(x, z)) { const d = inPlot(p, x, z, 0) ? 0 : Math.hypot(p.sign[0] - x, p.sign[1] - z); if (d < 4.5 && d < bd) { bd = d; best = p; } } return best; };
  { const m = FOR.mine(), r = m ? LS.get('vin_fdream_' + String(m.user).toLowerCase()) : null; if (m && r && r.plot === m.id && Array.isArray(r.b)) { FOR.designs.set(m.id, r); FOR.place(FOR.target(m), r); } }
  console.log('cozy: forest', FOR.plots.length, 'plots');
  STOPS.push({ t: 'Forest', x: HUB.x, z: HUB.z + HUB.r - 6, raw: true }); renderBus();   // the bus list was drawn before the forest existed
}
function forestAct() { if (!FOR.inside(px, pz) || driving) return null; const p = FOR.plotHere(px, pz); if (!p) return null; const mine = FOR.mine();
  if (p.user) return mine === p || ((DEV || TESTER()) && p.user.toLowerCase() === landMe()) ? ['fplot', 'Build', FOR.designs.has(p.id) ? 'my forest home' : 'my forest home · ' + p.id, p] : ['look', 'Plot ' + p.id, "@" + p.user + "'s land", p];
  if (p.held && !DEV) return landMe() && p.held.toLowerCase() === landMe() ? ['fnext', 'Plot ' + p.id, 'next door · kept for you', p] : ['fheld', 'Plot ' + p.id, 'kept for @' + p.held, p];
  if (LAND.st === 'wait' || LAND.st === 'net') return ['lwait', 'Plot ' + p.id, LAND.st === 'wait' ? 'free · checking…' : 'free · no internet', p];
  if (LAND.st === 'on' && !landSess()) return ['lwho', 'Log in', 'to claim', p];
  if (!landMe()) return ['fwho', 'Claim', 'plot ' + p.id + ' · find your home first', p];
  const any = !DEV && !TESTER() && (mine || freePlot()); if (any) return ['fhave', 'Plot ' + p.id, 'free · you have ' + (any.addr || any.id), p];
  return ['claim', 'Claim', 'plot ' + p.id + ' · free', p]; }
function forestDo(kind, p) {
  if (kind === 'claim') { const go = n => { me.once('interact-right'); toast('Plot ' + p.id + ' is yours! 🌲 ' + (n ? 'The trees are making way…' : '')); setTimeout(() => toast('Your forest plot is ready. Tap Build to make your forest home 🪵'), 2600); };
    if (LAND.st === 'on') landClaim(FOR, p, () => go(1)); else go(FOR.claim(p, meName || landMe())); return true; }
  if (kind === 'lwho') { landLogin(); return true; }
  if (kind === 'lwait') { toast(LAND.st === 'net' ? 'No internet right now, so claims are paused' : 'Checking who owns what… one second'); if (LAND.st === 'net') landLoad(); return true; }
  if (kind === 'fwho') { openMenu(true); return true; }
  if (kind === 'fhave') { toast('One free plot each, in the forest or the ranches. Yours is ' + (freePlot().where || freePlot().id)); return true; }
  if (kind === 'fnext' || kind === 'rnext') { toast('Plot ' + p.id + ' is kept for you for ' + HOLD + ' days, so your second plot can be right next door 🤝'); return true; }
  if (kind === 'fheld' || kind === 'rheld') { toast('Plot ' + p.id + ' is kept for @' + p.held + ', it is next to their plot'); return true; }
  if (kind === 'fplot') { openEditor(FOR.target(p)); return true; }
  if (kind === 'look') { toast('This plot belongs to @' + p.user); return true; }
  return false; }

// ---------- 6j. VINLAND RANCHES (Dev, 29 Nov: the white area of his sketch, north of town, west of the river) ----------
// Open meadow with farm lanes, lone field trees and a tree-lined edge. Big 40 x 40 m plots along the lanes. Ranch Crossing (windmill, pump,
// hay, notice board) where the old country road meets the lanes. Claim a plot: the tall grass is cut, a lawn appears, then build your ranch.
// Test link only. Claims + designs are saved on this phone for now (online saving waits for Dev's OK).
const RA = window.VIN_RANCH, RAN = { plots: [], claimed: [], far: new Map(), fx: [] };
if (RA) {
  const hsh = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const crs = pts => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5));
    for (let s = 0; s < n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } } out.push(pts[pts.length - 1].slice()); return out; };
  // 29 Nov (Dev chose plan v2 from his own reference picture): a planned RANCH TOWN with streets and blocks (Town Square in the middle,
  // stables + shops beside it) and two small hamlets, Haybrook and Willow Bend. Every block = 4 plots (2 side-by-side pairs). The rest stays countryside.
  const { TG, TBW, TST, TP } = RA.block, TOWNS = RAN.towns = RA.towns.map(t => Object.assign({}, t));   // the plan lives in index.html (VIN_RANCH.towns) so the 3D map shows the same town
  TOWNS.forEach(t => { t.xa = t.x + (t.i0 - 0.5) * TP; t.xb = t.x + (t.i1 + 0.5) * TP; t.za = t.z + (t.j0 - 0.5) * TP; t.zb = t.z + (t.j1 + 0.5) * TP; });
  const blockAt = (t, i, j) => [t.x + i * TP - TBW / 2, t.z + j * TP - TBW / 2];   // a block's north-west corner
  const inTown = (x, z, m = 0) => TOWNS.find(t => x > t.xa - m && x < t.xb + m && z > t.za - m && z < t.zb + m) || null; RAN.townAt = (x, z) => inTown(x, z, 4);
  const SVC = []; TOWNS.forEach(t => Object.entries(t.svc).forEach(([k, kind]) => { const [i, j] = k.split(',').map(Number), [bx, bz] = blockAt(t, i, j); SVC.push({ t, kind, x: bx + TBW / 2, z: bz + TBW / 2 }); }));
  TOWNS.forEach(t => { t.paved = true; });   // 30 Nov: the Countryside (index.html VIN_RANCH): 6 towns, farm lanes, fields, woods, bridges
  const RT = TOWNS[0];
  const HUB = RAN.hub = { x: RT.x, z: RT.z, r: 41 };   // the first town's square
  const LANES = [], LW = [], LPAVE = [], lane = (pts, w, pave) => { LANES.push(crs(pts)); LW.push(w); LPAVE.push(!!pave); };
  (RA.lanes || []).forEach(([pts, w, , pv]) => lane(pts, w, pv));   // the country lanes (gentle bends, smoothed into curves)
  TOWNS.forEach(t => { const w = t.paved ? 4.6 : 3.4, e = TST / 2;
    for (let k = t.j0; k <= t.j1 + 1; k++) { const z = t.z + (k - 0.5) * TP; lane([[t.xa - e, z], [t.xb + e, z]], w, t.paved); }
    for (let k = t.i0; k <= t.i1 + 1; k++) { const x = t.x + (k - 0.5) * TP; lane([[x, t.za - e], [x, t.zb + e]], w, t.paved); } });
  RAN.lanes = LANES;
  const SEG = new Map(), sc = 16, skey = (i, j) => i * 100003 + j;
  LANES.forEach((L2, li) => { for (let q = 0; q < L2.length - 1; q++) { const [x1, z1] = L2[q], [x2, z2] = L2[q + 1], s = [x1, z1, x2, z2, LW[li]];
    for (let i = Math.floor((Math.min(x1, x2) - 8) / sc); i <= Math.floor((Math.max(x1, x2) + 8) / sc); i++) for (let j = Math.floor((Math.min(z1, z2) - 8) / sc); j <= Math.floor((Math.max(z1, z2) + 8) / sc); j++) { const k = skey(i, j); (SEG.get(k) || SEG.set(k, []).get(k)).push(s); } } });
  const laneD = (x, z) => { let b = 99; for (const [x1, z1, x2, z2, w] of SEG.get(skey(Math.floor(x / sc), Math.floor(z / sc))) || []) { const ux = x2 - x1, uz = z2 - z1, L = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((x - x1) * ux + (z - z1) * uz) / L)); b = Math.min(b, Math.hypot(x1 + ux * t - x, z1 + uz * t - z) - w); } return b; };
  RAN.laneD = laneD;
  const PS = RAN.PS = 40, PH2 = PS / 2;
  const toLocal = (p, x, z) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.ry), s = Math.sin(p.ry); return [dx * c - dz * s, dx * s + dz * c]; };
  const toWorld = (p, lx, lz) => { const c = Math.cos(p.ry), s = Math.sin(p.ry); return [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; };
  const inPlot = (p, x, z, m) => { const [lx, lz] = toLocal(p, x, z); return Math.abs(lx) < PH2 + m && Math.abs(lz) < PH2 + m; }; RAN.inPlot = inPlot;
  // plots: each block has a north row facing the street above and a south row facing the street below; the two plots in a row are twins
  // 1 Dec: a town opens its centre first and grows street by street inside its limit (t.lim). Ids and house numbers come from the block's place in the
  // limit, so a plot keeps its id and address when new streets open round it.
  let IDB = 0; TOWNS.forEach(t => { const lm = t.lim || t; t.idb = IDB; t.lc = lm.i1 - lm.i0 + 1; IDB += t.lc * (lm.j1 - lm.j0 + 1) * 4; });
  TOWNS.forEach(t => { const lm = t.lim || t; for (let j = t.j0; j <= t.j1; j++) for (let i = t.i0; i <= t.i1; i++) { if (t.svc[i + ',' + j]) continue; const [bx, bz] = blockAt(t, i, j);
    if ([[bx, bz], [bx + TBW, bz], [bx, bz + TBW], [bx + TBW, bz + TBW]].some(([a, b]) => RA.d(a, b) > 0.95)) continue;
    for (let v = 0; v < 2; v++) { const row = [0, 1].map(u => ({ x: bx + PH2 + u * (PS + TG), z: bz + PH2 + v * (PS + TG), ry: v ? 0 : Math.PI, town: t, st: j + v, col: (i - lm.i0) * 2 + u,
        id: 'RC' + (t.idb + ((j - lm.j0) * t.lc + (i - lm.i0)) * 4 + v * 2 + u + 1) }));
      row[0].twin = row[1]; row[1].twin = row[0]; row.forEach(p => { p.sign = toWorld(p, -PH2 + 1.4, PH2 + 1.8); RAN.plots.push(p); }); } } });
  let FID = IDB; (RA.farms || []).forEach(f => { const p = { x: f.x, z: f.z, ry: f.ry, farm: true, addr: 'Farm ' + f.n + ', ' + f.road }; p.where = p.addr; p.id = 'RC' + (++FID); p.sign = toWorld(p, -PH2 + 1.4, PH2 + 1.8); RAN.plots.push(p); });   // farm plots along the lanes
  // addresses: numbered along each street from west to east, odd numbers on the north side, even on the south side
  RAN.plots.forEach(p => { if (!p.town) return; const t = p.town; p.addr = (p.ry === 0 ? 2 * p.col + 1 : 2 * p.col + 2) + ' ' + t.ew[p.st - (t.lim || t).j0]; p.where = p.addr + ', ' + t.name; });
  RAN.ps = PS; const PG = new Map(); RAN.plots.forEach(p => { const k = skey(Math.floor(p.x / 48), Math.floor(p.z / 48)); (PG.get(k) || PG.set(k, []).get(k)).push(p); });
  const plotsNear = (x, z) => { const out = [], i0 = Math.floor(x / 48), j0 = Math.floor(z / 48); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(PG.get(skey(i0 + i, j0 + j)) || [])); return out; };
  const anyPlot = (x, z, m) => plotsNear(x, z).some(p => inPlot(p, x, z, m));
  const mineRec = LS.get('vin_rplot'); if (mineRec && mineRec.id && mineRec.v === 4) {   // v4 = the Countryside (30 Nov), older test claims reset
  const p = RAN.plots.find(q => q.id === mineRec.id); if (p) { p.user = mineRec.user; RAN.claimed.push(p); } }
  // trees: lone field trees in the meadow, a soft tree line round the edge, never on a lane or a plot
  const FLD = RA.fields || [], FGR = new Map(); FLD.forEach(f => { const c = Math.cos(f.ry), sn = Math.sin(f.ry); f.c = c; f.s = sn; for (let i = Math.floor((f.x - f.r) / 64); i <= Math.floor((f.x + f.r) / 64); i++) for (let j = Math.floor((f.z - f.r) / 64); j <= Math.floor((f.z + f.r) / 64); j++) { const k = skey(i, j); (FGR.get(k) || FGR.set(k, []).get(k)).push(f); } });
  const fLocal = (f, x, z) => { const dx = x - f.x, dz = z - f.z; return [dx * f.c - dz * f.s, dx * f.s + dz * f.c]; };
  const fieldAt = (x, z, m) => { for (const f of FGR.get(skey(Math.floor(x / 64), Math.floor(z / 64))) || []) { const [a, b] = fLocal(f, x, z); if (Math.abs(a) < f.w / 2 + m && Math.abs(b) < f.d / 2 + m) return f; } return null; };
  const WOODS = RA.woods || [], inWood = (x, z) => WOODS.some(([a, b, r]) => { const d = Math.hypot(a - x, b - z) / r; return d < 1 + 0.18 * Math.sin(Math.atan2(z - b, x - a) * 5 + a); });
  const CT = 9, tcache = new Map();
  const treeAt = (i, j) => { const key = skey(i, j); if (tcache.has(key)) return tcache.get(key); if (tcache.size > 30000) tcache.clear();
    let t = null; const x = (i + 0.2 + 0.6 * hsh(i, j, 2)) * CT, z = (j + 0.2 + 0.6 * hsh(i, j, 3)) * CT, d = RA.d(x, z), r1 = hsh(i, j, 1);
    const fin = d < 1.02 && fieldAt(x, z, 3.5), edge = fin && !fieldAt(x, z, -1), wood = d < 0.95 && inWood(x, z);
    if (d < 1.02 && r1 < (d > 0.9 ? Math.min(0.75, (d - 0.9) * 7) : wood ? 0.5 : edge ? 0.07 : fin ? 0 : 0.004) && laneD(x, z) > 4 && !inTown(x, z, 8) && !anyPlot(x, z, 2)) { const r3 = hsh(i, j, 4); t = [x, z, r3 < 0.25 ? 0 : r3 < 0.7 ? 1 : 2, 0.9 + hsh(i, j, 5) * 0.6, hsh(i, j, 6) * 6.283, hsh(i, j, 8) * 3 | 0]; }
    tcache.set(key, t); return t; };
  const treesIn = (x0, z0, x1, z1, cb) => { for (let i = Math.floor(x0 / CT); i <= Math.floor(x1 / CT); i++) for (let j = Math.floor(z0 / CT); j <= Math.floor(z1 / CT); j++) { const t = treeAt(i, j); if (t && t[0] >= x0 && t[0] < x1 && t[1] >= z0 && t[1] < z1) cb(t); } };
  RAN.inside = (x, z) => RA.d(x, z) < 1.0;
  // ranch homes: the Dream Home editor on a 40 x 40 grid
  RAN.designs = new Map(); const SOLID = new Set(['oak', 'pine', 'tree', 'apple', 'pond', 'trough', 'hay', 'scarecrow']);
  const solidAt = (x, z) => { if (!RAN.designs.size) return false; for (const p of RAN.claimed) { const rec = RAN.designs.get(p.id); if (!rec || !inPlot(p, x, z, 0)) continue; const [lx, lz] = toLocal(p, x, z), i = Math.floor(lx + PH2), j = Math.floor(lz + PH2);
      if (rec.b.some(b => i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3])) return true; if (rec.fs !== 'none' && rec.f.some(f => f[0] === i && f[1] === j)) return true;
      return rec.g.some(g => (SOLID.has(g[0]) && g[1] === i && g[2] === j) || ((g[0] === 'barn' || g[0] === 'silo' || g[0] === 'windmill') && covers(g, i, j))); } return false; };
  RAN.target = p => ({ ranch: true, land: RAN, id: p.id, x: p.x, z: p.z, ry: p.ry, gn: PS, gs: 1, user: p.user });
  RAN.def = t => { const f = [], N = PS; for (let i = 0; i < N; i++) if (i !== PH2 - 1 && i !== PH2) f.push([i, N - 1]);   // white wood fence along the front, gate in the middle
    for (let i = 24; i <= 37; i++) f.push([i, 22], [i, 33]); for (let j = 23; j <= 32; j++) f.push([37, j]); for (let j = 23; j <= 32; j++) if (j !== 27 && j !== 28) f.push([24, j]);   // the paddock
    const g = [['barn', 30, 10], ['silo', 36, 6], ['cow', 28, 26], ['cow', 32, 29], ['sheep', 29, 30], ['sheep', 34, 25], ['sheep', 33, 27], ['horse', 27, 31], ['pig', 26, 24], ['pig', 28, 23], ['trough', 35, 31], ['hay', 25, 18], ['hay', 26, 18], ['hay', 25, 19], ['chicken', 10, 26], ['chicken', 11, 27], ['chicken', 9, 28],
      ['apple', 4, 30], ['apple', 4, 35], ['apple', 8, 33], ['scarecrow', 9, 6], ['windmill', 4, 18], ['flowers', 13, 25], ['flowers', 18, 25]];
    for (let i = 3; i <= 18; i++) for (let j = 2; j <= 5; j++) if (i !== 9 || j !== 6) g.push([i < 11 ? 'wheat' : 'corn', i, j]); for (let i = 12; i <= 18; i++) for (let j = 7; j <= 8; j++) g.push(['veg', i, j]);
    return { v: 1, n: N, st: 'farm', b: [[12, 13, 20, 19, 2, 0]], r: 'gable', wc: '#f3eee2', rc: '#5b5f66', dc: '#b5452f', fs: 'white', f, g }; };
  RAN.tools = () => RTOOLS; RAN.title = '🌾 Your country home'; RAN.savedMsg = 'Saved on this phone 🐄 Everyone sees it once online saving is on';
  // 29 Nov (Dev: "make animals look animal, not cardboard"): real animated farm animals. Quaternius farm pack (CC0), slimmed to Idle + WalkSlow.
  // Each one stands where it was placed, grazes (Idle), now and then ambles a few steps round its spot, and never leaves the plot.
  const ASIZE = { cow: 1.45, horse: 1.7, sheep: 0.85, pig: 0.8 }, AMAX = 24, herds = new Set(), aMats = new Map();
  const aMat = m => { if (!aMats.has(m)) { const c = m.color.clone(); if (c.r > 0.5 && c.g > 0.5 && c.b > 0.5) c.multiplyScalar(1.25);   // lift the cow / sheep white a little, it read grey
      aMats.set(m, PH ? new T.MeshLambertMaterial({ color: c, skinning: true }) : new T.MeshStandardMaterial({ color: c, skinning: true, roughness: 0.9, metalness: 0, flatShading: true })); } return aMats.get(m); };
  const aClone = src => { const r = src.scene.clone(true), bones = {}; r.traverse(o => { if (o.isBone) bones[o.name] = o; });
    r.traverse(o => { if (!o.isSkinnedMesh) return; const sk = new T.Skeleton(o.skeleton.bones.map(b => bones[b.name]), o.skeleton.boneInverses); o.bind(sk, o.bindMatrix); o.material = Array.isArray(o.material) ? o.material.map(aMat) : aMat(o.material); o.geometry.userData.keep = 1; o.userData.keep = 1; o.castShadow = !PH; o.receiveShadow = false; });
    r.traverse(o => { o.userData.keep = 1; if (o.geometry) o.geometry.userData.keep = 1; }); return r; };
  const herd = (g, rec) => { herds.forEach(h => { if (!h.g.parent) herds.delete(h); }); if (!FARMA) return; const H2 = (rec.n || PS) / 2, list = []; let n = 0;
    const fen = new Set(rec.fs === 'none' ? [] : rec.f.map(f => f[0] + ',' + f[1])), big = rec.g.filter(q => EBIG[q[0]] || SOLID.has(q[0]));   // animals never walk through a fence, the house, the barn or a tree
    const wall = (x, z) => { const i = Math.floor(x + H2), j = Math.floor(z + H2); return fen.has(i + ',' + j) || rec.b.some(b => i >= b[0] && i <= b[2] && j >= b[1] && j <= b[3]) || big.some(q => EBIG[q[0]] ? covers(q, i, j) : q[1] === i && q[2] === j); };
    const clear = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n2 = Math.ceil(L / 0.3); for (let q = 1; q <= n2; q++) if (wall(x0 + (x1 - x0) * q / n2, z0 + (z1 - z0) * q / n2)) return false; return true; };
    rec.g.forEach(([t, i, j]) => { const src = FARMA[t]; if (!src) return; const r = aClone(src), k = ASIZE[t] / src.h; r.scale.setScalar(k);
      const hx = -H2 + i + 0.5, hz = -H2 + j + 0.5, h = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1; r.position.set(hx, 0.2 - src.y0 * k, hz); r.rotation.y = h * 6.283;
      if (PH) { const b = new T.Mesh(blobG, blobM); b.rotation.x = -Math.PI / 2; b.position.y = (0.03 + src.y0 * k) / k; b.scale.setScalar(src.len / 0.6 * 0.9); r.add(b); b.userData.keep = 1; }
      g.add(r); const mixer = new T.AnimationMixer(r), idle = mixer.clipAction(src.idle), walk = mixer.clipAction(src.walk); idle.play(); idle.time = h * src.idle.duration; mixer.update(0);
      list.push({ r, mixer, idle, walk, hx, hz, clear, tx: hx, tz: hz, wait: 2 + h * 6, walking: false, live: n++ < AMAX, sp: t === 'horse' ? 0.9 : t === 'cow' ? 0.55 : 0.5, lim: H2 - 1.2 }); });
    if (list.length) herds.add({ g, list }); };
  RAN.animals = () => { const out = [], v = new T.Vector3(); herds.forEach(h => h.list.forEach(a => { a.r.getWorldPosition(v); out.push([Math.round(v.x * 10) / 10, Math.round(v.z * 10) / 10, a.walking ? 'walk' : 'idle']); })); return out; };
  const herdStep = dt => { herds.forEach(h => { if (!h.g.parent) { herds.delete(h); return; } const wp = h.g.parent === S3 ? h.g.position : null; if (wp && (RM || Math.hypot(wp.x - px, wp.z - pz) > 80)) return;
    h.list.forEach(a => { if (!a.live) return; a.mixer.update(dt);
      if (!a.walking) { a.wait -= dt; if (a.wait > 0) return; let ok = false; for (let q = 0; q < 4 && !ok; q++) { const ang = Math.random() * 6.283, d = 0.8 + Math.random() * 1.8; a.tx = Math.max(-a.lim, Math.min(a.lim, a.hx + Math.cos(ang) * d)); a.tz = Math.max(-a.lim, Math.min(a.lim, a.hz + Math.sin(ang) * d)); ok = a.clear(a.r.position.x, a.r.position.z, a.tx, a.tz); }
        if (!ok) { a.wait = 2 + Math.random() * 4; return; } a.walking = true; a.walk.reset().fadeIn(0.35).play(); a.idle.fadeOut(0.35); return; }
      const dx = a.tx - a.r.position.x, dz = a.tz - a.r.position.z, L = Math.hypot(dx, dz);
      if (L < 0.08) { a.walking = false; a.wait = 3 + Math.random() * 7; a.idle.reset().fadeIn(0.5).play(); a.walk.fadeOut(0.5); return; }
      const want = Math.atan2(dx, dz); let d = want - a.r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.r.rotation.y += d * Math.min(1, dt * 3);
      if (Math.abs(d) < 0.6) { const s = Math.min(L, a.sp * dt); a.r.position.x += dx / L * s; a.r.position.z += dz / L * s; } }); }); };
  Promise.all(['cow', 'horse', 'sheep', 'pig'].map(n => afterStart(6000).then(() => loadGLB('kenney/animals/' + n + '.gltf.json')).then(src => { const idle = src.animations.find(c => c.name === 'Idle'), walk = src.animations.find(c => c.name === 'WalkSlow');
      if (idle) { const mx = new T.AnimationMixer(src.scene); mx.clipAction(idle).play(); mx.update(0.01); } src.scene.updateMatrixWorld(true);   // measure the real posed body (the sheep's rest pose is folded up)
      const lo = new T.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new T.Vector3(); src.scene.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i); o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); lo.min(v); hi.max(v); } });
      const h = hi.y - lo.y; return [n, { scene: src.scene, h, y0: lo.y, len: (hi.z - lo.z) * ASIZE[n] / h, idle, walk }]; })))
    .then(a => { FARMA = Object.fromEntries(a.filter(([, v]) => v.idle && v.walk)); RAN.designs.forEach((rec, id) => { const p = RAN.byId(id); if (p && RAN.placed(id)) RAN.place(RAN.target(p), rec); });
      if (DR.on && DR.home && DR.home.land === RAN) dreamPlace(DR.home, DR.rec);
      SVC.filter(v => v.kind === 'stables').forEach(v => { const sg = new T.Group(); sg.position.set(v.x, 0, v.z + 12); S3.add(sg); herd(sg, { n: 30, g: [['horse', 9, 12], ['horse', 16, 17], ['horse', 21, 11]], b: [], f: [], fs: 'none' }); }); console.log('cozy: farm animals', Object.keys(FARMA).join(' ')); }).catch(e => console.warn('cozy: farm animals failed, keeping the simple ones', e));
  const dOn = new Map();
  const RBY = new Map(RAN.plots.map(p => [p.id, p])); RAN.byId = id => RBY.get(id) || null; RAN.placed = id => dOn.has(id); RAN.near = (x, z) => RA.d(x, z) < 1.25;
  RAN.place = (t, rec) => { const old = dOn.get(t.id); if (old) { S3.remove(old); old.traverse(o => o.geometry && !o.userData.keep && o.geometry.dispose()); dOn.delete(t.id); } if (!rec) return; const g = dreamMesh(rec); g.position.set(t.x, 0, t.z); g.rotation.y = t.ry; S3.add(g); dOn.set(t.id, g); edPlaced(t, g); herd(g, rec); };
  RAN.save = (t, rec) => { if (!rec.t0) rec.t0 = Date.now(); const had = RAN.designs.has(t.id); RAN.designs.set(t.id, rec); LS.set('vin_rdream_' + String(t.user || meName || '').toLowerCase(), Object.assign({ plot: t.id }, rec)); const p = RAN.plots.find(q => q.id === t.id); if (p && !had) redo(p); };
  ranchFree = (x, z) => { if (RA.d(x, z) > 0.995 || solidAt(x, z)) return false; const i = Math.floor(x / CT), j = Math.floor(z / CT);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const t = treeAt(i + a, j + b); if (t && Math.hypot(t[0] - x, t[1] - z) < 0.45 * t[3]) return false; } if (RAN.solidB(x, z)) return false; return true; };
  const { box, ball, cone, cyl, disc, tri, emit } = CZ.shp;
  const LEAF = [0x5a9a44, 0x4f8f3f, 0x64a24a];
  const near = [0, 1, 2].map(v => [
    (() => { const o = []; cyl(o, 0.22, 1.3, 0, 0, 0, 6, 0x5e4130); [0x356e47, 0x3c7a4e, 0x438456].forEach((c, q) => cone(o, 1.5 - q * 0.34, 1.7, 0, 1.0 + q * 0.95, 0, 7, c)); return o; })(),
    (() => { const o = []; cyl(o, 0.3, 2.2, 0, 0, 0, 6, 0x664632); ball(o, 2.2, 0.8, 0, 3.4, 0, LEAF[v], 0.08); ball(o, 1.4, 0.8, 1.3, 3.0, 0.5, LEAF[(v + 1) % 3], 0.08); return o; })(),
    (() => { const o = []; cyl(o, 0.42, 2.6, 0, 0, 0, 7, 0x5a3e2c); ball(o, 2.8, 0.75, 0, 4.0, 0, LEAF[v] - 0x080808, 0.08); ball(o, 1.8, 0.75, 1.8, 3.5, 0.3, LEAF[(v + 2) % 3], 0.08); ball(o, 1.6, 0.75, -1.6, 3.6, -0.6, LEAF[(v + 1) % 3], 0.08); return o; })()]);
  const far = [0, 1, 2].map(v => [(() => { const o = []; cone(o, 1.6, 4.8, 0, 0.9, 0, 5, 0x3c7a4e); return o; })(), (() => { const o = []; ball(o, 2.2, 0.8, 0, 3.4, 0, LEAF[v], 0); return o; })(), (() => { const o = []; ball(o, 2.8, 0.75, 0, 4.0, 0, LEAF[v] - 0x080808, 0); return o; })()]);
  const tuft = (() => { const o = []; for (let q = 0; q < 4; q++) { const a = q * 1.57 + 0.3, A = [Math.cos(a) * 0.35, 0.75, Math.sin(a) * 0.35], B = [Math.cos(a + 0.6) * 0.25, 0, Math.sin(a + 0.6) * 0.25], C = [Math.cos(a - 0.6) * 0.25, 0, Math.sin(a - 0.6) * 0.25]; tri(o, B, A, C, 0x8fb85a); tri(o, C, A, B, 0x8fb85a); } return o; })();
  const flower = (() => { const o = []; cyl(o, 0.02, 0.32, 0, 0, 0, 3, 0x4f8a42); box(o, 0.14, 0.08, 0.14, 0, 0.32, 0, 0xf2d35e); return o; })(), flower2 = (() => { const o = []; cyl(o, 0.02, 0.28, 0, 0, 0, 3, 0x4f8a42); box(o, 0.13, 0.08, 0.13, 0, 0.28, 0, 0xf4f0ea); return o; })();
  const bale = (() => { const o = []; cyl(o, 0.75, 1.1, 0, 0, 0, 10, 0xd9b45a); return o; })();
  const hedgeB = (() => { const o = []; ball(o, 1.3, 0.75, 0, 0.8, 0, 0x5a8f44, 0.1); ball(o, 0.9, 0.8, 0.9, 0.7, 0.3, 0x6a9e4c, 0.1); return o; })();
  const DIRT = 0xb8a070, DIRT2 = 0xae9566, MEAD = c => c;
  const flat4 = (put, ax, az, bx, bz, cx, cz, dx, dz, y, col) => { const r = col >> 16 & 255, g = col >> 8 & 255, b = col & 255; put(B_MAIN, ax, y, az, cx, y, cz, bx, y, bz, r, g, b, r, g, b, r, g, b, null); put(B_MAIN, ax, y, az, dx, y, dz, cx, y, cz, r, g, b, r, g, b, r, g, b, null); };
  function groundIn(ox, oz, put) {
    LANES.forEach((L2, li) => { const w = LW[li], pv = LPAVE[li]; for (let q = 0; q < L2.length - 1; q++) { const [x1, z1] = L2[q], [x2, z2] = L2[q + 1], mx = (x1 + x2) / 2, mz = (z1 + z2) / 2; if (mx < ox || mx >= ox + TILE || mz < oz || mz >= oz + TILE) continue;
      const L = Math.hypot(x2 - x1, z2 - z1) || 1, nx = (z2 - z1) / L * w, nz = -(x2 - x1) / L * w, ex = (x2 - x1) / L * 0.8, ez = (z2 - z1) / L * 0.8;
      if (pv) { const k = (w + 1.3) / w; flat4(put, x1 + nx * k - ex, z1 + nz * k - ez, x2 + nx * k + ex, z2 + nz * k + ez, x2 - nx * k + ex, z2 - nz * k + ez, x1 - nx * k - ex, z1 - nz * k - ez, 0.17, 0xcfc6b2);   // paved town street with a pale footpath edge and a dashed middle line
        flat4(put, x1 + nx - ex, z1 + nz - ez, x2 + nx + ex, z2 + nz + ez, x2 - nx + ex, z2 - nz + ez, x1 - nx - ex, z1 - nz - ez, 0.2, 0x7d8087);
        if (q % 2) { const gx = nx * 0.03, gz = nz * 0.03; flat4(put, x1 - gx, z1 - gz, x2 - gx, z2 - gz, x2 + gx, z2 + gz, x1 + gx, z1 + gz, 0.23, 0xf2efe6); } continue; }
      flat4(put, x1 + nx - ex, z1 + nz - ez, x2 + nx + ex, z2 + nz + ez, x2 - nx + ex, z2 - nz + ez, x1 - nx - ex, z1 - nz - ez, 0.17, q % 6 ? DIRT : DIRT2);
      if (li < 2 || q % 2) { const gx = nx * 0.18, gz = nz * 0.18; flat4(put, x1 - gx * 0.5 - ex, z1 - gz * 0.5 - ez, x2 - gx * 0.5 + ex, z2 - gz * 0.5 + ez, x2 + gx * 0.5 + ex, z2 + gz * 0.5 + ez, x1 + gx * 0.5 - ex, z1 + gz * 0.5 - ez, 0.175, 0x9ab063); } } });   // a grassy strip down the middle of the lane
    const fd = (x, z, r, y, col, n = 22) => { const c = col >> 16 & 255, g = col >> 8 & 255, b = col & 255; for (let q = 0; q < n; q++) { const a0 = q / n * 6.283, a1 = (q + 1) / n * 6.283; put(B_MAIN, x, y, z, x + Math.cos(a1) * r, y, z + Math.sin(a1) * r, x + Math.cos(a0) * r, y, z + Math.sin(a0) * r, c, g, b, c, g, b, c, g, b, null); } };
    const fr = (x0, z0, x1, z1, y, col) => flat4(put, x0, z0, x1, z0, x1, z1, x0, z1, y, col);
    SVC.forEach(v => { if (v.x < ox || v.x >= ox + TILE || v.z < oz || v.z >= oz + TILE) return; const { x, z } = v, H = TBW / 2;   // the ground of each town service block
      if (VK && v.kind === 'square') { fr(x - H, z - H, x + H, z + H, 0.18, 0xd9ccb0); fr(x - H + 3, z - H + 3, x + H - 3, z + H - 3, 0.2, 0xe6dcc4); [[-1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => fr(x + a * 22 - 9, z + b * 22 - 9, x + a * 22 + 9, z + b * 22 + 9, 0.22, 0x93b862)); return; }
      if (VK && (v.kind === 'shops' || v.kind === 'civic')) { fr(x - H, z - H, x + H, z + H, 0.18, 0x93b862); fr(x - H, z + H - 5, x + H, z + H, 0.2, 0xcfc6b2); fr(x - H, z - H, x + H, z - H + 5, 0.2, 0xcfc6b2); return; }
      if (VK && v.kind === 'stables') { fr(x - H, z - H, x + H, z + H, 0.18, 0xc9b58a); fr(x - 17, z - 1, x + 17, z + 32, 0.2, 0xd8c79a); return; }
      if (v.kind === 'square') { fr(x - H, z - H, x + H, z + H, 0.18, 0xd9ccb0); fr(x - H + 3, z - H + 3, x + H - 3, z + H - 3, 0.21, 0xe3d8be); fd(x, z + 14, 10.5, 0.24, 0xb0aa9e); fd(x, z + 14, 9, 0.27, 0x5ab4d0);
        [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(([a, b]) => fd(x + a, z + b, 5, 0.24, 0x8fc25a, 10)); }
      if (v.kind === 'stables') { fr(x - H, z - H, x + H, z + H, 0.18, 0xc9b58a); fr(x - 17, z - 2, x + 17, z + 26, 0.21, 0xe2cf9e); }
      if (v.kind === 'shops') { fr(x - H, z - H, x - H + 7, z + H, 0.21, 0xcfc6b2); fr(x - 24, z - H, x + H, z + H, 0.18, 0xbfae86); }
      if (v.kind === 'market') { fr(x - 16, z - 12, x + 16, z + 12, 0.18, 0xc9b58a); fd(x + 20, z + 22, 9.5, 0.21, 0xb0aa9e); fd(x + 20, z + 22, 8, 0.24, 0x5ab4d0); }
      if (v.kind === 'pond') { fd(x, z + 4, 18, 0.21, 0xbfb39a, 26); fd(x, z + 4, 16, 0.24, 0x5ab4d0, 26); fr(x - 34, z - 36, x - 16, z - 20, 0.21, 0xcfc6b2); } });
    RAN.claimed.forEach(p => { if (p.x < ox || p.x >= ox + TILE || p.z < oz || p.z >= oz + TILE) return; const c = [[-PH2, -PH2], [PH2, -PH2], [PH2, PH2], [-PH2, PH2]].map(([a, b]) => toWorld(p, a, b)); flat4(put, ...c[0], ...c[1], ...c[2], ...c[3], 0.19, 0x8fc25a);
      const f = [[-1.4, PH2], [1.4, PH2], [1.4, PH2 + 2], [-1.4, PH2 + 2]].map(([a, b]) => toWorld(p, a, b)); flat4(put, ...f[0], ...f[1], ...f[2], ...f[3], 0.18, DIRT); }); }
  function plotMarks(ox, oz, put) { RAN.plots.forEach(p => { if (p.x < ox || p.x >= ox + TILE || p.z < oz || p.z >= oz + TILE) return; const mine = RAN.claimed.includes(p), hold = !mine && p.held;
    [[-PH2, -PH2], [PH2, -PH2], [PH2, PH2], [-PH2, PH2]].forEach(([a, b]) => { const [x, z] = toWorld(p, a, b), o = []; cyl(o, 0.09, 1.1, 0, 0, 0, 5, 0x8a6440); box(o, 0.24, 0.14, 0.24, 0, 1.06, 0, mine ? 0xf2efe6 : hold ? 0xf2b630 : 0x3a78c2); emit(put, o, x, z, 0, 1); });
    const o = []; cyl(o, 0.07, 1.25, -0.4, 0, 0, 5, 0x7a5638); cyl(o, 0.07, 1.25, 0.4, 0, 0, 5, 0x7a5638); box(o, 1.15, 0.6, 0.08, 0, 1.05, 0, mine ? 0xf6d27a : 0xe9dcc0); emit(put, o, p.sign[0], p.sign[1], p.ry, 1);
    if (!mine && !p.farm) { const o = [], L = PS - 3, H = L / 2, g = 0x557f3c; box(o, L, 0.1, L, 0, 0, 0, 0x93bd5c);   // 1 Dec: a free town plot reads as a plot from far away: a mown lawn inside a low hedge, gap for the gate
      box(o, L, 0.8, 0.9, 0, 0, -H, g); box(o, 0.9, 0.8, L, -H, 0, 0, g); box(o, 0.9, 0.8, L, H, 0, 0, g); box(o, H - 3, 0.8, 0.9, -(H + 3) / 2, 0, H, g); box(o, H - 3, 0.8, 0.9, (H + 3) / 2, 0, H, g); emit(put, o, p.x, p.z, p.ry, 1); }
    if (!mine) for (let q = 0; q < 70; q++) { const lx = (hsh(q, p.x | 0, 21) - 0.5) * (PS - 2), lz = (hsh(q, p.z | 0, 22) - 0.5) * (PS - 2), [x, z] = toWorld(p, lx, lz), r = hsh(q, 7, 23); emit(put, r < 0.8 ? tuft : r < 0.92 ? flower : flower2, x, z, r * 9, 0.8 + r * 0.6); } }); }   // a free plot: tall meadow grass and wild flowers
  // the town's service buildings (29 Nov, Dev: "have some service buildings, a town centre"). Look-only for now: jobs need Dev's word first.
  const gable = (o, w, d, h, x, y, z, col) => { const A = [x - w / 2, y, z - d / 2], B = [x + w / 2, y, z - d / 2], C = [x + w / 2, y, z + d / 2], D = [x - w / 2, y, z + d / 2], R1 = [x - w / 2, y + h, z], R2 = [x + w / 2, y + h, z];
    tri(o, A, R1, R2, col); tri(o, A, R2, B, col); tri(o, D, C, R2, col); tri(o, D, R2, R1, col); tri(o, A, D, R1, col); tri(o, B, R2, C, col); };   // ridge along x
  const gableZ = (o, w, d, h, x, y, z, col) => { const A = [x - w / 2, y, z - d / 2], B = [x + w / 2, y, z - d / 2], C = [x + w / 2, y, z + d / 2], D = [x - w / 2, y, z + d / 2], R1 = [x, y + h, z - d / 2], R2 = [x, y + h, z + d / 2];
    tri(o, B, R1, R2, col); tri(o, B, R2, C, col); tri(o, A, D, R2, col); tri(o, A, R2, R1, col); tri(o, A, R1, B, col); tri(o, D, C, R2, col); };   // ridge along z
  const tree = (o, x, z, k = 1) => { cyl(o, 0.35 * k, 2.6 * k, x, 0, z, 6, 0x664632); ball(o, 2.6 * k, 0.85, x, 4.2 * k, z, 0x5a9a44, 0.08); ball(o, 1.6 * k, 0.8, x + 1.4 * k, 3.6 * k, z + 0.6 * k, 0x64a24a, 0.08); };
  const lamp = (o, x, z) => { cyl(o, 0.08, 3.6, x, 0, z, 5, 0x3a3f46); box(o, 0.45, 0.5, 0.45, x, 3.5, z, 0xffe9a8); cone(o, 0.4, 0.3, x, 4, z, 4, 0x3a3f46); };
  const bench = (o, x, z, alongX) => { const w = alongX ? 2.2 : 0.6, d = alongX ? 0.6 : 2.2; box(o, w, 0.12, d, x, 0.45, z, 0x8a6440); box(o, alongX ? 2.2 : 0.1, 0.5, alongX ? 0.1 : 2.2, x + (alongX ? 0 : 0.28), 0.55, z + (alongX ? 0.28 : 0), 0x8a6440); };
  const windows = (o, x0, x1, y, zf, col = 0x3f5866) => { for (let x = x0; x <= x1; x += 3.4) box(o, 1.5, 2, 0.16, x, y, zf, col); };
  const stall = (o, x, z, c1, c2) => { [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]].forEach(([a, b]) => cyl(o, 0.07, 2.4, x + a, 0, z + b, 4, 0x6b4a32)); box(o, 3, 0.9, 1.4, x, 0, z + 0.4, 0x8a6440);
    for (let q = 0; q < 4; q++) box(o, 0.8, 0.12, 2.4, x - 1.2 + q * 0.8, 2.4, z, q % 2 ? c1 : c2); [[0xd0453a, -0.8], [0xf2c14e, 0], [0x5f9a3e, 0.8]].forEach(([c, a]) => box(o, 0.6, 0.3, 0.6, x + a, 0.9, z + 0.4, c)); };
  const windmill = (o, x, z) => { for (let q = 0; q < 6; q++) { const y = q * 2.2, r = 2.3 - q * 0.22; cyl(o, r, 2.2, x, y, z, 8, q % 2 ? 0xf1ece0 : 0xe8e1d1); } cone(o, 1.4, 1.8, x, 13.2, z, 8, 0x8a4a35); box(o, 1.0, 1.7, 0.1, x, 0.1, z + 2.25, 0x7a5638); };
  const BUILD = {
    square: o => {   // Town Hall with the clock tower, a pond, market stalls, benches, lamps, trees, a flag and the bus stop
      box(o, 27, 0.6, 13, 0, 0, -27, 0x9a958c); box(o, 26, 7, 12, 0, 0.6, -27, 0xeee4cc); gable(o, 27.4, 13.4, 4, 0, 7.6, -27, 0x8a4a35); box(o, 26.4, 0.4, 12.4, 0, 7.4, -27, 0xc9b896);
      windows(o, -11, 11, 1.8, -20.9); windows(o, -11, 11, 4.8, -20.9); box(o, 3.2, 3.8, 0.25, 0, 0.6, -20.85, 0x6b4a32); box(o, 6, 0.3, 2, 0, 0, -20, 0xc9c0aa);
      box(o, 5.4, 10, 5.4, 0, 8, -27, 0xeee4cc); box(o, 6, 0.5, 6, 0, 18, -27, 0x8a4a35); box(o, 2.8, 2.8, 0.12, 0, 13.4, -24.25, 0xfaf6ea); box(o, 0.22, 1.1, 0.14, 0, 14.8, -24.15, 0x222428); box(o, 1.0, 0.2, 0.14, 0.45, 14.7, -24.15, 0x222428);
      box(o, 0.12, 2.8, 2.8, 2.75, 13.4, -27, 0xfaf6ea); box(o, 0.12, 2.8, 2.8, -2.75, 13.4, -27, 0xfaf6ea); cone(o, 4.2, 6.5, 0, 18.5, -27, 4, 0x5b5f66); cyl(o, 0.06, 1.6, 0, 25, -27, 4, 0x3a3f46);
      for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; ball(o, 0.5, 0.6, Math.cos(a) * 9.8, 0.2, 14 + Math.sin(a) * 9.8, 0x9a958c, 0.1); }
      bench(o, -6, 1, true); bench(o, 6, 1, true); bench(o, -6, 27, true); bench(o, 6, 27, true);
      cyl(o, 0.1, 10, 0, 0, -9, 6, 0xd9dcd8); box(o, 2.6, 1.6, 0.06, 1.35, 8.2, -9, 0x3f8f5a);
      [[-30, -30], [30, -30], [-30, 30], [30, 30]].forEach(([a, b]) => tree(o, a, b, 1.1)); [[-14, -5], [14, -5], [-14, 32], [14, 32], [-36, 0], [36, 0]].forEach(([a, b]) => lamp(o, a, b));
      for (let q = 0; q < 4; q++) stall(o, 30, -14 + q * 8, q % 2 ? 0xd0453a : 0x3f78b5, 0xf6f3ea);
      box(o, 5, 0.2, 2.2, -26, 2.6, 37, 0x3f6f8f); box(o, 5, 2.6, 0.12, -26, 0, 36, 0xe9dcc0); box(o, 4, 0.12, 0.6, -26, 0.5, 36.6, 0x8a6440); cyl(o, 0.06, 2.8, -22.8, 0, 37.5, 4, 0x3a3f46); box(o, 0.9, 0.9, 0.08, -22.8, 2.6, 37.5, 0x3a78c2); },
    stables: o => {   // a long red stable with stall doors, a hay loft, a fenced riding paddock, hay and a trough (horses walk in the paddock)
      box(o, 34, 4.6, 10, 0, 0, -26, 0xa5432f); gable(o, 35, 11, 3.4, 0, 4.6, -26, 0x5b5f66); box(o, 6, 3, 10.2, 0, 4.6, -26, 0xa5432f); gable(o, 6.4, 10.6, 2, 0, 7.6, -26, 0x5b5f66);
      for (let q = 0; q < 6; q++) { const x = -14 + q * 5.6; box(o, 2.4, 2.6, 0.2, x, 0, -20.95, 0x6b4a32); box(o, 2.6, 0.18, 0.24, x, 1.3, -20.9, 0xf2efe6); box(o, 2.8, 0.2, 0.26, x, 2.6, -20.9, 0xf2efe6); }
      box(o, 1.8, 1.6, 0.2, 0, 5, -20.95, 0x6b4a32);
      for (let x = -17; x <= 17; x += 3.4) { cyl(o, 0.1, 1.4, x, 0, -2, 5, 0xf2efe6); cyl(o, 0.1, 1.4, x, 0, 26, 5, 0xf2efe6); } for (let z = -2; z <= 26; z += 3.5) { cyl(o, 0.1, 1.4, -17, 0, z, 5, 0xf2efe6); cyl(o, 0.1, 1.4, 17, 0, z, 5, 0xf2efe6); }
      [0.6, 1.15].forEach(y => { box(o, 34, 0.12, 0.08, 0, y, -2, 0xf2efe6); box(o, 34, 0.12, 0.08, 0, y, 26, 0xf2efe6); box(o, 0.08, 0.12, 28, -17, y, 12, 0xf2efe6); box(o, 0.08, 0.12, 28, 17, y, 12, 0xf2efe6); });
      box(o, 2.2, 0.55, 0.9, 12, 0, 22, 0x7a5638); box(o, 2.0, 0.08, 0.7, 12, 0.5, 22, 0x5ab4d0); [[-30, -8], [-27.6, -8], [-28.8, -5.8]].forEach(([x, z]) => cyl(o, 0.75, 1.1, x, 0, z, 10, 0xd9b45a)); tree(o, 32, 30); tree(o, -32, 32, 0.9); },
    shops: o => {   // a row of four shops facing the square: General Store, Feed & Seed, Vet, Café; a water tower and a cart behind
      [[0xd9a05a, 0xb8763a, 0x3f78b5], [0x7a9a5a, 0x5a7a3e, 0xf2c14e], [0xf0ece2, 0xc9c0aa, 0xd0453a], [0x5b8fb0, 0x3f6f8f, 0xf6f3ea]].forEach(([c, c2, aw], q) => { const z = -27 + q * 18, h = 6 + (q % 2);
        box(o, 12, h, 16, -29, 0, z, c); box(o, 12.4, 0.4, 16.4, -29, h, z, c2); box(o, 0.5, h + 2.2, 16, -35.2, 0, z, c); box(o, 0.6, 0.3, 16.4, -35.2, h + 2.2, z, c2);
        for (let k = 0; k < 4; k++) box(o, 2.4, 0.2, 3.5, -36.6, 3.1, z - 5.25 + k * 3.5, k % 2 ? aw : 0xf6f3ea); box(o, 0.15, 1.8, 3, -35.5, 1, z - 4.5, 0x3f5866); box(o, 0.15, 1.8, 3, -35.5, 1, z + 4.5, 0x3f5866);
        box(o, 0.2, 2.6, 2, -35.5, 0, z, 0x6b4a32); box(o, 0.2, 1.2, 8, -35.6, h - 0.4, z, 0xf4efe2);
        if (q === 2) { box(o, 0.24, 0.9, 0.3, -35.75, h - 0.25, z, 0xd0453a); box(o, 0.24, 0.3, 0.9, -35.75, h + 0.05, z, 0xd0453a); } });
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([a, b]) => cyl(o, 0.18, 9, 12 + a, 0, 8 + b, 5, 0x6b4a32)); cyl(o, 3, 4, 12, 9, 8, 12, 0x9a6a3e); cone(o, 3.3, 1.6, 12, 13, 8, 12, 0x5b5f66);
      box(o, 2.6, 0.5, 1.4, 10, 0.75, -20, 0x9a6a3e); cyl(o, 0.55, 0.12, 9, 0.55, -19.25, 8, 0x5e4130); cyl(o, 0.55, 0.12, 11, 0.55, -19.25, 8, 0x5e4130); tree(o, 30, -30); tree(o, 32, 30, 0.9); lamp(o, -38, -36); lamp(o, -38, 36); },
    market: o => {   // Haybrook: an open farm-market barn, a windmill (sails turn), a duck pond and hay
      [-10, -3.4, 3.4, 10].forEach(x => [-6, 6].forEach(z => cyl(o, 0.25, 4.6, x, 0, z, 6, 0x6b4a32))); gable(o, 24, 14, 3.6, 0, 4.6, 0, 0x8a4a35); box(o, 24.4, 0.3, 14.4, 0, 4.4, 0, 0x6b4a32);
      for (let q = 0; q < 4; q++) stall(o, -7.5 + q * 5, 0, q % 2 ? 0xd0453a : 0x5f9a3e, 0xf6f3ea);
      windmill(o, -26, -26); [[24, -18], [26.4, -18], [25.2, -15.8], [-24, 20]].forEach(([x, z]) => cyl(o, 0.75, 1.1, x, 0, z, 10, 0xd9b45a));
      for (let q = 0; q < 10; q++) { const a = q / 10 * 6.283; ball(o, 0.45, 0.6, 20 + Math.cos(a) * 9, 0.2, 22 + Math.sin(a) * 9, 0x9a958c, 0.1); } tree(o, 32, 8); tree(o, -30, 30, 0.9);
      cyl(o, 0.1, 2.2, 14, 0, -14, 5, 0x6b4a32); cyl(o, 0.1, 2.2, 16, 0, -14, 5, 0x6b4a32); box(o, 2.6, 1.3, 0.12, 15, 1.3, -14, 0xe9dcc0); cone(o, 1.8, 0.6, 15, 2.6, -14, 4, 0x8a4a35); },
    pond: o => {   // Willow Bend: a big pond with a wooden jetty and a rowing boat, a little bakery café, picnic tables, weeping willows
      box(o, 2.4, 0.3, 11, 0, 0.25, 16, 0x8a6440); for (let z = 11; z <= 21; z += 2.5) { cyl(o, 0.12, 0.6, -1.1, 0, z, 4, 0x5e4130); cyl(o, 0.12, 0.6, 1.1, 0, z, 4, 0x5e4130); }
      box(o, 1.3, 0.35, 3.2, 4, 0.2, 13, 0xb5452f); box(o, 1.0, 0.1, 2.8, 4, 0.5, 13, 0x8a6440);
      box(o, 14, 5, 10, -25, 0, -28, 0xf0d8b0); gable(o, 14.6, 10.6, 3, -25, 5, -28, 0x8a4a35); for (let k = 0; k < 4; k++) box(o, 3.5, 0.2, 2.2, -30.25 + k * 3.5, 2.8, -22, k % 2 ? 0xd88fb0 : 0xf6f3ea);
      box(o, 0.2, 2.4, 1.8, -25, 0, -22.95, 0x6b4a32); box(o, 2.6, 1.6, 0.16, -29.5, 1, -22.95, 0x3f5866); box(o, 2.6, 1.6, 0.16, -20.5, 1, -22.95, 0x3f5866);
      [[-24, -12], [-14, -16], [20, -24]].forEach(([x, z]) => { box(o, 2.4, 0.12, 1.1, x, 0.75, z, 0x8a6440); box(o, 2.4, 0.08, 0.35, x, 0.42, z - 0.85, 0x8a6440); box(o, 2.4, 0.08, 0.35, x, 0.42, z + 0.85, 0x8a6440); box(o, 0.12, 0.75, 0.9, x - 1, 0, z, 0x6b4a32); box(o, 0.12, 0.75, 0.9, x + 1, 0, z, 0x6b4a32); });
      [[-22, 18], [22, 16], [18, -8], [-30, 34]].forEach(([x, z], q) => { cyl(o, 0.45, 3, x, 0, z, 6, 0x5e4130); ball(o, 3.4, 0.7, x, 4.6, z, 0x7aa84a, 0.1); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ball(o, 1.3, 1.5, x + Math.cos(a) * 2.8, 3.0, z + Math.sin(a) * 2.8, k % 2 ? 0x86b450 : 0x74a446, 0.1); } }); } };
  // 30 Nov: the Countryside towns are built from the cozy kit (map/vkit/cozykit.js): bevelled, baked-shaded pieces merged into the same tiles (no extra draws).
  // Each block is 82 x 82 m with streets all round; pieces face +z, so a north row is turned round (PI) to face its street.
  const VK = window.VCK && window.VCK.raw ? window.VCK : null, VKC = new Map(), VY = 0.19;
  const vput = (put, name, o, lod, x, z, rot) => { const key = name + JSON.stringify(o) + (lod ? 1 : 0); let r = VKC.get(key); if (!r) { r = VK.raw(name, Object.assign({}, o, { lod: lod ? 1 : 0 })); VKC.set(key, r); }
    const c = Math.cos(rot), sn = Math.sin(rot);
    [['main', B_MAIN], ['glass', lod ? B_MAIN : B_GLASS], ['glow', lod ? B_MAIN : B_LAMP]].forEach(([n, b]) => { const Pq = r[n].p, Cq = r[n].c;
      for (let i = 0; i < Pq.length; i += 9) { const v = []; for (let j = 0; j < 9; j += 3) { const lx = Pq[i + j], lz = Pq[i + j + 2]; v.push(x + lx * c + lz * sn, Pq[i + j + 1] + VY, z - lx * sn + lz * c); }
        const k = q => Math.min(255, Cq[i + q] * 255 | 0); put(b, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], k(0), k(1), k(2), k(3), k(4), k(5), k(6), k(7), k(8), null); } }); };
  const VKB = (VK && VK.blocks) || {};   // 1 Dec: the block layouts live in the kit (VCK.blocks), shared with the plain 3D map
  const vkBlock = (put, v, lod) => VKB[v.kind](v).forEach(([n, o, x, z, r]) => { if (lod && /bench|bin|planter|streetLamp|bush/.test(n)) return; vput(put, n, o, lod, v.x + x, v.z + z, r); });
  const SOLIDB = []; SVC.forEach(v => { const R = (a, b, c, d) => SOLIDB.push([v.x + a, v.z + b, v.x + c, v.z + d]);   // walls you cannot walk through
    if (VK && VKB[v.kind]) { if (v.kind === 'square') { R(-13.5, -31.5, 13.5, -18.5); R(-4.6, 1.4, 4.6, 10.6); } if (v.kind === 'shops') [-25, 0, 25].forEach(x => { R(x - 5.4, 18.5, x + 5.4, 29.5); R(x - 5.4, -29.5, x + 5.4, -18.5); });
      if (v.kind === 'civic') { R(-26.3, 17.3, -9.7, 26.8); R(8.8, 14.8, 27.2, 27.2); R(15, -34.5, 25, -29.6); } if (v.kind === 'stables') R(-15.3, -25.3, 15.3, -14.7); return; }
    if (v.kind === 'square') { R(-13.5, -33.5, 13.5, -20.5); R(-10, 4, 10, 24); } if (v.kind === 'stables') R(-17.5, -31, 17.5, -21);
    if (v.kind === 'shops') R(-35.5, -35, -23, 35); if (v.kind === 'market') { R(-28.4, -28.4, -23.6, -23.6); R(12, 14, 28, 30); } if (v.kind === 'pond') { R(-14, -10, 14, 18); R(-32, -33, -18, -23); } });
  RAN.solidB = (x, z) => SOLIDB.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]) && !(SVC.some(v => v.kind === 'pond' && Math.abs(x - v.x) < 1.2 && z - v.z > 10 && z - v.z < 22));   // (the jetty is walkable)
  function hubThings(ox, oz, put, lod) { SVC.forEach(v => { if (v.x < ox || v.x >= ox + TILE || v.z < oz || v.z >= oz + TILE) return; if (VK && VKB[v.kind]) { vkBlock(put, v, lod); return; } if (lod) return; const o = []; BUILD[v.kind](o); emit(put, o, v.x, v.z, 0, 1); });
    if (VK) (RA.bridges || []).forEach(b => { if (b.x >= ox && b.x < ox + TILE && b.z >= oz && b.z < oz + TILE) vput(put, 'bridge', b.road ? { len: Math.round(b.len), w: b.w, road: true } : { len: Math.round(b.len) }, lod, b.x, b.z, Math.PI / 2); }); }
  // 30 Nov: the farm fields (a patchwork, each field a little turned), with crop rows; orchards are rows of fruit trees; hay fields have bales
  const CROPC = { wheat: [0xe3c766, 0xcfae4c], mustard: [0xe9c43a, 0xd3a92a], green: [0x9cc65f, 0x86b04c], ploughed: [0xb8925e, 0x9c7a4a], hay: [0xd2b26e, 0xbf9c58], sunflower: [0x8fae4e, 0xf2c83a], orchard: [0x93b862, 0x86ab58], veg: [0x7eb04e, 0xa88a5c] };
  function fieldsIn(ox, oz, put, lod) { FLD.forEach(f => { if (f.x < ox || f.x >= ox + TILE || f.z < oz || f.z >= oz + TILE) return; const [c0, c1] = CROPC[f.crop], W2 = f.w / 2, D2 = f.d / 2;
    const at = (a, b) => [f.x + a * f.c + b * f.s, f.z - a * f.s + b * f.c], q4 = (a0, b0, a1, b1, y, col) => { const A = at(a0, b0), Bq = at(a1, b0), C = at(a1, b1), D = at(a0, b1); flat4(put, A[0], A[1], Bq[0], Bq[1], C[0], C[1], D[0], D[1], y, col); };
    q4(-W2, -D2, W2, D2, 0.24, c0);   // well clear of the 0.14 grass under it (no shimmer far away) if (lod) return;
    if (f.crop === 'orchard') { for (let a = -W2 + 5; a < W2 - 3; a += 8) for (let b = -D2 + 5; b < D2 - 3; b += 8) { const [x, z] = at(a, b); emit(put, near[(a * 7 + b) & 1 ? 1 : 2][1], x, z, a + b, 0.62); } return; }
    q4(-W2 - 1.6, -D2 - 1.6, W2 + 1.6, D2 + 1.6, 0.2, 0x7fa850);   // a grassy headland round the field
    for (let b = -D2 + 1.4; b < D2 - 1; b += 2.8) q4(-W2 + 1.2, b, W2 - 1.2, b + 0.9, 0.28, c1);   // crop rows
    for (let e = 0; e < 4; e++) { const L2 = e % 2 ? f.d : f.w; for (let t = -L2 / 2; t < L2 / 2; t += 3.2) { if (hsh(e, t * 10 | 0, f.x | 0) < 0.35) continue; const a = e % 2 ? (e === 1 ? W2 + 2.2 : -W2 - 2.2) : t, b = e % 2 ? t : (e === 0 ? D2 + 2.2 : -D2 - 2.2), [x, z] = at(a, b); if (laneD(x, z) > 2.5) emit(put, hedgeB, x, z, t, 0.8 + hsh(e, t * 7 | 0, 5) * 0.5); } }   // hedgerows, with gaps
    if (f.crop === 'hay') for (let q = 0; q < 8; q++) { const [x, z] = at((hsh(q, f.x | 0, 41) - 0.5) * (f.w - 10), (hsh(q, f.z | 0, 42) - 0.5) * (f.d - 10)); emit(put, bale, x, z, hsh(q, 3, 43) * 6, 1); }
    if (f.crop === 'sunflower') for (let q = 0; q < 60; q++) { const [x, z] = at((hsh(q, f.x | 0, 44) - 0.5) * (f.w - 4), (hsh(q, f.z | 0, 45) - 0.5) * (f.d - 4)); emit(put, flower, x, z, 0, 3.2); } }); }
  function fill(k, ox, oz, put, lod) { const x1 = ox + TILE, z1 = oz + TILE;
    let any = false; for (let a = 0; a <= 4 && !any; a++) for (let b = 0; b <= 4; b++) if (RA.d(ox + a * TILE / 4, oz + b * TILE / 4) < 1.04) { any = true; break; } if (!any) return false;
    for (let x = ox; x < x1; x += 8) for (let z = oz; z < z1; z += 8) { const cx = x + 4, cz = z + 4; if (RA.d(cx, cz) > 1.05) continue;
      const nn = Math.sin(cx * 0.009 + Math.sin(cz * 0.007) * 2) * Math.sin(cz * 0.008) * 0.5 + 0.5; flat4(put, x, z, x + 8, z, x + 8, z + 8, x, z + 8, 0.14, (128 + nn * 16 | 0) << 16 | (172 + nn * 14 | 0) << 8 | (82 + nn * 10 | 0)); }
    let n = 0; treesIn(ox, oz, x1, z1, t => { n++; emit(put, (lod ? far : near)[t[5]][t[2]], t[0], t[1], t[4], t[3]); });
    groundIn(ox, oz, put);
    hubThings(ox, oz, put, lod); fieldsIn(ox, oz, put, lod);
    TOWNS.forEach(t => { if (t.xb < ox - 10 || t.xa > ox + TILE + 10 || t.zb < oz - 10 || t.za > oz + TILE + 10) return; const e = TST / 2 - 0.6;   // street trees down every town street (30 Nov: a lived-in town even before people move in)
      const tr = (x, z, q) => { if (x < ox || x >= ox + TILE || z < oz || z >= oz + TILE) return; emit(put, (lod ? far : near)[((q % 3) + 3) % 3][1], x, z, q, 0.75 + (((q % 4) + 4) % 4) * 0.06); };
      for (let k = t.j0; k <= t.j1 + 1; k++) { const z = t.z + (k - 0.5) * TP; for (let x = t.xa + 14, q = 0; x < t.xb - 10; x += 21, q++) { if (Math.abs(((((x - t.x) / TP + 0.5) % 1) + 1) % 1 - 0.5) * TP < 11) continue; tr(x, z - e, q + k); tr(x, z + e, q + k + 1); } }
      for (let k = t.i0; k <= t.i1 + 1; k++) { const x = t.x + (k - 0.5) * TP; for (let z = t.za + 14, q = 0; z < t.zb - 10; z += 21, q++) { if (Math.abs(((((z - t.z) / TP + 0.5) % 1) + 1) % 1 - 0.5) * TP < 11) continue; tr(x - e, z, q + k); tr(x + e, z, q + k + 2); } } });
    if (!lod) { plotMarks(ox, oz, put);
      for (let i = Math.floor(ox / 5); i < Math.ceil(x1 / 5); i++) for (let j = Math.floor(oz / 5); j < Math.ceil(z1 / 5); j++) { const r = hsh(i, j, 9), x = (i + hsh(i, j, 10)) * 5, z = (j + hsh(i, j, 11)) * 5; if (r > 0.3 || RA.d(x, z) > 0.98 || laneD(x, z) < 1 || inTown(x, z, 2) || anyPlot(x, z, 0.5)) continue;
        emit(put, r < 0.2 ? tuft : r < 0.26 ? flower : flower2, x, z, hsh(i, j, 12) * 6.283, 0.8 + hsh(i, j, 13) * 0.5); } }
    return true; }
  const prevNature = CZ.nature; CZ.nature = (k, ox, oz, put) => { fill(k, ox, oz, put, 0); prevNature(k, ox, oz, put); };
  const RFAR = Math.max(FAR, 300);
  RAN.stream = (px, pz, all) => { let n = 0; const r = Math.ceil(RFAR / TILE) + 1, cx = Math.floor(px / TILE), cz = Math.floor(pz / TILE);
    if (RA.d(px, pz) > 1 + (RFAR + 200) / RA.b && !RAN.far.size) return;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = kOf(cx + i, cz + j); if (RAN.far.has(k)) continue; const x0 = (cx + i) * TILE, z0 = (cz + j) * TILE, d = Math.hypot(Math.max(x0 - px, 0, px - x0 - TILE), Math.max(z0 - pz, 0, pz - z0 - TILE)); if (d > RFAR) continue;
      if (!all && n++ >= 1) continue; const tris = []; RAN.far.set(k, fill(k, x0, z0, (...a) => tris.push(a), 1) && tris.length ? (() => { const m = FOR.triMesh(tris, x0, z0); m.receiveShadow = true; S3.add(m); return m; })() : null); }
    for (const [k, m] of RAN.far) { const d = Math.hypot(Math.max(kX(k) * TILE - px, 0, px - kX(k) * TILE - TILE), Math.max(kZ(k) * TILE - pz, 0, pz - kZ(k) * TILE - TILE));
      if (d > RFAR + 140) { if (m) { S3.remove(m); m.geometry.dispose(); } RAN.far.delete(k); continue; } if (m) m.visible = !natTiles.get(k); } };
  const redo = p => { const ks = new Set(); [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].forEach(([a, b]) => ks.add(tkey(p.x + a * (PH2 + 9), p.z + b * (PH2 + 9))));
    ks.forEach(k => { const m = natTiles.get(k); if (m) { S3.remove(m); m.geometry.dispose(); } natTiles.delete(k); buildNature(k); const f = RAN.far.get(k); if (f) { S3.remove(f); f.geometry.dispose(); } RAN.far.delete(k); }); RAN.stream(px, pz, true); };
  // the windmill's sails at Ranch Crossing turn slowly
  const sails = new T.Group(); { const m = new T.MeshLambertMaterial({ color: 0xf4efe2 }), w = new T.MeshLambertMaterial({ color: 0x7a5638 }); for (let q = 0; q < 4; q++) { const arm = new T.Group(), bar = new T.Mesh(new T.BoxGeometry(0.22, 6.2, 0.18), w), cloth = new T.Mesh(new T.BoxGeometry(1.3, 4.6, 0.06), m); bar.position.y = 3.1; cloth.position.set(0.75, 3.7, 0); arm.add(bar, cloth); arm.rotation.z = q * Math.PI / 2; sails.add(arm); } }
  const SAILS = SVC.filter(v => v.kind === 'market').map((v, q) => { const g = q ? sails.clone() : sails; g.position.set(v.x - 26, 12.2, v.z - 26 + 2.5); S3.add(g); return g; });   // a windmill in every market town
  RAN.redoMany = ps => { const ks = new Set(); ps.forEach(p => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].forEach(([a, b]) => ks.add(tkey(p.x + a * (PH2 + 8), p.z + b * (PH2 + 8))))); tcache.clear();
    ks.forEach(k => { const m = natTiles.get(k); if (m) { S3.remove(m); m.geometry.dispose(); natTiles.delete(k); buildNature(k); } const f = RAN.far.get(k); if (f) { S3.remove(f); f.geometry.dispose(); } RAN.far.delete(k); }); RAN.stream(px, pz, true); };
  // claiming: grass clippings fly up as the meadow is cut, then a lawn
  const puffMat = new T.MeshBasicMaterial({ color: 0xb9d77e, transparent: true, opacity: 0.85, depthWrite: false }), puffG = new T.IcosahedronGeometry(1, 0);
  RAN.claim = (p, user, nxId) => { if (RAN.claimed.includes(p)) return; p.user = user; if ((meName && String(user).toLowerCase() === String(meName).toLowerCase())) CZ.sfx && CZ.sfx('mow', 14); RAN.claimed.push(p); tcache.clear(); const nx = nxId !== undefined ? (nxId && RAN.byId(nxId)) || null : nextDoor(RAN.plots, p, PS); RAN.ps = PS; LS.set('vin_rplot', { id: p.id, user, t: Date.now(), v: 4, next: nx ? nx.id : null }); redo(p); if (nx) redo(nx);
    for (let q = 0; q < 14; q++) { const [x, z] = toWorld(p, (hsh(q, 1, 31) - 0.5) * (PS - 6), (hsh(q, 2, 31) - 0.5) * (PS - 6)), g = new T.Group(); for (let i = 0; i < 5; i++) { const b = new T.Mesh(puffG, puffMat.clone()); b.position.set((hsh(i, q, 3) - 0.5) * 3, 0.3 + hsh(i, q, 4), (hsh(i, q, 5) - 0.5) * 3); b.scale.setScalar(0.25); g.add(b); } g.position.set(x, 0, z); g.visible = false; S3.add(g); RAN.fx.push({ g, t: -q * 0.12 }); } };
  RAN.step = dt => { if (!RM) SAILS.forEach(g => { if (Math.hypot(g.position.x - px, g.position.z - pz) < 400) g.rotation.z -= dt * 0.5; });
    for (let q = RAN.fx.length - 1; q >= 0; q--) { const f = RAN.fx[q]; f.t += dt; if (f.t < 0) continue; f.g.visible = true; const k = f.t / 0.9; f.g.children.forEach(b => { b.scale.setScalar(0.25 + k * 0.9); b.material.opacity = 0.85 * (1 - k); b.position.y += dt * 1.2; });
      if (k >= 1) { S3.remove(f.g); f.g.children.forEach(b => b.material.dispose()); RAN.fx.splice(q, 1); } } herdStep(dt); };
  RAN.reset = () => { const p = RAN.claimed.pop(); try { localStorage.removeItem('vin_rplot'); } catch (e) {} if (p) { const h = RAN.plots.find(q => q.held === p.user); delete p.user; tcache.clear(); redo(p); if (h) { delete h.held; redo(h); } } };
  RAN.mine = () => { const m = landMe(); return m ? RAN.claimed.find(p => p.user && p.user.toLowerCase() === m) || null : null; };
  RAN.plotHere = (x, z) => { let best = null, bd = 1e9; for (const p of plotsNear(x, z)) { const d = inPlot(p, x, z, 0) ? 0 : Math.hypot(p.sign[0] - x, p.sign[1] - z); if (d < 5 && d < bd) { bd = d; best = p; } } return best; };
  { const m = RAN.mine(), r = m ? LS.get('vin_rdream_' + String(m.user).toLowerCase()) : null; if (m && r && r.plot === m.id && Array.isArray(r.b)) { RAN.designs.set(m.id, r); RAN.place(RAN.target(m), r); } }
  console.log('cozy: countryside', RAN.plots.length, 'plots (' + RAN.plots.filter(p => p.farm).length + ' farms)');
  STOPS.push(...TOWNS.map(t => ({ t: t.name, x: t.x - 26, z: t.z + 44, raw: true }))); renderBus();
} else { RAN.inside = RAN.near = () => false; RAN.stream = RAN.step = () => {}; }
function ranchAct() { if (!RAN.inside(px, pz) || driving) return null; const p = RAN.plotHere(px, pz); if (!p) return null; const mine = RAN.mine();
  if (p.user) return mine === p || ((DEV || TESTER()) && p.user.toLowerCase() === landMe()) ? ['rplot', 'Build', 'my ranch · ' + p.addr, p] : ['rlook', p.addr, "@" + p.user + "'s ranch", p];
  if (p.held && !DEV) return landMe() && p.held.toLowerCase() === landMe() ? ['rnext', p.addr, 'next door · kept for you', p] : ['rheld', p.addr, 'kept for @' + p.held, p];
  if (LAND.st === 'wait' || LAND.st === 'net') return ['lwait', p.addr, LAND.st === 'wait' ? 'free · checking…' : 'free · no internet', p];
  if (LAND.st === 'on' && !landSess()) return ['lwho', 'Log in', 'to claim', p];
  if (!landMe()) return ['fwho', 'Claim', 'plot ' + p.id + ' · find your home first', p];
  const any = !DEV && !TESTER() && (mine || freePlot()); if (any) return ['rhave', p.addr, 'free · you have ' + (any.addr || any.id), p];
  return ['rclaim', 'Claim', p.where + ' · free', p]; }
function ranchDo(kind, p) {
  if (kind === 'rclaim') { const go = () => { me.once('interact-right'); toast(p.where + ' is yours! 🐄 Cutting the meadow…'); setTimeout(() => toast('Your ranch plot is ready. Tap Build to make your ranch 🌾'), 2600); };
    if (LAND.st === 'on') landClaim(RAN, p, go); else { RAN.claim(p, meName || landMe()); go(); } return true; }
  if (kind === 'rhave') { toast('One free plot each, in the forest or the ranches. Yours is ' + freePlot().id); return true; }
  if (kind === 'rnext' || kind === 'rheld') return forestDo(kind, p);
  if (kind === 'rplot') { openEditor(RAN.target(p)); return true; }
  if (kind === 'rlook') { toast(p.where + ' belongs to @' + p.user); return true; }
  return false; }

// ---------- 6l2. NEW CITY HOMES (Dev, 5 Dec: "do New City"). Claim an empty home plot in New City and build on it with the plot builder. ----------
// Plots come from the city plan (window.VIN_CITY.plots, 24 x 32 m, ids 'NC…'). The blocks round City Hall are left out (they are for the big shops).
// Phone-only for now: the server's land list does not know New City plots yet. One free plot each still counts across forest, farms and New City.
const NCL = { plots: [], claimed: [], designs: new Map(), inside: () => false, near: () => false, mine: () => null };
if (window.VIN_CITY && Array.isArray(VIN_CITY.plots) && VIN_CITY.plots.length && /[?&]hud\b/.test(location.search)) try {
  const C = VIN_CITY, PS = 24, PL = 32, TX = 2 * C.PD + C.ST, TZ = 5 * C.PW + C.ST;
  NCL.plots = C.plots.filter(p => !(Math.abs(p.block.x - C.cx) < C.RX + TX && Math.abs(p.block.z - C.cz) < C.RZ + TZ)).map((p, k) => { const fx = Math.sin(p.ry), fz = Math.cos(p.ry);
    return Object.assign(p, { sign: [p.x + fx * ((p.d || PL) / 2 + 1.5), p.z + fz * ((p.d || PL) / 2 + 1.5)], where: p.district + ' · plot ' + p.id.slice(2), addr: p.district + ' ' + p.id.slice(2) }); });
  const NBY = new Map(NCL.plots.map(p => [p.id, p])), dOn = new Map();
  const loc = (p, x, z) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.ry), sn = Math.sin(p.ry); return [dx * c - dz * sn, dx * sn + dz * c]; };   // world -> plot (x across, z to the front)
  const inP = (p, x, z, m) => { const [a, b] = loc(p, x, z); return Math.abs(a) < (p.w || PS) / 2 + m && Math.abs(b) < (p.d || PL) / 2 + m; };
  NCL.byId = id => NBY.get(id) || null; NCL.placed = id => dOn.has(id); NCL.PS = PS;
  NCL.inside = (x, z) => C.d(x, z) < 1; NCL.near = (x, z) => C.d(x, z) < 1.2;
  NCL.plotHere = (x, z) => { let best = null, bd = 1e9; for (const p of NCL.plots) { if (Math.abs(p.x - x) > 40 || Math.abs(p.z - z) > 40) continue; const d = inP(p, x, z, 0) ? 0 : Math.hypot(p.sign[0] - x, p.sign[1] - z); if (d < 4 && d < bd) { bd = d; best = p; } } return best; };
  NCL.target = p => ({ city: true, land: NCL, id: p.id, x: p.x, z: p.z, ry: p.ry, gn: p.cut ? 32 : PS, gs: 1, user: p.user, lift: 0.16, cut: p.cut ? [p.w || 32, p.ry > 0 ? -1 : 1] : null });   // 6 Dec: lift = the city lawn is 0.34 m up (water, paths and the grid were hidden under it); new-cut plots get a 32 m grid, rows 2-29 (the whole 32 x 28 plot, see JR)
  NCL.def = t => { const N = (t && t.gn) || PS, o = (N - PS) / 2, f = []; if (!(t && t.cut)) for (let i = 0; i < N; i++) if (i !== 11 && i !== 12) f.push([i, N - 1]);   // a low white fence along the front, gate in the middle (new-cut plots: the fence runs round the plot border instead, see ncBorder)
    if (t && t.cut) { const L = t.cut[1] > 0, m = i => L ? i : 31 - i, mb = (i0, j0, i1, j1, fl, kd) => [Math.min(m(i0), m(i1)), j0, Math.max(m(i0), m(i1)), j1, fl, kd];   // 6 Dec: new-cut plots start as an American suburb home: two floors, a front porch, and a garage on the driveway side (the drive lines up with the street's)
      const g = [['tree', 5, 25], ['tree', 6, 5], ['pine', 26, 6], ['bush', 12, 23], ['bush', 13, 23], ['bush', 18, 23], ['bush', 20, 23], ['bush', 22, 23], ['flowers', 12, 24], ['flowers', 19, 24], ['flowers', 21, 24], ['lamp', 13, 27]].map(([k2, i, j]) => [k2, m(i), j]);
      return Object.assign({ v: 1, n: N, b: [mb(12, 10, 23, 19, 2, 0), mb(24, 12, 29, 19, 1, 3)], hs: 'suburb', fs: 'white', f, g }, (({ wc, rc, dc, r }) => ({ wc, rc, dc, r }))(HSP.suburb)); }
    return { v: 1, n: N, b: [[7 + o, 8 + o, 16 + o, 15 + o, 2, 0]], r: 'gable', wc: '#f3e2a0', rc: '#b5543a', dc: '#3f5866', fs: 'white', f, g: [['tree', 3, 19], ['tree', 20, 19], ['bush', 6, 17], ['bush', 17, 17], ['flowers', 9, 17], ['flowers', 14, 17], ['lamp', 10, 21]].map(([k, i, j]) => [k, i + o, j + o]) }; };
  // 6 Dec (Dev: "the fence should be on the border"): on the new-cut plots the Fence style (white / wood / log / stone / hedge / none) is the fence round the whole plot,
  // in plot space (+z = the road side), with the gate gap in the middle of the front and the driveway left open. Drawn as a few meshes.
  const ncBorder = (W, D, sd, fs) => { const g = new T.Group(); if (!fs || fs === 'none') return g; const Y = 0.2, hx = W / 2 - 0.3, hz = D / 2 - 0.3, dv = sd * (W / 2 - 6.7);
    const segs = [[-hx, -hz, hx, -hz], [-hx, -hz, -hx, hz], [hx, -hz, hx, hz], [-hx, hz, -1.4, hz], [1.4, hz, sd > 0 ? dv : hx, hz]]; if (sd < 0) segs[3] = [dv, hz, -1.4, hz];
    const C = { white: '#f6f3ea', wood: '#8a5a3a', log: '#6b4a32', stone: '#d9c49a', hedge: '#4f8a42' }[fs] || '#f6f3ea', M = new T.MeshLambertMaterial({ color: C }), cap = new T.MeshLambertMaterial({ color: '#e8d5b0' });
    const bar = (a, b, w, y0, y1, m) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return; const o = new T.Mesh(new T.BoxGeometry(a[0] === b[0] ? w : L + w, y1 - y0, a[0] === b[0] ? L + w : w), m); o.position.set((a[0] + b[0]) / 2, Y + (y0 + y1) / 2, (a[1] + b[1]) / 2); o.castShadow = o.receiveShadow = true; g.add(o); };
    const posts = [], step = fs === 'white' ? 0.3 : 2; segs.forEach(([x0, z0, x1, z1]) => { const A = [x0, z0], B = [x1, z1], L = Math.hypot(x1 - x0, z1 - z0);
      if (fs === 'stone') { bar(A, B, 0.45, 0, 0.75, M); bar(A, B, 0.55, 0.75, 0.85, cap); }
      else if (fs === 'hedge') bar(A, B, 0.8, 0, 1.05, M);
      else { (fs === 'log' ? [[0.32, 0.52], [0.72, 0.92]] : [[0.35, 0.43], [0.75, 0.83]]).forEach(([a, b]) => bar(A, B, fs === 'log' ? 0.2 : 0.06, a, b, M));
        for (let d = 0; d <= L + 0.01; d += step) posts.push([x0 + (x1 - x0) * d / L, z0 + (z1 - z0) * d / L, fs === 'white' && Math.round(d / step) % 6 ? 0.85 : 1.05]); } });
    if (posts.length) { const w = fs === 'log' ? 0.3 : fs === 'white' ? 0.08 : 0.14, im = new T.InstancedMesh(new T.BoxGeometry(w, 1, w).translate(0, 0.5, 0), M, posts.length), Mx = new T.Matrix4();
      posts.forEach(([x, z, h], k) => { Mx.makeScale(1, h, 1).setPosition(x, Y, z); im.setMatrixAt(k, Mx); }); im.castShadow = im.receiveShadow = true; im.geometry.boundingSphere = new T.Sphere(new T.Vector3(), Math.hypot(W, D) / 2 + 2); g.add(im); }
    return g; };
  NCL.refit = t => { const g = dOn.get(t.id), r = NCL.designs.get(t.id); if (g && r && g.userData.hsc !== NC_HSC) NCL.place(t, r); };   // after the editor closes, the house goes back to its bigger map size
  NCL.redoMany = () => ncSigns(); NCL.tools = () => TOOLS; NCL.title = '🏙️ Your New City home'; NCL.savedMsg = 'Saved on this phone. It goes online when the server answers again';
  NCL.place = (t, rec) => { const old = dOn.get(t.id); if (old) { S3.remove(old); old.traverse(o => o.geometry && !o.userData.keep && o.geometry.dispose()); dOn.delete(t.id); } if (!rec) return; if (rec.v === 2) { yardPlace(t, rec, dOn); return; } const hsc = DR.on && !DR.held && DR.home && DR.home.id === t.id ? 1 : NC_HSC, g = dreamMesh(rec, hsc); g.userData.hsc = hsc; g.position.set(t.x, t.lift || 0, t.z); g.rotation.y = t.ry; if (t.cut) g.add(ncBorder(t.cut[0], 28, t.cut[1], rec.fs)); S3.add(g); dOn.set(t.id, g); edPlaced(t, g); };
  NCL.save = (t, rec) => { if (!rec.t0) rec.t0 = Date.now(); rec.t0 = Math.floor(rec.t0 / 1000) * 1000 + (rec.hs ? 700 + HSTYLES.findIndex(h => h[0] === rec.hs) : 0);   // 6 Dec eve: the server keeps t0 but drops hs, so the style is written into t0's last digits (701 American, 702 Spanish, 703 Modern) and everyone sees it
    NCL.designs.set(t.id, rec); const u = String(t.user || landMe() || meName || '').toLowerCase(); LS.set('vin_ndream_' + u, Object.assign({ plot: t.id }, rec)); LS.set('vin_ndream_' + u + '_' + t.id, Object.assign({ plot: t.id }, rec)); };   // 6 Dec eve: one copy per plot too
  NCL.claim = (p, user, next) => { if (NCL.claimed.includes(p)) return; p.user = user; NCL.claimed.push(p); setTimeout(() => ncSigns(), 0); if (LAND.st !== 'on') LS.set('vin_nplot', { id: p.id, user, t: Date.now(), v: 1 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].forEach(([a, b], q) => setTimeout(() => CZ.buildFx && CZ.buildFx(p.x + a * 8, p.z + b * 8, 'path'), q * 150)); CZ.sfx && CZ.sfx('build', 'path', 4); };
  NCL.reset = () => { const p = NCL.claimed.pop(); try { localStorage.removeItem('vin_nplot'); } catch (e) {} if (p) { NCL.place({ id: p.id }, null); NCL.designs.delete(p.id); delete p.user; } };
  NCL.mine = () => { const m = landMe(); return m ? NCL.claimed.find(p => p.user && p.user.toLowerCase() === m) || null : null; };
  // 5 Dec (Dev's step 3): the new-cut plots (NC41a…) get the kit home + yard designer (map/yard.js, loaded only when needed). Saved records are { v: 2, home, grid, paths, ponds, plants }.
  var yardJs = cb => { if (window.VYARD) return cb(); (window.__ydCbs = window.__ydCbs || []).push(cb); if (window.__ydLoading) return; window.__ydLoading = 1;
    const go = () => { const sc = document.createElement('script'); sc.src = 'yard.js?v=5dec'; sc.onload = () => window.__ydCbs.splice(0).forEach(f => f()); sc.onerror = () => { window.__ydLoading = 0; toast('Could not load the home builder, try again'); }; document.head.appendChild(sc); };
    if (window.VinlandKit) go(); else { const k = document.createElement('script'); k.src = 'kit.js?v=5dec'; k.onload = go; k.onerror = go; document.head.appendChild(k); } };
  var yardPlace = (t, rec, on) => yardJs(() => { const p = NCL.byId(t.id); if (!p || NCL.designs.get(t.id) !== rec) return; const old = on.get(t.id); if (old) { S3.remove(old); on.delete(t.id); }
    const g = VYARD.build(rec, p, p.user && !ncBad(p.user) ? p.user : ''), H = CZ.terrain ? CZ.terrain.hAt(p.x, p.z) : 0; g.position.set(p.x, H + 0.36, p.z); g.rotation.y = p.ry; g.traverse(o => { if (o.geometry) o.userData.keep = 1; }); S3.add(g); on.set(t.id, g); YARD.box.set(t.id, g.userData.parts.house.userData.box); });
  var yardOpen = p => yardJs(() => { if (YARD.on) return; const rec = NCL.designs.get(p.id) || null; YARD.p = p; const old = dOn.get(p.id); if (old) old.visible = false;
    VYARD.open({ S3, CAM, R3, root, toast, landMe, sfx: CZ.sfx, hAt: (x, z) => CZ.terrain ? CZ.terrain.hAt(x, z) : 0,
      begin: () => { YARD.on = true; root.classList.add('editing'); me.root.visible = false; },
      end: () => { YARD.on = false; YARD.cam = null; root.classList.remove('editing'); me.root.visible = true; const o = dOn.get(p.id); if (o) o.visible = true; first = true; },
      setCam: f => { YARD.cam = f; },
      save: (P, r) => { NCL.designs.set(P.id, r); NCL.place(NCL.target(P), r); LS.set('vin_ndream_' + String(P.user || landMe() || '').toLowerCase(), Object.assign({ plot: P.id }, r));
        CZ.sfx && CZ.sfx('build', 'house', 3); if (LAND.st === 'on') landBuild(NCL, P.id, r); else toast('Saved! Your home is on your plot 🏡'); } }, p, rec); });
  // houses you build here are solid (you walk round them, through the gate)
  const solid = (x, z) => { for (const p of NCL.claimed) { const rec = NCL.designs.get(p.id); if (!rec || !inP(p, x, z, 0)) continue; if (rec.v === 2) { const [a, b] = loc(p, x, z), q = YARD.box.get(p.id); return !!q && a > q[0] && a < q[2] && b > q[1] && b < q[3]; } const [a, b] = loc(p, x, z), n = rec.n || PS, H = n / 2, i = Math.floor(a + H), j = Math.floor(b + H); if (j < 0 || j > n - 1) return false;   // 6 Dec: the plot's own grid (32 on the new-cut plots), and the house at its bigger map size (NC_HSC)
    const hx = (Math.min(...rec.b.map(q => q[0])) + Math.max(...rec.b.map(q => q[2] + 1))) / 2 - H, hz = (Math.min(...rec.b.map(q => q[1])) + Math.max(...rec.b.map(q => q[3] + 1))) / 2 - H, iu = Math.floor(hx + (a - hx) / NC_HSC + H), ju = Math.floor(hz + (b - hz) / NC_HSC + H);
    return rec.b.some(q => iu >= q[0] && iu <= q[2] && ju >= q[1] && ju <= q[3]) || (rec.fs !== 'none' && rec.f.some(q => q[0] === i && q[1] === j)) || rec.g.some(q => q[1] === i && q[2] === j && (q[0] === 'tree' || q[0] === 'pine' || q[0] === 'pond')); } return false; };
  const f0 = C.free; if (f0) C.free = (x, z) => f0(x, z) && !(NCL.claimed.length && solid(x, z));
  { const m = LS.get('vin_nplot'), p = m && m.v === 1 && NCL.byId(m.id); if (p) { p.user = m.user; NCL.claimed.push(p); const r = LS.get('vin_ndream_' + String(m.user).toLowerCase()); if (r && r.plot === p.id && (Array.isArray(r.b) || r.v === 2)) { NCL.designs.set(p.id, r); NCL.place(NCL.target(p), r); } } }
  console.log('cozy: New City homes', NCL.plots.length, 'plots to claim');
} catch (e) { console.warn('cozy: New City homes', e); }
// the plot you stand on shows its edges (one small line loop, moved to whichever plot you are at): white when free, gold when it is yours
const ncEdge = (() => { const g = new T.BufferGeometry(), h = 12, l = 16; g.setAttribute('position', new T.Float32BufferAttribute([-h, 0, -l, h, 0, -l, h, 0, l, -h, 0, l], 3)); const m = new T.LineLoop(g, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); m.visible = false; m.renderOrder = 4; S3.add(m); return m; })();
// 5 Dec (step 2): every plot of the new cut shows its state at the gate: "Claim me" (free), a cream lawn + "Reserved for @user · free in N days"
// (the kept half of a pair), or a mailbox with the owner's name. 6 plots per block, one small canvas sign each, made again only when a claim changes.
const ncDays = p => Math.max(1, Math.ceil(((p.heldUntil || Date.now() + 30 * 864e5) - Date.now()) / 864e5));
const ncBad = t => /(fuck|shit|bitch|cunt|nigg|fag|slut|porn|sex|chutiya|madarchod|bhenchod|bsdk|randi)/i.test(t);   // names come from logins; this only hides a rude one on the sign
const ncSignG = new Map();
function ncSigns() { if (!NCL.plots.length) return; NCL.plots.forEach(p => { if (!p.cut) return; const key = (p.user || '') + '|' + (p.held || '') + '|' + (p.held ? ncDays(p) : ''); const old = ncSignG.get(p.id); if (old && old.key === key) return;
    if (old) { S3.remove(old.g); old.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
    const g = new T.Group(), s = p.ry < 0 ? -1 : 1, fx = p.x + s * 12.6, H = CZ.terrain ? CZ.terrain.hAt(p.x, p.z) : 0, user = p.user && !ncBad(p.user) ? p.user : '';
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
    const bg = p.user ? '#f6f0e2' : p.held ? '#f2dfae' : '#ffffff'; c.fillStyle = bg; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#3a2a20'; c.lineWidth = 8; c.strokeRect(4, 4, 248, 120); c.fillStyle = '#3a2a20'; c.textAlign = 'center';
    if (p.user) { const nm = '@' + (user || 'citizen').slice(0, 20); c.font = 'bold ' + Math.min(30, Math.floor(420 / nm.length)) + 'px sans-serif'; c.fillText(nm, 128, 58); c.font = '22px sans-serif'; c.fillText(p.where.split(' · ')[0], 128, 96); }
    else if (p.held) { c.font = 'bold 24px sans-serif'; c.fillText('Reserved for', 128, 40); c.fillText('@' + (ncBad(p.held) ? 'neighbour' : p.held).slice(0, 15), 128, 72); c.font = '20px sans-serif'; c.fillText('free in ' + ncDays(p) + ' days', 128, 106); }
    else { c.font = 'bold 40px sans-serif'; c.fillText('Claim me', 128, 64); c.font = '22px sans-serif'; c.fillText('free plot · ' + (p.w || 24) + ' × ' + (p.d || 32) + ' m', 128, 100); }
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; const face = new T.Mesh(new T.PlaneGeometry(1.9, 0.95), new T.MeshBasicMaterial({ map: tex })), post = new T.Mesh(new T.BoxGeometry(0.12, 1.3, 0.12), new T.MeshLambertMaterial({ color: 0x5a4632 }));
    post.position.set(0, 0.65, 0); face.position.set(0, 1.55, 0.07); const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -0.07; g.add(post, face, back);   // readable from the road and from the plot
    if (p.user) { const mb = new T.Mesh(new T.BoxGeometry(0.55, 0.42, 0.75), new T.MeshLambertMaterial({ color: 0xc8603f })); mb.position.set(0.9, 1.05, 0); const mp = new T.Mesh(new T.BoxGeometry(0.1, 0.85, 0.1), new T.MeshLambertMaterial({ color: 0x3a3a3a })); mp.position.set(0.9, 0.42, 0); g.add(mb, mp); }   // the mailbox
    g.position.set(fx, H + 0.34, p.z - 3); g.rotation.y = p.ry;   // beside the gate, facing the road
    if (p.held && !p.user) { const cr = new T.Mesh(new T.PlaneGeometry(p.w - 1.4, p.d - 1.4), new T.MeshLambertMaterial({ color: 0xe8c97e })); cr.rotation.x = -Math.PI / 2; cr.position.set(p.x - g.position.x, 0.06, p.z - g.position.z); cr.position.applyAxisAngle(new T.Vector3(0, 1, 0), -p.ry); g.add(cr); }   // cream lawn on the kept half
    S3.add(g); ncSignG.set(p.id, { g, key }); }); }
setTimeout(() => { try { ncSigns(); } catch (e) { console.warn('cozy: plot signs', e); } }, 1500);
const ncShow = p => { if (!p || DR.on) { ncEdge.visible = false; return; } ncEdge.visible = true; ncEdge.position.set(p.x, 0.32, p.z); ncEdge.rotation.y = p.ry; ncEdge.scale.set((p.w || 24) / 24, 1, (p.d || 32) / 32); ncEdge.material.color.set(p.user ? (NCL.mine() === p ? 0xffc446 : 0xe8473a) : p.held ? 0xf2dfae : 0xffffff); };
function ncAct() { if (!NCL.inside(px, pz) || driving) { ncShow(null); return null; } const p = NCL.plotHere(px, pz); ncShow(p); if (!p) return null; const mine = NCL.mine();
  if (p.user) return mine === p || DEV || (TESTER() && p.user.toLowerCase() === landMe()) ? ['nplot', 'Build', 'my city home · ' + p.addr, p] : ['nlook', p.addr, "@" + p.user + "'s home", p];
  if (p.held) { const me = landMe(), n = ncDays(p); return p.held === me ? ['nheld', 'Kept for you', p.addr + ' · next to your plot', p] : ['nheld', 'Reserved', 'for @' + p.held + (n ? ' · free in ' + n + (n === 1 ? ' day' : ' days') : ''), p]; }   // 5 Dec: the half of a pair kept for the owner next door
  if (!landMe()) return ['fwho', 'Claim', p.where + ' · find your home first', p];
  const any = !DEV && !TESTER() && (mine || freePlot()); if (any) return ['nhave', p.addr, 'free · you have ' + (any.addr || any.id), p];
  return ['nclaim', 'Claim', p.where + ' · free', p]; }
function ncDo(kind, p) {
  if (kind === 'nclaim') { const go = () => { toast(p.where + ' is yours! 🏙️'); setTimeout(() => openEditor(NCL.target(p)), 1200); };   // 6 Dec (Dev): every New City plot, the new-cut ones too, uses the Dream Home builder (rooms you drag and stretch) again, not the yard designer
    if (LAND.st === 'on') landClaim(NCL, p, go); else if (LAND.st === 'off') { NCL.claim(p, meName || landMe()); go(); } else { toast(LAND.st === 'net' ? 'No internet right now, so claims are paused' : 'Checking who owns what… one second'); if (LAND.st === 'net') landLoad(); } return true; }   // 5 Dec: online = the server claims it (one free plot each, for everyone to see)
  if (kind === 'nhave') { toast('One free plot each. Yours is ' + (freePlot().where || freePlot().id)); return true; }
  if (kind === 'nplot') { openEditor(NCL.target(p)); return true; }
  if (kind === 'nheld') { const n = ncDays(p); toast(p.held === landMe() ? 'Kept for you for ' + n + ' more days, so your home can grow into it later' : 'Kept for @' + p.held + ', it is next to their plot. Free for everyone in ' + n + ' days'); return true; }
  if (kind === 'nlook') { toast(p.where + ' belongs to @' + p.user); return true; }
  return false; }

// ---------- 6k. SOUND (Dev, 29 Nov: "alive, soothing, a little ASMR") ----------
// Every sound is made right here in code (no files to download, nothing to license): soft, close and crisp, quiet, never twice exactly the same.
// Footsteps change with the ground (grass, leaves, dirt, stone, wooden deck, sand); building has its own taps, knocks, rustles and bloops
// that climb a little in pitch when you place things in a row; the world hums underneath (wind, birds by day, crickets at night, water nearby).
// Sound starts on your first tap (phones need that); on/off in the menu, remembered on this phone.
const SFX = (() => { const AC = window.AudioContext || window.webkitAudioContext; let ac = null, out = null, verb = null, noise = null, on = LS.get('vin_snd') !== 0, started = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() { if (started || !AC || !on) return; started = true; try { ac = new AC(); } catch (e) { return; }
    out = ac.createGain(); out.gain.value = 0.9; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; out.connect(comp); comp.connect(ac.destination);
    const n = ac.sampleRate * 2; noise = ac.createBuffer(1, n, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // a small soft room: the close, cosy ASMR space
    const L = Math.floor(ac.sampleRate * 0.7), ir = ac.createBuffer(2, L, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < L; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2) * 0.5; }
    verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.16; verb.connect(vg); vg.connect(out);
    beds(); loadSteps(); loadHits(); }
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, () => { start(); if (ac && ac.state === 'suspended' && on && !document.hidden) ac.resume(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (on) ac.resume(); });
  // building blocks: a voice goes source -> filter -> envelope -> pan -> out (+ a little room)
  const pan = (node, p, wet) => { const g = ac.createGain(); let last = g; node.connect(g); if (ac.createStereoPanner) { const sp = ac.createStereoPanner(); sp.pan.value = p; g.connect(sp); last = sp; } last.connect(out); if (wet && verb) { const w = ac.createGain(); w.gain.value = wet; last.connect(w); w.connect(verb); } return g; };
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  function hiss(t, { f = 2000, q = 1, type = 'bandpass', a = 0.004, peak = 0.2, dec = 0.1, p = 0, wet = 0.2, f2 = null, rate = 1 }) {
    const s = ac.createBufferSource(); s.buffer = noise; s.playbackRate.value = rate; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dec); fl.Q.value = q;
    const g = ac.createGain(); env(g, t, a, peak, dec); s.connect(fl); fl.connect(g); pan(g, p, wet); s.start(t, Math.random() * 1.5); s.stop(t + a + dec + 0.05); }
  function tone(t, { f = 440, f2 = null, type = 'sine', a = 0.003, peak = 0.2, dec = 0.15, p = 0, wet = 0.25 }) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + dec); const g = ac.createGain(); env(g, t, a, peak, dec); o.connect(g); pan(g, p, wet); o.start(t); o.stop(t + a + dec + 0.05); }
  const crackle = (t, n, span, f, peak, p) => { for (let i = 0; i < n; i++) hiss(t + Math.random() * span, { f: f * rnd(0.8, 1.3), q: 2.5, a: 0.001, peak: peak * rnd(0.5, 1), dec: rnd(0.006, 0.02), p, wet: 0.05 }); };
  // footsteps
  const STEP = {
    grass: (t, p, v) => { hiss(t, { f: 2600, q: 0.7, a: 0.012, peak: 0.16 * v, dec: 0.11, p, wet: 0.05 }); hiss(t + 0.01, { f: 700, q: 0.8, type: 'lowpass', a: 0.01, peak: 0.08 * v, dec: 0.08, p }); crackle(t, 3, 0.07, 4200, 0.05 * v, p); },
    leaf: (t, p, v) => { hiss(t, { f: 3400, q: 1, a: 0.008, peak: 0.12 * v, dec: 0.13, p, wet: 0.05 }); crackle(t, 6, 0.1, 3800, 0.09 * v, p); },
    dirt: (t, p, v) => { hiss(t, { f: 900, q: 0.9, a: 0.006, peak: 0.16 * v, dec: 0.09, p, wet: 0.04 }); crackle(t, 5, 0.06, 2600, 0.08 * v, p); },
    stone: (t, p, v) => { hiss(t, { f: 3000, q: 1.4, a: 0.002, peak: 0.12 * v, dec: 0.04, p, wet: 0.2 }); tone(t, { f: rnd(170, 200), a: 0.002, peak: 0.07 * v, dec: 0.05, p, wet: 0.15 }); },
    wood: (t, p, v) => { tone(t, { f: rnd(120, 140), f2: 100, a: 0.002, peak: 0.2 * v, dec: 0.12, p, wet: 0.3 }); tone(t, { f: rnd(300, 340), type: 'triangle', a: 0.002, peak: 0.05 * v, dec: 0.05, p }); hiss(t, { f: 1800, q: 2, a: 0.001, peak: 0.06 * v, dec: 0.02, p }); },
    sand: (t, p, v) => { hiss(t, { f: 1300, q: 0.5, a: 0.02, peak: 0.12 * v, dec: 0.15, p, wet: 0.03 }); crackle(t, 8, 0.12, 5000, 0.03 * v, p); } };
  // building: a row of placements climbs a little (a pentatonic step each), then settles back
  let ladder = 0, lastB = 0, lastT = 0; const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  const knock = (t, r, p) => { tone(t, { f: 210 * r, f2: 170 * r, a: 0.002, peak: 0.26, dec: 0.14, p, wet: 0.3 }); tone(t, { f: 520 * r, type: 'triangle', a: 0.001, peak: 0.06, dec: 0.05, p }); hiss(t, { f: 2200, q: 2, a: 0.001, peak: 0.08, dec: 0.025, p }); };
  const thunk = (t, r, p) => { tone(t, { f: 95 * r, f2: 70 * r, a: 0.004, peak: 0.34, dec: 0.28, p, wet: 0.35 }); knock(t + 0.005, r * 0.8, p); hiss(t + 0.02, { f: 600, type: 'lowpass', a: 0.01, peak: 0.1, dec: 0.25, p }); knock(t + rnd(0.11, 0.15), r * 1.05, p * 0.6); };
  const clink = (t, r, p) => { hiss(t, { f: 3600 * r, q: 3, a: 0.001, peak: 0.12, dec: 0.03, p, wet: 0.25 }); tone(t, { f: 880 * r, a: 0.001, peak: 0.05, dec: 0.05, p, wet: 0.2 }); };
  const rustle = (t, r, p) => { hiss(t, { f: 4200, q: 0.6, a: 0.05, peak: 0.13, dec: 0.22, p, wet: 0.15 }); crackle(t + 0.02, 7, 0.2, 5200, 0.06, p); tone(t + 0.16, { f: 620 * r, f2: 760 * r, a: 0.004, peak: 0.07, dec: 0.08, p, wet: 0.3 }); };
  const bloop = (t, r, p) => { tone(t, { f: 260 * r, f2: 720 * r, a: 0.004, peak: 0.2, dec: 0.1, p, wet: 0.3 }); tone(t + 0.07, { f: 420 * r, f2: 980 * r, a: 0.003, peak: 0.1, dec: 0.07, p, wet: 0.3 }); hiss(t, { f: 900, type: 'lowpass', a: 0.04, peak: 0.07, dec: 0.3, p, wet: 0.2 }); };
  const pop = (t, r, p) => { tone(t, { f: 640 * r, f2: 330 * r, a: 0.002, peak: 0.18, dec: 0.08, p, wet: 0.3 }); hiss(t, { f: 2500, q: 1, a: 0.001, peak: 0.05, dec: 0.02, p }); };
  const tink = (t, r, p) => { tone(t, { f: 2093 * r, a: 0.001, peak: 0.08, dec: 0.5, p, wet: 0.4 }); tone(t, { f: 3136 * r, a: 0.001, peak: 0.04, dec: 0.3, p, wet: 0.4 }); };
  const whoosh = (t, r, p) => { hiss(t, { f: 3200, f2: 500, q: 0.9, a: 0.05, peak: 0.12, dec: 0.25, p, wet: 0.2 }); };
  const KIND = { room: thunk, shape: thunk, barn: thunk, silo: thunk, windmill: thunk, treehouse: thunk, hammock: knock, fence: knock, path: clink, pond: bloop, erase: whoosh, lamp: tink, lantern: tink, campfire: rustle, firewood: knock };
  const kindOf = t => KIND[t] || (/flower|bush|tree|pine|oak|apple|wheat|corn|veg|hay|ivy|fern/.test(t) ? rustle : pop);
  function build(t, n = 1) { if (!ac || !on) return; const now = ac.currentTime; if (now - lastT < 0.045) return; ladder = now - lastB < 1.6 ? Math.min(PENTA.length - 1, ladder + 1) : 0; lastB = lastT = now;
    const f = kindOf(t), many = Math.min(n, t === 'fence' || t === 'path' ? 5 : 1);
    for (let i = 0; i < many; i++) { const r = Math.pow(2, (PENTA[Math.min(PENTA.length - 1, ladder + i)]) / 12) * rnd(0.97, 1.03); f(now + i * 0.055, r, rnd(-0.25, 0.25)); } }
  function fell(n) { if (!ac || !on) return; const now = ac.currentTime; for (let q = 0; q < Math.min(n, 12); q++) { const t = now + 0.25 + q * 0.14, p = rnd(-0.5, 0.5);
      hiss(t, { f: 700, f2: 300, q: 4, a: 0.2, peak: 0.05, dec: 0.4, p, wet: 0.3 }); tone(t + 0.62, { f: 70, f2: 48, a: 0.005, peak: 0.3, dec: 0.35, p, wet: 0.4 }); rustle(t + 0.66, 0.8, p); } }
  function mow(n) { if (!ac || !on) return; const now = ac.currentTime; for (let q = 0; q < n; q++) hiss(now + q * 0.07, { f: 5200, q: 0.7, a: 0.03, peak: 0.07, dec: 0.12, p: rnd(-0.6, 0.6), wet: 0.1 }); }
  const no = () => { if (!ac || !on) return; const t = ac.currentTime; tone(t, { f: 180, f2: 150, a: 0.004, peak: 0.12, dec: 0.09, wet: 0.2 }); tone(t + 0.09, { f: 150, f2: 120, a: 0.004, peak: 0.1, dec: 0.1, wet: 0.2 }); };
  // 29 Nov (Dev: the made-in-code footsteps "so bad"): real recorded footsteps, Kenney's Impact Sounds (CC0), 20 tiny mono files in map/sfx (~100 KB),
  // loaded after your first tap. Grass and forest leaves = grass, dirt and sand = soft crunch (snow), stone = concrete, decks = wood. The car stays quiet until a good engine sound is found.
  const CAR_ON = false, SAMP = { grass: [], wood: [], concrete: [], snow: [] }, SURF2 = { grass: 'grass', leaf: 'grass', dirt: 'snow', sand: 'snow', stone: 'concrete', wood: 'wood' }; let STEPS_ON = false;
  function loadSteps() { Object.keys(SAMP).forEach(m => { for (let i = 0; i < 5; i++) fetch('sfx/step_' + m + '_00' + i + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
    .then(buf => { SAMP[m].push(buf); if (SAMP.grass.length >= 2) STEPS_ON = true; }).catch(() => {}); }); }
  let lastS = null;
  // 29 Nov eve (physics pass 1): knocks for things you kick or bump (Kenney impactSoft / impactPlank, CC0), and a splash made from filtered noise
  const HIT = { ball: [], crate: [] };
  function loadHits() { Object.keys(HIT).forEach(m => { for (let i = 0; i < 3; i++) fetch('sfx/hit_' + m + '_00' + i + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => HIT[m].push(buf)).catch(() => {}); }); }
  function hit(kind, v, x, z) { if (!ac || !on) return; const list = HIT[kind] || HIT.ball, d = Math.hypot(x - px, z - pz); if (!list.length || d > 40) return; const vol = Math.min(1, v) * Math.max(0, 1 - d / 40); if (vol < 0.03) return;
    const t = ac.currentTime, src = ac.createBufferSource(); src.buffer = list[Math.floor(Math.random() * list.length)]; src.playbackRate.value = rnd(0.88, 1.1) * (kind === 'ball' ? 1 + (1 - Math.min(1, v)) * 0.25 : 1); const g = ac.createGain(); g.gain.value = 0.55 * vol;
    const sx = x - px, sz = z - pz, p = Math.max(-0.8, Math.min(0.8, (sx * Math.cos(yaw) - sz * Math.sin(yaw)) / 12)); src.connect(g); pan(g, -p, 0.15); src.start(t); }
  function splash(v, x, z) { if (!ac || !on) return; const d = Math.hypot(x - px, z - pz); if (d > 40) return; const k = Math.min(1, v) * Math.max(0, 1 - d / 40), t = ac.currentTime; if (k < 0.04) return;
    hiss(t, { f: 1800, f2: 500, type: 'lowpass', q: 0.8, a: 0.01, peak: 0.22 * k, dec: 0.35, wet: 0.25 }); crackle(t + 0.03, 10, 0.3, 3800, 0.07 * k, 0); tone(t, { f: 380, f2: 900, a: 0.004, peak: 0.05 * k, dec: 0.06, wet: 0.3 }); }
  function stepS(t, s, p, v) { const list = SAMP[SURF2[s] || 'grass']; if (!list.length) return; let b; do { b = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && b === lastS); lastS = b;
    const src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = rnd(0.9, 1.08); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = s === 'leaf' ? 5200 : 7000; const g = ac.createGain(); g.gain.value = 0.42 * v; src.connect(f); f.connect(g); pan(g, p, 0.08); src.start(t); }
  const thud = () => { if (!ac || !on || !STEPS_ON) return; const t = ac.currentTime, s = surf(px, pz); stepS(t, s, -0.1, 1.2); stepS(t + 0.04, s, 0.1, 0.9); };
  // the world underneath: wind (always), birds by day, crickets at night, water when you are near it, the car's engine
  let wind = null, water = null, eng = null, birdT = 2, crickT = 0;
  function loop(f, type, q) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0.0001; s.connect(fl); fl.connect(g); g.connect(out); s.start(); return { g, fl }; }
  function beds() { wind = loop(380, 'lowpass', 0.6); water = loop(650, 'lowpass', 0.8);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; fl.type = 'lowpass'; fl.frequency.value = 300; g.gain.value = 0.0001; o1.connect(fl); o2.connect(fl); fl.connect(g); g.connect(out); o1.start(); o2.start(); eng = { o1, o2, fl, g }; }
  function chirp(t, p) { const base = rnd(2600, 4200), n = 2 + Math.floor(Math.random() * 4), sp = rnd(0.06, 0.12);
    for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(); o.frequency.value = base * rnd(0.9, 1.15); lf.frequency.value = rnd(25, 45); lg.gain.value = base * 0.08; lf.connect(lg); lg.connect(o.frequency);
      const tt = t + i * sp; env(g, tt, 0.01, 0.035, rnd(0.04, 0.09)); o.connect(g); pan(g, p, 0.35); o.start(tt); lf.start(tt); o.stop(tt + 0.15); lf.stop(tt + 0.15); } }
  function cricket(t, p) { for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 4400; const tt = t + i * 0.045; env(g, tt, 0.004, 0.018, 0.025); o.connect(g); pan(g, p, 0.2); o.start(tt); o.stop(tt + 0.05); } }
  // what's under your feet
  function surf(x, z) { const f = fget(x, z); if (f && f[0] !== FNO && (f[2] !== FNO ? f[0] > f[2] + 20 : f[0] > 40)) return 'wood'; if (FO && FO.d(x, z) < 1) return FOR.trailD && FOR.trailD(x, z) < 2.5 ? 'dirt' : 'leaf';
    const k = tkey(x, z), Gr = ground.get(k); if (!Gr) return 'grass'; const v = Gr[Math.floor(z - kZ(k) * TILE) * TILE + Math.floor(x - kX(k) * TILE)]; return v === 2 ? (z < COAST.shore + 60 ? 'sand' : 'stone') : 'grass'; }
  const nearWater = (x, z) => { let w = 0; for (let a = 0; a < 8; a++) for (const r of [4, 9, 15]) if (wetAt(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) { w += r === 4 ? 1 : r === 9 ? 0.6 : 0.3; break; } return Math.min(1, w / 4); };
  let lx = null, lz = 0, walked = 0, foot = 1, wetT = 0, wetV = 0, ambT = 0;
  function tick(dt) { if (!ac || !on) return; const t = ac.currentTime;
    // footsteps by distance walked (a step every ~0.8 m walking, ~1.2 m running)
    if (lx === null) { lx = px; lz = pz; } const mv = Math.hypot(px - lx, pz - lz); lx = px; lz = pz;
    if (STEPS_ON && !driving && !DR.on && !sitting && !(jumpT > 0) && mv < 2) { walked += mv; const run = mv / Math.max(dt, 1e-3) > 6.5, stride = run ? 1.25 : 0.8; if (walked > stride) { walked = 0; foot = -foot; stepS(t + 0.005, surf(px, pz), foot * 0.12, run ? 1.1 : 0.85); } } else walked = 0;
    // the world's hum
    const day = night < 0.5, open = FO && FO.d(px, pz) < 1 ? 0.7 : 1; if ((wetT -= dt) <= 0) { wetT = 0.5; wetV = nearWater(px, pz); }
    const ws = 0.03 + 0.025 * Math.max(0, Math.sin(lifeT * 0.23) * Math.sin(lifeT * 0.11 + 1)), wz = (DR.on ? 0.6 : 1) * (CZ.amb === false ? 0 : 1);   /* 7 Dec: Settings, Ambience off = no wind, water, birds or crickets */
    wind.g.gain.setTargetAtTime(ws * open * wz, t, 0.6); wind.fl.frequency.setTargetAtTime(300 + ws * 4000, t, 0.8);
    water.g.gain.setTargetAtTime((CZ.amb === false ? 0 : 1) * wetV * (0.05 + 0.03 * Math.sin(lifeT * 0.7) * Math.sin(lifeT * 0.37)), t, 0.5);
    if ((birdT -= dt) <= 0) { birdT = rnd(1.5, 6) / (FO && FO.d(px, pz) < 1 ? 2 : 1); if (day && CZ.amb !== false) chirp(t + 0.05, rnd(-0.8, 0.8)); }
    if (!day && CZ.amb !== false && (crickT -= dt) <= 0) { crickT = rnd(0.35, 1.1); cricket(t + 0.02, rnd(-0.7, 0.7)); }
    // the car: a soft little engine that rises with speed, tyres hiss on the road
    const sp = driving && CAR_ON ? Math.abs(CAR.v) : 0, eg = driving && CAR_ON ? 0.035 + sp * 0.003 : 0.0001;
    eng.g.gain.setTargetAtTime(eg, t, 0.15); eng.o1.frequency.setTargetAtTime(38 + sp * 5.5, t, 0.12); eng.o2.frequency.setTargetAtTime(19 + sp * 2.75, t, 0.12); eng.fl.frequency.setTargetAtTime(220 + sp * 45, t, 0.15);
    if (driving && CAR_ON && sp > 3 && (ambT -= dt) <= 0) { ambT = 0.18; hiss(t, { f: 1100, q: 0.6, a: 0.06, peak: Math.min(0.05, sp * 0.003), dec: 0.2, wet: 0 }); } }
  function set(v) { on = v; LS.set('vin_snd', v ? 1 : 0); if (v) { start(); if (ac) ac.resume(); } else if (ac) ac.suspend(); }
  return { build, fell, mow, thud, no, hit, splash, tick, set, quiet: q => { if (!ac) return; if (q) ac.suspend(); else if (on) ac.resume(); }, on: () => on, surf, dbg: () => ({ ac: ac ? ac.state : 'none', on, under: surf(px, pz), steps: STEPS_ON, n: Object.values(SAMP).map(a => a.length).join('') }) };
})();
CZ.sfx = (k, a, b, c, d) => { if (k === 'dbg') return SFX.dbg(); try { if (k === 'build') SFX.build(a, b); else if (k === 'fell') SFX.fell(a); else if (k === 'mow') SFX.mow(a); else if (k === 'thud') SFX.thud(); else if (k === 'hit') SFX.hit(a, b, c, d); else if (k === 'splash') SFX.splash(a, b, c); else if (k === 'no') SFX.no(); } catch (e) {} };
{ const box = document.createElement('div'); box.id = 'czSnd'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Sound');
  const h = document.createElement('h3'); h.textContent = 'Sound'; const tm = $('czTimes'); tm.after(h); h.after(box);
  [['On', true], ['Off', false]].forEach(([t, v]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', SFX.on() === v); b.onclick = () => { SFX.set(v); box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }; box.appendChild(b); }); }
// building juice: a little dust puff (and a few sparkles for living things) where you place something
const BFX = []; { const dustM = new T.MeshBasicMaterial({ color: 0xf1e6cf, transparent: true, opacity: 0.8, depthWrite: false }), leafM = new T.MeshBasicMaterial({ color: 0xa9d46b, transparent: true, opacity: 0.85, depthWrite: false }), G = new T.IcosahedronGeometry(1, 0);
  CZ.buildFx = (x, z, kind) => { if (RM) return; const g = new T.Group(), green = /flower|bush|tree|pine|oak|apple|wheat|corn|veg|hay/.test(kind), n = green ? 7 : 6;
    for (let i = 0; i < n; i++) { const m = new T.Mesh(G, (green && i % 2 ? leafM : dustM).clone()), a = i / n * 6.283 + Math.random(); m.position.set(Math.cos(a) * 0.4, 0.25, Math.sin(a) * 0.4); m.userData.v = [Math.cos(a) * 1.6, 1.4 + Math.random(), Math.sin(a) * 1.6]; m.scale.setScalar(0.28); g.add(m); }
    g.position.set(x, 0.2, z); S3.add(g); BFX.push({ g, t: 0 }); if (BFX.length > 24) { const o = BFX.shift(); S3.remove(o.g); o.g.children.forEach(m => m.material.dispose()); } }; }
function stepBfx(dt) { for (let q = BFX.length - 1; q >= 0; q--) { const f = BFX[q]; f.t += dt; const k = f.t / 0.55;
    f.g.children.forEach(m => { const v = m.userData.v; m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt; v[1] -= 3 * dt; v[0] *= 0.92; v[2] *= 0.92; m.scale.setScalar(0.28 + k * 0.4); m.material.opacity = 0.85 * Math.max(0, 1 - k); });
    if (k >= 1) { S3.remove(f.g); f.g.children.forEach(m => m.material.dispose()); BFX.splice(q, 1); } } }

// ---------- 6l. LUSH GRASS (Dev, 29 Nov: "grass like this all over the place"; redone the same evening after "what is this man") ----------
// Soft, short tufts on the free green land around you. They take their colour from the ground right under them, so they melt into it
// (no hard edge where two greens meet), with gentle fresh / golden / cool patches on top. They sway, a gust rolls through now and then, and they part around you.
// WHERE: each time the grass refreshes, the game takes a tiny photo of the ground straight from above (only what lies flat on the ground: people,
// cars and walls are cut away) and grass grows only where that photo is really green. So never on car parks, painted paths, sand or plazas.
// COST: only a circle around you (phones 24 m, laptops 32 m), thinner towards the edge, 2 triangles per blade. About half of the first version.
let TERR = null;
const GRASS = (() => { const R = PHONE ? 24 : 32, CELL = 6, DENS = PHONE ? 2.0 : 2.4, MAXN = Math.ceil(Math.PI * R * R * DENS * 0.8);
  const P = [], C = [], Nn = [], BL = 5;
  for (let b = 0; b < BL; b++) { const a = b / BL * Math.PI * 2 + b * 0.7, r = 0.05 + (b % 3) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.28 + ((b * 37) % 10) / 10 * 0.24, w = 0.05, la = a + 1.3, lean = 0.07 + (b % 2) * 0.08;
    const qx = Math.cos(la), qz = Math.sin(la), tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, tw = 0.014;
    P.push(x - qx * w, 0, z - qz * w, x + qx * w, 0, z + qz * w, tx + qx * tw, h, tz + qz * tw,   x - qx * w, 0, z - qz * w, tx + qx * tw, h, tz + qz * tw, tx - qx * tw, h, tz - qz * tw);   // a soft tapered blade with a blunt tip
    C.push(0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.16, 1.16, 1.16, 0.7, 0.7, 0.7, 1.16, 1.16, 1.16, 1.16, 1.16, 1.16); for (let k = 0; k < 6; k++) Nn.push(0, 1, 0); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
  const uC = { value: new T.Vector3() }, uR = { value: R };
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.onBeforeCompile = sh => { sh.uniforms.uWT = WT; sh.uniforms.uPl = UPL; sh.uniforms.uC = uC; sh.uniforms.uR = uR;
    sh.vertexShader = 'uniform float uWT;\nuniform vec3 uPl;\nuniform vec3 uC;\nuniform float uR;\nvarying float vSheen;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 gp = vec4(transformed, 1.0); vec4 o4 = vec4(0.0, 0.0, 0.0, 1.0);
      #ifdef USE_INSTANCING
      gp = instanceMatrix * gp; o4 = instanceMatrix * o4;
      #endif
      gp = modelMatrix * gp; o4 = modelMatrix * o4;
      float tip = clamp(position.y / 0.52, 0.0, 1.0); tip *= tip; vec2 w = o4.xz;
      float gust = smoothstep(0.25, 1.0, sin(dot(w, vec2(0.045, 0.03)) - uWT * 0.9));
      vec2 d = vec2(0.82, 0.57) * (sin(uWT * 2.1 + w.x * 0.6 + w.y * 0.45) * 0.045 + sin(uWT * 3.7 + w.y * 1.3 + w.x * 0.2) * 0.02 + gust * 0.14) * tip;
      vec2 pv = w - uPl.xz; float pd = length(pv) + 1e-4, push = (1.0 - smoothstep(0.3, 1.2, pd)) * tip * step(abs(uPl.y - o4.y), 1.5);
      d += pv / pd * push * 0.3; gp.xz += d; gp.y -= push * 0.16 + gust * 0.04 * tip;
      float fe = 1.0 - smoothstep(uR * 0.6, uR - 2.0, length(w - uC.xz)); gp.y = o4.y + (gp.y - o4.y) * fe;
      vSheen = gust * tip * 0.14 + tip * 0.03;
      vec4 mvPosition = viewMatrix * gp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vSheen;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + vSheen;').split('( gl_FrontFacing )').join('( true )'); };   // both sides lit like the ground (normals point up)
  mat.customProgramCacheKey = () => 'grass2';
  const mesh = new T.InstancedMesh(g, mat, MAXN); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = !PH; mesh.castShadow = false;
  const colA = new Float32Array(MAXN * 3); mesh.instanceColor = new T.InstancedBufferAttribute(colA, 3); S3.add(mesh);
  // ground photo from above: 128 x 128 px over (2R + 8) m. The camera sits 1.5 m up and sees only the last 0.5 m above the ground (near plane), so walls,
  // people and cars are cut away. sRGB like the screen, so the same shaders are reused (no extra compiling). A white card in one corner tells us the light.
  const MS = 128, W = 2 * R + 8, PX = W / MS, rt = new T.WebGLRenderTarget(MS, MS); rt.texture.encoding = T.sRGBEncoding;
  const ocam = new T.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, 1, 30); ocam.up.set(0, 0, -1);
  const card = new T.Mesh(new T.PlaneGeometry(PX * 5, PX * 5).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0xffffff })); card.visible = false; card.frustumCulled = false; S3.add(card);
  const pix = new Uint8Array(MS * MS * 4), LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  const alb = new Float32Array(MS * MS * 3), tmpB = new Float32Array(MS * MS * 3), green = new Uint8Array(MS * MS); let mx = 0, mz = 0;
  function photo(x, z) { mx = x; mz = z; ocam.position.set(x, 1.5, z); ocam.lookAt(x, 0, z); ocam.updateMatrixWorld();
    card.position.set(x - W / 2 + PX * 2.5, 0.42, z + W / 2 - PX * 2.5); card.visible = true; mesh.visible = false;
    const au = R3.shadowMap.autoUpdate; R3.shadowMap.autoUpdate = false; const prev = R3.getRenderTarget();
    R3.setRenderTarget(rt); R3.clear(); R3.render(S3, ocam); R3.readRenderTargetPixels(rt, 0, 0, MS, MS, pix); R3.setRenderTarget(prev);
    R3.shadowMap.autoUpdate = au; card.visible = false; mesh.visible = true;
    let Lr = 0, Lg = 0, Lb = 0; for (const [i, j] of [[2, 2], [2, 3], [3, 2], [3, 3]]) { const o = (j * MS + i) * 4; Lr += LIN[pix[o]]; Lg += LIN[pix[o + 1]]; Lb += LIN[pix[o + 2]]; }
    Lr = Math.max(Lr / 4, 0.05); Lg = Math.max(Lg / 4, 0.05); Lb = Math.max(Lb / 4, 0.05);
    for (let p = 0; p < MS * MS; p++) { const a = LIN[pix[p * 4]] / Lr, b2 = LIN[pix[p * 4 + 1]] / Lg, c = LIN[pix[p * 4 + 2]] / Lb; alb[p * 3] = a; alb[p * 3 + 1] = b2; alb[p * 3 + 2] = c;
      green[p] = (b2 > a * 1.1 && b2 > c * 1.3 && b2 > 0.06 && b2 < 0.95) ? 1 : 0; }
    // soft colour: a 17 x 17 px (about 8 m) box blur, so where two greens meet the grass changes colour gently
    const B = 8; for (const [src, dst, dx, dy] of [[alb, tmpB, 1, 0], [tmpB, alb, 0, 1]]) for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) { let r = 0, gg = 0, bb = 0, n = 0;
      for (let k = -B; k <= B; k++) { const ii = i + k * dx, jj = j + k * dy; if (ii < 0 || jj < 0 || ii >= MS || jj >= MS) continue; const q = (jj * MS + ii); if (!green[q]) continue; r += src[q * 3]; gg += src[q * 3 + 1]; bb += src[q * 3 + 2]; n++; }
      const o = (j * MS + i) * 3; if (n) { dst[o] = r / n; dst[o + 1] = gg / n; dst[o + 2] = bb / n; } else { dst[o] = src[o]; dst[o + 1] = src[o + 1]; dst[o + 2] = src[o + 2]; } } }
  const at = (x, z) => { const i = Math.floor((x - mx + W / 2) / PX), j = Math.floor((mz + W / 2 - z) / PX); return (i < 2 || j < 2 || i >= MS - 2 || j >= MS - 2) ? -1 : j * MS + i; };
  const isGreen = (x, z) => { const p = at(x, z); if (p < 0 || !green[p]) return false; return green[p - 2] && green[p + 2] && green[p - 2 * MS] && green[p + 2 * MS]; };   // about 1 m in from any edge
  // patch colours (linear): fresh, golden-dry, cool
  const lc = h => { const c = new T.Color(h); c.convertSRGBToLinear(); return c; }, FRESH = lc('#86c43c'), DRY = lc('#b8c255'), COOL = lc('#55a957'), tmp = new T.Color();
  const hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, z) => 0.5 + 0.5 * Math.sin(x * 0.031 + Math.sin(z * 0.023) * 2.1) * Math.sin(z * 0.027 + Math.sin(x * 0.019) * 1.7);
  const ok = (x, z) => { if (Math.abs(x) > 7800 || z < COAST.shore + 14) return false; if (CZ.apMask && CZ.apMask(x, z)) return false;   // 6 Dec: no grass blades on the airport and its roads
    if (FO && FO.d(x, z) < 1) { if (FOR.trailD && FOR.trailD(x, z) < 2.6) return false; for (const p of FOR.plotsNear(x, z)) if (p.user && FOR.inPlot(p, x, z, 1)) return false; return hs(x, z, 9) < 0.45; }
    if (RAN.inside(x, z)) { const pl = RAN.plotHere && RAN.plotHere(x, z), inP = pl && RAN.inPlot && RAN.inPlot(pl, x, z, -1.2);
      if (RAN.townAt(x, z)) return !!(inP && !pl.user);   // in Ranch Town: the free plots are meadow, the streets and squares stay clear
      if ((RAN.laneD && RAN.laneD(x, z) < 3.2) || (RAN.solidB && RAN.solidB(x, z))) return false; if (pl && pl.user && RAN.inPlot && RAN.inPlot(pl, x, z, 1)) return false; return true; }
    const code = (x, z) => { const k = tkey(x, z), Gr = ground.get(k); if (!Gr) return 7; const i = Math.floor(z - kZ(k) * TILE) * TILE + Math.floor(x - kX(k) * TILE), Tx = texGround.get(k); return Tx && Tx[i] ? 9 : Gr[i]; };
    const gc = (x, z) => { const c = code(x, z); return c === 0 || c === 1; }; if (!gc(x, z) || !gc(x + 1.6, z) || !gc(x - 1.6, z) || !gc(x, z + 1.6) || !gc(x, z - 1.6)) return false;   // not on water, paving or 'other' ground (the photo above then also checks the paint)
    if (Math.abs(x) < 6 && z > 22 && z < 52) return false;   // the walk in under the Welcome arch
    for (const [w, d, rx, rz] of roadsNear(x, z)) if (Math.abs(x - rx) <= w / 2 + 2.6 && Math.abs(z - rz) <= d / 2 + 2.6) return false;   // a soft verge along roads and walks
    return !!(CZ.okGrass && CZ.okGrass(x, z)); };
  const RH = new Map(); ((window.VIN_MAPDATA || {}).roads || []).forEach(r => { const [w, d, x, z] = r; for (let i = Math.floor((x - w / 2 - 3) / 32); i <= Math.floor((x + w / 2 + 3) / 32); i++) for (let j = Math.floor((z - d / 2 - 3) / 32); j <= Math.floor((z + d / 2 + 3) / 32); j++) { const k = i + ',' + j; (RH.get(k) || RH.set(k, []).get(k)).push(r); } });
  const roadsNear = (x, z) => RH.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)) || [];
  const cells = new Map(); let cx0 = 1e9, cz0 = 1e9;
  function cell(i, j) { const k = i + ',' + j; let c = cells.get(k); if (c) return c; const out = [], n = Math.round(CELL * CELL * DENS);
    for (let q = 0; q < n; q++) { const x = (i + hs(i, j, q)) * CELL, z = (j + hs(j, i, q + 77)) * CELL; if (!ok(x, z)) continue;
      const nn = noise(x, z), d = hs(x, z, 3); tmp.copy(FRESH).lerp(nn > 0.55 ? DRY : COOL, Math.abs(nn - 0.55) * 1.6).multiplyScalar(0.92 + d * 0.16);
      out.push(x, z, hs(x, z, 5) * 6.283, 0.75 + hs(x, z, 6) * 0.55, tmp.r, tmp.g, tmp.b, hs(x, z, 11)); }
    c = new Float32Array(out); cells.set(k, c); if (cells.size > 900) { for (const kk of cells.keys()) { cells.delete(kk); if (cells.size < 600) break; } } return c; }
  function rebuild(x, z) { cx0 = x; cz0 = z; photo(x, z); uC.value.set(x, 0, z); const M = mesh.instanceMatrix.array; let n = 0, nS = 0, nF = 0; const r = Math.ceil(R / CELL);
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), Y = 0.16, R0 = R * 0.4;
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) { const c = cell(i, j);
      for (let q = 0; q < c.length && n < MAXN; q += 8) { const dx = c[q] - x, dz = c[q + 1] - z, dd = Math.sqrt(dx * dx + dz * dz); if (dd > R) continue;
        if (dd > R0 && c[q + 7] > 1 - 0.65 * (dd - R0) / (R - R0)) continue;   // thinner towards the edge of the circle
        nS++; const p = at(c[q], c[q + 1]); if (p < 0 || !isGreen(c[q], c[q + 1])) { nF++; continue; }
        let ty = 0; if (TERR && TERR.sq.size) { if (TERR.wDepth(c[q], c[q + 1]) > 0.01) continue; ty = TERR.hAt(c[q], c[q + 1]); if (Math.abs(ty) > 0.35) continue; }   // 30 Nov: none in lakes or on dug/raised ground (hills get their own grass later)
        const s = c[q + 3], co = Math.cos(c[q + 2]) * s, si = Math.sin(c[q + 2]) * s, b = n * 16;
        M[b] = co; M[b + 1] = 0; M[b + 2] = -si; M[b + 3] = 0; M[b + 4] = 0; M[b + 5] = s; M[b + 6] = 0; M[b + 7] = 0; M[b + 8] = si; M[b + 9] = 0; M[b + 10] = co; M[b + 11] = 0; M[b + 12] = c[q]; M[b + 13] = Y + ty; M[b + 14] = c[q + 1]; M[b + 15] = 1;
        const lum = c[q + 4] * 0.3 + c[q + 5] * 0.6 + c[q + 6] * 0.1, gl = alb[p * 3] * 0.3 + alb[p * 3 + 1] * 0.6 + alb[p * 3 + 2] * 0.1, k2 = gl / Math.max(lum, 1e-3);   // the ground's colour, with the patch's hue mixed in at the ground's brightness
        colA[n * 3] = alb[p * 3] * 0.6 + c[q + 4] * k2 * 0.4; colA[n * 3 + 1] = alb[p * 3 + 1] * 0.6 + c[q + 5] * k2 * 0.4; colA[n * 3 + 2] = alb[p * 3 + 2] * 0.6 + c[q + 6] * k2 * 0.4; n++; } }
    mesh.count = n; dbg = [nS, nF, n]; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  let dbg = null;
  return { dbg: () => dbg, step: () => { mesh.visible = !DR.on && !RM; if (!mesh.visible) return; const x = driving ? CAR.x : px, z = driving ? CAR.z : pz; if (Math.hypot(x - cx0, z - cz0) > (driving ? 8 : 4)) rebuild(x, z); },
    reset: () => { cells.clear(); cx0 = 1e9; }, n: () => mesh.count, max: MAXN, mesh, tris: () => mesh.count * BL * 2, rt, pix, green }; })();
// 29 Nov eve: the same 'photo from above' for the small nature (trees, bushes, flowers) when a square is built, so none land on a car park
// or a painted path either (Dev's phone showed a tree and flowers on the beach car park). 1 px = 1 m over the whole 128 m square.
CZ.topMask = (() => { const MS = TILE + 16, rt = new T.WebGLRenderTarget(MS, MS); rt.texture.encoding = T.sRGBEncoding; const pix = new Uint8Array(MS * MS * 4);   // 8 m spare on each side: a grove may spill over the edge
  const ocam = new T.OrthographicCamera(-MS / 2, MS / 2, MS / 2, -MS / 2, 1, 30); ocam.up.set(0, 0, -1);
  return (ox, oz) => { const out = new Uint8Array(MS * MS), x = ox + TILE / 2, z = oz + TILE / 2, x0 = x - MS / 2, z0 = z - MS / 2; ocam.position.set(x, 1.5, z);   /* 9 Dec (perf): its own buffer, so a finished mask can be kept */ ocam.lookAt(x, 0, z); ocam.updateMatrixWorld();
    const au = R3.shadowMap.autoUpdate, prev = R3.getRenderTarget(), gv = CZ.grass && CZ.grass.mesh ? CZ.grass.mesh.visible : null; R3.shadowMap.autoUpdate = false; if (gv != null) CZ.grass.mesh.visible = false;
    R3.setRenderTarget(rt); R3.clear(); R3.render(S3, ocam); R3.readRenderTargetPixels(rt, 0, 0, MS, MS, pix); R3.setRenderTarget(prev); R3.shadowMap.autoUpdate = au; if (gv != null) CZ.grass.mesh.visible = gv;
    for (let p = 0; p < MS * MS; p++) { const r = pix[p * 4], g = pix[p * 4 + 1], b = pix[p * 4 + 2]; out[p] = (g > r * 1.06 && g > b * 1.2 && g > 30) ? 1 : 0; }   // sRGB: green ground, under any daylight
    // row 0 of the photo is its far (+z) edge: (i, j) -> world (x0 + i, z0 + MS - 1 - j)
    return (wx, wz) => { const i = Math.floor(wx - x0), j = MS - 1 - Math.floor(wz - z0); if (i < 0 || j < 0 || i >= MS || j >= MS) return true; return !!out[j * MS + i]; }; }; })();
// ---------- 6p. NATURAL BEACH EDGES (Dev, 30 Nov: "it should not look like someone pasted that area from nowhere") ----------
// Fills the coast sand map (BCH) from a top-down photo of each beach square near you (taken 3 times as the square's pictures stream in),
// and grows dune grass and a few low bushes on the sand next to grass (thick right at the edge, thinning out onto the sand), swaying in the wind.
const BEACH = (() => { const { XA, ZA, W, H, data, tex, U } = BCH, PS = TILE + 16, rt = new T.WebGLRenderTarget(PS, PS); rt.texture.encoding = T.sRGBEncoding;
  const pix = new Uint8Array(PS * PS * 4), ocam = new T.OrthographicCamera(-PS / 2, PS / 2, PS / 2, -PS / 2, 1, 30); ocam.up.set(0, 0, -1);
  const hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const shot = new Map(); let chkT = 0, dirty = false, lastX = 1e9, lastZ = 1e9, placeT = 0;
  function photo(k) { const ox = kX(k) * TILE, oz = kZ(k) * TILE, cx = ox + TILE / 2, cz = oz + TILE / 2, x0 = cx - PS / 2, z0 = cz - PS / 2;
    ocam.position.set(cx, 1.5, cz); ocam.lookAt(cx, 0, cz); ocam.updateMatrixWorld();
    const au = R3.shadowMap.autoUpdate, prev = R3.getRenderTarget(), gm = CZ.grass && CZ.grass.mesh, gv = gm ? gm.visible : false; if (gm) gm.visible = false; U.uBOn.value = 0; R3.shadowMap.autoUpdate = false;
    R3.setRenderTarget(rt); R3.clear(); R3.render(S3, ocam); R3.readRenderTargetPixels(rt, 0, 0, PS, PS, pix); R3.setRenderTarget(prev); R3.shadowMap.autoUpdate = au; U.uBOn.value = 1; if (gm) gm.visible = gv;
    for (let j = 0; j < PS; j++) { const r0 = Math.floor(z0 + PS - 1 - j - ZA); if (r0 < 0 || r0 >= H) continue;   // row 0 of the photo is its far (+z) edge
      for (let i = 0; i < PS; i++) { const c0 = Math.floor(x0 + i - XA); if (c0 < 0 || c0 >= W) continue; const p = (j * PS + i) * 4, r = pix[p], g = pix[p + 1], b = pix[p + 2], q = (r0 * W + c0) * 4;
        const sd = r > 115 && b <= r * 0.85 && g >= r * 0.82 && g <= r * 0.99 && b <= g && b >= r * 0.5, gr = g > r * 1.06 && g > b * 1.2 && g > 30;
        data[q] = sd ? 255 : 0; data[q + 1] = gr ? 255 : 0; data[q + 2] = sd ? Math.max(0, Math.min(255, (b / r - 0.66) / 0.12 * 255)) : 0; data[q + 3] = 255; } }
    tex.needsUpdate = true; dirty = true; }
  const cell = (x, z) => { const c = Math.floor(x - XA), r = Math.floor(z - ZA); return c < 0 || r < 0 || c >= W || r >= H ? -1 : (r * W + c) * 4; };
  const sandAt = (x, z) => { const q = cell(x, z); return q >= 0 && data[q] > 0; }, grassAt = (x, z) => { const q = cell(x, z); return q >= 0 && data[q + 1] > 0; };
  const DIRS = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];
  const grassDist = (x, z) => { for (let d = 1.5; d <= 7.5; d += 1.5) for (const [a, b] of DIRS) if (grassAt(x + a * d, z + b * d)) return d; return 99; };
  // dune grass tuft: 7 thin blades leaning out (darker olive at the foot, pale straw-green at the tip; green enough for the wind to move it)
  const tuftG = (() => { const P = [], C = [], c0 = new T.Color('#6f8a45'), c1 = new T.Color('#c2c98a'); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.4 * Math.sin(i * 3.1), l = 0.12 + 0.1 * (i % 3), h = 0.55 + 0.35 * ((i * 7) % 5) / 4, w = 0.035;
      const bx = Math.cos(a) * 0.05, bz = Math.sin(a) * 0.05, tx = Math.cos(a) * (l + 0.18), tz = Math.sin(a) * (l + 0.18), px2 = -Math.sin(a) * w, pz2 = Math.cos(a) * w;
      P.push(bx - px2, 0, bz - pz2, bx + px2, 0, bz + pz2, tx, h, tz); C.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; })();
  const bushG = (() => { const g = new T.IcosahedronGeometry(0.5, 0).toNonIndexed(), n = g.attributes.position.count, C = [], c = new T.Color(); for (let i = 0; i < n; i++) { c.set(i % 6 < 3 ? '#5d7f40' : '#6f9149'); C.push(c.r, c.g, c.b); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; })();
  const MAXD = PHONE ? 500 : 1100, MAXB = PHONE ? 60 : 130, mat = windify(MAT({ vertexColors: true, side: T.DoubleSide }));
  const dune = new T.InstancedMesh(tuftG, mat, MAXD), bush = new T.InstancedMesh(bushG, mat, MAXB); [dune, bush].forEach(m => { m.count = 0; m.frustumCulled = false; m.layers.set(1); m.receiveShadow = !PH; S3.add(m); });
  CAM.layers.enable(1);   // the photo cameras (layer 0 only) never see them, so they are never mistaken for grass
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  function place() { const R = PHONE ? 42 : 58, st = 1.6; let nd = 0, nb = 0;
    for (let gx = Math.floor((px - R) / st); gx <= Math.floor((px + R) / st); gx++) for (let gz = Math.floor((pz - R) / st); gz <= Math.floor((pz + R) / st); gz++) {
      const x = (gx + hs(gx, gz, 1)) * st, z = (gz + hs(gx, gz, 2)) * st; if ((x - px) ** 2 + (z - pz) ** 2 > R * R || z < COAST.shore + 8 || !sandAt(x, z)) continue;
      const dg = grassDist(x, z), pr = dg < 99 ? 0.8 * (1 - dg / 9) : 0.012; if (hs(gx, gz, 3) > pr || !walkFree(x, z)) continue;
      const big = 0.75 + hs(gx, gz, 5) * 0.6; E.set(0, hs(gx, gz, 6) * 6.283, 0); Q.setFromEuler(E);
      if (hs(gx, gz, 4) < 0.14 && dg < 4.6 && nb < MAXB) { M.compose(V.set(x, 0.02, z), Q, S.set(big * 1.4, big * 0.7, big * 1.2)); bush.setMatrixAt(nb++, M); }
      else if (nd < MAXD) { M.compose(V.set(x, 0, z), Q, S.set(big, big * (dg < 99 ? 1 : 0.7), big)); dune.setMatrixAt(nd++, M); } }
    dune.count = nd; bush.count = nb; dune.instanceMatrix.needsUpdate = bush.instanceMatrix.needsUpdate = true; lastX = px; lastZ = pz; dirty = false; }
  return { sandAt, grassAt, dune, bush, photo, shots: () => shot.size,
    step(dt) { const near = pz < ZA + H + 80 && px > XA && px < XA + W; dune.visible = bush.visible = near; if (!near || DR.on || RM) return; const now = performance.now();
      if (now > chkT) { chkT = now + 400; let best = null, bd = 1e9;
        for (let i = -2; i <= 2; i++) for (let j = -1; j <= 2; j++) { const ix = Math.floor(px / TILE) + i, iz = Math.floor(ZA / TILE) + j, oz = iz * TILE; if (oz > ZA + H || oz + TILE < ZA) continue;
          const k = kOf(ix, iz), s0 = shot.get(k) || [0, 0], tl = tiles.get(k); if (s0[0] >= 3 || now < s0[1] || !ground.has(k) || !tiles.has(k) || (tl && tl.userData.lod > 1)) continue;
          const d = Math.abs((ix + 0.5) * TILE - px); if (d < bd) { bd = d; best = k; } }
        if (best != null) { const s0 = shot.get(best) || [0, 0]; photo(best); shot.set(best, [s0[0] + 1, now + [2500, 6000, 0][s0[0]]]); } }
      if ((dirty && now > placeT) || Math.hypot(px - lastX, pz - lastZ) > 6) { placeT = now + 1200; place(); } } }; })();
CZ.beach = BEACH;
// ---------- 6q. TERRAIN + WATER (Dev, 30 Nov: "terrain tool and water tool like Cities Skylines 2"; he chose: Founder on empty land, citizens later in their own plot) ----------
// Heights and water levels on a 2 m grid per map square, only for squares someone has shaped. Everyone loads map/terrain.json.
// The editor (?cozy&terrain) has brushes: raise, lower, smooth, flatten, water (fills dug ground up to its rim), dry. Brushes only touch empty land
// (grass that is no road, path, home, plot or beach), and fade out near anything else. Save downloads terrain.json; it goes live only when it is put in the repo.
const TER = (() => { const N = 64, ST = TILE / N, NV = N + 1, NONE = -32768, sq = new Map(), kk = (ix, iz) => ix + ',' + iz;
  const get = (ix, iz, make) => { const k = kk(ix, iz); let s = sq.get(k); if (!s && make) { s = { ix, iz, h: new Float32Array(NV * NV), w: new Float32Array(NV * NV).fill(NaN), mesh: null, wmesh: null, dirty: true }; sq.set(k, s); } return s; };
  function sample(which, x, z) { const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE), s = sq.get(kk(ix, iz)); if (!s) return which === 'w' ? NaN : 0;
    const A = s[which], fx = (x - ix * TILE) / ST, fz = (z - iz * TILE) / ST, i = Math.min(N - 1, Math.floor(fx)), j = Math.min(N - 1, Math.floor(fz)), u = fx - i, v = fz - j;
    return (A[j * NV + i] * (1 - u) + A[j * NV + i + 1] * u) * (1 - v) + (A[(j + 1) * NV + i] * (1 - u) + A[(j + 1) * NV + i + 1] * u) * v; }
  const hAt = (x, z) => sample('h', x, z), wDepth = (x, z) => { const w = sample('w', x, z); return w === w ? Math.max(0, w - hAt(x, z)) : 0; };
  // ground: low-poly, grass on gentle slopes, rock on steep ones and high up, mud and sand under water
  const tmat = MAT({ vertexColors: true }), hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const wU = { uT: WT, uLit: SHU.uLit, uSun: { value: SUND }, uFog: { value: new T.Vector2(S3.fog.near, S3.fog.far) }, uSky: { value: S3.fog.color } };
  const wmat = new T.ShaderMaterial({ uniforms: wU, transparent: true, depthWrite: false, extensions: { derivatives: true },
    vertexShader: `attribute float dep; uniform float uT; varying float vD; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.y += sin(w.x * 0.7 + uT * 1.6) * sin(w.z * 0.6 - uT * 1.3) * 0.03; vD = dep; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLit; uniform vec3 uSun; uniform vec2 uFog; uniform vec3 uSky; varying float vD; varying vec3 vW;
      void main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.y < 0.0) n = -n; vec3 col = mix(vec3(0.3, 0.8, 0.74), vec3(0.06, 0.42, 0.62), smoothstep(0.0, 2.6, vD));
        col *= 0.75 + 0.35 * max(dot(n, normalize(uSun)), 0.0); vec3 v = normalize(cameraPosition - vW), r = reflect(-normalize(uSun), n); float sp = pow(max(dot(r, v), 0.0), 80.0);
        col = (col + sp * 0.6) * uLit; col = mix(col, uSky, smoothstep(uFog.x, uFog.y, length(cameraPosition.xz - vW.xz)));
        gl_FragColor = vec4(col, clamp(mix(0.45, 0.92, smoothstep(0.0, 2.0, vD)) + sp * 0.4, 0.0, 1.0) * smoothstep(0.0, 0.06, vD)); }` });
  const G0 = [124, 162, 86], ROCK = [138, 128, 112], MUD = [150, 136, 98];
  function build(s) { const ox = s.ix * TILE, oz = s.iz * TILE, P = [], C = [], WP = [], WD = []; let any = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1, H = s.h, Wl = s.w;
      for (const [p, q, r] of [[a, c, b], [b, c, d]]) { const hp = H[p], hq = H[q], hr = H[r]; if (Math.abs(hp) < 0.04 && Math.abs(hq) < 0.04 && Math.abs(hr) < 0.04) continue; any = true;
        const pos = [p, q, r].map(k => [(k % NV) * ST, H[k] + (H[k] > 0.04 ? 0.03 : 0), ((k / NV) | 0) * ST]);
        const ux = pos[1][0] - pos[0][0], uy = pos[1][1] - pos[0][1], uz = pos[1][2] - pos[0][2], vx = pos[2][0] - pos[0][0], vy = pos[2][1] - pos[0][1], vz = pos[2][2] - pos[0][2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, ny1 = Math.abs(ny) / Math.hypot(nx, ny, nz), hm = (hp + hq + hr) / 3, wl = (Wl[p] + Wl[q] + Wl[r]) / 3;
        const rk = Math.min(1, Math.max(0, (0.62 - ny1) / 0.3) * 0.85 + Math.max(0, (hm - 40) / 25)), wet = wl === wl && wl > hm - 0.1 ? 1 : 0, jit = 0.92 + hs(ox + i, oz + j, p === a ? 1 : 2) * 0.14;
        const col = [0, 1, 2].map(t => ((wet ? MUD[t] * Math.max(0.6, 1 - (wl - hm) * 0.12) : G0[t] + (ROCK[t] - G0[t]) * rk) * jit) / 255);
        for (const v of pos) { P.push(v[0], v[1], v[2]); C.push(col[0], col[1], col[2]); } }
      for (const [p, q, r] of [[a, c, b], [b, c, d]]) { const ws = [Wl[p], Wl[q], Wl[r]]; if (ws.some(w => !(w === w))) continue; if (!(ws[0] - H[p] > 0.02 || ws[1] - H[q] > 0.02 || ws[2] - H[r] > 0.02)) continue;
        for (const k of [p, q, r]) { WP.push((k % NV) * ST, Wl[k] + 0.02, ((k / NV) | 0) * ST); WD.push(Wl[k] - H[k]); } } }
    for (const m of [s.mesh, s.wmesh]) if (m) { S3.remove(m); m.geometry.dispose(); } s.mesh = s.wmesh = null;
    if (any) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
      s.mesh = new T.Mesh(g, tmat); s.mesh.position.set(ox, 0, oz); s.mesh.receiveShadow = true; s.mesh.castShadow = !PH; S3.add(s.mesh); }
    if (WP.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(WP, 3)); g.setAttribute('dep', new T.Float32BufferAttribute(WD, 1)); g.computeBoundingSphere();
      s.wmesh = new T.Mesh(g, wmat); s.wmesh.position.set(ox, 0, oz); s.wmesh.renderOrder = 1; S3.add(s.wmesh); }
    s.dirty = false; s.nat = true; }
  function natFix() { GRASS.reset(); for (const s of sq.values()) if (s.nat) { s.nat = false; const k = kOf(s.ix, s.iz), m = natTiles.get(k); if (!natTiles.has(k)) continue; if (m) { S3.remove(m); m.geometry.dispose(); } natTiles.delete(k); natCheck.delete(k); natTry.delete(k); } }   // 30 Nov: streamNature builds them again, on the new ground
  // dug spots around you, for the ground cut (TCUT)
  let cutX = 1e9, cutZ = 1e9;
  function bakeCut(force) { const W = TCUT.W, x0 = Math.floor(px / TILE) * TILE + TILE / 2 - W / 2, z0 = Math.floor(pz / TILE) * TILE + TILE / 2 - W / 2; if (!force && x0 === cutX && z0 === cutZ) return; cutX = x0; cutZ = z0;
    const D = TCUT.data; D.fill(0); let n = 0;
    for (const s of sq.values()) { const ox = s.ix * TILE, oz = s.iz * TILE; if (ox + TILE <= x0 || ox >= x0 + W || oz + TILE <= z0 || oz >= z0 + W) continue;
      for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) { const c = ox + i - x0, r = oz + j - z0; if (c < 0 || r < 0 || c >= W || r >= W) continue; if (sample('h', ox + i + 0.5, oz + j + 0.5) < -0.05 || sample('h', ox + i, oz + j) < -0.05) { D[(r * W + c) * 4] = 255; n++; } } }
    TCUT.U.uTWin.value.set(x0, z0, W, W); TCUT.tex.needsUpdate = true; }
  // load the shared file
  const b64 = a => { const u = new Uint8Array(a.buffer); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t); };
  const unb64 = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
  function load(J) { if (!J || !J.sq) return 0; for (const [k, v] of Object.entries(J.sq)) { const [ix, iz] = k.split(',').map(Number), s = get(ix, iz, true), H = unb64(v.h), Wl = v.w ? unb64(v.w) : null;
      for (let i = 0; i < NV * NV; i++) { s.h[i] = H[i] / 100; s.w[i] = Wl && Wl[i] !== NONE ? Wl[i] / 100 : NaN; } s.dirty = true; } for (const s of sq.values()) if (s.dirty) build(s); natFix(); bakeCut(true); return sq.size; }
  function dump() { const out = { v: 1, made: new Date().toISOString(), sq: {} }; for (const [k, s] of sq) { let used = false; for (let i = 0; i < NV * NV; i++) if (Math.abs(s.h[i]) > 0.02 || s.w[i] === s.w[i]) { used = true; break; } if (!used) continue;
      const H = new Int16Array(NV * NV), Wl = new Int16Array(NV * NV); for (let i = 0; i < NV * NV; i++) { H[i] = Math.round(Math.max(-300, Math.min(320, s.h[i])) * 100); Wl[i] = s.w[i] === s.w[i] ? Math.round(s.w[i] * 100) : NONE; } out.sq[k] = { h: b64(H), w: b64(Wl) }; } return out; }
  fetch('terrain.json?v=' + Date.now()).then(r => r.ok ? r.json() : null).then(J => { const n = load(J); if (n) console.log('cozy: terrain squares', n); }).catch(() => {});
  // the editor
  const MV = { on: false, dist: 110, pit: 1.05 }, FOG0 = [S3.fog.near, S3.fog.far];
  const ED = QS.has('terrain'); let tool = 'raise', size = 14, power = 1, paint = false, held = null, stroke = null, undo = [], buildT = 0, cutT = 0, msg = null;
  const editable = (x, z) => z > COAST.shore + 12 && !!CZ.okLand && CZ.okLand(x, z) && !(FOR.plotHere && FOR.inside(x, z) && FOR.plotHere(x, z)) && !(RAN.plotHere && RAN.inside(x, z) && RAN.plotHere(x, z));
  const lockF = (x, z) => { if (!editable(x, z)) return 0; let k = 0; for (const [a, b] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) if (editable(x + a, z + b)) k++; return (k / 4) ** 2; };
  const RC = new T.Raycaster(), NDC = new T.Vector2(), PL = new T.Plane(new T.Vector3(0, 1, 0), 0), HIT = new T.Vector3();
  function pick(cx, cy) { const r = R3.domElement.getBoundingClientRect(); NDC.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); RC.setFromCamera(NDC, CAM);
    const ms = [...sq.values()].map(s => s.mesh).filter(Boolean), h = RC.intersectObjects(ms, false)[0]; if (h) return [h.point.x, h.point.z]; return RC.ray.intersectPlane(PL, HIT) ? [HIT.x, HIT.z] : null; }
  function snapshot(x, z, R) { const keys = new Set(); for (let ix = Math.floor((x - R) / TILE); ix <= Math.floor((x + R) / TILE); ix++) for (let iz = Math.floor((z - R) / TILE); iz <= Math.floor((z + R) / TILE); iz++) keys.add(kk(ix, iz)); return keys; }
  function brush(x, z, dt) { const R = size, k = power; const todo = [];
    for (let ix = Math.floor((x - R) / TILE); ix <= Math.floor((x + R) / TILE); ix++) for (let iz = Math.floor((z - R) / TILE); iz <= Math.floor((z + R) / TILE); iz++) {
      const key = kk(ix, iz); if (!stroke.saved.has(key)) { const s0 = sq.get(key); stroke.saved.set(key, s0 ? { h: s0.h.slice(), w: s0.w.slice() } : null); }
      const s = get(ix, iz, true), ox = ix * TILE, oz = iz * TILE;
      for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const vx = ox + i * ST, vz = oz + j * ST, d = Math.hypot(vx - x, vz - z); if (d >= R) continue; const f0 = 0.5 + 0.5 * Math.cos(Math.PI * d / R); todo.push([s, j * NV + i, vx, vz, f0]); } }
    let ring = Infinity; if (tool === 'water' && stroke.lv == null) for (let a = 0; a < 24; a++) ring = Math.min(ring, hAt(x + Math.cos(a / 24 * 6.283) * R * 1.05, z + Math.sin(a / 24 * 6.283) * R * 1.05));
    for (const [s, i, vx, vz, f0] of todo) { const f = f0 * lockF(vx, vz); if (f <= 0) continue; const h = s.h[i];
      if (tool === 'raise') s.h[i] = Math.min(80, h + k * f * dt * 3);
      else if (tool === 'lower') s.h[i] = Math.max(-3, h - k * f * dt * 3);
      else if (tool === 'smooth') { const av = (hAt(vx + ST, vz) + hAt(vx - ST, vz) + hAt(vx, vz + ST) + hAt(vx, vz - ST)) / 4; s.h[i] = h + (av - h) * Math.min(1, f * dt * k * 6); }
      else if (tool === 'flatten') s.h[i] = h + (stroke.h0 - h) * Math.min(1, f * dt * k * 4);
      else if (tool === 'water') { if (stroke.lv == null) stroke.lv = ring - 0.15; const lv = stroke.lv, bot = lv - 0.3 - 2.6 * f;   // 30 Nov (Dev: 'water is not working'): the water brush digs its own lake (level fixed for the stroke) and fills it
        if (f > 0.12 && h > bot && h - lv < 3) s.h[i] = Math.max(bot, h - k * f * dt * 3); if (s.h[i] < lv - 0.05 && f > 0.12) s.w[i] = s.w[i] === s.w[i] ? Math.max(s.w[i], lv) : lv; }
      else if (tool === 'dry' && f > 0.2) s.w[i] = NaN;
      s.dirty = true; } }
  if (ED) { const css = document.createElement('style'); css.textContent = '#czTer{position:fixed;left:50%;top:92px;transform:translateX(-50%);z-index:300;background:rgba(255,253,246,.95);border-radius:14px;padding:8px 10px;font:600 13px system-ui;box-shadow:0 4px 18px rgba(0,0,0,.18);display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100vw - 32px)}#czTer button{border:0;border-radius:10px;padding:7px 10px;background:#eef0e6;font:inherit;cursor:pointer}#czTer button.on{background:#2f8f6f;color:#fff}#czTer input{width:80px}#czTerMsg{font-weight:500;color:#555;width:100%}';
    document.head.appendChild(css); const P = document.createElement('div'); P.id = 'czTer';
    P.innerHTML = '<button data-p="1">✋ Look</button>' + [['raise', '⛰ Raise'], ['lower', '⛏ Lower'], ['smooth', '〰 Smooth'], ['flatten', '▭ Flatten'], ['water', '💧 Water'], ['dry', '☀ Dry']].map(([t, l]) => '<button data-t="' + t + '">' + l + '</button>').join('') +
      '<button data-a="map">🗺 Map view</button>' + '<label>Size <input id="czTerS" type="range" min="4" max="40" value="14"></label><label>Power <input id="czTerK" type="range" min="2" max="20" value="10"></label><button data-a="undo">↶ Undo</button><button data-a="save">💾 Save</button><div id="czTerMsg">Terrain mode: only empty land changes. Pick a tool, tap ✋ to switch to painting, then drag on the ground.</div>';
    document.body.appendChild(P); msg = P.querySelector('#czTerMsg');
    const sync = () => P.querySelectorAll('button').forEach(b => b.classList.toggle('on', !!(b.dataset.t === tool || (b.dataset.p && paint)))); sync();
    P.querySelector('[data-p]').onclick = () => { paint = !paint; P.querySelector('[data-p]').textContent = paint ? '🖌 Painting' : '✋ Look'; sync(); };
    P.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tool = b.dataset.t; if (!paint) P.querySelector('[data-p]').onclick(); sync(); });
    P.querySelector('#czTerS').oninput = e => size = +e.target.value; P.querySelector('#czTerK').oninput = e => power = e.target.value / 10;
    P.querySelector('[data-a="undo"]').onclick = () => { const u = undo.pop(); if (!u) { msg.textContent = 'Nothing to undo.'; return; } for (const [key, v] of u) { const s = sq.get(key); if (!s) continue; if (v) { s.h.set(v.h); s.w.set(v.w); } else { s.h.fill(0); s.w.fill(NaN); } s.dirty = true; build(s); } natFix(); bakeCut(true); msg.textContent = 'Undone.'; };
    P.querySelector('[data-a="save"]').onclick = () => { const J = dump(), t = JSON.stringify(J); try { localStorage.setItem('vin_terrain_draft', t); } catch (e) {} const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'terrain.json'; a.click();
      msg.textContent = 'Saved terrain.json (' + Object.keys(J.sq).length + ' squares). Send it to Claude to put it on the map for everyone.'; };
    // 30 Nov (Dev: "give me map view not game view"): a camera from above like a city builder. Drag = move the map, wheel / pinch = zoom, two fingers or right-drag = turn.
    const mb = P.querySelector('[data-a="map"]'); mb.onclick = () => { MV.on = !MV.on; mb.classList.toggle('on', MV.on); if (MV.on) { MV.dist = 110; MV.pit = 1.05; } S3.fog.near = MV.on ? FOG0[0] + 260 : FOG0[0]; S3.fog.far = MV.on ? FOG0[1] + 300 : FOG0[1]; first = true;
      msg.textContent = MV.on ? 'Map view: drag to move, scroll or pinch to zoom, right-drag or two fingers to turn. Tap ✋ to paint.' : 'Back to walking view.'; };
    const pts = new Map(); let pinch = null;
    const pan = (dx, dy) => { const k = MV.dist / innerHeight * 1.5, s = Math.sin(yaw), c = Math.cos(yaw); px -= (dx * -c + dy * s) * k; pz -= (dx * s + dy * c) * k; };
    R3.domElement.addEventListener('pointerdown', e => { if (!MV.on || paint) return; e.stopImmediatePropagation(); e.preventDefault(); try { R3.domElement.setPointerCapture(e.pointerId); } catch (_) {} pts.set(e.pointerId, [e.clientX, e.clientY, e.button]); pinch = null; }, true);
    R3.domElement.addEventListener('pointermove', e => { if (!MV.on || paint || !pts.has(e.pointerId)) return; e.stopImmediatePropagation(); const o = pts.get(e.pointerId), dx = e.clientX - o[0], dy = e.clientY - o[1];
      if (pts.size === 1) { if (o[2] === 2) { yaw -= dx * 0.006; MV.pit = Math.max(0.55, Math.min(1.45, MV.pit + dy * 0.004)); } else pan(dx, dy); }
      else { const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]), an0 = Math.atan2(b[1] - a[1], b[0] - a[0]); o[0] = e.clientX; o[1] = e.clientY; const [a2, b2] = [...pts.values()], d1 = Math.hypot(a2[0] - b2[0], a2[1] - b2[1]), an1 = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]);
        if (d1 > 10) MV.dist = Math.max(30, Math.min(240, MV.dist * d0 / d1)); yaw += an1 - an0; return; }
      o[0] = e.clientX; o[1] = e.clientY; }, true);
    const up = e => { if (pts.delete(e.pointerId)) e.stopImmediatePropagation(); }; R3.domElement.addEventListener('pointerup', up, true); R3.domElement.addEventListener('pointercancel', up, true);
    R3.domElement.addEventListener('contextmenu', e => { if (MV.on) e.preventDefault(); });
    R3.domElement.addEventListener('wheel', e => { if (!MV.on) return; e.preventDefault(); e.stopImmediatePropagation(); MV.dist = Math.max(30, Math.min(240, MV.dist * Math.exp(e.deltaY * 0.0012))); }, { passive: false, capture: true });
    setTimeout(() => { if (!MV.on) mb.onclick(); }, 2500);   // terrain mode opens in map view
    try { const d = localStorage.getItem('vin_terrain_draft'); if (d) setTimeout(() => { load(JSON.parse(d)); msg.textContent = 'Your last saved draft is loaded.'; }, 4000); } catch (e) {}
    R3.domElement.addEventListener('pointerdown', e => { if (!paint) return; e.stopImmediatePropagation(); e.preventDefault(); held = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { R3.domElement.setPointerCapture(e.pointerId); } catch (_) {}
      const p = pick(e.clientX, e.clientY); stroke = { saved: new Map(), h0: p ? hAt(p[0], p[1]) : 0 }; }, true);
    R3.domElement.addEventListener('pointermove', e => { if (held && e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; e.stopImmediatePropagation(); } }, true);
    const end = e => { if (!held || e.pointerId !== held.id) return; held = null; if (stroke && stroke.saved.size) { undo.push(stroke.saved); if (undo.length > 30) undo.shift(); } stroke = null; for (const s of sq.values()) if (s.dirty) build(s); natFix(); bakeCut(true); };
    R3.domElement.addEventListener('pointerup', end, true); R3.domElement.addEventListener('pointercancel', end, true); }
  return { hAt, wDepth, load, dump, sq, editable, mapCam: () => MV.on ? MV : null, mapView: v => { if (ED && !!v !== MV.on) document.querySelector('#czTer [data-a="map"]').onclick(); }, setTool: (t, sz, pw) => { tool = t; if (sz) size = sz; if (pw) power = pw; },
    stroke: (x, z, secs) => { stroke = { saved: new Map(), h0: hAt(x, z) }; for (let t = 0; t < secs; t += 0.05) brush(x, z, 0.05); undo.push(stroke.saved); stroke = null; for (const s of sq.values()) if (s.dirty) build(s); natFix(); bakeCut(true); },
    step(dt) { const now = performance.now(); if (held && stroke) { const p = pick(held.x, held.y); if (p) brush(p[0], p[1], Math.min(dt, 0.05)); }
      if (now > buildT) { buildT = now + (held ? 120 : 400); for (const s of sq.values()) if (s.dirty) build(s); }
      if (now > cutT) { cutT = now + (held ? 300 : 1500); bakeCut(!!held); } } }; })();
CZ.terrain = TER; TERR = TER;
CZ.grass = GRASS; CZ.gcode = (x, z) => { const k = tkey(x, z), i = Math.floor(z - kZ(k) * TILE) * TILE + Math.floor(x - kX(k) * TILE), G = ground.get(k), X = texGround.get(k); return (G ? G[i] : '-') + '' + (X ? X[i] : '-'); }; CZ.fget = (x, z) => { const f = fget(x, z); return f ? [f[0], f[1], f[2]] : null; };

// ---------- 6m. PHYSICS PASS 1 (Dev, 29 Nov eve: "why cant u use physics man ... walking, water ... cool animations") ----------
// A real physics engine (Rapier, Apache-2.0, in map/vendor, ~750 KB zipped) loads a few seconds after the game starts, so the first load stays as fast.
// Footballs on lawns and in parks, beach balls on the sand, little stacks of wooden crates: kick them, run into them, knock them over; the car shoves them.
// In water they float and bob, the waves slowly push them back to the beach, with a splash and rings. Only the ones near you exist; walk away and they go home.
const PHYS = (() => {
  let RP = null, world = null, pBody = null, cBody = null, state = 'off', wait = 0, tick = 0, lastP = null, lastC = null;
  const GY = 0.12, CP = 40, RAD = PHONE ? 50 : 66, MAXP = PHONE ? 24 : 40, props = [], cellsOn = new Map(), masks = new Map();
  const hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  // looks: a low-poly football (dark patches where the 12 corners of an icosahedron point), a striped beach ball, a plank crate
  const ballG = (() => { const g = new T.IcosahedronGeometry(1, 2), P = g.attributes.position, C = new Float32Array(P.count * 3), I = new T.IcosahedronGeometry(1, 0).attributes.position, cs = [];
    for (let i = 0; i < I.count; i++) cs.push(new T.Vector3(I.getX(i), I.getY(i), I.getZ(i)).normalize()); const v = new T.Vector3();
    for (let f = 0; f < P.count / 3; f++) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.x += P.getX(f * 3 + k), v.y += P.getY(f * 3 + k), v.z += P.getZ(f * 3 + k); v.normalize();
      const dark = cs.some(c => c.dot(v) > 0.93); for (let k = 0; k < 3; k++) C.set(dark ? [0.06, 0.06, 0.08] : [0.93, 0.93, 0.92], (f * 3 + k) * 3); }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); return g; })();
  const beachG = (() => { const g = new T.SphereGeometry(1, 12, 8).toNonIndexed(), P = g.attributes.position, C = new Float32Array(P.count * 3), cols = [[0.93, 0.25, 0.22], [0.97, 0.97, 0.95], [0.2, 0.5, 0.95], [1, 0.8, 0.15], [0.97, 0.97, 0.95], [0.2, 0.75, 0.4]];
    for (let f = 0; f < P.count / 3; f++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) x += P.getX(f * 3 + k), y += P.getY(f * 3 + k), z += P.getZ(f * 3 + k);
      const c = Math.abs(y / 3) > 0.86 ? [0.97, 0.97, 0.95] : cols[Math.floor(((Math.atan2(z, x) / 6.2832 + 1) % 1) * 6) % 6]; for (let k = 0; k < 3; k++) C.set(c, (f * 3 + k) * 3); }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); return g; })();
  const crateT = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#b98a55'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#a57744'; for (let i = 0; i < 4; i++) x.fillRect(8, 8 + i * 12, 48, 1.5); x.strokeStyle = '#7d5530'; x.lineWidth = 7; x.strokeRect(3.5, 3.5, 57, 57); x.lineWidth = 6; x.beginPath(); x.moveTo(6, 58); x.lineTo(58, 6); x.stroke();
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return t; })();
  const KIND = { ball: { g: ballG, m: new T.MeshLambertMaterial({ vertexColors: true }), r: 0.22, snd: 'ball' }, beach: { g: beachG, m: new T.MeshLambertMaterial({ vertexColors: true }), r: 0.35, snd: 'ball' },
    crate: { g: new T.BoxGeometry(1, 1, 1), m: new T.MeshLambertMaterial({ map: crateT }), r: 0.35, snd: 'crate' } };
  for (const k in KIND) { const im = new T.InstancedMesh(KIND[k].g, KIND[k].m, MAXP); im.count = 0; im.frustumCulled = false; im.castShadow = !PH; im.receiveShadow = !PH; S3.add(im); KIND[k].im = im; }
  // splash drops + water rings
  const DROPS = 160, dP = new Float32Array(DROPS * 3).fill(-99), dV = new Float32Array(DROPS * 3), dG = new T.BufferGeometry(); dG.setAttribute('position', new T.BufferAttribute(dP, 3)); let dN = 0;
  const drops = new T.Points(dG, new T.PointsMaterial({ color: 0xeaf8ff, size: PH ? 0.16 : 0.12, transparent: true, opacity: 0.85, depthWrite: false })); drops.frustumCulled = false; S3.add(drops);
  const ringG = new T.RingGeometry(0.74, 1, 28).rotateX(-Math.PI / 2), rings = [];
  for (let i = 0; i < 18; i++) { const m = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 3; S3.add(m); rings.push({ m, t: 9, life: 1 }); }
  let ri = 0; const WY = 0.17;
  function ring(x, z, s = 1, life = 1.3) { const r = rings[ri++ % rings.length]; r.m.position.set(x, WY, z); r.t = 0; r.life = life; r.s = s; r.m.visible = true; }
  function splash(x, z, v) { const n = Math.min(24, 6 + Math.round(v * 4)); for (let i = 0; i < n; i++) { const q = (dN++ % DROPS) * 3, a = Math.random() * 6.283, h = 0.5 + Math.random() * 1.2;
      dP[q] = x + Math.cos(a) * 0.15; dP[q + 1] = WY + 0.05; dP[q + 2] = z + Math.sin(a) * 0.15; dV[q] = Math.cos(a) * h * 0.9; dV[q + 1] = (1.5 + Math.random() * 2.2) * Math.min(1.6, 0.5 + v * 0.25); dV[q + 2] = Math.sin(a) * h * 0.9; }
    ring(x, z, 0.6, 1.1); ring(x, z, 1.1, 1.6); CZ.sfx && CZ.sfx('splash', Math.min(1, v / 4), x, z); }
  CZ.waterFx = { ring, splash };
  // where things may lie: a photo from above per square (the same as the nature uses), so never on a car park
  function greenHere(x, z) { const k = tkey(x, z); let m = masks.get(k); if (m === undefined) { const tl = tiles.get(k); if (!tiles.has(k) || (tl && tl.userData.lod > 1)) return null; m = CZ.topMask(kX(k) * TILE, kZ(k) * TILE); masks.set(k, m); if (masks.size > 24) masks.delete(masks.keys().next().value); } return m(x, z); }
  function plan(ci, cj) { const out = [], r = hs(ci, cj, 99);
    for (let t = 0; t < 8; t++) { const x = (ci + 0.12 + 0.76 * hs(ci, cj, t * 2 + 1)) * CP, z = (cj + 0.12 + 0.76 * hs(cj, ci, t * 2 + 2)) * CP;
      if (Math.abs(x) > 7800 || wetAt(x, z) || !walkFree(x, z)) continue;
      if (z > COAST.shore + 4 && z < COAST.beach0 - 3) { if (r < 0.55) out.push(['beach', x, z, 0]); return out; }   // the beach
      if (!(CZ.okGrass && CZ.okGrass(x, z))) continue; const g = greenHere(x, z); if (g === null) return null; if (!g || !walkFree(x + 1.2, z) || !walkFree(x - 1.2, z)) continue;
      if (r < 0.4) out.push(['ball', x, z, 0]); else if (r < 0.55) out.push(['crate', x - 0.38, z, 0], ['crate', x + 0.38, z, 0], ['crate', x, z, 1]); return out; }
    return out; }
  function addProp(kind, x, z, lvl) { if (props.length >= MAXP) return; const K = KIND[kind], y = GY + K.r + lvl * 0.71 + 0.005;
    const b = world.createRigidBody(RP.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(kind === 'beach' ? 0.55 : kind === 'ball' ? 0.22 : 0.12).setAngularDamping(kind === 'crate' ? 0.25 : 0.7).setCcdEnabled(kind !== 'crate').setCanSleep(true));
    world.createCollider(kind === 'crate' ? RP.ColliderDesc.cuboid(0.35, 0.35, 0.35).setDensity(40).setFriction(0.75).setRestitution(0.05) : RP.ColliderDesc.ball(K.r).setDensity(kind === 'beach' ? 0.9 : 10).setFriction(0.6).setRestitution(kind === 'beach' ? 0.78 : 0.62), b);
    b.sleep(); const p = { kind, b, m: b.mass(), lx: x, lz: z, wet: false, kickT: 0, v: [0, 0, 0], ringT: 0, ph: Math.random() * 6.28 }; props.push(p); return p; }
  function dropProp(p) { world.removeRigidBody(p.b); props.splice(props.indexOf(p), 1); }
  function cells() { const x = driving ? CAR.x : px, z = driving ? CAR.z : pz, c0 = Math.floor(x / CP), c1 = Math.floor(z / CP), n = Math.ceil(RAD / CP); let made = 0;
    for (const [k, list] of cellsOn) { const [i, j] = k.split(',').map(Number); if (Math.hypot((i + 0.5) * CP - x, (j + 0.5) * CP - z) > RAD + 30) { list.forEach(dropProp); cellsOn.delete(k); } }
    for (let i = c0 - n; i <= c0 + n && made < 2; i++) for (let j = c1 - n; j <= c1 + n && made < 2; j++) { const k = i + ',' + j; if (cellsOn.has(k) || Math.hypot((i + 0.5) * CP - x, (j + 0.5) * CP - z) > RAD) continue;
      const pl = plan(i, j); if (pl === null) continue; made++; cellsOn.set(k, pl.map(q => addProp(q[0], q[1], q[2], q[3])).filter(Boolean)); } }
  function init(m) { RP = m; world = new RP.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RP.ColliderDesc.cuboid(9000, 1, 9000).setFriction(0.8).setRestitution(0.35), world.createRigidBody(RP.RigidBodyDesc.fixed().setTranslation(0, GY - 1, 0)));
    pBody = world.createRigidBody(RP.RigidBodyDesc.kinematicPositionBased().setTranslation(px, -60, pz)); world.createCollider(RP.ColliderDesc.capsule(0.45, 0.3).setFriction(0.2), pBody);
    state = 'on'; console.log('cozy: physics on (Rapier ' + (RP.version ? RP.version() : '') + ')'); }
  function load() { state = 'loading'; import('./vendor/rapier.es.js').then(m => m.default.init().then(() => init(m.default))).catch(e => { state = 'failed'; console.warn('cozy: physics off', e); }); }
  const q4 = new T.Quaternion(), v3 = new T.Vector3(), s3 = new T.Vector3(), M4 = new T.Matrix4();
  function kin(body, x, y, z, a, last) { const far = !last || Math.hypot(x - last[0], z - last[2]) > 4 || Math.abs(y - last[1]) > 4, rq = { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) };
    if (far) { body.setTranslation({ x, y, z }, true); body.setRotation(rq, true); } else { body.setNextKinematicTranslation({ x, y, z }); body.setNextKinematicRotation(rq); } return [x, y, z]; }
  function step(dt) {
    if (state === 'off') { if (!wait) wait = performance.now(); if (performance.now() - wait > 3000) load(); return; } if (state !== 'on') return;
    if ((tick -= dt) <= 0) { tick = 0.5; cells(); }
    // you (a capsule the engine cannot move) and the car (a box)
    lastP = driving || DR.on ? kin(pBody, px, -60, pz, 0, lastP) : kin(pBody, px, GY + 0.75 + Math.max(0, footY - GND) + jumpY(), pz, me.root.rotation.y, lastP);
    if (car && car.visible && car.userData.placed) { if (!cBody) { cBody = world.createRigidBody(RP.RigidBodyDesc.kinematicPositionBased().setTranslation(CAR.x, -60, CAR.z)); world.createCollider(RP.ColliderDesc.cuboid(CAR.W / 2, 0.65, CAR.L / 2).setFriction(0.3), cBody); }
      lastC = kin(cBody, CAR.x, GY + 0.7 + Math.max(0, carY - GND), CAR.z, CAR.a, lastC); } else if (cBody) lastC = kin(cBody, CAR.x, -60, CAR.z, 0, lastC);
    // kicks: walk or run into a ball and it flies off your foot
    if (!driving && !DR.on) { const fx = Math.sin(WK.a), fz = Math.cos(WK.a);
      for (const p of props) { if (p.kind === 'crate' || WK.v < 0.8 || p.kickT > 0) continue; const t = p.b.translation(), dx = t.x - px, dz = t.z - pz, d = Math.hypot(dx, dz), K = KIND[p.kind];
        if (d > K.r + 0.5 || t.y > GY + 1.2 + Math.max(0, footY - GND) || (dx * fx + dz * fz) / (d || 1) < 0.35) continue;
        const run = WK.v > 6, sp = p.kind === 'beach' ? 2.2 + WK.v * 1.1 : 1.4 + WK.v * (run ? 1.25 : 0.95), up = p.kind === 'beach' ? 2.6 + WK.v * 0.45 : 0.9 + WK.v * (run ? 0.5 : 0.3);
        const ux = dx / (d || 1) * 0.45 + fx * 0.55, uz = dz / (d || 1) * 0.45 + fz * 0.55, un = Math.hypot(ux, uz) || 1;
        p.b.wakeUp(); p.b.setLinvel({ x: ux / un * sp, y: up, z: uz / un * sp }, true); p.b.setAngvel({ x: uz / un * sp * 3, y: (Math.random() - 0.5) * 4, z: -ux / un * sp * 3 }, true); p.kickT = 0.35;
        CZ.sfx && CZ.sfx('hit', 'ball', Math.min(1, 0.35 + WK.v / 9), t.x, t.z); } }
    // the car: whatever it meets at speed gets knocked up and away (bumped, never stuck to the bumper)
    if (driving && Math.abs(CAR.v) > 2.5) { const fx = Math.sin(CAR.a), fz = Math.cos(CAR.a), sg = Math.sign(CAR.v);
      for (const p of props) { if (p.kickT > 0) continue; const t = p.b.translation(), dx = t.x - CAR.x, dz = t.z - CAR.z, along = dx * fx + dz * fz, side = dx * fz - dz * fx, K = KIND[p.kind];
        if (along * sg < CAR.L / 2 - 0.4 || along * sg > CAR.L / 2 + K.r + 0.5 || Math.abs(side) > CAR.W / 2 + K.r + 0.1) continue; const v = Math.abs(CAR.v), sd = (side >= 0 ? 1 : -1) * (0.8 + Math.random() * 1.6);
        p.b.wakeUp(); p.b.setLinvel({ x: fx * sg * v * 1.2 + fz * sd, y: 1.6 + v * (p.kind === 'crate' ? 0.16 : 0.3), z: fz * sg * v * 1.2 - fx * sd }, true); p.b.setAngvel({ x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 8 }, true); p.kickT = 0.5;
        CZ.sfx && CZ.sfx('hit', KIND[p.kind].snd, Math.min(1, v / 10), t.x, t.z); } }
    world.timestep = Math.min(dt, 1 / 30); world.step();
    for (const p of props) { p.kickT -= dt; if (p.b.isSleeping()) continue; const t = p.b.translation(), lv = p.b.linvel();
      // walls and houses: the map's own 'can you stand here' check; bounce back off them
      const blk = (x, z) => z > COAST.shore + 8 && !walkFree(x, z) && !wetAt(x, z);   // (the strip of sand at the water's edge is open: balls may roll into the sea)
      if (blk(t.x, t.z)) { const bx = blk(t.x, p.lz), bz = blk(p.lx, t.z);
        p.b.setTranslation({ x: p.lx, y: t.y, z: p.lz }, true); p.b.setLinvel({ x: (bx || !bz ? -0.45 : 0.9) * lv.x, y: lv.y, z: (bz || !bx ? -0.45 : 0.9) * lv.z }, true);
        const hv = Math.hypot(lv.x, lv.z); if (hv > 1.2) CZ.sfx && CZ.sfx('hit', KIND[p.kind].snd, hv / 7, t.x, t.z); continue; }
      p.lx = t.x; p.lz = t.z;
      const dv = Math.hypot(lv.x - p.v[0], lv.y - p.v[1], lv.z - p.v[2]); if (dv > 1.6 && p.kickT < 0.25) CZ.sfx && CZ.sfx('hit', KIND[p.kind].snd, dv / 8, t.x, t.z); p.v = [lv.x, lv.y, lv.z];
      // water: it floats, drifts back to the beach, rocks, rings spread from it; a splash when it lands in
      const wet = wetAt(t.x, t.z); if (wet && !p.wet) { splash(t.x, t.z, Math.hypot(lv.x, lv.y, lv.z)); p.b.setLinearDamping(1.6); p.b.setAngularDamping(1.8); } else if (!wet && p.wet) { p.b.setLinearDamping(p.kind === 'beach' ? 0.55 : 0.22); p.b.setAngularDamping(p.kind === 'crate' ? 0.25 : 0.7); }
      p.wet = wet; if (wet) { p.b.applyImpulse({ x: 0, y: 0, z: 0.55 * p.m * dt * (t.z < COAST.shore + 2 ? 1 : 0.3) }, true); if ((p.ringT -= dt) <= 0) { p.ringT = 0.9 + Math.random() * 0.5; ring(t.x, t.z, KIND[p.kind].r * 3, 1.6); } } }
    // draw
    const cnt = { ball: 0, beach: 0, crate: 0 }, now = performance.now() / 1000;
    for (const p of props) { const K = KIND[p.kind], t = p.b.translation(), r = p.b.rotation(); let y = t.y; q4.set(r.x, r.y, r.z, r.w);
      if (p.wet) { y += Math.sin(now * 2.1 + p.ph) * 0.05 - K.r * 0.35; q4.multiply(new T.Quaternion().setFromAxisAngle(v3.set(1, 0, 0.6).normalize(), Math.sin(now * 1.7 + p.ph) * 0.12)); }   // rocking on the swell
      M4.compose(v3.set(t.x, y, t.z), q4, s3.setScalar(p.kind === 'crate' ? 0.7 : K.r)); K.im.setMatrixAt(cnt[p.kind]++, M4); }
    for (const k in KIND) { KIND[k].im.count = cnt[k]; KIND[k].im.instanceMatrix.needsUpdate = true; }
    // drops and rings
    let any = false; for (let i = 0; i < DROPS; i++) { const q = i * 3; if (dP[q + 1] < -50) continue; any = true; dV[q + 1] -= 9.8 * dt; dP[q] += dV[q] * dt; dP[q + 1] += dV[q + 1] * dt; dP[q + 2] += dV[q + 2] * dt; if (dP[q + 1] < WY) dP[q + 1] = -99; }
    if (any) dG.attributes.position.needsUpdate = true;
    for (const r of rings) { if (!r.m.visible) continue; r.t += dt; const k = r.t / r.life; if (k >= 1) { r.m.visible = false; continue; } r.m.scale.setScalar(r.s * (0.25 + k * 1.6)); r.m.material.opacity = 0.6 * (1 - k) * Math.min(1, k * 6); }
  }
  // you at the water's edge: little rings where your feet would meet the water
  let edgeT = 0; function edge(dt) { if (driving || DR.on || WK.v < 0.6 || (edgeT -= dt) > 0) return; const a = WK.a;
    for (const [dx, dz] of [[Math.sin(a) * 1.1, Math.cos(a) * 1.1], [Math.cos(a) * 0.9, -Math.sin(a) * 0.9], [-Math.cos(a) * 0.9, Math.sin(a) * 0.9]]) if (wetAt(px + dx, pz + dz)) { ring(px + dx * 1.2, pz + dz * 1.2, 0.5, 1.2); edgeT = WK.v > 6 ? 0.22 : 0.38; return; } }
  return { step: dt => { step(dt); if (state === 'on') edge(dt); }, state: () => state, n: () => props.length, props: () => props.map(p => { const t = p.b.translation(); return [p.kind, +t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2), p.b.isSleeping() ? 's' : 'a', p.wet ? 'w' : '']; }),
    kick: (i, vx, vy, vz) => { const p = props[i]; if (p) { p.b.wakeUp(); p.b.setLinvel({ x: vx, y: vy, z: vz }, true); } }, put: (kind, x, z, l) => state === 'on' && addProp(kind, x, z, l || 0) && props.length - 1, splash, ring };
})();
CZ.phys = PHYS;

// ---------- 6n. FALLING LEAVES (physics pass 1) ----------
// Near the groves and in the forest a leaf lets go now and then and flutters down in the wind, lies on the grass a little, then fades.
const LEAVES = (() => { const N = PHONE ? 26 : 44, g = new T.PlaneGeometry(0.16, 0.1); g.translate(0, 0, 0);
  const im = new T.InstancedMesh(g, new T.MeshLambertMaterial({ side: T.DoubleSide }), N), col = new Float32Array(N * 3); im.instanceColor = new T.InstancedBufferAttribute(col, 3); im.frustumCulled = false; im.count = N; S3.add(im);
  const L = [], PAL = ['#d9862b', '#e0b13a', '#b8452c', '#9cbd3c', '#c96a2e', '#e5c552'].map(h => new T.Color(h).convertSRGBToLinear()), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
  for (let i = 0; i < N; i++) { L.push({ st: 0, t: Math.random() * 4 }); const c = PAL[i % PAL.length]; col.set([c.r, c.g, c.b], i * 3); }
  function spot() { const x0 = px, z0 = pz; for (let t = 0; t < 6; t++) { const a = Math.random() * 6.283, r = 3 + Math.random() * 20, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
      if (CZ.apMask && CZ.apMask(x, z)) continue; if (FO && FO.d(x, z) < 1) return [x, z]; const gr = CZ.groves && CZ.groves.get(tkey(x, z)); if (gr && gr.length) { const g0 = gr[Math.floor(Math.random() * gr.length)]; if (Math.hypot(g0[0] - x0, g0[1] - z0) < 26) return [g0[0] + (Math.random() - 0.5) * 6, g0[1] + (Math.random() - 0.5) * 6]; } } return null; }
  return { step: dt => { im.visible = !DR.on && !RM && !driving; if (!im.visible) return; const w = Math.sin(WT.value * 0.4) * 0.3 + 0.55;
    for (let i = 0; i < N; i++) { const l = L[i]; l.t -= dt;
      if (l.st === 0) { if (l.t > 0) { M.makeScale(0, 0, 0); im.setMatrixAt(i, M); continue; } const p = spot(); if (!p) { l.t = 1 + Math.random() * 2; continue; }
        Object.assign(l, { st: 1, x: p[0], z: p[1], y: 3.2 + Math.random() * 2.8, ph: Math.random() * 6.28, sp: 0.5 + Math.random() * 0.35, rx: Math.random() * 6, ry: Math.random() * 6 }); }
      if (l.st === 1) { l.ph += dt * 2.6; l.y -= l.sp * dt * (0.75 + 0.5 * Math.sin(l.ph * 2)); l.x += (Math.cos(l.ph) * 0.9 + 0.82 * w) * dt; l.z += (0.57 * w + Math.sin(l.ph * 0.7) * 0.3) * dt;
        if (l.y <= 0.14 + Math.max(0, floorAt(l.x, l.z, l.y) - GND)) { l.st = 2; l.t = 4 + Math.random() * 3; l.y = 0.14 + Math.max(0, floorAt(l.x, l.z, l.y) - GND); }
        e.set(Math.sin(l.ph) * 0.9 + l.rx, l.ry + l.ph * 0.3, Math.cos(l.ph * 1.3) * 0.7); }
      else if (l.st === 2) { e.set(-Math.PI / 2, 0, l.ry); if (l.t <= 0) { l.st = 0; l.t = 0.5 + Math.random() * 3; } }
      const k = l.st === 2 ? Math.min(1, l.t / 1.2) : 1; M.compose(v.set(l.x, l.y, l.z), q.setFromEuler(e), s.set(k, k, k)); im.setMatrixAt(i, M); }
    im.instanceMatrix.needsUpdate = true; } }; })();

// ---------- 6o. THE SEA YOU CAN GO INTO (Dev, 29 Nov late: "why cant i go in water ... the far i go the deep i will go ... waves coming to the beach slow slow, low poly") ----------
// Near the beach the old flat sea is swapped for a patch that follows you: a sandy sea floor that slopes away (waist deep at ~12 m, swimming from ~18 m,
// several metres deep further out) with rocks, sea grass and little fish, under clear water that turns deeper blue the further out you go.
// The surface is low-poly facets: slow swells roll in to the beach every few seconds and wash a little way up the sand. Out at the patch's far edge it melts into the old sea.
// You can wade in (slower the deeper), then swim (head above water, a slow bob, rings and splashes); 100 m out is as far as you can go.
// 30 Nov (Dev: "i cant go past this white line ... waves very slow ... only a batch of area is water, the other water is blue colour only"):
// the whole sea in view is now this sea (a grid that is fine near you and coarse far away, ~900 m each side and 800 m out), swells come in about twice as fast and a bit bigger,
// and you can swim 200 m out (the floor is only drawn for the first 100 m; past that the water is deep and you no longer see the bottom).
const SEA = (() => { const SH = COAST.shore, OUT = 104, SWIM = 200, HX = PHONE ? 70 : 90, ZT = SH + 4, ZB = SH - OUT - 8, W0 = 0.06, FX = 900, FZ = SH - 800;
  const axis = (near, st, far, g) => { const a = [0]; let v = 0, k = st; while (v < far - 0.01) { if (v >= near) k *= g; v = Math.min(far, v + k); a.push(v); } return a; };
  const AX = (() => { const h = axis(HX, PHONE ? 2.5 : 2.5, FX, 1.28); return h.slice(1).reverse().map(v => -v).concat(h); })();   // x offsets from you: 2.5 m apart near you, wider far away
  const AZs = axis(0, 2, ZT - ZB, 1).map(v => ZT - v), AZb = [ZT + 1.3, ZT + 1].concat(AZs), AZ = AZs.concat(axis(0, 2.5, ZB - FZ, 1.22).slice(1).map(v => ZB - v));   // z rows: 2 m apart over the sea floor (which tucks 3 m under the sand, so no crack), then wider out to the horizon
  const NX = AX.length - 1, NZ = AZb.length - 1;
  const depth = (x, z) => { const s = SH - z; if (s <= 0) return 0; return s < 18 ? s * 0.068 : 1.22 + (s - 18) * 0.055; };   // metres of water at (x, z)
  const hs = (x, z, s) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const seaX = x => x > BUILT.x0 - 1200 && x < BUILT.x1 + 1200;
  const inSea = (x, z) => seaX(x) && z < SH + 6.5 && z > SH - SWIM;   // where you may wade and swim (the sand strip at the water is open too)
  const ok = inSea;   // 30 Nov: anywhere in the sea strip is open (the white line of foam used to stop you where the sand ran out under the water)
  let cx = 1e9, on = false;
  // the sea floor
  const bedG = new T.BufferGeometry(), bedP = new Float32Array((NX + 1) * (NZ + 1) * 3), bedC = new Float32Array((NX + 1) * (NZ + 1) * 3), idx = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }   // faces up (x grows along a row, z falls row by row)
  bedG.setIndex(idx); bedG.setAttribute('position', new T.BufferAttribute(bedP, 3)); bedG.setAttribute('color', new T.BufferAttribute(bedC, 3));
  const bed = new T.Mesh(bedG, new T.MeshLambertMaterial({ vertexColors: true })); bed.frustumCulled = false; bed.receiveShadow = !PH; bed.visible = false; S3.add(bed);
  const SAND = new T.Color('#e2cf9c').convertSRGBToLinear(), DEEPS = new T.Color('#5f9f96').convertSRGBToLinear(), WEED = new T.Color('#5f8f52').convertSRGBToLinear(), tc = new T.Color();
  // rocks + sea grass (fixed to the world, so they never jump when the patch moves)
  const rockG = new T.DodecahedronGeometry(1, 0), rocks = new T.InstancedMesh(rockG, new T.MeshLambertMaterial({ color: 0x8d9a92 }), 120); rocks.count = 0; rocks.frustumCulled = false; S3.add(rocks);
  const grassG = new T.ConeGeometry(0.05, 1, 3), weeds = new T.InstancedMesh(grassG, new T.MeshLambertMaterial({ color: 0x4f8a4a }), 400); weeds.count = 0; weeds.frustumCulled = false; S3.add(weeds);
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  function rebuild(x0) { cx = x0; let q = 0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = x0 + AX[i], z = AZb[j], d = depth(x, z), n = (hs(Math.round(x * 2), Math.round(z * 2), 1) - 0.5) * 0.12 * Math.min(1, d), y = z > ZT + 1.1 ? -0.4 : z > SH ? W0 + (0.105 - W0) * Math.min(1, (z - SH) / 2) : W0 - d + n;   /* 30 Nov: dry sand flush with the painted sand at the top edge (no dark seam), tucked under it beyond */
      bedP[q] = x; bedP[q + 1] = y; bedP[q + 2] = z; const w = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.sin(z * 0.09);
      tc.copy(SAND).lerp(DEEPS, Math.min(1, Math.pow(d / 4, 0.7))); if (z > SH - 6) tc.multiplyScalar(0.8 + 0.2 * Math.max(0, Math.min(1, (z - SH - 4.6 - Math.sin(x * 0.115) * 1.2) / 2)));   /* wet sand at the water (meets the ground's wet band) */ if (d > 1.5 && w > 0.72) tc.lerp(WEED, Math.min(0.55, (w - 0.72) * 3)); tc.multiplyScalar(0.94 + hs(Math.round(x), j, 5) * 0.1); bedC[q] = tc.r; bedC[q + 1] = tc.g; bedC[q + 2] = tc.b; q += 3; }
    bedG.attributes.position.needsUpdate = true; bedG.attributes.color.needsUpdate = true; bedG.computeVertexNormals(); bedG.computeBoundingSphere();
    let nr = 0, nw = 0; for (let gx = Math.floor((x0 - HX) / 6); gx <= Math.floor((x0 + HX) / 6); gx++) for (let gz = Math.floor((SH - OUT) / 6); gz <= Math.floor((SH - 6) / 6); gz++) {
      const r = hs(gx, gz, 7), x = (gx + hs(gx, gz, 8)) * 6, z = (gz + hs(gx, gz, 9)) * 6, d = depth(x, z); if (Math.abs(x - x0) > HX - 2) continue;
      if (r < 0.1 && d > 0.5 && nr < 120) { const s = 0.3 + hs(gx, gz, 10) * 0.9; E.set(hs(gx, gz, 11) * 3, hs(gx, gz, 12) * 6, 0); M.compose(V.set(x, W0 - d + s * 0.25, z), Q.setFromEuler(E), S.set(s * 1.3, s * 0.7, s)); rocks.setMatrixAt(nr++, M); }
      else if (r > 0.62 && d > 1.2) for (let k = 0; k < 6 && nw < 400; k++) { const wx = x + (hs(gx, gz, 20 + k) - 0.5) * 3, wz = z + (hs(gz, gx, 30 + k) - 0.5) * 3, h = 0.35 + hs(gx, gz, 40 + k) * Math.min(1.2, d * 0.35);
        E.set((hs(gx, gz, 50 + k) - 0.5) * 0.5, 0, (hs(gx, gz, 60 + k) - 0.5) * 0.5); M.compose(V.set(wx, W0 - depth(wx, wz) + h / 2, wz), Q.setFromEuler(E), S.set(1, h, 1)); weeds.setMatrixAt(nw++, M); } }
    rocks.count = nr; weeds.count = nw; rocks.instanceMatrix.needsUpdate = true; weeds.instanceMatrix.needsUpdate = true;
    SEAU.uRect.value.set(x0 - FX + 0.5, x0 + FX - 0.5, FZ + 0.5, ZT); SEAU.uCx.value = x0; surf.position.x = x0; }
  // the water surface (its own little shader: facets from the screen-space slope, so it looks hand-cut low poly)
  const SEAU = { uT: WT, uLit: SHU.uLit, uSun: { value: SUND }, uRect: SEA_R, uSh: { value: SH }, uOut: { value: OUT }, uHX: { value: HX }, uCx: { value: 0 }, uDeep: { value: new T.Color('#2f8fc0') }, uFar: { value: new T.Color('#4eb4d8') }, uSky: { value: S3.fog.color } };
  const sg = new T.BufferGeometry(), sgP = [], sgI = [], SNZ = AZ.length - 1; for (let j = 0; j <= SNZ; j++) for (let i = 0; i <= NX; i++) sgP.push(AX[i], 0, AZ[j]);
  for (let j = 0; j < SNZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; sgI.push(a, b, c, b, d, c); }
  sg.setIndex(sgI); sg.setAttribute('position', new T.Float32BufferAttribute(sgP, 3));
  SEAU.uFog = { value: new T.Vector2(S3.fog.near, S3.fog.far) };
  const smat = new T.ShaderMaterial({ uniforms: SEAU, transparent: true, depthWrite: false, extensions: { derivatives: true },
    vertexShader: `uniform float uT; uniform float uSh; uniform float uOut; uniform float uHX; uniform float uCx; uniform vec4 uRect; varying vec3 vW; varying float vD; varying float vEdge; varying float vCrest;
      float dep(float z) { float s = uSh - z; return s <= 0.0 ? 0.0 : (s < 18.0 ? s * 0.068 : 1.22 + (s - 18.0) * 0.055); }
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); float d = dep(w.z);
        float e = min(min(w.x - uRect.x, uRect.y - w.x), w.z - uRect.z); vEdge = smoothstep(0.0, 60.0, e);   // meets the old sea out at the far edges (in the haze)
        float near = (1.0 - smoothstep(uHX - 25.0, uHX + 5.0, abs(w.x - uCx))) * smoothstep(uSh - uOut - 40.0, uSh - uOut + 5.0, w.z);   // the fine part of the grid: real swells; the coarse part far away stays calm
        float ph = w.z * 0.62 - uT * 2.3 + sin(w.x * 0.045) * 0.9;   // 30 Nov: swells ~10 m apart rolling in toward the beach, one every ~2.7 s (was ~5 s)
        float sw = sin(ph), crest = smoothstep(0.55, 1.0, sw);
        float amp = (0.08 + 0.27 * smoothstep(0.0, 4.0, d)) * near;
        float run = (1.0 - smoothstep(0.0, 3.0, uSh - w.z)) * smoothstep(-1.0, 0.0, uSh - w.z) * (0.5 + 0.5 * sin(ph + 0.6));   // the wash up the sand
        w.y += sw * amp + sin(w.x * 0.31 + uT * 1.5) * sin(w.z * 0.27 - uT * 1.2) * 0.04 * near + run * 0.12 * near;
        w.y -= smoothstep(uSh + 1.5, uSh + 4.0, w.z) * 0.3;   // the top edge slips under the sand (no light seam)
        w.y = mix(0.33, w.y, vEdge);   // meets the old sea's level out at the far edge
        vW = w.xyz; vD = d; vCrest = crest * smoothstep(0.3, 2.5, d) * near; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uLit; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uFar; uniform vec3 uSky; uniform vec2 uFog; uniform float uT; varying vec3 vW; varying float vD; varying float vEdge; varying float vCrest;
      void main() { vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.y < 0.0) n = -n;
        vec3 shallow = vec3(0.3, 0.84, 0.78), mid = vec3(0.07, 0.62, 0.7);
        vec3 col = mix(shallow, mid, smoothstep(0.0, 1.6, vD)); col = mix(col, uDeep, smoothstep(1.4, 6.0, vD));
        float lam = 0.72 + 0.4 * max(dot(n, normalize(uSun)), 0.0); col *= lam;
        vec3 v = normalize(cameraPosition - vW), r = reflect(-normalize(uSun), n); float sp = pow(max(dot(r, v), 0.0), 90.0);
        float glint = step(0.93, fract(sin(dot(floor(vW.xz * 1.7), vec2(12.9898, 78.233))) * 43758.5453)) * step(0.55, sp + 0.35 * fract(uT * 0.37 + vW.x * 0.11));
        col += vec3(1.0) * (sp * 0.55 + glint * 0.45) * uLit + vec3(0.85, 0.97, 1.0) * vCrest * 0.3;
        float dist = length(cameraPosition.xz - vW.xz); col = mix(col, uFar, smoothstep(120.0, 520.0, dist) * 0.6); col = mix(col, uSky, 0.08);   // lighter toward the horizon, a little of the sky's colour (gold at sunset)
        float a = mix(0.42, 0.9, smoothstep(0.0, 4.0, vD)); a = mix(a, 1.0, smoothstep(4.2, 5.6, vD)); a = max(a, (sp * 0.6 + glint * 0.5) * uLit);   // deep water past the sea floor is not see-through
        col *= uLit; col = mix(col, uSky, smoothstep(uFog.x, uFog.y, dist)); gl_FragColor = vec4(col, a); }` });
  const surf = new T.Mesh(sg, smat); surf.frustumCulled = false; surf.renderOrder = 1; surf.visible = false; S3.add(surf);
  // little fish: a few shoals that swim slow circles over the sea grass and dart off when you come close
  const FN = PHONE ? 18 : 30, fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.16, -0.05, 0, -0.02, 0.05, 0, -0.02, 0, 0, -0.02, -0.06, 0, -0.14, 0.06, 0, -0.14], 3)); fg.computeVertexNormals();
  const fish = new T.InstancedMesh(fg, new T.MeshBasicMaterial({ side: T.DoubleSide }), FN), fcol = new Float32Array(FN * 3); fish.instanceColor = new T.InstancedBufferAttribute(fcol, 3); fish.frustumCulled = false; fish.count = FN; S3.add(fish);
  const F = []; for (let i = 0; i < FN; i++) { const c = new T.Color(['#ff8a3d', '#ffb347', '#e6eef2', '#7fd0ff'][Math.floor(i / FN * 4)]).convertSRGBToLinear(); fcol.set([c.r, c.g, c.b], i * 3); F.push({ sh: Math.floor(i / 6), o: Math.random() * 6.28, r: 1 + Math.random() * 1.6, sp: 0.5 + Math.random() * 0.4, flee: 0 }); }
  const shoal = [];
  function stepFish(dt, t) { if (!shoal.length || Math.abs(shoal[0][0] - cx) > HX) { shoal.length = 0; for (let s = 0; s < Math.ceil(FN / 6); s++) { const x = cx + (hs(s, Math.round(cx / 50), 3) - 0.5) * HX * 1.2, z = SH - 14 - hs(s, Math.round(cx / 50), 4) * 50; shoal.push([x, z]); } }
    for (let i = 0; i < FN; i++) { const f = F[i], c = shoal[f.sh % shoal.length]; f.o += dt * f.sp / f.r * (1 + f.flee * 3); const dd = Math.hypot(c[0] - px, c[1] - pz); f.flee = Math.max(0, f.flee - dt * 0.4); if (dd < 5) { f.flee = 1; c[0] += (c[0] - px) / dd * dt * 3; c[1] += (c[1] - pz) / dd * dt * 3; if (depth(c[0], c[1]) < 1) c[1] -= dt * 3; }
      const x = c[0] + Math.cos(f.o) * f.r * (1 + (i % 3) * 0.4), z = c[1] + Math.sin(f.o) * f.r, y = W0 - Math.min(depth(x, z) * 0.55, 1.2) + Math.sin(t * 2 + i) * 0.05;
      E.set(0, -f.o, Math.sin(t * 9 + i) * 0.25); M.compose(V.set(x, y, z), Q.setFromEuler(E), S.set(1.6, 1.6, 1.6)); fish.setMatrixAt(i, M); }
    fish.instanceMatrix.needsUpdate = true; }
  let ringT = 0, wasIn = false, stepT = 0, hideT = 0;
  // 30 Nov: the old open-sea sheet (one huge flat quad) is not drawn while this sea is on: it reaches past the haze anyway, and its giant triangles drew a thin stray line over things near the beach
  const farSea = () => { for (const o of S3.children) { if (!o.isMesh || o.material !== MS[B_WATER]) continue; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
    if (b.max.x - b.min.x > 4000 && b.max.z < SH - 20) o.visible = !on; } };
  return { inSea, ok, depth: (x, z) => inSea(x, z) ? depth(x, z) : 0, on: () => on, rect: SEAU.uRect, surf, bed,
    step(dt) { const near = !DR.on && !RM && pz < SH + 500 && seaX(px); if (near !== on) { on = near; bed.visible = surf.visible = rocks.visible = weeds.visible = fish.visible = near; if (!near) SEAU.uRect.value.set(1e9, 1e9, 1e9, 1e9); farSea(); }
      if (on && (hideT -= dt) <= 0) { hideT = 2; farSea(); }
      if (!on) return; if (Math.abs(px - cx) > 22) rebuild(Math.round(px)); stepFish(dt, WT.value);
      const d = driving ? 0 : SEA.depth(px, pz), wet = d > 0.05; if (wet && !wasIn && CZ.sfx) CZ.sfx('splash', 0.5, px, pz); wasIn = wet;
      if (wet && CZ.waterFx) { if (WK.v > 0.4 && (ringT -= dt) <= 0) { ringT = d > 1.1 ? 0.45 : 0.3; CZ.waterFx.ring(px - Math.sin(WK.a) * 0.4, pz - Math.cos(WK.a) * 0.4, d > 1.1 ? 0.9 : 0.6, 1.5); }
        if (d < 1.1 && WK.v > 0.6 && (stepT -= dt) <= 0) { stepT = WK.v > 6 ? 0.28 : 0.42; CZ.sfx && CZ.sfx('splash', 0.12 + Math.min(0.2, d * 0.2), px, pz); } } } }; })();
CZ.sea = SEA;

// ---------- 7. first squares, then the loop ----------
lt.textContent = 'Building your street…';
landLoad(); setInterval(() => { try { landTick(); } catch (e) { console.warn('land', e); } }, 1500);
await wait(20); for (let g = 0; g < 300 && stream(px, pz, 1); g++) await CZ.Y(); stream(px, pz, true); await CZ.Y(); for (let g = 0; g < 60 && streamNature(px, pz, 1); g++) await CZ.Y(); FOR.stream(px, pz, true); await CZ.Y(); RAN.stream(px, pz, true); await CZ.Y();   // 8 Dec: one square at a time, the phone answers taps in between
const clock = new T.Clock(), camPos = new T.Vector3(), camLook = new T.Vector3(); let frames = 0, fpsT = 0, first = true, hidden = false;
// 28 Nov (Dev: "slow on laptop"): auto quality. 3 slow seconds in a row (under 40 fps) -> draw fewer pixels, step by step down to 1x; still slow at 1x -> smaller shadows.
let qSlow = 0, qAge = 0, qF = 0, qT0 = 0, qFps = 0; const NOAQ = /[?&]noaq\b/.test(location.search);   // screenshots on a slow test machine: keep full quality
const autoQ = fps => { if (hidden || NOAQ || CZ.gfxLock || (qAge += 1) < 8) return; qSlow = fps < 40 ? qSlow + 1 : 0; if (qSlow < 3) return; qSlow = 0;
  const pr = R3.getPixelRatio(); if (pr > 1.01) { QCAP = Math.max(1, pr - 0.25); fitR3(); return; }
  if (sun.castShadow && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } return; }
  if (PH && sun.castShadow) { sun.castShadow = false; me.root.traverse(o => { if (o.userData.blob) o.visible = true; }); } };   // 7 Dec: a slow phone at 1x drops the shadows (the blob comes back)
let stuckT = 0, boxK = '', boxV = false, boxT = 0, footY = GND, carY = GND;   // footY / carY: the floor you (or the car) stand on, smoothed
function boxedIn(x, z) {   // 27 Nov: true when there is no way out within 2.5 m (0.25 m steps, same rules as walking)
  const key = Math.round(x * 4) + ',' + Math.round(z * 4), now = performance.now(); if (key === boxK && now - boxT < 300) return boxV; boxK = key; boxT = now;
  const S = 0.25, N = 12, wet = (i, j) => wetAt(x + i * S, z + j * S), seen = new Set(['0,0']), q = [[0, 0]];
  for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; if (Math.hypot(i, j) * S >= 2.5) return boxV = false;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const k = a + ',' + b; if (seen.has(k) || Math.abs(a) > N || Math.abs(b) > N) continue; seen.add(k); if (walkFree(x + a * S, z + b * S) && !(wet(a, b) && !wet(i, j))) q.push([a, b]); } }
  return boxV = true; }
function sidestep(a, st, ok) {   // 27 Nov: blocked head-on by something small: if there is a way past within 1 m to one side, step that way (the nearer side first)
  const dx = Math.sin(a), dz = Math.cos(a), rx = dz, rz = -dx;
  for (let o = 0.25; o <= 1.001; o += 0.25) for (const sg of [1, -1]) { let k = 0.25;
    for (; k <= o + 1e-6; k += 0.25) if (!ok(px + rx * sg * k, pz + rz * sg * k)) break;
    if (k <= o + 1e-6) continue;   // something in the way on that side
    const ex = px + rx * sg * o, ez = pz + rz * sg * o; if (!ok(ex + dx * 0.25, ez + dz * 0.25) || !ok(ex + dx * 0.5, ez + dz * 0.5)) continue;   // no way past there
    const m = Math.min(st * 0.8, o), qx = px + rx * sg * m, qz = pz + rz * sg * m; if (ok(qx, qz)) return [qx, qz]; }
  return null; }
document.addEventListener('visibilitychange', () => { hidden = document.hidden; qT0 = 0; qSlow = 0; if (!hidden) { clock.getDelta(); requestAnimationFrame(frame); } });
// 1 Dec (Dev stuck in his villa garden): if you are shut in a small pocket, hop to the nearest open ground (a street or path you can walk away on)
const STK = { t: 0, x: 0, z: 0 };
function unstick() { const r0 = CZ.reach(14); if (r0.far >= 12) return; const ox = px, oz = pz;
  for (let r = 3; r <= 60; r += 1.5) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = ox + Math.cos(a) * r, z = oz + Math.sin(a) * r; if (!walkFree(x, z) || wetAt(x, z)) continue;
    px = x; pz = z; if (CZ.reach(14).far >= 12) { footY = floorAt(px, pz, GND); toast('You were stuck, so we moved you out ✨'); return; } }
  px = ox; pz = oz; }
// ---------- 8 Dec: fade what stands between the camera and you (see OCC near the top) ----------
// Each square's tall things are grouped once into whole objects (touching parts = one house; a tree = one tree), as boxes. A few times a second
// the line from the camera to your head is tested against the boxes near you; what blocks the camera-to-you rays fades to 35% with real transparency (a see-through copy drawn after the solid world) and back.
const OBX = { tiles: new Map(), fade: new Map(), n: 0, hit: [] };
const shapeBB = S => { if (S.bb) return S.bb; const P = S.P; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < S.n * 3; i += 3) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], P[i + j]); b[j] = Math.max(b[j], P[i + j]); } return (S.bb = [a, b]); };
function occTile(k) { if (OBX.tiles.has(k)) return OBX.tiles.get(k); const raw = [], m = PL.m;
  for (const i of (tilePlaces.get(k) || [])) { if (HIDE.has(i)) continue; const S = shapes[PL.s[i]]; if (!S || !S.n) continue; const [lo, hi] = shapeBB(S), q = i * 12; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let c = 0; c < 8; c++) { const lx = c & 1 ? hi[0] : lo[0], ly = c & 2 ? hi[1] : lo[1], lz = c & 4 ? hi[2] : lo[2], X = m[q] * lx + m[q + 3] * ly + m[q + 6] * lz + m[q + 9], Y = m[q + 1] * lx + m[q + 4] * ly + m[q + 7] * lz + m[q + 10], Z = m[q + 2] * lx + m[q + 5] * ly + m[q + 8] * lz + m[q + 11];
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); }
    if (y1 > 1.8 && x1 - x0 < 40 && z1 - z0 < 40) raw.push([x0, z0, x1, z1, y0, y1]); }
  for (const pc of (chunks.get(k) || [])) { const P = pc.P; if (!P || P.length < 9) continue; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
    if (y1 > 1.8 && x1 - x0 < 40 && z1 - z0 < 40) raw.push([x0, z0, x1, z1, y0, y1]); }
  // touching parts become one object (union by a 4 m grid, then exact overlap with a 0.3 m margin)
  const par = raw.map((_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, G = new Map(), M = 0.3;
  raw.forEach((r, i) => { for (let gx = Math.floor((r[0] - M) / 4); gx <= Math.floor((r[2] + M) / 4); gx++) for (let gz = Math.floor((r[1] - M) / 4); gz <= Math.floor((r[3] + M) / 4); gz++) { const key = gx * 100003 + gz, L = G.get(key);
    if (L) { for (const j of L) { const o = raw[j]; if (r[0] - M < o[2] && r[2] + M > o[0] && r[1] - M < o[3] && r[3] + M > o[1] && r[4] < o[5] + M && r[5] + M > o[4]) par[f(i)] = f(j); } L.push(i); } else G.set(key, [i]); } });
  const grp = new Map(); raw.forEach((r, i) => { const g = f(i), b = grp.get(g); if (!b) grp.set(g, r.slice()); else { b[0] = Math.min(b[0], r[0]); b[1] = Math.min(b[1], r[1]); b[2] = Math.max(b[2], r[2]); b[3] = Math.max(b[3], r[3]); b[4] = Math.min(b[4], r[4]); b[5] = Math.max(b[5], r[5]); } });
  const out = [...grp.values()].filter(b => b[2] - b[0] < 48 && b[3] - b[1] < 48).map((b, i) => ({ id: k + ':' + i, b }));
  (natOcc.get(k) || []).forEach((b, i) => out.push({ id: k + ':t' + i, b }));
  OBX.tiles.set(k, out); return out; }
const segBox = (o, d, b) => { let t0 = 0, t1 = 1; const lo = [b[0], b[4], b[1]], hi = [b[2], b[5], b[3]];   // does the line o -> o+d go through box b?
  for (let j = 0; j < 3; j++) { if (Math.abs(d[j]) < 1e-6) { if (o[j] < lo[j] || o[j] > hi[j]) return -1; continue; } let a = (lo[j] - o[j]) / d[j], c = (hi[j] - o[j]) / d[j]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return -1; } return t0; };
CZ.occInside = p => OBX.hit.some(b => p.x > b[0] - 0.2 && p.x < b[2] + 0.2 && p.z > b[1] - 0.2 && p.z < b[3] + 0.2 && p.y > b[4] - 0.2 && p.y < b[5] + 0.2);
const ORC = new T.Raycaster(), OV = new T.Vector3(), OD = new T.Vector3(), GHOST = new WeakMap(), GH = new Map();
// two copies: a depth-only one first (so only the FRONT surface of the faded house shows, not its insides), then the coloured see-through one
const ghostMat = (m, pre) => { let g = GHOST.get(m); if (!g) { const a = OCCG(m), c = OCCG(m); a.colorWrite = false; a.depthWrite = true; c.depthFunc = T.LessEqualDepth; GHOST.set(m, g = [a, c]); } if (g[1].color && m.color) g[1].color.copy(m.color); return g[pre ? 0 : 1]; };
// 8 Dec (Dev): only what really blocks you fades: rays from the camera to your head and to your feet; whatever they hit first, as a whole object
function occUpdate(cam, hx, hy, hz, fy, dt, off) {
  const near = new Set(); for (const [x, z] of [[hx, hz], [cam.x, cam.z]]) for (const a of [-10, 0, 10]) for (const c of [-10, 0, 10]) near.add(tkey(x + a, z + c));
  if (!off && ++OBX.n % 4 === 0) { const objs = []; for (const k of near) { const g = tiles.get(k), n = natTiles.get(k); if (g && g.userData.lod === 0) objs.push(g); if (n) objs.push(n); }
    const boxes = []; for (const k of near) boxes.push(...occTile(k)); const want = new Set();
    for (const ty of [hy, fy + 0.35, (hy + fy) / 2]) { OD.set(hx - cam.x, ty - cam.y, hz - cam.z); const L = OD.length(); OD.divideScalar(L); ORC.set(cam, OD); ORC.far = L - 0.6;
      for (const h of ORC.intersectObjects(objs, true)) { const q = h.point; const ob = boxes.find(o => { const b = o.b; return q.x > b[0] - 0.25 && q.x < b[2] + 0.25 && q.z > b[1] - 0.25 && q.z < b[3] + 0.25 && q.y > b[4] - 0.25 && q.y < b[5] + 0.25; });
        if (ob && q.y > 0.35 && !(hx > ob.b[0] && hx < ob.b[2] && hz > ob.b[1] && hz < ob.b[3] && hy < ob.b[5] && fy > ob.b[4] - 0.5 && ob.b[5] - ob.b[4] < 3)) { want.add(ob.id); if (!OBX.fade.has(ob.id)) OBX.fade.set(ob.id, { b: ob.b, a: 1 }); } if (want.size >= 6) break; } }
    // 9 Dec (Dev: a reddish see-through wedge over half the screen): how much of the screen each fading object fills; big ones go almost invisible
    for (const id of want) { const f = OBX.fade.get(id), b = f.b; let x0 = 1, y0 = 1, x1 = -1, y1 = -1, behind = false;
      for (let c = 0; c < 8; c++) { OV.set(c & 1 ? b[2] : b[0], c & 2 ? b[5] : b[4], c & 4 ? b[3] : b[1]).project(CAM); if (OV.z > 1) { behind = true; break; } x0 = Math.min(x0, OV.x); x1 = Math.max(x1, OV.x); y0 = Math.min(y0, OV.y); y1 = Math.max(y1, OV.y); }
      const cov = behind ? 1 : Math.max(0, Math.min(1, x1) - Math.max(-1, x0)) * Math.max(0, Math.min(1, y1) - Math.max(-1, y0)) / 4; f.tg = cov > 0.2 ? 0.1 : 0.15; }
    OBX.want = want; }
  if (off) OBX.want = new Set();
  const want = OBX.want || new Set(), st = dt / 0.2 * 0.9; OBX.hit = [];   // ~0.2 s from solid to 35%, and back
  for (const [id, f] of OBX.fade) { const tg = want.has(id) ? (f.tg || 0.15) : 1; /* 9 Dec (Dev): 15% (10% when it fills a big part of the screen), was 32% */ f.a = f.a < tg ? Math.min(tg, f.a + st) : Math.max(tg, f.a - st); if (want.has(id)) OBX.hit.push(f.b); if (f.a >= 1 && !want.has(id)) OBX.fade.delete(id); }
  OBX.lift = (OBX.lift || 0) + ((want.size ? 1 : 0) - (OBX.lift || 0)) * Math.min(1, dt * 2.5);
  const list = [...OBX.fade.values()].sort((a, b) => a.a - b.a).slice(0, 6);
  for (let i = 0; i < 6; i++) { const f = list[i]; if (f) { OCC.b.value[i].set(f.b[0], f.b[1], f.b[2], f.b[3]); OCC.t.value[i].set(Math.max(0.3, f.b[4]), f.b[5] + 0.5, f.a, 0); } else OCC.t.value[i].z = 1; }
  // the see-through copies of the squares that hold a fading object (made when needed, dropped when nothing fades there)
  const need = new Set(); if (list.length) for (const f of list) for (const k of new Set([tkey(f.b[0], f.b[1]), tkey(f.b[2], f.b[3]), tkey(f.b[0], f.b[3]), tkey(f.b[2], f.b[1])])) need.add(k);
  for (const [k, L] of GH) { const src = [tiles.get(k), natTiles.get(k)]; if (!need.has(k) || L.some(g => !src.includes(g.userData.root) || !g.userData.s.parent)) { L.forEach(g => S3.remove(g)); GH.delete(k); } }
  for (const k of need) { if (GH.has(k)) continue; const L = []; for (const root of [tiles.get(k), natTiles.get(k)]) { if (!root) continue; root.updateMatrixWorld(true);
      root.traverse(o => { if (!o.isMesh || !o.material || !o.material.userData.occ || o.material.transparent) return; for (const pre of [1, 0]) { const g = new T.Mesh(o.geometry, ghostMat(o.material, pre)); g.renderOrder = pre ? 1 : 2; g.userData.pre = pre; g.matrixAutoUpdate = false; g.matrix.copy(o.matrixWorld); g.matrixWorld.copy(o.matrixWorld); g.castShadow = false; g.receiveShadow = o.receiveShadow; g.frustumCulled = o.frustumCulled; g.userData.s = o; g.userData.root = root; S3.add(g); L.push(g); } }); }
    GH.set(k, L); }
  for (const L of GH.values()) for (const g of L) { const m = g.userData.s.material; if (g.material.userData.src !== m) g.material = ghostMat(m, g.userData.pre); else if (!g.userData.pre && g.material.color && m.color) g.material.color.copy(m.color); g.visible = g.userData.s.visible; } }
CZ.occDbg = () => { const c = CAM.position, L = []; for (const k of new Set([tkey(c.x, c.z), tkey(px, pz)])) occTile(k).forEach(o => { const b = o.b, dd = Math.hypot(Math.max(b[0] - c.x, 0, c.x - b[2]), Math.max(b[4] - c.y, 0, c.y - b[5]), Math.max(b[1] - c.z, 0, c.z - b[3])); L.push([+dd.toFixed(1), o.id, b.map(v => +v.toFixed(1))]); }); L.sort((a, b) => a[0] - b[0]); return { cam: [c.x, c.y, c.z].map(v => +v.toFixed(1)), me: [px, pz].map(v => +v.toFixed(1)), n: L.length, near: L.slice(0, 6), pl: (tilePlaces.get(tkey(c.x, c.z)) || []).length, ch: (chunks.get(tkey(c.x, c.z)) || []).length }; };
CZ.occ = () => ({ fading: [...OBX.fade.entries()].map(([id, f]) => [id, +f.a.toFixed(2), f.b.map(v => +v.toFixed(1))]) });
function frame() { if (hidden) return; requestAnimationFrame(frame);
  if (CZ.pan && CZ.pan.on) { if (CZ.pan.solo && CZ.lobby && CZ.lobby.on) { const n = performance.now(); if (n - FC.t < CZ.lobby.gap()) return; FC.t = n; CZ.lobby.frame(Math.min(clock.getDelta(), 0.1)); return; } CZ.pan.frame(Math.min(clock.getDelta(), 0.05)); return; }   /* 8 Dec: the lobby's own screens keep your room behind */   /* 7 Dec: the citizen panel is open: the world sleeps (6n) */
  if (CZ.jobs && CZ.jobs.card()) { const n = performance.now(); if (n - FC.t < 95) return; FC.t = n; }   /* 9 Dec (perf): a job card is open over a dark backdrop: the world behind draws at ~10 fps */
  const FRN = !!(window.VFRONT && VFRONT.on); if (FRN) { qT0 = 0; qF = 0; const n = performance.now();   /* slow frames here must not lower the graphics quality */
    if (CZ.lobby && CZ.lobby.on) { if (n - FC.t < CZ.lobby.gap()) return; FC.t = n; CZ.lobby.frame(Math.min(clock.getDelta(), 0.1)); return; }   /* 8 Dec (Dev): the lobby is your living room: only you are drawn, the world waits */
    if (FC.mode !== 'house') { clock.getDelta(); return; }   /* title, Instagram, code: nothing 3D is drawn */
    if (n - FC.t < (FC.moving ? 30 : 95)) return; FC.t = n; }   /* 7 Dec (Dev): a front screen (title, onboarding, home) is up: ~10 fps, smooth only while its camera glides */
  const dt = Math.min(clock.getDelta(), FRN ? 0.12 : 0.05);
  if (CZ.mp && CZ.mp.others.size) CZ.mp.frame(dt);   // LIGHT MULTIPLAYER: live players move
  let ix = joy.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0), iz = joy.y + ((keys.s || keys.arrowdown) ? 1 : 0) - ((keys.w || keys.arrowup) ? 1 : 0);
  if (CINE.on || YARD.on || FRN || (CZ.day1 && (CZ.day1.flying() || CZ.day1.circle)) || V3on()) ix = iz = 0;   /* 8 Dec: and during the first-trip flyover / the arrival circle */   // 1 Dec: you stand still while the camera glides down to your home
  if (PT.goal) { if (Math.hypot(ix, iz) > 0.1 || driving || DR.on || YARD.on || sitting) PT.goal = null; else { const gx = PT.goal.x - px, gz = PT.goal.z - pz, gd = Math.hypot(gx, gz); PT.goal.t += dt; if (gd < PT.goal.best - 0.3) { PT.goal.best = gd; PT.goal.t = 0; }
    if (gd < 0.9 || PT.goal.t > 1.2) PT.goal = null; else { const a = Math.atan2(gx, gz) - yaw - Math.PI, k = Math.min(1, gd / 2.5); ix = Math.sin(a) * k; iz = Math.cos(a) * k; } } }   // 30 Nov: tap to walk (gives up when blocked)
  goalRing.visible = !!PT.goal; if (PT.goal) goalRing.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 160);
  const mag = Math.min(1, Math.hypot(ix, iz));
  if (mag > 0.3 && !driving && !DR.on && !sitting && !CINE.on) { STK.t += dt; if (Math.hypot(px - STK.x, pz - STK.z) > 1.2) { STK.t = 0; STK.x = px; STK.z = pz; } else if (STK.t > 3) { STK.t = 0; unstick(); } } else { STK.t = 0; STK.x = px; STK.z = pz; }   // 1 Dec: walking but going nowhere for 3 s
  if (MOB && !driving && !DR.on && mag > 0.2 && performance.now() - PT.lookT > 900) { let dA = WK.a - yaw; dA = Math.atan2(Math.sin(dA), Math.cos(dA)); if (Math.abs(dA) < 2.3) yaw += dA * Math.min(1, dt * 1.1) * mag; }   // 30 Nov: the camera swings in behind you as you walk (not while you turn it yourself, not when you walk back toward it)
  if (sitting && mag > 0.1 && menuEl.hidden) standUp();   // 28 Nov: push the stick to stand up from a bench
  if (me.busy > 0) me.busy -= dt;
  if (jumpT > 0 && (jumpT -= dt) <= 0) land();
  if (DR.on) { /* building: you stand still, the camera looks down on your plot */ }
  else if (driving) { WK.v = 0; if (PED.el) stepCar(dt, Math.max(-1, Math.min(1, ix + PED.r - PED.l)), Math.max(-1, Math.min(1, iz - PED.g + PED.b))); else stepCar(dt, ix, iz); }
  else if (!sitting && (mag > 0.1 || WK.v > 0.05)) { const run = running || keys.shift, tgt = mag > 0.1 ? (run ? 9 : 4.6) * mag * (BLD ? BLD.slow : 1) : 0; if (mag > 0.1) { me.busy = 0; WK.a = Math.atan2(ix, iz) + yaw + Math.PI; }
    { const dv = tgt - WK.v; WK.v += dv > 0 ? Math.min(dv, (run ? 15 : 12) * dt) : Math.max(dv, -(mag > 0.1 ? 12 : 15) * dt); }   // 0 to walking in about a third of a second, and a short glide when you let go
    const sd = Math.max(SEA.depth(px, pz), TER.wDepth(px, pz)), a = WK.a, s = WK.v * (sd > 0 ? 1 - 0.5 * Math.min(1, sd / 1.2) : 1), nx = px + Math.sin(a) * s * dt, nz = pz + Math.cos(a) * s * dt;
    const okAt0 = jumpT > 0 && jumpD < 1.6 ? (x, z) => (x > BUILT.x0 && x < BUILT.x1 && z > COAST.shore + 6 && z < BUILT.z1) || (forestFree && forestFree(x, z)) || (ranchFree && ranchFree(x, z)) : !wetAt(px, pz) ? (x, z) => walkFree(x, z) && !wetAt(x, z) : walkFree; const okAt = (x, z) => okAt0(x, z) || SEA.ok(x, z);   // 29 Nov late: you can walk into the sea and swim   // no walking on water (if you are somehow in it, you can walk out)
    const st = s * dt, ax = Math.abs(nx - px), az = Math.abs(nz - pz); let go = okAt(nx, nz) ? [nx, nz] : null;
    if (!go) { const sx = ax > 0.02 * st && okAt(nx, pz), sz = az > 0.02 * st && okAt(px, nz);   // slide along the wall
      go = sx && ax >= 0.4 * st ? [nx, pz] : sz && az >= 0.4 * st ? [px, nz] : sidestep(a, st, okAt) || (sx ? [nx, pz] : sz ? [px, nz] : null); }   // 27 Nov: walking straight into a lamp post, a bin or a corner: step round it
    if (go) { if (jumpT > 0) jumpD += Math.hypot(go[0] - px, go[1] - pz); px = go[0]; pz = go[1]; stuckT = 0; }
    else if ((stuckT += dt) > 0.5 && !SEA.inSea(px, pz) && boxedIn(px, pz) && (walkFree(nx, nz) || !walkFree(px, pz))) { px = nx; pz = nz; }   // 27 Nov: never stuck. Pushing for half a second with no way out from here: he walks out
    let d = a - me.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); me.root.rotation.y += d * Math.min(1, dt * 12); if (mag > 0.1 || !(me.busy > 0)) me.play(WK.v > 6.2 ? 'sprint' : WK.v > 0.9 ? 'walk' : 'idle'); } else { WK.v = 0; if (!sitting && !(me.busy > 0)) me.play('idle'); }
  if (!driving) { footY += (floorAt(px, pz, footY) - footY) * Math.min(1, dt * 12); const sw = Math.max(SEA.depth(px, pz), TER.wDepth(px, pz)); me.root.position.set(px, (sitting ? sitting.y : 0.12) + Math.max(0, footY - GND) + TER.hAt(px, pz) + TER.wDepth(px, pz) + jumpY() - Math.min(sw, 1.18) + (sw > 1.1 ? Math.sin(WT.value * 2.2) * 0.05 : 0), pz); me.step(dt); 
    { let w = me.root.rotation.y - WK.ry; w = Math.atan2(Math.sin(w), Math.cos(w)); WK.ry = me.root.rotation.y; const turn = Math.abs(w) > 0.6 ? 0 : w / Math.max(dt, 1e-3), acc = (WK.v - WK.pv) / Math.max(dt, 1e-3); WK.pv = WK.v;
      const tl = sitting || jumpT > 0 || WK.v < 0.5 ? 0 : Math.max(-0.13, Math.min(0.13, -turn * WK.v * 0.012)), tp = sitting || WK.v < 0.3 ? 0 : Math.max(-0.06, Math.min(0.09, acc * 0.004 + WK.v * 0.009)); const tpS = sw > 1.1 ? (WK.v > 0.3 ? 0.5 : 0.12) : tp;   // swimming: lie forward in the water
      WK.lean += (tl - WK.lean) * Math.min(1, dt * 7); WK.tilt += (tpS - WK.tilt) * Math.min(1, dt * 4); me.root.rotation.order = 'YXZ'; me.root.rotation.z = WK.lean; me.root.rotation.x = WK.tilt;
      if (WK.sq > 0 && WK.base) { WK.sq = Math.max(0, WK.sq - dt * 3.2); const e = Math.sin(WK.sq * Math.PI) * WK.sq, B = WK.base; me.root.scale.set(B.x * (1 + 0.09 * e), B.y * (1 - 0.17 * e), B.z * (1 + 0.09 * e)); if (WK.sq === 0) me.root.scale.copy(B); } } }
  if (V3on()) CZ.v3.stream(); else { stream(px, pz, false); streamNature(px, pz, false); FOR.stream(px, pz, false); FOR.step(dt); RAN.stream(px, pz, false); RAN.step(dt); if (CZ.v3 && CZ.v3.pre) CZ.v3.preStep(); }   // 8 Dec: up in the 3D view the world builds round where you look, animals wait
  if (BLD) BLD.step(dt);
  const DC = DR.on ? dreamCam() : null, MC = TER.mapCam(), cyaw = DC ? DC.yaw : yaw; let cpit = DC ? DC.pitch : MC ? MC.pit : pitch; const cx = DC ? DC.x : px, cz = DC ? DC.z : pz;
  WV.w += ((WV.on && !driving ? 1 : 0) - WV.w) * Math.min(1, dt * 2.2); if (!DC && !MC && WV.w > 0.001) cpit += WV.w * Math.max(0, 0.7 - cpit);   // the work view: higher, looking down on the job
  const dist = DC ? DC.dist : MC ? MC.dist : (MOB ? (innerWidth > innerHeight ? 15 : 16) : innerWidth > innerHeight ? (FARV ? LDIST : 24) : 30) * PT.zoom * (driving ? 1.25 : 1) * (1 + 0.05 * WV.w), cp = Math.cos(cpit);
  const rise = DC ? 0 : Math.max(0, (driving ? carY : footY) - GND) + (driving ? 0 : TER.hAt(px, pz) + TER.wDepth(px, pz)); camPos.set(cx - Math.sin(cyaw) * dist * cp, 1.5 + rise + Math.sin(cpit) * dist, cz - Math.cos(cyaw) * dist * cp);
  occUpdate(camPos, cx, 1.5 + rise, cz, rise + GND, dt, DC || MC || YARD.on || FRN || DR.on);
  if (OBX.lift > 0.01) { camPos.y += 1.6 * OBX.lift; camPos.x += (cx - camPos.x) * 0.12 * OBX.lift; camPos.z += (cz - camPos.z) * 0.12 * OBX.lift; }   // 8 Dec (Dev): something in the way: the camera rises a little and comes a bit closer
  if (MOB && !DC && !MC) {   // 30 Nov: on phones the camera is close, so it slides in front of walls, trees and signs between it and you (checked a few times a second)
    if (++CCOL.n % 4 === 0) { CCOL.o.set(cx, 1.1 + rise, cz); CCOL.d.copy(camPos).sub(CCOL.o); const L = CCOL.d.length(); CCOL.d.divideScalar(L); CCOL.rc.set(CCOL.o, CCOL.d); CCOL.rc.far = L; CCOL.rc.camera = CAM;
      const near = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const kq = kOf(Math.floor(cx / TILE) + i, Math.floor(cz / TILE) + j), g = tiles.get(kq), nt = natTiles.get(kq); if (g && g.userData.lod === 0) near.push(g); if (nt) near.push(nt); } for (const o of camBlockers(cx, cz)) near.push(o);
      const h = CCOL.rc.intersectObjects(near, true).find(x => x.object.visible && !(x.object.material && x.object.material.opacity < 0.5) && !CZ.occInside(x.point)); /* 8 Dec: what fades does not push the camera in */ CCOL.k = h ? Math.max(0.25, (h.distance - 0.8) / L) : 1; }
    CCOL.s += (CCOL.k - CCOL.s) * Math.min(1, dt * (CCOL.k < CCOL.s ? 9 : 2.5)); if (CCOL.s < 0.999) camPos.set(cx, 1.6 + rise, cz).lerp(TMPV.set(cx - Math.sin(cyaw) * dist * cp, 1.5 + rise + Math.sin(cpit) * dist, cz - Math.cos(cyaw) * dist * cp), CCOL.s); }
  camLook.set(cx, DC ? 2.2 : 1.6 + rise, cz);
  if (CINE.on) { const k = Math.min(1, (performance.now() - CINE.t0) / 1000 / CINE.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; CAM.position.copy(CINE.from).lerp(camPos, e); CAM.lookAt(CINE.lv.copy(CINE.look).lerp(camLook, e)); first = false; if (k >= 1) { CINE.on = false; root.classList.remove('cine'); if (CINE.done) CINE.done(); } }   // 1 Dec: the welcome-home glide
  else { if (first) { CAM.position.copy(camPos); first = false; } else CAM.position.lerp(camPos, Math.min(1, dt * (MOB && CCOL.s < 0.98 ? 9 : 5))); CAM.lookAt(camLook); }
  if (FRN && FC.on) { const k = FC.snap ? 1 : Math.min(1, dt * 2.4); FC.snap = false; FC.cur.lerp(FC.pos, k); FC.lk.lerp(FC.look, k); CAM.position.copy(FC.cur); CAM.lookAt(FC.lk); FC.moving = FC.cur.distanceToSquared(FC.pos) > 0.02; }
  if (CZ.camHook && !FRN) CZ.camHook(CAM, dt);
  if (V3on()) CZ.v3.cam(CAM, dt);   /* 8 Dec (Dev): See in 3D owns the camera while it is up */   /* 8 Dec: the flyover and the slow circle round your house own the camera */
  if (!DC && !MC && !YARD.on && !FRN) { const nr = 0.3; if (CAM.near !== nr) { CAM.near = nr; CAM.updateProjectionMatrix(); } } else if (CAM.near !== 0.5) { CAM.near = 0.5; CAM.updateProjectionMatrix(); }   // 8 Dec: no more slicing near the camera; whole houses and trees fade instead (occUpdate)
  if (YARD.cam) YARD.cam(CAM, dt);   // 5 Dec: the home + yard designer flies its own camera round your plot
  if (V3on()) sky.position.set(CZ.v3.tx, 0, CZ.v3.tz); else sky.position.set(px, 0, pz); stars.position.copy(sky.position); disc.position.set(px + SUND.x * 520, SUND.y * 520, pz + SUND.z * 520);
  sun.position.set(px + SUND.x * 170, SUND.y * 170, pz + SUND.z * 170); sun.target.position.set(px, 0, pz); sun.target.updateMatrixWorld();
  if (!V3on()) { peopleT -= dt; if (peopleT <= 0) { peopleT = 1; refreshPeople(); } stepPeople(dt); }   // 8 Dec: walkers wait while you look from above
  drawSmoke(dt); lifeT += dt; WT.value = WT.fix != null ? WT.fix : RM ? 0 : lifeT % 3600; if (!RM) stepLife(dt, lifeT); else buntU.uT.value = 0;
  UPL.value.set(px, driving ? carY : footY, pz); SFX.tick(dt); stepBfx(dt); GRASS.step(); PHYS.step(dt); LEAVES.step(dt); SEA.step(dt); BEACH.step(dt); TER.step(dt);
  if (!CZ.noDraw) { FOR.cut(); R3.render(S3, CAM); }   /* 8 Dec: nothing is drawn while the travel fade is dark */
  drawTags(); drawPeopleTags(); hudStep(dt); if (window.__czPins) window.__czPins();   /* 7 Dec: the world pins (6l), after the camera moved */
  qF++; { const qn = performance.now(); if (qn - qT0 > 1000) { if (qT0) autoQ(qFps = qF * 1000 / (qn - qT0)); qT0 = qn; qF = 0; } } frames++; fpsT += dt; if (fpsT > 1) { $('czFps').textContent = Math.round(qFps || frames / fpsT) + ' fps · ' + R3.info.render.calls + ' draws · ' + Math.round(R3.info.render.triangles / 1000) + 'k tris · ' + [...tiles.values()].filter(Boolean).length + ' squares'; frames = 0; fpsT = 0; } }
// ---------- 1 Dec (Dev's UI plan, step A): the first two minutes. Start card, welcome-home glide, a 3-step guide, friend's link. ----------
// One card at a time, one big button, skip anytime. Saved on this phone: vin_guide (guide done), vin_wel_skip (chose to look around), vin_visit_cta (friend card seen).
const FC = { on: false, snap: true, moving: false, t: 0, pos: new T.Vector3(), look: new T.Vector3(), cur: new T.Vector3(), lk: new T.Vector3() };   // 7 Dec: the front screens' camera (front.js)
const CINE = { on: false, t: 0, dur: 3.4, from: new T.Vector3(), look: new T.Vector3(), lv: new T.Vector3(), done: null };
{ const c = document.createElement('style'); c.textContent = `
#czWel { position: absolute; inset: 0; z-index: 6; display: grid; place-items: end center; padding: 0 16px calc(28px + var(--b)); background: linear-gradient(transparent 40%, rgba(43,36,32,.35)); }
@media (min-height: 501px) and (orientation: landscape) { #czWel { place-items: center; background: rgba(43,36,32,.25); } }
#czWel[hidden], #czGuide[hidden], #czBig[hidden] { display: none; }
#czWel .wc { width: min(400px, calc(100vw - 32px)); box-sizing: border-box; background: #FBF6EC; color: #2B2420; border-radius: 24px; padding: 22px 20px 14px; box-shadow: 0 10px 30px rgba(43,36,32,.3); text-align: center; font-family: Poppins, system-ui, sans-serif; animation: czUp .45s ease-out; }
@media (max-height: 500px) { #czWel { place-items: center; } #czWel .wc { padding: 14px 18px 8px; } #czWel .wf { display: none; } #czWel h2 { margin-top: 0; } }
#czWel .wf { width: 58px; height: 58px; margin: -52px auto 6px; border-radius: 20px; background: #FBF6EC; box-shadow: 0 4px 12px rgba(43,36,32,.2); display: grid; place-items: center; font-size: 32px; }
#czWel h2 { margin: 4px 0 4px; font-size: 22px; font-weight: 800; } #czWel p { margin: 0 0 14px; font-size: 14px; font-weight: 500; line-height: 1.45; opacity: .8; }
#czWelF { display: flex; gap: 8px; } #czWelF input { flex: 1; min-width: 0; height: 48px; box-sizing: border-box; border: 2px solid #e2d8c4; border-radius: 14px; padding: 0 14px; background: #fff; color: #2B2420; font: 600 16px Poppins, system-ui, sans-serif; }
#czWelF button { height: 48px; padding: 0 18px; border: 0; border-radius: 14px; background: #2e9c8a; box-shadow: 0 3px 0 #1f7466; color: #fff; font: 800 15px Poppins, system-ui, sans-serif; cursor: pointer; }
#czWelM { display: block; min-height: 1.2em; margin: 8px 0 2px; font: 600 12.5px/1.4 Poppins, system-ui, sans-serif; color: #8a4a2e; }
#czWel .wb { display: flex; align-items: center; justify-content: center; width: 100%; height: 50px; box-sizing: border-box; border: 0; border-radius: 14px; background: #2e9c8a; box-shadow: 0 3px 0 #1f7466; color: #fff; font: 800 16px Poppins, system-ui, sans-serif; text-decoration: none; cursor: pointer; margin-top: 4px; }
#czWel .wl { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
#czWel .wcode { margin: 4px 0 14px; font: 800 38px/1 Poppins, system-ui, sans-serif; letter-spacing: 3px; } #czWel .wdot { display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 50%; background: #2e9c8a; animation: czHi 1.1s infinite; vertical-align: 1px; }
#czWel #czWelM { color: #6b5a4a; } #czLogin[hidden], #czOut[hidden] { display: none; }
#czLogin { width: 100%; min-height: 44px; margin: 12px 0 0; border: 0; border-radius: 12px; background: #2e9c8a; box-shadow: 0 3px 0 #1f7466; color: #fff; font: 800 14px/1.2 Poppins, system-ui, sans-serif; cursor: pointer; }
#czOut { all: unset; cursor: pointer; display: block; margin: 18px 0 4px; font: 700 13px Poppins, system-ui, sans-serif; opacity: .6; }
#czWel .lk { all: unset; cursor: pointer; display: inline-block; padding: 8px 12px; font: 700 13.5px Poppins, system-ui, sans-serif; opacity: .65; }
#czGuide { position: absolute; z-index: 5; left: 50%; transform: translateX(-50%); top: calc(12px + var(--t)); width: min(420px, calc(100vw - 32px)); box-sizing: border-box; display: flex; gap: 12px; align-items: center; background: #FBF6EC; color: #2B2420; border-radius: 20px; padding: 10px 12px; box-shadow: 0 6px 20px rgba(43,36,32,.25); font-family: Poppins, system-ui, sans-serif; animation: czUp .35s ease-out; }
@media (orientation: portrait) { #czGuide { top: auto; bottom: calc(196px + var(--b)); } }
@media (orientation: landscape) and (max-width: 1100px) { #czGuide { width: min(380px, calc(100vw - 300px)); } }
#cozy.guiding #czClock { visibility: hidden; }
#czGuide .gf { flex: none; width: 40px; height: 40px; border-radius: 50%; background: #e3f3ef; overflow: hidden; display: grid; place-items: end center; } #czGuide .gf img { width: 86%; margin-bottom: -10%; }
#czGuide { width: min(300px, calc(100vw - 32px)) !important; padding: 7px 10px !important; gap: 9px !important; border-radius: 16px !important; } #czGuide .gn { font-size: 11px !important; } #czGuide .gs { font-size: 13px !important; line-height: 1.25 !important; }
#czGuide .gt { flex: 1; min-width: 0; } #czGuide .gn { display: block; font-size: 11px; font-weight: 700; opacity: .55; text-transform: uppercase; letter-spacing: .06em; } #czGuide .gs { display: block; font-size: 14px; font-weight: 600; line-height: 1.35; }
#czGuide .gx { all: unset; cursor: pointer; flex: none; padding: 8px 6px; font: 700 12px Poppins, system-ui, sans-serif; opacity: .55; } #czGuide .gok { flex: none; height: 40px; padding: 0 14px; border: 0; border-radius: 12px; background: #2e9c8a; color: #fff; font: 800 14px Poppins, system-ui, sans-serif; cursor: pointer; } #czGuide .gok[hidden] { display: none; }
#czBig { position: absolute; z-index: 5; left: 0; right: 0; top: 22%; text-align: center; pointer-events: none; color: #fff; font-family: Poppins, system-ui, sans-serif; text-shadow: 0 2px 12px rgba(43,36,32,.55); animation: czBig 3.6s ease-in-out forwards; }
#czBig small { display: block; font-size: 20px; font-weight: 700; } #czBig b { display: block; font-size: clamp(30px, 7vw, 54px); font-weight: 800; line-height: 1.1; overflow-wrap: anywhere; padding: 0 16px; }
@keyframes czBig { 0% { opacity: 0; transform: translateY(14px) scale(.96); } 15%, 80% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes czUp { from { opacity: 0; transform: translate(var(--tx, 0), 18px); } to { opacity: 1; transform: translate(var(--tx, 0), 0); } } #czGuide { --tx: -50%; }
#cozy .czHi { animation: czHi 1.1s ease-in-out infinite; } @keyframes czHi { 0%, 100% { box-shadow: 0 0 0 0 rgba(46,156,138,.0), var(--sh); } 50% { box-shadow: 0 0 0 10px rgba(46,156,138,.55), var(--sh); } }
#czDream[hidden], #czGoHome[hidden], #czShare[hidden] { display: none; }
/* 1 Dec step B: 4 corners. Top left = you + today; top right = menu + minimap; the clock moves into Settings */
#czClock { display: none !important; }
#czMe { left: auto !important; right: calc(122px + var(--r)); top: calc(18px + var(--t)) !important; width: 50px; height: 50px; padding: 0 !important; justify-content: center; border-radius: 50% !important; }
#czMe .av { width: 36px; height: 36px; } #czMe #czMeName, #czMe kbd { display: none; }
@media (orientation: portrait) { #czMe { right: calc(104px + var(--r)); top: calc(16px + var(--t)) !important; } }
#czToday { top: calc(12px + var(--t)) !important; } #czTodayH span b { font-weight: 800; max-width: 118px; display: inline-block; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; white-space: nowrap; }
#czMenu .mtabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin: 10px 0 4px; } #czMenu .mtabs button { border: 0; border-radius: 14px; background: rgba(43,36,32,.06); color: var(--ink); padding: 8px 4px 7px; font: 700 12.5px Poppins, system-ui, sans-serif; cursor: pointer; display: grid; justify-items: center; gap: 2px; } #czMenu .mtabs i { font-style: normal; font-size: 20px; line-height: 1.1; }
#czMenu .mtabs button[aria-selected=true] { background: #2e9c8a; color: #fff; box-shadow: 0 3px 0 #1f7466; }
#czMenu section[hidden] { display: none; } #czMenu .soon { margin: 14px 2px 0; font: 600 12px/1.4 Poppins, system-ui, sans-serif; opacity: .55; }
#czMeCard { display: flex; align-items: center; gap: 12px; margin: 12px 0 4px; padding: 12px; border-radius: 16px; background: #fff; box-shadow: 0 1px 3px rgba(43,36,32,.15); } #czMeCard .fc { flex: none; width: 46px; height: 46px; border-radius: 50%; background: #2e9c8a; color: #fff; display: grid; place-items: center; font: 800 20px Poppins, system-ui, sans-serif; }
#czMeCard b { display: block; font: 800 16px Poppins, system-ui, sans-serif; overflow-wrap: anywhere; } #czMeCard small { display: block; font: 600 12px Poppins, system-ui, sans-serif; opacity: .6; }
#czGoHome, #czShare { width: 100%; min-height: 44px; margin: 10px 0 0; border: 0; border-radius: 12px; background: #fff; box-shadow: 0 1px 3px rgba(43,36,32,.18); color: var(--ink); font: 800 14px Poppins, system-ui, sans-serif; cursor: pointer; }
#czMenu .grab { display: none; }
#czMenu .lobby { flex: none; margin-right: 8px; padding: 6px 12px; border-radius: 99px; background: rgba(43,36,32,.08); color: var(--ink); font: 700 13px Poppins, system-ui, sans-serif; text-decoration: none; } #czMenu .mh { gap: 4px; } #czMenu .mh .x { margin-left: auto; }
@media (orientation: portrait) { #czMenu { align-items: flex-end; } #czMenu .sh { width: 100% !important; height: 78% !important; border-radius: 22px 22px 0 0; padding-top: 8px !important; box-shadow: 0 -6px 20px rgba(43,36,32,.25) !important; animation: czUp .3s ease-out; } #czMenu .grab { display: block; width: 44px; height: 5px; margin: 0 auto 6px; border-radius: 9px; background: rgba(43,36,32,.18); } }
@media (orientation: landscape) { #czMenu { justify-content: flex-end; } #czMenu .sh { box-shadow: -4px 0 16px rgba(43,36,32,.25) !important; padding-left: 16px !important; padding-right: calc(16px + var(--r)) !important; } }
/* 8 Dec (Dev): the car button always shows once you have a car (the arc never has a gap); away from roads a tap explains */
#cozy.cine > :not(canvas):not(#czBig):not(#czFade) { visibility: hidden; }
@media (prefers-reduced-motion: reduce) { #czWel .wc, #czGuide, #cozy .czHi { animation: none; } #czBig { animation: czBig 3.6s step-end forwards; } }`; document.head.appendChild(c); }
const welEl = document.createElement('div'); welEl.id = 'czWel'; welEl.hidden = true;
welEl.innerHTML = '<div class="wc" role="dialog" aria-modal="true" aria-labelledby="czWelT" id="czWelC"></div>';
root.appendChild(welEl);
const guideEl = document.createElement('div'); guideEl.id = 'czGuide'; guideEl.hidden = true; guideEl.style.display = 'none'; guideEl.setAttribute('role', 'status');
guideEl.innerHTML = `<div class="gf" aria-hidden="true"><img src="kenney/chars/thumbs/female-c.png" alt=""></div><div class="gt"><span class="gn" id="czGn"></span><span class="gs" id="czGs"></span></div><button type="button" class="gok" id="czGok" hidden>OK</button><button type="button" class="gx" id="czGx">Skip</button>`;
root.appendChild(guideEl);
function bigTitle(top, name) { const b = document.createElement('div'); b.id = 'czBig'; b.innerHTML = '<small></small><b></b>'; b.firstChild.textContent = top; b.lastChild.textContent = name; root.appendChild(b); setTimeout(() => b.remove(), 3700); }
const gateRing = goalRing.clone(); gateRing.material = goalRing.material.clone(); gateRing.material.color.set(0x2e9c8a); gateRing.scale.setScalar(1.8); gateRing.visible = false; S3.add(gateRing);
const GD = { step: null, home: null, sawEd: false, tm: 0, hi: null };
function guideSay(n, text, ok) { root.classList.add('guiding'); try { setFold(true); } catch (e) {} if (CZ.mira) CZ.mira.hint(text, true); }   // 8 Dec (Dev): Mira in hint mode (bottom centre), the old top bar is gone   /* 8 Dec (Dev): one voice at a time, the tasks fold to a chip */
function guideHi(el) { if (GD.hi) GD.hi.classList.remove('czHi'); GD.hi = el; if (el) el.classList.add('czHi'); }
function guideEnd(done) { clearInterval(GD.tm); GD.step = null; guideEl.hidden = true; if (CZ.mira) CZ.mira.clear(); root.classList.remove('guiding'); gateRing.visible = false; guideHi(null); LS.set('vin_guide', 1); if (done) { bigTitle("You're a citizen of", 'Vinland'); toast('Your tasks for today are on the top left'); setFold(false); } }
function guideGo(step) { const h = GD.home; GD.step = step;
  if (step === 'gate') { const g = GD.gate || findFree(h.x, h.z + 6.5); gateRing.position.set(g[0], floorAt(g[0], g[1], GND) + 0.08 + TER.hAt(g[0], g[1]), g[1]); gateRing.visible = true; guideHi(null); guideSay('Mira · 1/3', 'Walk to the green circle at your gate.'); }
  else if (step === 'style') { gateRing.visible = false; guideHi($('czAct')); GD.sawEd = false; guideSay('Mira · 2/3', 'Tap Style to make it yours.'); }
  else if (step === 'photo') { gateRing.visible = false; guideHi($('czPhoto')); photoTaken = false; guideSay(canDream(h) ? 'Mira · 3/3' : 'Mira · 2/2', 'Lovely! Take a photo of your home.'); }
  else if (step === 'done') { guideHi(null); guideEnd(true); } }
function guideTick() { const h = GD.home; if (!GD.step || !h) return; if (gateRing.visible) gateRing.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 200);
  if (GD.step === 'gate' && Math.hypot(gateRing.position.x - px, gateRing.position.z - pz) < 2.4) guideGo(canDream(h) ? 'style' : 'photo');
  else if (GD.step === 'style') { if (DR.on) { GD.sawEd = true; } else if (GD.sawEd) guideGo('photo'); }
  else if (GD.step === 'photo' && photoTaken) { GD.step = 'wait'; setTimeout(() => guideGo('done'), 900); } }
$('czGx').onclick = () => { guideEnd(false); toast('No problem. Your home is in the menu anytime.'); };
function startGuide(h) { GD.home = h; const go = () => { clearInterval(GD.tm); GD.tm = setInterval(() => { try { guideTick(); } catch (e) {} }, 250); guideGo('gate'); };
  if (CZ.mira) CZ.mira.talk([`Hi @${h.user}, I'm Mira! Welcome to your street.`, 'This is your home. Let\'s walk over and see it!'], go); else go(); }   // 8 Dec (Dev): first arrival = talk mode
function welcomeHome(h, quiet) {   // the camera starts high over the town and glides down to your gate, then the guide starts
  welEl.hidden = true; if (driving) leaveCar(); if (sitting) standUp();
  const f = findFree(h.x, h.z + 11); px = f[0]; pz = f[1]; if (!MOB) pitch = Math.max(pitch, 0.8);   /* laptops: look over the houses across the road */ footY = floorAt(px, pz, GND); stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); refreshPeople(); mapK = '';
  yaw = Math.PI; WK.a = Math.PI; me.root.rotation.y = Math.PI; PT.goal = null;
  CINE.from.set(h.x + 40, 95, h.z + 125); CINE.look.set(h.x, 0, h.z); CINE.t0 = performance.now(); CINE.dur = RM ? 0.01 : 3.4; CINE.on = true; root.classList.add('cine');
  CINE.done = () => { visitedHome = true; if (!quiet) bigTitle('Welcome home,', '@' + h.user); setTimeout(() => { if (!(CZ.day1 && CZ.day1.arrive(true)) && !LS.get('vin_guide')) startGuide(h); }, quiet ? 200 : 2600); }; }
CZ.welcomeHome = welcomeHome; CZ.guideGo = guideGo;   // test hooks
// login inside the game: the same code login as the website (you DM a short code to @buildacountry, the game checks every 3 s and logs you in)
const LOGIN_URL = 'https://whhohzvvxhzpcsdcyuks.supabase.co/functions/v1/vin-login', IG_DM = 'https://ig.me/m/buildacountry';
const lapi = b => fetch(LOGIN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
const LG = { code: '', poll: '', exp: 0, st: '', timer: 0, busy: false }, esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clSave = () => { try { localStorage.setItem('vin_code', LG.code ? JSON.stringify({ code: LG.code, poll: LG.poll, exp: LG.exp }) : ''); } catch (e) {} };
const clStop = st => { clearTimeout(LG.timer); LG.code = LG.poll = ''; LG.st = st || ''; clSave(); };
let welMode = 'start';
function welHTML(m) { const card = (icon, h, p, body) => `<div class="wf" aria-hidden="true">${icon}</div><h2 id="czWelT">${h}</h2>${p ? `<p>${p}</p>` : ''}${body}`;
  const green = (id, t) => `<button type="button" class="wb" id="${id}">${t}</button>`, link = (id, t) => `<button type="button" class="lk" id="${id}">${t}</button>`;
  if (m && typeof m === 'object') return card(m.icon, m.h, m.p, m.body);   // 5 Dec: coin cards
  if (m === 'start') return card('🏡', 'Welcome to Vinland', 'Every home here belongs to a real follower of @buildacountry. Log in to find yours.', green('czWlIn', 'Log in with Instagram') + `<div class="wl">${link('czWlVis', 'Visit a friend’s home')}${link('czWelX', 'Just look around')}</div>`);
  if (m === 'cta') return card('🏡', 'Want your own home here?', 'Every home in Vinland belongs to a real follower. Follow @buildacountry and comment HOME on our latest reel to get yours.', green('czWlIn', 'I have a home: log in') + `<div class="wl">${link('czWelX', 'Not now')}</div>`);
  if (m === 'visit') return card('🔎', 'Visit a home', 'Type any citizen’s Instagram name.', `<form id="czWelF" autocomplete="off"><input id="czWelI" aria-label="Instagram name" placeholder="Instagram name" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="submit">Go</button></form><small id="czWelM" aria-live="polite"></small><div class="wl">${link('czWlBack', 'Back')}</div>`);
  if (m === 'nohome') { const u = esc((SESS() || {}).user || ''); return card('🏗️', 'Welcome, @' + u, LG.st === 'building' || LG.built ? 'Your home is being built right now. It shows up on the map soon, so come back in a little while.' : 'You don’t have a home yet. Comment HOME on our latest reel and we’ll build yours.', green('czWelX', 'Look around Vinland')); }
  if (LG.st === 'getting') return card('🔑', 'Getting your code…', '', '');
  if (LG.code && ['wait', 'building', 'nofollow'].includes(LG.st)) return card('🔑', 'Send this code to @buildacountry', 'Send it in an Instagram DM, then come back here. You’re logged in by yourself within seconds.',
    `<div class="wcode">VIN-${esc(LG.code)}</div><a class="wb" id="czWlGo" href="${IG_DM}" target="_blank" rel="noopener">Copy code and open Instagram</a><small id="czWelM" aria-live="polite">${LG.st === 'nofollow' ? '👋 Got it! Follow @buildacountry first, then send it again.' : LG.st === 'building' ? '🏗️ Got it! Building your home…' : '<i class="wdot"></i> Waiting for your message (the code works for 10 minutes)'}</small><div class="wl">${link('czWlChk', LG.checking ? 'Checking…' : '🔄 I sent it · check now')}${link('czWlCancel', 'Cancel')}</div>`);
  const why = LG.st === 'expired' ? 'That code expired. Get a new one.' : LG.st === 'error' ? 'Could not reach Vinland. Check your internet and try again.' : '';
  return card('🔑', 'Log in with Instagram', 'We show you a short code. You send it to @buildacountry in a DM, and the game logs you in by itself.', `${why ? `<small id="czWelM">${why}</small>` : ''}${green('czWlNew', 'Get my code')}<div class="wl">${link('czWlBack', 'Back')}</div>`); }
function showWelcome(m) { welMode = m || welMode; $('czWelC').innerHTML = welHTML(welMode); welEl.hidden = false; const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  on('czWelX', () => { welEl.hidden = true; if (welMode === 'start') LS.set('vin_wel_skip', 1); if (welMode === 'start' || welMode === 'cta') toast('Log in or visit homes anytime from the menu'); });
  on('czWlIn', () => showWelcome('login')); on('czWlVis', () => showWelcome('visit')); on('czWlBack', () => showWelcome(SESS() ? 'nohome' : 'start'));
  on('czWlNew', clNew); on('czWlChk', () => { if (LG.checking) return; LG.checking = true; showWelcome('login'); clCheck().finally(() => { LG.checking = false; if (LG.poll && !SESS()) { showWelcome('login'); toast('Not here yet. Send VIN-' + LG.code + ' to @buildacountry, then tap again'); } }); }); on('czWlCancel', () => { clStop(''); showWelcome('login'); });
  on('czWlGo', () => { try { navigator.clipboard.writeText('VIN-' + LG.code); } catch (e) {} });
  const f = $('czWelF'); if (f) { f.onsubmit = e => { e.preventDefault(); const raw = $('czWelI').value.trim().replace(/^@/, ''), h = homeOf(raw), msg = $('czWelM');
      if (!raw) { msg.textContent = 'Type an Instagram name, like @yourname.'; return; }
      if (!h) { msg.textContent = 'No home for @' + raw.slice(0, 30) + ' yet.'; return; }
      welEl.hidden = true; $('czWelI').blur(); const goV = () => busTo(h.x, h.z + 9, "This is @" + h.user + "'s home", () => { visitedHome = true; }); if (h === meHome) goV(); else busPay('visit', goV); };
    setTimeout(() => { if (!TOUCH) $('czWelI').focus(); }, 300); } }
async function clNew() { LG.st = 'getting'; showWelcome('login');
  try { const r = await lapi({ action: 'code_new' }); if (!r || !r.ok) throw 0; Object.assign(LG, { code: r.code, poll: r.poll, exp: new Date(r.expires).getTime(), st: 'wait' }); clSave(); } catch (e) { LG.st = 'error'; }
  if (!welEl.hidden && welMode === 'login') showWelcome('login'); clLoop(); }
function clLoop() { clearTimeout(LG.timer); if (!LG.poll) return; LG.timer = setTimeout(async () => { await clCheck(); clLoop(); }, 3000); }
async function clCheck() { if (!LG.poll || SESS() || LG.busy) return; LG.busy = true;
  try { if (Date.now() > LG.exp) { clStop('expired'); if (welMode === 'login' && !welEl.hidden) showWelcome('login'); return; }
    let r; try { r = await lapi({ action: 'code_check', poll: LG.poll }); } catch (e) { return; }
    if (r && r.ok && r.user && r.token) { const u = String(r.user).toLowerCase(); try { localStorage.setItem('vin_session', JSON.stringify({ user: u, token: r.token, exp: r.expires })); } catch (e) {} LG.built = !!r.home; clStop(''); loggedIn(); return; }
    if (r && r.wait) { const st = r.nofollow ? 'nofollow' : r.building ? 'building' : 'wait'; if (st !== LG.st) { LG.st = st; if (welMode === 'login' && !welEl.hidden) showWelcome('login'); } return; }
    if (r && r.error) { clStop(r.error === 'expired' ? 'expired' : 'error'); if (welMode === 'login' && !welEl.hidden) showWelcome('login'); } } finally { LG.busy = false; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && LG.poll) clCheck(); });   // back from Instagram: check at once
addEventListener('pageshow', () => { if (LG.poll) { clCheck(); clLoop(); } }); addEventListener('focus', () => { if (LG.poll) clCheck(); });   // 5 Dec (Dev): also when the phone brings the page back from memory
try { const o = JSON.parse(localStorage.getItem('vin_code') || 'null'); if (o && o.poll && o.exp > Date.now()) { Object.assign(LG, o, { st: 'wait' }); clLoop(); } } catch (e) {}
function loggedIn() { const se = SESS(); if (!se) return; meName = String(se.user).toLowerCase(); LS.set('vin_me', meName); showMe(); closeMenu();
  if (meHome) { welEl.hidden = true; welcomeHome(meHome); } else showWelcome('nohome'); }
addEventListener('storage', e => { if (e.key === 'vin_session' && SESS() && !meHome) loggedIn(); });   // logged in on the website in another tab
function logOut() { try { localStorage.removeItem('vin_session'); } catch (e) {} meName = null; LS.set('vin_me', null); showMe(); closeMenu(); toast('Logged out on this phone'); }
{ const lo = document.createElement('button'); lo.type = 'button'; lo.id = 'czOut'; lo.className = 'lk2'; lo.hidden = true; lo.onclick = logOut; document.querySelector('#czMenu section[data-p=set]').appendChild(lo); }
$('czLogin').onclick = () => { closeMenu(); showWelcome('login'); };
$('czGoHome').onclick = () => { closeMenu(); if (meHome) { if (CZ.day1) return CZ.day1.trip({ home: true }); busTo(meHome.x, meHome.z + 9, 'Welcome home, @' + meHome.user); } };
// 5 Dec (Dev): SHARE MY HOME. The friend opens the game right at your gate. Phone share sheet, else copy the link.
const shareURL = u => 'https://buildacountry.github.io/map/?cozy&hud' + (/[?&]lt\b/.test(location.search) ? '&lt' : '') + '&visit=' + encodeURIComponent(u);
async function shareHome() { if (!meHome) return; const url = shareURL(meHome.user), text = 'Come see my home in Vinland 🏡'; closeMenu(); try { window.goatcounter && goatcounter.count({ path: 'game-share-home', title: 'game-share-home', event: true }); } catch (e) {}
  if (navigator.share) { try { await navigator.share({ title: 'My home in Vinland', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast('Link copied. Paste it to a friend 🏡'); } catch (e) { window.prompt('Copy this link and send it to a friend:', url); } }
$('czShare').onclick = shareHome; CZ.share = { url: shareURL };
// The friend's welcome: a big "This is @user's home" title, then a small banner that never blocks playing.
{ const c = document.createElement('style'); c.textContent = `#czFr { --tx: -50%; position: absolute; z-index: 5; left: 50%; bottom: calc(18px + var(--b)); transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: min(520px, 92vw); padding: 8px 8px 8px 14px; border-radius: 18px; background: #FBF6EC; color: var(--ink); box-shadow: 0 4px 14px rgba(43,36,32,.3); font: 600 13px/1.3 Poppins, system-ui, sans-serif; animation: czUp .4s ease-out; }
#czFr[hidden] { display: none; } #czFr .em { font-size: 24px; } #czFr b { display: block; font-size: 14.5px; font-weight: 800; } #czFr button { flex: none; border: 0; cursor: pointer; font: 800 13px Poppins, system-ui, sans-serif; }
#czFr .in { padding: 9px 12px; border-radius: 12px; background: #2e9c8a; color: #fff; box-shadow: 0 3px 0 #1f7466; } #czFr .x { width: 32px; height: 32px; border-radius: 50%; background: rgba(43,36,32,.08); color: var(--ink); }
@media (orientation: landscape) { #czFr { bottom: auto; top: calc(14px + var(--t)); max-width: min(440px, calc(100vw - 560px)); min-width: 260px; } }
@media (orientation: portrait) { #czFr { bottom: calc(200px + var(--b)); } }
#cozy.cine #czFr, #cozy.editing #czFr { display: none; }`; document.head.appendChild(c); }
function friendBanner(h) { if (meName || $('czFr')) return; const b = document.createElement('div'); b.id = 'czFr'; b.setAttribute('role', 'status');
  b.innerHTML = '<span class="em" aria-hidden="true">🏡</span><span style="flex:1;min-width:0"><b>Want your own home here?</b>Follow @buildacountry + comment HOME</span><button type="button" class="in">Log in</button><button type="button" class="x" aria-label="Close">✕</button>';
  b.querySelector('.in').onclick = () => { b.remove(); showWelcome('login'); }; b.querySelector('.x').onclick = () => b.remove(); root.appendChild(b); }
CZ.friend = friendBanner;   // test hook
CZ.login = { LG, show: showWelcome };   // test hook
showMe();
CZ.dreamable = () => homes.filter(canDream).slice(0, 3).map(h => h.user);
function startFlow() { const vh = VISIT && homeOf(VISIT);
  if (vh) { const own = meHome && meHome === vh; setTimeout(() => bigTitle(own ? 'Welcome home,' : 'This is', own ? '@' + vh.user : '@' + vh.user + '’s home'), 400); visitedHome = true;   /* 5 Dec (Dev): Share my home. The friend's welcome */
    if (!own && !meName) setTimeout(() => friendBanner(vh), 4300);
    return; }
  if (meHome) { if (!LS.get('vin_guide')) welcomeHome(meHome); else setTimeout(() => toast('Welcome back, @' + meHome.user), 600); return; }
  if (LG.poll) setTimeout(() => showWelcome('login'), 500); else if (SESS()) setTimeout(() => showWelcome('nohome'), 500); else if (!LS.get('vin_wel_skip')) setTimeout(() => showWelcome('start'), 500); }
// 6 Dec (Dev: "make it international ... proper planning", his orange spot + "airport will face this side"): VINLAND INTERNATIONAL, between the
// New City road and the river, south of the highway. Front (terminal, VINLAND gate, car parks) faces the town. Roads (Dev, 6 Dec): every one joins a map road straight on,
// 8 m like the town's streets: the river road (x 552.5) and the street at x 1404 carry on north, the gate road (x 972) meets the town's top road, the avenue (z 798) meets the New City road; ring road round the fence. Runway, taxiway, 12 gates, cargo, hangars, fuel farm, tower, fire station behind.
// Made in Blender by script (studio repo airport/build_intl.py) -> models/vinland_international.glb (~0.9 MB, ~45k triangles, 3 parts: main / glass / glow).
// Loads only when you come within ~1.1 km (never at start, so the first load is unchanged); hidden again when you are far away. Nature does not grow on it.
const AP = CZ.airport = { x: 975, z: 968, ry: Math.PI, y: 0.34, mesh: null, busy: false };
CZ.apMask = (x, z) => (x > 545 && x < 1411 && z > 790 && z < 1145) || (z > 586 && z < 800 && (Math.abs(x - 972) < 7 || Math.abs(x - 1404) < 7 || Math.abs(x - 552.5) < 7)) || (Math.abs(z - 798) < 7 && x > 1400 && x < 1604);
async function apLoad() { AP.busy = true;
  try { const buf = await (await fetch('models/vinland_international.glb?v=6dec4')).arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(12, true),
      J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), b0 = 20 + jl + 8, at = a => b0 + (J.bufferViews[a.bufferView].byteOffset || 0) + (a.byteOffset || 0), Q = (J.nodes[0].scale || [0.01])[0];
    const g = new T.Group(), c = Math.cos(AP.ry), sn = Math.sin(AP.ry), y0 = AP.y + (CZ.terrain ? CZ.terrain.hAt(AP.x, AP.z) : 0);
    const MAT = { vin_main: new T.MeshLambertMaterial({ vertexColors: true }), vin_glass: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x5a5a5a, shininess: 46 }), vin_glow: new T.MeshBasicMaterial({ vertexColors: true }) };
    J.meshes[0].primitives.forEach(pr => { const pa = J.accessors[pr.attributes.POSITION], ca = J.accessors[pr.attributes.COLOR_0], ia = J.accessors[pr.indices];
      const po = at(pa), ps = J.bufferViews[pa.bufferView].byteStride || 6, co = at(ca), n = ia.count, I = ia.componentType === 5125 ? new Uint32Array(buf, at(ia), n) : new Uint16Array(buf, at(ia), n);
      const P = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const v = I[i], o = po + v * ps, x = dv.getInt16(o, true) * Q, y = dv.getInt16(o + 2, true) * Q, z = dv.getInt16(o + 4, true) * Q, q = co + v * 4;
        P[i * 3] = AP.x + x * c + z * sn; P[i * 3 + 1] = y0 + y; P[i * 3 + 2] = AP.z - x * sn + z * c; C[i * 3] = dv.getUint8(q) / 255; C[i * 3 + 1] = dv.getUint8(q + 1) / 255; C[i * 3 + 2] = dv.getUint8(q + 2) / 255; }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.computeVertexNormals();
      const m = new T.Mesh(geo, MAT[J.materials[pr.material].name] || MAT.vin_main); m.receiveShadow = true; m.castShadow = !PH && J.materials[pr.material].name === 'vin_main'; m.matrixAutoUpdate = false; g.add(m); });
    S3.add(g); AP.mesh = g; } catch (e) { console.warn('cozy: airport', e); } AP.busy = false; }
setInterval(() => { const d = Math.hypot(px - AP.x, pz - AP.z); if (!AP.mesh && !AP.busy && d < 1100) apLoad(); if (AP.mesh) AP.mesh.visible = d < 1600; }, 1000);
STOPS.push({ t: 'Airport', x: 1245, z: 818, raw: true }); renderBus();
if (window.VIN_CITY && NCL.plots.length) { STOPS.push({ t: 'New City', x: VIN_CITY.cx - 8, z: VIN_CITY.cz + 42, raw: true }); renderBus(); }   // 6 Dec (Dev): a free bus straight to the New City: on the square beside City Hall, looking at it   // free bus: the welcome plaza in front of the terminal
AP.go = () => busTo(940, 786, 'Free bus: Airport');   // test hook
$('czLb').style.width = '100%'; clearInterval(ltTimer); $('czLoad').style.opacity = 0; setTimeout(() => $('czLoad').remove(), 450);
// 8 Dec (Dev): back from the 3D map: you stand where you were, facing the same way, in your car if you were driving (the saved spot is used once)
function resumeNow() { const r = window.__czResume; if (!r || (r.u && meName && r.u !== meName)) return false; try { localStorage.removeItem('vin_resume'); } catch (e) {}
  try { const T = window.top, q = T.location.search.replace(/&resume\b(=[^&]*)?/, '').replace(/\?resume\b(=[^&]*)?&?/, '?'); T.history.replaceState(null, '', T.location.pathname + q); } catch (e) {}   // a reload later starts normally
  px = r.x; pz = r.z; footY = floorAt(px, pz, GND); me.root.rotation.y = r.a; WK.a = r.a; WK.v = 0; yaw = r.yaw; PT.goal = null; visitedHome = true;
  stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); refreshPeople(); mapK = ''; first = true;
  if (r.car) try { if (makeCar()) { CAR.x = r.cx; CAR.z = r.cz; CAR.a = r.ca; CAR.v = 0; car.userData.placed = true; car.visible = true; car.position.set(CAR.x, 0.02, CAR.z); car.rotation.y = CAR.a + (car.userData.faceX ? Math.PI / 2 : 0); enterCar(); } } catch (e) { console.warn('cozy: resume car', e); }
  return true; }
CZ.phase = 'running'; turnHint(); drawMap(true); if (window.VFRONT && VFRONT.on) { root.classList.add('front'); setTimeout(() => VFRONT.attach(CZ.front), 0); } else try { if (!resumeNow()) startFlow(); } catch (e) { console.warn('cozy: welcome', e); } if (DEV) setTimeout(() => toast('🧪 Test mode: no limits, claim any plot · saved on this phone only'), 1500);
// 5 Dec: the 3D map's "Build your home" button opens the game with &build=PLOT. Go to that plot and open the builder there (only your own plot).
{ const bid = QS.get('build'); if (bid) { const A = /^NC/.test(bid) ? NCL : /^F/.test(bid) ? FOR : RAN; let tries = 0;
  const go = () => { const p = A && A.byId && A.byId(bid); if (!p) { toast('Could not find plot ' + bid); return; } if (!p.user && LAND.st === 'wait' && tries++ < 24) { setTimeout(go, 500); return; }
    px = p.sign[0]; pz = p.sign[1]; const mine = A.mine && A.mine() === p || (TESTER() && p.user && p.user.toLowerCase() === landMe());
    if (mine || DEV) setTimeout(() => openEditor(A.target(p)), 1200); else toast(p.user ? (p.where || p.id) + ' belongs to @' + p.user : landMe() ? 'Tap Claim to make ' + (p.where || p.id) + ' yours' : 'Log in to build on ' + (p.where || p.id)); };
  setTimeout(go, 900); } }
frame();
CZ.dbg = () => JSON.stringify({ kinds: (() => { const k = {}; homes.forEach(h => { const key = String(h.kind) + (h.flat ? '/flat' : '') + (h.fp ? '/fp' : '') + (h.villa ? '/villa' : ''); k[key] = (k[key] || 0) + 1; }); return k; })(), looks: Object.keys(window.VLOOKS || {}).length, labelled: labelled.length, chimneys: chimneys.length, nearCh: nearCh.length, smoke: smoke.count, RM, homesActive: homes.filter(h => h.status === 'active').length, withLp: homes.filter(h => h.lp && h.el).length, sample: homes.slice(0, 3).map(h => [h.status, !!h.lp, !!h.el, h.flat ? 1 : 0, h.kind, h.villa ? 1 : 0]) });
CZ.inspect = (x, z) => { const k = tkey(x, z), list = tilePlaces.get(k) || [], pieces = chunks.get(k) || []; const bySize = {}, byB = {}; let pl = 0, pc = 0;
  for (const i of list) { const S = shapes[PL.s[i]], q = i * 12, m = PL.m, sc = Math.sqrt(m[q] ** 2 + m[q + 1] ** 2 + m[q + 2] ** 2), r = S.r * sc, bin = r < 0.5 ? '<0.5' : r < 1 ? '<1' : r < 2 ? '<2' : r < 5 ? '<5' : '5+'; bySize[bin] = (bySize[bin] || 0) + S.n / 3; pl += S.n / 3; }
  const pcs = pieces.map(p => [p.b, p.P.length / 9]); pieces.forEach(p => { pc += p.P.length / 9; byB[p.b] = (byB[p.b] || 0) + p.P.length / 9; });
  const topShapes = {}; for (const i of list) { const id = PL.s[i]; topShapes[id] = (topShapes[id] || 0) + shapes[id].n / 3; }
  const top = Object.entries(topShapes).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, t]) => id + ':' + Math.round(t) + 't/' + shapes[id].n / 3 + 'per r' + shapes[id].r.toFixed(1));
  return JSON.stringify({ placeTris: Math.round(pl), pieceTris: Math.round(pc), places: list.length, bySize, piecesByBucket: byB, top }); };
CZ.reach = (R = 45) => { const s = 0.85, key = (i, j) => i + ',' + j, seen = new Set([key(0, 0)]), q = [[0, 0]]; let far = 0;   // test hook (1 Dec): how far can you walk from here?
  while (q.length && seen.size < 40000) { const [i, j] = q.shift(); far = Math.max(far, Math.hypot(i, j) * s); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (seen.has(k) || Math.hypot(i + a, j + b) * s > R) continue; seen.add(k); if (walkFree(px + (i + a) * s, pz + (j + b) * s)) q.push([i + a, j + b]); } }
  return { px: +px.toFixed(1), pz: +pz.toFixed(1), far: +far.toFixed(1), cells: seen.size }; };
CZ.wmap = (R = 22) => { const s = 0.85, n = Math.round(R / s), rows = []; for (let j = -n; j <= n; j++) { let r = ''; for (let i = -n; i <= n; i++) r += i === 0 && j === 0 ? '@' : walkFree(px + i * s, pz + j * s) ? '.' : '#'; rows.push(r); } return rows.join('\n'); };
CZ.vinfo = u => { const h = homes.find(x => (x.user || '').toLowerCase() === u), L = h && LOTS[h.villa]; return JSON.stringify({ hx: h && h.x, hz: h && h.z, villa: h && h.villa, L: L && { x: L.x, z: L.z, ry: L.ry, mansion: !!L.mansion }, px, pz }); };
CZ.api = { land: { st: () => LAND.st, rows: () => LAND.rows, load: () => landLoad(), drawn: () => [FOR, RAN].map(A => A.designs ? [...A.designs.keys()].filter(id => A.placed(id)).length : 0),
    table: () => { const o = {}; [FOR, RAN].forEach(A => (A.plots || []).forEach(p => { o[p.id] = nextList(A.plots, p, A.PS); })); return o; } }, city: { n: () => NCL.plots.length, yard: id => { const p = NCL.byId(id); if (p) yardOpen(p); return !!p; }, go: id => { const p = NCL.byId(id) || NCL.plots[0]; px = p.sign[0]; pz = p.sign[1]; return p.id; }, act: () => { const a = ncAct(); return a && a.slice(0, 3); }, edit: id => { const p = NCL.byId(id) || NCL.plots[0]; px = p.sign[0]; pz = p.sign[1]; setTimeout(() => { if (!p.user) NCL.claim(p, meName || landMe() || 'tester'); openEditor(NCL.target(p)); }, 1500); return p.id; }, plots: () => NCL.plots.map(p => [p.id, Math.round(p.x), Math.round(p.z)]) }, ranch: { n: () => RAN.plots.length, edit: id => { const p = RAN.plots.find(q => q.id === id) || RAN.plots[0]; busTo(p.sign[0], p.sign[1], 'Plot ' + p.id); setTimeout(() => openEditor(RAN.target(p)), 1500); return p.id; }, go: id => { const p = id ? RAN.plots.find(q => q.id === id) : null; if (p) busTo(p.sign[0], p.sign[1], 'Plot ' + p.id); else busTo(RAN.hub.x - 26, RAN.hub.z + 44, 'Ranch Town'); }, reset: () => RAN.reset(), animals: () => RAN.animals ? RAN.animals() : [], mine: () => (RAN.mine() || {}).id || null, ry: id => (RAN.plots.find(q => q.id === id) || {}).ry, plots: () => RAN.plots.map(p => [p.id, Math.round(p.x), Math.round(p.z)]) }, forest: { n: () => FOR.plots.length, plots: () => FOR.plots.map(p => [p.id, Math.round(p.x), Math.round(p.z), +p.ry.toFixed(2), p.user || '']), go: id => { const p = id ? FOR.plots.find(q => q.id === id) : null; if (p) busTo(p.sign[0], p.sign[1], 'Plot ' + p.id); else busTo(FOR.hub.x, FOR.hub.z + 20, 'Vinland Forest'); }, claim: () => doAct(), reset: () => FOR.reset(), mine: () => (FOR.mine() || {}).id || null, falling: () => FOR.falling.length, look: (y, p) => { yaw = y; if (p != null) pitch = p; }, dbg: () => { const k = tkey(FOR.hub.x, FOR.hub.z), m = natTiles.get(k), f = FOR.far.get(k); let lowT = 0; if (m) { const P = m.geometry.attributes.position.array; for (let i = 0; i < P.length; i += 9) if (P[i + 1] < 40 && P[i + 4] < 40 && P[i + 7] < 40) lowT++; } return JSON.stringify({ near: m ? [m.visible, m.geometry.attributes.position.count / 3, lowT, m.material === FOR.mat] : m, far: f ? [f.visible] : f, ft: FOR.ftiles.has(k), tile: tiles.has(k) ? !!tiles.get(k) : 'none' }); }, ry: id => (FOR.plots.find(q => q.id === id) || {}).ry, at: () => [Math.round(px), Math.round(pz)] }, dream: () => ({ on: DR.on, rec: DR.rec, saved: DR.saved, hidden: HIDE.size, home: DR.home && DR.home.n }), edit: () => openEditor(), edTool: t => { const b = document.querySelector('#czEdTools [data-t="' + t + '"]'); if (b) b.click(); }, edDo: (a, b) => edApply(a, b, true), edSave: () => closeEditor(true), edSet: o => { Object.assign(DR.rec, o); edPanel(); dreamPlace(DR.home, DR.rec); }, edScreen: (i, j) => { const h = DR.home, n = GN(h), lx = (i - n / 2) * GS(h), lz = (j - n / 2) * GS(h), c = Math.cos(h.ry), sn = Math.sin(h.ry), v = new T.Vector3(h.x + lx * c + lz * sn, 0.2, h.z - lx * sn + lz * c).project(CAM); return [Math.round((v.x + 1) / 2 * innerWidth), Math.round((1 - v.y) / 2 * innerHeight)]; }, q: () => [QCAP, qSlow, qAge, R3.getPixelRatio(), sun.shadow.mapSize.x], edRot: n => { DR.yaw = n * Math.PI / 2; }, edCam: (y, p, z, pan) => { if (y != null) DR.yaw = y; if (p != null) DR.pit = p; if (z != null) DR.zm = z; if (pan) DR.pan = pan; }, hud: () => ({ act: act.slice(0, 3), where, tasks: TD, me: meName, sitting: !!sitting, benches: benches.length, stops: STOPS.map(s => s.t) }), act: () => doAct(), sity: (y, f) => { SITY.big = y; SITY.fw = f; if (sitting) sitDown(sitting); }, jump: () => jump(), bench: i => benches[i] && [Math.round(benches[i].x * 10) / 10, Math.round(benches[i].z * 10) / 10, Math.round(benches[i].ry * 100) / 100], bus: i => STOPS[i] && $('czBus').children[i + (meHome ? 1 : 0)].click(), find: u => { $('czFindI').value = u; $('czFind').requestSubmit(); }, menu: o => o ? openMenu(false) : closeMenu(), pos: () => [Math.round(px * 10) / 10, Math.round(pz * 10) / 10], probe: (x, z) => (wetAt(x, z) ? 'W' : '') + (walkFree(x, z) ? '' : 'X') + (CZ.greenAt && CZ.greenAt(x, z) ? 'g' : '') + '.', pitch: v => { pitch = v; first = true; }, cam: (f, d) => { LFOV = f; LDIST = d; CAM.fov = camFov(); CAM.updateProjectionMatrix(); first = true; }, drive: () => enterCar(), out: () => leaveCar(), car: () => [Math.round(CAR.x * 10) / 10, Math.round(CAR.z * 10) / 10, Math.round(CAR.a * 100) / 100, Math.round(CAR.v * 10) / 10, Math.round(carY * 100)], carAt: (x, z, a) => { CAR.x = x; CAR.z = z; CAR.a = a; CAR.v = 0; }, keys, floor: (x, z) => { const f = fget(x, z); return f ? [f[0], f[1], f[2], Math.round(floorAt(x, z, footY) * 100)] : null; }, foot: () => Math.round(footY * 100), home: u => { const h = homes.find(h => h.user === u || h.n === u); return h ? [Math.round(h.x), Math.round(h.z), h.n, Math.round(h.ry * 1000) / 1000] : null; }, go: (x, z, y) => { px = x; pz = z; if (y != null) yaw = y; first = true; stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); }, setTime: h => { fixedHour = h; tick(); }, wt: v => { WT.fix = v; }, renderer: R3, tiles, scene: S3 };
CZ.api.r3 = R3;   // test hook: draw calls (renderer.info) for speed checks

// ---------- 5 Dec (Dev): COINS IN THE GAME. Earn (daily visit +10, Today's tasks +30, every 7th day in a row +100) → spend in the lobby Shop → see it at your home ----------
{ const css = document.createElement('style'); css.textContent = `
#czCoin { position: absolute; z-index: 4; top: calc(22px + var(--t)); right: calc(182px + var(--r)); height: 42px; padding: 0 14px 0 9px; border: 0; border-radius: 999px; background: #fff6d6; color: #2B2420; font: 800 15px Poppins, system-ui, sans-serif; box-shadow: 0 3px 0 rgba(0,0,0,.18); display: flex; align-items: center; gap: 6px; cursor: pointer; }
#czCoin[hidden] { display: none; } #czCoin i { font-style: normal; font-size: 19px; } #czCoin small { font: 700 12px Poppins, system-ui, sans-serif; color: #c0541f; }
@media (orientation: portrait) { #czCoin { top: calc(142px + var(--t)); right: calc(16px + var(--r)); height: 36px; font-size: 14px; } }
#cozy.guiding #czCoin { visibility: hidden; } #czCoin.pop { animation: czPop .6s; } @keyframes czPop { 35% { transform: scale(1.3); } }
#czRain { position: absolute; inset: 0; pointer-events: none; z-index: 9; overflow: hidden; } #czRain i { position: absolute; top: -48px; font-style: normal; animation: czFall 1.7s cubic-bezier(.45,.05,.8,.6) forwards; }
@keyframes czFall { to { transform: translateY(115vh) rotate(600deg); } }
#czWel .sk { display: flex; justify-content: center; gap: 7px; margin: 4px 0 14px; } #czWel .sk b { width: 26px; height: 26px; border-radius: 50%; background: rgba(43,36,32,.08); display: grid; place-items: center; font-size: 13px; }
#czWel .sk b.on { background: #ffb52e; box-shadow: 0 2px 0 #c98a1a; } #czWel .sk b.big { width: 32px; height: 32px; font-size: 16px; }`; document.head.appendChild(css); }
const CO = { n: null, today: null, streak: 0, done: false, busy: false, loading: false }, coinEl = document.createElement('button');
coinEl.type = 'button'; coinEl.id = 'czCoin'; coinEl.hidden = true; coinEl.setAttribute('aria-label', 'Your coins'); coinEl.innerHTML = '<i style="width:22px;height:22px"><img src="lobby/icons/vera.svg" alt="" style="width:100%;height:100%;display:block"></i><b>0</b><small></small>'; root.appendChild(coinEl);
const LOBBY = /[?&]lt\b/.test(location.search) ? '../lobby-test/' : '../';
// 8 Dec (Dev): the Vera pill never shows '…' to a player: the last known number (saved on this phone) shows at once, then the server's
{ const c = LS.get('vin_vera'), se = SESS(); if (c && se && c.u === se.user && c.n != null) { CO.n = c.n; if (c.d === new Date().toLocaleDateString('en-CA') && c.t != null) CO.today = c.t; } }
const veraSave = () => { const se = SESS(); if (se && CO.n != null) LS.set('vin_vera', { u: se.user, n: CO.n, t: CO.today, d: new Date().toLocaleDateString('en-CA') }); };
CZ.coins = () => CO.n; CZ.coinSet = r => { if (!r) return; if (r.coins != null) CO.n = r.coins; if (r.earned_today != null) CO.today = r.earned_today; veraSave(); };   // the lobby reads and writes the same number
const coinShow = (n, pop) => { CO.n = n; veraSave(); coinEl.hidden = false; coinEl.querySelector('b').textContent = Number(n).toLocaleString('en-IN'); coinEl.querySelector('small').textContent = CO.streak > 1 ? '🔥' + CO.streak : ''; if (pop && !RM) { coinEl.classList.remove('pop'); void coinEl.offsetWidth; coinEl.classList.add('pop'); } };
function coinRain(k) { if (RM) return; const box = document.createElement('div'); box.id = 'czRain'; for (let i = 0; i < k; i++) { const c = document.createElement('i'); c.textContent = '🪙'; c.style.left = (4 + Math.random() * 92) + '%'; c.style.fontSize = (20 + Math.random() * 18) + 'px'; c.style.animationDelay = (Math.random() * 0.7) + 's'; box.appendChild(c); } root.appendChild(box); setTimeout(() => box.remove(), 2600); }
const whenFree = fn => { const go = () => (root.classList.contains('guiding') || !welEl.hidden || DR.on) ? setTimeout(go, 1200) : fn(); go(); };   // never on top of the guide, another card or building mode
const coBtn = (id, t) => `<button type="button" class="wb" id="${id}">${t}</button>`, coLk = (id, t) => `<button type="button" class="lk" id="${id}">${t}</button>`;
function coCard(o) { showWelcome(o); const sh = $('czCoShop'); if (sh) sh.onclick = () => { welEl.hidden = true; goMall(); }; const sx = $('czCoShopX'); if (sx) sx.onclick = () => { welEl.hidden = true; shopOpen(); }; const hm = $('czCoHome'); if (hm) hm.onclick = () => { welEl.hidden = true; if (meHome) busTo(meHome.x, meHome.z + 9, 'Welcome home, @' + meHome.user); }; }
const streakDots = n => { const w = n % 7 || (n ? 7 : 0); return `<div class="sk" aria-label="${n} days in a row">${[1, 2, 3, 4, 5, 6, 7].map(i => `<b class="${i <= w ? 'on' : ''}${i === 7 ? ' big' : ''}">${i === 7 ? '🎁' : i <= w ? '🔥' : ''}</b>`).join('')}</div>`; };
coinEl.onclick = () => coCard({ icon: '🪙', h: (CO.n || 0).toLocaleString('en-IN') + ' Vera', p: 'Earn it by playing: each of Today’s tasks +5, visit each day +10, every new stamp +50, and every 7 days in a row +100. Vera never buys votes, jobs or titles.', body: (CO.streak ? streakDots(CO.streak) : '') + coBtn('czCoShop', '🛍️ Go to the Mall') + `<div class="wl">${coLk('czCoShopX', 'Open shop here')} · ${coLk('czWelX', 'Back to playing')}</div>` });
const NAMES = { car: { carSedan: 'Sedan', carSUV: 'SUV', carVan: 'Van', carSports: 'Sports car', carPickup: 'Pickup' }, garden: { flowers: 'flower garden', vegetables: 'vegetable garden', rock: 'rock garden', fountain: 'fountain', swing: 'swing' }, fence: 'fence', gate: 'gate', pet: { dog: 'dog', cat: 'cat' }, home: 'home colours' };
const itemName = id => { const [k, v] = id.split(':'), n = NAMES[k]; return typeof n === 'string' ? (k === 'home' ? v + ' ' + n : v + ' ' + n) : (n && n[v]) || v; };
async function coinLoad() { const se = SESS(); if (!se || CO.loading) return; CO.loading = true; let r = null; try { r = await capi({ action: 'wallet', token: se.token }); } catch (e) { CO.err = String(e); } CO.loading = false; CO.last = r && (r.ok ? 'ok' : r.error || 'no'); if (!r || !r.ok) return;
  CO.streak = r.streak || 0; CO.done = !!r.today_done; if (r.earned_today != null) CO.today = r.earned_today; coinShow(r.coins || 0);   // every logged-in player sees their coins, even 0
  try { if (CZ.day1) CZ.day1.fromWallet(r); } catch (e) {}   // 8 Dec: car unlocked? gift waiting? Vera earned (level)
  try { if (CZ.week) CZ.week.fromWallet(r); } catch (e) {}
  try { if (CZ.store) CZ.store.owned(r.owned || []); } catch (e) {}
  try { if (CZ.beta) CZ.beta.fromWallet(r); } catch (e) {}   /* PRE-BETA Part 2: block list, check-ins, gate */   /* 10 Dec (STEP 8): bought emotes in the emote menu */   /* 10 Dec (STEP 6): the new citizen week */
  playDay();
  const day = new Date().toISOString().slice(0, 10), v = (r.lines || []).find(l => l.why === 'visit');
  if (LS.get('vin_cvis') !== day && v && String(v.at).slice(0, 10) === day) { LS.set('vin_cvis', day); setTimeout(() => whenFree(() => { toast('Welcome back! +10 🪙' + (CO.streak > 1 ? ' · 🔥 ' + CO.streak + ' days in a row' : '')); coinRain(7); coinShow(CO.n, true); }), 3000); }
  const owned = r.owned || [], seen = LS.get('vin_cown'), L = r.look || {}, inUse = id => { const [k, x] = id.split(':'); return L[k] === x; };
  if (!Array.isArray(seen)) LS.set('vin_cown', owned);
  else { const nu = owned.filter(i => !seen.includes(i) && inUse(i)); if (!nu.length) LS.set('vin_cown', owned);
    else setTimeout(() => whenFree(() => { if (!meHome) return; LS.set('vin_cown', owned); const car = nu[0].startsWith('car:');
      coCard({ icon: '🎁', h: 'Your new ' + itemName(nu[0]) + (car ? ' is ready' : ' is here'), p: car ? 'Walk to a road and tap the car button to drive it.' : 'It’s at your home now. Want to go and see it?', body: (car ? '' : coBtn('czCoHome', '🏡 Go to my home')) + `<div class="wl">${coLk('czWelX', car ? 'Let’s drive' : 'Later')}</div>` }); }), 6500); }
  if (!CO.done && TD.done.length === TD.list.length) setTimeout(coinToday, 1500); }   // finished earlier without internet: pay now
async function coinToday() { const se = SESS();
  if (!se) { if (LS.get('vin_cvt') !== TD.d) { LS.set('vin_cvt', TD.d); coCard({ icon: '🎉', h: 'All done for today!', p: 'Citizens earn 30 Vera for this every day, and spend them on their home. Want one? Follow @buildacountry and comment HOME on our latest reel.', body: coBtn('czWlIn', 'I have a home: log in') + `<div class="wl">${coLk('czWelX', 'See you tomorrow 🌙')}</div>` }); const b = $('czWlIn'); if (b) b.onclick = () => showWelcome('login'); } else toast('All done for today! New tasks tomorrow 🌙'); return; }
  if (CO.busy || CO.done) { toast('All done for today! New tasks tomorrow 🌙'); return; } CO.busy = true; let r = null; try { r = await capi({ action: 'today', token: se.token }); } catch (e) {} CO.busy = false;
  if (!r || !r.ok) { toast('All done for today! New tasks tomorrow 🌙'); return; }
  CO.done = true; CO.streak = r.streak || 0; if (r.coins != null) coinShow(r.coins, true); if (!r.got) { toast('All done for today! New tasks tomorrow 🌙'); return; }
  whenFree(() => coinDone(r)); }
function coinDone(r) { coinRain(r.bonus ? 26 : 14); const tot = r.got + (r.bonus || 0), left = 7 - (CO.streak % 7 || 7);
  coCard({ icon: r.bonus ? '🎁' : '🎉', h: (r.bonus ? '7 days in a row! ' : 'Today done! ') + '+' + tot + ' 🪙', p: r.bonus ? 'A whole week of Vinland. Here’s a bonus. Spend it on your home!' : CO.streak > 1 ? '🔥 ' + CO.streak + ' days in a row. ' + (left ? left + ' more for a +100 bonus.' : '') : 'Come back tomorrow for new tasks and start a streak. 7 days in a row = +100.',
    body: streakDots(CO.streak) + coBtn('czCoShop', '🛍️ Spend it at the Mall') + `<div class="wl">${coLk('czWelX', 'See you tomorrow 🌙')}</div>` }); }
// 9 Dec (Dev, Step 5): the play streak. Opening the game (logged in) counts the day, every day, for everyone: one quiet 'today' call.
// The server keys it by the day, so it can never pay twice; every 7th day in a row it pays +100. Checked again every 10 min (a new day while playing).
let playBusy = false;
async function playDay() { const se = SESS(), day = new Date().toISOString().slice(0, 10); if (!se || playBusy || LS.get('vin_playday') === day) return; playBusy = true; let r = null;
  try { r = await capi({ action: 'today', token: se.token }); } catch (e) {} playBusy = false; if (r && r.error === 'beta' && CZ.beta) CZ.beta.refused(); if (!r || !r.ok) return;
  LS.set('vin_playday', day); CO.done = true; CO.streak = r.streak || 0; if (r.coins != null) coinShow(r.coins, !!r.bonus);
  if (r.bonus) whenFree(() => { coinRain(26); toast(r.streak + ' days in a row! +' + r.bonus + ' Vera'); });
  if (CZ.dm && CZ.dm.refresh) CZ.dm.refresh(500); }
setInterval(playDay, 600e3);
window.__czToday = coinToday;
setInterval(() => { if (SESS() && CO.n == null) coinLoad(); }, 8000); setTimeout(coinLoad, 2500);
if (/[?&]dbg\b/.test(location.search)) setTimeout(() => toast('coins check: ' + (SESS() ? 'logged in as @' + SESS().user : 'not logged in') + ' · server: ' + (CO.last || CO.err || 'no answer yet') + ' · ' + (CO.n == null ? 'no coins' : CO.n + ' coins')), 15000);   // ?dbg: what the coin pill sees
CZ.coins = { load: coinLoad, today: coinToday, rain: coinRain, st: () => JSON.stringify(CO) };   // test hook
// ---------- 5 Dec (Dev): THE SHOP IN THE MALL. Walk to the Mall, the big button says Shop, buy with coins on the screen. Same items, pictures, prices and server as the lobby shop. ----------
{ const css = document.createElement('style'); css.textContent = `
#czShop { position: absolute; inset: 0; z-index: 7; display: flex; justify-content: flex-end; background: rgba(43,36,32,.35); color: #2B2420; font-family: Poppins, system-ui, sans-serif; }
#czShop[hidden] { display: none; } #cozy.cine #czShop { display: none; }
#czShop .sh { width: min(470px, 62vw); height: 100%; overflow-y: auto; box-sizing: border-box; padding: calc(12px + var(--t)) calc(16px + var(--r)) calc(16px + var(--b)) 16px; background: #FBF6EC; box-shadow: -4px 0 16px rgba(43,36,32,.25); animation: czUp .3s ease-out; }
#czShop .hd { display: flex; align-items: center; gap: 8px; font: 800 19px Poppins, system-ui, sans-serif; } #czShop .hd span { flex: 1; }
#czShop .cb { padding: 6px 12px; border-radius: 99px; background: #fff1c7; font: 800 14px Poppins, system-ui, sans-serif; }
#czShop .x { width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgba(43,36,32,.08); color: #2B2420; font: 700 16px Poppins, system-ui, sans-serif; cursor: pointer; flex: none; }
#czShop .tabs { display: flex; gap: 6px; overflow-x: auto; margin: 10px 0; padding-bottom: 2px; scrollbar-width: none; }
#czShop .tabs button { flex: none; border: 0; border-radius: 99px; padding: 7px 12px; background: rgba(43,36,32,.07); color: #2B2420; font: 700 13px Poppins, system-ui, sans-serif; cursor: pointer; }
#czShop .tabs button.on { background: #2e9c8a; color: #fff; box-shadow: 0 3px 0 #1f7466; }
#czShop .note { margin: 0 2px 10px; font: 600 12.5px/1.4 Poppins, system-ui, sans-serif; opacity: .65; }
#czShop .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 9px; }
#czShop .it { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 8px 10px; border-radius: 16px; background: var(--tint, #f6efe0); text-align: center; }
#czShop .it img { width: 96px; height: 80px; object-fit: contain; } #czShop .it .dot { width: 64px; height: 64px; margin: 8px 0; border-radius: 50%; box-shadow: inset 0 0 0 3px rgba(255,255,255,.7); }
#czShop .it b { font: 800 13.5px/1.2 Poppins, system-ui, sans-serif; } #czShop .it small { font: 600 11px Poppins, system-ui, sans-serif; opacity: .6; }
#czShop .it .own { position: absolute; top: 6px; left: 6px; padding: 1px 7px; border-radius: 99px; background: #fff; font: 700 10.5px Poppins, system-ui, sans-serif; }
#czShop .it button { width: 100%; min-height: 36px; margin-top: 2px; border: 0; border-radius: 12px; background: #fff; color: #2B2420; box-shadow: 0 2px 0 rgba(43,36,32,.15); font: 800 13px Poppins, system-ui, sans-serif; cursor: pointer; }
#czShop .it button.g { background: #2e9c8a; color: #fff; box-shadow: 0 3px 0 #1f7466; } #czShop .it button.y { background: #ffc94a; box-shadow: 0 3px 0 #c98a1a; }
#czShop .it button.need { opacity: .75; font-size: 12px; } #czShop .it button[disabled] { opacity: .6; cursor: default; }
#czShop .ft { margin: 14px 2px 0; font: 600 11.5px/1.4 Poppins, system-ui, sans-serif; opacity: .55; text-align: center; }
#czShop .msg { padding: 30px 10px; text-align: center; font: 600 14px/1.5 Poppins, system-ui, sans-serif; } #czShop .msg button { margin-top: 12px; padding: 12px 18px; border: 0; border-radius: 14px; background: #2e9c8a; color: #fff; box-shadow: 0 3px 0 #1f7466; font: 800 14px Poppins, system-ui, sans-serif; cursor: pointer; }
@media (orientation: portrait) { #czShop { align-items: flex-end; } #czShop .sh { width: 100%; height: 80%; border-radius: 22px 22px 0 0; padding: 14px 14px calc(16px + var(--b)); } }`; document.head.appendChild(css); }
const SHOP = { cats: [['car', '🚗', 'Cars'], ['garden', '🌷', 'Gardens'], ['fence', '🪵', 'Fences & gates'], ['pet', '🐾', 'Pets']], tint: { car: '#dceefa', home: '#fde4d8', garden: '#e2f2d5', fence: '#efe7d6', pet: '#fff0c9' },
  items: { car: [['car:carSedan', 'Sedan'], ['car:carSUV', 'SUV'], ['car:carVan', 'Van'], ['car:carPickup', 'Pickup'], ['car:carSports', 'Sports car']], home: [['home:Rose', 'Rose'], ['home:Mint', 'Mint'], ['home:Sky', 'Sky'], ['home:Saffron', 'Saffron'], ['home:Lavender', 'Lavender'], ['home:Midnight', 'Midnight'], ['home:Royal gold', 'Royal gold']],
    garden: [['garden:flowers', 'Flower garden'], ['garden:vegetables', 'Vegetable garden'], ['garden:rock', 'Rock garden'], ['garden:fountain', 'Fountain'], ['garden:swing', 'Swing']],
    fence: [['fence:picket', 'Picket fence'], ['fence:hedge', 'Hedge'], ['fence:stone', 'Stone wall'], ['fence:iron', 'Iron fence'], ['fence:bamboo', 'Bamboo fence'], ['gate:wooden', 'Wooden gate'], ['gate:iron', 'Iron gate'], ['gate:arch', 'Arch gate']], pet: [['pet:dog', 'Dog'], ['pet:cat', 'Cat']] },
  cat: 'car', ask: '', busy: false, st: 'idle', coins: 0, owned: new Set(), look: {}, prices: {} };
const shopImg = id => { const [k, v] = id.split(':'); return 'kenney/shop/' + k + '-' + v.replace(' ', '-') + '.png'; };
const shopEl = document.createElement('div'); shopEl.id = 'czShop'; shopEl.hidden = true; shopEl.innerHTML = '<div class="sh" role="dialog" aria-modal="true" aria-label="Mall shop"></div>'; root.appendChild(shopEl);
shopEl.addEventListener('pointerdown', e => { if (e.target === shopEl) shopClose(); });
const MALL = MDX.places.find(q => q[0] === 'Mall');
function nearMall() { try { if (!MALL) return false; } catch (e) { return false; } const m = 12; return px > MALL[1] - m && px < MALL[1] + MALL[3] + m && pz > MALL[2] - m && pz < MALL[2] + MALL[4] + m; }
function goMall() { if (!MALL) return shopOpen(); const p = roadNear(MALL[1] + MALL[3] / 2, MALL[2] + MALL[4] / 2); busPay('mall', () => busTo(p[0], p[1], 'Free bus: Mall', () => setTimeout(() => toast('Tap 🛍️ Shop to open it'), 1200))); }
const myHouse = () => meHome && !meHome.flat && !meHome.villa;
async function shopLoad() { const se = SESS(); if (!se) { SH_set('out'); return; } SH_set('load'); let r = null; try { r = await capi({ action: 'wallet', token: se.token }); } catch (e) {}
  if (!r || !r.ok) { SH_set('err'); return; } SHOP.coins = r.coins || 0; SHOP.owned = new Set(r.owned || []); SHOP.look = r.look || {}; SHOP.prices = r.prices || {}; coinShow(SHOP.coins); SH_set('ok'); }
function SH_set(st) { SHOP.st = st; shopDraw(); }
function shopOpen() { if (DR.on) return; closeMenu(); for (const k in keys) keys[k] = false; SHOP.ask = ''; shopEl.hidden = false; shopLoad(); try { window.goatcounter && goatcounter.count({ path: 'game-shop-open', title: 'game-shop-open', event: true }); } catch (e) {} }
function shopClose() { shopEl.hidden = true; }
const inUseS = id => { const [k, v] = id.split(':'); return k === 'car' && v === 'carHatch' ? !SHOP.look.car || SHOP.look.car === 'carHatch' : SHOP.look[k] === v; };
function shopBtn(id) { const own = id === 'car:carHatch' || SHOP.owned.has(id), pr = SHOP.prices[id];
  if (own) return inUseS(id) ? '<button disabled>In use ✓</button>' : `<button class="g" data-use="${id}">Use</button>`;
  if (pr === undefined) return '<button disabled>Soon</button>';
  if (SHOP.coins < pr) return `<button class="need" data-need="${pr - SHOP.coins}">🪙 ${pr} · need ${pr - SHOP.coins}</button>`;
  return SHOP.ask === id ? `<button class="y" data-buy="${id}">Yes, get it</button>` : `<button data-ask="${id}">🪙 ${pr.toLocaleString('en-IN')}</button>`; }
function shopDraw() { const box = shopEl.firstChild, hd = `<div class="hd"><span>🛍️ Mall shop</span>${SHOP.st === 'ok' ? `<b class="cb">🪙 ${SHOP.coins.toLocaleString('en-IN')}</b>` : ''}<button type="button" class="x" data-x="1" aria-label="Close shop">✕</button></div>`;
  if (SHOP.st === 'out') { box.innerHTML = hd + '<div class="msg">The Mall shop is for citizens.<br>Log in with Instagram to spend your Vera on cars, gardens, fences and pets.<br><button type="button" data-login="1">🔑 Log in</button></div>'; return; }
  if (SHOP.st === 'load' || SHOP.st === 'idle') { box.innerHTML = hd + '<div class="msg">Opening the shop…</div>'; return; }
  if (SHOP.st === 'err') { box.innerHTML = hd + '<div class="msg">Could not open the shop. Check your internet.<br><button type="button" data-retry="1">Try again</button></div>'; return; }
  const c = SHOP.cat, list = (c === 'car' ? [['car:carHatch', 'Hatchback', 'Your free car']] : []).concat(SHOP.items[c]);
  box.innerHTML = hd + `<div class="tabs" role="tablist">${SHOP.cats.map(t => `<button type="button" role="tab" aria-selected="${t[0] === c}" class="${t[0] === c ? 'on' : ''}" data-cat="${t[0]}">${t[1]} ${t[2]}</button>`).join('')}</div>`
    + (c !== 'car' && !myHouse() ? '<p class="note">These show on houses. Your home is a flat or a villa, so they won’t show there yet.</p>' : c === 'car' ? '<p class="note">You drive the car you pick. Tap the car button near any road.</p>' : '<p class="note">It shows at your home right away.</p>')
    + `<div class="grid" style="--tint:${SHOP.tint[c]}">${list.map(([id, n, sub]) => `<div class="it">${SHOP.owned.has(id) || id === 'car:carHatch' ? '<span class="own">Yours</span>' : ''}<img src="${shopImg(id)}" alt="" loading="lazy" decoding="async"><b>${n}</b>${sub ? `<small>${sub}</small>` : ''}${shopBtn(id)}</div>`).join('')}</div>`
    + '<p class="ft">Earn Vera free by playing: Today’s tasks +30, every day +10, 7 days in a row +100. Vera never buys votes, jobs or titles.</p>'; }
shopEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.x) shopClose(); else if (d.login) { shopClose(); showWelcome('login'); } else if (d.retry) shopLoad();
  else if (d.cat) { SHOP.cat = d.cat; SHOP.ask = ''; shopDraw(); } else if (d.ask) { SHOP.ask = d.ask; shopDraw(); } else if (d.buy) shopBuy(d.buy); else if (d.use) shopUse(d.use, false);
  else if (d.need) toast('Need ' + d.need + ' more 🪙 Finish Today’s tasks for +30'); });
async function shopBuy(id) { const se = SESS(); if (!se || SHOP.busy) return; SHOP.busy = true; SHOP.ask = ''; let r = null; try { r = await capi({ action: 'buy', token: se.token, item: id }); } catch (e) {} SHOP.busy = false;
  if (!r || !r.ok) { toast((r && r.msg) || 'That did not work. Try again.'); shopDraw(); return; }
  SHOP.owned.add(id); if (r.coins != null) { SHOP.coins = r.coins; coinShow(r.coins, true); } try { window.goatcounter && goatcounter.count({ path: 'game-shop-buy', title: 'game-shop-buy', event: true }); } catch (e) {}
  coinRain(10); shopUse(id, true); }
async function shopUse(id, fresh) { const se = SESS(); if (!se) return; const [k, v] = id.split(':'), before = SHOP.look, look = Object.assign({}, SHOP.look); look[k] = v; SHOP.look = look; shopDraw(); lookApply(look, k);
  let r = null; try { r = await capi({ action: 'look', token: se.token, look }); } catch (e) {}
  if (!r || !r.ok) { SHOP.look = before; lookApply(before, k); shopDraw(); toast((r && r.msg) || 'That did not save. Try again.'); return; }
  SHOP.look = Object.assign({}, look, r.look); try { const o = LS.get('vin_cown'); LS.set('vin_cown', [...new Set([...(Array.isArray(o) ? o : []), ...SHOP.owned])]); } catch (e) {}   // the "your new X" card already happened here
  const car = k === 'car', name = itemName(id);
  if (!fresh) { toast(car ? 'Your ' + name + ' is ready 🚗' : 'Done! It’s at your home now'); return; }
  shopClose(); coCard({ icon: '🎁', h: 'Your new ' + name + (car ? ' is ready' : ' is at your home'), p: car ? 'Walk to any road and tap the car button to drive it.' : !myHouse() ? 'It’s yours. It will show when flats and villas get gardens.' : 'Want to go and see it?', body: (car || !myHouse() ? '' : coBtn('czCoHome', '🏡 Go to my home')) + `<div class="wl">${coLk('czWelX', car ? 'Let’s drive' : 'Keep shopping')}</div>` });
  if (!car) { const x = $('czWelX'); if (x) x.onclick = () => { welEl.hidden = true; shopOpen(); }; } }
function lookApply(look, k) { const u = meName; if (!u) return; window.VLOOKS = window.VLOOKS || {}; window.VLOOKS[u] = Object.assign({}, window.VLOOKS[u] || {}, look);
  if (k === 'car') swapCar(); else homeLooksGame(); }
async function swapCar() { const f = myCarF(), lib = await loadGLB('kenney/cars/' + f + '.gltf.json').catch(() => null); if (!lib) return; carLib = lib;
  if (car) { const old = car; S3.remove(old); car = null; makeCar(); if (car) { car.position.copy(old.position); car.rotation.copy(old.rotation); car.visible = old.visible; car.userData.placed = old.userData.placed; } } }
// Gardens, fences, gates and pets at homes IN THE GAME (the 3D map drew them, the game did not). Same kit pieces and spots as the 3D map's homeLooks().
const HLK = { g: null, key: '' };
function homeLooksGame() { const K = window.VinlandKit, L = window.VLOOKS || {}; if (!K || !K.bake || !K.instances) return;
  const hs = homes.filter(h => h.status === 'active' && !h.flat && !h.villa && !h.fp && h.user && L[String(h.user).toLowerCase()]), lk = h => L[String(h.user).toLowerCase()];
  const key = hs.map(h => { const l = lk(h); return h.n + ':' + [l.garden, l.fence, l.gate, l.pet].join('/'); }).join('|'); if (key === HLK.key) return; HLK.key = key;
  if (HLK.g) { S3.remove(HLK.g); HLK.g = null; } const mats = {}, O = new T.Object3D(), UP = new T.Vector3(0, 1, 0);
  const put = (k, h, x, z, ry, sx, sz) => { const v = new T.Vector3(x * 0.92, 0, z * 0.92).applyAxisAngle(UP, h.ry || 0); O.position.set(h.x + v.x, 0.2, h.z + v.z); O.rotation.set(0, (h.ry || 0) + (ry || 0), 0); O.scale.set(0.92 * (sx || 1), 0.92, 0.92 * (sz || 1)); O.updateMatrix(); (mats[k] = mats[k] || []).push(O.matrix.clone()); };
  hs.forEach(h => { const l = lk(h); if (l.garden) put('garden|' + l.garden, h, 0, 3.35, 0, 0.94, 0.62);
    if (l.fence) { put('fence|' + l.fence, h, -2.95, 5.12, 0, 0.4, 1); put('fence|' + l.fence, h, 2.95, 5.12, 0, 0.4, 1); }
    if (l.gate) put('gate|' + l.gate, h, 0, 4.95, 0, 0.72, 1); if (l.pet === 'dog') put('dog|', h, -1.7, 3.5, 0.6); if (l.pet === 'cat') put('cat|', h, 1.8, 2.5, -0.5); });
  const g = HLK.g = new T.Group(); Object.keys(mats).forEach(k => { const [kind, style] = k.split('|'); try { if (K[kind]) g.add(K.instances(K.bake(K[kind](style ? { style } : {})), mats[k], () => null)); } catch (e) { console.warn('cozy: look', k, e); } }); S3.add(g); }
setInterval(homeLooksGame, 4000); setTimeout(homeLooksGame, 3000);   // the looks list comes from the server a little after the game starts
CZ.shop = { looks: homeLooksGame, open: shopOpen, close: shopClose, S: SHOP, near: nearMall, go: goMall, draw: shopDraw };   // test hook
// ---------- 6k. BUILDER JOB (7 Dec, Dev's design doc GAME_DESIGN.md section 9): the New City Post Office is built brick by brick by citizens. TEST link only. ----------
// The map leaves the Post Office corner empty on test links (index.html: VIN_CITY.poSite). Here: a building site (concrete slab, brick pile, a small wall).
// 7 Dec (Dev): the building does NOT rise; how far the country has got shows only in the HUD card (6l). The real Post Office appears when it is finished. Pick up bricks (carry 3, you walk slower),
// lay them in the wall's glowing slot: the server checks the pace and the daily limit and pays (social: 'brick' / 'site', table bricks.sql).
var BLD = null;
(() => { const P = window.VIN_CITY && VIN_CITY.poSite; if (!P || !window.VCK || !VCK.toy || !VCK.toy.postOffice) return;
  const B = BLD = { P, carry: 0, n: 0, laid: 0, goal: 1500, left: 36, pay: 5, per: 18, bonus: 20, names: [], busy: false, lockT: 0, cap: false, done: false, slow: 1, near: false, loadT: 0, hiT: 0, h: -1 };
  const lot = new T.Group(); lot.position.set(P.x, 0.42, P.z); lot.rotation.y = P.r; lot.scale.setScalar(P.k); S3.add(lot); B.lot = lot;
  try { const po = VCK.toy.postOffice({ lotW: P.lotW, lotD: P.lotD, lod: PH ? 1 : 0 }); po.visible = false; lot.add(po); B.po = po; } catch (e) { console.warn('cozy: post office site', e); }
  const L = (x, y, z) => lot.localToWorld(new T.Vector3(x, y, z));
  const brickG = new T.BoxGeometry(0.55, 0.5, 1.1), brickM = new T.MeshLambertMaterial({ color: lin(0xc95f3f) });
  // the wall you build: 3 rows of 6, half a brick offset on the middle row; a concrete footing
  const W0 = { x: -16, z: -4 }, slot = i => { const row = Math.floor(i / 6), col = i % 6; return [W0.x, 0.55 + row * 0.52, W0.z + (col - 2.5) * 1.15 + (row % 2 ? 0.4 : 0)]; };
  { const f = new T.Mesh(new T.BoxGeometry(1.1, 0.3, 8), new T.MeshLambertMaterial({ color: lin(0xb4b2ac) })); f.position.set(W0.x, 0.15, W0.z + 0.2); f.receiveShadow = true; lot.add(f); }
  const wall = B.wallM = new T.InstancedMesh(brickG, brickM, 18), mt = new T.Matrix4(); for (let i = 0; i < 18; i++) { mt.makeTranslation(...slot(i)); wall.setMatrixAt(i, mt); } wall.count = 0; wall.castShadow = wall.receiveShadow = true; wall.frustumCulled = false; lot.add(wall);
  const ghost = B.ghost = new T.Mesh(brickG, new T.MeshBasicMaterial({ color: lin(0xffd447), transparent: true, opacity: 0.5, depthWrite: false })); lot.add(ghost);
  // the brick pile on a pallet
  const PL = { x: -22, z: -12 }; { const pal = new T.Mesh(new T.BoxGeometry(2.6, 0.3, 3.4), new T.MeshLambertMaterial({ color: lin(0xa8723f) })); pal.position.set(PL.x, 0.15, PL.z); lot.add(pal);
    const pile = new T.InstancedMesh(brickG, brickM, 24); let k = 0; for (let l = 0; l < 4; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { mt.makeTranslation(PL.x - 0.62 + b * 1.24 - (l % 2) * 0.05, 0.55 + l * 0.5, PL.z - 1.15 + a * 1.15); pile.setMatrixAt(k++, mt); } pile.castShadow = pile.receiveShadow = true; pile.frustumCulled = false; lot.add(pile); }
  // the site (7 Dec, Dev: "a job site should feel alive"): dirt ground, the concrete foundation with half-built walls on it, scaffolding, a cement mixer,
  // sand, a wheelbarrow, tools, cones and barriers, a site cabin and the New City Post Office board. All made here in code (Kenney's construction kit
  // can not be downloaded from here), chunky and flat-coloured like the rest. None of it shows progress: that is only the HUD card (6l).
  const SC = { x0: -9.8, x1: 22.4, z0: -17.2, z1: 31.2 }, MC = {}, mat = c => MC[c] || (MC[c] = new T.MeshLambertMaterial({ color: lin(c) }));
  const site = B.site = new T.Group(); lot.add(site);
  const bx = (w, h, d, c, x, y, z, ry, par, rz) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y + h / 2, z); if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; m.castShadow = m.receiveShadow = true; (par || site).add(m); return m; };
  const cy = (r0, r1, h, c, x, y, z, par, n) => { const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, n || 10), mat(c)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; (par || site).add(m); return m; };
  const DIRT = 0xa88a64, CONC = 0xcdcbc5, BRK = 0xc95f3f, BRK2 = 0xb55236, STEEL = 0x8d939a, WOOD = 0xb07a44, YEL = 0xf2b632, ORG = 0xf07a2a;
  { const g = new T.Mesh(new T.BoxGeometry(P.lotW - 1, 0.08, P.lotD - 1), mat(0x8cc66a)); g.position.y = 0.04; g.receiveShadow = true; site.add(g);   // 7 Dec (Dev: "cozy, lush"): grass all round,
    const d = (w, dd, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.1, dd), mat(DIRT)); m.position.set(x, 0.06, z); m.receiveShadow = true; site.add(m); };      // dirt only where the work is
    d(20, 40, -18.5, 0); d(SC.x1 - SC.x0 + 3, SC.z1 - SC.z0 + 3, (SC.x0 + SC.x1) / 2, (SC.z0 + SC.z1) / 2); d(9, 7, 2, -22.5); d(P.lotW / 2 - 28 + 3, 3.2, -28.5 + (P.lotW / 2 - 28) / 2, 1); }
  bx(SC.x1 - SC.x0, 0.45, SC.z1 - SC.z0, CONC, (SC.x0 + SC.x1) / 2, 0, (SC.z0 + SC.z1) / 2);   // the foundation
  // half-built brick walls on the foundation: stepped ends, gaps for doors
  [[SC.x0 + 0.4, SC.z0 + 0.4, SC.x0 + 0.4, SC.z0 + 20, 2.6], [SC.x0 + 0.4, SC.z0 + 24, SC.x0 + 0.4, SC.z1 - 6, 1.4], [SC.x0 + 0.4, SC.z0 + 0.4, SC.x0 + 14, SC.z0 + 0.4, 2.0],
   [SC.x0 + 18, SC.z0 + 0.4, SC.x1 - 0.4, SC.z0 + 0.4, 1.0], [SC.x1 - 0.4, SC.z0 + 0.4, SC.x1 - 0.4, SC.z0 + 15, 1.6]].forEach(([x0, z0, x1, z1, h], n) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const w = bx(0.6, h, len, n % 2 ? BRK2 : BRK, cx, 0.45, cz, ry); bx(0.6, h * 0.6, 2.2, n % 2 ? BRK : BRK2, x1 - Math.sin(ry) * 1.1, 0.45 + h, z1 - Math.cos(ry) * 1.1, ry); });   // a stepped end on top
  // steel columns waiting for walls
  for (let x = SC.x0 + 8; x < SC.x1; x += 8) for (let z = SC.z0 + 8; z < SC.z1 - 2; z += 10) bx(0.35, 4.2, 0.35, STEEL, x, 0.45, z);
  // scaffolding along the far wall (not between you and your wall): poles, 2 levels of planks, a ladder
  { const sx = SC.x1 + 1.4; for (let z = SC.z0 + 1; z <= SC.z0 + 21; z += 4) { bx(0.16, 5.4, 0.16, STEEL, sx - 0.9, 0, z); bx(0.16, 5.4, 0.16, STEEL, sx + 0.9, 0, z); }
    [1.9, 3.8].forEach(y => { bx(2.1, 0.14, 20.4, WOOD, sx, y, SC.z0 + 11); bx(0.08, 0.08, 20.4, STEEL, sx - 0.95, y + 1, SC.z0 + 11); });
    for (let z = SC.z0 + 3; z <= SC.z0 + 19; z += 8) { const d = bx(0.08, 0.08, 4.6, STEEL, sx - 0.95, 2.5, z); d.rotation.x = 0.75; }
    bx(0.08, 4.0, 0.08, WOOD, sx + 1.3, 0, SC.z0 + 22.2); bx(0.08, 4.0, 0.08, WOOD, sx + 1.3, 0, SC.z0 + 21.4); for (let y = 0.4; y < 4; y += 0.5) bx(0.08, 0.06, 0.9, WOOD, sx + 1.3, y, SC.z0 + 21.8); }
  // the cement mixer: orange drum, tilted, on a frame with two wheels
  { const g = new T.Group(); g.position.set(-21, 0, 5); g.rotation.y = 0.6; site.add(g); bx(1.6, 0.25, 0.9, STEEL, 0, 0.5, 0, 0, g); [-0.55, 0.55].forEach(z => { const w = cy(0.38, 0.38, 0.2, 0x2b2b2e, 0.3, 0.2, z, g, 12); w.rotation.x = Math.PI / 2; w.position.y = 0.38; });
    bx(0.12, 1.1, 0.12, STEEL, -0.6, 0.6, 0, 0, g); const d = cy(0.55, 0.32, 1.3, ORG, 0.1, 0.9, 0, g, 12); d.rotation.z = -0.9; d.position.set(0.15, 1.45, 0); const rim = cy(0.33, 0.33, 0.12, 0x5d2a12, 0.65, 1.75, 0, g, 12); rim.rotation.z = -0.9; rim.position.set(0.72, 1.85, 0); }
  // sand and gravel heaps, cement bags on a pallet
  { const sand = cy(0.1, 2.0, 1.3, 0xd8b97a, -24.5, 0, 10, site, 9); const grv = cy(0.1, 1.5, 1.0, 0x9a958c, -20.5, 0, 11.5, site, 8);
    bx(1.4, 0.18, 1.2, WOOD, -17, 0, 9); for (let i = 0; i < 6; i++) bx(0.6, 0.22, 0.42, 0xe9e1cf, -17.32 + (i % 2) * 0.64, 0.18 + Math.floor(i / 2) * 0.22, 8.7 + (i % 3 ? 0 : 0.5)); }
  // a wheelbarrow, a shovel stuck in the sand, a pickaxe on the ground
  { const g = new T.Group(); g.position.set(-14, 0, -11); g.rotation.y = -0.7; site.add(g); const tr = bx(0.9, 0.35, 1.2, 0x3f8fd0, 0, 0.45, 0, 0, g); tr.rotation.x = 0.12; const w = cy(0.24, 0.24, 0.12, 0x2b2b2e, 0, 0.0, 0.85, g, 10); w.rotation.z = Math.PI / 2; w.position.y = 0.24;
    [-0.3, 0.3].forEach(x => { bx(0.06, 0.06, 1.3, WOOD, x, 0.55, -0.75, 0, g); bx(0.06, 0.45, 0.06, STEEL, x, 0, -0.3, 0, g); }); }
  { const sh = bx(0.06, 1.3, 0.06, WOOD, -24.2, 1.0, 9.6, 0, site, 0.35); bx(0.32, 0.4, 0.04, STEEL, -24.45, 0.65, 9.6, 0, site, 0.35); }
  // 7 Dec (Dev sent the Kenney kits): cones, barriers, the site office container, a water tank, a bulldozer and a flatbed truck with bricks
  // are real Kenney models (map/kenney/site, CC0). They load only when you first come near the site, so the game's first load stays light.
  const KN = (file, len, x, z, ry, axis) => loadGLB('kenney/site/' + file).then(g => { const o = g.scene, bb = new T.Box3().setFromObject(o), sz = bb.getSize(new T.Vector3());
      o.scale.multiplyScalar(len / (axis === 'y' ? sz.y : Math.max(sz.x, sz.z))); o.updateMatrixWorld(true); bb.setFromObject(o); o.position.set(x, 0.08 - bb.min.y, z); o.rotation.y = ry || 0;
      o.traverse(m => { if (!m.isMesh) return; const om = m.material, nm = new T.MeshLambertMaterial({ map: om.map || null, color: om.map ? 0xffffff : om.color }); if (nm.map) nm.map.encoding = T.sRGBEncoding; m.material = nm; m.castShadow = m.receiveShadow = true; });
      const w = new T.Group(); w.add(o); site.add(w); return w; }).catch(e => console.warn('cozy: kenney', file, e));
  B.kenney = () => { if (B.kn) return; B.kn = 1;
    [[-27.4, -3], [-27.4, 5], [-25, -16.5], [-12.6, -15], [-19, -1]].forEach(([x, z]) => KN('car/cone.glb', 0.8, x, z, 0, 'y'));
    [-13.6, -11, -8.4, 10.4, 13, 15.6].forEach((z, i) => KN(i % 2 ? 'race/barrierWhite.glb' : 'race/barrierRed.glb', 1.6, -P.lotW / 2 + 1.6, z, Math.PI / 2));   // two short rows of barriers either side of the way in
    KN('ind/shipping-container-a.glb', 6.4, -23.5, 25, 0); KN('ind/detail-tank.glb', 2.2, -24.5, 32, 0, 'y');
    KN('car/tractor-shovel.glb', 4.6, 2, -22.5, Math.PI / 2);
    KN('car/truck-flat.glb', 6.5, -18.5, 19, Math.PI).then(w => { if (!w) return; const bb = new T.Box3().setFromObject(w), top = bb.max.y - 0.85;   // bricks on its bed: the truck job (next) brings these
      const im = new T.InstancedMesh(new T.BoxGeometry(0.55, 0.5, 1.1), mat(BRK), 12); let k = 0; for (let l = 0; l < 2; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { mt.makeTranslation(-0.3 + b * 0.6, 0.25 + l * 0.5, -1.2 + a * 1.15); im.setMatrixAt(k++, mt); }
      im.position.set(-18.5, top, 19 - 1.3); im.castShadow = true; site.add(im); }); };
  // the board: NEW CITY POST OFFICE, being built by citizens (no progress on it: that is the HUD's job)
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#fff8ea'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#de5244'; c.fillRect(0, 0, 512, 92);
    c.fillStyle = '#fff'; c.font = '800 40px Poppins, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('NEW CITY', 256, 42); c.fillText('POST OFFICE', 256, 84);
    c.fillStyle = '#2B2420'; c.font = '700 30px Poppins, system-ui, sans-serif'; c.fillText('Being built by', 256, 150); c.fillText('the citizens of Vinland', 256, 192); c.fillStyle = '#f2b632'; c.fillRect(0, 226, 512, 30);
    const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; const sm = new T.MeshBasicMaterial({ map: tex }), g = new T.Group(); [0, Math.PI].forEach(ry => { const bd = new T.Mesh(new T.PlaneGeometry(6, 3), sm); bd.position.y = 3.3; bd.rotation.y = ry; g.add(bd); });
    [-2.8, 2.8].forEach(x => bx(0.2, 4.8, 0.2, WOOD, x, 0, -0.08, 0, g)); g.position.set(-27, 0, 11); g.rotation.y = -Math.PI / 2; site.add(g); }
  // 7 Dec (Dev: "the site should sit inside a lively, green town"): a picket fence round the lot (a gap where you walk in), bushes and flowers along it,
  // trees on the grass, two benches by the site office. All instanced: a handful of draws.
  { const W2 = P.lotW / 2 - 0.8, D2 = P.lotD / 2 - 0.8, pk = [], rails = [];
    const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / 0.55); for (let i = 0; i <= n; i++) pk.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); rails.push([(x0 + x1) / 2, (z0 + z1) / 2, L, Math.atan2(x1 - x0, z1 - z0)]); };
    run(-W2, -D2, W2, -D2); run(W2, -D2, W2, D2); run(W2, D2, -W2, D2); run(-W2, D2, -W2, 6); run(-W2, -4, -W2, -D2);
    const pm = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.9, 0.14), mat(0xfff3dc), pk.length); pk.forEach(([x, z], i) => { mt.makeTranslation(x, 0.5, z); pm.setMatrixAt(i, mt); }); pm.castShadow = pm.receiveShadow = true; site.add(pm);
    const rm = new T.InstancedMesh(new T.BoxGeometry(0.08, 0.1, 1), mat(0xf3e2c4), rails.length * 2), sc = new T.Matrix4(), rq = new T.Quaternion(), up = new T.Vector3(0, 1, 0); let k = 0;
    rails.forEach(([x, z, L, ry]) => [0.45, 0.78].forEach(y => { rq.setFromAxisAngle(up, ry); sc.compose(new T.Vector3(x, y, z), rq, new T.Vector3(1, 1, L)); rm.setMatrixAt(k++, sc); })); rm.castShadow = true; site.add(rm);
    // bushes and flowers just inside the fence (not in front of the way in)
    const bu = [], fl = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const edge = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (Math.abs(x + W2) < 3 && Math.abs(z - 1) < 6) continue; bu.push([x, z, 0.8 + rnd() * 0.5]); for (let j = 0; j < 5; j++) fl.push([x + (rnd() - 0.5) * 2.4, z + (rnd() - 0.5) * 2.4, (rnd() * 4) | 0]); } };
    edge(-W2 + 1.4, -D2 + 1.4, W2 - 1.4, -D2 + 1.4, 14); edge(W2 - 1.4, -D2 + 1.4, W2 - 1.4, D2 - 1.4, 16); edge(W2 - 1.4, D2 - 1.4, -W2 + 1.4, D2 - 1.4, 14); edge(-W2 + 1.4, D2 - 1.4, -W2 + 1.4, -D2 + 1.4, 16);
    const bm = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat(0x5fae4a), bu.length); bu.forEach(([x, z, r], i) => { sc.compose(new T.Vector3(x, r * 0.7, z), rq.set(0, 0, 0, 1), new T.Vector3(r, r * 0.85, r)); bm.setMatrixAt(i, sc); }); bm.castShadow = bm.receiveShadow = true; site.add(bm);
    const FC = [0xf28db2, 0xffd25e, 0xffffff, 0xb99cf0], fg = new T.IcosahedronGeometry(0.2, 0); FC.forEach((c, ci) => { const L = fl.filter(f => f[2] === ci); const m = new T.InstancedMesh(fg, mat(c), L.length); L.forEach(([x, z], i) => { mt.makeTranslation(x, 0.25, z); m.setMatrixAt(i, mt); }); site.add(m); });
    // trees on the grass strips round the slab
    const tr = [[26, -30], [26, -22], [26, 34], [12, 35], [-4, 35], [-12, -33], [6, -33], [26, 10]].filter(([x, z]) => Math.abs(x) < W2 - 1 && Math.abs(z) < D2 - 1);
    const tk = new T.InstancedMesh(new T.CylinderGeometry(0.25, 0.35, 2.2, 6), mat(0x8a5a36), tr.length), cn = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat(0x4f9e45), tr.length * 2);
    tr.forEach(([x, z], i) => { mt.makeTranslation(x, 1.1, z); tk.setMatrixAt(i, mt); sc.compose(new T.Vector3(x, 3.2, z), rq.set(0, 0, 0, 1), new T.Vector3(2.2, 1.9, 2.2)); cn.setMatrixAt(i * 2, sc); sc.compose(new T.Vector3(x + 0.3, 4.6, z - 0.2), rq, new T.Vector3(1.5, 1.4, 1.5)); cn.setMatrixAt(i * 2 + 1, sc); });
    tk.castShadow = cn.castShadow = true; cn.receiveShadow = true; site.add(tk); site.add(cn);
    // two benches by the site office: a rest for the builders
    [[-19.5, 27, -Math.PI / 2], [-19.5, 31, -Math.PI / 2]].forEach(([x, z, ry]) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; site.add(g); bx(1.8, 0.12, 0.5, 0xb5834f, 0, 0.5, 0, 0, g); bx(1.8, 0.45, 0.1, 0xb5834f, 0, 0.62, -0.25, 0, g); [-0.75, 0.75].forEach(o => bx(0.1, 0.5, 0.45, 0x6b4a32, o, 0, 0, 0, g)); }); }
  // more bricks: two more full pallets next to the one you take from
  { const pg = new T.BoxGeometry(0.55, 0.5, 1.1); [[-22, -16.2], [-25.4, -12]].forEach(([x, z]) => { bx(2.6, 0.3, 3.4, WOOD, x, 0, z); const im = new T.InstancedMesh(pg, mat(BRK), 30); let k = 0; for (let l = 0; l < 5; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { mt.makeTranslation(x - 0.62 + b * 1.24 - (l % 2) * 0.05, 0.55 + l * 0.5, z - 1.15 + a * 1.15); im.setMatrixAt(k++, mt); } im.castShadow = im.receiveShadow = true; site.add(im); }); }
  site.traverse(o => { o.matrixAutoUpdate = true; }); B.mats = MC;
  function grow() { if (B.po) B.po.visible = B.done; B.site.visible = !B.done; B.ver = (B.ver || 0) + 1; if (B.drawBar) B.drawBar(); }   // the HUD card (6l) redraws when ver changes
  B.apply = r => { if (!r || !r.ok) return; B.laid = r.laid || 0; B.goal = r.goal || B.goal; B.done = B.laid >= B.goal; if (Array.isArray(r.names)) B.names = r.names; if (r.today !== undefined) { B.n = r.today; B.left = r.left; B.cap = r.left <= 0; }
    if (r.pay) B.pay = r.pay; if (r.bonus) B.bonus = r.bonus; if (r.wall) B.per = r.wall; wall.count = B.n % B.per; wall.instanceMatrix.needsUpdate = true; grow(); };
  B.load = async () => { B.loadT = performance.now(); const se = SESS(); let r = null; try { r = await capi(Object.assign({ action: 'site', project: 'po1' }, se ? { token: se.token } : {})); } catch (e) {} if (r && r.ok) B.apply(r); else grow(); };
  grow(); B.load();
  // carried bricks: in your arms, in front of you
  const carryG = B.carryG = new T.Group(); for (let i = 0; i < 3; i++) { const m = new T.Mesh(new T.BoxGeometry(0.5, 0.22, 0.26), brickM); m.position.set(0, 1.0 + i * 0.23, 0.42); m.visible = false; carryG.add(m); } S3.add(carryG);
  // the yellow marker over where to go next
  // 7 Dec (Dev: in-world UI like cozy games): a floating bubble icon instead of the yellow cone; a little progress bar above the site
  const icon = kind => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e6d5b8'; g.beginPath(); g.arc(64, 68, 54, 0, 7); g.fill(); g.fillStyle = '#fff8ec'; g.beginPath(); g.arc(64, 62, 54, 0, 7); g.fill();
      g.beginPath(); g.moveTo(52, 112); g.lineTo(76, 112); g.lineTo(64, 126); g.fill();
      if (kind === 'brick') { g.fillStyle = '#c95f3f'; g.fillRect(30, 44, 68, 36); g.strokeStyle = '#fff8ec'; g.lineWidth = 4; g.beginPath(); g.moveTo(30, 62); g.lineTo(98, 62); g.moveTo(52, 44); g.lineTo(52, 62); g.moveTo(76, 62); g.lineTo(76, 80); g.stroke(); }
      else { g.fillStyle = '#6cc24a'; g.beginPath(); g.moveTo(40, 46); g.lineTo(88, 46); g.lineTo(64, 84); g.closePath(); g.fill(); g.fillStyle = '#4e9a33'; g.fillRect(56, 30, 16, 18); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
  const ICO = { brick: icon('brick'), down: icon('down') };
  const mk = B.mk = new T.Sprite(new T.SpriteMaterial({ map: ICO.brick, transparent: true, depthWrite: false, fog: false })); mk.scale.set(1.5, 1.5, 1); mk.visible = false;   /* 7 Dec: an anchor only; 6l draws a fixed-size pin on screen */
  const pcv = document.createElement('canvas'); pcv.width = 512; pcv.height = 132; const ptex = new T.CanvasTexture(pcv); ptex.encoding = T.sRGBEncoding;
  const pbar = B.pbar = new T.Sprite(new T.SpriteMaterial({ map: ptex, transparent: true, depthWrite: false, fog: false })); pbar.scale.set(6.5, 6.5 * 132 / 512, 1); /* anchor only, see 6l */
  B.drawBar = () => { const g = pcv.getContext('2d'), f = Math.min(1, B.laid / B.goal), r = (x, y, w, h, rr, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.fill(); };
    g.clearRect(0, 0, 512, 132); r(6, 14, 500, 112, 34, '#e6d5b8'); r(6, 6, 500, 110, 34, '#fff8ec'); g.fillStyle = '#5a3e2b'; g.font = '600 34px Fredoka, Poppins, sans-serif'; g.textAlign = 'left'; g.fillText('📮 Post Office', 34, 52); g.textAlign = 'right'; g.fillStyle = '#9a7b5f'; g.fillText(Math.round(f * 100) + '%', 478, 52);
    r(34, 70, 444, 26, 13, '#f0e2c8'); if (f > 0) r(34, 70, Math.max(26, 444 * f), 26, 13, '#6cc24a'); ptex.needsUpdate = true; };
  B.drawBar(); try { document.fonts.ready.then(() => setTimeout(B.drawBar, 300)); document.fonts.load('600 34px Fredoka').then(() => B.drawBar()); } catch (e) {}
  const ring = B.ring = new T.Mesh(new T.RingGeometry(0.75, 1.0, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: lin(0xfff1c2), transparent: true, opacity: 0.8, depthWrite: false })); ring.visible = false; S3.add(ring);   // 7 Dec: a ring on the ground under the target too
  // 7 Dec (Dev): carrying = arms forward. The arm pose comes from Kenney's own 'holding-both' animation, put on top of walking
  const HB = {}; try { const cl = lib.anim.animations.find(a => a.name === 'holding-both'); me.root.traverse(o => { if (o.isBone && (o.name === 'arm-left' || o.name === 'arm-right')) HB[o.name] = { b: o }; });
    cl.tracks.forEach(t => { const [bn, pr] = t.name.split('.'); if (HB[bn] && pr === 'quaternion') HB[bn].q = new T.Quaternion().fromArray(t.values, 0); }); } catch (e) { console.warn('cozy: holding pose', e); }
  B.hold = 0;
  lot.updateMatrixWorld(true); B.pileW = L(PL.x, 0, PL.z); B.slotW = i => L(...slot(i % 18));
  STOPS.push({ t: 'Post Office site 🧱', x: L(-24, 0, 1).x, z: L(-24, 0, 1).z, raw: true }); renderBus();
  B.step = dt => { const d = Math.hypot(px - P.x, pz - P.z); B.near = d < 90; if (B.near) B.kenney(); WV.on = d < 48 && !B.done;   /* 7 Dec (Dev): the work view at the site */ carryG.visible = B.carry > 0 && !driving; B.slow = B.carry ? 0.72 : 1;
    if (B.near && performance.now() - B.loadT > 45000) B.load();
    if (!B.near) { mk.visible = false; ghost.visible = false; ring.visible = false; pbar.visible = false; return; }
    B.hold += ((B.carry && !driving ? 1 : 0) - B.hold) * Math.min(1, dt * 10);
    if (B.hold > 0.01) for (const k in HB) if (HB[k].q) HB[k].b.quaternion.slerp(HB[k].q, B.hold);   // after the walk animation: arms come forward
    if (B.carry) { const a = me.root.rotation.y, bob = Math.abs(Math.sin(performance.now() / 160)) * 0.04 * Math.min(1, WK.v / 3); carryG.position.set(px + Math.sin(a) * 0.12, me.root.position.y + bob, pz + Math.cos(a) * 0.12); carryG.rotation.y = a; carryG.children.forEach((m, i) => { m.visible = i < B.carry; }); }
    const t = performance.now() / 1000, s = slot(B.n % B.per); ghost.position.set(...s); ghost.visible = !B.cap && !B.done; ghost.material.opacity = 0.35 + 0.25 * Math.sin(t * 4);
    const se = SESS(), aim = B.carry ? B.slotW(B.n) : B.pileW; mk.visible = ring.visible = !!se && !B.cap && !B.done && !driving && Math.hypot(px - aim.x, pz - aim.z) > (B.carry ? 3.4 : 3.6);   /* there already: the big button takes over */
    if (mk.visible) { const top = B.carry ? aim.y + 0.35 : aim.y + 2.6 * P.k + 0.42, ic = B.carry ? ICO.down : ICO.brick; if (mk.material.map !== ic) { mk.material.map = ic; mk.material.needsUpdate = true; } mk.position.set(aim.x, top + 0.6, aim.z); ring.position.set(aim.x, 0.5, aim.z); ring.scale.setScalar(B.carry ? 1 : 2.1); }
    pbar.visible = !B.done; if (!B.bw) { B.bw = L(SC.x0 + 7, 0, 6); } pbar.position.set(B.bw.x, 3.4, B.bw.z);   /* the Post Office pin points here: the slab, near where you work */   /* 7 Dec (Dev): right above the target (the pile, or the glowing slot) */
    if (d < 45 && LS.get('vin_bld_hi') !== new Date().toDateString()) { LS.set('vin_bld_hi', new Date().toDateString()); toast(se ? 'Builder job: carry bricks to the wall. ' + B.pay + ' 🪙 a brick, +' + B.bonus + ' for every wall of ' + B.per : 'Builder job: log in with Instagram to work here and get paid'); } };
  B.act = () => { if (driving) return null; const dp = Math.hypot(px - B.pileW.x, pz - B.pileW.z); if (dp < 3.6) return B.carry < 3 ? ['bpick', 'Pick up', 'brick ' + B.carry + '/3'] : ['bfull', 'Hands full', 'go to the wall'];
    if (B.carry) { const w = B.slotW(B.n); if (Math.hypot(px - w.x, pz - w.z) < 3.4) return ['blay', 'Lay brick', 'wall ' + (B.n % B.per) + '/' + B.per]; } return null; };
  B.do = kind => { if (kind === 'bfull') { toast('You can carry 3 bricks. Lay them in the wall first'); return true; }
    if (kind === 'bpick') { if (!SESS()) { toast('Log in with Instagram to work as a builder (Menu, then Your home)'); return true; } if (B.done) { toast('The Post Office is finished. Thank you, builders!'); return true; }
      if (B.cap) { toast('That’s a full day of building. Come back tomorrow! 🌙'); return true; } B.carry++; me.once('pick-up'); return true; }
    if (kind === 'blay') { const now = performance.now(); if (B.busy || now < B.lockT) return true; const se = SESS(); if (!se) return true;
      B.busy = true; B.lockT = now + 1600; B.carry--; B.n++; wall.count = ((B.n - 1) % B.per) + 1; wall.instanceMatrix.needsUpdate = true; me.once('interact-right');
      const w = B.slotW(B.n - 1); me.root.rotation.y = Math.atan2(w.x - px, w.z - pz);
      capi({ action: 'brick', token: se.token, project: 'po1' }).then(r => { B.busy = false;
        if (r && r.ok) { B.laid = r.laid; B.goal = r.goal || B.goal; B.n = r.today; B.left = r.left; B.cap = r.left <= 0; B.done = B.laid >= B.goal; coinShow(r.coins, true);
          if (r.bonus) { toast('Wall done! +' + (r.got + r.bonus) + ' 🪙 · your name is on the Post Office'); coinRain(10); setTimeout(() => { wall.count = 0; }, 1800); B.names = [se.user].concat(B.names.filter(u => u !== se.user)); } else toast('+' + r.got + ' 🪙  brick ' + (B.n % B.per) + '/' + B.per);
          if (B.cap) setTimeout(() => toast('That’s a full day of building. Come back tomorrow! 🌙'), 2800); grow(); return; }
        B.carry++; B.n--; wall.count = B.n % B.per; if (r && r.error === 'cap') { B.cap = true; toast(r.msg || 'That’s a full day of building. Come back tomorrow! 🌙'); }
        else if (r && r.error === 'slow') toast('Steady! One brick at a time'); else if (r && r.error === 'done') { B.done = true; grow(); toast(r.msg || 'The Post Office is finished!'); }
        else toast(landErr(r)); }).catch(() => { B.busy = false; B.carry++; B.n--; wall.count = B.n % B.per; toast('Could not reach the server, try again in a minute'); });
      return true; }
    return false; };
  CZ.bld = Object.assign(B, { go: () => busTo(L(-24, 0, 1).x, L(-24, 0, 1).z, 'Free bus: Post Office site'), to: (x, z) => busTo(x, z, 'Builder') });   // test hook
})();
// ---------- 6l. COZY HUD (7 Dec, Dev: "cozy farming / life-sim games: soft, warm, friendly, lush; the world is the star, the HUD stays small in the corners").
// Polish round (7 Dec eve, Dev's 10 points): the big button is gone when there is nothing to do; the task card = only the current task + its bar;
// the coin pill = the app wallet's 🪙 tucked in on the left, a teal + inside the right end; world pins = fixed-size DOM pills with a stem, over the
// building / the target, hidden off screen or far away; Mira = one short line, tap to close, fades; one outline icon set, no emoji (only the 🪙,
// like the app wallet); no jump button; the avatar is your My Look portrait; the lobby app's teal + yellow. TEST link only (this file).
(() => { if (!document.getElementById('fredoka-font')) { const l = document.createElement('link'); l.id = 'fredoka-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap'; document.head.appendChild(l); }
  const css = document.createElement('style'); css.textContent = `
#cozy { --cz: #fff8ec; --czE: #e6d5b8; --czL: #d9c4a0; --br: #5a3e2b; --br2: #9a7b5f; --tl: #2e9c8a; --tlD: #1f7466; --yl: #FFC446; --ylD: #d99a1c; --ink: #2B2420; --FR: 'Fredoka', 'Poppins', system-ui, sans-serif; }
#cozy .ic { display: inline-grid; place-items: center; flex: none; } #cozy .ic svg { width: 100%; height: 100%; }
/* profile: compact, top left */
#czCit { all: unset; box-sizing: border-box; position: absolute; z-index: 4; top: calc(10px + var(--t)); left: calc(12px + var(--l)); display: flex; gap: 9px; align-items: center; max-width: 250px; padding: 4px 14px 4px 4px; border-radius: 18px; background: var(--cz); box-shadow: 0 4px 0 var(--czE); color: var(--br); cursor: pointer; font-family: var(--FR); }
#czCit:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--czE); }
#czCit .av { position: relative; flex: none; width: 42px; height: 42px; border-radius: 13px; background: #cfe9e2; box-shadow: inset 0 -3px 0 rgba(31,116,102,.18); }
#czCit .av img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; border-radius: 13px; display: block; }
#czCit .lv { position: absolute; right: -6px; bottom: -6px; min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 4px; border-radius: 10px; background: var(--tl); color: #fff; box-shadow: 0 0 0 2px var(--cz), inset 0 -2px 0 var(--tlD); font: 700 11px/20px var(--FR); text-align: center; }
#czCit .tx { min-width: 0; } #czCit b { display: block; font: 700 15px/1.15 var(--FR); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #czCit .ro { display: block; font: 500 11.5px/1.3 var(--FR); color: var(--br2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* coins: the app wallet's coin tucked into the left end, a teal + inside the right end */
#czPurse { position: absolute; z-index: 4; top: calc(16px + var(--t)); right: calc(180px + var(--r)); display: flex; align-items: center; gap: 8px; height: 36px; box-sizing: border-box; padding: 0 4px 0 4px; border-radius: 18px; background: var(--cz); box-shadow: 0 3px 0 var(--czE); color: var(--ink); font: 700 16px/1 var(--FR); }
#czPurse[hidden] { display: none; }
#czCoinI { flex: none; width: 30px; height: 30px; display: grid; place-items: center; margin-left: -1px; border-radius: 50%; background: #fff3cf; font-style: normal; padding: 3px; box-sizing: border-box; }
#czPurse .n { min-width: 30px; text-align: right; } #czPurse small { font: 600 11px var(--FR); color: var(--tlD); } #czPurse small:empty { display: none; }
#czPlus { all: unset; flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 14px; background: var(--tl); box-shadow: inset 0 -3px 0 var(--tlD); color: #fff; cursor: pointer; }
#czPlus svg { width: 16px; height: 16px; stroke-width: 3; } #czPlus:active { background: var(--tlD); box-shadow: none; }
#czPurse.bump { animation: czSoft .45s ease-out; }
#cozy #czCoin { display: none !important; }
/* the task card under the profile: only the current task + its bar */
#czMis, #cozy #czToday { position: absolute; z-index: 3; top: calc(66px + var(--t)) !important; left: calc(12px + var(--l)); width: 200px; box-sizing: border-box; border-radius: 16px; background: var(--cz); box-shadow: 0 4px 0 var(--czE); color: var(--br); font-family: var(--FR); }
#czMis { padding: 9px 12px 11px; } #czMis[hidden] { display: none; }
#czMis b { display: flex; align-items: center; gap: 7px; font: 600 14px/1.2 var(--FR); } #czMis b .t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } #czMis b .k { flex: none; color: var(--br2); font-size: 12px; }
#czMis b .ic { width: 20px; height: 20px; color: var(--tlD); } #czMis b .ic svg { stroke-width: 2.2; }
#czMis .bar { height: 9px; margin-top: 7px; border-radius: 99px; background: #f0e2c8; overflow: hidden; } #czMis .bar i { display: block; height: 100%; width: 0; border-radius: 99px; background: var(--tl); box-shadow: inset 0 -3px 0 var(--tlD); transition: width .45s ease; }
#cozy #czToday { padding: 2px 12px 10px; } #cozy #czTodayH { font: 600 14px var(--FR); color: var(--br); } #cozy #czTodayH small { color: var(--br2); opacity: 1; font: 500 12px var(--FR); }
#cozy #czTasks li { font: 500 13px/1.25 var(--FR); color: var(--br); } #cozy #czTasks li::before { border: 2px solid var(--czL); } #cozy #czTasks li.ok::before { background-color: var(--tl); border: 0; }
/* world pins: fixed size on screen, a stem down to the spot */
#czPins { position: absolute; inset: 0; z-index: 2; pointer-events: none; overflow: hidden; }
#czPins .pin { position: absolute; left: 0; top: 0; display: none; font-family: var(--FR); color: var(--br); will-change: transform; }
#czPins .pin.on { display: block; }
#czPins .bub { position: relative; transform: translate(-50%, calc(-100% - 12px)); border-radius: 14px; background: var(--cz); box-shadow: 0 3px 0 var(--czE); }
#czPins .bub::after { content: ''; position: absolute; left: 50%; bottom: -12px; width: 4px; height: 13px; margin-left: -2px; border-radius: 0 0 3px 3px; background: var(--czE); }
#czPins .po .bub { width: 150px; box-sizing: border-box; padding: 7px 11px 10px; }
#czPins .po .hd { display: flex; align-items: center; gap: 6px; font: 600 13px/1.1 var(--FR); white-space: nowrap; } #czPins .po .hd .ic { width: 17px; height: 17px; color: var(--tlD); } #czPins .po .hd .nm { flex: 1; } #czPins .po .hd .pc { color: var(--br2); font-size: 12px; }
#czPins .po .tb { height: 8px; margin-top: 6px; border-radius: 99px; background: #f0e2c8; overflow: hidden; } #czPins .po .tb i { display: block; height: 100%; width: 0; border-radius: 99px; background: var(--tl); }
#czPins .tg .bub { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; background: var(--yl); box-shadow: 0 3px 0 var(--ylD); color: var(--ink); }
#czPins .tg .bub::after { background: var(--ylD); } #czPins .tg .ic { width: 21px; height: 21px; } #czPins .tg .ic svg { stroke-width: 2.3; }
#czPins .tg.on .bub { animation: czBob 1.6s ease-in-out infinite; }
@keyframes czBob { 0%, 100% { transform: translate(-50%, calc(-100% - 12px)); } 50% { transform: translate(-50%, calc(-100% - 17px)); } }
/* Mira: one short line, bottom left, tap to close */
#czTip { position: absolute; z-index: 5; left: calc(12px + var(--l)); bottom: calc(150px + var(--b)); display: flex; align-items: flex-end; gap: 6px; max-width: min(280px, 60vw); cursor: pointer; transition: opacity .4s, transform .4s; font-family: var(--FR); }
#czTip.off { opacity: 0; transform: translateY(6px); pointer-events: none; } #czTip img { flex: none; width: 40px; height: 40px; object-fit: cover; object-position: 50% 8%; border-radius: 13px; background: #cfe9e2; box-shadow: 0 3px 0 #9fcfc4; }
#czTip p { position: relative; margin: 0 0 8px; padding: 7px 11px; border-radius: 14px; background: var(--cz); box-shadow: 0 3px 0 var(--czE); color: var(--br); font: 500 13px/1.25 var(--FR); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#czTip p::before { content: ''; position: absolute; left: -5px; bottom: 9px; width: 11px; height: 11px; background: var(--cz); transform: rotate(45deg); border-radius: 2px; }
@media (orientation: portrait) { #czTip { bottom: calc(170px + var(--b)); max-width: calc(100vw - 40px); } }
/* buttons: the app's yellow action button (only when there is something to do), small cream circles round it */
#cozy #czAct { width: 104px; height: 78px; border-radius: 26px; right: calc(18px + var(--r)); bottom: calc(18px + var(--b)); background: var(--yl); color: var(--ink); box-shadow: 0 6px 0 var(--ylD); border: 0; text-shadow: none; }
#cozy #czAct b { font: 700 19px/1.05 var(--FR); } #cozy #czAct small { font: 500 11.5px/1.2 var(--FR); opacity: .85; max-width: 92px; }
#cozy #czAct:active { transform: translateY(3px); box-shadow: 0 3px 0 var(--ylD); } #cozy #czAct.none { display: none; }
#cozy #czActJ { display: none; } #cozy #czAct.jump { width: 104px; height: 78px; border-radius: 26px; right: calc(18px + var(--r)); bottom: calc(18px + var(--b));   /* 7 Dec (Dev): the same spot and size as the action button; only the colour and icon change */ background: var(--cz); color: var(--br); box-shadow: 0 5px 0 var(--czE); }
#cozy #czAct.jump #czActJ { display: grid; place-items: center; } #cozy #czAct.jump #czActJ svg { width: 28px; height: 28px; stroke-width: 2.3; } #cozy #czAct.jump b, #cozy #czAct.jump small { display: none; }
#cozy #czAct.jump kbd::after { content: ''; } #cozy #czAct.jump:active { box-shadow: 0 1px 0 var(--czE); }
#cozy #czAct.pop { animation: czSoft .4s ease-out; }
#cozy .rb, #cozy #czMe { width: 46px; height: 46px; border-radius: 50% !important; background: var(--cz); color: var(--br); box-shadow: 0 4px 0 var(--czE); border: 0; padding: 0 !important; }
#cozy .rb svg, #cozy #czMe svg { width: 22px; height: 22px; stroke-width: 2.2; } #cozy #czMe .av { background: transparent; color: var(--br); width: auto; height: auto; }
#cozy .rb:active, #cozy #czMe:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--czE); } #cozy .rb[aria-pressed=true] { background: #ffe7a8; box-shadow: 0 4px 0 var(--ylD); }
#cozy #czJump { display: none !important; }
#cozy #czRun { right: calc(134px + var(--r)); bottom: calc(20px + var(--b)); }
#cozy #czEmo { right: calc(134px + var(--r)); bottom: calc(76px + var(--b)); } #cozy #czCarB { right: calc(188px + var(--r)); bottom: calc(20px + var(--b)); } #cozy #czPhoto { right: calc(46px + var(--r)); bottom: calc(112px + var(--b)); }
#cozy #czMe { top: calc(12px + var(--t)) !important; right: calc(118px + var(--r)); }
#cozy kbd { background: var(--br); color: var(--cz); border-radius: 6px; font: 600 10px/18px var(--FR); }
#cozy .czBadge { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; box-sizing: border-box; padding: 0 4px; border-radius: 9px; background: #e8645a; color: #fff; box-shadow: 0 0 0 2px var(--cz); font: 600 11px/18px var(--FR); text-align: center; pointer-events: none; } #cozy .czBadge[hidden] { display: none; }
#czEmoM { position: absolute; z-index: 5; right: calc(120px + var(--r)); bottom: calc(132px + var(--b)); display: flex; gap: 6px; padding: 6px; border-radius: 18px; background: var(--cz); box-shadow: 0 4px 0 var(--czE); }
#czEmoM[hidden] { display: none; } #czEmoM button { all: unset; cursor: pointer; display: grid; place-items: center; width: 54px; height: 52px; border-radius: 14px; background: #fff; box-shadow: 0 3px 0 var(--czE); color: var(--br); font: 500 11px/1.1 var(--FR); text-align: center; }
#czEmoM button .ic { display: block; width: 22px; height: 22px; margin: 0 auto 3px; } #czEmoM button:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--czE); }
#cozy.driving #czEmo, #cozy.driving #czEmoM, #cozy.editing #czEmo, #cozy.editing #czPurse, #cozy.editing #czTip, #cozy.editing #czPins, #cozy.driving #czPins .tg { display: none; } #cozy.guiding #czTip, #cozy.guiding #czMis, #cozy.guiding #czPins { visibility: hidden; }
/* the rest of the corners: soft, warm */
#cozy #czMapC { box-shadow: 0 0 0 3px var(--cz), 0 5px 0 3px var(--czE); } #cozy #czN { background: var(--br); color: var(--cz); font-family: var(--FR); }
#cozy #czWhere, #cozy #czKeys { background: var(--cz); color: var(--br); box-shadow: 0 3px 0 var(--czE); font: 500 12px/1.5 var(--FR) !important; }
#cozy #czToast { background: var(--cz); color: var(--br); border-radius: 16px; box-shadow: 0 4px 0 var(--czE); font: 600 14px/1.3 var(--FR); padding: 7px 14px; backdrop-filter: none; -webkit-backdrop-filter: none; }
#cozy #czStick { background: rgba(255,248,236,.25); border: 3px solid rgba(255,248,236,.85); } #cozy #czKnob { background: var(--cz); box-shadow: 0 4px 0 var(--czE); }
#czFly { position: absolute; inset: 0; pointer-events: none; z-index: 9; overflow: hidden; } #czFly i { position: absolute; left: 0; top: 0; width: 24px; height: 24px; margin: -12px 0 0 -12px; font: 20px/24px 'Noto Color Emoji', 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif; font-style: normal; text-align: center; }
@keyframes czSoft { 0% { transform: scale(1); } 40% { transform: scale(1.1); } 100% { transform: scale(1); } }
@media (orientation: landscape) and (max-height: 420px) { #czTip { bottom: calc(150px + var(--b)); } }
@media (prefers-reduced-motion: reduce) { #cozy #czAct.pop, #czPurse.bump, #czTip, #czPins .tg.on .bub { animation: none; transition: none; } }`; document.head.appendChild(css);
  // one outline icon set (24px, round caps), the same as the round buttons
  const I = { brick: SVG('M3 6.5h18v11H3zM3 12h18M9 6.5V12M15 12v5.5'), lay: SVG('M12 3v8M8.5 7.5L12 11l3.5-3.5M3.5 14.5h17v5h-17zM10 14.5v5'), post: SVG('M3.5 6.5h17v11h-17zM3.5 7.5l8.5 6 8.5-6'),
    smile: SVG('M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 14.5c.9 1.2 2.1 1.9 3.5 1.9s2.6-.7 3.5-1.9M9 9.5h.01M15 9.5h.01'), plus: SVG('M12 5v14M5 12h14'),
    wave: SVG('M8 13V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v6M17 10a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-.5a6.5 6.5 0 0 1-5.4-2.9L4.3 14a1.5 1.5 0 0 1 2.5-1.6L8 14'),
    yes: SVG('M7 10.5v10H3.5v-10zM7 10.5l3.6-6.6a1.9 1.9 0 0 1 3.4 1.5L13 10h5.6a2 2 0 0 1 2 2.4l-1.4 6.5a2 2 0 0 1-2 1.6H7'), no: SVG('M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9 9l6 6M15 9l-6 6'),
    moon: SVG('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'), done: SVG('M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12.5l2.7 2.7L16 9.8') };
  const ic = k => `<span class="ic">${I[k]}</span>`;
  const el = (h, par) => { const d = document.createElement('div'); d.innerHTML = h; const e = d.firstElementChild; (par || root).appendChild(e); return e; };
  const cit = el(`<button type="button" id="czCit" aria-label="You: open the lobby"><span class="av"><img alt="" src="kenney/chars/thumbs/${MYCHAR}.png"><span class="lv" title="Level">1</span></span><span class="tx"><b>Visitor</b><span class="ro"></span></span><span class="xpb" aria-hidden="true"><i></i></span></button>`);
  const purse = el(`<div id="czPurse" hidden><i id="czCoinI" aria-hidden="true"><img src="lobby/icons/vera.svg" alt="" style="width:100%;height:100%;display:block"></i><span class="n">0</span><small></small><button type="button" id="czPlus" aria-label="Get more Vera">${I.plus}</button></div>`);
  const mis = el(`<div id="czMis" hidden><b>${ic('brick')}<span class="t"></span><span class="k"></span></b><div class="bar"><i></i></div></div>`);
  const tip = el('<div id="czTip" class="off" role="status" aria-live="polite" title="Tap to close"><img alt="Mira" src="kenney/chars/thumbs/female-c.png"><p></p></div>');
  const pins = el(`<div id="czPins" aria-hidden="true"><div class="pin po"><div class="bub"><div class="hd">${ic('post')}<span class="nm">Post Office</span><span class="pc"></span></div><div class="tb"><i></i></div></div></div><div class="pin tg"><div class="bub">${ic('brick')}</div></div></div>`);
  cit.onclick = () => openMenu(false);   // the landscape lobby comes here next (Dev, 7 Dec)
  $('czPlus').onclick = e => { e.stopPropagation(); coinEl.onclick && coinEl.onclick(); };
  const emoB = el(`<button class="rb" id="czEmo" type="button" aria-label="Emotes" aria-expanded="false">${I.smile}</button>`);
  const emoM = el(`<div id="czEmoM" hidden role="menu"><button type="button" data-e="wave"><span>${ic('wave')}Wave</span></button><button type="button" data-e="yes"><span>${ic('yes')}Yes</span></button><button type="button" data-e="no"><span>${ic('no')}No</span></button></div>`);
  const emoShow = on => { emoM.hidden = !on; emoB.setAttribute('aria-expanded', on); emoB.setAttribute('aria-pressed', on); };
  emoB.onclick = e => { e.stopPropagation(); emoShow(emoM.hidden); };
  const emoTap = b => b.onclick = e => { e.stopPropagation(); emoShow(false); if (driving) return; if (sitting) standUp(); const k = b.dataset.e; emoted = true; if (CZ.onEmote) CZ.onEmote(k);
    if (window.VEMO && window.VEMO.has(k)) { window.VEMO.play(me, k); return; }   /* 10 Dec (STEP 8): an emote bought in the Vera shop */   /* 8 Dec: on a bench an emote stands you up first (Mira asks for one right after you sit) */
    if (k === 'no') { me.once('emote-no'); return; } me.once('emote-yes'); if (k !== 'wave') return;
    const o = nearPerson(); if (!o) return; const p = o.c ? o.c.root.position : null; if (p) me.root.rotation.y = Math.atan2(p.x - px, p.z - pz);
    wavedNear = true; if (CZ.waved && o.name) CZ.waved(o.name); if (o.c && o.c.busy <= 0) { setTimeout(() => o.c.once('emote-yes'), 450); toast('@' + o.name + ' waves back'); } };
  emoM.querySelectorAll('button').forEach(emoTap);
  CZ.emoMenu = owned => { emoM.querySelectorAll('button.bought').forEach(b => b.remove()); (window.VEMO ? window.VEMO.list : []).filter(k => owned.includes('emote:' + k)).forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bought'; b.dataset.e = k;
    b.innerHTML = `<span><span class="ic">${SVG(VI.store[k])}</span>${window.VEMO.name(k)}</span>`; emoTap(b); emoM.appendChild(b); }); };
  R3.domElement.addEventListener('pointerdown', () => emoShow(false));
  const bd = document.createElement('b'); bd.className = 'czBadge'; bd.hidden = true; $('czMe').appendChild(bd);
  const q = (e, s) => e.querySelector(s), set = (e, v) => { if (e.textContent !== v) e.textContent = v; }, wd = (e, f) => { const v = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%'; if (e.style.width !== v) e.style.width = v; };
  const day = () => new Date().toLocaleDateString('en-CA'); let TE = LS.get('vin_tearn'); if (!TE || TE.d !== day()) TE = { d: day(), n: 0, last: null };
  // Mira: one short line when the step changes; tap closes it, else it fades
  let tipK = '', tipT = 0; const tipOff = () => { clearTimeout(tipT); tip.classList.add('off'); };
  const say = t => { if (!t || t === tipK) return; tipK = t; if (CZ.mira) { CZ.mira.hint(t); return; } set(q(tip, 'p'), t); tip.classList.remove('off'); clearTimeout(tipT); tipT = setTimeout(tipOff, 3500); };
  tip.onclick = e => { e.stopPropagation(); tipOff(); };
  // world pins: project the 6k anchors with the camera every frame; fixed size, hidden behind you, off screen or far away
  const pPo = q(pins, '.po'), pTg = q(pins, '.tg'), V = new T.Vector3(); let tgK = '', HR = [];
  const hudRects = () => { const R = root.getBoundingClientRect(); HR = ['czCit', 'czMis', 'czToday', 'czPurse', 'czMe', 'czMap', 'czAct', 'czTip'].map(id => $(id)).filter(e => e && !e.hidden && !e.classList.contains('off') && !e.classList.contains('none')).map(e => { const r = e.getBoundingClientRect(); return { left: r.left - R.left, right: r.right - R.left, top: r.top - R.top, bottom: r.bottom - R.top }; }).filter(r => r.right > r.left); };
  const place = (pin, o, maxD) => { if (!o || !o.visible || !CAM) { pin.classList.remove('on'); return false; }
    V.copy(o.position); const far = V.distanceTo(CAM.position) > maxD; V.project(CAM);
    const W = root.clientWidth, H = root.clientHeight, x = (V.x + 1) / 2 * W, y = (1 - V.y) / 2 * H;
    const bw = pin === pPo ? 150 : 38, bh = (pin === pPo ? 48 : 38) + 14, bx = x - bw / 2, by = y - bh, hit = HR.some(r => bx < r.right + 6 && bx + bw > r.left - 6 && by < r.bottom + 6 && y > r.top - 6);   // never on top of the HUD
    if (far || hit || V.z > 1 || V.z < -1 || x < -40 || x > W + 40 || y < 20 || y > H + 10) { pin.classList.remove('on'); return false; }
    pin.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; pin.classList.add('on'); return true; };
  window.__czPins = () => { const B = BLD; if (!B || !B.near) { pPo.classList.remove('on'); pTg.classList.remove('on'); return; }
    place(pPo, B.pbar, 90); if (place(pTg, B.mk, 60)) { const k = B.carry ? 'lay' : 'brick'; if (k !== tgK) { tgK = k; q(pTg, '.bub').innerHTML = ic(k); } } };
  // juice: coins fly from the big button into the coin pill, then it counts up
  const fly = document.createElement('div'); fly.id = 'czFly'; root.appendChild(fly); const actEl = $('czAct'), nEl = q(purse, '.n');
  let shown = null, lastN = null, lastAct = '', shT = 0, pendT = false, pendTo = 0, runId = 0;
  function countTo(to) { const from = shown == null ? to : +String(nEl.textContent).replace(/[^0-9]/g, '') || shown, id = ++runId; shown = to; if (from === to || RM) { nEl.textContent = Number(to).toLocaleString('en-IN'); return; }   // 8 Dec: a newer count stops the older one, and the last frame is always the exact number
    const t0 = performance.now(), run = now => { if (id !== runId) return; const k = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - k, 3); nEl.textContent = (k < 1 ? Math.round(from + (to - from) * e) : to).toLocaleString('en-IN'); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }
  function flyCoins(n) { if (RM) return; const a = actEl.getBoundingClientRect(), t = $('czCoinI').getBoundingClientRect(), R = root.getBoundingClientRect(); if (!a.width) return;
    const x0 = a.left + a.width / 2 - R.left, y0 = a.top + a.height / 2 - R.top, x1 = t.left + t.width / 2 - R.left, y1 = t.top + t.height / 2 - R.top;
    for (let i = 0; i < Math.min(8, Math.max(3, n)); i++) { const c = document.createElement('i'); c.textContent = '🪙'; fly.appendChild(c); const dx = (Math.random() - 0.5) * 90, dy = -40 - Math.random() * 60;
      c.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x0 + dx}px,${y0 + dy}px) scale(1.1)`, opacity: 1, offset: 0.3 }, { transform: `translate(${x1}px,${y1}px) scale(.7)`, opacity: 1 }],
        { duration: 650 + i * 70, easing: 'cubic-bezier(.5,0,.6,1)', delay: i * 40 }).onfinish = () => c.remove(); setTimeout(() => c.remove(), 3000); } }
  let misK = '';
  function tick() { const se = SESS(), nm = se ? String(se.user) : '', B = BLD;
    hudRects();
    if (TE.d !== day()) TE = { d: day(), n: 0, last: CO.n };
    if (CO.today != null) TE.n = CO.today;   // 8 Dec (Dev): the server's (or this phone's) Vera earned today, so it always matches
    else if (CO.n != null) { if (TE.last != null && CO.n > TE.last) { TE.n += CO.n - TE.last; LS.set('vin_tearn', TE); } if (TE.last !== CO.n) { TE.last = CO.n; LS.set('vin_tearn', TE); } }
    const atWork = !!(B && B.near && Math.hypot(px - B.P.x, pz - B.P.z) < 60 && !driving);
    q(cit, '.lv').style.display = se ? '' : 'none';
    set(q(cit, 'b'), nm ? '@' + nm : 'Visitor'); set(q(cit, '.ro'), (atWork ? 'Builder · New City' : CZ.job && CZ.job.job === 'driver' ? 'Delivery Driver · ' + CZ.job.rank : (se ? 'Citizen' : 'Visitor') + ' · ' + ((CZ.day1 && CZ.day1.district && CZ.day1.district(px, pz)) || where || 'Vinland')) + (se ? '' : ' · tap to log in'));
    purse.hidden = !se || CO.n == null; if (!pendT) shT = TE.n; set(q(purse, 'small'), shT ? '+' + shT.toLocaleString('en-IN') + ' today' : '');   // 8 Dec (Dev): '+X today' changes in the same moment as the total
    if (CO.n != null) { if (lastN == null) { lastN = CO.n; countTo(CO.n); } else if (CO.n !== lastN) { const d = CO.n - lastN; lastN = CO.n; if (d > 0) { flyCoins(d); pendT = true; clearTimeout(pendTo); pendTo = setTimeout(() => { pendT = false; shT = TE.n; set(q(purse, 'small'), shT ? '+' + shT.toLocaleString('en-IN') + ' today' : ''); countTo(CO.n); purse.classList.remove('bump'); void purse.offsetWidth; purse.classList.add('bump'); }, 650); } else countTo(CO.n); } }
    todayEl.style.display = atWork ? 'none' : ''; mis.hidden = !atWork;
    const left = TD.list.filter(id => !TD.done.includes(id)).length; bd.hidden = !left || !atWork; bd.textContent = left;
    const ak = act[0] + act[1] + act[2]; if (ak !== lastAct) { lastAct = ak; if (act[0] !== 'none' && act[0] !== 'jump' && !RM) { actEl.classList.remove('pop'); void actEl.offsetWidth; actEl.classList.add('pop'); } }
    if (B) { const f = Math.min(1, B.laid / B.goal); wd(q(pPo, '.tb i'), f); set(q(pPo, '.pc'), Math.round(f * 100) + '%'); }
    let h = '';
    if (atWork) { const per = B.per, inWall = B.n % per, Tt = q(mis, '.t'), K = q(mis, '.k'), Bar = q(mis, '.bar i'); let k = 'brick';
      if (B.done) { k = 'done'; set(Tt, 'Post Office finished'); set(K, ''); wd(Bar, 1); h = 'The Post Office is finished!'; }
      else if (B.cap) { k = 'moon'; set(Tt, 'Full day done'); set(K, B.n + ' bricks'); wd(Bar, 1); h = 'Full day done. See you tomorrow!'; }
      else if (!B.carry || (B.carry < 3 && Math.hypot(px - B.pileW.x, pz - B.pileW.z) < 3.6)) { set(Tt, 'Pick up bricks'); set(K, B.carry + '/3'); wd(Bar, B.carry / 3);
        h = !se ? 'Log in to work as a builder.' : !B.carry ? 'Grab 3 bricks from the pile.' : 'Grab ' + (3 - B.carry) + ' more, or go to the wall.'; }
      else { k = 'lay'; set(Tt, 'Lay bricks'); set(K, inWall + '/' + per); wd(Bar, inWall / per); h = 'Lay them in the glowing spot.'; }
      if (k !== misK) { misK = k; q(mis, 'b .ic').innerHTML = I[k]; } }
    if (h) say(h); }
  setInterval(tick, 200); tick();
  CZ.hud2 = { proj: v => v.clone().project(CAM).toArray().map(n => +n.toFixed(2)), tick, TE: () => TE, emo: emoShow, zoom: z => { PT.zoom = z; }, say, tipOff, fly: flyCoins, people: () => [...[...placed].map(([sp, c]) => [sp.user, c]), ...walkersK.filter(w => w.c).map(w => [w.user, w.c])].map(([u, c]) => [u, +c.root.position.x.toFixed(1), +c.root.position.z.toFixed(1), Math.round(Math.hypot(c.root.position.x - px, c.root.position.z - pz))]).sort((a, b) => a[3] - b[3]).slice(0, 5), act: () => act.slice(0, 3), car: () => driveBtn.click(), sh: () => [sun.castShadow, R3.shadowMap.enabled, sun.shadow.mapSize.x, R3.getPixelRatio(), QCAP] };   // test hook
})();
// ---------- 8 Dec (Dev): MIRA, a character who talks to you (no more top bar) ----------
// TALK: big moments only (first arrival, a new feature, a promotion, end of Day 1). She slides in half-body from the left, the screen dims,
//   the HUD steps back, the bubble types out (max 2 short lines), "Tap to continue". You can't move while she talks; a tap anywhere goes on.
// HINT: tutorial steps and small tips. A small round face + one line at the bottom centre, between the stick and the buttons. Never blocks you;
//   fades after ~5 s. The world does the pointing (green circle, glow), so her line stays short.
// RESTING: a small round face under Today's tasks. A "!" when she has a new hint; tap her to hear the current hint again.
(() => {
  const css = document.createElement('style'); css.textContent = `
#czMiraR { all: unset; box-sizing: border-box; position: absolute; z-index: 4; left: calc(14px + var(--l)); top: 150px; width: 52px; height: 52px; border-radius: 50%; background: #cfe9e2; box-shadow: 0 4px 0 #9fcfc4, 0 0 0 3px var(--cz); cursor: pointer; zoom: var(--uiz, 1); }
#czMiraR img { width: 100%; height: 100%; border-radius: 50%; display: block; pointer-events: none; } #czMiraR:active { transform: translateY(3px); box-shadow: 0 1px 0 #9fcfc4, 0 0 0 3px var(--cz); }
#czMiraR .bd { position: absolute; right: -4px; top: -4px; width: 20px; height: 20px; border-radius: 50%; background: #e8645a; color: #fff; font: 800 13px/20px var(--FR); text-align: center; box-shadow: 0 0 0 2px var(--cz); animation: czBdg 1.2s ease-in-out infinite; } #czMiraR .bd[hidden] { display: none; }
@keyframes czBdg { 50% { transform: scale(1.18); } }
#cozy.talking #czMiraR, #cozy.hinting #czMiraR, #cozy.tasksopen #czMiraR, #cozy.editing #czMiraR, #cozy.cine #czMiraR { visibility: hidden; }
#czHint { position: absolute; z-index: 5; left: 50%; bottom: calc(22px + var(--b)); transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: calc((100vw - 420px) / var(--uiz, 1)); min-width: 0; pointer-events: none; zoom: var(--uiz, 1); transition: opacity .45s, transform .45s; font-family: var(--FR); }
#czHint.off { opacity: 0; transform: translate(-50%, 10px); } #czHint img { flex: none; width: 46px; height: 46px; border-radius: 50%; background: #cfe9e2; box-shadow: 0 3px 0 #9fcfc4, 0 0 0 3px var(--cz); }
#czHint p { position: relative; margin: 0; padding: 9px 14px; border-radius: 16px; background: var(--cz); box-shadow: 0 3px 0 var(--czE); color: var(--br); font: 600 16px/1.25 var(--FR); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (orientation: portrait) { #czHint { bottom: calc(160px + var(--b)); max-width: calc((100vw - 40px) / var(--uiz, 1)); } }
#cozy.talking #czHint, #cozy.editing #czHint { opacity: 0; }
#czTalk { position: absolute; inset: 0; z-index: 8; background: rgba(43,30,20,.32); cursor: pointer; animation: czTkIn .3s ease-out; font-family: var(--FR); -webkit-tap-highlight-color: transparent; } #czTalk[hidden] { display: none; }
@keyframes czTkIn { from { background: rgba(43,30,20,0); } }
#czTalk .mb { position: absolute; left: calc(-2% + var(--l)); bottom: 0; height: min(78vh, 420px); width: auto; filter: drop-shadow(0 8px 18px rgba(40,20,10,.35)); animation: czTkM .45s cubic-bezier(.2,.9,.3,1.1); pointer-events: none; }
@keyframes czTkM { from { transform: translateX(-70%); opacity: 0; } }
#czTalk .tb { position: absolute; left: calc(min(78vh, 420px) * 0.86 + var(--l)); bottom: calc(min(78vh, 420px) * 0.38); width: calc(min(340px, 100vw - min(78vh, 420px) * 0.86 - 30px) / var(--uiz, 1)); box-sizing: border-box; zoom: var(--uiz, 1); padding: 14px 20px 12px; border-radius: 22px; background: #fffaf0; box-shadow: 0 6px 0 #e6d5b8, 0 14px 30px rgba(40,20,10,.25); color: var(--br); animation: czTkB .35s .2s both; }
#czTalk .tb::before { content: ''; position: absolute; left: -10px; bottom: 22px; width: 22px; height: 22px; background: #fffaf0; transform: rotate(45deg); border-radius: 4px; }
@keyframes czTkB { from { opacity: 0; transform: translateY(10px) scale(.96); } }
#czTalk .tn { position: relative; display: block; font: 700 14px var(--FR); color: var(--tl); margin-bottom: 2px; } #czTalk .tt { position: relative; display: block; min-height: 2.5em; font: 600 19px/1.3 var(--FR); }
#czTalk .tc { position: relative; display: block; margin-top: 8px; text-align: right; font: 600 13.5px var(--FR); color: var(--br2); opacity: 0; transition: opacity .3s; } #czTalk.ready .tc { opacity: 1; animation: czTc 1.4s ease-in-out infinite; } @keyframes czTc { 50% { opacity: .45; } }
@media (orientation: portrait) { #czTalk .mb { height: min(46vh, 380px); } #czTalk .tb { left: 16px; right: 16px; bottom: calc(min(46vh, 380px) + 10px); max-width: none; } #czTalk .tb::before { left: 40px; bottom: -8px; } }
#cozy.talking :is(#czCit, #czMis, #czToday, #czPurse, #czMe, #czMap, #czAct, .rb, #czStick, #czMailB, #czEmoM, #czPins, #czTags) { opacity: .2 !important; transition: opacity .3s; pointer-events: none !important; }
/* 8 Dec (Dev: "everything is still too big on phones"): the HUD follows the one UI scale (--uiz, Settings → UI size); text set so it lands at 13–15 px */
#czCit, #czMis, #cozy #czToday, #czPurse, #cozy #czMe, #cozy #czAct, #cozy .rb, #czEmoM, #czMailB, #czTip, #czMap, #czFr { zoom: var(--uiz, 1); }
#czCit b { font-size: 17.5px !important; } #czCit .ro { font-size: 13.5px !important; } #czCit .av { width: 46px; height: 46px; }
#czMis b { font-size: 16.5px !important; } #cozy #czTodayH { font-size: 16.5px !important; } #cozy #czTodayH small { font-size: 14px !important; } #cozy #czTasks li { font-size: 15.5px !important; }
#czPurse { height: 42px !important; font-size: 19px !important; } #czCoinI { width: 34px !important; height: 34px !important; } #czPlus { width: 32px !important; height: 32px !important; }
#cozy .rb, #cozy #czMe { width: 52px !important; height: 52px !important; } #cozy #czAct b { font-size: 21px !important; } #cozy #czAct small { font-size: 13.5px !important; }
/* Jump is a smaller cream button; the big yellow one only appears when there is something to do */
#cozy #czAct.jump { width: 64px !important; height: 64px !important; border-radius: 50% !important; right: calc(34px + var(--r)) !important; bottom: calc(26px + var(--b)) !important; }
#cozy #czAct.jump #czActJ svg { width: 26px; height: 26px; }
/* 8 Dec (Dev): LAYOUT SYSTEM (vars from VUI.lay: --e edge 16, --g 8, --g2 16, --row 44, safe areas --sl/--st/--sr/--sb; --ev… unscaled) */
#czCit { left: calc(var(--e) + var(--sl)) !important; top: calc(var(--e) + var(--st)) !important; height: var(--row) !important; padding: 0 var(--g3) 0 var(--g1) !important; gap: var(--g) !important; }
#czCit .av { width: calc(var(--row) - var(--g)) !important; height: calc(var(--row) - var(--g)) !important; }
#czCit .lv { right: -5px !important; bottom: -5px !important; width: 18px !important; min-width: 18px !important; height: 18px !important; padding: 0 !important; border-radius: 50% !important; background: #2b9b86 !important; color: #fff !important; font: 700 11px/18px var(--FR) !important; text-align: center !important; box-shadow: 0 0 0 2px var(--cz, #fff8ec) !important; }   /* 9 Dec (Dev mockup): 18 px teal badge, 2 px cream ring */
#czCit .xpb { position: absolute; left: calc(var(--g1) + var(--row)); right: var(--g2); bottom: 5px; height: 4px; border-radius: 2px; background: #ecdcbf; overflow: hidden; pointer-events: none; }
#czCit .xpb i { display: block; height: 100%; width: 0; border-radius: 2px; background: #2b9b86; transition: width .6s ease; }   /* 9 Dec (Dev): the level bar inside the pill's bottom edge; the pill does not grow */
#czCit .tx { margin-top: -5px; } #czCit b { font-size: 16px !important; } #czCit .ro { font-size: 12.5px !important; line-height: 1.15 !important; }
#czMis, #cozy #czToday { left: calc(var(--e) + var(--sl)) !important; top: calc(var(--e) + var(--st) + var(--row) + var(--g)) !important; }
#czMap { right: calc(var(--e) + var(--sr)) !important; top: calc(var(--e) + var(--st)) !important; }
#cozy #czMe { right: calc(var(--e) + var(--sr) + 92px + var(--g)) !important; top: calc(var(--e) + var(--st)) !important; width: var(--row) !important; height: var(--row) !important; }
#czPurse { right: calc(var(--e) + var(--sr) + 92px + var(--g) + var(--row) + var(--g)) !important; top: calc(var(--e) + var(--st)) !important; height: var(--row) !important; padding: 0 var(--g1) !important; }
#czMailB { right: calc(var(--e) + var(--sr) + 92px + var(--g) - 6px) !important; top: calc(var(--e) + var(--st) - 6px) !important; }
#czStick { left: calc(var(--ev) + var(--l)) !important; bottom: calc(var(--ev) + var(--b)) !important; }
/* bottom right: the main button in the corner; sprint, car, emote, camera on an arc round it (radius 118, 30° apart, same size) */
#cozy #czAct { right: calc(var(--e) + var(--sr)) !important; bottom: calc(var(--e) + var(--sb)) !important; }
#cozy #czAct.jump { right: calc(var(--e) + var(--sr)) !important; bottom: calc(var(--e) + var(--sb)) !important; }
#czHint { bottom: calc(var(--e) + var(--sb)) !important; }
/* 8 Dec (Dev): THE MAIN BUTTON is one soft rounded pie: a quarter circle (top-left = one big curve), the other corners 18 px, 86 px at Medium,
   always yellow, always the same size and place. Jump state: just the jump icon. Action state: icon + label + subtitle, a soft glow and a pop. */
#cozy #czAct, #cozy #czAct.jump { right: calc(var(--e) + var(--sr)) !important; bottom: calc(var(--e) + var(--sb)) !important; width: var(--pie) !important; height: var(--pie) !important;
  border-radius: var(--pie) var(--rc) var(--rc) var(--rc) !important; background: #ffc23d !important; color: var(--ink) !important; box-shadow: 0 5px 0 #e0a21f !important; border: 0 !important; padding: 0 !important;
  display: block !important; transition: box-shadow .25s; -webkit-tap-highlight-color: transparent; }
#cozy #czAct.none { display: block !important; }   /* never disappears: with nothing to do it is the jump */
#cozy #czAct:active { transform: translateY(3px); box-shadow: 0 2px 0 #e0a21f !important; }
#cozy #czAct:not(.jump):not(.none) { box-shadow: 0 5px 0 #e0a21f, 0 0 0 5px rgba(255,194,61,.35), 0 0 22px 6px rgba(255,194,61,.65) !important; }
#cozy #czAct > * { position: absolute; left: 56%; transform: translateX(-50%); text-align: center; white-space: nowrap; pointer-events: none; }   /* toward the curved side, not in the corner */
#cozy #czActJ { display: none !important; top: 50%; transform: translate(-50%, -50%) !important; } #cozy #czAct.jump #czActJ, #cozy #czAct.none #czActJ { display: grid !important; place-items: center; } #cozy #czActJ svg { width: 30px !important; height: 30px !important; stroke-width: 2.4; }
#cozy #czActI { top: 26%; width: 24px; height: 24px; display: grid; place-items: center; } #cozy #czActI svg { width: 24px; height: 24px; stroke-width: 2.3; }
#cozy #czAct b { top: 52%; font: 700 15px/1 var(--FR) !important; } #cozy #czAct small { top: 71%; font: 600 11px/1 var(--FR) !important; opacity: .8; max-width: 76px !important; overflow: hidden; text-overflow: ellipsis; }
#cozy #czAct.jump b, #cozy #czAct.jump small, #cozy #czAct.jump #czActI, #cozy #czAct.none b, #cozy #czAct.none small, #cozy #czAct.none #czActI, #cozy #czAct kbd { display: none !important; }
#cozy #czAct.pop { animation: czPie .45s cubic-bezier(.3,1.6,.5,1) !important; } @keyframes czPie { 0% { transform: scale(.86); } 100% { transform: scale(1); } }
/* the four small buttons on an even arc round the pie (placed by placeArc() below) */
#cozy .rb { width: var(--arcb) !important; height: var(--arcb) !important; border-radius: 50% !important; background: var(--cz) !important; box-shadow: 0 3px 0 var(--czE) !important; } #cozy .rb svg { width: 18px !important; height: 18px !important; }
#czMiraR { left: calc(var(--e) + var(--sl)); width: var(--row); height: var(--row); border: 3px solid var(--cz); box-shadow: 0 3px 0 #9fcfc4 !important; } #czHint img { box-shadow: 0 3px 0 #9fcfc4; border: 3px solid var(--cz); box-sizing: border-box; width: var(--row); height: var(--row); }
#czTalk .tb { width: max-content !important; max-width: calc(45vw / var(--uiz, 1)) !important; padding: var(--g2) !important; } #czTalk .tt { position: relative; min-height: 0 !important; } #czTalk .tt .gh { visibility: hidden; } #czTalk .tt .ty { position: absolute; left: 0; top: 0; right: 0; }
#czTalk .tc { margin-top: var(--g) !important; }
#czTalk.btns .tc { display: none; } #czTalk .tbx { position: relative; display: flex; flex-direction: column; gap: 10px; margin-top: 10px; } #czTalk .tbx .cp { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 12px; background: #f6ead3; font: 400 13px var(--FR); } #czTalk .tbx .cp strong { font-weight: 600; }
#czTalk .tbb { display: flex; align-items: center; gap: 14px; } #czTalk .tbb .go { height: 44px; padding: 0 22px; border: 0; border-radius: 22px; background: #2b9b86; box-shadow: 0 3px 0 #217a69; color: #fff; font: 600 15px var(--FR); cursor: pointer; } #czTalk.bdg .tn { display: inline-block; } #czTalk .tbg { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 10px; background: #ffc23d; color: #5a3e2b; font: 700 11px var(--FR); vertical-align: 2px; } #czTalk .tbg[hidden] { display: none; } #czTalk .tbb .yel { height: 44px; padding: 0 28px; border: 0; border-radius: 22px; background: #ffc23d; box-shadow: 0 3px 0 #e0a21f; color: #5a3e2b; font: 700 15px var(--FR); cursor: pointer; } #czTalk .tbb .nt { font: 400 13px var(--FR); color: #8a6d55; } #czTalk .tbb .lk { min-width: 44px; height: 44px; padding: 0 12px; border: 0; background: none; color: #8a6d55 !important; opacity: 1 !important; font: 500 14px var(--FR); text-decoration: underline; cursor: pointer; }
#czTalk .tc, #czTalk .sk { font-size: calc(13.5px / min(1, var(--uiz, 1))) !important; }   /* 8 Dec (Dev): at least 13 px on screen at every UI size (the bubble is zoomed with the UI) */
/* the hidden layout check: &grid */
#czLGrid { position: absolute; inset: 0; z-index: 9; pointer-events: none; } #czLGrid i { position: absolute; background: rgba(232,60,120,.5); } #czLGrid b { position: absolute; border: 1px dashed rgba(232,60,120,.9); }`; document.head.appendChild(css);
  const FACE = 'lobby/mira-face.png', BODY = 'lobby/mira.png';
  const rest = document.createElement('button'); rest.type = 'button'; rest.id = 'czMiraR'; rest.setAttribute('aria-label', 'Mira: hear the hint again'); rest.innerHTML = `<img src="${FACE}" alt=""><span class="bd" hidden>!</span>`; root.appendChild(rest);
  const hint = document.createElement('div'); hint.id = 'czHint'; hint.className = 'off'; hint.setAttribute('role', 'status'); hint.setAttribute('aria-live', 'polite'); hint.innerHTML = `<img src="${FACE}" alt="Mira"><p></p>`; root.appendChild(hint);
  const talk = document.createElement('div'); talk.id = 'czTalk'; talk.hidden = true; talk.setAttribute('role', 'dialog'); talk.setAttribute('aria-label', 'Mira'); talk.innerHTML = `<img class="mb" src="${BODY}" alt=""><div class="tb"><span class="tn">Mira</span><span class="tt"></span><span class="tc">Tap to continue</span></div>`; root.appendChild(talk);
  new Image().src = BODY;
  if (/[?&]grid\b/.test(location.search)) { const g = document.createElement('div'); g.id = 'czLGrid'; const E = d => `calc(var(--ev) + var(--${d}))`;
    g.innerHTML = `<i style="left:0;top:0;bottom:0;width:${E('l')}"></i><i style="right:0;top:0;bottom:0;width:${E('r')}"></i><i style="left:0;right:0;top:0;height:${E('t')}"></i><i style="left:0;right:0;bottom:0;height:${E('b')}"></i>`
      + `<b style="left:${E('l')};right:${E('r')};top:${E('t')};bottom:${E('b')};background:repeating-linear-gradient(transparent 0 calc(var(--gv) - 1px), rgba(60,120,232,.16) calc(var(--gv) - 1px) var(--gv))"></b><b style="left:${E('l')};right:${E('r')};top:${E('t')};height:var(--rowv);border-color:rgba(60,120,232,.9)"></b>`; root.appendChild(g); }
  const M = CZ.mira = { cur: '', fresh: false, on: false };
  let hT = 0;
  // where she rests: just under the tasks chip, whatever its height
  // 8 Dec (Dev): she always rests under the closed tasks chip, same left edge, one 8 px gap (scaled with the UI, never moved elsewhere). While the list is open she steps out.
  const place = () => { const a = [$('czJChip'), $('czMis'), $('czToday')].find(e => e && !e.hidden && e.offsetParent && getComputedStyle(e).display !== 'none'); if (!a) return;
    if (a.id === 'czToday' && !a.classList.contains('fold')) return; const R = root.getBoundingClientRect(), r = a.getBoundingClientRect(); if (!r.height) return;
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1, g = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gv')) || 8;
    rest.style.top = (r.bottom - R.top + g) / z + 'px'; };
  setInterval(place, 500); place();
  const badge = on => { M.fresh = on; rest.querySelector('.bd').hidden = !on; };
  let wasFold = null; const tEl = () => $('czToday');
  const hintOn = () => { if (!root.classList.contains('hinting')) { const t = tEl(); wasFold = t ? t.classList.contains('fold') : null; } root.classList.add('hinting'); try { setFold(true); } catch (e) {} };   // 8 Dec (Dev): one voice at a time, the tasks fold to the chip and her face hides
  const hintOff = () => { hint.classList.add('off'); root.classList.remove('hinting'); wasFold = null; };   // the tasks stay closed (their default)
  M.hint = (t, keep) => { if (!t) return; M.cur = t; hint.querySelector('p').textContent = t; hint.classList.remove('off'); hintOn(); clearTimeout(hT); badge(false); hT = setTimeout(hintOff, keep ? 7000 : 5000); };
  M.later = t => { M.cur = t; badge(true); };   // a new hint waiting on her face
  M.clear = () => { M.cur = ''; badge(false); clearTimeout(hT); hintOff(); };
  rest.onclick = e => { e.stopPropagation(); if (M.cur) M.hint(M.cur, true); else M.hint('Hi! Your tasks for today are just above me.'); };
  // babble: soft little blips while the text types (only if sound is on)
  let ac = null; const blip = () => { try { if (window.CZ_SND === false || LS.get('vin_snd') === 0) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = ac || new AC(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(520 + Math.random() * 260, t); o.frequency.exponentialRampToValueAtTime(380 + Math.random() * 120, t + 0.06); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.08); } catch (e) {} };
  let lines = [], li = 0, typing = 0, full = '', done = null, holdT = 0;
  const hold = () => { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; PT.goal = null; if (M.on) holdT = requestAnimationFrame(hold); };   // you stand still while she talks
  function show() { const tt = talk.querySelector('.tt'); full = lines[li]; let n = 0; tt.innerHTML = '<span class="gh"></span><span class="ty"></span>'; tt.firstChild.textContent = full; const ty = tt.lastChild; talk.classList.remove('ready'); clearInterval(typing);   // the bubble is sized to the whole line at once, then it types
    typing = setInterval(() => { n++; ty.textContent = full.slice(0, n); if (n % 3 === 1 && full[n - 1] !== ' ') blip(); if (n >= full.length) { clearInterval(typing); typing = 0; talk.classList.add('ready'); } }, 32); }
  let skipCb = null;   // 8 Dec (Dev): a small "Skip tour" link under the first talk
  M.btnsHTML = (bs, note) => bs.map((b, i) => `<button type="button" data-i="${i}" class="${b.cls || (b.link ? 'lk' : 'go')}">${b.t}</button>`).join('') + (note ? `<span class="nt">${note}</span>` : '');   /* 9 Dec (STEP 5): yellow buttons and a small note (missions) */
  M.talk = (ls, cb, opt) => { lines = (Array.isArray(ls) ? ls : [ls]).filter(Boolean); if (!lines.length) { if (cb) cb(); return; } li = 0; done = cb || null; M.on = true; clearTimeout(hT); hintOff();
    { const tb = talk.querySelector('.tb'); let x = tb.querySelector('.tbx'); if (x) x.remove(); M.btns = opt && opt.btns || null; talk.classList.toggle('btns', !!M.btns);   // 9 Dec (STEP 4): a box and buttons under her line (Hired)
      if (opt && (opt.box || opt.btns)) { x = document.createElement('div'); x.className = 'tbx'; x.innerHTML = (opt.box || '') + (opt.btns ? '<div class="tbb">' + M.btnsHTML(opt.btns, opt.note) + '</div>' : ''); tb.appendChild(x); } }
    { let bg = talk.querySelector('.tbg'); if (opt && opt.badge) { if (!bg) { bg = document.createElement('span'); bg.className = 'tbg'; talk.querySelector('.tn').after(bg); } bg.textContent = opt.badge; bg.hidden = false; } else if (bg) bg.hidden = true; talk.classList.toggle('bdg', !!(opt && opt.badge)); }   /* 10 Dec (STEP 6): "DAY 4" next to her name */
    skipCb = opt && opt.skip || null; { let sk = talk.querySelector('.sk'); if (skipCb && !sk) { sk = document.createElement('button'); sk.type = 'button'; sk.className = 'sk'; sk.textContent = 'Skip tour'; talk.querySelector('.tb').appendChild(sk); } if (sk) sk.hidden = !skipCb; }
    talk.hidden = false; root.classList.add('talking'); const mb = talk.querySelector('.mb'); mb.style.animation = 'none'; void mb.offsetWidth; mb.style.animation = ''; hold(); setTimeout(show, 300); };
  talk.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation();
    if (skipCb && e.target.closest && e.target.closest('.sk')) { clearInterval(typing); typing = 0; M.on = false; cancelAnimationFrame(holdT); talk.hidden = true; root.classList.remove('talking'); const f = skipCb; skipCb = null; done = null; setTimeout(f, 50); return; }
    if (typing) { clearInterval(typing); typing = 0; talk.querySelector('.tt .ty').textContent = full; talk.classList.add('ready'); return; }
    if (M.btns && li >= lines.length - 1) { const bt = e.target.closest && e.target.closest('.tbb button'); if (!bt) return; const f = M.btns[+bt.dataset.i]; if (f && f.stay) { f.stay(talk.querySelector('.tbx')); return; }   /* 9 Dec (STEP 5): a button that changes the box and keeps her talking (Open gift) */ M.btns = null; M.on = false; cancelAnimationFrame(holdT); talk.hidden = true; root.classList.remove('talking'); done = null; if (f && f.cb) setTimeout(f.cb, 120); return; }   // with buttons: only a button closes it
    if (++li < lines.length) { show(); return; } M.on = false; cancelAnimationFrame(holdT); talk.hidden = true; root.classList.remove('talking'); const d = done; done = null; if (d) setTimeout(d, 150); });
  ['click', 'pointerup'].forEach(t => talk.addEventListener(t, e => e.stopPropagation()));
  // 8 Dec (Dev): sprint, car, emote, camera sit on an even arc round the pie's visual centre, 180° (left) to 270° (top), 30° apart.
  // Worked out here from the layout numbers, so they never move when the pie's label changes. All in real px, then / zoom for CSS.
  const placeArc = () => { const cs = getComputedStyle(document.documentElement), v = parseFloat(cs.getPropertyValue('--uik')) || 1, z = parseFloat(cs.getPropertyValue('--uiz')) || 1, S = 86 * v, b = 38 * v, R = 92 * v, c = 0.424 * S;   // c: the pie's visual centre, from its right and bottom
    const P = (id, deg) => { const e = $(id); if (!e) return; const f = deg * Math.PI / 180, X = c - R * Math.cos(f), Y = c - R * Math.sin(f);
      e.style.setProperty('right', `calc(var(--e) + var(--sr) + ${((X - b / 2) / z).toFixed(1)}px)`, 'important'); e.style.setProperty('bottom', `calc(var(--e) + var(--sb) + ${((Y - b / 2) / z).toFixed(1)}px)`, 'important'); return [X, Y]; };
    const ids = ['czRun', 'czCarB', 'czEmo', 'czPhoto'].filter(id => id !== 'czCarB' || !driveBtn.hidden), st = 90 / (ids.length - 1);   /* 8 Dec (Dev): no car yet = 3 buttons, evenly spread */
    let t = null; ids.forEach((id, i) => { const r = P(id, 180 + i * st); if (id === 'czPhoto') t = r; });
    const m = $('czEmoM'); if (m && t) { m.style.setProperty('right', `calc(var(--e) + var(--sr))`, 'important'); m.style.setProperty('bottom', `calc(var(--e) + var(--sb) + ${((t[1] + b / 2 + 10 * v) / z).toFixed(1)}px)`, 'important'); } };
  CZ.placeArc = placeArc; placeArc(); setTimeout(placeArc, 0); addEventListener('vinui', () => setTimeout(placeArc, 0)); addEventListener('resize', () => setTimeout(placeArc, 50));
})();
// ---------- 6n. CITIZEN PANEL + BIG MAP + LOOKS (7 Dec, Dev: "bring the lobby into the game") ----------
// The panel is the lobby's own page (lobby-test/?panel=1) in a frame over the game: one set of tabs (Profile, My Look, Town, Mail, Wallet,
// Settings) that lays out tall in the lobby and wide here, same code and data. It is made the first time you open it and then kept, so closing is
// instant and reopening keeps everything (the game never reloads). While it is open the world sleeps: one dimmed picture of the last frame is
// drawn and nothing else, except in My Look, where your OWN character (the same model, the same renderer) stands on a rug in the hole the
// panel leaves for it, turns when you drag, and tries on things at once. Hats and extras: kenney/acc.js (shared with the lobby).
(() => {
  const css = document.createElement('style'); css.textContent = `
#czPan { position: fixed; inset: 0; z-index: 60; display: none; } #czPan.on { display: block; }
#czPan iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; color-scheme: normal; }
#czPan .wait { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 14px 22px; border-radius: 18px; background: #fff8ec; box-shadow: 0 4px 0 #e6d5b8; color: #5a3e2b; font: 600 15px 'Fredoka', 'Poppins', system-ui, sans-serif; }
#czPan.ready .wait { display: none; }
#cozy.panel > :not(canvas):not(#czPan) { visibility: hidden !important; }
#cozy.front > :not(canvas):not(#czPan) { visibility: hidden !important; }
#czMapBig { position: fixed; inset: 0; z-index: 55; display: none; background: rgba(43,36,32,.45); font-family: 'Fredoka', 'Poppins', system-ui, sans-serif; } #czMapBig.on { display: block; }
#czMapBig .fr { position: absolute; inset: calc(12px + var(--t, 0px)) calc(12px + var(--r, 0px)) calc(12px + var(--b, 0px)) calc(12px + var(--l, 0px)); border-radius: 26px; overflow: hidden; background: #dde6c4; box-shadow: 0 6px 0 #e6d5b8, 0 0 0 4px #fff8ec; touch-action: none; }
#czMapBig canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; }
#czMapBig .tb { position: absolute; left: 14px; top: 12px; display: flex; align-items: center; gap: 8px; z-index: 2; }
#czMapBig .s3 { all: unset; box-sizing: border-box; height: 48px; padding: 0 16px 0 12px; display: flex; align-items: center; gap: 8px; border-radius: 24px; background: var(--tl, #2e9c8a); box-shadow: inset 0 -4px 0 var(--tlD, #1f7466), 0 3px 0 #e6d5b8; color: #fff; font: 600 16px var(--FR, 'Fredoka'); cursor: pointer; white-space: nowrap; } #czMapBig .s3 svg { width: 22px; height: 22px; flex: none; }
#czMapBig .hd { position: static; padding: 8px 14px; border-radius: 16px; background: #fff8ec; box-shadow: 0 3px 0 #e6d5b8; color: #5a3e2b; font: 700 17px var(--FR, 'Fredoka'); } #czMapBig .hd small { display: block; font: 500 11.5px 'Fredoka', sans-serif; color: #9a7b5f; }
#czMapBig .x, #czMapBig .zb { position: absolute; width: 44px; height: 44px; border: 0; border-radius: 50%; background: #fff8ec; color: #5a3e2b; box-shadow: 0 3px 0 #e6d5b8; display: grid; place-items: center; cursor: pointer; }
#czMapBig .x { right: 12px; top: 12px; } #czMapBig .zb.in { right: 12px; bottom: 66px; } #czMapBig .zb.out { right: 12px; bottom: 14px; } #czMapBig svg { width: 22px; height: 22px; }
#czMapBig .pin { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); display: flex; align-items: center; gap: 5px; padding: 5px 10px 5px 6px; border: 0; border-radius: 99px; background: #fff8ec; box-shadow: 0 3px 0 #e6d5b8; color: #5a3e2b; font: 600 12px 'Fredoka', sans-serif; white-space: nowrap; cursor: pointer; }
#czMapBig .pin::after { content: ''; position: absolute; left: 50%; bottom: -7px; margin-left: -5px; border: 5px solid transparent; border-top-color: #fff8ec; border-bottom: 0; }
#czMapBig .pin i { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #2e9c8a; color: #fff; } #czMapBig .pin i svg { width: 13px; height: 13px; stroke-width: 2.4; }
#czMapBig .pin.home i { background: #FFC446; color: #2B2420; } #czMapBig .pin.site i { background: #c9744f; }
#czMapBig .pin:active { transform: translate(-50%, -100%) translateY(2px); box-shadow: 0 1px 0 #e6d5b8; }
#czMapBig .you { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; }
#czMapBig .you svg { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; filter: drop-shadow(0 2px 0 rgba(90,62,43,.4)); }
#czMailB { position: absolute; z-index: 5; top: calc(4px + var(--t)); right: calc(114px + var(--r)); min-width: 20px; height: 20px; box-sizing: border-box; padding: 0 5px; border: 0; border-radius: 10px; background: #e8645a; color: #fff; box-shadow: 0 0 0 2px #fff8ec; font: 600 11.5px/20px 'Fredoka', sans-serif; cursor: pointer; }
#czMailB[hidden] { display: none; } #cozy #czMap { cursor: pointer; }`; document.head.appendChild(css);
  const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const meU = () => { const s = SESS(); return s ? String(s.user).toLowerCase() : ''; };
  const savedLook = () => (meU() && window.VLOOKS && window.VLOOKS[meU()]) || {};
  // ---- your body: swap to another Kenney citizen in place (same bones, same animations, same object everywhere in the game) ----
  let meChar = MYCHAR; const sizeOf = {};
  async function swapMe(ch) { if (!CHAR_OK(ch) || ch === meChar) return; if (!lib[ch]) lib[ch] = await loadGLB(`kenney/chars/${ch}.gltf.json`).catch(() => null); if (!lib[ch] || PAN.want !== ch) return;
    const r = me.root, bones = {}, inv = {}; r.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const old = r.children.filter(o => o.isSkinnedMesh); old.forEach(o => o.skeleton.bones.forEach((b, i) => { inv[b.name] = o.skeleton.boneInverses[i]; }));
    const bm = old[0] ? old[0].bindMatrix.clone() : new T.Matrix4(); old.forEach(o => r.remove(o));
    lib[ch].scene.traverse(o => { if (!o.isSkinnedMesh) return; const m = new T.SkinnedMesh(o.geometry, cmat); m.frustumCulled = false; m.castShadow = true; r.add(m);
      const bs = o.skeleton.bones.map(b => bones[b.name]), sk = new T.Skeleton(bs, o.skeleton.bones.map(b => (inv[b.name] || new T.Matrix4()).clone())); m.bind(sk, bm); });
    if (!sizeOf[ch]) { if (!sizeOfDonor[ch]) { const t = makeCitizen(ch, false); S3.remove(t.root); } sizeOf[ch] = sizeOfDonor[ch]; }
    if (sizeOf[ch]) r.scale.setScalar(2.15 / sizeOf[ch] * (1 + (1 - LOOK.head) * 0.35)); meChar = CZ.meChar = ch; if (CZ.reLook) CZ.reLook();
    if (window.VinAcc && PAN.look) VinAcc.apply(r, PAN.look, accMat); if (window.VEMO) window.VEMO.special(me, (PAN.look || savedLook()).special); PAN.dirty = true;
    const av = document.querySelector('#czCit .av img'); if (av) av.src = `kenney/chars/thumbs/${ch}.png`; }
  function wearOnMe(l) { PAN.look = l; if (CHAR_OK(l.char) && l.char !== meChar) { PAN.want = l.char; swapMe(l.char); } else if (window.VinAcc) VinAcc.apply(me.root, l, accMat); if (window.VEMO) window.VEMO.special(me, l.special); PAN.dirty = true; }
  // ---- the panel ----
  const PAN = CZ.pan = { on: false, tab: 'profile', last: 'town', ready: false, stage: null, rot: 0.45, dirty: false, look: null, want: '' };
  const host = document.createElement('div'); host.id = 'czPan'; host.innerHTML = '<div class="wait">Opening…</div>'; root.appendChild(host); let fr = null;
  const rt = new T.WebGLRenderTarget(4, 4); rt.texture.encoding = T.sRGBEncoding;
  const QS = new T.Scene(), QC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), QM = new T.MeshBasicMaterial({ map: rt.texture, color: new T.Color(0.42, 0.4, 0.38), fog: false, toneMapped: false, depthTest: false, depthWrite: false });
  QS.add(new T.Mesh(new T.PlaneGeometry(2, 2), QM));
  const LSC = new T.Scene(), LCAM = new T.PerspectiveCamera(26, 1, 0.1, 60); LSC.add(new T.HemisphereLight(lin('#fff6e8'), lin('#8a7a60'), 1.0)); { const d = new T.DirectionalLight(lin('#ffe8c8'), 0.9); d.position.set(2, 5, 6); LSC.add(d); }
  const rug = new T.Mesh(new T.CircleGeometry(1.35, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: lin('#f3c9c3'), fog: false })); rug.position.y = 0.005; LSC.add(rug);
  const keep = { par: null, pos: new T.Vector3(), rot: 0, vis: true, cur: '' };
  function stageIn() { if (keep.par) return; keep.par = me.root.parent; keep.pos.copy(me.root.position); keep.rot = me.root.rotation.y; keep.vis = me.root.visible; keep.cur = me.cur;
    LSC.add(me.root); me.root.position.set(0, 0, 0); me.root.visible = true; me.root.rotation.y = PAN.rot; me.play('idle'); }
  function stageOut() { if (!keep.par) return; keep.par.add(me.root); me.root.position.copy(keep.pos); me.root.rotation.y = keep.rot; me.root.visible = keep.vis; keep.par = null; if (keep.cur) me.play(keep.cur); }
  const SZ = new T.Vector2(), CC0 = new T.Color(), STG = new T.Color('#efe4d0');   // clear colour is not encoded in r128: plain sRGB
  function snap() { R3.getDrawingBufferSize(SZ); rt.setSize(SZ.x, SZ.y); const pr = R3.getRenderTarget(); R3.setRenderTarget(rt); if (CZ.lobby && CZ.lobby.on) CZ.lobby.draw(rt); else R3.render(S3, CAM); R3.setRenderTarget(pr); }
  PAN.frame = dt => { if (!PAN.dirty && !PAN.stage) return; PAN.dirty = false; R3.getSize(SZ); const ac = R3.autoClear;
    R3.setRenderTarget(null); R3.setScissorTest(false); R3.setViewport(0, 0, SZ.x, SZ.y); R3.autoClear = true; R3.render(QS, QC);
    const s = PAN.stage; if (s && keep.par) { me.step(dt); me.root.rotation.y = PAN.rot; const y = SZ.y - s.y - s.h; R3.setViewport(s.x, y, s.w, s.h); R3.setScissor(s.x, y, s.w, s.h); R3.setScissorTest(true);
      LCAM.aspect = s.w / s.h; const fit = Math.max(4.2, 4.2 * 0.78 / Math.min(0.78, LCAM.aspect)); LCAM.position.set(0, 1.6, fit * 2.3); LCAM.lookAt(0, 1.05, 0); LCAM.updateProjectionMatrix();
      R3.getClearColor(CC0); const ca = R3.getClearAlpha(); R3.setClearColor(STG, 1); R3.clear(true, true, false); R3.setClearColor(CC0, ca); R3.autoClear = false; R3.render(LSC, LCAM); R3.setScissorTest(false); R3.setViewport(0, 0, SZ.x, SZ.y); }
    R3.autoClear = ac; };
  const post = m => { try { fr && fr.contentWindow && fr.contentWindow.postMessage(Object.assign({ vin: 1 }, m), location.origin); } catch (e) {} };
  const ctx = () => ({ coins: CO.n, today: CZ.hud2 ? CZ.hud2.TE().n : 0, char: meChar, look: savedLook(), set: { snd: SFX.on(), amb: CZ.amb !== false, gfx: LS.get('vin_gfx') || 'auto', dn: LS.get('vin_dn') === 'night' ? 'night' : 'day', ui: window.VUI ? VUI.size : 'medium', tag: (savedLook().tag === 'hide') || LS.get('vin_hidetag') === 1 }, home: !!meHome });
  function open(tab, solo) { if (PAN.on) { post({ t: 'tab', tab }); lbMode(tab); return; } PAN.solo = !!solo && LB.on; lbMode(tab); tab = tab || PAN.last; PAN.tab = tab; if (tab !== 'look' && tab !== 'profile') PAN.last = tab;
    for (const k in keys) keys[k] = false; joy.x = joy.y = 0; PT.goal = null; if (driving) { /* the car waits where it is */ }
    if (!PAN.solo) try { snap(); } catch (e) {} PAN.on = true; PAN.dirty = true; root.classList.add('panel'); host.classList.add('on');
    if (!fr) { fr = document.createElement('iframe'); fr.title = 'Citizen panel'; fr.allow = 'clipboard-write; web-share'; fr.src = '/lobby-test/?panel=1#' + tab; host.appendChild(fr); } else if (PAN.ready) post({ t: 'open', tab, ctx: ctx(), solo: PAN.solo }); }
  function close() { if (!PAN.on) return; post({ t: 'closed' }); PAN.on = false; if (PAN.solo) { PAN.solo = false; lbMode(null); } PAN.stage = null; stageOut(); const sv = savedLook(); if (PAN.look) { wearOnMe(Object.assign({}, sv, { char: sv.char || localCharOr() })); PAN.look = null; }
    host.classList.remove('on'); root.classList.remove('panel'); R3.setScissorTest(false); R3.getSize(SZ); R3.setViewport(0, 0, SZ.x, SZ.y); clock.getDelta(); }
  function lbMode(tab) { const L = CZ.lobby; if (!L || !L.on) return; if (!PAN.solo || !tab) { L.mode = ''; if (L.at0) { L.at = L.at0; L.at0 = ''; } return; }
    if (!L.at0) L.at0 = L.at; L.mode = ''; L.at = 'left'; }   // 8 Dec (Dev): every lobby screen is a card on the right, you stay on the rug on the left   // Look: you on the left, live; the other screens: the room, softly blurred
  const localCharOr = () => { try { const c = localStorage.getItem('vin_char'); return CHAR_OK(c) ? c : meChar; } catch (e) { return meChar; } };
  PAN.open = open; PAN.close = close;
  PAN.preload = () => { if (fr) return; fr = document.createElement('iframe'); fr.title = 'Citizen panel'; fr.allow = 'clipboard-write; web-share'; fr.src = '/lobby-test/?panel=1#town'; host.appendChild(fr); };   // 8 Dec: made quietly in the lobby, so the screens open at once
  addEventListener('message', e => { if (e.origin !== location.origin || !fr || e.source !== fr.contentWindow) return; const m = e.data || {}; if (!m.vin) return;
    if (m.t === 'ready') { PAN.ready = true; host.classList.add('ready'); if (PAN.on) post({ t: 'open', tab: PAN.tab, ctx: ctx(), solo: PAN.solo }); }
    else if (m.t === 'close') close();
    else if (m.t === 'tab') { PAN.tab = m.tab; lbMode(m.tab); if (m.tab !== 'look' && m.tab !== 'profile') PAN.last = m.tab; }
    else if (m.t === 'stage') { PAN.stage = m.r ? { x: Math.round(m.r[0]), y: Math.round(m.r[1]), w: Math.max(1, Math.round(m.r[2])), h: Math.max(1, Math.round(m.r[3])) } : null; if (PAN.stage) stageIn(); else stageOut(); PAN.dirty = true; }
    else if (m.t === 'rot') { PAN.rot += +m.d || 0; }
    else if (m.t === 'preview') wearOnMe(m.look || {});
    else if (m.t === 'saved') { const u = meU(); if (u) { window.VLOOKS = window.VLOOKS || {}; window.VLOOKS[u] = Object.assign({}, window.VLOOKS[u] || {}, m.look); } try { if (CHAR_OK(m.look.char)) localStorage.setItem('vin_char', m.look.char); } catch (er) {} PAN.look = null; wearOnMe(Object.assign({}, m.look)); PAN.look = null; if (m.look.car) lookApply(m.look, 'car'); }
    else if (m.t === 'home') { close(); if (meHome) { if (CZ.day1) CZ.day1.trip({ home: true }); else busTo(meHome.x, meHome.z + 9, 'Welcome home, @' + meHome.user); } }
    else if (m.t === 'map') { close(); BIG.open(); }
    else if (m.t === 'week') { close(); if (CZ.week) setTimeout(() => CZ.week.strip(), 350); }
    else if (m.t === 'passport') { close(); if (CZ.shopv) setTimeout(() => CZ.shopv.passport(0), 350); }   /* 10 Dec (STEP 7) */
    else if (m.t === 'shops') { if (CZ.shopv) CZ.shopv.load(); }
    else if (m.t === 'emote') { if (window.VEMO) window.VEMO.play(me, m.e); PAN.dirty = true; }   /* 10 Dec (STEP 8): try an emote in the Vera shop */
    else if (m.t === 'shot') { const d = m.want ? (CZ.shot ? CZ.shot() : null) : null; post({ t: 'shot', d, meta: CZ.shotMeta ? CZ.shotMeta() : null }); }   // PRE-BETA Part 2: feedback screenshot + where you are
    else if (m.t === 'unblocked') { if (CZ.hid) CZ.hid.delete(String(m.u || '').toLowerCase()); if (CZ.shopv && CZ.shopv.reload) CZ.shopv.reload(); }
    else if (m.t === 'missions') { close(); if (CZ.dm && CZ.dm.open) setTimeout(() => CZ.dm.open(), 350); }
    else if (m.t === 'owned') { if (CZ.store) CZ.store.owned(m.owned || []); }   /* a shop was renamed: new signs */   /* 10 Dec (STEP 6): "Your first week" row on the profile card */
    else if (m.t === 'bus') { close(); if (CZ.day1) CZ.day1.openCard(null); else openMenu(false); }
    else if (m.t === 'menu') { close(); openMenu(true); }
    else if (m.t === 'coins') { if (m.n != null) try { coinShow(m.n); } catch (er) { CO.n = m.n; } }
    else if (m.t === 'set') setting(m.k, m.v, true);
    else if (m.t === 'mail') { mailN = +m.n || 0; mailB.hidden = !mailN; mailB.textContent = mailN; }
    else if (m.t === 'logout') { try { localStorage.removeItem('vin_session'); } catch (er) {} location.reload(); } });
  addEventListener('keydown', e => { if (PAN.on && e.key === 'Escape') close(); if (BIG.on && e.key === 'Escape') BIG.close(); }, true);
  // ---- settings (also used at start from what this phone saved) ----
  function gfx(v) { CZ.gfxLock = v !== 'auto'; if (v === 'auto') return; QCAP = v === 'low' ? 1 : v === 'med' ? 1.5 : 2; fitR3();
    if (!gfx.fog) gfx.fog = [S3.fog.near, S3.fog.far, CAM.far]; const kd = v === 'low' ? 0.65 : 1, ff = Math.min(gfx.fog[1], VIEW * kd + 12);   // less to draw: fog and the camera's far edge come in
    S3.fog.near = Math.min(gfx.fog[0], ff * 0.6); S3.fog.far = v === 'low' ? ff : gfx.fog[1]; CAM.far = v === 'low' ? ff + 15 : gfx.fog[2]; CAM.updateProjectionMatrix();
    const sh = v !== 'low'; sun.castShadow = sh; me.root.traverse(o => { if (o.userData.blob) o.visible = !sh; }); const ms = v === 'high' && !PH ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } }
  function setting(k, v, user) { if (k === 'ui') { if (window.VUI) VUI.set(v); } else if (k === 'dn') CZ.dn(v); else if (k === 'snd') SFX.set(!!v); else if (k === 'amb') { CZ.amb = !!v; LS.set('vin_amb', v ? 1 : 0); } else if (k === 'gfx') { LS.set('vin_gfx', v); gfx(v); } else if (k === 'tag') { LS.set('vin_hidetag', v ? 1 : 0); const u = meU(); if (u && window.VLOOKS) { window.VLOOKS[u] = Object.assign({}, window.VLOOKS[u] || {}, { tag: v ? 'hide' : '' }); } } }
  if (LS.get('vin_amb') === 0) CZ.amb = false; if (LS.get('vin_gfx') && LS.get('vin_gfx') !== 'auto') gfx(LS.get('vin_gfx'));
  // ---- the ways in: profile card → Profile, coins → Wallet, menu → Town (or the last tab), mail badge → Mail, minimap → the big map ----
  $('czCit').onclick = () => { try { CZ.day1 && CZ.day1.menuTab && CZ.day1.menuTab(); } catch (e) {} open('profile'); }; $('czPlus').onclick = e => { e.stopPropagation(); open('wallet'); }; $('czPurse').onclick = () => open('wallet'); $('czPurse').style.cursor = 'pointer';
  $('czMe').onclick = () => open((CZ.day1 && CZ.day1.menuTab && CZ.day1.menuTab()) || PAN.last);   /* 8 Dec: on Day 1's way home the menu opens on your profile (My home is there) */ coinEl.onclick = () => open('wallet');
  const mailB = document.createElement('button'); mailB.id = 'czMailB'; mailB.type = 'button'; mailB.hidden = true; mailB.setAttribute('aria-label', 'New mail'); root.appendChild(mailB); let mailN = 0;
  mailB.onclick = e => { e.stopPropagation(); open('mail'); };
  { const se = csess(); if (se) setTimeout(() => capi({ action: 'ask_mine', token: se.token }).then(r => { const n = r && r.ok ? (r.unseen || (r.asks || []).filter(a => a.reply && !a.seen).length || 0) : 0; mailN = n; mailB.hidden = !n; mailB.textContent = n; }).catch(() => {}), 4000); }
  // ---- my hats and extras, as soon as both the shared file and my saved look are here ----
  function myDress() { const j = CZ.job && CZ.job.job, l = Object.assign({}, savedLook(), j ? { job: j } : {}); if (window.VinAcc && (l.hat || l.acc || l.job)) VinAcc.apply(me.root, l, accMat); if (window.VEMO) window.VEMO.special(me, l.special); }
  CZ.myDress = () => { try { myDress(); } catch (e) {} };
  if (!window.VinAcc) { const sc = document.createElement('script'); sc.src = 'kenney/acc.js?v=9decb'; sc.onload = () => { myDress(); refreshPeople(); }; document.head.appendChild(sc); } else myDress();
  { let tries = 0; const iv = setInterval(() => { if (++tries > 30) clearInterval(iv); const u = meU(); if (u && window.VLOOKS && window.VLOOKS[u]) { clearInterval(iv); myDress(); refreshPeople(); } }, 2000); }
  // ---- the big map: the same drawing as the minimap, north up, drag to move, pinch or scroll to zoom, bus stops to tap ----
  const BIG = CZ.big = { on: false, x: 0, z: 0, R: 260 };
  const big = document.createElement('div'); big.id = 'czMapBig'; big.innerHTML = `<div class="fr"><canvas></canvas><div class="pins"></div><div class="you">${VI.raw.you}</div>
    <div class="tb"><div class="hd">Map of Vinland<small>Tap a stop to take the free bus</small></div><button class="s3" type="button">${SV(VI.map.cube)}See the 3D map</button></div><button class="x" type="button" aria-label="Close map">${SV(VI.map.close)}</button><button class="zb in" type="button" aria-label="Zoom in">${SV(VI.map.plus)}</button><button class="zb out" type="button" aria-label="Zoom out">${SV(VI.map.minus)}</button></div>`;
  root.appendChild(big); const bc = big.querySelector('canvas'), bg = bc.getContext('2d'), pinsEl = big.querySelector('.pins'), youEl = big.querySelector('.you'), BYAW = Math.PI;
  const busI = SV(VI.map.bus), homeI = SV(VI.map.home), siteI = SV(VI.map.site);
  function bigPins() { pinsEl.textContent = ''; const list = (meHome ? [{ t: 'My home', home: meHome, x: meHome.x, z: meHome.z, cls: 'home', ic: homeI }] : []).concat((CZ.day1 ? CZ.day1.stops : STOPS).map(s => Object.assign({ cls: '', ic: busI }, s)));
    if (BLD && !BLD.done) list.push({ t: 'Post Office site', x: BLD.P.x, z: BLD.P.z, cls: 'site', ic: siteI, go: () => BLD.go && BLD.go() });
    list.forEach(s => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pin ' + s.cls; b.innerHTML = `<i>${s.ic}</i><span class="pl">${s.t}</span>`; b.dataset.x = s.x; b.dataset.z = s.z; b.dataset.t = s.t;
      b.onclick = e => { e.stopPropagation(); if (b._grp) { BIG.x = b._grp[0]; BIG.z = b._grp[1]; BIG.R = Math.max(70, BIG.R * 0.45); bigDraw(); return; } BIG.close(); if (s.go) return s.go(); if (CZ.day1) return CZ.day1.trip(s.home ? { home: true } : s); if (s.home) return busTo(s.home.x, s.home.z + 9, 'Welcome home, @' + s.home.user); const p = s.place === "Citizens' Plaza" ? [0, 32] : s.raw ? [s.x, s.z] : roadNear(s.x, s.z); busTo(p[0], p[1], 'Free bus: ' + s.t); }; pinsEl.appendChild(b); }); }
  function bigDraw() { const r = bc.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W || !H) return;
    if (bc.width !== W || bc.height !== H) { bc.width = W; bc.height = H; } const Rw = BIG.R * (r.width / Math.min(r.width, r.height));
    const M = paintMap(bg, W, BIG.x, BIG.z, Rw, BYAW, H), sx = (x, z) => (M.a * x + M.c * z + M.e) / dpr, sy = (x, z) => (M.b * x + M.d * z + M.f) / dpr;
    const kept = [];   // 7 Dec (Dev): labels never overlap; pins that would sit on each other join into one ("Beach Resort +1"); tap it to zoom in there
    pinsEl.querySelectorAll('.pin').forEach(b => { const x = +b.dataset.x, z = +b.dataset.z, X = sx(x, z), Y = sy(x, z), off = X < -60 || Y < 10 || X > r.width + 60 || Y > r.height + 40; b._grp = null; b.querySelector('.pl').textContent = b.dataset.t;
      b.style.display = off ? 'none' : ''; if (off) return; b.style.left = X + 'px'; b.style.top = Y + 'px'; const w = b.offsetWidth + 8, h = b.offsetHeight + 10, box = [X - w / 2, Y - h, X + w / 2, Y];
      const hit = kept.find(k => box[0] < k.box[2] && box[2] > k.box[0] && box[1] < k.box[3] && box[3] > k.box[1]);
      if (hit) { b.style.display = 'none'; hit.n++; hit.sx += x; hit.sz += z; hit.b._grp = [hit.sx / (hit.n + 1), hit.sz / (hit.n + 1)]; hit.b.querySelector('.pl').textContent = hit.b.dataset.t + ' +' + hit.n; return; }
      kept.push({ b, box, n: 0, sx: x, sz: z }); });
    youEl.style.left = sx(px, pz) + 'px'; youEl.style.top = sy(px, pz) + 'px'; youEl.querySelector('svg').style.transform = `rotate(${((BYAW - yaw) * 180 / Math.PI).toFixed(1)}deg)`; }
  BIG.open = () => { BIG.on = true; BIG.x = px; BIG.z = pz; BIG.R = 260; for (const k in keys) keys[k] = false; joy.x = joy.y = 0; big.classList.add('on'); bigPins(); requestAnimationFrame(bigDraw); };
  BIG.close = () => { BIG.on = false; big.classList.remove('on'); };
  big.querySelector('.x').onclick = BIG.close; big.addEventListener('pointerdown', e => { if (e.target === big) BIG.close(); });
  const zoom = k => { BIG.R = Math.max(70, Math.min(1400, BIG.R * k)); bigDraw(); }; big.querySelector('.zb.in').onclick = () => zoom(0.7); big.querySelector('.zb.out').onclick = () => zoom(1.4);
  const ptr = new Map(); let pd = 0;
  bc.addEventListener('pointerdown', e => { bc.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pd = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  bc.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const r = bc.getBoundingClientRect(), k = (BIG.R * 2) / Math.min(r.width, r.height);
    if (ptr.size === 1) { const dx = e.clientX - p[0], dy = e.clientY - p[1]; const c = Math.cos(BYAW), s = Math.sin(BYAW); BIG.x += (dx * c - dy * s) * k * 1; BIG.z += (dx * s + dy * c) * k * 1; }
    ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) BIG.R = Math.max(70, Math.min(1400, BIG.R * pd / d)); pd = d; } bigDraw(); });
  ['pointerup', 'pointercancel'].forEach(ev => bc.addEventListener(ev, e => { ptr.delete(e.pointerId); pd = 0; }));
  bc.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  addEventListener('resize', () => { if (BIG.on) bigDraw(); });
  $('czMap').addEventListener('click', e => { e.stopPropagation(); BIG.open(); }); $('czMap').style.pointerEvents = 'auto'; $('czMapC').style.pointerEvents = 'auto';

  // 8 Dec (Dev: "a static lobby background, like PUBG and Fortnite"): THE LOBBY IS YOUR LIVING ROOM. A picture as the backdrop (cover, the rug kept in the middle),
  // you in 3D on the rug (idle, drag to turn, soft shadow, warm light from the window on the left). The world is not drawn here; PLAY walks you out to your gate.
  const LB = CZ.lobby = { wx: 0.1, arm: -0.3, on: false, src: '', tex: null, ok: false, rug: [0.5, 0.78], at: 'mid', rot: 0, out: 0, ox: 0, k: 1, ready: false };
  const LBQ = new T.Scene(), LBO = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), LBM = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false, depthTest: false, depthWrite: false });
  LBQ.add(new T.Mesh(new T.PlaneGeometry(2, 2), LBM));
  const LBX = new T.Scene(), LBC = new T.PerspectiveCamera(24, 0.75, 0.1, 60);
  LBX.add(new T.HemisphereLight(lin('#ffe9cf'), lin('#7a5236'), 0.7));   // soft warm fill
  { const k = new T.DirectionalLight(lin('#ffc98e'), 1.0); k.position.set(-5, 4, 2.5); LBX.add(k);   // warm key from the window side (left)
    const r = new T.DirectionalLight(lin('#ffd9a0'), 0.9); r.position.set(1.5, 4, -6); LBX.add(r); }   // the window behind you
  // you wear a lobby copy of the citizen material: warm tint + a rim of window light on the edges (hair, shoulders, arms)
  const LBMAT = (() => { const m = new T.MeshStandardMaterial({ map: cmat.map, skinning: true, roughness: 0.85, metalness: 0, color: new T.Color('#fff0dc') });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { vec3 nn = normalize(normal); float rim = 1.0 - clamp(abs(dot(nn, normalize(vViewPosition))), 0.0, 1.0); rim = pow(rim, 2.6) * (0.55 + 0.45 * clamp(nn.y + 0.35, 0.0, 1.0));
        gl_FragColor.rgb += vec3(1.0, 0.78, 0.48) * rim * 0.55; }`); }; return m; })();
  const lbDress = on => me.root.traverse(o => { if (o.isSkinnedMesh) { if (on && o.material !== LBMAT) { o.userData.m0 = o.material; o.material = LBMAT; } else if (!on && o.material === LBMAT) o.material = o.userData.m0 || cmat; } });
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(55,25,12,.78)'); gr.addColorStop(0.45, 'rgba(55,25,12,.5)'); gr.addColorStop(0.8, 'rgba(55,25,12,.12)'); gr.addColorStop(1, 'rgba(55,25,12,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const m = new T.Mesh(new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.position.y = 0.01; m.scale.z = 0.7; m.renderOrder = -1; return m; })();
  LBX.add(blob);
  const LBK = { par: null, pos: new T.Vector3(), rot: 0, vis: true };
  function lbIn() { if (me.root.parent === LBX || (PAN.stage && keep.par)) return; if (!LBK.par) { LBK.par = me.root.parent; LBK.pos.copy(me.root.position); LBK.rot = me.root.rotation.y; LBK.vis = me.root.visible; }
    LBX.add(me.root); me.root.position.set(LB.ox, 0, 0); me.root.visible = true; me.root.rotation.set(0, LB.rot, 0); }
  function lbOut() { if (!LBK.par) return; lbRest(); me.root.rotation.z = 0; if (keep.par === LBX) keep.par = LBK.par; lbDress(false); LBK.par.add(me.root); me.root.position.copy(LBK.pos); me.root.rotation.set(0, LBK.rot, 0); me.root.visible = LBK.vis; LBK.par = null; }
  // the room behind you is a little out of focus (drawn small, then stretched: soft on every phone)
  function lbLoad(src) { if (LB.src === src) return; LB.src = src; LB.ok = false; const im = new Image(); im.onload = () => { if (LB.src !== src) return;
      const W = im.width, H = im.height, sm = document.createElement('canvas'); sm.width = Math.round(W / 2.6); sm.height = Math.round(H / 2.6); const g0 = sm.getContext('2d'); g0.imageSmoothingQuality = 'high'; g0.drawImage(im, 0, 0, sm.width, sm.height);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(sm, 0, 0, W, H);
      const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; t.generateMipmaps = false; LB.tex = t; LB.iw = W; LB.ih = H; LBM.map = t; LBM.needsUpdate = true; LB.ok = true;
      const s2 = document.createElement('canvas'); s2.width = Math.round(W / 14); s2.height = Math.round(H / 14); s2.getContext('2d').drawImage(im, 0, 0, s2.width, s2.height); const c2 = document.createElement('canvas'); c2.width = Math.round(W / 2); c2.height = Math.round(H / 2); const g2 = c2.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(s2, 0, 0, c2.width, c2.height);
      const t2 = new T.CanvasTexture(c2); t2.encoding = T.sRGBEncoding; t2.minFilter = T.LinearFilter; t2.generateMipmaps = false; LB.tex2 = t2; }; im.src = src; }   // a much softer copy for the lobby's own screens
  LB.draw = target => { R3.getSize(SZ); const w = SZ.x, h = SZ.y, k = R3.getPixelRatio(), ac = R3.autoClear; let rx = 1, ry = 1, l0 = 0, t0 = 0;
    const vp = (x, y, a, b) => { if (target) { target.viewport.set(x * k, y * k, a * k, b * k); R3.setRenderTarget(target); } else R3.setViewport(x, y, a, b); };
    if (LB.tex) { const ia = LB.iw / LB.ih, sa = w / h; if (sa > ia) { ry = ia / sa; t0 = (1 - ry) * LB.rug[1]; } else { rx = sa / ia; l0 = (1 - rx) * LB.rug[0]; }   // like CSS cover + background-position at the rug
      LB.tex.repeat.set(rx, ry); LB.tex.offset.set(l0, 1 - t0 - ry); }
    const blur = LB.mode === 'blur' && LB.tex2; if (blur) { LB.tex2.repeat.copy(LB.tex.repeat); LB.tex2.offset.copy(LB.tex.offset); } if (LBM.map !== (blur ? LB.tex2 : LB.tex)) { LBM.map = blur ? LB.tex2 : LB.tex; LBM.needsUpdate = true; }
    R3.setScissorTest(false); vp(0, 0, w, h); R3.autoClear = true; R3.render(LBQ, LBO); R3.autoClear = false; if (blur) { R3.autoClear = ac; return; }
    const cx = (LB.rug[0] - l0) / rx * w - (LB.at === 'left' ? w * 0.14 : 0), cy = (LB.rug[1] - t0) / ry * h + h * 0.02, VH = h * 0.5 * LB.k, VW = 2 * Math.max(cx, w - cx) + 4;   // 8 Dec (Dev): ~33% of the screen tall, feet in the middle of the rug; the view spans the whole width (walking out is never cut)
    LBC.aspect = VW / VH; LBC.position.set(0, 1.35, 7.6); LBC.lookAt(0, 1.08, 0); LBC.updateProjectionMatrix(); TMPV.set(0, 0, 0).project(LBC); const fy = (TMPV.y + 1) / 2;
    LB.vpr = [cx - VW / 2, (h - cy) - fy * VH, VW, VH, h];   /* 8 Dec: where the room's 3D view is (the gift's tap area is worked out from it) */
    vp(cx - VW / 2, (h - cy) - fy * VH, VW, VH); R3.clearDepth(); R3.render(LBX, LBC); vp(0, 0, w, h); R3.autoClear = ac; };
  LB.scene = LBX; LB.cam = LBC;
  // 9 Dec (Dev: "the lobby lags so much"): the room redraws 15 times a second while you just stand there (breathing is slow),
  // 30 while something happens (a wave or stretch, a tap, walking out, the gift). On phones the room draws at 1x sharpness while it is up.
  LB.busyT = 0; LB.poke = () => { LB.busyT = performance.now() + 1500; }; addEventListener('pointerdown', () => { if (LB.on) LB.poke(); }, true);
  LB.gap = () => (LB.out || LBA.act || performance.now() < LB.busyT || (LB.onFrame && LB.anim)) ? 33 : 66;
  LB.pr = () => { if (!PH) return; const want = LB.on ? 1 : null; if (want && R3.getPixelRatio() !== 1) { LB.pr0 = LB.pr0 || R3.getPixelRatio(); R3.setPixelRatio(1); } else if (!want && LB.pr0) { R3.setPixelRatio(LB.pr0); LB.pr0 = 0; } };
  // a living idle (8 Dec, Dev): arms relaxed, breathing, weight shift, a look around now and then, every 10-15 s a little something (wave, stretch, nod); tap = wave
  const LBA = { t: 0, next: 6 + Math.random() * 4, act: '', at: 0, look: 0, lookT: 3, bones: null };
  const lbBones = () => { if (LBA.bones && LBA.bones.root === me.root) return LBA.bones; const b = { root: me.root }; me.root.traverse(o => { if (o.isBone) b[o.name] = o; }); return LBA.bones = b; };
  LB.dbg = () => { const B = lbBones(); return ['arm-left', 'arm-right', 'head', 'torso'].map(n => B[n] ? n + ':' + B[n].rotation.toArray().slice(0, 3).map(v => v.toFixed(2)).join('/') : n + ':none').join(' ') + ' act=' + LBA.act + ' cur=' + me.cur; };
  LB.act = a => { if (LB.out) return; LBA.act = a; LBA.at = 0; if (a === 'nod') me.once('emote-yes'); };
  const LBN = ['arm-left', 'arm-right', 'head', 'torso'];
  const lbSave = () => { const B = lbBones(); LBA.base = LBN.map(n => B[n] ? [B[n], B[n].rotation.clone(), B[n].scale.clone()] : null).filter(Boolean); };
  const lbRest = () => { if (LBA.base) LBA.base.forEach(([b, r, sc]) => { b.rotation.copy(r); b.scale.copy(sc); }); LBA.base = null; };   // undo last frame's touches before the clip plays on
  function lbLife(dt) { const B = lbBones(), t = LBA.t += dt; lbSave(); LBA.next -= dt; if (!LBA.act && LBA.next <= 0) { LBA.next = 10 + Math.random() * 5; LB.act(['wave', 'stretch', 'nod'][Math.floor(Math.random() * 3)]); }
    const ar = B['arm-right'], al = B['arm-left'], hd = B.head, to = B.torso;
    if (al) al.rotation.z += LB.arm; if (ar) ar.rotation.z -= LB.arm;   // arms relaxed down by the sides
    if (to) { to.scale.y *= 1 + 0.018 * Math.sin(t * 1.9); to.rotation.z += 0.025 * Math.sin(t * 0.55); }   // breathing, a slow weight shift
    me.root.rotation.z = 0.012 * Math.sin(t * 0.55);
    LBA.lookT -= dt; if (LBA.lookT <= 0) { LBA.lookT = 4 + Math.random() * 5; LBA.look = LBA.look ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.25); }
    LBA.hy = (LBA.hy || 0) + (LBA.look - (LBA.hy || 0)) * Math.min(1, dt * 3); if (hd) hd.rotation.y += LBA.hy;   // sometimes looks around
    if (LBA.act) { const a = LBA.at += dt, e = Math.min(1, a / 0.3) * Math.min(1, Math.max(0, (LBA.dur() - a) / 0.3));
      if (LBA.act === 'wave' && ar) { ar.rotation.z -= e * 2.05; ar.rotation.x += e * LB.wx; ar.rotation.z += e * 0.35 * Math.sin(a * 12); }
      else if (LBA.act === 'stretch') { if (ar) ar.rotation.z -= e * 2.5; if (al) al.rotation.z += e * 2.5; if (to) to.scale.y *= 1 + 0.05 * e; }
      if (a >= LBA.dur()) LBA.act = ''; } }
  LBA.dur = () => LBA.act === 'wave' ? 1.6 : LBA.act === 'stretch' ? 1.8 : 1.2;
  LB.frame = dt => { if (!LB.ok) return; LB.pr(); lbIn(); if (me.root.parent !== LBX) return; lbDress(true); lbRest(); me.step(dt);
    if (LB.out) { LB.out += dt; me.root.rotation.y += (Math.PI / 2 - me.root.rotation.y) * Math.min(1, dt * 8); if (LB.out > 0.2) { me.play('walk'); LB.ox += dt * 3.2; me.root.position.x = LB.ox; } }   // PLAY: you walk off to the right, out of the room
    else { me.root.rotation.y = LB.rot; if (me.cur !== 'idle' && !(me.busy > 0)) me.play('idle'); lbLife(dt); }
    blob.position.x = me.root.position.x; if (LB.onFrame) LB.onFrame(dt); LB.draw(null); };
  LB.set = (src, rug, at) => { lbLoad(src); if (rug) LB.rug = rug; LB.at = at || 'mid'; if (!LB.on) { LB.on = true; LB.out = 0; LB.ox = 0; LB.rot = 0.6; FC.on = false; } };
  LB.off = () => { if (!LB.on) return; LB.on = false; LB.pr(); LB.out = 0; LB.ox = 0; lbOut(); me.play('idle'); R3.setScissorTest(false); R3.getSize(SZ); R3.setViewport(0, 0, SZ.x, SZ.y); };
  // 7 Dec (Dev, "A, one page"): what the front screens (front.js) ask of the game
  const fhome = () => meHome ? { user: meHome.user, n: meHome.n, area: meHome.area || meHome.addr || '', x: meHome.x, z: meHome.z } : null;
  CZ.front = {
    hold: () => { root.classList.add('front'); for (const k in keys) keys[k] = false; joy.x = joy.y = 0; PT.goal = null; },
    login: () => { const se = SESS(); if (!se) return null; meName = String(se.user).toLowerCase(); LS.set('vin_me', meName); showMe(); if (meHome) { const h = meHome; let fx = Math.sin(h.ry || 0), fz = Math.cos(h.ry || 0), gx = h.x + fx * 11, gz = h.z + fz * 11;
        try { let br = 1e9; for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, cx = Math.sin(a), cz = Math.cos(a); for (let r = 6; r < Math.min(br, 34); r += 0.75) if (carOn(h.x + cx * r, h.z + cz * r)) { br = r; fx = cx; fz = cz; break; } }
          if (br < 34) { gx = h.x + fx * (br + 0.8); gz = h.z + fz * (br + 0.8); } } catch (e) {}   /* stand on the pavement between your home and its street (the nearest road), looking out over the road */
        const f = findFree(gx, gz); FC.fx = fx; FC.fz = fz;   /* out past your garden fence, onto the pavement */ if (driving) leaveCar(); if (sitting) standUp(); px = f[0]; pz = f[1]; footY = floorAt(px, pz, GND);
        stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); refreshPeople(); mapK = ''; yaw = Math.atan2(fx, fz) + Math.PI; WK.a = yaw; WK.v = 0; me.root.rotation.y = Math.atan2(fx, fz); visitedHome = true; } return fhome(); },
    cam: m => { const RZ = Math.max(0, footY - GND) + TER.hAt(px, pz), h = meHome, fx = FC.fx || 0, fz = FC.fz == null ? 1 : FC.fz, rx = fz, rz = -fx, face = Math.atan2(fx, fz); FC.on = true; const was = FC.mode; FC.mode = m;   // f: out of the front door, r: screen right
      const near = () => { const L = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const kq = kOf(Math.floor(px / TILE) + a, Math.floor(pz / TILE) + b), g = tiles.get(kq), nt = natTiles.get(kq); if (g) L.push(g); if (nt) L.push(nt); } for (const o of camBlockers(px, pz)) L.push(o); for (const o of S3.children) if (o.isInstancedMesh || (o.isGroup && o !== me.root && o.children.length < 400 && Math.hypot(o.position.x - px, o.position.z - pz) < 40)) L.push(o); return L; };
      const clear = (ux, uz, y, max) => { CCOL.o.set(px, 1.5 + RZ, pz); CCOL.d.set(ux * max, y - 1.5, uz * max); const Ln = CCOL.d.length(); CCOL.d.divideScalar(Ln); CCOL.rc.set(CCOL.o, CCOL.d); CCOL.rc.far = Ln; CCOL.rc.camera = CAM;
        const hit = CCOL.rc.intersectObjects(near(), true).find(x => x.object.visible && x.object !== me.root && !(x.object.material && x.object.material.opacity < 0.5) && x.distance > 0.7); return hit ? (hit.distance - 0.5) / Ln * max : max; };
      const view = (max, y) => { let best = null; for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) { const c = Math.cos(t), sn = Math.sin(t), ux = fx * c + rx * sn, uz = fz * c + rz * sn, d = clear(ux, uz, y, max); if (!best || d > best.d + 0.8) best = { d, ux, uz }; if (d >= max - 0.1) break; } return best; };   // the straightest clear view of you (a wall or a hedge in the way: turn a little)
      if (m === 'house' && h) { FC.pos.set(h.x + fx * 36 + rx * 12, 13, h.z + fz * 36 + rz * 12); FC.look.set(h.x, 3.5, h.z); }
      else if (m === 'pick' && h) { const v = view(4.8, 2.2), d = Math.max(2.8, v.d), qx = v.uz, qz = -v.ux; me.root.rotation.y = Math.atan2(v.ux, v.uz); FC.pos.set(px + v.ux * d, 2.25 + RZ, pz + v.uz * d); FC.look.set(px + qx * d * 0.52, 1.0 + RZ, pz + qz * d * 0.52); }   // Dev's mockup: you, big, on the left
      else if (m === 'home' && h) { const v = view(6.6, 2.1), d = Math.max(3, v.d); me.root.rotation.y = Math.atan2(v.ux, v.uz); FC.pos.set(px + v.ux * d, 2.1 + RZ, pz + v.uz * d); FC.look.set(px - v.ux * 3, 2.2 + RZ, pz - v.uz * 3); }
      else { FC.pos.set(px + 60, 70, pz + 150); FC.look.set(px, 0, pz); }
      if (!was) FC.snap = true; FC.moving = true; },
    screen: (x, y, z) => { const v = new T.Vector3(x, y + TER.hAt(x, z), z).project(CAM); return v.z > 1 ? null : [Math.round((v.x + 1) / 2 * innerWidth), Math.round((1 - v.y) / 2 * innerHeight)]; },
    char: c => { if (!CHAR_OK(c)) return; PAN.want = c; swapMe(c); },
    look: () => Object.assign({}, savedLook()),
    saved: l => { const u = meU(); if (u) { window.VLOOKS = window.VLOOKS || {}; window.VLOOKS[u] = Object.assign({}, window.VLOOKS[u] || {}, l); } },
    fc: () => ({ fx: FC.fx, fz: FC.fz, mode: FC.mode, pos: FC.pos.toArray().map(Math.round), at: [Math.round(px * 10) / 10, Math.round(pz * 10) / 10], cam: FC.cur.toArray().map(v => Math.round(v * 10) / 10), top: (hgt, k) => { FC.pos.set(px + 0.01, hgt, pz + 0.01); FC.look.set(px, 0, pz); FC.snap = true; if (k) me.root.scale.multiplyScalar(k); } }),   // test hook
    coins: () => CO.n, vote: () => CZ.vote || '', mail: () => mailN || 0, url: u => CZ.share.url(u),
    panel: (t, solo) => open(t, solo), pre: () => PAN.preload(), panOn: () => PAN.on,
    room: (src, rug, at) => { if (src) LB.set(src, rug, at); else LB.off(); }, roomOk: () => LB.on && LB.ok, turn: d => { LB.rot += d; }, leave: () => { LB.out = 0.001; LBA.act = ''; }, wave: () => LB.act('wave'), act: a => LB.act(a),
    hitMe: (x, y) => { if (!LB.on) return false; R3.getSize(SZ); const w = SZ.x, h = SZ.y, ia = (LB.iw || 1536) / (LB.ih || 688), sa = w / h; let rx = 1, ry = 1, l0 = 0, t0 = 0; if (sa > ia) { ry = ia / sa; t0 = (1 - ry) * LB.rug[1]; } else { rx = sa / ia; l0 = (1 - rx) * LB.rug[0]; }
      const cx = (LB.rug[0] - l0) / rx * w - (LB.at === 'left' ? w * 0.14 : 0), cy = (LB.rug[1] - t0) / ry * h; return Math.abs(x - cx) < h * 0.12 && y < cy + 10 && y > cy - h * 0.36; },
    release: newbie => { LB.off(); if (meHome) { const g = findFree(px + (meHome.x - px) * 0.55, pz + (meHome.z - pz) * 0.55); GD.gate = g; } qT0 = 0; qSlow = 0; first = true; FC.on = false; FC.mode = ''; root.classList.remove('front'); yaw = Math.atan2(FC.fx || 0, FC.fz == null ? 1 : FC.fz) + Math.PI; WK.a = yaw; me.root.rotation.y = yaw; clock.getDelta(); if (meHome && CZ.day1 && CZ.day1.arrive(newbie)) return; else if (meHome) setTimeout(() => toast('Welcome home, @' + meHome.user), 500); } };   /* 8 Dec (Dev): Day 1 with Mira (or the car reveal) replaces the old 3-step guide */
  CZ.pan.test = { open, close, big: BIG, swapMe: ch => { PAN.want = ch; return swapMe(ch); }, wear: wearOnMe };   // test hook
})();
// ---------- 8 Dec (Dev): DAY 1 WITH MIRA + ONE TRAVEL SYSTEM (one stop per district) ----------
// Travel: every district has one stop (a low-poly shelter merged into its map square). At a stop the big button says Travel;
//   Menu → Free bus shows the same list. "My home" lands you at your own gate, a district lands you at its stop. Same 0.36 s fade
//   every time (nothing is drawn while it is dark, and it only fades back in once the place is built). The first trip ever is a flyover.
// Day 1 (new players, no car yet): six tasks (+5 Vera each), Mira talks only at the big moments and hints by where you are;
//   yellow arrows on the ground for the current leg only, a green circle on targets, the button to use pulses. Skip tour any time.
(() => {
  const D1 = CZ.day1 = {}, TEST = /[?&]day1\b/.test(location.search), M = () => CZ.mira;
  const st = () => LS.get('vin_d1') || {}, sv = o => LS.set('vin_d1', Object.assign(st(), o));
  const css = document.createElement('style'); css.textContent = `
#czTrav { position: absolute; z-index: 6; right: calc(var(--e) + var(--sr)); top: calc(var(--e) + var(--st)); width: 296px; max-height: calc((100vh - 2 * var(--ev)) / var(--uiz, 1)); overflow: hidden; display: flex; flex-direction: column; box-sizing: border-box; zoom: var(--uiz, 1);
  padding: var(--g) var(--g2) var(--g2); border-radius: 22px; background: var(--cz, #fffaf0); box-shadow: 0 5px 0 var(--czE, #e6d5b8), 0 14px 30px rgba(40,20,10,.22); color: var(--br, #5a3a22); font-family: var(--FR, Fredoka, Poppins, system-ui, sans-serif); }
#czTrav[hidden] { display: none; }
#czTrav .czPin { flex: none; display: flex; flex-direction: column; margin-bottom: var(--g); } #czTrav .czTl:not(.czPin) { flex: 1 1 auto; min-height: 0; overflow-y: auto; outline: none; padding-bottom: 4px; overscroll-behavior: contain; }
#czTrav .czTl.czFadeB { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent); }   /* 8 Dec (Dev): the list scrolls inside the card, My home stays pinned, a soft fade says there is more */
#czTrav .th { display: flex; align-items: center; gap: var(--g); height: var(--row); margin-bottom: var(--g); } #czTrav .th b { font: 700 18px var(--FR, Fredoka, sans-serif); }
#czTrav .bk { all: unset; box-sizing: border-box; width: var(--row); height: var(--row); border-radius: 50%; display: grid; place-items: center; cursor: pointer; background: rgba(90,58,34,.08); } #czTrav .bk svg { width: 22px; height: 22px; }
.czTl { display: flex; flex-direction: column; gap: var(--g); }
.czTl button { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: var(--g3); height: 48px; padding: 0 var(--g2) 0 var(--g3); border-radius: 14px; background: #fff; box-shadow: 0 2px 0 rgba(90,58,34,.12); cursor: pointer; color: var(--br, #5a3a22); font: 600 15px var(--FR, Fredoka, sans-serif); white-space: nowrap; }
.czTl button i { flex: none; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #e7f3ef; color: #2b9b86; font-style: normal; } .czTl button i svg { width: 17px; height: 17px; }
.czTl button.me i { background: #fff0c9; color: #c98a1a; } .czTl button span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .czTl button small { font: 500 12px var(--FR, Fredoka, sans-serif); opacity: .65; }
.czTl button:active { transform: translateY(2px); box-shadow: none; } .czTl button[disabled] { opacity: .5; cursor: default; }
/* 9 Dec (Dev, STEP 3): free bus limits: trips chip, row labels, the "leave from bus stops" / "no more trips" box */
#czTrav .th b { white-space: nowrap; } #czTrav .czPin:has(+ .czTl[hidden]), #czTrav .czPin .czBx:last-child { margin-bottom: 0; } #czBus .czBx .go { background: #2b9b86 !important; color: #fff !important; box-shadow: 0 3px 0 #1f7666 !important; border-radius: 12px !important; min-height: 44px; } #czTrav .czTl[hidden] { display: none; } .czTl button span em { display: block; margin-top: 1px; font: 500 12px var(--FR, Fredoka, sans-serif); font-style: normal; opacity: .8; } #czTrav .czTl:not(.czPin) { scrollbar-width: none; } #czTrav .czTl::-webkit-scrollbar { display: none; }
#czTrav .th .ch { margin-left: auto; flex: none; height: 24px; line-height: 24px; padding: 0 10px; border-radius: 12px; background: #e3f1ec; color: #2b9b86; font: 600 12px var(--FR, Fredoka, sans-serif); white-space: nowrap; }
#czTrav .th .ch.out { background: #fbe3d6; color: #a4532a; }
.czTl button small.fr { color: #2b9b86; opacity: 1; font-weight: 600; } .czTl button small.tr { color: #b08a68; opacity: 1; }
.czTl button.lk { opacity: .55; } .czTl button.lk i { background: #efe6d6; color: #8a6f58; }
.czBx { flex: none; display: flex; flex-direction: column; gap: var(--g); margin-bottom: var(--g); padding: var(--g2); border-radius: 14px; background: #f6ead3; }
.czBx .r { display: flex; align-items: center; gap: var(--g2); } .czBx .r i { flex: none; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: #fff; color: #2b9b86; } .czBx .r i svg { width: 20px; height: 20px; }
.czBx b { display: block; font: 600 14px/1.25 var(--FR, Fredoka, sans-serif); } .czBx small { display: block; margin-top: 2px; font: 500 12px var(--FR, Fredoka, sans-serif); color: var(--br2, #8a6f58); }
.czBx .go { all: unset; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 8px; height: 44px; border-radius: 12px; background: #2b9b86; color: #fff; font: 700 15px var(--FR, Fredoka, sans-serif); cursor: pointer; box-shadow: 0 3px 0 #1f7666; }
.czBx .go svg { width: 20px; height: 20px; } .czBx .go:active { transform: translateY(2px); box-shadow: none; }
#czMenu #czBus { display: flex !important; flex-direction: column; gap: var(--g, 8px); }
@keyframes czGlw { 50% { box-shadow: 0 0 0 10px rgba(255,194,61,.45), 0 0 26px 10px rgba(255,194,61,.55); } }
#czStick.czGlow { opacity: 1 !important; animation: czGlw 1.3s ease-in-out infinite; }
@keyframes czPls { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.16); box-shadow: 0 0 0 6px rgba(255,194,61,.55), 0 0 18px 6px rgba(255,194,61,.6); } }
#cozy .czPulse { animation: czPls 1.1s ease-in-out infinite !important; z-index: 5; }
#czTags.glow div.npc { box-shadow: 0 0 0 2px #ffc23d, 0 0 14px 2px rgba(255,194,61,.85); transition: box-shadow .4s; }
#czTalk .sk { position: absolute; left: var(--g2, 16px); bottom: var(--g2, 16px); display: block; margin: 0; padding: 0; border: 0; background: none; font: 600 13px/1.25 var(--FR, Fredoka, sans-serif); color: #9a6b3f; text-decoration: underline; cursor: pointer; } #czTalk .sk[hidden] { display: none; } #czTalk .tb:has(.sk:not([hidden])) .tc { padding-left: calc(96px / min(1, var(--uiz, 1))); }
#czD1Pop { position: absolute; z-index: 9; pointer-events: none; font: 700 15px var(--FR, Fredoka, sans-serif); color: #8a5a12; background: #fff6d6; border-radius: 999px; padding: 2px 10px 2px 6px; display: flex; align-items: center; gap: 4px; box-shadow: 0 3px 0 rgba(0,0,0,.12); zoom: var(--uiz, 1); animation: czD1P 1.4s ease-out forwards; }
#czD1Pop img { width: 18px; height: 18px; } @keyframes czD1P { 0% { opacity: 0; transform: translateY(8px) scale(.7); } 20% { opacity: 1; transform: translateY(0) scale(1.08); } 75% { opacity: 1; transform: translateY(-6px); } 100% { opacity: 0; transform: translateY(-16px); } }
#cozy.cine.fly #czHint, #cozy.cine.fly #czCloud { visibility: visible !important; } #cozy.cine.fly #czHint { z-index: 8; } #cozy.cine.fly #czHint img { visibility: visible; }
#czCloud { position: absolute; inset: 0; z-index: 7; pointer-events: none; opacity: 0; transition: opacity .28s; background: radial-gradient(ellipse at 30% 40%, #fff 0 30%, rgba(255,255,255,.9) 45%, rgba(250,246,236,.95) 70%), #fbf6ec; } #czCloud.on { opacity: 1; }
#czCit .lv.pop { animation: czLvP .9s cubic-bezier(.3,1.6,.5,1); } @keyframes czLvP { 0% { transform: scale(1); } 40% { transform: scale(1.7); background: #ffc23d; } 100% { transform: scale(1); } }`;
  document.head.appendChild(css);
  const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICB = SV(VI.travel.bus), ICH = SV(VI.travel.home), ICK = SV(VI.travel.back);

  // ---- the stops: one per district (Dev, 8 Dec). Shelters face the road (ry: the open side's direction, 0 = +z).
  // Dev 8 Dec (approved as drawn, with one fix): the Plaza stop sits on the main road along the plaza's NORTH edge (z 184), not inside its square paths.
  const STP = D1.stops = [
    { id: 'plaza', t: "Citizens' Plaza", x: -12, z: 179.6, ry: 0, side: 'w' }, { id: 'sw', t: 'Suburb West', x: -628, z: 885, ry: 0, side: 'w' }, { id: 'se', t: 'Suburb East', x: 14, z: 885, ry: 0, side: 'w' },
    { id: 'garden', t: 'Garden District', x: -624, z: -122, ry: Math.PI, side: 'w' }, { id: 'river', t: 'Riverside', x: 562, z: -8, ry: -Math.PI / 2, side: 'e' }, { id: 'beach', t: 'Vinland Beach', x: -196, z: -751, ry: Math.PI, side: 'w' }];   // 9 Dec (Dev OK): was x −182, on the mouth of the side road; 14 m west on the same pavement
  if (window.VIN_CITY) STP.push({ id: 'city', t: 'New City', x: VIN_CITY.cx - 8, z: VIN_CITY.cz + 42, ry: Math.PI, side: 'e', far: true });   // the square beside City Hall
  try { const H = FOR.hub; STP.push({ id: 'forest', t: 'Vinland Forest', x: H.x, z: H.z + H.r - 6, ry: 0, side: 'w', far: true }); } catch (e) {}   // Forest Square, where the trail comes in
  try { (RAN.towns || []).forEach(t => { if (/^(Brookhaven|Ashford)$/.test(t.name)) STP.push({ id: t.name === 'Ashford' ? 'ash' : 'brook', t: t.name, x: t.x - 24, z: t.z + 37, ry: 0, side: t.x > 470 ? 'e' : 'w', far: true, own: true }); }); } catch (e) {}   // the town square's own shelter (no second one)
  STP.push({ id: 'air', t: 'Airport', x: 958, z: 872.1, sd: 1.6, ry: Math.PI, side: 'e', far: true, yo: 0.5 });   // 8 Dec (Dev): on the terminal pavement beside the main doors (x 972), open side to the drop-off road; lifted onto the pavement (model y 0.3)
  STP.forEach(s => { const c = Math.sin(s.ry), d = Math.cos(s.ry), f = findFree(s.x + c * (s.sd || 2.4), s.z + d * (s.sd || 2.4)); s.fx = f[0]; s.fz = f[1]; });   // where you stand: in front of the open side
  D1.district = (x, z) => { const s = nearStop(x, z); return s ? (s.id === 'plaza' ? 'Central' : s.t) : null; };   // 8 Dec (Dev): the pill names the district you are in (the 11 travel districts; the Plaza's is Central)
  D1.districtId = (x, z) => { const s = nearStop(x, z); return s ? s.id : null; };   /* 9 Dec (STEP 5): the travel district's stop id */
  D1.stopById = id => STP.find(s => s.id === id);
  const stopById = id => STP.find(s => s.id === id), riverSide = x => x > 470 ? 'e' : 'w';
  const nearStop = (x, z, side) => { let b = null, bd = 1e9; for (const s of STP) { if (side && s.side !== side) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; };
  D1.homeStop = () => meHome ? nearStop(meHome.x, meHome.z, riverSide(meHome.x)) || nearStop(meHome.x, meHome.z) : null;   // from the live home position (the sheet), same river side first
  D1.stopAt = (x, z, r = 4) => STP.find(s => Math.hypot(s.fx - x, s.fz - z) < r || Math.hypot(s.x - x, s.z - z) < r);
  // shelters: in the city they are merged into their square (buildTile calls the hook: no extra draws); far lands get one small mesh each, only drawn nearby
  const VK = window.VCK && window.VCK.raw ? window.VCK : null; let SH = null;
  const shelterTris = () => SH || (SH = VK ? VK.raw('busShelter', { col: '#2b7f6e', lod: 0 }) : null);
  const putShelter = (put, s) => { const r = shelterTris(); if (!r) return; const c = Math.cos(s.ry), sn = Math.sin(s.ry);
    [['main', B_MAIN], ['glass', B_GLASS], ['glow', B_LAMP]].forEach(([n, b]) => { const P = r[n] && r[n].p, C = r[n] && r[n].c; if (!P) return;
      for (let i = 0; i < P.length; i += 9) { const v = []; for (let j = 0; j < 9; j += 3) { const lx = P[i + j], lz = P[i + j + 2]; v.push(s.x + lx * c + lz * sn, P[i + j + 1] + 0.14 + (s.yo || 0), s.z - lx * sn + lz * c); }
        const k = q => Math.min(255, C[i + q] * 255 | 0); put(b, v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], k(0), k(1), k(2), k(3), k(4), k(5), k(6), k(7), k(8), null); } }); };
  const PCS = new Map(); window.__czTilePieces = (ox, oz, lod) => { if (lod > 1) return []; const out = [];   // buildTile adds these to the square's own pieces (merged: no extra draws)
    for (const s of STP) if (!s.far && s.x >= ox && s.x < ox + TILE && s.z >= oz && s.z < oz + TILE) { let p = PCS.get(s.id); if (!p) { const L = {}; try { putShelter((b, ...a) => { (L[b] = L[b] || []).push(a); }, s); } catch (e) {}
        p = Object.keys(L).map(b => { const T9 = L[b], P = new Float32Array(T9.length * 9), C = new Uint8Array(T9.length * 9); T9.forEach((a, i) => { P.set(a.slice(0, 9), i * 9); C.set(a.slice(9, 18), i * 9); }); return { b: +b, P, C }; }); if (p.length) PCS.set(s.id, p); }
      out.push(...p); } return out; };
  for (const s of STP) if (!s.far) { const k = tkey(s.x, s.z); if (tiles.get(k)) { dropTile(k); } }
  setTimeout(() => { try { STP.forEach(s => { const c = Math.cos(s.ry), sn = Math.sin(s.ry); let on = 0; for (let lx = -2.2; lx <= 2.2; lx += 0.55) for (const lz of [-0.8, 0, 0.8]) if (carOn(s.x + lx * c + lz * sn, s.z - lx * sn + lz * c)) on++; if (on) console.warn('bus stop on a road:', s.id, on + '/27'); }); } catch (e) {} }, 8000);   // 9 Dec (Dev): a shelter must never stand on a road   // squares already built before this ran: rebuilt with the shelter on the next stream
  const farMesh = new Map();
  const farTick = () => { for (const s of STP) { if (!s.far || s.own) continue; const near = Math.hypot(s.x - px, s.z - pz) < 260; let m = farMesh.get(s.id);
      if (near && !m && shelterTris()) { const L = {}; putShelter((b, ...a) => { (L[b] = L[b] || []).push(a); }, s);
        const P = [], C = []; for (const b in L) L[b].forEach(a => { P.push(...a.slice(0, 9)); C.push(...a.slice(9, 18).map(v => v / 255)); });   // one mesh, one draw (glass drawn as tinted panes)
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); m = new T.Mesh(g, MS[B_MAIN]); m.matrixAutoUpdate = true;
        m.position.y = TER.hAt(s.x, s.z); S3.add(m); farMesh.set(s.id, m); }
      else if (!near && m) { S3.remove(m); m.geometry.dispose(); farMesh.delete(s.id); } } };
  setInterval(farTick, 1500);
  // you can't walk through the back and the sides (the city's walking grid)
  try { const G2 = WALK.grid2; if (G2) STP.forEach(s => { if (s.far) return; const c = Math.cos(s.ry), sn = Math.sin(s.ry);
      for (let lx = -2.2; lx <= 2.2; lx += WG.s * 0.5) for (const lz of [-0.8, -0.65]) { const x = s.x + lx * c + lz * sn, z = s.z - lx * sn + lz * c, i = Math.floor((x - WG.x0) / WG.s), j = Math.floor((z - WG.z0) / WG.s); if (i >= 0 && j >= 0 && i < WG.w && j < WG.h) G2[j * WG.w + i] = 1; } }); } catch (e) {}

  // ---- one travel list (the stop's card and Menu → Free bus show exactly the same rows)
  // 9 Dec (Dev, STEP 3): My home is always free from anywhere. Other districts: only from a bus stop, 5 free trips a day (new at 00:00 India time);
  // the server counts them ('bus' action). Day 1 tour trips do not count. Away from a stop: only My home + the way to the nearest stop.
  const BUS = D1.bus = { max: 5, left: null, d: '' };
  const busDay = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const guestN = () => { const o = LS.get('vin_bus') || {}; return o.d === busDay() ? o.n || 0 : 0; };
  D1.busLeft = () => SESS() ? (BUS.left == null || BUS.d !== busDay() ? BUS.max : BUS.left) : Math.max(0, BUS.max - guestN());
  D1.busSet = n => { if (n == null) return; BUS.left = Math.max(0, +n); BUS.d = busDay(); };
  const busAsk = (dest, tour) => { const se = SESS();
    if (!se) { if (tour) return Promise.resolve(true); const n = guestN(); if (n >= BUS.max) return Promise.resolve(false); LS.set('vin_bus', { d: busDay(), n: n + 1 }); return Promise.resolve(true); }   // not logged in: counted on this phone
    const t = new Promise(r => setTimeout(() => r(null), 5000));
    const late = () => { const q = LS.get('vin_busq') || []; if (q.length < 20) q.push({ dest: dest.id, tour: !!tour, at: Date.now() }); LS.set('vin_busq', q); if (!tour) D1.busSet(D1.busLeft() - 1); return true; };
    return Promise.race([capi({ action: 'bus', token: se.token, dest: dest.id, tour }), t]).then(r => { if (!r) return late(); if (r.ok) { D1.busSet(r.left); busFlush(); return true; } if (r.error === 'limit') { D1.busSet(0); return false; } return true; }, late); };   // no answer in 5 s: the trip goes, counted here, sent when the connection is back (9 Dec, Dev)
  let flushing = false; const busFlush = async () => { const se = SESS(); if (flushing || !se) return; flushing = true;
    try { let q = LS.get('vin_busq') || []; while (q.length) { const x = q[0]; let r = null; try { r = await capi({ action: 'bus', token: se.token, dest: x.dest, tour: x.tour, late: true }); } catch (e) {} if (!r || (!r.ok && r.error !== 'bad place')) break; if (r.ok) D1.busSet(r.left); q = q.slice(1); LS.set('vin_busq', q); } } finally { flushing = false; } };
  addEventListener('online', () => busFlush()); setTimeout(busFlush, 4000); D1.busFlush = busFlush;
  const ICL = SV(VI.travel.lock), ICC = SV(VI.travel.car);
  const chip = () => { const n = D1.busLeft(); return `<span class="ch${n ? '' : ' out'}">${n} trip${n === 1 ? '' : 's'} left today</span>`; };
  function homeBtn(onPick) { const b = document.createElement('button'); b.type = 'button'; b.className = 'me'; b.innerHTML = `<i>${ICH}</i><span>My home</span><small class="fr">Always free</small>`; b.onclick = e => { e.stopPropagation(); onPick({ home: true }); }; return b; }
  function fillList(box, here, onPick) { box.textContent = ''; box.classList.add('czTl'); const out = D1.busLeft() <= 0 && !(T1 && T1.on);
    const list = STP.slice(); if (MALL) { const p = roadNear(MALL[1] + MALL[3] / 2, MALL[2] + MALL[4] / 2), i = list.findIndex(x => x.id === 'plaza') + 1; list.splice(i, 0, { id: 'mall', t: 'Mall', fx: p[0], fz: p[1], ry: 0, x: p[0], z: p[1] }); }   // 9 Dec (Dev): the Mall from any stop, 1 trip
    list.forEach(st => { const b = document.createElement('button'); b.type = 'button'; const isHere = here && st.id === here.id;
      b.innerHTML = `<i>${out && !isHere ? ICL : ICB}</i><span></span>${isHere ? '' : out ? '<small>Tomorrow</small>' : '<small class="tr">1 trip</small>'}`; b.querySelector('span').textContent = st.t; if (isHere) b.querySelector('span').insertAdjacentHTML('beforeend', '<em>You are here</em>');   /* under the name: long names never get cut */
      if (isHere) b.disabled = true; else if (out) b.className = 'lk';
      b.onclick = e => { e.stopPropagation(); if (out) { closeCard(); closeMenu(); D1.guideTo(st.fx, st.fz); toast('Follow the arrows to ' + st.t); return; } onPick({ s: st }); }; box.appendChild(b); }); }
  // the box: away from a stop (the way to the nearest one), or no trips left (your car, or walk)
  function boxEl(kind, near) { const bx = document.createElement('div'); bx.className = 'czBx';
    if (kind === 'away') { const d = Math.round(Math.hypot(near.fx - px, near.fz - pz)); bx.innerHTML = `<div class="r"><i>${ICB}</i><div><b>Other districts leave from bus stops</b><small></small></div></div><button type="button" class="go">Show the way</button>`;
      bx.querySelector('small').textContent = 'Nearest stop: ' + near.t + ' · ' + d + ' m'; bx.querySelector('.go').onclick = e => { e.stopPropagation(); closeCard(); closeMenu(); D1.guideTo(near.fx, near.fz); }; }
    else { const car = D1.carOk(); bx.innerHTML = `<div class="r"><div><b>No more free trips today.</b><small>New trips tomorrow morning. Drive your car or walk!</small></div></div><button type="button" class="go">${car ? ICC + 'Call my car' : 'Walk there'}</button>`;
      bx.querySelector('.go').onclick = e => { e.stopPropagation(); if (car) { closeCard(); closeMenu(); callCar(); } else { const sm = bx.querySelector('small'); sm.textContent = 'Tap a place below and follow the arrows.'; } }; }
    return bx; }
  const card = document.createElement('div'); card.id = 'czTrav'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Free bus');
  card.innerHTML = `<div class="th"><button type="button" class="bk" aria-label="Back">${ICK}</button><b>Free bus</b></div><div class="czPin czTl"></div><div class="czTl"></div>`; root.appendChild(card);
  const closeCard = () => { card.hidden = true; }; card.querySelector('.bk').onclick = e => { e.stopPropagation(); closeCard(); };
  card.addEventListener('pointerdown', e => e.stopPropagation());
  // one renderer for the stop's card and the menu: here = the stop you stand at (null = away from stops)
  function render(head, pin, L, here, onPick) { if (head) { const o = head.querySelector('.ch'); if (o) o.remove(); head.insertAdjacentHTML('beforeend', chip()); }
    pin.textContent = ''; const tour = T1 && T1.on, out = D1.busLeft() <= 0 && !tour;
    if (meHome) pin.appendChild(homeBtn(onPick));
    if (!here && !tour) { const n = nearStop(px, pz); L.textContent = ''; L.hidden = true; if (n) pin.appendChild(boxEl('away', n)); return; }
    if (out) pin.insertBefore(boxEl('out'), pin.firstChild);
    L.hidden = false; fillList(L, here, onPick); }
  D1.openCard = here => { here = here || D1.stopAt(px, pz, 6); card.atStop = !!here; /* opened at a stop: it closes when you walk away */ const L = card.querySelector('.czTl:not(.czPin)'), pin = card.querySelector('.czPin');
    render(card.querySelector('.th'), pin, L, here, r => { closeCard(); D1.trip(r.home ? { home: true } : r.s); });
    card.hidden = false; L.scrollTop = 0; const more = () => L.classList.toggle('czFadeB', L.scrollTop + L.clientHeight < L.scrollHeight - 4); L.onscroll = more; requestAnimationFrame(more); for (const k in keys) keys[k] = false; };
  D1.fillMenu = () => { const box = $('czBus'); if (!box) return; box.textContent = ''; const pin = document.createElement('div'), L = document.createElement('div'); pin.className = 'czTl'; box.append(pin, L);
    render(null, pin, L, D1.stopAt(px, pz, 6), r => { closeMenu(); D1.trip(r.home ? { home: true } : r.s); }); };
  const limitHit = () => { VTe('trip_limit_hit', null, 'trip_limit_hit'); D1.openCard(); };
  D1.busGo = (id, go) => { if (tripBusy) return; if (D1.busLeft() <= 0) { closeMenu(); limitHit(); return; } tripBusy = true; busAsk({ id }, false).then(ok => { tripBusy = false; if (!ok) { closeMenu(); limitHit(); return; } go(); }); };
  D1.closeCard = closeCard;

  // ---- your gate (the pavement between your home and its street), the same spot the lobby uses
  D1.gate = h => { h = h || meHome; if (!h) return null; let fx = Math.sin(h.ry || 0), fz = Math.cos(h.ry || 0), gx = h.x + fx * 11, gz = h.z + fz * 11;
    try { let br = 1e9; for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, cx = Math.sin(a), cz = Math.cos(a); for (let r = 6; r < Math.min(br, 34); r += 0.75) if (carOn(h.x + cx * r, h.z + cz * r)) { br = r; fx = cx; fz = cz; break; } }
      if (br < 34) { gx = h.x + fx * (br + 0.8); gz = h.z + fz * (br + 0.8); } } catch (e) {}
    const f = findFree(gx, gz); return { x: f[0], z: f[1], fx, fz }; };
  D1.door = h => { const g = D1.gate(h); return g ? { x: g.x, z: g.z } : null; };   // Go inside = at your gate, facing your front door (homes are not walk-in, so the gate is the door step)

  // ---- a trip: fade, move, build, fade back (or the flyover the first time)
  let tripBusy = false; D1.lastTrip = null;
  const land = (dest) => { if (driving) leaveCar(); if (sitting) standUp(); let x, z, face;
    if (dest.home) { const g = D1.gate(); x = g.x; z = g.z; face = Math.atan2(-g.fx, -g.fz); } else { x = dest.fx; z = dest.fz; face = dest.ry; }
    px = x; pz = z; footY = floorAt(px, pz, GND); me.root.rotation.y = face; WK.a = face; WK.v = 0; yaw = dest.home ? face : face + Math.PI; PT.goal = null;
    stream(px, pz, true); streamNature(px, pz, true); FOR.stream(px, pz, true); RAN.stream(px, pz, true); refreshPeople(); mapK = ''; first = true; };
  const arrived = dest => { D1.lastTrip = { id: dest.home ? 'home' : dest.id, t: performance.now() }; if (!dest.home && dest.id === 'plaza') D1.plazaTrip = true; if (dest.home) D1.homeTrip = true; checkTasks(); if (D1.onTrip) D1.onTrip(dest); };
  D1.trip = (dest, opt) => { if (tripBusy || !dest) return; if (dest.home && !meHome) return; closeMenu(); closeCard();
    if (!dest.home && !(opt && opt.ok)) { const tour = !!(T1 && T1.on); if (!tour && D1.busLeft() <= 0) { limitHit(); return; }   // 9 Dec (Dev, STEP 3): the server says yes first
      tripBusy = true; const fd = $('czFade'), fly1 = !LS.get('vin_trip1'); if (!fly1) { fd.style.transition = 'opacity .36s'; fd.classList.add('on'); }
      busAsk(dest, tour).then(ok => { tripBusy = false; if (!ok) { fd.classList.remove('on'); limitHit(); return; } D1.trip(dest, Object.assign({}, opt, { ok: 1 })); }); return; }
    if (!LS.get('vin_trip1')) { LS.set('vin_trip1', 1); return fly(dest); }
    tripBusy = true; const fd = $('czFade'); fd.style.transition = 'opacity .36s'; fd.classList.add('on');
    setTimeout(() => { CZ.noDraw = true; land(dest); requestAnimationFrame(() => requestAnimationFrame(() => { CZ.noDraw = false; requestAnimationFrame(() => { fd.classList.remove('on'); tripBusy = false; toast('Free bus: ' + (dest.home ? 'My home' : dest.t)); arrived(dest); }); })); }, RM ? 0 : 360); };
  // the first trip: up over Vinland, through a cloud, down to where you are going (~4.5 s; a tap after 1 s skips to the landing)
  const CAMH = { on: false }, V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), V4 = new T.Vector3();
  const cloud = document.createElement('div'); cloud.id = 'czCloud'; root.appendChild(cloud);
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function fly(dest) { tripBusy = true; if (driving) leaveCar(); if (sitting) standUp(); const F = CAMH; F.on = true; F.t0 = performance.now(); F.dest = dest; F.moved = false; F.skip = false; root.classList.add('cine', 'fly');
    F.p0 = CAM.position.clone(); F.l0 = V1.set(px, 1.6, pz).clone(); const tx = dest.home ? D1.gate().x : dest.fx, tz = dest.home ? D1.gate().z : dest.fz, dx = tx - px, dz = tz - pz, L = Math.hypot(dx, dz) || 1;
    F.up = new T.Vector3(px - dx / L * 24, 34, pz - dz / L * 24); F.upL = new T.Vector3(px + dx / L * 62, 0, pz + dz / L * 62); F.fog = [S3.fog.near, S3.fog.far]; S3.fog.near = 150; S3.fog.far = 330;   // 8 Dec (Dev): lower, and clear daylight (only a light haze far away) while you fly   // high enough to see the streets, low enough to stay inside what is built   // up high behind you, looking towards where you go
    F.tx = tx; F.tz = tz; F.ux = dx / L; F.uz = dz / L; if (M()) M().hint("That's Vinland. Built by real followers.", true);
    setTimeout(() => { F.canSkip = true; }, 1000); }
  const flyMove = () => { const F = CAMH; if (F.moved) return; F.moved = true; land(F.dest); F.down = new T.Vector3(F.tx - F.ux * 36, 34, F.tz - F.uz * 36); F.downL = new T.Vector3(F.tx + F.ux * 30, 0, F.tz + F.uz * 30); };
  root.addEventListener('pointerdown', e => { if (CAMH.on && CAMH.canSkip) { CAMH.skip = true; e.stopPropagation(); } }, true);
  const flyEnd = () => { const F = CAMH; F.on = false; if (F.fog) { S3.fog.near = F.fog[0]; S3.fog.far = F.fog[1]; F.fog = null; } cloud.classList.remove('on'); root.classList.remove('cine', 'fly'); tripBusy = false; first = true; arrived(F.dest); };
  CZ.camHook = (cam, dt) => { if (!CAMH.on) return D1.circle ? D1.circle(cam, dt) : false; const F = CAMH, t = (performance.now() - F.t0) / 1000;
    if (F.skip) { if (!F.moved) flyMove(); flyEnd(); return false; }
    if (t < 1.9) { const e = ease(t / 1.9); cam.position.copy(F.p0).lerp(F.up, e); V2.copy(F.l0).lerp(F.upL, e); cam.lookAt(V2); if (t > 1.65) cloud.classList.add('on'); return true; }   // up and away
    if (t < 2.2) { cloud.classList.add('on'); if (t > 1.95 && !F.moved) flyMove(); cam.position.copy(F.up); cam.lookAt(F.upL); return true; }   // through the cloud (the place is built behind it). 8 Dec (Dev: less fog): a quick puff, about half a second, not a white screen
    if (!F.moved) flyMove(); if (t < 4.6) { cloud.classList.remove('on'); const e = ease((t - 2.2) / 2.4); V3.set(px - Math.sin(yaw) * 15 * Math.cos(pitch), 1.5 + Math.sin(pitch) * 15, pz - Math.cos(yaw) * 15 * Math.cos(pitch));
      cam.position.copy(F.down).lerp(V3, e); V4.copy(F.downL).lerp(V2.set(px, 1.6, pz), e); cam.lookAt(V4); return true; }
    flyEnd(); return false; };
  D1.flying = () => CAMH.on;

  // ---- tasks (Dev, 8 Dec): Day 1 = these six, in this order; +5 Vera each as it ticks (the server pays, once per task per day)
  D1.onDeck = () => !driving && px > 395 && px < 545 && decked(px, pz) && footY > GND + 0.35;   // on the bridge deck on foot (a swimmer under it is down in the water)
  const BR = { on: false, from: '' };
  D1.bridgeTick = () => { if (D1.onDeck()) { if (!BR.on) { BR.on = true; BR.from = px < 470 ? 'w' : 'e'; } if ((BR.from === 'w' && px > 515) || (BR.from === 'e' && px < 425)) D1.crossed = true; } else BR.on = false; return !!D1.crossed; };
  D1.pay = id => { VTe('task_done', { id }, 'task:' + id); const se = SESS(), fake = () => { if (!TEST) return; const e = (st().e || 0) + 5; sv({ e }); CO.today = (CO.today || 0) + 5; coinShow((CO.n || 0) + 5, true); D1.setEarned(D1.simE(), true); };   // &day1 test link with no server: count it here
    if (!se) return fake(); capi({ action: 'task', id, token: se.token }).then(r => { if (!r || !r.ok) return fake(); if (r.earned_today != null) CO.today = r.earned_today; if (r.coins != null) coinShow(r.coins, !!r.got);   // the purse's own coin pop (coins fly in, +N today)
      if (r.level) D1.lvFloor(Math.min(r.level, LVL.shown || r.level)); if (r.vera_earned != null) D1.setEarned(r.vera_earned, true); }).catch(fake); };
  const pop = n => { const p = $('czPurse'); if (!p || p.hidden) return; const r = p.getBoundingClientRect(), R = root.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1;
    const e = document.createElement('div'); e.id = 'czD1Pop'; e.innerHTML = `<img src="lobby/icons/vera.svg" alt="">+${n}`; e.style.left = (r.left - R.left) / z + 'px'; e.style.top = (r.bottom - R.top + 6) / z + 'px'; root.appendChild(e); setTimeout(() => e.remove(), 1500); };
  // 9 Dec (Dev, STEP 1): the level comes from map/levels.js (the same table as the server). It never goes down: LVL.floor is the highest
  // level this phone or the server has seen. The pill's bar fills at the same moment as the coin pop; a new level brings the level-up card.
  const LVL = CZ.lvl = { floor: Math.max(1, +LS.get('vin_lvpk') || 1), shown: 0, xp: 0 };
  const lvState = e => window.VLEVELS ? VLEVELS.state(e, LVL.floor) : { n: 1, p: 0, left: 40, lo: 0, hi: 40 };
  D1.level = e => lvState(e).n;
  D1.lvFloor = n => { if (+n > LVL.floor) { LVL.floor = +n; LS.set('vin_lvpk', LVL.floor); } };
  D1.setEarned = (e, live) => { LVL.xp = +e || 0; const s = lvState(LVL.xp), el = document.querySelector('#czCit .lv'), bar = document.querySelector('#czCit .xpb i'); D1.earned = e;
    if (bar) bar.style.width = (s.p * 100).toFixed(1) + '%';
    if (el) { el.textContent = s.n; if (live && LVL.shown && s.n > LVL.shown) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }
    if (live && LVL.shown && s.n > LVL.shown) { VTe('level_up', { k: s.n }, 'lv' + s.n); if (CZ.levelUp) CZ.levelUp(LVL.shown, s.n); }
    LVL.shown = s.n; D1.lvFloor(s.n); if (CZ.lvSeen) CZ.lvSeen(Math.max(s.n, LVL.floor)); };

  // ---- the car: Day 1 players have none until the gift. null = the server did not say (old server): never take a car away.
  D1.car = null; D1.carOk = () => TEST ? !!st().gift : D1.car !== false;
  D1.applyCar = () => { const ok = D1.carOk(); driveBtn.hidden = !ok; if (CZ.placeArc) CZ.placeArc(); };
  D1.fromWallet = r => { if (!r) return; if (CZ.jobs && CZ.jobs.fromWallet) CZ.jobs.fromWallet(r); if (r.bus_left != null && D1.busSet) D1.busSet(r.bus_left); if (r.level) D1.lvFloor(r.level);   /* 9 Dec: the server's level (never down) */ if (r.car_unlocked != null) D1.car = !!r.car_unlocked; if (r.gift) sv({ giftReady: 1 }); const e = r.vera_earned != null ? r.vera_earned : r.earned; if (e != null) D1.setEarned(e, false); D1.applyCar(); D1.maybeList(); };
  D1.isNew = () => TEST ? !st().done : D1.car === false || (D1.car == null && !LS.get('vin_seen0'));
  D1.maybeList = () => { };   // set below (today's list)
  D1.applyCar();

  // ---- Mira's tour: hints by where you are, arrows on the ground for this leg only, a green circle on the target
  const ARN = 90, arGeo = new T.ShapeGeometry(new T.Shape([new T.Vector2(-0.55, -0.35), new T.Vector2(0, 0.25), new T.Vector2(0.55, -0.35), new T.Vector2(0.55, 0.05), new T.Vector2(0, 0.65), new T.Vector2(-0.55, 0.05)]));
  arGeo.rotateX(-Math.PI / 2); const arMat = new T.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.92, depthWrite: false, fog: false, toneMapped: false });
  const arrows = new T.InstancedMesh(arGeo, arMat, ARN); arrows.count = 0; arrows.frustumCulled = false; arrows.renderOrder = 3; S3.add(arrows);
  const ring = gateRing.clone(); ring.material = gateRing.material.clone(); ring.material.color.set(0x4cc36a); ring.scale.setScalar(1.5); ring.visible = false; S3.add(ring);
  const AM = new T.Matrix4(), AQ = new T.Quaternion(), AP = new T.Vector3(), AS = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
  // a path on the walking grid (A*, 1.5 m steps, a box round the two ends); falls back to a straight line
  function route(ax, az, bx, bz) { const S = 1.5, pad = 45, x0 = Math.min(ax, bx) - pad, z0 = Math.min(az, bz) - pad, W = Math.ceil((Math.max(ax, bx) + pad - x0) / S), H = Math.ceil((Math.max(az, bz) + pad - z0) / S);
    if (W * H > 600000) return [[ax, az], [bx, bz]];
    const N = W * H, fr = new Int8Array(N).fill(-1), g = new Float32Array(N).fill(1e9), pr = new Int32Array(N).fill(-1), shut = new Uint8Array(N);
    const ok = k => { if (fr[k] < 0) { const i = k % W, j = (k - i) / W, x = x0 + (i + 0.5) * S, z = z0 + (j + 0.5) * S; fr[k] = walkFree(x, z) && !wetAt(x, z) ? 1 : (x > 395 && x < 545 && decked(x, z)) ? 1 : 0; } return fr[k] === 1; };
    const cell = (x, z) => Math.max(0, Math.min(W - 1, Math.floor((x - x0) / S))) + Math.max(0, Math.min(H - 1, Math.floor((z - z0) / S))) * W;
    const s0 = cell(ax, az), s1 = cell(bx, bz), bi = s1 % W, bj = (s1 - bi) / W, h = k => { const i = k % W, j = (k - i) / W; return Math.hypot(i - bi, j - bj); };
    const hk = [], hf = [], push = (f, k) => { hk.push(k); hf.push(f); let c = hk.length - 1; while (c) { const p = (c - 1) >> 1; if (hf[p] <= hf[c]) break; [hk[p], hk[c]] = [hk[c], hk[p]]; [hf[p], hf[c]] = [hf[c], hf[p]]; c = p; } };
    const pop = () => { const k = hk[0], lk = hk.pop(), lf = hf.pop(); if (hk.length) { hk[0] = lk; hf[0] = lf; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < hk.length && hf[l] < hf[m]) m = l; if (r < hk.length && hf[r] < hf[m]) m = r; if (m === c) break; [hk[m], hk[c]] = [hk[c], hk[m]]; [hf[m], hf[c]] = [hf[c], hf[m]]; c = m; } } return k; };
    g[s0] = 0; push(h(s0), s0); let it = 0, best = s0, bh = h(s0);
    while (hk.length && it++ < 260000) { const k = pop(); if (shut[k]) continue; shut[k] = 1; if (k === s1) break; const i = k % W, j = (k - i) / W, hh = h(k); if (hh < bh) { bh = hh; best = k; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; const kk = jj * W + ii; if (shut[kk] || !(ok(kk) || kk === s1)) continue;
        if (di && dj && (!ok(j * W + ii) || !ok(jj * W + i))) continue; const ng = g[k] + (di && dj ? 1.414 : 1); if (ng < g[kk]) { g[kk] = ng; pr[kk] = k; push(ng + h(kk), kk); } } }
    const end = shut[s1] ? s1 : best, out = []; for (let k = end; k >= 0; k = pr[k]) { const i = k % W, j = (k - i) / W; out.push([x0 + (i + 0.5) * S, z0 + (j + 0.5) * S]); } out.reverse();
    const sm = [out[0]]; for (let i = 1; i < out.length - 1; i++) { const a = sm[sm.length - 1], b = out[i + 1]; let clear = true; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);   // straighten: skip points while the line stays walkable
      for (let t = 0; t <= L; t += 0.75) { const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L; if (!(walkFree(x, z) || (x > 395 && x < 545 && decked(x, z)))) { clear = false; break; } } if (!clear) sm.push(out[i]); }
    sm.push(out[out.length - 1]); if (!shut[s1]) sm.push([bx, bz]); return sm; }
  const AR = { path: null, key: '', pts: [] };
  function setRoute(tx, tz, key) { if (AR.key === key && AR.path) return; AR.key = key; AR.path = route(px, pz, tx, tz); const pts = []; let carry = 1.5;   // one arrow every 3.5 m along it
    for (let i = 1; i < AR.path.length; i++) { const a = AR.path[i - 1], b = AR.path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const ang = Math.atan2(b[0] - a[0], b[1] - a[1]); let d = carry; for (; d < L; d += 3.5) pts.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L, ang]); carry = d - L; }
    AR.pts = pts; }
  const clearRoute = () => { AR.path = null; AR.key = ''; AR.pts = []; arrows.count = 0; };
  function drawArrows() { if (!AR.pts.length) { arrows.count = 0; return 1e9; } let bi = 0, bd = 1e9; AR.pts.forEach((p, i) => { const d = Math.hypot(p[0] - px, p[1] - pz); if (d < bd) { bd = d; bi = i; } });
    const t = performance.now() / 1000; let n = 0; for (let i = bi + 1; i < AR.pts.length && n < ARN; i++) { const p = AR.pts[i]; if (Math.hypot(p[0] - px, p[1] - pz) > 55) break;
      const bob = 0.5 + 0.5 * Math.sin(t * 4 - i * 0.6); AP.set(p[0], floorAt(p[0], p[1], footY) + TER.hAt(p[0], p[1]) + 0.08 + 0.05 * bob, p[1]); AQ.setFromAxisAngle(UP, p[2]); AS.setScalar(0.9 + 0.12 * bob); AM.compose(AP, AQ, AS); arrows.setMatrixAt(n++, AM); }
    arrows.count = n; arrows.instanceMatrix.needsUpdate = true; return bd; }
  const showRing = (x, z) => { ring.visible = true; if (ring.userData.x === x && ring.userData.z === z) return; ring.userData.x = x; ring.userData.z = z; ring.position.set(x, floorAt(x, z, GND) + 0.1 + TER.hAt(x, z), z); };   /* 9 Dec (perf): moved only when its spot changes */

  // which leg are we on: the first task not done (tour order), then where you are
  const ORDER = ['plaza', 'bench', 'hello', 'bridge', 'beach', 'home'];
  const T1 = D1.T = { on: false, step: '', hintAt: 0, still: 0, lx: 0, lz: 0, taught: {}, tagsT: 0, helloT: 0, bench: null, hinted: '' };
  const done = id => TD.done.includes(id) || !TD.list.includes(id);
  const benchFor = () => { const s = stopById('plaza'); let b = null, bd = 1e9; for (const q of benches) { if (Math.abs(q.x) > 140 || Math.abs(q.z) > 140 || spots.some(sp => sp.pose === 'sit' && Math.hypot(sp.x - q.x, sp.z - q.z) < 1.2)) continue; const d = Math.hypot(q.x - s.fx, q.z - s.fz); if (d < bd && d < 120) { bd = d; b = q; } } return b; };   // a bench inside the Plaza (south of the stop)
  const pulse = id => { document.querySelectorAll('#cozy .czPulse').forEach(e => { if (e.id !== id) e.classList.remove('czPulse'); }); const e = id && $(id); if (e) e.classList.add('czPulse'); };
  function leg() { const at = D1.stopAt(px, pz, 4.5), home = D1.homeStop(), here = whereNow();
    if (!done('plaza')) { if (at && at.id !== 'plaza') return { k: 'stop', hint: 'Tap Travel to go to the Plaza.', btn: 'czAct', teach: 'travel' }; const s = home || stopById('plaza'); return { k: 'walk', hint: 'Drag here to walk.', to: [s.fx, s.fz], key: 'stop:' + s.id, teach: 'walk', stick: 1 }; }
    if (!done('bench')) { T1.bench = T1.bench || benchFor(); const b = T1.bench; if (!b) return null; if (Math.hypot(b.x - px, b.z - pz) < 3.6) return { k: 'sit', hint: 'Tap Sit.', btn: 'czAct', ring: [b.x, b.z] };
      if (Math.hypot(b.x - px, b.z - pz) > 400) return farLeg('the Plaza', 'plaza'); return { k: 'bench', hint: 'Find a bench.', ring: [b.x, b.z], to: [b.x, b.z], key: 'bench' }; }
    if (!done('hello')) { if (!T1.tagsT) { if (!npcPool.some(d => !d.hidden)) return { k: 'hello', hint: 'Say hi. Wave, or try an emote.', btn: 'czEmo' }; T1.tagsT = performance.now(); const tg = $('czTags'); if (tg) { tg.classList.add('glow'); setTimeout(() => tg.classList.remove('glow'), 3000); } }
      const nearP = nearPerson(), wait = performance.now() - T1.tagsT; if (wait < 2500 && !nearP) return { k: 'tags', hint: 'Everyone here is a real follower.' };
      if (!nearP && wait < 8000) return { k: 'tags', hint: 'Everyone here is a real follower.' }; return { k: 'hello', hint: 'Say hi. Wave, or try an emote.', btn: 'czEmo' }; }
    if (!done('bridge')) { if (riverSide(px) === 'e' && !D1.onDeck()) return { k: 'river', hint: "Let's see the river. Follow the road east.", to: [535, 0], key: 'bridgeE' };
      if (Math.hypot(px - 405, pz) > 650) return farLeg('the Plaza', 'plaza'); return { k: 'river', hint: "Let's see the river. Follow the road east.", to: [548, 0], key: 'bridge', run: 1 }; }
    if (!done('beach')) { if (pz < -690) return { k: 'sand', hint: 'Walk down to the sand.', to: [px, COAST.beach0 - 6], key: 'sand' };
      if (at && at.id !== 'beach') return { k: 'stop2', hint: 'Tap Travel to go to the Beach.', btn: 'czAct' }; const s = nearStop(px, pz, riverSide(px)) || nearStop(px, pz); return { k: 'east', hint: 'Travel to the beach from that stop.', to: [s.fx, s.fz], key: 'stop:' + s.id }; }
    if (!done('home')) { const d = D1.door(); if (d && Math.hypot(d.x - px, d.z - pz) < 3.2) return { k: 'door', hint: 'Tap Go inside.', btn: 'czAct', ring: [d.x, d.z] };
      if (d && Math.hypot(d.x - px, d.z - pz) < 120) return { k: 'door', hint: 'Almost home.', ring: [d.x, d.z], to: [d.x, d.z], key: 'door' };
      return { k: 'menu', hint: 'Time to go home. Open the menu and pick My home.', btn: 'czMe', teach: 'menu' }; }
    return null; }
  const farLeg = (t, id) => { const s = nearStop(px, pz); return s && Math.hypot(s.fx - px, s.fz - pz) < 5 ? { k: 'stop', hint: 'Tap Travel to go to ' + t + '.', btn: 'czAct' } : { k: 'far', hint: 'Walk to the stop and travel to ' + t + '.', to: [s.fx, s.fz], key: 'stop:' + s.id }; };
  function tourTick() { if (!T1.on || !meHome) return; if (CAMH.on || (M() && M().on) || (window.VFRONT && VFRONT.on)) return;
    if (TD.list.every(done)) { VTe('day1_done', null, 'day1_done'); tourEnd(); return; }
    { const i = ORDER.findIndex(id => !done(id)); if (i >= 0) VTe('tour_step', { k: i + 1, id: ORDER[i] }, 'tour' + (i + 1)); }   // the step you are on (1 = Plaza … 6 = home)
    const L = leg(); if (!L) { clearRoute(); ring.visible = false; return; }
    if (L.to) setRoute(L.to[0], L.to[1], L.key + ':' + Math.round(L.to[0]) + ',' + Math.round(L.to[1])); else clearRoute();
    const off = drawArrows(); if (off > 30 && AR.path && L.to) { AR.key = ''; }   // strayed from the line: find a new way next time
    if (L.ring) showRing(L.ring[0], L.ring[1]); else ring.visible = false;
    const st0 = $('czStick'); if (st0) st0.classList.toggle('czGlow', !!L.stick && !T1.taught.walkDone);
    if (L.stick && Math.hypot(px - T1.lx, pz - T1.lz) > 3) T1.taught.walkDone = 1;
    // the button to use pulses (each control taught once: the menu only for the trip home, the emote button for the hello)
    pulse(L.btn === 'czAct' ? '' : L.btn || (L.run && T1.runHint ? 'czRun' : ''));
    const key = L.k + '|' + L.hint;
    if (L.run && !T1.taught.run && !running && Math.abs(pz) < 6 && px > 70 && px < 380) { T1.taught.run = 1; T1.runHint = 1; M() && M().hint('Tap to run.', true); setTimeout(() => { T1.runHint = 0; }, 7000); T1.hinted = key; }   // on the straight road to the bridge (the run button is a toggle: tap, not hold)
    if (running) T1.runHint = 0;
    if (key !== T1.hinted) { T1.hinted = key; T1.still = 0; if (M()) M().hint(L.hint, true); T1.hint = L.hint; }
    // stood still 20 s: say it again and pulse the pointer; wandered off: keep it on her face with the "!"
    if (Math.hypot(px - T1.lx, pz - T1.lz) < 0.5) { T1.still += 0.25; if (T1.still >= 20) { T1.still = 0; M() && M().hint(L.hint, true); ring.scale.setScalar(2.2); setTimeout(() => ring.scale.setScalar(1.5), 600); } } else { T1.still = 0; T1.lx = px; T1.lz = pz; }
    if (L.to && off > 40 && M() && !M().fresh) M().later(L.hint);
    if (ring.visible) ring.material.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 200); }
  function tourEnd() { T1.on = false; clearRoute(); ring.visible = false; pulse(''); const s = $('czStick'); if (s) s.classList.remove('czGlow'); if (M()) M().clear(); }
  // 9 Dec (Dev, STEP 1): "Show me" on the level-up card: the same ground arrows to any place (the Job Centre), gone when you get there
  D1.guide = null; D1.guideTo = (x, z, keep) => { D1.guide = { x, z, keep: !!keep }; AR.key = ''; };   // keep (9 Dec, deliveries): the ring stays at the door when you get there
  D1.guideOff = () => { D1.guide = null; clearRoute(); ring.visible = false; };
  const guideTick = () => { const g = D1.guide; if (!g || T1.on) return; if (Math.hypot(px - g.x, pz - g.z) < 5) { if (g.keep) { if (arrows.count) arrows.count = 0; showRing(g.x, g.z); return; }   /* 9 Dec (perf): the route is kept (no new search when you step back out) */ D1.guide = null; clearRoute(); ring.visible = false; return; } setRoute(g.x, g.z, 'guide'); drawArrows(); showRing(g.x, g.z); };
  setInterval(() => { try { guideTick(); } catch (e) {} try { tourTick(); } catch (e) { console.warn('day1', e); } if (!card.hidden && card.atStop && !D1.stopAt(px, pz, 6)) closeCard(); }, 250);   // the stop's card closes once you walk away
  setInterval(() => { if (T1.on && AR.pts.length) drawArrows(); }, 60);   // the arrows follow you smoothly (one instanced mesh)
  D1.skip = () => { VTe('skip_tour', { k: ORDER.findIndex(id => !done(id)) + 1 }, 'skip_tour'); sv({ skip: 1 }); tourEnd(); };
  D1.menuTab = () => { const on = T1.on && done('beach') && !done('home') && !D1.homeTrip; LS.set('vin_d1home', on ? 1 : 0); return on ? 'profile' : null; };   // the panel's My home pulses while this is the Day 1 step
  // first arrival at your gate (Talk 1 of 3): Mira + one slow circle round the house, then the tour starts
  D1.circle = null;
  D1.arrive = newbie => { if (!meHome) return false; D1.maybeList(); const s = st(); LS.set('vin_seen0', 1);
    if (D1.carOk() && s.gift && !s.carSeen) { setTimeout(carReveal, 700); return true; }
    if (!D1.isNew() || s.skip) return false; if (TD.list.every(done)) return false;
    if (s.talked) { T1.on = true; T1.hinted = ''; return true; }
    sv({ talked: 1 }); const h = meHome, t0 = performance.now(), R0 = 24; let ok = false;
    D1.circle = (cam, dt) => { const t = (performance.now() - t0) / 1000, k = Math.min(1, t / 9), a = Math.atan2(CAM.position.x - h.x, CAM.position.z - h.z);
      if (!D1.circle.a0) D1.circle.a0 = a; const ang = D1.circle.a0 + k * Math.PI * 2, rr = R0, y = 11 - 2 * Math.sin(k * Math.PI);
      if (k >= 1) { if (ok) { D1.circle = null; first = false; } return false; } cam.position.set(h.x + Math.sin(ang) * rr, y, h.z + Math.cos(ang) * rr); cam.lookAt(h.x, 3, h.z); return true; };
    setTimeout(() => { if (!M()) { T1.on = true; return; } M().talk([`Welcome home, @${h.user}. This street is yours.`, "I'm Mira. Let me show you around."], () => { ok = true; T1.on = true; T1.hinted = ''; }, { skip: () => { ok = true; D1.skip(); } }); }, 600);
    return true; };

  // ---- Go inside (your own front door): back to the living room, "Go home" ticks
  D1.act = () => { if (driving || sitting || CAMH.on) return null; const at = D1.stopAt(px, pz, 3.8); if (at) { const nx = T1.on && !done('plaza') ? 'to the Plaza' : T1.on && done('bridge') && !done('beach') ? 'to the Beach' : 'Free bus'; return ['travel', 'Travel', nx, at]; }
    if (meHome && window.VFRONT && VFRONT.home && !bow && !(TD.list.includes('home') && !done('beach'))) { const d = D1.door(); if (d && Math.hypot(d.x - px, d.z - pz) < 3.2) return ['inside', 'Go inside', '', d]; } return null; };
  D1.doAct = (kind, o) => { if (kind === 'travel') { if (T1.on && !done('plaza') && o.id !== 'plaza') D1.trip(stopById('plaza')); else if (T1.on && !done('beach') && done('bridge') && o.id !== 'beach') D1.trip(stopById('beach')); else D1.openCard(o); return true; }
    if (kind === 'inside') { if (!TD.list.includes('home') || done('beach')) D1.wentIn = true; checkTasks(); const fd = $('czFade'); fd.classList.add('on'); setTimeout(() => { VFRONT.home(); fd.classList.remove('on'); }, 380); return true; } return false; };

  // ---- the car reveal (Talk 3 of 3): your new car parked at your gate with a yellow bow on the roof
  let bow = null;
  function makeBow() { const g = new T.Group(), m = new T.MeshLambertMaterial({ color: lin('#ffc23d') }), m2 = new T.MeshLambertMaterial({ color: lin('#f2a90f') });
    const loop = new T.TorusGeometry(0.32, 0.09, 8, 18); [-1, 1].forEach(s => { const l = new T.Mesh(loop, m); l.position.set(s * 0.3, 0.28, 0); l.rotation.set(0, Math.PI / 2, s * 0.5); l.scale.set(1, 1, 0.55); g.add(l); });
    const knot = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), m2); knot.position.y = 0.22; g.add(knot); const band = new T.BoxGeometry(0.16, 0.04, 4.1), band2 = new T.BoxGeometry(1.9, 0.04, 0.16); g.add(new T.Mesh(band, m)); g.add(new T.Mesh(band2, m)); return g; }
  // 8 Dec (Dev): the gift car waits along the kerb at your gate, parallel to the road, wheels just on the road edge (the gate faces the road)
  function kerbSpot(g) { let R = null, bd = 1e9; for (const r of MDX.roads) { if (Math.min(r[0], r[1]) < 5) continue; const qx = Math.max(r[2] - r[0] / 2, Math.min(r[2] + r[0] / 2, g.x)), qz = Math.max(r[3] - r[1] / 2, Math.min(r[3] + r[1] / 2, g.z)), d = Math.hypot(qx - g.x, qz - g.z); if (d < bd) { bd = d; R = r; } }
    if (!R || bd > 20) return null; const [w, d, rx, rz] = R, alongX = w >= d, half = (alongX ? d : w) / 2, inset = CAR.W / 2 + 0.45, sg = alongX ? Math.sign(g.z - rz) || 1 : Math.sign(g.x - rx) || 1;   // the road's long side nearest your gate: park just inside its edge, pointing along it, a step along from you (not on top of you)
    const off = CAR.L / 2 + 1.1, x = alongX ? Math.max(rx - w / 2 + CAR.L, Math.min(rx + w / 2 - CAR.L, g.x + off)) : rx + sg * (half - inset), z = alongX ? rz + sg * (half - inset) : Math.max(rz - d / 2 + CAR.L, Math.min(rz + d / 2 - CAR.L, g.z + off)), a = alongX ? (sg > 0 ? -Math.PI / 2 : Math.PI / 2) : (sg > 0 ? 0 : Math.PI);
    return [x, z, a]; }
  function carReveal() { VTe('car_seen', null, 'car_seen'); if (!makeCar()) { sv({ carSeen: 1 }); return; } const g = D1.gate(); let sp = null; try { driveRoads(); if (!DRV.car) DRV.car = { userData: { W: CAR.W, L: CAR.L } }; sp = kerbSpot(g) || nearestRoadSpot(g.x, g.z); } catch (e) {}
    if (!sp) { sv({ carSeen: 1 }); return; } CAR.x = sp[0]; CAR.z = sp[1]; CAR.a = sp[2]; CAR.v = 0; car.userData.placed = true; car.visible = true; actT = 0; car.position.set(CAR.x, 0.02, CAR.z); car.rotation.y = CAR.a + (car.userData.faceX ? Math.PI / 2 : 0);
    yaw = Math.atan2(CAR.x - px, CAR.z - pz) + 0.9; first = true;   // the camera turns to the car, from a little to the side (not from inside your house)
    bow = makeBow(); const bb = new T.Box3().setFromObject(car); bow.position.set(0, (bb.max.y - car.position.y) / car.scale.y + 0.02 / car.scale.y, 0); bow.scale.setScalar(1 / car.scale.x); car.add(bow);
    D1.applyCar(); setTimeout(() => { if (M()) M().talk(['There she is. Tap Drive to try it.', 'New tasks tomorrow!'], () => sv({ carSeen: 1 })); else sv({ carSeen: 1 }); }, 500); }
  D1.inCar = () => { if (bow) { bow.parent && bow.parent.remove(bow); bow.traverse(o => { if (o.geometry) o.geometry.dispose(); }); bow = null; sv({ carSeen: 1 }); } };
  D1.reveal = carReveal;   // test hook

  // ---- the lobby asks: is there a gift, open it, make the story card
  D1.giftReady = () => !st().gift && (st().giftReady || (TEST && done('home') && (D1.earned || 0) >= 40));
  D1.openGift = async () => { const se = SESS(); let ok = false; if (se) { try { const r = await capi({ action: 'gift', token: se.token }); ok = !!(r && r.ok); if (ok) { VTe('gift_opened', null, 'gift_opened'); LS.set('vin_giftday', new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10));   /* STEP 5: the daily missions start the next day */ if (r.earned_today != null) CO.today = r.earned_today; if (r.coins != null) coinShow(r.coins, true); if (r.vera_earned != null) D1.setEarned(r.vera_earned, true); } } catch (e) {} }
    if (!ok && TEST && !st().gift) { CO.today = (CO.today || 0) + 50; coinShow((CO.n || 0) + 50, true); }   // &day1 with no server: the First Day stamp +50 counted here
    if (ok || TEST || D1.car == null) { sv({ gift: 1, giftReady: 0 }); if (!ok && TEST) D1.setEarned(D1.simE(), true); D1.car = true; D1.applyCar(); return true; } return false; };

  // ---- the lobby gift (Kenney Holiday Kit present, white with a red ribbon) on the rug beside you: pulses until you tap it, pops open, then it is gone (nothing kept)
  const GF = { m: null, loading: false, t: 0, open: 0, lid: null, s: 1 };
  const giftLoad = () => { if (GF.m || GF.loading || !window.loadGLB) return; GF.loading = true;
    loadGLB('kenney/holiday/present-a-cube.glb').then(g => { const m = g.scene; m.traverse(o => { if (o.name === 'lid') GF.lid = o; if (!o.isMesh) return; const m0 = o.material; if (m0 && m0.map) m0.map.encoding = T.sRGBEncoding; o.material = new T.MeshLambertMaterial({ map: m0 && m0.map, color: m0 && m0.color }); });
      const b = new T.Box3().setFromObject(m), sz = b.getSize(new T.Vector3()); let ch = 1.8; try { const cb = new T.Box3().setFromObject(me.root), cs = cb.getSize(new T.Vector3()); if (cs.y > 0.5 && cs.y < 6) ch = cs.y; } catch (e) {}
      GF.s = ch / 3 / sz.y; m.scale.setScalar(GF.s); m.position.set(0.85, 0, 0.95); m.rotation.y = -0.45; GF.m = m;   // 8 Dec (Dev): about 1/3 of your height, in front of you (towards the camera), a little to the side
      { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,110,.95)'); gr.addColorStop(0.5, 'rgba(255,194,61,.45)'); gr.addColorStop(1, 'rgba(255,194,61,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        GF.glow = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending })); GF.glow.scale.setScalar(ch * 0.62); GF.glow.position.set(0.85, 0.02, 0.95); GF.glow.renderOrder = -1; } GF.lid0 = GF.lid ? GF.lid.position.y : 0; })   // a soft warm glow on the rug under it
      .catch(() => {}).then(() => { GF.loading = false; }); };
  const giftDrop = () => { if (GF.glow) { if (GF.glow.parent) GF.glow.parent.remove(GF.glow); GF.glow.geometry.dispose(); GF.glow.material.map.dispose(); GF.glow.material.dispose(); GF.glow = null; } if (!GF.m) return; if (GF.m.parent) GF.m.parent.remove(GF.m); GF.m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); GF.m = null; GF.lid = null; GF.open = 0; GF.gone = true; };
  const LBo = CZ.lobby; if (LBo) LBo.onFrame = dt => { const want = LBo.on && !LBo.out && !GF.gone && (D1.giftReady() || GF.open > 0); if (want) giftLoad(); if (!GF.m || !LBo.scene) return;
    if (want && !GF.m.parent) { LBo.scene.add(GF.m); if (GF.glow) LBo.scene.add(GF.glow); } if (!want) { if (GF.m.parent) GF.m.parent.remove(GF.m); if (GF.glow && GF.glow.parent) GF.glow.parent.remove(GF.glow); return; } GF.t += dt;
    if (GF.glow) GF.glow.material.opacity = GF.open ? Math.max(0, 1 - GF.open / 0.6) : 0.7 + 0.3 * Math.sin(GF.t * 3);
    if (!GF.open) { const ph = (GF.t * 1.4) % 1, hop = ph < 0.35 ? Math.sin(ph / 0.35 * Math.PI) : 0, k = 1 + 0.05 * Math.sin(GF.t * 4.2); GF.m.scale.set(GF.s * k, GF.s * (2 - k), GF.s * k); GF.m.position.y = hop * 0.12; return; }   // a gentle pulse and a little hop: tap me
    const a = GF.open += dt, e = Math.min(1, a / 0.45), pop = a < 0.18 ? 1 + 0.25 * Math.sin(a / 0.18 * Math.PI) : 1;
    GF.m.scale.setScalar(GF.s * pop * (a > 1.3 ? Math.max(0, 1 - (a - 1.3) / 0.3) : 1)); if (GF.lid) { GF.lid.position.y = GF.lid0 + e * e * 0.75; GF.lid.rotation.z = e * 0.7; GF.lid.position.x = e * 0.25; }
    if (a > 1.65) giftDrop(); };
  D1.giftAt = () => { const L = CZ.lobby; if (!GF.m || !GF.m.parent || !L || !L.vpr || !L.cam) return null; const bb = new T.Box3().setFromObject(GF.m), v = bb.getCenter(new T.Vector3()), t = v.clone(); t.y = bb.max.y + (bb.max.y - v.y) * 0.3; v.project(L.cam); t.project(L.cam);
    const [x0, y0, W, H, h] = L.vpr, sx = x0 + (v.x + 1) / 2 * W, sy = h - (y0 + (v.y + 1) / 2 * H), r = Math.max(28, Math.abs((t.y - v.y) / 2 * H) * 1.3); return [Math.round(sx), Math.round(sy), Math.round(r)]; };
  D1.giftTap = async () => { if (GF.open) return null; GF.open = 0.0001; const ok = await D1.openGift(); if (!ok) { GF.open = 0; return false; } return true; };

  // ---- car keys = the teal starter sedan, slowly turning (24 frames drawn once into a strip, then just flipped through: nothing 3D stays running)
  D1.carStrip = async (W = 240, H = 150, N = 24) => { if (D1._strip) return D1._strip; const lib = await loadGLB('kenney/cars/sedan.gltf.json'); const c = lib.scene.clone(true), tm = new T.TextureLoader().load('kenney/cars/Textures/colormap-teal.png');
    tm.flipY = false; tm.encoding = T.sRGBEncoding; await new Promise(r => { const ck = () => tm.image && tm.image.complete ? r() : setTimeout(ck, 40); ck(); setTimeout(r, 3000); });
    c.traverse(o => { if (!o.isMesh) return; const m0 = o.material; if (m0 && m0.map) m0.map.encoding = T.sRGBEncoding; o.material = new T.MeshLambertMaterial({ map: /body/.test(o.name) ? tm : m0 && m0.map }); });
    const sc = new T.Scene(), b = new T.Box3().setFromObject(c), sz = b.getSize(new T.Vector3()), k = 3.6 / Math.max(sz.x, sz.z); c.scale.setScalar(k); const ctr = new T.Box3().setFromObject(c).getCenter(new T.Vector3()); c.position.sub(ctr); const piv = new T.Group(); piv.add(c); sc.add(piv);
    sc.add(new T.HemisphereLight(lin('#fff4e0'), lin('#8a6a4a'), 0.9)); const dl = new T.DirectionalLight(lin('#ffe2b8'), 0.9); dl.position.set(-3, 5, 4); sc.add(dl);
    const cam = new T.PerspectiveCamera(26, W / H, 0.1, 50); cam.position.set(0, 2.6, 8.4); cam.lookAt(0, -0.1, 0);
    const rt = new T.WebGLRenderTarget(W * 2, H * 2); rt.texture.encoding = T.sRGBEncoding; const px8 = new Uint8Array(W * 2 * H * 2 * 4), cv = document.createElement('canvas'); cv.width = W * N; cv.height = H; const g = cv.getContext('2d');
    const t2 = document.createElement('canvas'); t2.width = W * 2; t2.height = H * 2; const g2 = t2.getContext('2d'), id = g2.createImageData(W * 2, H * 2);
    const pr = R3.getRenderTarget(), ac = R3.autoClear, cc = R3.getClearColor(new T.Color()), ca = R3.getClearAlpha(); R3.setClearColor(0x000000, 0); R3.autoClear = true;
    for (let i = 0; i < N; i++) { piv.rotation.y = -0.6 + i / N * Math.PI * 2; R3.setRenderTarget(rt); R3.render(sc, cam); R3.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px8);
      for (let y = 0; y < H * 2; y++) id.data.set(px8.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8); g2.putImageData(id, 0, 0); g.drawImage(t2, i * W, 0, W, H); }
    R3.setRenderTarget(pr); R3.autoClear = ac; R3.setClearColor(cc, ca); rt.dispose(); c.traverse(o => { if (o.material) o.material.dispose(); }); tm.dispose();
    return (D1._strip = { cv, n: N, w: W, h: H }); };

  // ---- the story card: 1080 × 1920, made once when you tap Share (your home by day, you in front, your name and number). Nothing is kept afterwards.
  // 8 Dec (Dev, story card v2): 1080×1920 with Instagram's safe zones (no text in the top and bottom 250 px), "Find yours: @buildacountry".
  // The photo: you at your gate, waving, about 40% of the picture tall; your whole house behind you (roof included), ~10% sky, a thin strip of road.
  // Two camera angles (v 'A' a little to one side, 'B' more to the other). Warm late-afternoon light. The camera angle that hides you or the house behind a post is skipped.
  const storyFit = (g, h, v) => { const T0 = performance.now(), ray = new T.Raycaster(), near = []; const P0 = new T.Vector3(g.x, 0, g.z);
    S3.traverse(o => { if (!(o.isMesh || o.isInstancedMesh) || !o.visible || o === sky || o.material && o.material.transparent) return; let a = o; while (a) { if (a === me.root) return; a = a.parent; }
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (bs.center.distanceTo(P0.setY(bs.center.y)) < bs.radius + 40) near.push(o); });
    const roof = []; for (let i = -6; i <= 6; i += 1.5) for (let j = -6; j <= 6; j += 1.5) { ray.set(new T.Vector3(h.x + i, 40, h.z + j), new T.Vector3(0, -1, 0)); const hit = ray.intersectObjects(near, false)[0]; if (hit && hit.point.y > 2.6) roof.push(hit.point.clone()); }
    const L = Math.hypot(g.fx, g.fz) || 1, fx = g.fx / L, fz = g.fz / L, fy = floorAt(g.x, g.z, GND) + TER.hAt(g.x, g.z); let Hc = 1.8; try { const b = new T.Box3().setFromObject(me.root); Hc = Math.max(1, Math.min(4, b.max.y - b.min.y)); } catch (e) {}
    const top = roof.length ? roof : [new T.Vector3(h.x, fy + 8.5, h.z)], feet = new T.Vector3(g.x, fy + 0.05, g.z), head = new T.Vector3(g.x, fy + Hc, g.z), cam = new T.PerspectiveCamera(50, 960 / 920, 0.5, 900), V = new T.Vector3();
    const ax = g.x + (h.x - g.x) * 0.3, az = g.z + (h.z - g.z) * 0.3, look = (pit) => { const dx = ax - cam.position.x, dz = az - cam.position.z, l = Math.hypot(dx, dz); cam.lookAt(cam.position.x + dx / l * 10, cam.position.y + Math.tan(pit) * 10, cam.position.z + dz / l * 10); cam.updateMatrixWorld(); };
    const ndc = p => V.copy(p).project(cam);
    let HC = null; const blocked = (to, house) => { const d = to.clone().sub(cam.position), D = d.length(); ray.set(cam.position, d.normalize()); ray.far = house ? D + 6 : D - 0.8; const hit = ray.intersectObjects(near, false)[0]; if (!hit) return false; if (!house) return true; return Math.hypot(hit.point.x - HC.x, hit.point.z - HC.z) > HC.r && hit.distance < D; };   // for the house: blocked only if the first thing hit is NOT the house itself
    const angs = v === 'B' ? [-0.35, -0.5, -0.65, -0.8, -0.95] : [0.15, 0.3, 0.45, 0.6, 0.75]; let best = null; const front = top.filter(p => p.y < fy + 7.2); const wall = []; { const F = front.length ? front : top, xs = F.map(p => p.x), zs = F.map(p => p.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, ex = (Math.max(...xs) - Math.min(...xs)) / 2 * 0.7; HC = { x: cx, z: cz, r: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 1.2 };
      for (const t of [-1, 0, 1]) for (const k of [1.6, 3.4, 5.2]) wall.push(new T.Vector3(cx + t * ex * Math.abs(fz), fy + k, cz + t * ex * Math.abs(fx))); } const OC = new Map(), cands = []; let hideT = [];
    for (const th of angs) { const dx = fx * Math.cos(th) - fz * Math.sin(th), dz = fx * Math.sin(th) + fz * Math.cos(th);
      for (let d = 4.5; d <= 8; d += 1) for (const ch of [0.95, 1.3]) for (let fov = 44; fov <= 62; fov += 3) { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(g.x + dx * d, fy + ch, g.z + dz * d);
        let lo = -0.4, hi = 0.8; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; look(m); const ty = Math.max(...top.map(p => ndc(p).y)); if (ty > 0.84) lo = m; else hi = m; } look((lo + hi) / 2);   // the roof's top at 84% up: ~8% sky above it
        const fyN = ndc(feet).y, hyN = ndc(head).y, xs = top.map(p => ndc(p).x); if (fyN < -0.9 || Math.max(...xs) > 0.97 || Math.min(...xs) < -0.97) continue;   // your feet with a strip of road under them, the whole house across
        const frac = (hyN - fyN) / 2, ok = th + '|' + d + '|' + ch; if (!OC.has(ok)) OC.set(ok, [[0.3, 0.55, 0.85].some(k => blocked(feet.clone().lerp(head, k))) ? 2 : 0, wall.filter(p => blocked(p, true)).length / Math.max(1, wall.length)]); const [occ, wb] = OC.get(ok);   // a post or tree in front of you or of your house costs a lot
        const sc = Math.abs(frac - 0.4) + occ + wb * 1.5 + Math.abs(fyN + 0.78) * 0.4; cands.push({ sc, frac, pos: cam.position.clone(), q: cam.quaternion.clone(), fov, th, d, ch }); } }
    { const n = new T.Vector3(g.x - h.x, 0, g.z - h.z).normalize(), F = front.length ? front : top, fr = Math.max(...F.map(p => (p.x - h.x) * n.x + (p.z - h.z) * n.z)), sr = new T.Raycaster();   // 8 Dec (Dev): no lamp post or tree between the camera and you or your house. The best few framings get a fine check: many rays across the photo, anything tall standing in front of the house costs
      const ds = []; for (const off of [-3, -1.5, 0, 1.5, 3]) for (const yy of [2.6, 5]) { const o2 = new T.Vector3(g.x - n.z * off, fy + yy, g.z + n.x * off); sr.set(o2, n.clone().negate()); sr.far = 30; const hh = sr.intersectObjects(near, false)[0]; if (hh) ds.push((hh.point.x - h.x) * n.x + (hh.point.z - h.z) * n.z); } ds.sort((a, b) => a - b); const wallD = ds.length ? ds[ds.length >> 1] : fr; sr.far = Infinity;   // where the house's front wall is
      const tri = []; hideT = []; { const v = new T.Vector3(), P = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; near.forEach(o => { const pa = o.geometry.attributes.position; if (!pa || o.isInstancedMesh) return; const ix = o.geometry.index, nT = ix ? ix.count / 3 : pa.count / 3; for (let t = 0; t < nT; t++) { let tall = false, inZone = true; for (let q = 0; q < 3; q++) { P[q].fromBufferAttribute(pa, ix ? ix.getX(t * 3 + q) : t * 3 + q).applyMatrix4(o.matrixWorld); if (P[q].y > fy + 1.6) tall = true; } const cx = (P[0].x + P[1].x + P[2].x) / 3, cz = (P[0].z + P[1].z + P[2].z) / 3; const lat = P.map(q => -q.x * n.z + q.z * n.x); if (!tall || Math.max(...lat) - Math.min(...lat) > 0.45 || Math.hypot(cx - g.x, cz - g.z) > 16 || (cx - h.x) * n.x + (cz - h.z) * n.z < wallD + 0.25) continue; for (const q of P) tri.push(q.x, Math.max(q.y, fy + 1.6), q.z); hideT.push([o, t]); } }); }   // only the tall bits standing in front of the house: one small mesh, so the check is quick
      const FM = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(tri, 3)), new T.MeshBasicMaterial({ side: T.DoubleSide })); FM.updateMatrixWorld(true);
      cands.sort((a, b) => a.sc - b.sc); for (const c of cands) { cam.position.copy(c.pos); cam.quaternion.copy(c.q); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); let hits = 0;
        for (let i = 0; i < 96; i++) for (let j = 0; j < 6; j++) { sr.setFromCamera({ x: -0.97 + i * 1.94 / 95, y: -0.3 + j * 0.2 }, cam); if (tri.length && sr.intersectObject(FM, false).length) hits++; }
        c.post = hits; c.sc2 = c.sc + Math.min(0.1, hits * 0.01); if (!best || c.sc2 < best.sc2) best = c; } FM.geometry.dispose(); best && (best.triN = tri.length / 9, best.wallD = wallD, best.fr = fr); }
    if (!best) { cam.fov = 50; cam.updateProjectionMatrix(); cam.position.set(g.x + fx * 9, fy + 1.6, g.z + fz * 9); look(0.25); best = { pos: cam.position.clone(), q: cam.quaternion.clone(), fov: 50 }; }
    cam.position.copy(best.pos); cam.quaternion.copy(best.q); cam.fov = best.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); D1.storyInfo = Object.assign({ ms: Math.round(performance.now() - T0), occ: [...OC.entries()].map(e => e[0] + ':' + e[1].map(v => +v.toFixed(2)).join('/')).join(' '), topNdc: Math.max(...top.map(p => ndc(p).y)), topPts: top.slice(0, 49).map(p => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)]), feetNdc: ndc(feet).y, roofN: roof.length, roofMax: roof.length ? Math.max(...roof.map(p => p.y)) : null, nearN: near.length, fy, Hc, house: [h.x, h.z], gate: [g.x, g.z] }, best); return { cam, fy, hideT }; };
  const wavePose = on => { let arm = null; me.root.traverse(o => { if (!arm && /arm-right/.test(o.name)) arm = o; }); if (!arm) return () => {}; const r0 = arm.rotation.clone(); if (on) { arm.rotation.z += D1.waveZ != null ? D1.waveZ : -1.8; arm.rotation.x += 0.25; } arm.updateMatrixWorld(true); return () => { arm.rotation.copy(r0); arm.updateMatrixWorld(true); }; };
  D1.story = async (v) => { v = v || 'A'; const h = meHome; if (!h) return null; const g = D1.gate(h); if (!g) return null; try { await document.fonts.load('700 80px Fredoka'); await document.fonts.load('500 40px Fredoka'); } catch (e) {}
    const PW = 960, PH2 = 920, fh = fixedHour, par = me.root.parent, pos = me.root.position.clone(), ry = me.root.rotation.y, vis = me.root.visible, hide = [arrows, ring, gateRing, car, ...(GF.glow ? [] : [])].filter(o => o && o.visible);
    hide.forEach(o => { o.visible = false; }); fixedHour = 16.4; applyTime(16.4); const wasX = px, wasZ = pz; stream(g.x, g.z, true); streamNature(g.x, g.z, true);
    S3.add(me.root); me.root.visible = true; try { me.play('idle'); me.step(0.6); } catch (e) {}
    me.root.position.set(g.x, floorAt(g.x, g.z, GND) + TER.hAt(g.x, g.z), g.z); me.root.updateMatrixWorld(true);
    const { cam, hideT } = storyFit(g, h, v); const undo = []; (hideT || []).forEach(([o, t]) => { const ge = o.geometry, ix = ge.index, pa = ge.attributes.position;   // 8 Dec (Dev): lamp posts and thin props in front of the house are left out of the photo
      if (ix) { const a = ix.array; undo.push(() => { a[t * 3 + 1] = s1; a[t * 3 + 2] = s2; ix.needsUpdate = true; }); const s1 = a[t * 3 + 1], s2 = a[t * 3 + 2]; a[t * 3 + 1] = a[t * 3 + 2] = a[t * 3]; ix.needsUpdate = true; }
      else { const a = pa.array, b = t * 9, keep = Array.from(a.subarray(b + 3, b + 9)); undo.push(() => { a.set(keep, b + 3); pa.needsUpdate = true; }); a[b + 3] = a[b + 6] = a[b]; a[b + 4] = a[b + 7] = a[b + 1]; a[b + 5] = a[b + 8] = a[b + 2]; pa.needsUpdate = true; } }); me.root.rotation.set(0, Math.atan2(cam.position.x - g.x, cam.position.z - g.z), 0); me.root.updateMatrixWorld(true); const unwave = wavePose(true);
    sky.position.set(cam.position.x, 0, cam.position.z);
    const rt = new T.WebGLRenderTarget(PW, PH2, { samples: 0 }); rt.texture.encoding = T.sRGBEncoding; const buf = new Uint8Array(PW * PH2 * 4), pr = R3.getRenderTarget(), ac = R3.autoClear;
    R3.autoClear = true; R3.setRenderTarget(rt); R3.render(S3, cam); R3.readRenderTargetPixels(rt, 0, 0, PW, PH2, buf); R3.setRenderTarget(pr); R3.autoClear = ac; rt.dispose(); unwave(); undo.forEach(f => f());
    me.root.position.copy(pos); me.root.rotation.set(0, ry, 0); me.root.visible = vis; if (par) par.add(me.root); hide.forEach(o => { o.visible = true; }); fixedHour = fh; tick(); px = wasX; pz = wasZ;
    const ph = document.createElement('canvas'); ph.width = PW; ph.height = PH2; const pg = ph.getContext('2d'), id = pg.createImageData(PW, PH2); for (let y = 0; y < PH2; y++) id.data.set(buf.subarray((PH2 - 1 - y) * PW * 4, (PH2 - y) * PW * 4), y * PW * 4); pg.putImageData(id, 0, 0);
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; const c = cv.getContext('2d'), F = 'Fredoka, Poppins, system-ui, sans-serif', BR = '#5a3a22';
    c.fillStyle = '#fbf3e4'; c.fillRect(0, 0, 1080, 1920); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = BR; c.font = `700 116px ${F}`; c.fillText('VINLAND', 540, 372); c.fillStyle = '#9a6b3f'; c.font = `500 40px ${F}`; c.fillText('A country built by its followers', 540, 430);   // safe zone: no text above y 250
    const rr = (x, y, w, hh, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r); c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    c.save(); c.shadowColor = 'rgba(90,58,34,.28)'; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = '#fff'; rr(46, 470, 988, PH2 + 28, 52); c.fill(); c.restore();
    c.save(); rr(60, 484, PW, PH2, 40); c.clip(); c.drawImage(ph, 60, 484); c.restore();
    let fs = 78; const name = '@' + h.user; c.font = `700 ${fs}px ${F}`; while (c.measureText(name).width > 960 && fs > 44) { fs -= 4; c.font = `700 ${fs}px ${F}`; }
    c.fillStyle = BR; c.fillText(name, 540, 1510); c.fillStyle = '#2b9b86'; c.font = `600 50px ${F}`; c.fillText('Citizen Nº ' + (h.cn || h.n || ''), 540, 1580);
    c.fillStyle = '#9a6b3f'; c.font = `500 44px ${F}`; c.fillText('Find yours: @buildacountry', 540, 1652);   // safe zone: all text ends above y 1670
    return await new Promise(r => cv.toBlob(b => r(b), 'image/png')); };
  Object.assign(CZ.front || {}, { giftReady: () => D1.giftReady() && !GF.gone, earned: () => D1.earned, giftAt: () => D1.giftAt(), giftTap: () => D1.giftTap(), carStrip: () => D1.carStrip(), story: v => D1.story(v), level: e => D1.level(e) });
  D1.st = st; D1.sv = sv; D1.TEST = TEST;
  D1.simE = () => 10 + (st().e || 0) + (st().gift ? 50 : 0);   // &day1 with no server: visit 10 + tasks + First Day stamp
  if (TEST) { D1.setEarned(D1.simE(), false); if (CO.n == null) { CO.today = D1.simE(); coinShow(100 + D1.simE()); } }   // ... and the wallet: welcome 100 + all that
  D1.fillMenu(); try { const gh = $('czGoHome'); if (gh) gh.style.display = 'none'; } catch (e) {}   // My home is the first row of the list now
})();

// 8 Dec (Dev): the in-game 3D view (CZ.v3) is parked on branch claude/see-in-3d; the big map's button opens the real 3D map (/map/) instead.

// ================= 8 Dec (Dev): SEE THE 3D MAP. The big map's button saves your spot on this phone and opens /map/ (3D) centred on it, your home picked =================
(() => {
  const b = document.querySelector('#czMapBig .s3'); if (!b) return;
  b.onclick = e => { e.stopPropagation(); const T = window.top;
    let url = '/map/?cozy&hud&lt&resume'; try { url = T.location.pathname + T.location.search; if (!/[?&]resume\b/.test(url)) url += (url.includes('?') ? '&' : '?') + 'resume'; } catch (er) {}
    const r = { x: +px.toFixed(2), z: +pz.toFixed(2), a: +me.root.rotation.y.toFixed(3), yaw: +yaw.toFixed(3), car: !!driving, t: Date.now(), u: meName || '', url };
    if (driving) { r.cx = +CAR.x.toFixed(2); r.cz = +CAR.z.toFixed(2); r.ca = +CAR.a.toFixed(3); }
    try { localStorage.setItem('vin_resume', JSON.stringify(r)); sessionStorage.setItem('vin_g2m', '1'); } catch (er) {}
    try { T.history.replaceState(null, '', url); } catch (er) {}   // going back (button or Android) lands on the game with &resume
    // the game's own loading screen, with its line, then the map (no white: the next page paints over this one)
    const L = document.createElement('div'); L.id = 'czLoad'; L.style.opacity = 0;
    L.innerHTML = '<div class="lc"><b>Life in Vinland</b><span class="ls">A country built by its followers</span></div><div class="lc lbx"><div class="lb"><i style="width:55%"></i></div><small>Flying to the map…</small></div>';
    L.style.position = 'fixed'; L.style.zIndex = 2147483000; document.body.appendChild(L); requestAnimationFrame(() => { L.style.opacity = 1; });   // on the page itself (the HUD layer is scaled)
    VTe('map3d_opened'); try { window.VT && VT.flush(); } catch (er) {}
    const map = '/map/?view=3d&from=game' + (meName ? '&home=' + encodeURIComponent(meName) : '') + '&at=' + px.toFixed(1) + ',' + pz.toFixed(1);
    setTimeout(() => { try { T.location.href = map; } catch (er) { location.href = map; } }, 300); };
  addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('#czLoad').forEach(x => { x.style.opacity = 0; setTimeout(() => x.remove(), 450); }); });   // back from the map at once (the phone kept the game)
})();

// ================= 9 Dec (Dev, STEP 1): LEVEL-UP CARD, LOCKED CHIPS =================
// The card: centred, 300 px, screen dimmed, the new level in a teal circle, the unlock(s), "Show me" and "Later", a little confetti and a happy
// sound. It never interrupts: driving, a Builder shift, Mira talking, a front screen or a panel → it waits (checked once a second, only while one waits).
// Level 2 belongs to the Day 1 gift: no card for it. Two levels at once: one card listing both. Mira talks only at Levels 3, 5 and 10 (on "Show me").
(() => {
  const L = window.VLEVELS; if (!L) return;
  const css = document.createElement('style'); css.textContent = `
#czLvUp { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(43,36,32,.38); } #czLvUp[hidden] { display: none; }
#czLvUp .lu { position: relative; zoom: var(--uiz, 1); width: 300px; box-sizing: border-box; padding: 24px 16px 12px; border-radius: 24px; background: var(--cz); box-shadow: 0 6px 0 var(--czE), 0 18px 40px rgba(40,20,10,.28); text-align: center; color: var(--br); font-family: var(--FR); }
#czLvUp .bd { width: 56px; height: 56px; margin: 0 auto 8px; border-radius: 50%; background: #2b9b86; color: #fff; display: grid; place-items: center; font: 700 26px var(--FR); box-shadow: 0 0 0 4px #d9efe9; }
#czLvUp h3 { margin: 0 0 12px; font: 700 22px var(--FR); } #czLvUp .ul[hidden] + .go { margin-top: 16px; }
#czLvUp .ul[hidden] { display: none; } #czLvUp .ul { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
#czLvUp .ur { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: 14px; background: #f6ead3; text-align: left; }
#czLvUp .ur .ic { flex: none; width: 36px; height: 36px; border-radius: 10px; background: #d9efe9; color: #2b9b86; display: grid; place-items: center; } #czLvUp .ur .ic svg { width: 22px; height: 22px; }
#czLvUp .ur b { display: block; font: 600 14px var(--FR); } #czLvUp .ur small { display: block; font: 500 12px var(--FR); color: var(--br2); }
#czLvUp .ur small.soon { display: inline-block; margin-top: 2px; height: 20px; line-height: 20px; padding: 0 8px; border-radius: 10px; background: #fbe3b4; color: #8a5a12; font-weight: 600; }   /* 9 Dec (Dev): not built yet */
#czLvUp .bd svg { width: 30px; height: 30px; }
#czLvUp .go { all: unset; box-sizing: border-box; display: block; width: 100%; height: 44px; line-height: 44px; border-radius: 22px; background: #2b9b86; box-shadow: inset 0 -4px 0 #1f7466; color: #fff; font: 600 16px var(--FR); cursor: pointer; }
#czLvUp .lt { all: unset; display: inline-block; margin-top: 8px; padding: 4px 8px; font: 500 13px var(--FR); color: var(--br2); text-decoration: underline; cursor: pointer; }
#czLvUp .cf { position: absolute; width: 7px; height: 11px; border-radius: 2px; pointer-events: none; transform: rotate(var(--r)); animation: czCf 2.4s ease-in-out infinite alternate; }
@keyframes czCf { from { transform: translateY(0) rotate(var(--r)); } to { transform: translateY(-6px) rotate(calc(var(--r) + 40deg)); } }
.czLock { all: unset; position: absolute; z-index: 5; left: 0; top: 0; zoom: var(--uiz, 1); height: 30px; padding: 0 12px 0 8px; box-sizing: border-box; display: flex; align-items: center; gap: 4px; border-radius: 15px; background: var(--cz); box-shadow: 0 3px 0 var(--czE), 0 6px 14px rgba(40,20,10,.18); color: var(--br); font: 600 12px var(--FR); white-space: nowrap; cursor: pointer; will-change: transform; }
.czLock svg { width: 18px; height: 18px; } .czLock[hidden] { display: none; }
.cine .czLock, .front .czLock, #cozy.panel .czLock { display: none; }`;
  document.head.appendChild(css);
  const card = document.createElement('div'); card.id = 'czLvUp'; card.hidden = true; root.appendChild(card);
  const Q = []; let qT = 0, showing = null;
  const BIG = { 3: true, 5: true, 10: true };
  const busy = () => driving || (CZ.mira && CZ.mira.on) || (typeof CINE !== 'undefined' && CINE.on) || (window.VFRONT && VFRONT.on) || (CZ.pan && CZ.pan.on) || (CZ.lobby && CZ.lobby.on)
    || (typeof WV !== 'undefined' && WV.on) || (typeof BLD !== 'undefined' && BLD && BLD.carry > 0) || (CZ.day1 && CZ.day1.flying && CZ.day1.flying()) || root.classList.contains('cine') || !!showing;
  CZ.lvBusy = busy;
  const rowsFor = (a, b) => { const out = []; for (let n = a + 1; n <= b; n++) { if (n === 2) continue; out.push({ n, icon: L.ICON[n] || 'star', name: L.NAME[n] || 'Level ' + n, line: L.LINE[n] || 'Keep playing: more is coming', built: L.built(n) }); } return out; };
  CZ.levelUp = (from, to) => { const rows = rowsFor(from, to); if (!rows.length) return; Q.push({ to, rows }); pump(); };   // Level 2 alone (the Day 1 gift): nothing here
  function pump() { if (showing || !Q.length) return; if (busy()) { if (!qT) qT = setInterval(pump, 1000); return; } clearInterval(qT); qT = 0;
    if (Q[0].open) { show(Q.shift()); return; }   // an "… is open!" card goes on its own
    const lv = Q.filter(q => !q.open); Q.splice(0, Q.length, ...Q.filter(q => q.open));
    const j = lv.reduce((a, b) => ({ to: Math.max(a.to, b.to), rows: a.rows.concat(b.rows) }));   // every level waiting: one card
    show(j); }
  // 9 Dec (Dev): a level passed while its feature was not built is remembered here (this phone); the day it ships you get "… is open!" once
  CZ.lvSeen = n => { const soon = LS.get('vin_lvsoon') || [], left = [];
    for (const l of soon) { if (l <= n && L.built(l)) Q.push({ open: true, to: l, rows: [{ n: l, icon: L.ICON[l] || 'star', name: L.NAME[l], line: L.LINE[l], built: true }] }); else left.push(l); }
    for (const l of [...new Set(Object.values(L.UNLOCKS))]) if (l <= n && l > 2 && !L.built(l) && !left.includes(l)) left.push(l);
    if (left.join() !== soon.join()) LS.set('vin_lvsoon', left); if (Q.some(q => q.open)) pump(); };
  function show(j) { showing = j; const n = j.to;
    const anyBuilt = j.rows.some(r => r.built), r0 = j.rows[0];   // 9 Dec (Dev): nothing built yet → "Coming soon" and one button, "Got it"
    card.innerHTML = `<div class="lu" role="dialog" aria-label="${j.open ? esc(r0.line) : 'Level ' + n}">${j.open ? `<div class="bd">${L.svg(r0.icon)}</div><h3>${esc(r0.line)}!</h3>` : `<div class="bd">${n}</div><h3>Level ${n}!</h3>`}<div class="ul"${j.open ? ' hidden' : ''}>${j.rows.map(r => `<div class="ur"><span class="ic">${L.svg(r.icon)}</span><span><b>${r.n === n || j.rows.length === 1 ? esc(r.name) : 'Level ' + r.n + ' · ' + esc(r.name)}</b>${j.open ? '<small>Now open</small>' : r.built ? '<small>Unlocked</small>' : '<small class="soon">Coming soon</small>'}</span></div>`).join('')}</div>${anyBuilt ? '<button class="go" type="button">Show me</button><button class="lt" type="button">Later</button>' : '<button class="go" type="button">Got it</button>'}</div>`;
    const lu = card.querySelector('.lu'), C = ['#FFC446', '#2b9b86', '#ff8fb1'];   // a little confetti round the top of the card (only while it is open)
    [[34, 18], [70, 44], [96, 12], [204, 14], [232, 46], [266, 20], [52, 74], [250, 78]].forEach(([x, y], k) => { const c = document.createElement('i'); c.className = 'cf'; c.style.left = x + 'px'; c.style.top = y + 'px'; c.style.background = C[k % 3]; c.style.setProperty('--r', ((k * 47) % 90 - 45) + 'deg'); c.style.animationDelay = (-k * 0.3).toFixed(1) + 's'; lu.appendChild(c); });   // a few pieces round the top, clear of the text
    card.hidden = false; try { [0, 140, 280].forEach((d, k) => setTimeout(() => SFX.build && SFX.build(0, 1 + k), d)); } catch (e) {}
    const lt = card.querySelector('.lt'); if (lt) lt.onclick = close; card.querySelector('.go').onclick = () => { close(); if (anyBuilt) showMe(j); else gotIt(j); }; card.onclick = e => { if (e.target === card) close(); }; }
  function gotIt(j) { const big = j.rows.filter(r => BIG[r.n] && !r.built).pop(); if (big && CZ.mira && CZ.mira.talk) CZ.mira.talk([big.n === 3 ? 'The Job Centre opens soon. Keep exploring!' : "New jobs are coming soon. You're ready for them!"], () => {}); }   // Levels 3, 5 and 10 while their places are not built (9 Dec, Dev)
  function close() { card.hidden = true; card.innerHTML = ''; showing = null; setTimeout(pump, 300); }
  // Show me: the Job Centre gets the arrows; other things open your profile card (their places are not built yet). Big levels: Mira says it.
  function showMe(j) { const B = j.rows.filter(r => r.built), top = B[B.length - 1], say = { 3: ['The Job Centre is open!', 'Follow the arrows. Pick a job and get paid in Vera.'], 5: ['New jobs are open: Farmer and Bus Driver.', 'Have a look at the Job Centre.'], 10: ['Level 10! Special jobs are open.', 'You are one of Vinland’s best citizens now.'] };
    const go = () => { if (top.n === 3 && CZ.jobCentre && CZ.day1 && CZ.day1.guideTo) CZ.day1.guideTo(CZ.jobCentre.x, CZ.jobCentre.z); else { const c = $('czCit'); if (c) c.click(); } };
    if (top.n === 3 && CZ.week && CZ.week.jobIntro && CZ.week.jobIntro()) return;   /* 10 Dec (STEP 6): in the first week, Mira's Day 3 intro is the Job Centre's one (not two) */
    const big = B.find(r => BIG[r.n]); if (big && CZ.mira && CZ.mira.talk) CZ.mira.talk(say[big.n], go); else go(); }
  // ---- locked chips: a feature you can see but not use yet. "Opens at Level N"; tap → Mira's hint.
  const LOCKS = CZ.locks = [];
  CZ.addLock = (o) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'czLock'; b.hidden = true; b.innerHTML = L.svg('lock') + 'Opens at Level ' + o.lv; b.onclick = e => { e.stopPropagation(); const ob = LOCKS.find(x => x.el === b); if (CZ.mira && CZ.mira.hint) CZ.mira.hint(ob && ob.soon ? (o.soonHint || 'Opening soon. Keep exploring!') : (o.hint || 'Reach Level ' + o.lv + ' first.')); }; root.appendChild(b); LOCKS.push(Object.assign({ el: b, on: false }, o)); };
  const V = new T.Vector3(); let lockT = 0, TR0 = { t: 0, b: 0 };
  const topRow = () => { const n = performance.now(); if (n - TR0.t > 1000) { TR0.t = n; TR0.b = ['czCit', 'czPurse', 'czMe'].map(id => document.getElementById(id)).filter(e => e && e.offsetParent).reduce((b, e) => Math.max(b, e.getBoundingClientRect().bottom), 0); } return TR0.b; };   // the bottom of the top HUD row (pill, coins, menu); the round map in the corner is kept clear by onHud
  function lockTick() { const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1, lv = CZ.lvl ? Math.max(CZ.lvl.shown, CZ.lvl.floor) : 1; let near = false;
    for (const o of LOCKS) { const soon = lv >= o.lv && !(L.FEATURES[o.key] && L.FEATURES[o.key].built), d = Math.hypot(o.x - px, o.z - pz), want = d < 45 && (lv < o.lv || soon) && !driving; if (want) near = true;
      if (want && o.soon !== soon) { o.soon = soon; o.w = 0; o.el.innerHTML = L.svg('lock') + (soon ? 'Opening soon' : 'Opens at Level ' + o.lv); }   // 9 Dec (Dev): your level is there but the place is not built yet
      if (!want) { o.el.hidden = true; continue; } V.set(o.x, o.y || 3, o.z).project(CAM); if (V.z > 1 || Math.abs(V.x) > 0.95 || Math.abs(V.y) > 0.95) { o.el.hidden = true; continue; }   // the door is off screen: no chip
      // 9 Dec (Dev): pinned to the building, just above the door (its bottom on the door top), fixed size. Never in the top HUD row, never on any HUD piece: hidden instead.
      const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight, w = (o.w || 130) * z, h = 30 * z;
      if (y - h < topRow() + 8 || onHud(x, y, w, h)) { o.el.hidden = true; continue; }
      o.el.hidden = false; if (!o.w) o.w = o.el.offsetWidth; o.el.style.transform = `translate(${(x / z - o.w / 2).toFixed(1)}px,${(y / z - 30).toFixed(1)}px)`; }
    clearTimeout(lockT); lockT = setTimeout(lockTick, near ? 66 : 1000); }   // ~15 times a second only while a chip is near; else once a second
  // the Job Centre (Level 3). 9 Dec: Dev picks the building (A: the empty corner building on Citizens' Plaza, B: the Library); A until then.
  // 9 Dec (Dev picked A): the corner building with the green awning on Citizens' Plaza. Door at x −52.5 under the awning (shop front z 61.6); the arrows end just outside it.
  CZ.jobCentre = { x: -52.5, z: 64 };
  CZ.addLock({ key: 'jobCentre', lv: L.UNLOCKS.jobCentre, x: -52.5, z: 62.4, y: 0.8, hint: 'Reach Level 3 to get a job here. Missions help!', soonHint: 'The Job Centre opens soon. Keep exploring!' });
  // its sign: "JOB CENTRE", cream letters on teal, standing on the awning (awning x −56.5…−43.5, top 2.6 m), readable from across the plaza
  { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 168; const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const draw = () => { const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 168); c.fillStyle = '#fff4dc'; c.beginPath(); c.roundRect ? c.roundRect(0, 0, 1024, 168, 28) : c.rect(0, 0, 1024, 168); c.fill();
      c.fillStyle = '#2b9b86'; c.beginPath(); c.roundRect ? c.roundRect(12, 12, 1000, 144, 20) : c.rect(12, 12, 1000, 144); c.fill();
      c.fillStyle = '#fff4dc'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 104px Fredoka, Poppins, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '8px'; c.fillText('JOB CENTRE', 512, 90); tex.needsUpdate = true; };
    draw(); try { document.fonts.load('700 104px Fredoka').then(draw, () => {}); } catch (e) {}
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true }), bmat = new T.MeshLambertMaterial({ color: 0x1f7666 });
    const sign = (k, x, y, z, ry) => { const g = new T.Group(), face = new T.Mesh(new T.PlaneGeometry(7.6, 1.25), mat), back = new T.Mesh(new T.BoxGeometry(7.5, 1.15, 0.1), bmat);
      face.position.z = 0.06; g.add(back, face); g.scale.setScalar(k); g.position.set(x, y, z); g.rotation.y = ry; S3.add(g); return g; };
    CZ.jobSign = [sign(1, -50, 3.3, 62.0, 0),   // the front, on the awning
      sign(0.9, -48.5, 3.8, 55.4, Math.PI)]; }   // 9 Dec (Dev): a smaller one on the back wall (z 55.5), facing the fountain
  lockTick();
})();
// ===== STEP 4 (9 Dec, Dev): JOB CENTRE + DELIVERY DRIVER =====
// The Job Centre (building A, Citizens' Plaza) opens at Level 3: walk up, "Go inside", pick a job (one at a time; changing = once a day).
// Delivery Driver: the depot is at the Transport Hub. Drive it yourself (8 Vera a parcel + speed bonus) or send the van (5 parcels, 4 each, 10 min).
// Each parcel goes to a REAL citizen's home 150-400 m away (never the founders, never yours). The server starts each parcel, checks the time
// (too fast for a car = no pay), pays by rank (Trainee/Worker/Senior/Manager), counts the daily 40 and gives the promotion gifts (social/index.ts).
// No timer: you stop when you want. Plain HTML cards (zoomed with the UI); nothing runs per frame while idle.
(() => {
  const L = window.VLEVELS, D1 = CZ.day1, M = () => CZ.mira, FOUNDERS = ['_mrdevsingh', 'padhalikhajaatt'];
  const JC = { x: -52.5, z: 63.2 };                                 // the Job Centre door (the same spot the arrows and the lock chip use)
  const hub = MDX.places.find(q => q[0] === 'Transport Hub'), DEP = hub ? (() => { const p = roadNear(hub[1] + hub[3] / 2, hub[2] + hub[4] / 2); return { x: p[0], z: p[1] }; })() : null;
  const RNK = { Trainee: 0, Worker: 50, Senior: 200, Manager: 500 }, NEXT = { Trainee: 'Worker', Worker: 'Senior', Senior: 'Manager' };
  const J = CZ.jobs = { on: false };
  const lvNow = () => Math.max(CZ.lvl ? CZ.lvl.shown : 1, CZ.lvl ? CZ.lvl.floor : 1);
  const jobOpen = () => lvNow() >= L.UNLOCKS.jobCentre && L.FEATURES.jobCentre.built;
  const isDriver = () => !!(CZ.job && CZ.job.job === 'driver');
  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = VI.jobs;
  const CAP = VI.raw.cap;
  const COIN = VI.raw.coin;
  const GIFT = VI.raw.gift;
  const BADGE = VI.raw.badge;
  const css = document.createElement('style'); css.textContent = `
.czJ { position: absolute; z-index: 9; zoom: var(--uiz, 1); font-family: var(--FR, Fredoka, sans-serif); color: #5a3e2b; box-sizing: border-box; }
.czJ[hidden], .czJdim[hidden] { display: none; }
.czJdim { position: absolute; inset: 0; z-index: 8;   /* over the HUD too, like the mockup */ background: rgba(90,62,43,.34); }
.czJ.cd { background: #fff8ec; border-radius: 22px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
.czJ button { font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.czJ .bk { flex: none; width: 36px; height: 36px; border: 0; border-radius: 18px; background: #f2e6d0; color: #5a3e2b; display: grid; place-items: center; padding: 0; } .czJ .bk svg { width: 16px; height: 16px; }
.czJ .tl { margin: 0; font-size: 18px; font-weight: 700; } .czJ .sb { font-size: 12px; color: #8a6d55; } .czJ .mu { color: #8a6d55; }
.czJ .teal { height: 44px; padding: 0 22px; border: 0; border-radius: 22px; background: #2b9b86; box-shadow: 0 3px 0 #217a69; color: #fff; font-size: 15px; font-weight: 600; }
.czJ .yel { height: 44px; padding: 0 24px; border: 0; border-radius: 22px; background: #ffc23d; box-shadow: 0 3px 0 #e0a21f; color: #5a3e2b; font-size: 15px; font-weight: 700; }
.czJ .lnk { height: 44px; padding: 0 12px; border: 0; background: none; color: #8a6d55; font-size: 14px; font-weight: 500; }
.czJ button:active { transform: translateY(2px); box-shadow: none; } .czJ button[disabled] { cursor: default; transform: none; }
/* job board */
#czJBoard { left: 50%; top: calc(var(--e, 16px) + var(--st, 0px)); transform: translateX(-50%); width: 600px; padding: 12px 16px 14px; display: flex; flex-direction: column; gap: 8px; }
#czJBoard .hd { display: flex; align-items: center; gap: 10px; } #czJBoard .hd > span { display: flex; flex-direction: column; line-height: 1.15; flex: 1; }
#czJBoard .gr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
#czJBoard .jb { padding: 12px; border-radius: 16px; background: #fff; box-shadow: 0 2px 0 #ecdcbf; display: flex; flex-direction: column; gap: 8px; }
#czJBoard .jt { display: flex; align-items: center; gap: 10px; } #czJBoard .ji { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; } #czJBoard .ji svg { width: 22px; height: 22px; }
#czJBoard .jn { display: flex; flex-direction: column; line-height: 1.2; } #czJBoard .jn b { font-size: 15px; font-weight: 700; }
#czJBoard .ch { display: flex; gap: 6px; flex-wrap: wrap; } #czJBoard .ch span { display: inline-block; flex: none; width: auto; padding: 3px 8px; border-radius: 10px; background: #f6ead3; font-size: 12px; } #czJBoard .ch .pay { background: #e3f1ec; color: #1d6e5f; font-weight: 600; }
#czJBoard .ds { font-size: 12px; color: #6f5440; }
#czJBoard .jb .teal { height: 44px; border-radius: 22px; font-size: 14px; padding: 0; } #czJBoard .jb .soon { height: 44px; border: 0; border-radius: 22px; background: #f3e9d8; color: #8a7461; font-size: 14px; font-weight: 600; }
#czJBoard .jb .mine { height: 44px; border-radius: 22px; display: flex; align-items: center; justify-content: center; gap: 6px; background: #e3f1ec; color: #1d6e5f; font-size: 14px; font-weight: 600; }
#czJBoard .ft { display: flex; gap: 8px; } #czJBoard .ft span { flex: 1; height: 32px; display: flex; align-items: center; gap: 6px; padding: 0 10px; border-radius: 12px; background: #f3e9d8; color: #8a7461; font-size: 12px; } #czJBoard .ft svg { width: 13px; height: 13px; flex: none; } #czJBoard .ft strong { font-weight: 600; }
#czJBoard .msg { font-size: 13px; font-weight: 600; color: #a4532a; text-align: center; } #czJBoard .msg:empty { display: none; }
/* depot */
#czJDepot { left: 50%; top: calc(var(--e, 16px) + var(--st, 0px)); transform: translateX(-50%); width: 440px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
#czJDepot .hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; } #czJDepot .hd > span { display: flex; align-items: baseline; gap: 10px; flex: 1; }
#czJDepot .gr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
#czJDepot .op { padding: 12px; border: 2px solid transparent; border-radius: 16px; background: #fff; box-shadow: 0 2px 0 #ecdcbf; color: #5a3e2b; text-align: left; display: flex; flex-direction: column; gap: 6px; } #czJDepot .op.on { border-color: #2b9b86; }
#czJDepot .op svg { width: 26px; height: 22px; } #czJDepot .op b { font-size: 15px; font-weight: 700; } #czJDepot .op .p { font-size: 12px; color: #1d6e5f; font-weight: 600; } #czJDepot .op .s { font-size: 12px; color: #8a6d55; }
#czJDepot .op[disabled] { opacity: .6; } #czJDepot .op .ic1 { color: #2b9b86; } #czJDepot .op .ic2 { color: #b5791a; }
#czJDepot .fo { display: flex; align-items: center; justify-content: space-between; gap: 12px; } #czJDepot .fo span { flex: 1; font-size: 12px; color: #8a6d55; } #czJDepot .fo button { flex: none; white-space: nowrap; }
/* on a shift */
#czJObj { left: 50%; top: calc(var(--e, 16px) + var(--st, 0px)); transform: translateX(-50%); height: 44px; display: flex; align-items: center; gap: 8px; padding: 0 14px 0 6px; border-radius: 22px; background: #fff8ec; box-shadow: 0 3px 0 #e2d1b1; white-space: nowrap; z-index: 4; }
#czJObj .ic { width: 32px; height: 32px; border-radius: 16px; background: #fff0c9; color: #b5791a; display: grid; place-items: center; } #czJObj .ic svg { width: 18px; height: 18px; }
#czJObj > span:last-child { display: flex; flex-direction: column; line-height: 1.15; } #czJObj b { font-size: 13px; font-weight: 600; } #czJObj small { font-size: 11px; color: #8a6d55; }
#czJChip { left: calc(16px + var(--l, 0px)); top: calc(64px + var(--t, 0px)); width: 214px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; border-radius: 16px; background: #fff8ec; box-shadow: 0 3px 0 #e2d1b1; z-index: 4; }
#czJChip .r1 { display: flex; align-items: center; justify-content: space-between; } #czJChip .r1 > span { font-size: 12px; font-weight: 700; color: #2b9b86; letter-spacing: .3px; }
#czJChip .end { height: 26px; padding: 0 10px; border: 2px solid #2b9b86; border-radius: 13px; background: #fff8ec; color: #1d6e5f; font-size: 12px; font-weight: 600; position: relative; } #czJChip .end::before { content: ''; position: absolute; inset: -9px -4px; }
#czJChip .r2 { font-size: 14px; font-weight: 600; } #czJChip .up { font-size: 12px; font-weight: 600; color: #a4532a; } #czJChip .up:empty { display: none; }
#czJChip .tr { height: 6px; border-radius: 3px; background: #ecdcbf; overflow: hidden; } #czJChip .tr i { display: block; height: 6px; background: #ffc23d; border-radius: 3px; transition: width .6s; } #czJChip small { font-size: 11px; color: #8a6d55; }
#czJPop { left: 50%; top: 40%; transform: translate(-50%, 0); font-size: 22px; font-weight: 700; color: #b5791a; text-shadow: 0 2px 0 #fff8ec; pointer-events: none; z-index: 6; opacity: 0; }
#czJPop.go { animation: czJPop 1.1s ease-out; } @keyframes czJPop { 0% { opacity: 0; transform: translate(-50%, 10px) scale(.8); } 15% { opacity: 1; transform: translate(-50%, 0) scale(1.1); } 70% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -30px); } }
/* summary + promotion */
#czJSum, #czJPro { left: 50%; top: calc(64px + var(--t, 0px));   /* 9 Dec (Dev): below the top HUD row, so the Vera pill stays clear */ transform: translateX(-50%); padding: 16px 24px; display: flex; flex-direction: column; align-items: center; gap: 12px; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czJSum { width: 440px; } #czJPro { width: 460px; }
.czJ .ttl { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; } .czJ .ttl b { font-size: 22px; font-weight: 700; } .czJ .ttl span { font-size: 13px; color: #8a6d55; }
#czJSum .st { display: flex; gap: 8px; width: 100%; } #czJSum .st div { flex: 1; padding: 8px; border-radius: 14px; background: #f6ead3; display: flex; flex-direction: column; align-items: center; gap: 2px; }
#czJSum .st b { font-size: 22px; font-weight: 700; } #czJSum .st .v { color: #b5791a; } #czJSum .st span { font-size: 12px; color: #8a6d55; }
#czJSum .nx { width: 100%; display: flex; flex-direction: column; gap: 4px; } #czJSum .nx .rw { display: flex; justify-content: space-between; font-size: 13px; } #czJSum .nx .rw b { font-weight: 600; }
#czJSum .tr { height: 8px; border-radius: 4px; background: #ecdcbf; overflow: hidden; } #czJSum .tr i { display: block; height: 8px; background: #ffc23d; border-radius: 4px; }
#czJSum .ci { font-size: 13px; color: #1d6e5f; background: #e3f1ec; padding: 4px 12px; border-radius: 12px; }
#czJSum .bt { display: flex; align-items: center; gap: 16px; }
#czJPro .ttl .k { font-size: 13px; font-weight: 600; color: #2b9b86; letter-spacing: .5px; } #czJPro .ttl b { font-size: 24px; }
#czJPro .tw { display: flex; gap: 8px; width: 100%; } #czJPro .tw div { flex: 1; padding: 8px 12px; border-radius: 14px; background: #f6ead3; display: flex; align-items: center; gap: 8px; }
#czJPro .tw span { display: flex; flex-direction: column; line-height: 1.2; } #czJPro .tw b { font-size: 14px; font-weight: 600; } #czJPro .tw small { font-size: 12px; color: #8a6d55; }
#czJPro .gf { display: flex; align-items: center; gap: 12px; padding: 8px 16px; border-radius: 16px; background: #fff0c9; width: 100%; box-sizing: border-box; } #czJPro .gf b { font-size: 15px; font-weight: 600; } #czJPro .gf .am { font-size: 16px; font-weight: 700; color: #b5791a; }
#czJPro .cf { position: absolute; width: 10px; height: 10px; border-radius: 2px; pointer-events: none; }`;
  document.head.appendChild(css);
  const el = (id, cls) => { const e = document.createElement('div'); e.id = id; e.className = 'czJ ' + (cls || ''); e.hidden = true; e.addEventListener('pointerdown', ev => ev.stopPropagation()); root.appendChild(e); return e; };
  const dim = document.createElement('div'); dim.className = 'czJdim'; dim.hidden = true; root.appendChild(dim);
  const board = el('czJBoard', 'cd'), depot = el('czJDepot', 'cd'), obj = el('czJObj'), chip = el('czJChip'), pop = el('czJPop'), sum = el('czJSum'), pro = el('czJPro');
  const hideAll = () => { [board, depot, sum, pro].forEach(e => { e.hidden = true; }); dim.hidden = true; };
  const freeze = () => { for (const k in keys) keys[k] = false; };
  const post = b => { const se = SESS(); if (!se) return Promise.resolve({ ok: false, error: 'no session' }); return capi(Object.assign({ token: se.token }, b)).catch(() => null); };
  const fromServer = r => { if (!r) return; if (r.coins != null) coinShow(r.coins, true); if (r.vera_earned != null && D1) D1.setEarned(r.vera_earned, true);
    if (r.n != null && CZ.job) Object.assign(CZ.job, { n: r.n, rank: r.rank, next: r.next, rate: r.rate || CZ.job.rate, paid_today: r.paid_today, unpaid: r.paid_today != null && r.paid_today >= (r.daily || 40) }); };
  J.fromWallet = r => { if (!r || !('job' in r)) return; const had = CZ.job && CZ.job.job; CZ.job = r.job; if ((CZ.job && CZ.job.job) !== had && CZ.myDress) CZ.myDress(); };
  // everyone's job for name tags and the cap (public list), every 5 minutes
  const loadJobs = () => capi({ action: 'jobs' }).then(r => { if (r && r.ok && r.jobs) { CZ.JOBS = r.jobs; try { refreshPeople(); } catch (e) {} } }).catch(() => {}); loadJobs(); setInterval(() => { if (!document.hidden) loadJobs(); }, 300000);

  // ---- the job board ----
  function openBoard(msg) { if (!jobOpen()) return; hideAll(); freeze(); dim.hidden = false; const mine = isDriver();
    board.innerHTML = `<div class="hd"><button type="button" class="bk" aria-label="Back">${SVG(I.back)}</button><span><h2 class="tl">Job Centre</h2><span class="sb">Pick a job. You can switch once a day.</span></span></div>
      <div class="gr"><div class="jb"><div class="jt"><span class="ji" style="background:#fff0c9;color:#b5791a">${SVG(I.van)}</span><span class="jn"><b>Delivery Driver</b><span class="sb">Depot · Transport Hub</span></span></div>
        <div class="ch"><span class="pay">${(CZ.job && CZ.job.rate && CZ.job.rate.drive) || 8} Vera a parcel</span><span>5–10 min shifts</span></div><span class="ds">Drive parcels to real citizens' homes.</span>
        ${mine ? `<span class="mine">${CAP}Your job · ${CZ.job.rank}</span>` : '<button type="button" class="teal ap">Apply</button>'}</div>
       <div class="jb"><div class="jt"><span class="ji" style="background:#e3f1ec;color:#2b9b86">${SVG(I.bag)}</span><span class="jn"><b>Shop Assistant</b><span class="sb">The Mall</span></span></div>
        <div class="ch"><span class="pay">3 Vera an order</span><span>No driving</span></div><span class="ds">Serve customers at the counter.</span><button type="button" class="soon" disabled>Coming soon</button></div></div>
      <div class="ft"><span>${SVG(I.lock)}<strong>Farmer</strong> · Level 5 · Coming soon</span><span>${SVG(I.lock)}<strong>Bus Driver</strong> · Level 5 · Coming soon</span></div><div class="msg"></div>`;
    board.querySelector('.msg').textContent = msg || ''; board.hidden = false;
    board.querySelector('.bk').onclick = () => hideAll();
    const ap = board.querySelector('.ap'); if (ap) ap.onclick = apply; }
  async function apply() { const msg = board.querySelector('.msg'), ap = board.querySelector('.ap'); if (!SESS()) { msg.textContent = 'Log in first to get a job.'; return; } ap.disabled = true; ap.textContent = 'Applying…';
    const r = await post({ action: 'job_apply', job: 'driver' }); ap.disabled = false; ap.textContent = 'Apply';
    if (!r || !r.ok) { msg.textContent = r && r.error === 'switch' ? 'You can switch again tomorrow.' : r && r.msg ? r.msg : 'That did not work. Try again.'; return; }
    CZ.job = r.job; VTe(r.switched ? 'job_switch' : 'job_apply', { job: 'driver' }); if (CZ.myDress) CZ.myDress(); try { refreshPeople(); } catch (e) {} hideAll(); hired(); }
  function hired() { if (!M() || !M().talk) return; M().talk(['Welcome to the team, Delivery Driver! Your depot is at the Transport Hub.'], null,
      { box: `<div class="cp">${CAP}<span>New uniform: <strong>driver's cap</strong> (everyone can see it)</span></div>`, btns: [{ t: 'Take me to work', cb: toDepot }, { t: 'Later', link: true }] }); }
  const toDepot = () => { if (!DEP) return; busTo(DEP.x, DEP.z, 'Free bus: Depot · Transport Hub', () => setTimeout(openDepot, 900)); };   // the ride to work is free

  // ---- the depot ----
  let pick = 'drive';
  J.toDepot = m => { if (m) pick = m; if (SH.on) return false; if (atDepot()) openDepot(); else toDepot(); return true; };   /* 9 Dec (STEP 5): a Work mission's Go */
  function openDepot() { if (!isDriver()) return; hideAll(); freeze(); const j = CZ.job, v = j.van, vMin = v ? Math.max(0, Math.ceil((Date.parse(v.ready_at) - Date.now()) / 60000)) : 0; if (v) pick = 'drive';
    depot.innerHTML = `<div class="hd"><span><h2 class="tl">Start a shift</h2><span class="sb">Delivery Driver · ${j.rank}</span></span><button type="button" class="bk" aria-label="Close">${SVG(I.x)}</button></div>
      <div class="gr"><button type="button" class="op${pick === 'drive' ? ' on' : ''}" data-m="drive"><span class="ic1">${SVG(I.van)}</span><b>Drive it yourself</b><span class="p">${j.rate.drive} Vera a parcel + speed bonus</span><span class="s">Load, drive, deliver</span></button>
       <button type="button" class="op${pick === 'van' ? ' on' : ''}" data-m="van"${v ? ' disabled' : ''}><span class="ic2">${SVG(I.clock)}</span><b>Send the van</b><span class="p">${j.rate.van} Vera a parcel</span><span class="s">${v ? (vMin ? 'The van is out · back in ' + vMin + ' min' : 'The van is back: collect it') : 'Ready in 10 min, collect later'}</span></button></div>
      <div class="fo"><span>Stop any time. You keep everything you earn.</span><button type="button" class="yel go">${pick === 'van' ? 'Send the van' : 'Start shift'}</button></div>`;
    depot.hidden = false; depot.querySelector('.bk').onclick = () => hideAll();
    depot.querySelectorAll('.op').forEach(b => b.onclick = () => { if (b.disabled) return; pick = b.dataset.m; openDepot(); });
    depot.querySelector('.go').onclick = () => { hideAll(); if (pick === 'van') sendVan(); else startShift(); }; }
  const atDepot = () => DEP && Math.hypot(px - DEP.x, pz - DEP.z) < 14;

  // ---- parcels: real homes 150-400 m away (never the founders, never yours) ----
  function homesNear(x, z, n, skip) { const me = String(meName || '').toLowerCase(), out = [], cand = [];
    for (const h of homes) { if (!h.user || h.status !== 'active') continue; const u = h.user.toLowerCase(); if (u === me || FOUNDERS.includes(u) || (skip && skip.has(u))) continue; const d = Math.hypot(h.x - x, h.z - z); if (d >= 150 && d <= 400) cand.push(h); }
    for (let i = cand.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0; [cand[i], cand[k]] = [cand[k], cand[i]]; }
    if (J.want && SH.on && n === 1) { const w = J.want; cand.sort((a, b) => (D1.districtId(b.x, b.z) === w) - (D1.districtId(a.x, a.z) === w)); }   /* 9 Dec (STEP 5): "Deliver a parcel in Riverside": homes there first */
    for (const h of cand) { if (out.length >= n) break; const g = D1.gate(h); if (!g) continue; const d = Math.round(Math.hypot(g.x - x, g.z - z)); if (d < 130 || d > 430) continue; out.push({ u: h.user, x: g.x, z: g.z, d }); }
    return out; }
  const SH = J.sh = { on: false };
  const dayKey2 = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const today = () => { const o = LS.get('vin_jtoday') || {}; return o.d === dayKey2() ? o : { d: dayKey2(), to: [] }; };
  function startShift() { Object.assign(SH, { on: true, t0: Date.now(), n: 0, vera: 0, bonus: 0, p: null, busy: false }); J.on = true; VTe('shift_start', { m: 'drive' }); const td = $('czToday'); if (td) td.style.visibility = 'hidden'; drawChip(); next(); }
  async function next() { if (!SH.on) return; const skip = new Set(SH.p ? [SH.p.u.toLowerCase()] : []), h = homesNear(px, pz, 1, skip)[0];
    if (!h) { toast('No homes in reach here. Drive somewhere else and try again.'); return; }
    const r = await post({ action: 'parcel_next', to: h.u, d: h.d, district: D1.districtId(h.x, h.z) }); if (!SH.on) return;
    if (!r || !r.ok) { toast(r && r.error === 'bad home' ? 'That home could not take a parcel. Trying another…' : 'The depot did not answer. Trying again…'); setTimeout(next, 2500); return; }
    SH.p = Object.assign(h, { id: r.id, t: Date.now(), where: (D1.district && D1.district(h.x, h.z)) || 'Vinland' }); SH.unpaid = !!r.unpaid; D1.guideTo(h.x, h.z, true); drawObj(); drawChip(); }
  function drawObj() { const p = SH.p; if (!SH.on || !p) { if (!obj.hidden) obj.hidden = true; return; } const d = Math.round(Math.hypot(p.x - px, p.z - pz));   /* 9 Dec (perf): built once per parcel; then only the distance, when it changes */
    if (obj.dataset.id !== String(p.id)) { obj.dataset.id = p.id; obj.innerHTML = `<span class="ic">${SVG(I.box)}</span><span><b></b><small></small></span>`; obj.querySelector('b').textContent = 'Deliver to @' + p.u; obj.sm = obj.querySelector('small'); }
    const t = p.where + ' · ' + (d < 1000 ? d + ' m' : (d / 1000).toFixed(1) + ' km'); if (obj.sm.textContent !== t) obj.sm.textContent = t; if (obj.hidden) obj.hidden = false; }
  function drawChip() { if (!SH.on) { chip.hidden = true; chip.dataset.k = ''; return; } const j = CZ.job || {}, nx = j.next, lo = RNK[j.rank] || 0, left = nx ? Math.max(0, nx.at - j.n) : 0, pct = nx ? Math.min(100, Math.round((j.n - lo) / (nx.at - lo) * 100)) : 100;
    const ck = [SH.n, SH.vera, SH.unpaid, j.n, j.rank].join('|'); if (chip.dataset.k === ck && !chip.hidden) return; chip.dataset.k = ck;   /* 9 Dec (perf): redrawn only when a number changed */
    chip.innerHTML = `<div class="r1"><span>ON SHIFT</span><button type="button" class="end">End shift</button></div><span class="r2">${SH.n} parcel${SH.n === 1 ? '' : 's'} · +${SH.vera} Vera</span><span class="up">${SH.unpaid ? 'Unpaid (daily limit)' : ''}</span>
      <div class="tr"><i style="width:${pct}%"></i></div><small>${nx ? nx.rank + ' in ' + left + ' parcel' + (left === 1 ? '' : 's') : 'Top rank: Manager'}</small>`;
    chip.hidden = false; chip.querySelector('.end').onclick = endShift; }
  setInterval(() => { if (SH.on && SH.p) { drawObj(); if (CZ.lvBusy && CZ.lvBusy()) {} } }, 1000);   // the distance on the pill, once a second (only on a shift)
  const nearDoor = () => SH.on && SH.p && Math.hypot(SH.p.x - px, SH.p.z - pz) < 3.2;
  async function deliver() { if (SH.busy || !SH.p) return; SH.busy = true; const p = SH.p, r = await post({ action: 'parcel_done', id: p.id }); SH.busy = false; if (!SH.on) return;
    if (!r || !r.ok) { toast('That delivery did not go through. Try again.'); return; }
    if (!r.too_fast) { SH.n++; SH.vera += (r.pay || 0) + (r.bonus || 0); SH.bonus += r.bonus || 0; SH.unpaid = !!r.unpaid; const t = today(); if (!t.to.includes(p.u)) t.to.push(p.u); LS.set('vin_jtoday', t);
      fromServer(r); if (CZ.dm) CZ.dm.after('work'); popUp(r.pay ? '+' + r.pay : 'Delivered'); try { SFX.coin && SFX.coin(); } catch (e) {} VTe('parcel_done', { m: 'drive', p: r.pay || 0 }); }
    SH.p = null; D1.guideOff(); drawChip(); if (r.promoted) promo(r); next(); }
  function popUp(t) { pop.textContent = t; pop.hidden = false; pop.classList.remove('go'); void pop.offsetWidth; pop.classList.add('go'); clearTimeout(pop.t); pop.t = setTimeout(() => { pop.hidden = true; }, 1200); }
  function endShift() { if (!SH.on) return; SH.on = false; J.on = false; D1.guideOff(); obj.hidden = true; chip.hidden = true; const td = $('czToday'); if (td) td.style.visibility = '';
    VTe('shift_end', { n: SH.n, v: SH.vera }); summary(); }
  function summary() { hideAll(); freeze(); dim.hidden = false; const j = CZ.job || {}, nx = j.next, lo = RNK[j.rank] || 0, mins = Math.max(1, Math.round((Date.now() - SH.t0) / 60000)), ppl = today().to.length;
    sum.innerHTML = `<div class="ttl"><b>Shift done!</b><span>Delivery Driver · ${j.rank} · ${mins} min</span></div>
      <div class="st"><div><b>${SH.n}</b><span>Parcels</span></div><div><b class="v">+${SH.vera - SH.bonus}</b><span>Vera</span></div><div><b class="v">+${SH.bonus}</b><span>Speed bonus</span></div></div>
      ${nx ? `<div class="nx"><div class="rw"><b>Next rank: ${nx.rank}</b><span class="mu">${j.n} / ${nx.at} parcels</span></div><div class="tr"><i style="width:${Math.min(100, Math.round((j.n - lo) / (nx.at - lo) * 100))}%"></i></div></div>` : ''}
      ${ppl ? `<span class="ci">${ppl === 1 ? '1 citizen got their parcel' : ppl + ' citizens got their parcels'} from you today</span>` : ''}
      <div class="bt"><button type="button" class="teal kw">Keep working</button><button type="button" class="lnk dn">Done for now</button></div>`;
    sum.hidden = false; sum.querySelector('.kw').onclick = () => { hideAll(); startShift(); }; sum.querySelector('.dn').onclick = () => hideAll(); }

  // ---- the van: 5 parcels to real homes near the depot, ready in 10 minutes, collect at the depot ----
  async function sendVan() { const list = homesNear(DEP.x, DEP.z, 5); if (list.length < 5) { toast('Not enough homes near the depot right now.'); return; }
    const r = await post({ action: 'van_send', to: list.map(h => [h.u, h.d]) }); if (!r || !r.ok) { toast(r && r.msg ? r.msg : 'The van could not leave. Try again.'); return; }
    CZ.job.van = { ready_at: r.van.ready_at }; VTe('van_send', { n: list.length }); toast('The van is out with 5 parcels. Back in 10 minutes.'); }
  async function collectVan() { const r = await post({ action: 'van_collect' }); if (!r || !r.ok) { toast(r && r.error === 'not ready' ? 'The van is not back yet.' : 'Nothing to collect.'); return; }
    CZ.job.van = null; fromServer(r); if (CZ.dm) CZ.dm.after('work'); popUp(r.pay ? '+' + r.pay : 'Collected'); VTe('van_collect', { n: r.parcels || 0, p: r.pay || 0 }); if (r.promoted) promo(r); }
  const vanReady = () => isDriver() && CZ.job.van && Date.parse(CZ.job.van.ready_at) <= Date.now();

  // ---- promotion ----
  function promo(r) { const show = () => { hideAll(); freeze(); dim.hidden = false; const k = r.promoted, n = RNK[k], rate = (r.rate && r.rate.drive) || 8, x = { Worker: '1.2', Senior: '1.4', Manager: '1.6' }[k] || '1';
      pro.innerHTML = `<div class="ttl"><span class="k">PROMOTED</span><b>Delivery Driver · ${k}</b><span>${n} parcels delivered. Everyone can see your new rank.</span></div>
        <div class="tw"><div>${BADGE}<span><b>${k} cap badge</b><small>On your name tag</small></span></div><div>${COIN}<span><b>Pay ×${x}</b><small>Now ${rate} Vera a parcel</small></span></div></div>
        <div class="gf">${GIFT}<b>Promotion gift from the depot</b></div><button type="button" class="yel og">Open gift</button>`;
      [[8, 14, '#ffc23d', 20], [442, 18, '#3fd0b0', -15], [6, 120, '#e07a5f', 30], [444, 110, '#ffc23d', 10], [10, 210, '#3fd0b0', -25], [440, 220, '#e07a5f', 40]].forEach(([x, y, c, r]) => { const i = document.createElement('i'); i.className = 'cf'; i.style.cssText = `left:${x}px;top:${y}px;background:${c};transform:rotate(${r}deg)`; pro.appendChild(i); });   // a few pieces of confetti, like the mockup
      pro.hidden = false; VTe('promoted', { k });
      pro.querySelector('.og').onclick = () => { pro.querySelector('.gf').innerHTML = `${COIN}<span class="am">+${r.gift || 0} Vera added</span>`; const b = pro.querySelector('.og'); b.className = 'teal nc'; b.textContent = 'Nice!'; b.onclick = () => { hideAll(); try { refreshPeople(); } catch (e) {} };
        try { SFX.build && SFX.build(); } catch (e) {} }; };
    if (CZ.lvBusy && CZ.lvBusy() && !SH.on) setTimeout(() => promo(r), 1000); else show(); }

  // ---- the action button: Deliver (only inside the ring), the Job Centre door, the depot ----
  J.act = () => { if (nearDoor()) return ['deliver', 'Deliver', '@' + SH.p.u];
    if (driving || sitting) return null;
    if (Math.hypot(px - JC.x, pz - JC.z) < 4 && jobOpen()) return ['job', 'Job Centre', 'Go inside'];
    if (isDriver() && atDepot() && !SH.on) return vanReady() ? ['van', 'Collect', 'the van'] : ['depot', 'Depot', 'Start a shift'];
    return null; };
  J.doAct = kind => { if (kind === 'deliver') { deliver(); return true; } if (kind === 'job') { openBoard(); return true; } if (kind === 'depot') { openDepot(); return true; } if (kind === 'van') { collectVan(); return true; } return false; };
  J.card = () => !(board.hidden && depot.hidden && sum.hidden && pro.hidden);
  J.board = openBoard; J.depot = openDepot; J.start = startShift; J.end = endShift; J.promo = promo; J.hired = hired; J.DEP = DEP; J.deliver = deliver;
})();

// ---- STEP 5 (9 Dec, Dev): DAILY MISSIONS. 3 a day (Work or Drive / Explore / Social), the same for everyone, from the day after the Day 1 gift.
// The server picks them and pays them (+15 each, +30 for all 3, +100 every 7 days in a row). This file only shows them, points the way (Go)
// and reports the ones only the game can see (drive, bench, photo, wave, emote, visit). Work and bus missions the server checks itself.
// Not the old driving missions of the public map (table `missions`): those are separate and unchanged.
(() => {
  const D1 = CZ.day1, VM = window.VICONS.missions, GIFT = window.VICONS.raw.gift, COINI = window.VICONS.raw.coin;
  if (!D1) return;
  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const FOUND = ['_mrdevsingh', 'padhalikhajaatt'];
  let KM0 = null;
  const DM = CZ.dm = { on: false, list: [], all: false, bonus: {}, streak: 0, got: false };
  const day = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const loc = () => { if (KM0 && KM0.d === day()) return KM0; const o = LS.get('vin_dm'); KM0 = o && o.d === day() ? o : { d: day(), wave: [], km: 0 }; return KM0; };   /* read from the phone once a day, then from memory */
  const save = o => LS.set('vin_dm', o);
  const post = b => { const se = SESS(); if (!se) return Promise.resolve(null); return capi(Object.assign({ token: se.token }, b)).catch(() => null); };
  const lv = () => Math.max(CZ.lvl ? CZ.lvl.shown : 1, CZ.lvl ? CZ.lvl.floor : 1);
  const M = () => CZ.mira;
  const css = document.createElement('style'); css.textContent = `
#cozy #czToday.dm { padding: 0 !important; width: auto !important; background: none !important; box-shadow: none !important; }
#czToday.dm > :not(#czDMT), #czToday:not(.dm) > #czDMT { display: none !important; }
#czDMT { all: unset; box-sizing: border-box; height: 44px; display: flex; align-items: center; gap: 8px; padding: 0 14px; border-radius: 22px; background: #fff8ec; box-shadow: 0 3px 0 #e2d1b1; color: #5a3e2b; font-family: var(--FR, Fredoka, sans-serif); cursor: pointer; white-space: nowrap; -webkit-tap-highlight-color: transparent; }
#czDMT b { font-size: 14px; font-weight: 600; } #czDMT .dt { display: flex; gap: 4px; } #czDMT .dt i { width: 10px; height: 10px; border-radius: 5px; background: #ecdcbf; display: block; } #czDMT .dt i.on { background: #2b9b86; }
#czDMT .n { font-size: 13px; color: #8a6d55; } #czDMT svg { width: 12px; height: 12px; color: #8a6d55; } #czDMT:active { transform: translateY(2px); box-shadow: none; }
#czDMC { left: 50%; top: calc(64px + var(--t, 0px));   /* below the top HUD row: the Vera pill stays clear (Dev, Step 4 cards) */ transform: translateX(-50%); width: 520px; padding: 12px 18px; display: flex; flex-direction: column; gap: 8px; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czDMdim { background: rgba(70,46,26,.42); }
#czDMC .hd { display: flex; align-items: center; gap: 10px; } #czDMC .hd > span { display: flex; flex-direction: column; flex: 1; line-height: 1.2; } #czDMC .hd b { font-size: 19px; font-weight: 700; } #czDMC .hd small { font-size: 12px; font-weight: 400; color: #8a6d55; }
#czDMC .sw { height: 28px; display: flex; align-items: center; gap: 4px; padding: 0 10px; border: 0; border-radius: 14px; background: #f1e6d2; color: #8a6d55; font-size: 12px; position: relative; } #czDMC .sw::before { content: ''; position: absolute; inset: -8px -2px; } #czDMC .sw svg { width: 12px; height: 12px; }
#czDMC .x { width: 36px; height: 36px; border: 0; border-radius: 18px; background: #f1e6d2; color: #5a3e2b; display: grid; place-items: center; padding: 0; position: relative; } #czDMC .x::before { content: ''; position: absolute; inset: -4px; } #czDMC .x svg { width: 14px; height: 14px; }
#czDMC .rw { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 16px; background: #fff; box-shadow: 0 2px 0 #ecdcbf; } #czDMC .rw.ok { background: #eef6f1; box-shadow: none; }
#czDMC .kd { width: 52px; height: 32px; flex: none; border-radius: 16px; background: #e3f1ec; color: #1d6e5f; font-size: 11px; font-weight: 700; display: grid; place-items: center; } #czDMC .rw.ok .kd { background: #2b9b86; color: #fff; } #czDMC .kd svg { width: 18px; height: 18px; }
#czDMC .mi { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; } #czDMC .mi b { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#czDMC .pg { display: flex; align-items: center; gap: 8px; } #czDMC .pg div { flex: 1; height: 6px; border-radius: 3px; background: #ecdcbf; overflow: hidden; } #czDMC .pg i { display: block; height: 6px; border-radius: 3px; background: #2b9b86; transition: width .5s; } #czDMC .pg span { font-size: 12px; color: #8a6d55; width: 56px; flex: none; }
#czDMC .why { font-size: 12px; font-weight: 600; color: #a4532a; white-space: nowrap; }
#czDMC .v { width: 30px; text-align: right; font-size: 13px; font-weight: 700; color: #b5791a; flex: none; }
#czDMC .go { height: 36px; min-width: 52px; padding: 0 14px; border: 2px solid #2b9b86; border-radius: 18px; background: #fff8ec; color: #1d6e5f; font-size: 13px; font-weight: 600; flex: none; position: relative; } #czDMC .go::before { content: ''; position: absolute; inset: -6px -2px; }
#czDMC .dn { width: 52px; text-align: center; font-size: 12px; font-weight: 600; color: #1d6e5f; flex: none; }
#czDMC .gf { display: flex; align-items: center; gap: 10px; padding: 6px 12px; border-radius: 16px; background: #fff0c9; min-height: 40px; } #czDMC .gf > svg { width: 34px; height: 34px; flex: none; } #czDMC .gf span { flex: 1; font-size: 14px; font-weight: 600; } #czDMC .gf .am { flex: none; font-size: 13px; font-weight: 700; color: #b5791a; }
#czDMC .gf .yel { height: 40px; padding: 0 18px; border-radius: 20px; font-size: 14px; }
#czDMP { left: 50%; top: calc(64px + var(--t, 0px));   /* under the top HUD row: clear of the Vera pill and the delivery pill */ transform: translate(-50%, -8px); display: flex; align-items: center; gap: 10px; padding: 8px 16px 8px 8px; border-radius: 24px; background: #fff8ec; box-shadow: 0 4px 0 #e2d1b1; white-space: nowrap; pointer-events: none; z-index: 7; opacity: 0; transition: opacity .25s, transform .25s; }
#czDMP.on { opacity: 1; transform: translate(-50%, 0); }
#czDMP .ck { width: 36px; height: 36px; border-radius: 18px; background: #2b9b86; color: #fff; display: grid; place-items: center; } #czDMP .ck svg { width: 18px; height: 18px; }
#czDMP > span:nth-child(2) { display: flex; flex-direction: column; line-height: 1.2; } #czDMP small { font-size: 12px; font-weight: 600; color: #2b9b86; letter-spacing: .3px; } #czDMP b { font-size: 15px; font-weight: 600; } #czDMP .am { font-size: 17px; font-weight: 700; color: #b5791a; }
#czTalk .tbx .dmg { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; background: #fff0c9; } #czTalk .tbx .dmg svg { width: 40px; height: 40px; flex: none; } #czTalk .tbx .dmg span { font: 600 15px var(--FR); } #czTalk .tbx .dmg .am { font: 700 16px var(--FR); color: #b5791a; }
#czTalk .tbx .dms { display: flex; align-items: center; gap: 8px; font: 400 13px var(--FR); color: #1d6e5f; } #czTalk .tbx .dms .dt { display: flex; gap: 4px; } #czTalk .tbx .dms i { width: 12px; height: 12px; border-radius: 6px; background: #ecdcbf; display: block; } #czTalk .tbx .dms i.on { background: #2b9b86; }
#czTalk .tbx .dml { display: flex; flex-direction: column; gap: 6px; } #czTalk .tbx .dml div { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 12px; background: #f6ead3; font: 400 13px var(--FR); }
#czTalk .tbx .dml .k { width: 52px; font-weight: 600; color: #1d6e5f; flex: none; } #czTalk .tbx .dml .t { flex: 1; min-width: 0; } #czTalk .tbx .dml .a { font-weight: 700; color: #b5791a; }`;
  document.head.appendChild(css);
  const mk = (id, cls) => { const e = document.createElement('div'); e.id = id; e.className = cls; e.hidden = true; e.addEventListener('pointerdown', ev => ev.stopPropagation()); root.appendChild(e); return e; };
  const dim = mk('czDMdim', 'czJdim'), card = mk('czDMC', 'czJ cd'), pop = mk('czDMP', 'czJ');
  pop.hidden = false;
  const today = $('czToday'), trk = document.createElement('button'); trk.type = 'button'; trk.id = 'czDMT'; trk.setAttribute('aria-label', "Today's missions"); today.appendChild(trk);
  trk.addEventListener('pointerdown', e => e.stopPropagation()); trk.onclick = e => { e.stopPropagation(); openCard(); };
  const nDone = () => DM.list.filter(m => m.done).length;
  function drawTrk() { const k = DM.list.map(m => m.done ? 1 : 0).join(''); if (trk.dataset.k === k) return; trk.dataset.k = k;
    trk.innerHTML = `<b>Missions</b><span class="dt">${DM.list.map((m, i) => `<i class="${i < nDone() ? 'on' : ''}"></i>`).join('')}</span><span class="n">${nDone()}/${DM.list.length}</span>${SVG(VM.chev)}`; }
  const showable = () => DM.on && LS.get('vin_giftday') !== day();   // the day the Day 1 gift is opened stays Day 1 ("New tasks tomorrow!")
  function setOn() { const on = showable(); DM.shown = on; today.classList.toggle('dm', on); if (on) drawTrk(); else if (!card.hidden) closeCard(); }

  // ---- progress + Go ----
  const L = () => loc();
  const prog = m => { if (m.done) return [m.n, m.n]; if (m.id === 's_wave3') return [Math.min(m.n, L().wave.length), m.n]; if (m.id === 'd_2km') return [Math.min(m.n, Math.floor(L().km * 10) / 10), m.n]; return [Math.min(m.have || 0, m.n), m.n]; };
  const why = {};   // id → the one line shown when Go cannot work right now
  const stop = id => D1.stopById && D1.stopById(id);
  const benchIn = id => { let b = null, bd = 1e9; for (const q of benches) { if (D1.districtId(q.x, q.z) !== id) continue; const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; b = q; } } return b; };
  let BRZ = null; const bridgeNear = () => { if (!BRZ) { BRZ = []; for (let z = -900; z <= 1000; z += 3) if (decked(470, z) && !(BRZ.length && z - BRZ[BRZ.length - 1] < 30)) BRZ.push(z); }
    let best = null; for (const z of BRZ) if (!best || Math.abs(z - pz) < Math.abs(best - pz)) best = z; return best == null ? null : { x: px < 470 ? 410 : 530, z: best }; };
  const mkt = () => { const m = MKT.find(q => q.t === 'Market'); return m ? { x: m.x, z: m.z } : null; };
  const mallAt = () => MALL ? { x: MALL[1] + MALL[3] / 2, z: MALL[2] + MALL[4] / 2 } : null;
  const nearMall = () => MALL && px > MALL[1] - 30 && px < MALL[1] + MALL[3] + 30 && pz > MALL[2] - 30 && pz < MALL[2] + MALL[4] + 30;
  const guide = (p, t) => { closeCard(); if (p) D1.guideTo(p.x, p.z); if (t) toast(t); };
  function go(m) { VTe('mission_go', { id: m.id, sl: m.slot }); const J = CZ.jobs || {}, car = D1.carOk(), noBus = D1.busLeft() <= 0, nm = (m.t.split(' in ')[1] || '').trim();
    switch (m.id) {
      case 'w_parcels5': case 'w_parcels10': case 'w_speed': case 'w_district':
        if (m.id === 'w_district') J.want = m.arg;
        if (J.sh && J.sh.on) { closeCard(); toast(m.id === 'w_district' ? `Drive towards ${nm}: your next parcels go there first.` : m.id === 'w_speed' ? 'Deliver fast: beat the time for a bonus.' : 'Keep delivering: every parcel counts.'); return; }
        closeCard(); if (J.toDepot) J.toDepot('drive'); return;
      case 'w_van': { const v = CZ.job && CZ.job.van; if (v && Date.parse(v.ready_at) > Date.now()) return say(m, 'Your van is out. Collect it when it is back.'); closeCard(); if (J.toDepot) J.toDepot('van'); return; }
      case 'd_beach': case 'd_mall': case 'd_bridge': case 'd_2km': { if (!car) return say(m, 'Your car comes with the Day 1 gift.');
        const tip = driving ? 'Follow the arrows.' : 'Tap the car button, then follow the arrows.';
        if (m.id === 'd_2km') { closeCard(); toast(driving ? 'Drive anywhere: 2 km to go.' : 'Tap the car button and drive anywhere.'); return; }
        const p = m.id === 'd_beach' ? stop('beach') : m.id === 'd_mall' ? mallAt() : bridgeNear(); if (!p) return say(m, 'That place is not on the map yet.'); return guide(p, tip); }
      case 'e_bus': { const s = stop(m.arg); if (!s) return say(m, 'That stop is not on the map yet.'); if (noBus) return say(m, car ? 'No bus trips left today. Try driving there!' : 'No bus trips left today. Try walking there!'); closeCard(); D1.trip(s); return; }
      case 'e_bench': { const b = benchIn(m.arg); if (!b) return say(m, 'No bench there right now. Try again later.'); return guide(b, 'Follow the arrows to a bench, then tap Sit.'); }
      case 'e_photo_beach': return guide(stop('beach'), 'Follow the arrows to the sand, then tap the camera.');
      case 'e_market': return guide(mkt(), 'Follow the arrows to the Market.');
      case 'e_shops2': if (lv() < 2) return say(m, 'Shop visits open at Level 2.'); return guide(mkt(), 'Walk up to a shop with a sign and tap Visit.');   /* STEP 7 */
      case 's_emote_plaza': return guide(stop('plaza'), "Go to Citizens' Plaza, then tap the smile button.");
      case 's_wave3': closeCard(); toast('Walk up to a citizen and tap Wave.'); return;
      case 's_photo_friend': closeCard(); toast('Stand next to a citizen and tap the camera.'); return;
      case 's_visit': if (noBus) return say(m, "No bus trips left today. Walk to a neighbour's door!"); closeCard(); try { showWelcome('visit'); } catch (e) { toast("Menu, then Visit a home."); } return;
    }
    closeCard(); }
  function say(m, t) { why[m.id] = t; drawCard(); }

  // ---- the card ----
  function drawCard() { const n = nDone(), lk = lv() < 5;
    const rows = DM.list.map((m, i) => { const [h, N] = prog(m), pct = Math.round(h / N * 100), pt = m.id === 'd_2km' ? (Number.isInteger(h) ? h : h.toFixed(1)) + '/' + N + ' km' : h + '/' + N;
      return `<div class="rw${m.done ? ' ok' : ''}"><span class="kd">${m.done ? SVG(VM.tick) : m.kind}</span><span class="mi"><b></b>${!m.done && why[m.id] ? `<span class="why"></span>` : `<span class="pg"><div><i style="width:${pct}%"></i></div><span>${pt}</span></span>`}</span><span class="v">+${m.pay || 15}</span>${m.done ? '<span class="dn">Done</span>' : `<button type="button" class="go" data-i="${i}">Go</button>`}</div>`; }).join('');
    const ready = DM.all && !DM.bonus.got;
    card.innerHTML = `<div class="hd"><span><b>Today's missions</b><small>New missions at midnight · ${n}/${DM.list.length} done</small></span><button type="button" class="sw">${SVG(VM.lock)}${lk ? 'Swap · Level 5' : 'Swap · Soon'}</button><button type="button" class="x" aria-label="Close">${SVG(VM.close)}</button></div>${rows}
      <div class="gf">${GIFT}<span>${DM.bonus.got ? 'Bonus gift opened' : ready ? 'Your bonus gift is ready' : 'Finish all 3 for a bonus gift'}</span>${ready ? '<button type="button" class="yel og">Open gift</button>' : `<span class="am">+${DM.bonus.pay || 30}</span>`}</div>`;
    card.querySelectorAll('.mi b').forEach((b, i) => { b.textContent = DM.list[i].t; }); card.querySelectorAll('.why').forEach(w => { const i = [...card.querySelectorAll('.rw')].indexOf(w.closest('.rw')); w.textContent = why[DM.list[i].id]; });
    card.querySelector('.x').onclick = closeCard; card.querySelector('.sw').onclick = () => toast(lk ? 'You can swap a mission from Level 5.' : 'Swapping missions is coming soon.');
    card.querySelectorAll('.go').forEach(b => b.onclick = () => go(DM.list[+b.dataset.i])); const og = card.querySelector('.og'); if (og) og.onclick = () => { closeCard(); bonusTalk(); }; }
  function openCard() { if (!DM.on) return; for (const k in keys) keys[k] = false; Object.keys(why).forEach(k => delete why[k]); drawCard(); card.hidden = false; dim.hidden = false; }
  function closeCard() { card.hidden = true; dim.hidden = true; }
  dim.onclick = closeCard;

  // ---- talking to the server ----
  let first = true;
  function apply(r) { if (!r || !r.ok) return; if (!r.on) { DM.on = false; setOn(); return; }
    const before = new Map(DM.list.map(m => [m.id, m.done])), wasAll = DM.all; DM.on = true; DM.list = r.list || []; DM.all = !!r.all; DM.bonus = r.bonus || {}; DM.streak = +r.streak || 0; DM.day = r.day;
    if (r.coins != null && (r.got || [...DM.list].some(m => m.done && before.get(m.id) === false))) { coinShow(r.coins, true); if (r.vera_earned != null) D1.setEarned(r.vera_earned, true); if (r.level) D1.lvFloor(r.level); }
    setOn(); if (!card.hidden) drawCard();
    if (!first && showable()) DM.list.forEach(m => { if (m.done && before.get(m.id) === false) { VTe('mission_done', { id: m.id, sl: m.slot }); donePop(m); } });
    if (showable() && DM.all && !wasAll && !DM.bonus.got && !first) { VTe('missions_all_done', null); setTimeout(bonusTalk, 2800); }
    first = false; }
  let rT = 0; function refresh(ms) { clearTimeout(rT); rT = setTimeout(async () => { if (!SESS()) return; apply(await post({ action: 'daily_missions' })); }, ms || 0); }
  DM.refresh = refresh;
  setTimeout(() => refresh(0), 2500);
  /* 9 Dec (perf, Dev): no polling. daily_missions only on entry, after a report, after a delivery / bus trip while a mission still needs it, and once at midnight */
  DM.after = k => { if (DM.on && DM.list.some(m => !m.done && (k === 'work' ? m.slot === 'work' : k === 'shop' ? m.id === 'e_shops2' : m.id === 'e_bus'))) refresh(1200); };
  { let d0 = day(); setInterval(() => { const d = day(); if (d !== d0) { d0 = d; refresh(Math.random() * 30e3); } }, 60e3); }   /* midnight (India): new missions; spread over 30 s */
  { const prev = D1.onTrip; D1.onTrip = d => { if (prev) prev(d); DM.after('bus'); }; }

  // ---- the game's own checks ----
  const sent = new Set();
  const tries = {}; let nextOk = 0;
  async function report(m) { if (sent.has(m.id) || m.done) return; sent.add(m.id); tries[m.id] = (tries[m.id] || 0) + 1; const r = await post({ action: 'mission_report', id: m.id });
    if (r && r.ok) { apply(r); return; }
    if (tries[m.id] > 1) return;   /* one retry only (then it waits for the next visit) */
    const now = Date.now(), wait = r && r.error === 'slow' ? Math.max((r.retry || 20) * 1000, nextOk - now) : 30e3; if (r && r.error === 'slow') nextOk = now + wait + 21e3;   /* two 'slow' ones in a row queue 21 s apart */
    setTimeout(() => { sent.delete(m.id); const q = DM.list.find(x => x.id === m.id); if (q && !q.done) report(q); }, wait); }   /* 'slow' (one every 20 s): once, after the wait. The game already saw it done, so it is sent again without checking */
  const open = id => DM.on && showable() && DM.list.find(m => m.id === id && !m.done);
  CZ.onPhoto = () => { let m = open('e_photo_beach'); if (m && (where === 'Vinland Beach' || pz < COAST.beach0 + 12)) report(m); m = open('s_photo_friend'); if (m && nearPerson()) report(m); };
  CZ.onEmote = () => { const m = open('s_emote_plaza'); if (m && where === "Citizens' Plaza") report(m); };
  { const prev = CZ.waved; CZ.waved = name => { if (prev) prev(name); const m = open('s_wave3'); if (!m) return; const o = L(), u = String(name).toLowerCase(); if (!o.wave.includes(u)) { o.wave.push(u); save(o); if (!card.hidden) drawCard(); } if (o.wave.length >= m.n) report(m); }; }
  let lx = null, lz = null, side = null, KM = null, kmT = 0, kmShown = '';   /* 9 Dec (perf): the drive distance lives in memory, saved every 5 s */
  setInterval(() => { if (!DM.on || !showable()) return;
    const me = String(meName || '').toLowerCase();
    if (driving) { const m = open('d_2km'); if (m && lx != null) { const d = Math.hypot(px - lx, pz - lz); if (d > 0.3 && d < 40) { KM = KM || L(); KM.km += d / 1000; if (Date.now() - kmT > 5000 || KM.km >= m.n) { save(KM); kmT = Date.now(); } if (KM.km >= m.n) report(m); } } lx = px; lz = pz;
      const s = px < 425 ? 'w' : px > 515 ? 'e' : null; if (s && side && s !== side) { const b = open('d_bridge'); if (b) report(b); } if (s) side = s;
      { const m2 = open('d_beach'), b = stop('beach'); if (m2 && b && Math.hypot(b.x - px, b.z - pz) < 60) report(m2); }
      { const m2 = open('d_mall'); if (m2 && nearMall()) report(m2); } } else { lx = lz = null; side = null; }
    { const m = open('e_bench'); if (m && sitting && D1.districtId(sitting.x, sitting.z) === m.arg) report(m); }
    { const m = open('e_market'); if (m && where === 'Market') report(m); }
    { const m = open('e_bus'), s = m && stop(m.arg); if (s && Math.hypot(s.x - px, s.z - pz) < 25) report(m); }   // there by car or on foot also counts (Dev: "Try driving there!")
    { const m = open('s_visit'); if (m && !driving) for (const h of homes) { if (!h.user || h.status !== 'active' || Math.abs(h.x - px) > 16 || Math.abs(h.z - pz) > 16) continue; const u = h.user.toLowerCase(); if (u === me || FOUND.includes(u)) continue;
        const g = D1.gate(h); if (Math.hypot(h.x - px, h.z - pz) < 10 || (g && Math.hypot(g.x - px, g.z - pz) < 4)) { report(m); break; } } }
    if (!card.hidden && driving && KM) { const k = (Math.floor(KM.km * 10) / 10).toFixed(1); if (k !== kmShown) { kmShown = k; drawCard(); } } }, 500);   /* only when the shown number changes */

  // ---- mission done, all done, the first day ----
  const popQ = []; let popOn = false;
  function donePop(m) { popQ.push(m); if (!popOn) nextPop(); }
  function nextPop() { const m = popQ.shift(); if (!m) { popOn = false; return; } popOn = true; pop.innerHTML = `<span class="ck">${SVG(VM.tick)}</span><span><small>MISSION DONE</small><b></b></span><span class="am">+${m.pay || 15}</span>`; pop.querySelector('b').textContent = m.t;
    pop.classList.add('on'); try { SFX.coin && SFX.coin(); } catch (e) {} setTimeout(() => { pop.classList.remove('on'); setTimeout(nextPop, 300); }, 2400); }
  const dots = n => { const f = n > 0 ? ((n - 1) % 7) + 1 : 0; return `<span class="dt">${[...Array(7)].map((_, i) => `<i class="${i < f ? 'on' : ''}"></i>`).join('')}</span>`; };
  const streakLine = n => { const f = n > 0 ? ((n - 1) % 7) + 1 : 0, left = 7 - f; return left ? `Day ${n} streak · ${left} more day${left === 1 ? '' : 's'} for +100` : `Day ${n} streak · +100 streak bonus!`; };
  let bT = 0, bBusy = false;
  function bonusTalk() { clearTimeout(bT); if (!DM.all || DM.bonus.got) return; const m = M(); if (!m || !m.talk || m.on || !card.hidden || (CZ.jobs && CZ.jobs.sh && CZ.jobs.sh.on)) { bT = setTimeout(bonusTalk, 2500); return; }
    const s = DM.streak;   /* the normal play streak (server streakOf): the same number as everywhere else */
    m.talk(["All 3 missions done! You've earned today's bonus."], null, { box: `<div class="dmg">${GIFT}<span>Bonus gift</span></div><div class="dms">${dots(s)}<span>${streakLine(s)}</span></div>`,
      btns: [{ t: 'Open gift', cls: 'yel', stay: async x => { if (bBusy) return; bBusy = true; const r = await post({ action: 'mission_bonus' }); bBusy = false;
        if (!r || !r.ok) { toast('The gift did not open. Try again.'); return; } apply(r); DM.bonus.got = true; coinShow(r.coins, true); if (r.vera_earned != null) D1.setEarned(r.vera_earned, true); if (r.level) D1.lvFloor(r.level);
        const g = x.querySelector('.dmg'); g.innerHTML = `${COINI}<span class="am">+${r.got || 0} Vera added</span>`; x.querySelector('.dms').innerHTML = `${dots(r.streak)}<span>${streakLine(r.streak)}</span>`;
        try { SFX.coin && SFX.coin(); } catch (e) {} m.btns = [{ t: 'See you tomorrow', cls: 'go', cb: () => { if (CZ.week) setTimeout(() => CZ.week.teaser(), 500); } }]; x.querySelector('.tbb').innerHTML = m.btnsHTML(m.btns); } }] }); }
  function intro() { if (LS.get('vin_dm_intro') || !showable() || !DM.list.length) return; const m = M(); if (!m || !m.talk || m.on || !card.hidden || root.classList.contains('talking')) return;   /* tried again by the one 3 s timer below (no extra timers) */
    LS.set('vin_dm_intro', day()); VTe('missions_intro_seen', null, 'missions_intro_seen'); if (CZ.week) CZ.week.missionsIntro(); const e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    m.talk(['From today you get 3 missions a day. Finish all 3 for a bonus gift!'], null, { box: `<div class="dml">${DM.list.map(q => `<div><span class="k">${q.kind}</span><span class="t">${e(q.t)}</span><span class="a">+${q.pay || 15}</span></div>`).join('')}</div>`,
      btns: [{ t: "Let's go", cls: 'go' }], note: 'Find them under your name, top left' }); }
  { let seen = !!LS.get('vin_dm_intro'); const it = setInterval(() => { if (seen || LS.get('vin_dm_intro')) { seen = true; clearInterval(it); return; } if (DM.on && showable()) intro(); }, 3000); }
  DM.open = openCard; DM.close = closeCard; DM.pop = donePop; DM.bonusTalk = bonusTalk; DM.apply = apply;
})();
// ---- STEP 6 (10 Dec, Dev): THE NEW CITIZEN WEEK (Days 2 to 7). Each day you play, Mira shows ONE new thing; after the day's missions a teaser says what opens tomorrow.
// Day N = the Nth different India date you played ('today' or the daily visit), from the server's wallet (played_days): skipping a day never skips content.
// Each day's intro is shown once (kept on the server as owned 'week:N', replayable from the strip). Players who already had 7+ days: none of this.
(() => {
  const D1 = CZ.day1, VW = window.VICONS.week, L = window.VLEVELS; if (!D1 || !VW) return;
  const SVG = (d, w) => `<svg viewBox="0 0 24 24" width="${w || 24}" height="${w || 24}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const day = () => new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const post = b => { const se = SESS(); if (!se) return Promise.resolve(null); return capi(Object.assign({ token: se.token }, b)).catch(() => null); };
  const lv = () => Math.max(CZ.lvl ? CZ.lvl.shown : 1, CZ.lvl ? CZ.lvl.floor : 1);
  const M = () => CZ.mira;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const W = CZ.week = { n: 0, seen: [], on: false, sbt: false, stamps: 0 };
  const INFO = [null,
    { s: 'Day 1', t: 'Arrive', l: 'The tour, your ID card and your first car.', i: VW.arrive },
    { s: 'Missions', t: 'Daily missions', l: '3 missions a day, plus a bonus gift for all 3.', i: VW.missions },
    { s: 'Jobs', t: 'The Job Centre', l: 'Get hired as a Delivery Driver (Level 3).', i: VW.job, tm: 'Get a real job in Vinland and earn Vera for every delivery.' },
    { s: '3D map', t: 'Vinland from above', l: 'Open the real 3D map and find your home.', i: VW.map, tm: "See every citizen's home on the real 3D map, and find yours." },
    { s: 'Plot', t: 'Your free plot', l: 'Claim one plot, free until 10,000 followers.', i: VW.plot, tm: 'Claim your own piece of Vinland. Free for every citizen until we reach 10,000 followers.' },
    { s: 'Passport', t: 'Your passport', l: 'See your stamps and the next ones to collect.', i: VW.passport, tm: 'Every stamp you collect, in one place, and the next ones to get.' },
    { s: 'Week!', t: 'One week in Vinland', l: 'A First Week stamp and a card to share.', i: VW.week, tm: 'Your First Week stamp and a card to share.' }];
  const today = () => Math.min(7, W.n);
  const has = n => W.seen.includes(n);

  const css = document.createElement('style'); css.textContent = `
#czWkS { left: 50%; top: calc(64px + var(--t, 0px)); transform: translateX(-50%); width: 560px; padding: 14px 18px; display: flex; flex-direction: column; gap: 12px; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czWkS .hd { display: flex; align-items: center; gap: 10px; } #czWkS .hd > span { flex: 1; display: flex; flex-direction: column; line-height: 1.2; } #czWkS .hd b { font-size: 19px; font-weight: 700; } #czWkS .hd small { font-size: 12px; font-weight: 400; color: #8a6d55; }
#czWkS .x, #czWk7 .x { width: 36px; height: 36px; border: 0; border-radius: 18px; background: #f1e6d2; color: #5a3e2b; display: grid; place-items: center; padding: 0; position: relative; flex: none; } #czWkS .x::before { content: ''; position: absolute; inset: -4px; } #czWkS .x svg { width: 14px; height: 14px; }
#czWkS .tl { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
#czWkS .tl button { height: 60px; border: 3px solid transparent; border-radius: 14px; background: #f1e6d2; color: #8a6d55; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 0; font-family: var(--FR); }
#czWkS .tl button.d { background: #2b9b86; color: #fff; } #czWkS .tl button.t { background: #ffc23d; color: #5a3e2b; } #czWkS .tl button.p { border-color: #5a3e2b; }
#czWkS .tl small { font-size: 11px; font-weight: 600; } #czWkS .tl b { font-size: 12px; font-weight: 600; white-space: nowrap; } #czWkS .tl svg { width: 18px; height: 18px; }
#czWkS .dt { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 16px; background: #f6ead3; } #czWkS .dt > span { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
#czWkS .dt small { font-size: 12px; font-weight: 600; color: #1d6e5f; } #czWkS .dt b { font-size: 16px; font-weight: 600; } #czWkS .dt em { font-style: normal; font-weight: 400; font-size: 13px; color: #8a6d55; }
#czWkS .rp { height: 40px; padding: 0 16px; border: 2px solid #2b9b86; border-radius: 20px; background: #fff8ec; color: #1d6e5f; font-size: 13px; font-weight: 600; position: relative; flex: none; } #czWkS .rp::before { content: ''; position: absolute; inset: -4px -2px; }
.czWkY { height: 44px; padding: 0 20px; border: 0; border-radius: 22px; background: #ffc23d; box-shadow: 0 3px 0 #e0a21f; color: #5a3e2b; font: 700 14px var(--FR); flex: none; cursor: pointer; }
.czWkG { height: 44px; padding: 0 28px; border: 0; border-radius: 22px; background: #2b9b86; box-shadow: 0 3px 0 #217a69; color: #fff; font: 600 15px var(--FR); flex: none; cursor: pointer; }
#czWkT { left: 50%; top: calc(72px + var(--t, 0px)); transform: translateX(-50%); width: 420px; padding: 16px 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czWkT > small { font-size: 12px; font-weight: 700; color: #2b9b86; letter-spacing: .5px; } #czWkT .tt { display: flex; align-items: center; gap: 10px; color: #b5791a; } #czWkT .tt b { font-size: 21px; font-weight: 700; color: #5a3e2b; } #czWkT .tt svg { width: 34px; height: 34px; }
#czWkT p { margin: 0; font-size: 14px; font-weight: 400; color: #8a6d55; line-height: 1.35; } #czWkT .ds { display: flex; gap: 6px; } #czWkT .ds i { width: 12px; height: 12px; border-radius: 6px; background: #ecdcbf; display: block; box-sizing: border-box; } #czWkT .ds i.d { background: #2b9b86; } #czWkT .ds i.t { background: #fff8ec; border: 2px solid #ffc23d; }
#czWk7 { left: 50%; top: calc(64px + var(--t, 0px));   /* under the top HUD row: the Vera pill stays clear */ transform: translateX(-50%); display: flex; gap: 24px; align-items: flex-start; background: none; box-shadow: none; padding: 0; }
#czWk7 .sc { width: 168px; height: 298px; box-sizing: border-box; border-radius: 18px; background: #2b9b86; box-shadow: 0 4px 0 #217a69; padding: 16px 14px; display: flex; flex-direction: column; align-items: center; gap: 8px; color: #fff; text-align: center; flex: none; }
#czWk7 .sc .k { font-size: 11px; font-weight: 600; letter-spacing: .5px; opacity: .9; } #czWk7 .sc .h { font-size: 20px; font-weight: 700; line-height: 1.15; } #czWk7 .sc .av { width: 64px; height: 64px; border-radius: 32px; background: #f7c99b; border: 4px solid #fff8ec; overflow: hidden; flex: none; } #czWk7 .sc .av img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; display: block; }
#czWk7 .sc .u { font-size: 14px; font-weight: 600; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #czWk7 .sc .j { font-size: 12px; font-weight: 400; opacity: .9; } #czWk7 .sc .cs { display: flex; gap: 6px; margin-top: 4px; } #czWk7 .sc .cs span { padding: 4px 8px; border-radius: 10px; background: #fff8ec; color: #1d6e5f; font-size: 11px; font-weight: 600; }
#czWk7 .sc .f { margin-top: auto; font-size: 11px; font-weight: 400; opacity: .9; }
#czWk7 .rt { width: 368px; box-sizing: border-box; padding: 16px 20px; border-radius: 24px; background: #faf5ea; box-shadow: 0 4px 0 #e2d1b1; display: flex; flex-direction: column; gap: 12px; }
#czWk7 .rt .hh { display: flex; flex-direction: column; gap: 2px; } #czWk7 .rt .hh small { font-size: 12px; font-weight: 700; color: #2b9b86; letter-spacing: .5px; } #czWk7 .rt .hh b { font-size: 24px; font-weight: 700; } #czWk7 .rt .hh span { font-size: 13px; font-weight: 400; color: #8a6d55; }
#czWk7 .rw { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 14px; background: #f6ead3; color: #b5791a; } #czWk7 .rw svg { width: 28px; height: 28px; flex: none; } #czWk7 .rw span { flex: 1; font-size: 14px; font-weight: 600; color: #5a3e2b; } #czWk7 .rw b { font-size: 14px; font-weight: 700; color: #b5791a; } #czWk7 .rw b small { font-size: 12px; font-weight: 600; }
#czWk7 .bt { display: flex; align-items: center; gap: 14px; } #czWk7 .bt .lt { height: 44px; padding: 0 10px; border: 0; background: none; color: #8a6d55; font: 400 14px var(--FR); cursor: pointer; } #czWk7 .bt .ok { font-size: 14px; font-weight: 600; color: #1d6e5f; flex: 1; }
#czWkDim { background: rgba(70,46,26,.42); }
#czTalk .tbx .wkh { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 12px; background: #f6ead3; font: 400 13px var(--FR); color: #5a3e2b; } #czTalk .tbx .wkh svg { width: 22px; height: 22px; flex: none; color: #2b9b86; }
#czTalk .tbx .wkl { display: flex; flex-direction: column; gap: 6px; padding: 8px 12px; border-radius: 12px; background: #f6ead3; font: 400 13px var(--FR); } #czTalk .tbx .wkl .r { display: flex; justify-content: space-between; } #czTalk .tbx .wkl b { font-weight: 600; } #czTalk .tbx .wkl small { color: #8a6d55; font-size: 12px; }
#czTalk .tbx .wkl .bar { height: 8px; border-radius: 4px; background: #ecdcbf; overflow: hidden; } #czTalk .tbx .wkl .bar i { display: block; height: 8px; border-radius: 4px; background: #2b9b86; }
#czMap.wkpulse { border-radius: 50%; animation: czWkPulse 1.6s ease-in-out infinite; } @keyframes czWkPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(255,194,61,.0); } 50% { box-shadow: 0 0 0 8px rgba(255,194,61,.75); } }`;
  document.head.appendChild(css);
  const mk = (id, cls) => { const e = document.createElement('div'); e.id = id; e.className = cls; e.hidden = true; e.addEventListener('pointerdown', ev => ev.stopPropagation()); root.appendChild(e); return e; };
  const dim = mk('czWkDim', 'czJdim'), strip = mk('czWkS', 'czJ cd'), tmr = mk('czWkT', 'czJ cd'), w7 = mk('czWk7', 'czJ cd');
  const closeAll = () => { strip.hidden = tmr.hidden = w7.hidden = true; dim.hidden = true; };
  dim.onclick = () => { if (!w7.hidden) return; closeAll(); };
  const freeKeys = () => { for (const k in keys) keys[k] = false; };

  // ---- the server: the wallet says which day it is; the intro of a day is kept once seen ----
  W.fromWallet = r => { if (!r || r.played_days == null) return; W.n = +r.played_days || 0; W.seen = (r.week_seen || []).map(Number); W.sbt = !!r.streak_bonus_today; W.stamps = +r.stamps_n || 0;
    W.on = W.n >= 2 && (W.seen.length ? !W.seen.includes(7) : W.n < 7);   // 7+ days before this shipped (nothing seen): no week. A new citizen has seen Day 2 (the missions intro) at least.
    LS.set('vin_week', { n: W.n, on: W.on, seen: W.seen, d: day() }); soon(3000); };
  function seen(n) { if (has(n)) return; W.seen.push(n); LS.set('vin_week', { n: W.n, on: W.on && !(n === 7), seen: W.seen, d: day() }); VTe('week_intro_seen', { day: n });
    post({ action: 'week_seen', n }).then(r => { if (r && r.ok && r.week_seen) W.seen = r.week_seen.map(Number); }); }
  W.missionsIntro = () => { if (W.on && today() >= 2) seen(2); };   // Day 2's intro IS the missions intro (Step 5): not two

  // ---- what to show now (one thing at a time, when nothing else is on screen) ----
  let sT = 0; function soon(ms) { clearTimeout(sT); sT = setTimeout(tick, ms || 2500); }
  const busy = () => (CZ.lvBusy && CZ.lvBusy()) || (M() && M().on) || !strip.hidden || !tmr.hidden || !w7.hidden || (CZ.dm && CZ.dm.open && document.getElementById('czDMC') && !document.getElementById('czDMC').hidden) || root.classList.contains('talking') || (CZ.jobs && CZ.jobs.sh && CZ.jobs.sh.on);
  function tick() { if (!W.on || !SESS()) return; if (busy()) { soon(3000); return; } const d = today();
    if (d >= 2 && LS.get('vin_dm_intro')) W.missionsIntro();
    if (d >= 3 && !has(d) && d !== 3 && d !== 7) { intro(d); return; }
    if (d === 7 && !has(7)) { if (!has(3) && lv() >= 3) { intro(3); return; } day7(); return; }
    if (d >= 3 && !has(3)) { if (lv() >= 3) { intro(3); return; } if (d === 3 && LS.get('vin_wk3nl') !== day()) { LS.set('vin_wk3nl', day()); notYet(); return; } }
    if (CZ.dm && CZ.dm.all && d < 7) teaser(); }
  W.jobIntro = () => { if (!W.on || today() < 3 || has(3)) return false; intro(3); return true; };   // Level 3 reached during the week: this is the Job Centre's intro

  // ---- Mira's day intros ----
  const hint = (i, t) => `<div class="wkh">${SVG(i)}<span>${esc(t)}</span></div>`;
  function plotNear() { let b = null, bd = 1e9; for (const A of [FOR, RAN, typeof NCL !== 'undefined' ? NCL : null]) { if (!A || !A.plots) continue; for (const p of A.plots) { if (p.user || p.held) continue; const s = p.sign || [p.x, p.z], d = Math.hypot(s[0] - px, s[1] - pz); if (d < bd) { bd = d; b = { x: s[0], z: s[1] }; } } } return b; }
  const ACT = {
    1: { line: 'Day 1 was your tour: your ID card, your home and your first car.', main: 'Got it', go: () => {} },
    2: { line: 'Every day you get 3 missions. Finish all 3 for a bonus gift!', hint: [VW.missions, 'Find them under your name, top left.'], main: 'Show me', go: () => { if (CZ.dm && CZ.dm.open) CZ.dm.open(); } },
    3: { line: 'The Job Centre is open! Get hired as a Delivery Driver and earn Vera.', hint: [VW.job, "It's on Citizens' Plaza, under the green awning."], main: 'Show me', go: () => { if (CZ.jobCentre) D1.guideTo(CZ.jobCentre.x, CZ.jobCentre.z); toast('Follow the arrows to the Job Centre.'); } },
    4: { line: 'Every home in Vinland belongs to a real citizen. See it all from above, and find yours!', hint: [VW.map, 'Tap the small map, then See the 3D map, any time.'], main: 'Open the 3D map',
      pre: () => { const m = $('czMap'); if (m) { m.classList.add('wkpulse'); m.addEventListener('click', () => m.classList.remove('wkpulse'), { once: true }); } },   // a soft pulse on the small map for this visit
      go: () => { const b = document.querySelector('#czMapBig .s3'); if (b) b.click(); } },
    5: { line: 'Claim your own piece of Vinland. Free for every citizen until we reach 10,000 followers.', hint: [VW.plot, 'Walk up to a free plot and tap Claim.'], main: 'Show me',
      mine: { line: 'You already have a plot! Want to visit it?', main: 'Visit it' },
      go: () => { const f = freePlot(); if (f) { const s = f.sign || [f.x, f.z]; D1.guideTo(s[0], s[1]); toast('Follow the arrows to your plot.'); return; } const p = plotNear(); if (p) { D1.guideTo(p.x, p.z); toast('Follow the arrows to a free plot.'); if (Math.hypot(p.x - px, p.z - pz) > 300 && M() && M().hint) setTimeout(() => M().hint("It's a long walk. Drive there or take the bus!"), 1200); } else toast('No free plot near you right now.'); } },   /* 10 Dec (Dev): far (forest, ranches) → one line from Mira */
    6: { line: 'Your passport keeps every stamp you collect. See yours, and the next ones to get!', hint: [VW.stamp, ''], main: 'Show me',
      go: () => { if (CZ.shopv && CZ.shopv.passport) { CZ.shopv.passport(0); return; } try { localStorage.setItem('vin_cp_pv', 'stamps'); } catch (e) {} const c = $('czCit'); if (c) c.click(); } } };   /* 10 Dec (STEP 7): the passport */
  function intro(n, replay) { const a = ACT[n], m = M(); if (!a || !m || !m.talk) return; if (n === 7) { day7(replay); return; }
    const mine = n === 5 && a.mine && freePlot(), line = mine ? a.mine.line : a.line, main = mine ? a.mine.main : a.main;
    const h = a.hint ? hint(a.hint[0], n === 6 ? `You have ${W.stamps} stamp${W.stamps === 1 ? '' : 's'} so far.` : a.hint[1]) : '';
    if (a.pre) a.pre(); if (!replay) seen(n); else VTe('week_replay', { day: n });
    const after = () => { if (!replay) soon(1500); };
    m.talk([line], null, { badge: 'DAY ' + n, box: mine ? '' : h, btns: n === 1 ? [{ t: main, cls: 'go', cb: after }] : [{ t: main, cls: 'go', cb: () => { a.go(); after(); } }, { t: 'Later', link: true, cb: after }] }); }
  function notYet() { const m = M(); if (!m || !m.talk) return; const s = L ? L.state(CZ.lvl ? CZ.lvl.xp : 0, lv()) : { n: lv(), p: 0, left: 0 }, toL3 = L ? Math.max(0, L.xpOf(3) - (CZ.lvl ? CZ.lvl.xp : 0)) : 0;
    m.talk(['Reach Level 3 to open the Job Centre'], null, { badge: 'DAY 3', box: `<div class="wkl"><div class="r"><b>Level ${s.n}</b><small>${toL3.toLocaleString('en-IN')} more to Level 3</small></div><div class="bar"><i style="width:${(s.p * 100).toFixed(0)}%"></i></div><small>Missions are the quickest way there.</small></div>`,
      btns: [{ t: 'My missions', cls: 'go', cb: () => { if (CZ.dm && CZ.dm.open) CZ.dm.open(); } }, { t: 'Later', link: true, cb: () => soon(1500) }] }); }

  // ---- the first week strip (from the profile card) ----
  let pick = 0;
  W.strip = () => { if (!W.on) return; freeKeys(); pick = today(); drawStrip(); strip.hidden = false; dim.hidden = false; VTe('week_strip_open', { day: today() }); };
  function drawStrip() { const t = today(), x = INFO[pick];
    const tiles = INFO.slice(1).map((d, i) => { const n = i + 1, done = n < t, cls = (done ? 'd' : n === t ? 't' : '') + (n === pick ? ' p' : '');
      return `<button type="button" class="${cls}" data-n="${n}" aria-label="Day ${n}: ${esc(d.t)}"><small>DAY ${n}</small>${done ? SVG(VW.tick, 18) : `<b>${esc(d.s)}</b>`}</button>`; }).join('');
    const tag = pick < t ? `DAY ${pick} · DONE` : pick === t ? 'TODAY' : pick === t + 1 ? 'TOMORROW' : `DAY ${pick} · COMING UP`;
    const btn = pick < t ? '<button type="button" class="rp">Replay Mira</button>' : pick === t ? '<button type="button" class="czWkY sm">Show me</button>' : '';
    strip.innerHTML = `<div class="hd"><span><b>Your first week</b><small>Day ${t} of 7 · one new thing every day you play</small></span><button type="button" class="x" aria-label="Close">${SVG(VW.close)}</button></div>
      <div class="tl">${tiles}</div><div class="dt"><span><small>${tag}</small><b>${esc(x.t)}</b><em>${esc(x.l)}</em></span>${btn}</div>`;
    strip.querySelector('.x').onclick = closeAll; strip.querySelectorAll('.tl button').forEach(b => b.onclick = () => { pick = +b.dataset.n; drawStrip(); });
    const rp = strip.querySelector('.rp'); if (rp) rp.onclick = () => { closeAll(); setTimeout(() => intro(pick, true), 200); };
    const sm = strip.querySelector('.czWkY'); if (sm) sm.onclick = () => { closeAll(); setTimeout(() => { if (pick === 3 && lv() < 3) notYet(); else if (pick === 7) day7(true); else if (has(pick) || pick === 2) { const a = ACT[pick]; if (a.pre) a.pre(); a.go(); } else intro(pick); }, 200); }; }

  // ---- tomorrow teaser: once a day, after the day's 3 missions (or after the intro when they are already done). Not after Day 7. ----
  W.teaser = () => { const t = today(); if (!W.on || t < 2 || t >= 7 || LS.get('vin_wk_tmr') === day()) return; if (busy()) { setTimeout(W.teaser, 2000); return; } LS.set('vin_wk_tmr', day());
    const x = INFO[t + 1]; VTe('tomorrow_seen', { day: t + 1 }); freeKeys();
    tmr.innerHTML = `<small>TOMORROW · DAY ${t + 1}</small><div class="tt">${SVG(x.i)}<b>${esc(x.t)}</b></div><p>${esc(x.tm || x.l)}</p><div class="ds">${[1, 2, 3, 4, 5, 6, 7].map(n => `<i class="${n <= t ? 'd' : n === t + 1 ? 't' : ''}"></i>`).join('')}</div><button type="button" class="czWkG">See you tomorrow</button>`;
    tmr.querySelector('button').onclick = closeAll; tmr.hidden = false; dim.hidden = false; };
  const teaser = W.teaser;

  // ---- Day 7: one week in Vinland (the share card on the left, what you got on the right) ----
  const avSrc = () => { const i = document.querySelector('#czCit .av img'); return i ? i.src : ''; };
  const jobLine = () => CZ.job && CZ.job.job === 'driver' ? 'Citizen · Delivery Driver' : 'Citizen of Vinland';
  function day7(replay) { if (!replay) { seen(7); VTe('week_done', null); W.on = false; LS.set('vin_week', { n: W.n, on: false, seen: W.seen, d: day() }); } freeKeys();
    const u = String(meName || '').replace(/^@/, ''), st = Math.max(1, W.stamps);
    w7.innerHTML = `<div class="sc" aria-label="Your share card"><span class="k">VINLAND</span><span class="h">One week in Vinland</span><span class="av"><img alt="" src="${esc(avSrc())}"></span><span class="u">@${esc(u)}</span><span class="j">${esc(jobLine())}</span><span class="cs"><span>7 days</span><span>${st} stamp${st === 1 ? '' : 's'}</span></span><span class="f">Your home is waiting · link in bio</span></div>
      <div class="rt"><div class="hh"><small>DAY 7</small><b>One week in Vinland!</b><span>You're a real citizen now. Thanks for being here.</span></div>
      <div class="rw">${SVG(VW.stamp, 28)}<span>First Week stamp</span><b>+50 <small>added</small></b></div>${W.sbt ? `<div class="rw">${SVG(VW.flame, 28)}<span>7 days in a row</span><b>+100</b></div>` : ''}
      <div class="bt"><button type="button" class="czWkY sh">Share to my story</button><button type="button" class="lt">Done</button></div></div>`;
    const bt = w7.querySelector('.bt'), done = () => { closeAll(); };
    w7.querySelector('.lt').onclick = done;
    w7.querySelector('.sh').onclick = async () => { const ok = await share7(u, st); if (!ok) return; bt.innerHTML = '<span class="ok">Card saved. Post it and tag @buildacountry!</span><button type="button" class="czWkG">Done</button>'; bt.querySelector('button').onclick = done; };
    w7.hidden = false; dim.hidden = false; }
  // the story picture: 1080 × 1920, the same card, drawn in the browser like the Day 1 card (nothing is uploaded, no links on it)
  async function share7(u, st) { VTe('week_share', null); let blob = null;
    try { await document.fonts.load('700 80px Fredoka'); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'), F = (w, s) => `${w} ${s}px Fredoka, sans-serif`;
      g.fillStyle = '#2b9b86'; g.fillRect(0, 0, 1080, 1920); g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(120 + i * 110, 1780 - (i % 2) * 60, 90, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.globalAlpha = .9; g.font = F(600, 44); g.fillText('V I N L A N D', 540, 360); g.globalAlpha = 1;
      g.font = F(700, 112); g.fillText('One week', 540, 520); g.fillText('in Vinland', 540, 640);
      const img = await new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = avSrc(); });
      g.save(); g.beginPath(); g.arc(540, 900, 190, 0, 7); g.fillStyle = '#fff8ec'; g.fill(); g.beginPath(); g.arc(540, 900, 170, 0, 7); g.fillStyle = '#f7c99b'; g.fill(); g.clip();
      if (img) { const s = 340 / Math.min(img.width, img.height); g.drawImage(img, 540 - img.width * s / 2, 900 - 170 - img.height * s * .02, img.width * s, img.height * s); } g.restore();
      g.fillStyle = '#fff'; g.font = F(600, 64); g.fillText('@' + u, 540, 1200); g.globalAlpha = .9; g.font = F(400, 44); g.fillText(jobLine(), 540, 1270); g.globalAlpha = 1;
      const chip = (t, x) => { g.font = F(600, 40); const w = g.measureText(t).width + 64; g.fillStyle = '#fff8ec'; g.beginPath(); g.roundRect(x - w / 2, 1340, w, 76, 38); g.fill(); g.fillStyle = '#1d6e5f'; g.fillText(t, x, 1392); };
      chip('7 days', 400); chip(st + ' stamp' + (st === 1 ? '' : 's'), 680);
      g.fillStyle = '#fff'; g.globalAlpha = .92; g.font = F(500, 42); g.fillText('Your home is waiting · link in bio', 540, 1600); g.globalAlpha = 1;
      blob = await new Promise(r => c.toBlob(r, 'image/png')); } catch (e) {}
    if (!blob) { toast('Could not make the card here'); return false; }
    const file = typeof File === 'function' ? new File([blob], 'vinland-week.png', { type: 'image/png' }) : null;
    try { if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vinland-week.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); return true; }

  W.intro = intro; W.day7 = day7; W.notYet = notYet; W.close = closeAll; W.tick = tick; W.share7 = share7;
  setInterval(() => { if (W.on && SESS()) tick(); }, 20e3);   // light: a few checks every 20 s, only during the first week
})();
// ---- STEP 7 (10 Dec, Dev): SHOP VISITS + THE PASSPORT (test game). Walk up to a citizen's shop (Level 2+): Visit → the card → Say hi (counted by the server
// after 10+ s while you are still there: the owner gets a shop point and usually +1 Vera; you get the shop's stamp). The passport: Districts / Shops / Firsts / Events.
(() => {
  const VW = window.VICONS.week, VSH = window.VICONS.shops; if (!VSH) return;
  const SVG = (d, w, fill) => `<svg viewBox="0 0 24 24" width="${w || 24}" height="${w || 24}" fill="${fill || 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const post = b => { const se = SESS(); return capi(Object.assign(se ? { token: se.token } : {}, b)).catch(() => null); };
  const lv = () => Math.max(CZ.lvl ? CZ.lvl.shown : 1, CZ.lvl ? CZ.lvl.floor : 1);
  const FOUND = ['_mrdevsingh', 'padhalikhajaatt'];
  const SV = CZ.shopv = { info: new Map() };
  async function load() { const r = await post({ action: 'shops' }); if (!r || !r.ok) return; SV.info = new Map(r.shops.map(s => [s.spot, CZ.hid && CZ.hid.has(String(s.owner || '').toLowerCase()) ? Object.assign({}, s, { name: s.type || 'Shop', named: false }) : s]));   /* PRE-BETA Part 2: a blocked owner's shop shows only its type */ SV.gen = (SV.gen || 0) + 1; } SV.reload = () => load();   // PRE-BETA Part 2: after a block/unblock
  load(); setInterval(() => { if (!document.hidden) load(); }, 600e3);
  SV.stars = n => `<i class="st">${[1, 2, 3, 4, 5].map(i => SVG(VSH.star, 9, i <= n ? 'currentColor' : 'none')).join('')}</i>`;   // the sign's stars (the game's own sign: the public 3D map is not touched)

  // ---- near a shop: the main button ----
  const front = s => { const a = s.ry || 0; return { x: s.x + Math.sin(a) * 4.6, z: s.z + Math.cos(a) * 4.6 }; };
  const me = () => String(meName || '').toLowerCase();
  function near() { let b = null, bd = 6; for (const s of shops) { const f = front(s), d = Math.hypot(f.x - px, f.z - pz); if (d < bd) { const i = SV.info.get(s.n); if (!i || i.owner.toLowerCase() === me() || FOUND.includes(i.owner.toLowerCase())) continue; bd = d; b = { s, i, f }; } } return b; }
  SV.act = () => { if (driving || lv() < 2 || !SESS() || FOUND.includes(me())) return null; const n = near(); if (!n) return null; SV.cur = n; return ['shopv', 'Visit ' + n.i.type.toLowerCase(), '@' + n.i.owner]; };   /* "Visit café" over "@meera_23": the 88 px button has no room for both on one line */
  SV.doAct = k => { if (k !== 'shopv' || !SV.cur) return false; open(SV.cur); return true; };

  // ---- the visit card ----
  const css = document.createElement('style'); css.textContent = `
#czTags div.shop i.st { display: inline-flex; gap: 1px; margin-left: 5px; color: #ffc23d; vertical-align: -1px; } #czTags div.shop i.st svg { width: 9px; height: 9px; }
#czSV { left: 50%; top: calc(64px + var(--t, 0px)); transform: translateX(-50%); width: 400px; padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czSV .hd { display: flex; align-items: center; gap: 12px; } #czSV .av { width: 48px; height: 48px; border-radius: 24px; background: #e8b48a; border: 3px solid #fff8ec; box-shadow: 0 2px 0 #e2d1b1; flex: none; display: grid; place-items: center; color: #fff; font-size: 20px; font-weight: 700; box-sizing: border-box; }
#czSV .hd > .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.2; } #czSV .hd b { font-size: 19px; font-weight: 700; overflow-wrap: anywhere; } #czSV .hd small { font-size: 13px; font-weight: 400; color: #8a6d55; }
#czSV .lv { font-size: 12px; font-weight: 600; color: #1d6e5f; background: #e3f1ec; padding: 4px 10px; border-radius: 12px; flex: none; white-space: nowrap; }
#czSV .nx { display: flex; flex-direction: column; gap: 4px; } #czSV .nx > div:first-child { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; } #czSV .nx > div:first-child span:last-child { color: #8a6d55; flex: none; }
#czSV .br { height: 8px; border-radius: 4px; background: #ecdcbf; overflow: hidden; } #czSV .br i { display: block; height: 8px; border-radius: 4px; background: #ffc23d; transition: width .5s; }
#czSV .hi { display: flex; align-items: center; gap: 14px; } #czSV .hi span { font-size: 13px; font-weight: 400; color: #8a6d55; }
#czSV .yel { height: 44px; padding: 0 28px; border: 0; border-radius: 22px; background: #ffc23d; box-shadow: 0 3px 0 #e0a21f; color: #5a3e2b; font-size: 15px; font-weight: 700; flex: none; }
#czSV .ok { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 14px; background: #e3f1ec; } #czSV .ok > svg { color: #2b9b86; width: 28px; height: 28px; flex: none; }
#czSV .ok > span { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; } #czSV .ok b { font-size: 14px; font-weight: 600; color: #1d6e5f; } #czSV .ok small { font-size: 12px; font-weight: 400; color: #5a3e2b; }
#czSV .bye { height: 40px; padding: 0 16px; border: 0; border-radius: 20px; background: #2b9b86; box-shadow: 0 3px 0 #217a69; color: #fff; font-size: 14px; font-weight: 600; flex: none; position: relative; } #czSV .bye::before { content: ''; position: absolute; inset: -4px -2px; }
#czSV .x, #czPP .x { width: 36px; height: 36px; border: 0; border-radius: 18px; background: #f1e6d2; color: #5a3e2b; display: grid; place-items: center; padding: 0; position: relative; flex: none; } #czSV .x::before, #czPP .x::before { content: ''; position: absolute; inset: -4px; } #czSV .x svg, #czPP .x svg { width: 14px; height: 14px; }
#czPP { left: 50%; top: calc(64px + var(--t, 0px)); transform: translateX(-50%); width: 600px; padding: 12px 18px 14px; display: flex; flex-direction: column; gap: 8px; background: #faf5ea; border-radius: 24px; box-shadow: 0 4px 0 #e2d1b1, 0 14px 30px rgba(40,20,10,.22); }
#czPP .hd { display: flex; align-items: center; gap: 10px; } #czPP .hd > svg { width: 26px; height: 26px; color: #2b9b86; flex: none; } #czPP .hd > span { flex: 1; display: flex; flex-direction: column; line-height: 1.2; min-width: 0; } #czPP .hd b { font-size: 18px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } #czPP .hd small { font-size: 12px; font-weight: 400; color: #8a6d55; }
#czPP .tb { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; padding: 3px; border-radius: 20px; background: #f1e6d2; } #czPP .tb button { height: 34px; border: 0; border-radius: 17px; background: transparent; color: #8a6d55; font-size: 13px; font-weight: 600; position: relative; } #czPP .tb button::before { content: ''; position: absolute; inset: -5px 0; } #czPP .tb button.on { background: #fff8ec; color: #5a3e2b; }
#czPP .gr { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px 4px; max-height: 128px; overflow-y: auto; }
#czPP .it { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; } #czPP .it i { width: 38px; height: 38px; border-radius: 19px; box-sizing: border-box; border: 2px dashed #cbb593; display: grid; place-items: center; font-style: normal; font-size: 13px; font-weight: 700; color: #8a6d55; }
#czPP .it.g i { border: 3px solid #e3f1ec; background: #2b9b86; color: #fff; } #czPP .it.k i svg { width: 16px; height: 16px; } #czPP .it span { font-size: 11px; font-weight: 400; color: #8a6d55; text-align: center; line-height: 1.1; overflow-wrap: anywhere; max-width: 100%; } #czPP .it.g span { color: #5a3e2b; }
#czPP .em { height: 110px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 16px; border: 2px dashed #e2d1b1; } #czPP .em b { font-size: 15px; font-weight: 600; } #czPP .em span { font-size: 13px; font-weight: 400; color: #8a6d55; }
#czPP .gl { display: flex; align-items: center; gap: 10px; padding: 6px 12px; border-radius: 14px; background: #fff0c9; font-size: 13px; min-height: 32px; box-sizing: border-box; } #czPP .gl span { flex: 1; font-weight: 600; } #czPP .gl b { font-weight: 700; color: #b5791a; }
#czSVdim { background: rgba(70,46,26,.42); }
#czSV .rp { display: flex; justify-content: flex-end; margin: -4px 0 -8px; } #czSV .rpb { height: 44px; padding: 0 4px; border: 0; background: none; color: #8a6d55; font: 400 12px var(--FR); text-decoration: underline; cursor: pointer; } #czSV .rp span { font-size: 12px; font-weight: 400; color: #8a6d55; line-height: 44px; }`;
  document.head.appendChild(css);
  const mk = (id, cls) => { const e = document.createElement('div'); e.id = id; e.className = cls; e.hidden = true; e.addEventListener('pointerdown', ev => ev.stopPropagation()); root.appendChild(e); return e; };
  const dim = mk('czSVdim', 'czJdim'), card = mk('czSV', 'czJ cd'), pp = mk('czPP', 'czJ cd');
  const close = () => { card.hidden = pp.hidden = dim.hidden = true; clearTimeout(V.t); V.on = false; };
  dim.onclick = close;
  const V = { on: false };
  const here = () => V.n && Math.hypot(V.n.f.x - px, V.n.f.z - pz) < 9;
  async function open(n) { for (const k in keys) keys[k] = false; V.on = true; V.n = n; V.t0 = Date.now(); V.state = 'hi'; V.shop = Object.assign({ name: n.i.name, owner: n.i.owner, area: n.s.n <= 24 ? 'Market' : n.s.n <= 44 ? 'New Market' : 'Beach shops', spot: n.s.n, level: n.i.level || 1, points: n.i.points || 0 }, {}); draw(); card.hidden = dim.hidden = false;
    VTe('shop_visit_start', { sp: n.s.n }); const r = await post({ action: 'shop_visit_start', spot: n.s.n }); if (!V.on) return;
    if (!r || !r.ok) { V.state = 'msg'; V.msg = (r && r.msg) || 'The shop is closed right now. Try again later.'; draw(); return; }
    V.shop = r.shop; V.stamps = r.stamps; V.canRep = !!r.can_report; V.rep = false; if (r.counted) V.state = 'again'; draw(); }
  const lvNext = s => s.next_at ? { t: 'Next: ' + s.next, a: `${s.points} / ${s.next_at}`, p: Math.max(0, Math.min(1, (s.points - (s.from || 0)) / (s.next_at - (s.from || 0)))) } : { t: 'Top level: famous in Vinland', a: `${s.points} points`, p: 1 };
  function draw() { const s = V.shop, x = lvNext({ next: SHOP_NEXT[s.level] || '', from: [0, 0, 50, 200, 600, 1500][s.level], next_at: s.next_at !== undefined ? s.next_at : [0, 50, 200, 600, 1500, null][s.level], ...s }), st = V.stamps;
    const foot = V.state === 'hi' ? `<div class="hi"><button type="button" class="yel">Say hi</button><span>${V.wait ? 'One moment, the owner is coming…' : 'Your visit helps this shop grow.'}</span></div>`
      : V.state === 'done' ? `<div class="ok">${SVG(VSH.stamp, 28)}<span><b>${V.fresh ? 'Stamp added: ' + esc(s.name) : 'Thanks for visiting ' + esc(s.name)}</b><small>${st.have} of 68 shops${st.next ? ` · ${st.left} more to the next +50` : ''}</small></span><button type="button" class="bye">Bye!</button></div>`
      : V.state === 'again' ? `<div class="ok">${SVG(VSH.stamp, 28)}<span><b>You said hi here today</b><small>Come back tomorrow · ${st ? st.have : 0} of 68 shops</small></span><button type="button" class="bye">Bye!</button></div>`
      : `<div class="ok">${SVG(VSH.stamp, 28)}<span><b>${esc(V.msg || '')}</b></span><button type="button" class="bye">OK</button></div>`;
    card.innerHTML = `<div class="hd"><span class="av">${esc((s.owner || '?').replace(/^[^a-z0-9]+/i, '').slice(0, 1).toUpperCase())}</span><div class="tx"><b>${esc(s.name)}</b><small>Owner @${esc(s.owner)} · ${esc(s.area)}, spot ${s.spot}</small></div><span class="lv">Shop level ${s.level}</span></div>
      <div class="nx"><div><span>${esc(x.t)}</span><span>${esc(x.a)}</span></div><div class="br"><i style="width:${(x.p * 100).toFixed(0)}%"></i></div></div>${foot}${V.canRep || V.rep ? `<div class="rp">${V.rep ? '<span>Reported. Thanks, we will take a look.</span>' : '<button type="button" class="rpb">Report name</button>'}</div>` : ''}`;
    const rb = card.querySelector('.rpb'); if (rb) rb.onclick = async () => { rb.disabled = true; const r2 = await post({ action: 'shop_name_report', spot: V.n.s.n }); if (r2 && r2.ok) { VTe('shop_name_reported', { sp: V.n.s.n }); V.canRep = false; V.rep = true; draw(); } else rb.disabled = false; };
    const y = card.querySelector('.yel'); if (y) y.onclick = hi; const b = card.querySelector('.bye'); if (b) b.onclick = close; }
  const SHOP_NEXT = ['', 'Awning and a sign with the owner\'s name', 'Lights at night and outdoor tables', 'Flowers, a banner and a small crowd outside', 'Famous gold sign'];
  async function hi() { if (V.busy) return; const left = 10500 - (Date.now() - V.t0); if (left > 0) { V.wait = true; draw(); clearTimeout(V.t); V.t = setTimeout(hi, left); return; }   /* counts after 10 s: the button waits with them */
    V.busy = true; V.wait = false; const r = await post({ action: 'shop_hi', spot: V.n.s.n, here: !!here() }); V.busy = false; if (!V.on) return;
    if (r && r.ok && r.counted) { VTe('shop_hi', { sp: V.n.s.n }); V.shop = r.shop; V.stamps = r.stamps; V.fresh = !!r.new_stamp; V.state = r.again ? 'again' : 'done';
      if (r.level_up) { VTe('shop_level_up', { sp: V.n.s.n, lv: r.level_up }); const i = SV.info.get(V.n.s.n); if (i) { i.level = r.level_up; SV.gen++; } }
      if (CZ.dm && CZ.dm.after) CZ.dm.after('shop'); draw(); return; }
    if (r && r.error === 'wait') { V.t0 = Date.now() - 10500 + (r.wait || 1) * 1000; return hi(); }
    V.state = 'msg'; V.msg = (r && r.msg) || 'Could not say hi right now. Try again.'; draw(); }

  // ---- the passport ----
  let PD = null, tab = 0;
  const NAMES = { plaza: 'Central', sw: 'Suburb West', se: 'Suburb East', garden: 'Garden', river: 'Riverside', beach: 'Beach', city: 'New City', forest: 'Forest', ash: 'Ashford', brook: 'Brookhaven', air: 'Airport' };
  SV.passport = async t => { for (const k in keys) keys[k] = false; tab = t || 0; PD = null; drawPP(); pp.hidden = dim.hidden = false; VTe('passport_open', null); const r = await post({ action: 'passport' }); if (pp.hidden) return; PD = r && r.ok ? r : { err: true }; drawPP(); };
  function drawPP() { const u = String(meName || '').replace(/^@/, ''), d = PD;
    const nD = d && d.districts ? d.districts.filter(x => x.got).length : 0, nS = d && d.shops ? d.shops.filter(x => x.got).length : 0, nF = d && d.firsts ? d.firsts.filter(x => x.got).length : 0;
    const tabs = [`Districts ${nD}/11`, `Shops ${nS}/68`, `Firsts ${nF}/9`, 'Events 0'];
    const it = (got, mark, name, extra) => `<div class="it${got ? ' g' : ''}${extra || ''}"><i>${got ? esc(mark) : ''}</i><span>${esc(name)}</span></div>`;
    let body = '', line = '', goal = '', pay = '';
    if (!d) body = '<div class="em"><span>Opening your passport…</span></div>';
    else if (d.err) body = '<div class="em"><b>Could not open the passport</b><span>Check your internet and try again.</span></div>';
    else if (tab === 0) { line = `${nD} of 11 districts visited`; body = `<div class="gr">${d.districts.map(x => it(x.got, NAMES[x.id].slice(0, 1), NAMES[x.id])).join('')}</div>`;
      goal = d.explorer ? 'Your name-tag title: Explorer' : 'Visit all 11 for the name-tag title "Explorer"'; pay = d.explorer ? 'Got it' : 'Title'; }
    else if (tab === 1) { line = `${nS} of 68 citizen shops visited`; const got = d.shops.filter(x => x.got), fill = Math.max(16, Math.ceil((got.length + 4) / 8) * 8);
      body = `<div class="gr">${got.map(x => { const o = x.owner || (x.name || '').replace(/^@/, '').split("'")[0]; return it(true, (x.named ? x.name : o).replace(/^[^a-z0-9]+/i, '').slice(0, 1).toUpperCase(), x.named ? x.name : (x.type || 'Shop')); }).join('')}${Array.from({ length: Math.max(0, fill - got.length) }, () => it(false, '', '?')).join('')}</div>`;
      goal = d.goal ? `${d.goal.left} more shop${d.goal.left === 1 ? '' : 's'} to the next milestone (${d.goal.t.replace(/\D/g, '')})` : 'Every milestone done!'; pay = d.goal ? '+50' : ''; }
    else if (tab === 2) { line = 'Your first times in Vinland'; const SH = { firstday: 'First Day', firstweek: 'First Week', delivery: 'Delivery', shop: 'Shop visit', promo: 'Promotion', plot: 'Plot', map3d: '3D map', missions: 'All 3', party: 'Party' };   /* the mockup's short names */
      body = `<div class="gr">${d.firsts.map(x => x.locked ? `<div class="it k"><i>${SVG(window.VICONS.missions.lock, 16)}</i><span>${esc(SH[x.k] || x.name)}</span></div>` : it(x.got, (SH[x.k] || x.name).slice(0, 1), SH[x.k] || x.name)).join('')}</div>`;
      const nx = d.firsts.find(x => !x.got && !x.locked); goal = nx ? 'Next: ' + nx.name : 'All the firsts you can get today!'; pay = nx ? 'Stamp' : ''; }
    else if (d.events && d.events.length) { line = 'Holidays, Sports Cups and big days';   /* PRE-BETA Part 2: Founding Tester is the first event stamp (beta list only, never for sale) */
      body = `<div class="gr">${d.events.map(x => it(x.got, (x.name || '').slice(0, 1), x.name)).join('')}</div>`;
      const nx = d.events.find(x => !x.got); goal = nx ? (nx.k === 'founding' ? 'Play one day in the beta to get it' : nx.k === 'xmas2026' ? (nx.open ? 'Visit the Citizens\' Plaza before 1 Jan to get it' : 'Opens 20 Dec at the Citizens\' Plaza') : 'Next: ' + nx.name) : 'Thank you for testing Vinland!';   /* CHRISTMAS 2026 */ pay = nx ? '+50' : ''; }
    else { line = 'Holidays, Sports Cups and big days'; body = '<div class="em"><b>No events yet</b><span>Event stamps come with holidays and Sports Cups.</span></div>'; }
    pp.innerHTML = `<div class="hd">${SVG(VW.passport, 26)}<span><b>Passport · @${esc(u)}</b><small>${esc(line)}</small></span><button type="button" class="x" aria-label="Close">${SVG(window.VICONS.missions.close)}</button></div>
      <div class="tb">${tabs.map((t, i) => `<button type="button" class="${i === tab ? 'on' : ''}" data-i="${i}">${t}</button>`).join('')}</div>${body}${goal ? `<div class="gl"><span>${esc(goal)}</span><b>${esc(pay)}</b></div>` : ''}`;
    pp.querySelector('.x').onclick = close; pp.querySelectorAll('.tb button').forEach(b => b.onclick = () => { tab = +b.dataset.i; VTe('passport_tab', { tab: ['districts', 'shops', 'firsts', 'events'][tab] }); drawPP(); }); }

  // ---- district stamps (reached a travel stop: bus, car or foot) and the first 3D map: the game tells the server once ----
  const marked = new Set(LS.get('vin_pp_mk') || []);
  const mark = k => { if (marked.has(k) || !SESS()) return; marked.add(k); LS.set('vin_pp_mk', [...marked]); post({ action: 'passport_mark', k }).then(r => { if (!r || !r.ok) { marked.delete(k); LS.set('vin_pp_mk', [...marked]); } }); };
  setInterval(() => { if (!SESS() || !CZ.day1 || !CZ.day1.stopById) return; for (const id of Object.keys(NAMES)) { const s = CZ.day1.stopById(id); if (s && !marked.has('district:' + id) && Math.hypot(s.x - px, s.z - pz) < 30) mark('district:' + id); } }, 2000);
  { const b = document.querySelector('#czMapBig .s3'); if (b) b.addEventListener('click', () => mark('first:3dmap')); }
  SV.close = close; SV.open = open; SV.mark = mark; SV.load = load;
})();
// ---- STEP 8 (10 Dec, Dev): THE VERA SHOP ("store"). The shop itself is the citizen panel's Shop tab (lobby-test); here: the code-made emotes and special looks,
// the Mall door (main button "Shop" + the TODAY sign) and the bought emotes in the emote menu. Prices and the balance check live on the server only.
(() => {
  const NAMES = { clap: 'Clap', cheer: 'Cheer', laugh: 'Laugh', dance: 'Dance', fireworks: 'Fireworks' }, DUR = { clap: 1.6, cheer: 1.5, laugh: 1.7, dance: 2.6, fireworks: 2.2 };
  // the emotes: Kenney's own bones (arm-left, arm-right, torso, head), moved in code on top of the idle clip. No new files; a few rotations a frame.
  const set = (c, n, rx, ry, rz) => { const b = c.bones[n], r = c.rest[n]; if (b && r) b.rotation.set(r.r.x + rx, r.r.y + ry, r.r.z + rz); };
  const lift = (c, dy) => { const b = c.bones.torso, r = c.rest.torso; if (b && r) b.position.y = r.p.y + dy; };
  // Kenney's bind pose has the arms straight out to the sides: z lifts an arm (left +, right -), y swings it forward (left -, right +).
  const POSE = {
    clap: (c, t) => { const k = (Math.sin(t * 15) + 1) / 2; set(c, 'arm-left', 0, -1.4 - 0.32 * k, -0.25); set(c, 'arm-right', 0, 1.4 + 0.32 * k, 0.25); set(c, 'head', 0.06, 0, 0); },
    cheer: (c, t) => { const w = Math.sin(t * 9) * 0.25; set(c, 'arm-left', 0, -0.2, 1.0 + w); set(c, 'arm-right', 0, 0.2, -1.0 - w); lift(c, Math.abs(Math.sin(t * 6)) * 0.05); set(c, 'head', -0.2, 0, 0); },
    laugh: (c, t) => { const sh = Math.sin(t * 24) * 0.07; set(c, 'torso', -0.1 + sh, 0, 0); set(c, 'head', -0.3 + sh, 0, 0); set(c, 'arm-left', 0, -0.95, -1.0); set(c, 'arm-right', 0, 0.95, 1.0); },
    dance: (c, t) => { const a = Math.sin(t * 7); set(c, 'arm-left', 0, -0.35, 0.75 * a); set(c, 'arm-right', 0, 0.35, 0.75 * a); set(c, 'torso', 0, Math.sin(t * 3.5) * 0.4, 0); lift(c, Math.abs(a) * 0.045); set(c, 'head', 0, -Math.sin(t * 3.5) * 0.3, a * 0.12); },
    fireworks: (c, t) => { const k = Math.min(1, t * 4); set(c, 'arm-left', 0, -0.3 * k, -1.3 + 2.55 * k); set(c, 'arm-right', 0, 0.3 * k, 1.3 - 2.55 * k); set(c, 'head', -0.3 * k, 0, 0); } };
  // fireworks: two small bursts of 36 coloured points above your head (one draw call, gone after 2 s)
  const COLS = ['#ffc23d', '#e8645a', '#2b9b86', '#7fa7d9', '#f2a7b5', '#fff8ec'];
  function burst(c) { const n = 36, g = new T.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.2 - 0.2, cl = new T.Color(COLS[i % COLS.length]); dir.push([Math.cos(a) * Math.cos(e), Math.sin(e) + 0.4, Math.sin(a) * Math.cos(e)]); col.set([cl.r, cl.g, cl.b], i * 3); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, depthWrite: false, fog: false }), p = new T.Points(g, m), s = 1 / (c.root.scale.x || 1); p.scale.setScalar(s); p.frustumCulled = false; c.root.add(p); return { p, g, m, dir, t: 0 }; }
  const VEMO = window.VEMO = { list: Object.keys(NAMES), name: k => NAMES[k] || k, has: k => !!NAMES[k],
    play(c, k) { if (!POSE[k]) return; if (c.fx && c.fx.fw) c.fx.fw.forEach(f => { f.p.parent && f.p.parent.remove(f.p); f.g.dispose(); f.m.dispose(); });
      if (c.cur !== 'idle') c.play('idle'); c.fx = { k, t: 0, d: DUR[k], fw: [] }; c.busy = DUR[k]; },
    fx(c, dt) { const f = c.fx; f.t += dt; if (f.t >= f.d) { for (const n of ['arm-left', 'arm-right', 'torso', 'head']) set(c, n, 0, 0, 0); lift(c, 0); f.fw.forEach(x => { x.p.parent && x.p.parent.remove(x.p); x.g.dispose(); x.m.dispose(); }); c.fx = null; return; }
      POSE[f.k](c, f.t);
      if (f.k === 'fireworks') { if (f.fw.length === 0 && f.t > 0.25) f.fw.push(burst(c)); if (f.fw.length === 1 && f.t > 0.95) f.fw.push(burst(c));
        for (const x of f.fw) { x.t += dt; const a = x.g.attributes.position.array, r = 0.35 + x.t * 1.9; for (let i = 0; i < x.dir.length; i++) { const d = x.dir[i]; a[i * 3] = d[0] * r; a[i * 3 + 1] = 2.3 + d[1] * r - x.t * x.t * 0.9; a[i * 3 + 2] = d[2] * r; } x.g.attributes.position.needsUpdate = true; x.m.opacity = Math.max(0, 1 - x.t / 1.1); } } },
    // special looks: the same Kenney citizen in a colour version (your own copy of the material; Rainbow = colour bands)
    special(c, k) { const L = { gold: [1.2, 0.95, 0.4, 0.42, 0.27, 0.02], midnight: [0.3, 0.36, 0.82, 0.02, 0.03, 0.14], snow: [0.95, 0.97, 1, 0.3, 0.32, 0.36], rainbow: [1, 1, 1, 0, 0, 0] }[k];
      if (c.spK === (L ? k : '')) return; c.spK = L ? k : '';
      c.root.traverse(o => { if (!o.isSkinnedMesh) return; if (!o.userData.mat0) o.userData.mat0 = o.material; if (!L) { if (o.material !== o.userData.mat0) { o.material.dispose(); o.material = o.userData.mat0; } return; }
        const m = o.userData.mat0.clone(); m.color.setRGB(L[0], L[1], L[2]); if (m.emissive) m.emissive.setRGB(L[3], L[4], L[5]); if (o.material !== o.userData.mat0) o.material.dispose(); o.material = m; });
      // 10 Dec (Dev): Rainbow = bands from shoes to hair (red, orange, yellow, green, blue, purple), so it never reads as one colour like Royal Gold.
      // A colour per vertex from its height, made once per body shape and kept; only your copy of the material uses it. Nothing runs per frame.
      if (k === 'rainbow') { const ms = [], V = new T.Vector3();
        c.root.traverse(o => { if (o.isSkinnedMesh && o.material !== o.userData.mat0) ms.push(o); });
        // a colour per body part from the Kenney bones: purple hair, orange shirt, green sleeves, blue trousers, red shoes; the face keeps its own colour
        const COL = { hair: '#9b5cff', torso: '#ff7a1a', arm: '#22b85a', leg: '#2a7fff', shoe: '#e8322a', face: '#ffffff' }, CC = {}; for (const n in COL) CC[n] = new T.Color(COL[n]);
        const part = n => /^head/.test(n) ? 'head' : /^arm/.test(n) ? 'arm' : /^leg/.test(n) ? 'leg' : 'torso';
        const info = o => { const g = o.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, bs = o.skeleton.bones, out = [];
          for (let i = 0; i < P.count; i++) { let bi = SI.getX(i), bw = SW.getX(i); if (SW.getY(i) > bw) { bw = SW.getY(i); bi = SI.getY(i); } if (SW.getZ(i) > bw) { bw = SW.getZ(i); bi = SI.getZ(i); } if (SW.getW(i) > bw) bi = SI.getW(i);
            out.push([part((bs[bi] && bs[bi].name) || ''), V.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).y]); } return out; };
        const todo = ms.filter(o => !o.geometry.userData.rb), all = todo.map(info), R = {};
        all.flat().forEach(([p, y]) => { const r = R[p] || (R[p] = [Infinity, -Infinity]); if (y < r[0]) r[0] = y; if (y > r[1]) r[1] = y; });
        todo.forEach((o, m) => { const n = all[m].length, col = new Float32Array(n * 3);
          all[m].forEach(([p, y], i) => { const r = R[p], t = (y - r[0]) / (r[1] - r[0] + 1e-6), C = CC[p === 'head' ? (t > 0.55 ? 'hair' : 'face') : p === 'leg' ? (t < 0.22 ? 'shoe' : 'leg') : p]; col.set([C.r, C.g, C.b], i * 3); });
          o.geometry.setAttribute('color', new T.BufferAttribute(col, 3)); o.geometry.userData.rb = 1; });
        for (const o of ms) { o.material.vertexColors = true; o.material.color.setRGB(1.1, 1.1, 1.1); o.material.needsUpdate = true; } } } };

  // ---- the Mall door: the main button says "Shop"; a small TODAY sign over the door ----
  const S = CZ.store = { today: [], own: [] };
  const NM = { 'hat:cap': 'Cap', 'hat:sunhat': 'Sun hat', 'hat:beanie': 'Beanie', 'hat:tophat': 'Top hat', 'hat:turban': 'Turban', 'acc:glasses': 'Glasses', 'acc:sunglasses': 'Sunglasses', 'acc:scarf': 'Scarf', 'acc:backpack': 'Backpack', 'acc:necklace': 'Necklace',
    'look:gold': 'Royal Gold', 'look:midnight': 'Midnight', 'look:rainbow': 'Rainbow', 'look:snow': 'Snow', 'car:scooter': 'Scooter', 'car:autoRickshaw': 'Auto rickshaw', 'car:carVan': 'Van', 'car:carPickup': 'Pickup', 'car:carSedan': 'Sedan', 'car:carSUV': 'SUV', 'car:carSports': 'Sports car',
    'pet:dog': 'Pet dog', 'pet:cat': 'Pet cat', 'party:lanterns': 'Lanterns', 'party:diwaliLights': 'Diwali lights', 'garden:flowers': 'Flower garden', 'garden:vegetables': 'Vegetable garden', 'garden:rock': 'Rock garden', 'garden:fountain': 'Fountain', 'garden:swing': 'Swing',
    'fence:picket': 'Picket fence', 'fence:hedge': 'Hedge', 'fence:stone': 'Stone wall', 'fence:iron': 'Iron fence', 'fence:bamboo': 'Bamboo fence', 'gate:wooden': 'Wooden gate', 'gate:iron': 'Iron gate', 'gate:arch': 'Arch gate' };
  S.name = id => NM[id] || (id.startsWith('emote:') ? VEMO.name(id.slice(6)) : id.startsWith('paint:') ? id.slice(6) + ' paint' : id.startsWith('home:') ? id.slice(5) + ' home' : id.split(':')[1]);
  S.open = from => { try { localStorage.setItem('vin_store_from', from || 'panel'); } catch (e) {} if (CZ.pan && CZ.pan.open) CZ.pan.open('store'); };
  S.owned = list => { S.own = list; if (CZ.emoMenu) CZ.emoMenu(list); };
  (async () => { try { const r = await capi({ action: 'store' }); if (r && r.ok) S.today = r.today || []; } catch (e) {} })();
  const sign = document.createElement('div'); sign.id = 'czStoreSign'; sign.hidden = true; root.appendChild(sign);
  const css = document.createElement('style'); css.textContent = `#czStoreSign { position: absolute; z-index: 2; left: 0; top: 0; display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; border-radius: 20px; background: #fff8ec; box-shadow: 0 3px 0 #e2d1b1; white-space: nowrap; pointer-events: none; font-family: var(--FR); color: #5a3e2b; zoom: var(--uiz, 1); }
#czStoreSign b { font-size: 11px; font-weight: 700; background: #ffc23d; padding: 3px 8px; border-radius: 10px; } #czStoreSign span { font-size: 13px; } #czStoreSign[hidden] { display: none; }`; document.head.appendChild(css);
  const V3 = new T.Vector3(); let signK = '';
  setInterval(() => { const on = typeof MALL !== 'undefined' && MALL && S.today.length && !driving && px > MALL[1] - 30 && px < MALL[1] + MALL[3] + 30 && pz > MALL[2] - 30 && pz < MALL[2] + MALL[4] + 30 && !(CZ.pan && CZ.pan.on);
    if (!on) { if (!sign.hidden) sign.hidden = true; return; }
    const k = S.today.join(); if (k !== signK) { signK = k; sign.innerHTML = `<b>TODAY</b><span></span>`; sign.querySelector('span').textContent = `${S.name(S.today[0])}, ${S.name(S.today[1])} and ${S.today.length - 2} more`; }
    V3.set(MALL[1] + MALL[3] / 2, 5.2, MALL[2] + MALL[4]).project(CAM); if (V3.z > 1 || Math.abs(V3.x) > 1 || V3.y > 0.75) { sign.hidden = true; return; }
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1; sign.hidden = false; sign.style.transform = `translate(${((V3.x + 1) / 2 * innerWidth / z).toFixed(0)}px,${Math.max(118, (1 - V3.y) / 2 * innerHeight / z).toFixed(0)}px) translate(-50%,-100%)`; }, 200);   // never over the top bar
})();
// ---- PRE-BETA Part 2 (10 Dec, Dev): THE GAME GATE, CHECK-INS, PLAYER CARD (Report / Block), FEEDBACK SCREENSHOT ----
// Gate: the server says if you may play (beta list, devsinghbuilds, stat_testers). If not, a card covers the game. The server refuses game actions too.
// Block works both ways and quietly: hidden people get no name tag, never walk past as themselves, and their shop shows only its type.
(() => {
  const B = CZ.beta = { hid: new Set(), ck: null, ckShown: false };
  CZ.hid = B.hid;
  const css = document.createElement('style'); css.textContent = `
#czGate { position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(248,243,232,.9); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); font-family: 'Fredoka', system-ui, sans-serif; }
#czGate .gc { width: min(440px, 100%); box-sizing: border-box; padding: 22px 22px 18px; border-radius: 26px; background: #fff; box-shadow: 0 4px 0 #e3d6bd; color: #2b2420; text-align: center; zoom: var(--uiz, 1); }
#czGate .gl { font-size: 12px; font-weight: 700; letter-spacing: .14em; color: #2e9c8a; } #czGate h2 { margin: 6px 0 8px; font-size: 26px; line-height: 1.15; } #czGate p { margin: 0 0 16px; font-size: 16px; color: #5a3e2b; line-height: 1.35; }
.czb8 { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 50px; margin-top: 10px; border-radius: 16px; font: 700 17px 'Fredoka', system-ui, sans-serif; text-align: center; }
.czb8.y { background: #ffc446; box-shadow: 0 4px 0 #d99a1c; color: #2b2420; } .czb8.t { background: #2e9c8a; box-shadow: 0 4px 0 #1f7466; color: #fff; } .czb8.c { background: #f4ecdd; color: #5a3e2b; } .czb8.r { background: #fbe9e3; color: #b8462e; }
.czb8.l { min-height: 44px; font-weight: 600; font-size: 15px; color: #1f7466; text-decoration: underline; } .czb8:focus-visible { outline: 3px solid #ffc446; outline-offset: 2px; } .czb8[disabled] { opacity: .55; pointer-events: none; }
#czCk, #czPc { position: absolute; z-index: 40; left: 50%; bottom: calc(16px + env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(420px, calc(100% - 24px)); box-sizing: border-box; padding: 16px 16px 14px; border-radius: 22px; background: #fff; box-shadow: 0 4px 0 #e3d6bd, 0 10px 30px rgba(60,40,20,.18); font-family: 'Fredoka', system-ui, sans-serif; color: #2b2420; zoom: var(--uiz, 1); }
#czCk[hidden], #czPc[hidden], #czGate[hidden] { display: none; }
.cz8h { display: flex; align-items: flex-start; gap: 8px; } .cz8h > div { flex: 1; min-width: 0; } .cz8h small { display: block; font-size: 12px; font-weight: 700; letter-spacing: .1em; color: #2e9c8a; } .cz8h b { display: block; font-size: 19px; line-height: 1.2; margin-top: 2px; } .cz8h i { display: block; font-style: normal; font-size: 13px; color: #8a7560; margin-top: 2px; }
.cz8x { all: unset; cursor: pointer; flex: none; width: 44px; height: 44px; margin: -8px -8px 0 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; color: #8a7560; } .cz8x svg { width: 20px; height: 20px; }
#czCk input { box-sizing: border-box; width: 100%; height: 48px; margin-top: 10px; padding: 0 14px; border: 2px solid #e3d6bd; border-radius: 14px; background: #f8f3e8; font: 500 16px 'Fredoka', system-ui, sans-serif; color: #2b2420; outline: none; } #czCk input:focus { border-color: #2e9c8a; }
.cz8n { display: grid; grid-template-columns: repeat(11, 1fr); gap: 4px; margin-top: 10px; } .cz8n button { all: unset; cursor: pointer; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 12px; background: #f4ecdd; font: 700 15px 'Fredoka', system-ui, sans-serif; color: #5a3e2b; }
.cz8n button[aria-pressed="true"] { background: #2e9c8a; color: #fff; } .cz8s { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: #8a7560; }
@media (max-width: 460px) { .cz8n { grid-template-columns: repeat(6, 1fr); } }
.cz8r { display: flex; gap: 10px; } .cz8r .czb8 { flex: 1; } .czb8 svg { width: 20px; height: 20px; flex: none; }
.cz8l { color: #8a7560 !important; } .cz8l.on { color: #1f8a55 !important; font-weight: 600; } .cz8l.on::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; background: #2fbf71; vertical-align: 1px; }
.cz8r + .cz8r { margin-top: -2px; } .cz8p { margin: 8px 0 2px; font-size: 15px; color: #5a3e2b; line-height: 1.35; }
#czTags div.npc { pointer-events: auto; cursor: pointer; } #czTags div.npc::before { content: ''; position: absolute; inset: -12px -6px; }`;
  document.head.appendChild(css);
  const SV8 = { home: '<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>', shop: '<path d="M4 9h16l-1.5-4.5h-13z"/><path d="M5 9v11h14V9M10 20v-5h4v5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', block: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>', map: '<path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5z"/><path d="M9 4.5v13M15 6.5v13"/>' };
  const sv = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SV8[k]}</svg>`;
  const esc8 = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---- the gate ----
  const gateEl = document.createElement('div'); gateEl.id = 'czGate'; gateEl.hidden = true; gateEl.setAttribute('role', 'dialog'); gateEl.setAttribute('aria-modal', 'true'); root.appendChild(gateEl);
  let gateSeen = false, gateWho = null;
  B.gate = (st, logged) => { const me0 = (SESS() || {}).user || meName || ''; gateWho = (SESS() || {}).token || null;
    const home = logged && me0 ? '/map/?home=' + encodeURIComponent(me0) : '/map/';
    gateEl.innerHTML = `<div class="gc"><div class="gl">VINLAND BETA</div><h2>The game is in beta.</h2>
      <p>${st.signed_up ? "You're on the list. We pick testers for each wave and tell you on Instagram." : "Sign up for the next wave and we'll tell you on Instagram."}</p>
      ${st.signed_up ? `<a class="czb8 y" href="${home}">${sv('map')}See your home on the 3D map</a>` : `<a class="czb8 y" href="/beta/">Sign up for the next wave</a><a class="czb8 c" href="${home}">${sv('map')}See your home on the 3D map</a>`}
      ${logged ? '' : '<button class="czb8 l" type="button" data-g="login">Already picked? Log in</button>'}</div>`;
    gateEl.hidden = false; B.gated = true; try { document.activeElement && document.activeElement.blur(); } catch (e) {}
    if (!gateSeen) { gateSeen = true; VTe('beta_gate_seen', { s: st.signed_up ? 1 : 0, l: logged ? 1 : 0 }); } };
  gateEl.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && b.dataset.g === 'login') { gateEl.hidden = true; if (CZ.pan && CZ.pan.open) CZ.pan.open('profile'); } });
  const check = async () => { const se = SESS(); let r = null; try { r = await capi({ action: 'beta_gate', token: se ? se.token : undefined }); } catch (e) { return; }
    if (!r || !r.ok) return; if (r.allowed) { if (B.gated) { B.gated = false; gateEl.hidden = true; location.reload(); } return; } B.gate(r, !!se); };
  check();
  setInterval(() => { const t = (SESS() || {}).token || null; if (B.gated && t !== gateWho && !(CZ.pan && CZ.pan.on)) check(); else if (B.gated && gateEl.hidden && !(CZ.pan && CZ.pan.on)) gateEl.hidden = false; }, 3000);   // logged in from the gate: check again
  B.refused = () => { check(); };   // a game action came back 'beta' (the gate went on while you played)

  // ---- from the wallet: who is hidden, which check-in is due ----
  B.fromWallet = r => { const h = new Set((r.hidden || []).map(x => String(x).toLowerCase())); let changed = h.size !== B.hid.size; h.forEach(x => { if (!B.hid.has(x)) changed = true; });
    B.hid.clear(); h.forEach(x => B.hid.add(x)); B.iblock = r.iblock || []; if (changed) B.hide();
    if (r.checkin && !B.ckShown) { B.ck = r.checkin; ckLater(); }
    if (r.beta && r.beta.allowed === false && !B.gated) check(); };
  B.hide = () => { try { for (const w of walkersK) if (w.c && B.hid.has(String(w.user || '').toLowerCase())) { give(w.d, w.c); w.c = null; } } catch (e) {} if (CZ.shopv && CZ.shopv.reload) CZ.shopv.reload(); };

  // ---- the two check-ins: once each, skippable, never on top of another card ----
  const ck = document.createElement('div'); ck.id = 'czCk'; ck.hidden = true; ck.setAttribute('role', 'dialog'); ck.setAttribute('aria-label', 'Quick question'); root.appendChild(ck);
  const busyUI = () => (CZ.pan && CZ.pan.on) || driving || B.gated || [...root.querySelectorAll('[role="dialog"]')].some(d => d !== ck && !d.hidden && d.offsetParent);
  let ckT = 0; function ckLater() { clearTimeout(ckT); ckT = setTimeout(function tryShow() { if (B.ckShown || !B.ck) return; if (busyUI()) { ckT = setTimeout(tryShow, 8000); return; } ckOpen(B.ck); }, 60e3); }
  let ckScore = -1;
  function ckOpen(q) { B.ckShown = true; ckScore = -1;
    ck.innerHTML = `<div class="cz8h"><div><small>QUICK QUESTION</small><b>${q === 'day3' ? "What's the most fun thing so far?" : 'Would you tell a friend about Vinland?'}</b>${q === 'day7' ? '<i>0 = never, 10 = for sure</i>' : ''}</div><button class="cz8x" data-c="skip" aria-label="Skip">${sv('x')}</button></div>
      ${q === 'day3' ? '<input id="czCkIn" maxlength="200" placeholder="A few words" autocomplete="off">' : `<div class="cz8n" role="group" aria-label="0 to 10">${[...Array(11)].map((_, i) => `<button data-n="${i}" aria-pressed="false">${i}</button>`).join('')}</div>`}
      <div class="cz8r"><button class="czb8 c" data-c="skip">Skip</button><button class="czb8 y" data-c="send">Send</button></div>`;
    ck.hidden = false; }
  ck.addEventListener('click', async e => { const n = e.target.closest('[data-n]'); if (n) { ckScore = +n.dataset.n; ck.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', String(x === n))); return; }
    const b = e.target.closest('[data-c]'); if (!b) return; const se = SESS(); if (!se) { ck.hidden = true; return; }
    const q = B.ck, skip = b.dataset.c === 'skip', body = { action: 'checkin', token: se.token, q };
    if (skip) body.skip = true; else if (q === 'day3') { const v = (ck.querySelector('#czCkIn') || {}).value || ''; if (!v.trim()) { ck.querySelector('#czCkIn').focus(); return; } body.answer = v; } else { if (ckScore < 0) { toast('Pick a number from 0 to 10'); return; } body.score = ckScore; }
    b.disabled = true; const r = await capi(body).catch(() => null); ck.hidden = true; B.ck = null;
    if (r && r.ok) { VTe('checkin_answered', { q, sk: skip ? 1 : 0 }); if (!skip) toast('Thanks! That helps a lot.'); } });

  // ---- tap a name tag → the player card (Report / Block) ----
  const pc = document.createElement('div'); pc.id = 'czPc'; pc.hidden = true; pc.setAttribute('role', 'dialog'); root.appendChild(pc);
  let pcU = '', pcRole = '';
  const shopOfU = u => { const a = shops.find(s => s.owner && String(s.owner.user || '').toLowerCase() === u); if (a) return a;   /* the map's owner first, then a Vera shop from the server (CZ.shopv) */
    const info = CZ.shopv && CZ.shopv.info; if (!info) return null; for (const [spot, i] of info) if (String(i.owner || '').toLowerCase() === u) { const s = shops.find(q => q.n === spot); if (s) return s; } return null; };
  const pcMain = () => { pc.setAttribute('aria-label', '@' + pcU); const mpOn = CZ.mp && CZ.mp.mode !== 'off', live = mpOn && CZ.mp.isLive(pcU), h = homeOf(pcU), sp = shopOfU(pcU);   /* LIGHT MULTIPLAYER: live or not, visit home / shop */
    pc.innerHTML = `<div class="cz8h"><div><b>@${esc8(pcU)}</b>${mpOn ? `<i class="cz8l${live ? ' on' : ''}">${live ? 'Live now' : 'Not playing right now'}</i>` : ''}${pcRole ? `<i>${esc8(pcRole)}</i>` : ''}</div><button class="cz8x" data-p="close" aria-label="Close">${sv('x')}</button></div>
    ${h || sp ? `<div class="cz8r">${h ? `<button class="czb8 c" data-p="vhome">${sv('home')}Visit home</button>` : ''}${sp ? `<button class="czb8 c" data-p="vshop">${sv('shop')}Visit shop</button>` : ''}</div>` : ''}
    <div class="cz8r"><button class="czb8 c" data-p="report">${sv('flag')}Report</button><button class="czb8 r" data-p="block">${sv('block')}Block</button></div>`;
    if (mpOn) VTe('mp_card', { l: live ? 1 : 0 }); };
  tagsEl.addEventListener('click', e => { const t = e.target.closest('div.npc'); if (!t || !t.dataset.k) return; const [nm, role] = t.dataset.k.split('|'); const u = nm.replace(/^@/, '').toLowerCase(); if (!u || u === String(meName || '').toLowerCase()) return;
    if (!SESS()) { toast('Log in to report or block someone'); return; }
    pcU = u; pcRole = (role || '').replace(/^ ·\s*/, '').trim(); pcMain(); pc.hidden = false; SFX && SFX.tap && SFX.tap(); });
  pc.addEventListener('click', async e => { const b = e.target.closest('[data-p]'); if (!b) return; const a = b.dataset.p, se = SESS(); if (!se) return;
    if (a === 'close' || a === 'cancel') { if (a === 'cancel') pcMain(); else pc.hidden = true; return; }
    if (a === 'vhome') { const h = homeOf(pcU); pc.hidden = true; if (h) busPay('visit', () => busTo(h.x, h.z + 9, "This is @" + h.user + "'s home", () => { visitedHome = true; })); return; }
    if (a === 'vshop') { const sp = shopOfU(pcU); pc.hidden = true; if (sp) busPay('visit', () => busTo(sp.x + Math.sin(sp.ry) * 9, sp.z + Math.cos(sp.ry) * 9, "@" + pcU + "'s shop")); return; }
    if (a === 'report') { pc.innerHTML = `<div class="cz8h"><div><small>REPORT</small><b>What's wrong with @${esc8(pcU)}?</b></div><button class="cz8x" data-p="close" aria-label="Close">${sv('x')}</button></div>
      <button class="czb8 c" data-p="r:bad_name">Bad name</button><button class="czb8 c" data-p="r:bothering">Bothering me</button><button class="czb8 c" data-p="r:other">Something else</button><button class="czb8 l" data-p="cancel">Back</button>`; return; }
    if (a.startsWith('r:')) { b.disabled = true; const why = a.slice(2), r = await capi({ action: 'report', token: se.token, user: pcU, reason: why }).catch(() => null);
      if (!r || !r.ok) { b.disabled = false; toast('Could not send. Try again.'); return; } VTe('player_reported', { r: why });
      pc.innerHTML = `<div class="cz8h"><div><small>REPORT SENT</small><b>Thanks. We'll look at it.</b></div><button class="cz8x" data-p="close" aria-label="Close">${sv('x')}</button></div><p class="cz8p">If they keep bothering you, you can also block them.</p>
        <div class="cz8r"><button class="czb8 c" data-p="close">Done</button><button class="czb8 r" data-p="block">${sv('block')}Block</button></div>`; return; }
    if (a === 'block') { pc.innerHTML = `<div class="cz8h"><div><small>BLOCK</small><b>Block @${esc8(pcU)}?</b></div><button class="cz8x" data-p="close" aria-label="Close">${sv('x')}</button></div>
      <p class="cz8p">You won't see each other in Vinland. They can't knock or visit your shop. They aren't told. You can unblock in Settings.</p>
      <div class="cz8r"><button class="czb8 c" data-p="cancel">Cancel</button><button class="czb8 r" data-p="doblock">${sv('block')}Block</button></div>`; return; }
    if (a === 'doblock') { b.disabled = true; const r = await capi({ action: 'block', token: se.token, user: pcU }).catch(() => null);
      if (!r || !r.ok) { b.disabled = false; toast('Could not block. Try again.'); return; } VTe('player_blocked', {});
      B.hid.add(pcU); B.hide(); pc.hidden = true; toast("Blocked. They aren't told."); } });

  // ---- a small screenshot for feedback (the 3D world, without buttons), JPEG under 280 KB ----
  CZ.shot = () => { try { R3.render(S3, CAM); const src = R3.domElement, k = Math.min(1, 960 / src.width), cv = document.createElement('canvas'); cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height); for (const q of [0.72, 0.6, 0.48, 0.36]) { const d = cv.toDataURL('image/jpeg', q); if (d.length * 0.75 < 280 * 1024) return d; } } catch (e) {} return null; };
  CZ.shotMeta = () => ({ where: (driving ? 'driving' : 'walking') + (where ? ' · ' + where : ''), w: innerWidth, h: innerHeight });
})();
// ---- LIGHT MULTIPLAYER (10 Dec, Dev). Real players who are online right now, walking or driving their own car, live.
// Own channels ('vg2:<cell>:<shard>', never the 3D map's walk mode). Map squares of 700 m, switched 60 m past the edge; up to 20 players a room.
// Names can't be faked: the server signs a ticket for this phone's own key, and every message is signed with that key (and numbered, so old
// ones can't be replayed). Built for Supabase Free: nothing is sent when nobody else is in your room, when you stand still, in the background
// or after 3 minutes without touching anything. Updates come faster only when another live player is close (driving ~3 a second within 60 m).
// The /stats switch decides who sees this: off, testers only, or everyone. At 95% of Free's month: fewer updates; at 100%: live players rest.
(() => {
  const MP = CZ.mp = { live: false, others: new Map(), room: '', shard: 1, soft: 'ok', sent: 0, recv: 0, mode: 'off', dbg: (() => { try { return !!localStorage.getItem('vin_mpdbg'); } catch (e) { return false; } })() };
  const CELL = 700, EDGE = 60, ROOM_MAX = 20, LOW = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const CAP = PH ? (LOW ? 8 : 15) : 20, SEE = 170;   // most live players drawn at once (budget phone 8, good phone 15, laptop 20), within 170 m
  const PHRASES = ['Hi!', 'Nice shop!', 'Follow me', 'Thanks!', 'See you!'];
  const PAINT = { Gold: '#d4af37', 'Rose gold': '#d8a28f', Pearl: '#f4f1ea', Midnight: '#1f2a44', 'Racing green': '#1f4d3a', Chrome: '#c9ced2', Flame: '#e8473a', Lilac: '#b9a2d8' };
  const E = new TextEncoder(), sid = Math.random().toString(36).slice(2, 10);
  const b64 = u8 => { let s = ''; const a = new Uint8Array(u8); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SG = { name: 'ECDSA', hash: 'SHA-256' };
  let keyP = null, myPk = null, ticket = null, srvPub = null, client = null, ch = null, joining = false, seq = 0, lastIn = performance.now(), hiddenAt = 0, hbT = 0, retryT = 0;
  const ok8 = () => !!(window.crypto && crypto.subtle);

  // ---------- my look, as others should draw me ----------
  const myLook = () => { const u = String((SESS() || {}).user || '').toLowerCase(), l = (window.VLOOKS && window.VLOOKS[u]) || {};
    return { ch: CZ.meChar || MYCHAR, sp: me.spK || '', car: l.car || '', pt: l.paint || '' }; };

  // ---------- the ticket (once per visit, again after 5 h) ----------
  async function getTicket() { const se = SESS(); if (!se || !ok8() || (CZ.beta && CZ.beta.gated)) return false;
    if (!keyP) { keyP = await crypto.subtle.generateKey(EC, false, ['sign', 'verify']); const j = await crypto.subtle.exportKey('jwk', keyP.publicKey); myPk = { x: j.x, y: j.y }; }
    let r = null; try { r = await capi({ action: 'mp_ticket', token: se.token, pk: myPk }); } catch (e) { return false; }
    if (!r || !r.ok) return false; MP.mode = r.mode || 'off'; MP.soft = r.soft || 'ok'; if (r.hidden && CZ.hid) r.hidden.forEach(u => CZ.hid.add(String(u).toLowerCase()));
    if (!r.on) { ticket = null; return false; }
    ticket = { t: r.t, s: r.s, at: Date.now() }; if (!srvPub) srvPub = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: r.pub.x, y: r.pub.y, ext: true }, EC, false, ['verify']); return true; }

  // ---------- signed messages ----------
  async function send(ev, body) { if (!ch || !MP.live) return; const p = Object.assign({ s: sid, q: ++seq }, body);
    try { p._ = b64(await crypto.subtle.sign(SG, keyP.privateKey, E.encode(JSON.stringify(p)))); ch.send({ type: 'broadcast', event: ev, payload: p }); MP.sent++; } catch (e) {} }
  async function verified(p) { const o = MP.others.get(p.s); if (!o || !o.pk || typeof p._ !== 'string' || !(p.q > o.q)) return null; const { _: sg, ...rest } = p;   // '_' = the signature
    try { if (!(await crypto.subtle.verify(SG, o.pk, unb64(sg), E.encode(JSON.stringify(rest))))) return null; } catch (e) { return null; } if (!(p.q > o.q)) return null; o.q = p.q; return o; }
  async function onHello(p) { if (!p || typeof p.s !== 'string' || p.s === sid || typeof p.t !== 'string' || typeof p.g !== 'string' || typeof p._ !== 'string') return;
    try { if (!(await crypto.subtle.verify(SG, srvPub, unb64(p.g), E.encode(p.t)))) { if (MP.dbg) console.error('mp ticket sig bad'); return; } const tk = JSON.parse(p.t); if (!(tk.e > Date.now())) return;
      const u = String(tk.u || '').toLowerCase(); if (!u || u === String((SESS() || {}).user || '').toLowerCase()) return;
      const pk = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: tk.x, y: tk.y, ext: true }, EC, false, ['verify']); const { _: sg, ...rest } = p;
      if (!(await crypto.subtle.verify(SG, pk, unb64(sg), E.encode(JSON.stringify(rest))))) { if (MP.dbg) console.error('mp hello sig bad'); return; }
      let o = MP.others.get(p.s); if (o && o.u !== u) { drop(p.s); o = null; }
      for (const [k, x] of MP.others) if (k !== p.s && x.u === u) drop(k);   // the same player in a new tab: keep the newest
      if (!o) { o = { u, pk, q: p.q, look: null, d: 0, x: 0, z: 0, y: 0, a: 0, v: 0, tS: 0, vx: 0, vz: 0, dx: null, dz: 0, da: 0, obj: null, car: null, c: null, seen: performance.now(), bub: null }; MP.others.set(p.s, o); } else { o.pk = pk; o.q = Math.max(o.q, p.q); }
      const L = p.l || {}, was = o.look && JSON.stringify(o.look); o.look = { ch: CHAR_OK(L.ch) ? L.ch : 'male-a', sp: /^(gold|midnight|rainbow|snow)?$/.test(L.sp || '') ? L.sp || '' : '', car: CARF[L.car] ? L.car : '', pt: PAINT[L.pt] ? L.pt : '' };
      if (was && was !== JSON.stringify(o.look)) { if (o.c) { if (o.c.spT) clearInterval(o.c.spT); S3.remove(o.c.root); o.c = null; } if (o.car) { S3.remove(o.car); o.car = null; } }   // they changed their look or car
      if (isFinite(p.x)) pos(o, p); o.seen = performance.now(); MP.dirtyTags = true; } catch (e) { if (MP.dbg) console.error('mp hello', e && e.message || e); } }
  const hello = () => { if (!ticket) return; const l = myLook(); send('h', { t: ticket.t, g: ticket.s, l, x: +px.toFixed(1), z: +pz.toFixed(1), y: +(driving ? car.position.y : me.root.position.y).toFixed(2), a: +(driving ? CAR.a : me.root.rotation.y).toFixed(2), d: driving ? 1 : 0, v: 0 }); };
  let helloT = 0; const helloSoon = () => { clearTimeout(helloT); helloT = setTimeout(hello, 300 + Math.random() * 1200); };
  let askT = 0; const askHello = () => { if (Date.now() - askT < 8000 || !ch) return; askT = Date.now(); try { ch.send({ type: 'broadcast', event: 'hq', payload: { s: sid } }); MP.sent++; } catch (e) {} };   // at most once every 8 s

  // ---------- where they are: smooth enough, not perfect (follow a little behind, guess ahead for at most 0.8 s) ----------
  function pos(o, p) { const t = performance.now() / 1000, x = +p.x, z = +p.z; if (!isFinite(x) || !isFinite(z)) return;
    if (o.tS) { const dt = Math.max(0.05, t - o.tS), vx = (x - o.x) / dt, vz = (z - o.z) / dt, sp = Math.hypot(vx, vz); if (sp < 45) { o.vx = vx; o.vz = vz; } else { o.vx = 0; o.vz = 0; } }
    if (!p.v && !(p.v > 0)) { o.vx = 0; o.vz = 0; }   // they stopped
    o.x = x; o.z = z; o.y = isFinite(p.y) ? +p.y : o.y; o.a = isFinite(p.a) ? +p.a : o.a; o.v = +p.v || 0; o.tS = t; const nd = p.d ? 1 : 0; if (nd !== o.d) { o.d = nd; o.swap = true; }
    if (o.dx === null || Math.hypot(o.dx - x, o.dz - z) > 40) { o.dx = x; o.dz = z; o.da = o.a; } }
  const angL = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };

  // ---------- drawing them: their real citizen, or their real car with its paint ----------
  const carLibs = {}, carLoad = f => carLibs[f] || (carLibs[f] = loadGLB('kenney/cars/' + f + '.gltf.json').catch(() => null));
  let atlasP = null; const paintTex = {};
  // A car painted: find the colour most of the car's BODY uses in the shared Kenney colour map (each model has its own), and repaint only that
  // colour in a copy of the map, keeping the shading. Made once per model and paint. Starter cars use the teal map, as before.
  const atlas = () => atlasP || (atlasP = new Promise((ok, no) => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); ok(g.getImageData(0, 0, im.width, im.height)); }; im.onerror = no; im.src = 'kenney/cars/Textures/colormap.png'; }));
  function paintMap(name, model, o3) {
    if (name === 'teal') { if (!paintTex.teal) { const t = new T.TextureLoader().load('kenney/cars/Textures/colormap-teal.png'); t.flipY = false; t.encoding = T.sRGBEncoding; paintTex.teal = Promise.resolve(t); } return paintTex.teal; }
    const key = model + '|' + name; if (paintTex[key]) return paintTex[key];
    return paintTex[key] = atlas().then(A => { const W = A.width, H = A.height, cnt = new Map();
      const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();   // weigh each colour by the surface it covers (not by points)
      o3.traverse(o => { if (!o.isMesh || !/body/.test(o.name) || !o.geometry.attributes.uv) return; const g = o.geometry, uv = g.attributes.uv, P = g.attributes.position, ix = g.index, nT = ix ? ix.count / 3 : P.count / 3;
        for (let t = 0; t < nT; t++) { const i0 = ix ? ix.getX(t * 3) : t * 3, i1 = ix ? ix.getX(t * 3 + 1) : t * 3 + 1, i2 = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
          va.fromBufferAttribute(P, i0); vb.fromBufferAttribute(P, i1); vc.fromBufferAttribute(P, i2); const ar = vb.sub(va).cross(vc.sub(va)).length();
          const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3, x = Math.min(W - 1, Math.max(0, Math.floor(u * W))), y = Math.min(H - 1, Math.max(0, Math.floor(v * H))), k = (y * W + x) * 4;
          const c = ((A.data[k] >> 5) << 6) | ((A.data[k + 1] >> 5) << 3) | (A.data[k + 2] >> 5), e = cnt.get(c) || { a: 0, r: 0, g: 0, b: 0 }; e.a += ar; e.r += A.data[k] * ar; e.g += A.data[k + 1] * ar; e.b += A.data[k + 2] * ar; cnt.set(c, e); } });   // similar shades grouped (the colour spots have gradients)
      // the painted panels: the body's own colour (and its other shades); a darker panel stays darker
      const tot = [...cnt.values()].reduce((a, e) => a + e.a, 0), G = [...cnt.values()].map(e => { const r = e.r / e.a, g = e.g / e.a, b = e.b / e.a, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        return { r, g, b, a: e.a, sat: mx ? (mx - mn) / mx : 0, l: r * .3 + g * .59 + b * .11 }; }).filter(e => e.a >= tot * 0.03 && e.sat > 0.3 && e.l > 25).sort((x, y) => y.a - x.a);   /* the body paint: the most-covering saturated colour (greys = glass, tyres, under the car) */
      if (!G.length) throw new Error('no body'); const hue = e => { const c = new T.Color(e.r / 255, e.g / 255, e.b / 255), h = {}; c.getHSL(h); return h.h; }, h0 = hue(G[0]);
      G.splice(0, G.length, ...G.filter(e => { const d = Math.abs(hue(e) - h0); return Math.min(d, 1 - d) < 0.08; }).slice(0, 3));   /* + panels of the same hue (the van has two blues) */ const refL = Math.max(...G.map(e => e.l)), pc = new T.Color(PAINT[name] || '#ffffff');
      const D = new ImageData(new Uint8ClampedArray(A.data), W, H), pr = pc.r * 255, pg = pc.g * 255, pb = pc.b * 255;
      for (let k = 0; k < D.data.length; k += 4) { const R = D.data[k], Gc = D.data[k + 1], Bc = D.data[k + 2]; if (!G.some(e => Math.abs(R - e.r) + Math.abs(Gc - e.g) + Math.abs(Bc - e.b) < 60)) continue;
        const l = (R * .3 + Gc * .59 + Bc * .11) / refL; D.data[k] = Math.min(255, pr * l); D.data[k + 1] = Math.min(255, pg * l); D.data[k + 2] = Math.min(255, pb * l); }
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(D, 0, 0); const t = new T.CanvasTexture(cv); t.flipY = false; t.encoding = T.sRGBEncoding; return t; }); }
  CZ.paintMap = paintMap;
  async function mkCar(look) { const f = CARF[look.car] || 'sedan', L = await carLoad(f); if (!L) return null; const o3 = L.scene.clone(true), pn = look.pt || (look.car ? '' : 'teal');
    const tex = pn ? await paintMap(pn, f, o3).catch(() => null) : null;
    o3.traverse(o => { if (!o.isMesh) return; if (o.material && o.material.map) o.material.map.encoding = T.sRGBEncoding; if (tex && /body/.test(o.name)) o.material = PH ? new T.MeshLambertMaterial({ map: tex }) : new T.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: look.pt === 'Chrome' || look.pt === 'Gold' ? 0.5 : 0.1 }); });
    const b = new T.Box3().setFromObject(o3), sz = b.getSize(new T.Vector3()), k = 4.4 / Math.max(sz.x, sz.z); o3.scale.setScalar(k); o3.userData.faceX = sz.x > sz.z; S3.add(o3); return o3; }
  async function mkWalker(look) { if (!lib[look.ch]) { try { lib[look.ch] = await loadGLB(`kenney/chars/${look.ch}.gltf.json`); } catch (e) { look.ch = MYCHAR; } } const c = makeCitizen(lib[look.ch] ? look.ch : MYCHAR, false); if (look.sp && window.VEMO) window.VEMO.special(c, look.sp); return c; }
  function drop(k) { const o = MP.others.get(k); if (!o) return; if (o.c) { if (o.c.spT) clearInterval(o.c.spT); S3.remove(o.c.root); } if (o.car) S3.remove(o.car); if (o.bub) o.bub.remove(); MP.others.delete(k); MP.dirtyTags = true; }
  MP.drop = drop;
  // live players shown: the nearest CAP within SEE metres, never someone blocked either way
  MP.shown = () => [...MP.others.values()].filter(o => o.look && o.tS && !(CZ.hid && CZ.hid.has(o.u))).map(o => [Math.hypot(o.dx - px, o.dz - pz), o]).filter(([d]) => d < SEE).sort((a, b) => a[0] - b[0]).slice(0, CAP).map(([, o]) => o);
  MP.isLive = u => [...MP.others.values()].some(o => o.u === String(u).toLowerCase() && o.look && !(CZ.hid && CZ.hid.has(o.u)));
  MP.frame = dt => { if (!MP.others.size) return; const sh = new Set(MP.shown()), t = performance.now() / 1000;
    for (const [k, o] of MP.others) { const vis = sh.has(o);
      if (!vis) { if (o.c) o.c.root.visible = false; if (o.car) o.car.visible = false; continue; }
      if (o.d && !o.car && !o.carP) { o.carP = mkCar(o.look).then(c3 => { o.car = c3; o.carP = null; if (!MP.others.has(k) && c3) S3.remove(c3); }); }
      if (!o.c && !o.cP) { o.cP = mkWalker(o.look).then(c => { o.c = c; o.cP = null; if (!MP.others.has(k)) S3.remove(c.root); }); }
      const ah = Math.min(0.8, t - o.tS), tx = o.x + o.vx * ah, tz = o.z + o.vz * ah, kk = 1 - Math.exp(-(o.d ? 9 : 7) * dt);
      o.dx += (tx - o.dx) * kk; o.dz += (tz - o.dz) * kk; o.da = angL(o.da, o.a, 1 - Math.exp(-8 * dt));
      if (o.d) { if (o.c) o.c.root.visible = false; if (o.car) { o.car.visible = true; o.car.position.set(o.dx, o.y || 0.02, o.dz); o.car.rotation.y = o.da + (o.car.userData.faceX ? Math.PI / 2 : 0); } }
      else { if (o.car) o.car.visible = false; if (o.c) { o.c.root.visible = true; o.c.root.position.set(o.dx, o.y || 0.12, o.dz); o.c.root.rotation.y = o.da; const sp = Math.hypot(o.vx, o.vz);
        if (o.c.busy > 0) o.c.busy -= dt; else o.c.play(sp > 5.5 ? 'sprint' : sp > 0.4 ? 'walk' : 'idle'); o.c.step(dt); } } }
    // their stand-in (a shopkeeper or a walker with their name) steps away while they are live: one body per person
    const lv = new Set([...sh].map(o => o.u)); if (lv.size) { for (const [sp, c] of placed) if (lv.has(String(sp.user).toLowerCase())) c.root.visible = false; for (const w of walkersK) if (w.c && lv.has(String(w.user).toLowerCase())) w.c.root.visible = false; }
    bubbles(); };

  // ---------- the room: join, count, move on when it is full ----------
  const cellOf = (x, z) => [Math.floor(x / CELL), Math.floor(z / CELL)];
  const roomNow = () => { if (MP.cell) { const [cx, cz] = MP.cell, x0 = cx * CELL - EDGE, z0 = cz * CELL - EDGE; if (px > x0 && px < x0 + CELL + 2 * EDGE && pz > z0 && pz < z0 + CELL + 2 * EDGE) return MP.cell; } return cellOf(px, pz); };
  async function join(cell, shard) { if (joining) return; joining = true;
    try { const sb = await loadSb(); client = client || sb.createClient(RT.url, RT.key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 10 } } });
      await leave(true); MP.cell = cell; MP.shard = shard; MP.room = `c${cell[0]}_${cell[1]}:${shard}`;
      const c = ch = client.channel('vg2:' + MP.room, { config: { broadcast: { self: false, ack: false }, presence: { key: sid } } });
      c.on('broadcast', { event: 'h' }, ({ payload: p }) => { MP.recv++; if (c !== ch) return; const known = MP.others.has(p && p.s); onHello(p).then(() => { if (!known && MP.others.has(p.s)) helloSoon(); }); })   // someone new: tell them who you are
        .on('broadcast', { event: 'p' }, async ({ payload: p }) => { MP.recv++; if (c !== ch || !p) return; if (!MP.others.has(p.s)) { askHello(); return; } const o = await verified(p); if (o) { pos(o, p); o.seen = performance.now(); } })   // someone we don't know yet: ask the room who they are
        .on('broadcast', { event: 'hq' }, ({ payload: p }) => { MP.recv++; if (c === ch && p && p.s !== sid) helloSoon(); })
        .on('broadcast', { event: 'e' }, async ({ payload: p }) => { MP.recv++; if (c !== ch || !p) return; const o = await verified(p); if (o) emoteOf(o, String(p.k)); })
        .on('broadcast', { event: 'y' }, async ({ payload: p }) => { MP.recv++; if (c !== ch || !p) return; const o = await verified(p); if (o && PHRASES[p.i | 0] !== undefined) say(o, PHRASES[p.i | 0]); })
        .on('broadcast', { event: 'x' }, async ({ payload: p }) => { MP.recv++; if (c !== ch || !p) return; const o = await verified(p); if (o) drop(p.s); })
        .on('presence', { event: 'sync' }, () => { MP.recv++; if (c !== ch) return; const st = c.presenceState(), n = Object.keys(st).length; MP.count = n;
          for (const k of [...MP.others.keys()]) if (!st[k]) drop(k);
          if (n > ROOM_MAX && !MP.settled && MP.shard < 6) { join(MP.cell, MP.shard + 1); return; } MP.settled = true; })
        .on('presence', { event: 'join' }, ({ key }) => { MP.recv++; if (c === ch && key !== sid) helloSoon(); })
        .on('presence', { event: 'leave' }, ({ key }) => { MP.recv++; if (c === ch) drop(key); });
      MP.settled = false;
      await new Promise(res => { c.subscribe(async s => { if (s === 'SUBSCRIBED') { try { await c.track({ v: 1 }); } catch (e) {} MP.live = true; hello(); VTe('mp_join', { m: MP.mode === 'test' ? 1 : 0 }, 'mp_join'); res(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') res(); }); setTimeout(res, 8000); });
      document.getElementById('cozy').classList.toggle('czmp', MP.live);
    } catch (e) { console.warn('mp', e); } finally { joining = false; } }
  async function leave(quiet) { const c = ch; ch = null; MP.live = false; if (c) { if (!quiet) { try { const p = { s: sid, q: ++seq }; p._ = b64(await crypto.subtle.sign(SG, keyP.privateKey, E.encode(JSON.stringify(p)))); c.send({ type: 'broadcast', event: 'x', payload: p }); MP.sent++; } catch (e) {} }
      try { await client.removeChannel(c); } catch (e) {} } for (const k of [...MP.others.keys()]) drop(k); MP.count = 0; const cz = document.getElementById('cozy'); if (cz) cz.classList.remove('czmp'); }
  MP.leave = leave;

  // ---------- sending: only when moved, faster only when someone is close ----------
  let last = { x: 1e9, z: 0, a: 0, d: -1, t: 0, mv: false };
  const nearest = () => { let m = 1e9; for (const o of MP.others.values()) if (o.tS) m = Math.min(m, Math.hypot(o.dx - px, o.dz - pz)); return m; };
  setInterval(() => { if (!MP.live || !ch || document.hidden) return; const others = (MP.count || 1) - 1; if (others <= 0) return;
    const x = driving ? CAR.x : px, z = driving ? CAR.z : pz, a = driving ? CAR.a : me.root.rotation.y, d = driving ? 1 : 0, now = performance.now(), near = nearest() < 60;
    let gap = d ? (near ? 500 : 2000) : (near ? 1000 : 3000); if (MP.soft === 'slow') gap = d && near ? 1200 : gap * 3;   /* 10 Dec: 500 / 1000 ms near keeps it smooth (we predict between updates) and ~30% cheaper than 330 / 700 */
    const mv = Math.hypot(x - last.x, z - last.z) > 0.4 || Math.abs(Math.atan2(Math.sin(a - last.a), Math.cos(a - last.a))) > 0.2 || d !== last.d;
    if (!mv) { if (last.mv && now - last.t > gap) { last.mv = false; last.t = now; send('p', { x: +x.toFixed(1), z: +z.toFixed(1), y: +(d ? car.position.y : me.root.position.y).toFixed(2), a: +a.toFixed(2), d, v: 0 }); } return; }   // one "stopped here" after moving
    if (now - last.t < gap) return; const v = d ? Math.abs(CAR.v) : Math.hypot(x - last.x, z - last.z) / Math.max(0.1, (now - last.t) / 1000);
    last = { x, z, a, d, t: now, mv: true }; send('p', { x: +x.toFixed(1), z: +z.toFixed(1), y: +(d ? car.position.y : me.root.position.y).toFixed(2), a: +a.toFixed(2), d, v: +Math.min(60, v).toFixed(1) }); }, 110);
  // touching anything = still here
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, () => { lastIn = performance.now(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { hiddenAt = document.hidden ? performance.now() : 0; });

  // ---------- the loop: switch rooms, leave when idle / hidden / switched off, check in every 2 minutes ----------
  async function hb() { const se = SESS(); if (!se) return; const sent = MP.sent, recv = MP.recv; MP.sent = 0; MP.recv = 0; let r = null;
    try { r = await capi({ action: 'mp_hb', token: se.token, sent, recv, room: MP.room }); } catch (e) { MP.sent += sent; MP.recv += recv; return; }
    if (!r || !r.ok) return; if (r.hidden && CZ.hid) r.hidden.forEach(u => CZ.hid.add(String(u).toLowerCase())); if (r.soft !== MP.soft) { MP.soft = r.soft; VTe('mp_soft', { s: r.soft }); } if (!r.on) { ticket = null; if (MP.live) { leave(); if (r.soft === 'stop') toast('Live players are resting until next month'); } } }
  setInterval(async () => {
    if (!SESS() || (CZ.beta && CZ.beta.gated)) { if (MP.live) leave(); return; }
    const idle = performance.now() - lastIn > 180e3 && !driving, bg = hiddenAt && performance.now() - hiddenAt > 20e3;
    if (MP.live && (idle || bg || (CZ.pan && CZ.pan.on && CZ.pan.solo))) { const s = MP.sent, r = MP.recv; await leave(); MP.sent = s; MP.recv = r; hb(); return; }
    if (!MP.live) { if (idle || bg || document.hidden || joining) return; if (!ticket || Date.now() - ticket.at > 5 * 3600e3) { if (Date.now() < retryT) return; if (!(await getTicket())) { retryT = Date.now() + 5 * 60e3; return; } }
      join(roomNow(), 1); return; }
    const lk = JSON.stringify(myLook()); if (MP.lookK && lk !== MP.lookK) hello(); MP.lookK = lk;   // I changed my look: tell the room
    const c = roomNow(); if (c[0] !== MP.cell[0] || c[1] !== MP.cell[1]) join(c, 1);
    if (Date.now() - hbT > 120e3) { hbT = Date.now(); hb(); } }, 2000);
  addEventListener('pagehide', () => { if (MP.live) { const se = SESS(); try { navigator.sendBeacon && se && navigator.sendBeacon(SOC_URL, new Blob([JSON.stringify({ action: 'mp_hb', token: se.token, sent: MP.sent, recv: MP.recv, room: MP.room })], { type: 'text/plain' })); } catch (e) {} } });

  // ---------- emotes and set phrases (no typing) ----------
  function emoteOf(o, k) { if (!o.c || o.d) return; if (k === 'no') o.c.once('emote-no'); else if (k === 'yes' || k === 'wave') o.c.once('emote-yes'); else if (window.VEMO && window.VEMO.has(k)) window.VEMO.play(o.c, k); }
  const prevOnEmote = CZ.onEmote; CZ.onEmote = k => { if (prevOnEmote) prevOnEmote(k); if (MP.live) { send('e', { k }); VTe('mp_emote', { k }); } };
  const bubs = new Map();
  function say(o, txt) { let b = o.bub; if (!b) { b = o.bub = document.createElement('div'); b.className = 'czBub'; root.appendChild(b); } b.textContent = txt; b.dataset.t = String(performance.now() + 4000); b.hidden = false; }
  const meO = { bub: null }; MP.say = i => { if (!MP.live || PHRASES[i] === undefined) return; send('y', { i }); say(meO, PHRASES[i]); VTe('mp_phrase', { i }); };
  const BV = new T.Vector3();
  function bubbles() { const now = performance.now();
    const put = (b, x, y, z) => { if (!b || b.hidden) return; if (now > +b.dataset.t) { b.hidden = true; return; } BV.set(x, y, z).project(CAM); if (BV.z > 1 || Math.abs(BV.x) > 1.05 || Math.abs(BV.y) > 1.05) { b.style.opacity = 0; return; }
      const z8 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1; b.style.opacity = 1; b.style.transform = `translate(${((BV.x + 1) / 2 * innerWidth / z8).toFixed(0)}px,${((1 - BV.y) / 2 * innerHeight / z8).toFixed(0)}px) translate(-50%,-100%)`; };
    for (const o of MP.others.values()) if (o.bub) put(o.bub, o.dx, (o.y || 0) + (o.d ? 3.4 : 3.6), o.dz);
    if (meO.bub) put(meO.bub, driving ? CAR.x : px, (driving ? car.position.y + 3.4 : me.root.position.y + 3.6), driving ? CAR.z : pz); }
  setInterval(() => { if (meO.bub && !meO.bub.hidden && !MP.others.size) bubbles(); }, 100);

  // phrase buttons, under the emotes (only while live)
  const emoM = document.getElementById('czEmoM'); if (emoM) { const row = document.createElement('div'); row.className = 'czSay'; row.innerHTML = PHRASES.map((t, i) => `<button type="button" data-y="${i}">${t}</button>`).join(''); emoM.appendChild(row);
    row.addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; e.stopPropagation(); MP.say(+b.dataset.y); emoM.hidden = true; }); }

  // ---------- Plaza hour: every evening at 9 PM (India time), people meet at the Plaza ----------
  const ph = document.createElement('div'); ph.id = 'czPlazaH'; ph.hidden = true; ph.innerHTML = '<b>PLAZA HOUR</b><span>Every day · 9 PM</span>'; root.appendChild(ph);
  setInterval(() => { const on = MP.mode !== 'off' && Math.hypot(px, pz - 21) < 70 && !(CZ.pan && CZ.pan.on); if (!on) { ph.hidden = true; return; }
    BV.set(0, 6.5, 21).project(CAM)   /* the fountain is at (0, 21), by the WELCOME arch, not the Plaza's centre */; if (BV.z > 1 || Math.abs(BV.x) > 1.1) { ph.hidden = true; return; } BV.y = Math.min(0.8, Math.max(-0.4, BV.y));   /* close to the fountain: keep the sign near the top, don't hide it */ const z8 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uiz')) || 1;
    ph.hidden = false; ph.style.transform = `translate(${((BV.x + 1) / 2 * innerWidth / z8).toFixed(0)}px,${Math.max(118, (1 - BV.y) / 2 * innerHeight / z8).toFixed(0)}px) translate(-50%,-100%)`; }, 250);

  const css = document.createElement('style'); css.textContent = `
.czBub { position: absolute; z-index: 3; left: 0; top: 0; padding: 7px 12px; border-radius: 16px; background: #fff; color: #2b2420; font: 600 14px 'Fredoka', system-ui, sans-serif; white-space: nowrap; box-shadow: 0 3px 0 #e3d6bd; pointer-events: none; zoom: var(--uiz, 1); }
.czBub::after { content: ''; position: absolute; left: 50%; bottom: -6px; margin-left: -6px; border: 6px solid transparent; border-top-color: #fff; border-bottom: 0; } .czBub[hidden] { display: none; }
#czEmoM { flex-wrap: wrap; max-width: 360px; } #czEmoM .czSay { display: none; flex-basis: 100%; flex-wrap: wrap; gap: 6px; } #cozy.czmp #czEmoM .czSay { display: flex; }
#czEmoM .czSay button { width: auto; height: 44px; padding: 0 14px; border-radius: 22px; font: 600 14px 'Fredoka', system-ui, sans-serif; color: #2b2420; }
#cozy.czmp #czTags div.npc b::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 5px; border-radius: 50%; border: 2px solid #b4a48e; box-sizing: border-box; vertical-align: 1px; }
#cozy.czmp #czTags div.npc:not(.lv) { opacity: .78; } #czTags div.npc.lv { opacity: 1; } #czTags div.npc.lv b::before { content: ''; display: inline-block; width: 9px; height: 9px; margin-right: 5px; border-radius: 50%; background: #2fbf71; border: 0; box-shadow: 0 0 0 2px #fff; vertical-align: 0; }
#czPlazaH { position: absolute; z-index: 2; left: 0; top: 0; display: flex; align-items: center; gap: 8px; padding: 6px 14px 6px 6px; border-radius: 20px; background: #fff8ec; box-shadow: 0 3px 0 #e2d1b1; white-space: nowrap; pointer-events: none; font-family: 'Fredoka', system-ui, sans-serif; color: #5a3e2b; zoom: var(--uiz, 1); }
#czPlazaH b { font-size: 11px; font-weight: 700; background: #2e9c8a; color: #fff; padding: 3px 8px; border-radius: 10px; letter-spacing: .06em; } #czPlazaH span { font-size: 13px; } #czPlazaH[hidden] { display: none; }`;
  document.head.appendChild(css);
  MP.test = { idle() { lastIn = -1e9; }, hb };   // test hooks (harness): pretend 3 minutes without touching, check in now
  MP.debug = () => ({ live: MP.live, room: MP.room, count: MP.count, others: [...MP.others.values()].map(o => ({ u: o.u, d: o.d, x: +o.dx?.toFixed?.(1), z: +o.dz?.toFixed?.(1) })), sent: MP.sent, recv: MP.recv, soft: MP.soft, mode: MP.mode });
})();

// ---- CHRISTMAS 2026 (Dev, 10 Dec): a lit tree by the fountain, gold + red lights on the Plaza bunting, gift boxes. 20 Dec–1 Jan (India date), test game only.
// Being at the Plaza in those days gives the "Christmas in Vinland 2026" passport stamp (beta list; the server checks the dates and the list, +50 by the stamp rule).
// Preview before 20 Dec: add &xmas to the link (decorations only; the stamp still waits for 20 Dec).
(() => {
  const day = new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10), real = day >= '2026-12-20' && day <= '2027-01-01';
  if (!real && !/[?&]xmas\b/.test(location.search)) return;
  const pl = (MDp.places || []).find(p => /Citizens' Plaza/.test(p[0])); if (!pl) return;
  const G = new T.Group(); G.name = 'xmas'; S3.add(G);
  const lam = c => PH ? new T.MeshLambertMaterial({ color: c, flatShading: true }) : new T.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true });
  const add = (geo, mat, x, y, z, ry) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = !PH; m.receiveShadow = !PH; G.add(m); return m; };
  const TX = -12, TZ = 11;   // the tree: on the open paving front-left of the fountain (0, 21); the Plaza's middle has a building, so not behind it
  // tree: a trunk and 4 low-poly tiers
  add(new T.CylinderGeometry(0.45, 0.55, 1.3, 7), lam(0x7a5233), TX, 0.65, TZ);
  const tiers = [[3.3, 2.9, 1.0], [2.7, 2.6, 2.9], [2.0, 2.3, 4.6], [1.25, 2.0, 6.1]], gA = lam(0x2f7d4f), gB = lam(0x3a9160);
  tiers.forEach(([r, h, y], i) => add(new T.ConeGeometry(r, h, 8), i % 2 ? gB : gA, TX, y + h / 2, TZ, i * 0.4));
  // the star on top (always bright)
  { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.28 : 0.62; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const g = new T.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }); g.translate(0, 0, -0.09); const st = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffd24a })); st.position.set(TX, 8.55, TZ); G.add(st); G.userData.star = st; }
  // gift boxes round the trunk: box + ribbon cross + bow, in the Vinland colours
  const GIFTS = [[0xe8473a, 0xffd24a], [0x2e9c8a, 0xfbf6ec], [0xffd24a, 0xe8473a], [0xfbf6ec, 0x2e9c8a], [0xb07cf0, 0xffd24a], [0xe8473a, 0xfbf6ec], [0x2e9c8a, 0xffd24a]];
  GIFTS.forEach(([c, rc], i) => { const a = i / GIFTS.length * Math.PI * 2 + 0.3, d = 2.9 + (i % 2) * 0.7, s = 0.75 + ((i * 37) % 5) * 0.09, x = TX + Math.cos(a) * d, z = TZ + Math.sin(a) * d, ry = a * 1.7, rm = lam(rc);
    add(new T.BoxGeometry(s, s * 0.85, s), lam(c), x, s * 0.425, z, ry);
    add(new T.BoxGeometry(s * 1.02, s * 0.87, s * 0.16), rm, x, s * 0.425, z, ry); add(new T.BoxGeometry(s * 0.16, s * 0.87, s * 1.02), rm, x, s * 0.425, z, ry);
    const bow = add(new T.TorusGeometry(s * 0.14, s * 0.05, 5, 8), rm, x, s * 0.87 + s * 0.08, z, ry); bow.rotation.x = Math.PI / 2 * 0; });
  // lights: one instanced mesh (one draw call) for the tree and the bunting; they twinkle by swapping colours, no lights in the scene
  const P = [];
  tiers.forEach(([r, h, y], i) => { const n = [12, 10, 8, 6][i]; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + i * 0.5, t = 0.18 + (k % 2) * 0.12, rr = r * (1 - t) + 0.05; P.push([TX + Math.cos(a) * rr, y + h * t, TZ + Math.sin(a) * rr]); } });
  { const [, x, z, w, d] = pl, i0 = 1.2, X0 = x + i0, X1 = x + w - i0, Z0 = z + i0, Z1 = z + d - i0, H = 3.6;   // the same strings the bunting hangs on (lineOfBunting)
    const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), segs = Math.max(1, Math.round(L / 22)); for (let sI = 0; sI < segs; sI++) { const ax = x0 + (x1 - x0) * sI / segs, az = z0 + (z1 - z0) * sI / segs, bx = x0 + (x1 - x0) * (sI + 1) / segs, bz = z0 + (z1 - z0) * (sI + 1) / segs, l = Math.hypot(bx - ax, bz - az), sag = Math.min(1.1, l * 0.045), n = Math.round(l / 1.3);
      for (let k = 1; k < n; k++) { const t = k / n; P.push([ax + (bx - ax) * t, H - sag * 4 * t * (1 - t) - 0.1, az + (bz - az) * t]); } } };
    line(X0, Z0, X1, Z0); line(X1, Z0, X1, Z1); line(X1, Z1, X0, Z1); line(X0, Z1, X0, Z0); }
  const bulbs = new T.InstancedMesh(new T.IcosahedronGeometry(0.14, 0), new T.MeshBasicMaterial({ color: 0xffffff }), P.length), M4 = new T.Matrix4(), C = new T.Color();
  const COLS = [0xffd24a, 0xe8473a, 0xfff3c4];   // gold, red, warm white
  P.forEach((p, i) => { M4.makeTranslation(p[0], p[1], p[2]); bulbs.setMatrixAt(i, M4); bulbs.setColorAt(i, C.setHex(COLS[i % 3])); }); G.add(bulbs);
  let tw = 0; setInterval(() => { if (!G.visible) return; tw++; for (let i = 0; i < P.length; i++) { const on = ((i * 7 + tw) % 5) !== 0; bulbs.setColorAt(i, C.setHex(on ? COLS[i % 3] : 0x6b5a3a)); } bulbs.instanceColor.needsUpdate = true;
    if (G.userData.star) G.userData.star.rotation.y += 0.25; }, 450);
  // draw it only when you're near the Plaza
  setInterval(() => { G.visible = Math.hypot(px - TX, pz - TZ) < 260; }, 1000);
  CZ.xmas = { G, bulbs: P.length, real };
  // the stamp: once, when you're at the Plaza in the event days (logged in; the server checks the beta list)
  if (!real) return; const LK = 'vin_xmas26';
  setInterval(async () => { if (localStorage.getItem(LK) || !SESS() || (CZ.beta && CZ.beta.gated) || CZ.xmasBusy) return;
    const [, x, z, w, d] = pl; if (px < x || px > x + w || pz < z || pz > z + d) return; CZ.xmasBusy = true;
    try { const r = await capi({ action: 'passport_mark', token: SESS().token, k: 'event:xmas2026' });
      if (r && r.ok) { localStorage.setItem(LK, '1'); if (r.stamp) { toast('Merry Christmas! New passport stamp: Christmas in Vinland 2026 · +50'); VTe('xmas_stamp', null, 'xmas_stamp'); SFX && SFX.coin && SFX.coin(); } }
      else if (r && (r.error === 'beta_only' || r.error === 'not_now' || r.error === 'beta')) localStorage.setItem(LK, r.error === 'not_now' ? '' : 'no'); } catch (e) {}
    CZ.xmasBusy = false; }, 3000);
})();
})().catch(e => { console.error('cozy', e); const l = document.getElementById('czLt'); if (l) l.textContent = 'Could not build: ' + e.message; });
