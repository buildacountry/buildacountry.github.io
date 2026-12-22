/* VINLAND KART RUSH · opens the game over the map. The map page needs one line:
     window.VIN_RACE = () => import('/kart/open.js?v=1').then(m => m.start()).catch(e => console.warn('kart', e));
   Nothing of the game loads until this runs. The game sits in its own frame, so it can't touch the map's code or three.js.
   The phone's Back button and "Back to the map" both close it and return to the Raceway. */
let box = null;
export function start() {
  if (box) return;
  box = document.createElement('div'); box.id = 'vkart'; box.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b3b4c';
  const f = document.createElement('iframe'); f.src = new URL('./index.html?in=vinland', import.meta.url).href; f.title = 'Vinland Kart Rush'; f.allow = 'autoplay; fullscreen'; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block';
  f.onload = () => { try { f.contentWindow.focus(); } catch (e) {} }; box.appendChild(f); document.body.appendChild(box);
  try { window.VIN_APP && VIN_APP.hide(); window.VIN_APPSAY && VIN_APPSAY({ t: 'builder', on: true }); } catch (e) {}     // the map stops drawing; the app's tab bar hides
  history.pushState({ vinKart: 1 }, ''); addEventListener('popstate', close); addEventListener('message', msg);
}
function msg(e) { if (e.origin === location.origin && box && e.source === box.firstChild.contentWindow && e.data && e.data.kart === 'exit') history.back(); }
function close() {
  if (!box) return; removeEventListener('popstate', close); removeEventListener('message', msg); box.firstChild.src = 'about:blank'; box.remove(); box = null;
  try { window.VIN_APPSAY && VIN_APPSAY({ t: 'builder', on: false }); window.VIN_APP && VIN_APP.show(); window.VIN3D_SEE && setTimeout(() => VIN3D_SEE('raceway'), 60); } catch (e) {}
}
export { close as stop };
