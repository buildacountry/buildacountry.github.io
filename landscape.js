// 7 Dec (Dev): on phones Vinland is landscape only, from the very first second after the bio link.
// Instagram's in-app browser can't go fullscreen or lock the screen, so on a phone the page runs inside a frame
// that is turned 90° whenever the screen is upright: turn the phone sideways (rotation lock on or off) and it plays as landscape.
// Taps need no remapping: the browser hands every touch to a turned frame in that frame's own coordinates.
// In Chrome on Android the first tap also goes fullscreen and locks the screen to landscape (then nothing needs turning).
// Load this as the FIRST script in <head>. ?flat skips it (for testing).
(function () {
  var W = window, D = document;
  var phone = function () { try { return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } };
  var shellAbove = false; try { shellAbove = W.parent !== W && !!W.parent.__vinShell; } catch (e) {}
  if (shellAbove) {   // we are the page inside the turned frame
    D.documentElement.classList.add('vinland-framed');
    var ua = navigator.userAgent, inApp = /Instagram|FBAN|FBAV|Line\/|; wv\)/.test(ua), android = /Android/.test(ua);
    if (android && !inApp) { var once = function () { W.removeEventListener('pointerdown', once, true);
        try { var top = W.parent.document.documentElement, rq = top.requestFullscreen || top.webkitRequestFullscreen;
          if (rq && !W.parent.document.fullscreenElement) Promise.resolve(rq.call(top, { navigationUI: 'hide' })).then(function () { if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(function () {}); } catch (e) {} };
      W.addEventListener('pointerdown', once, true); }
    return; }
  if (W.parent !== W || !phone() || /[?&]flat\b/.test(location.search)) return;
  // the shell: stop this page here and load it again inside a frame we can turn
  W.__vinShell = true; try { W.stop(); } catch (e) {}
  var title = D.title;
  D.documentElement.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#135ea2"><title></title>'
    + '<style>html,body{margin:0;height:100%;overflow:hidden;background:#135ea2;overscroll-behavior:none}#vfz{position:fixed;left:0;top:0;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);visibility:hidden}'
    + '#vf{position:fixed;left:0;top:0;border:0;transform-origin:0 0;background:#135ea2}</style></head><body><div id="vfz"></div><iframe id="vf" allow="fullscreen; autoplay; clipboard-write; web-share; screen-wake-lock" allowfullscreen></iframe></body>';
  D.title = title;
  var f = D.getElementById('vf'), z = D.getElementById('vfz');
  function fit() { if (W.__vinHold) return;   // 8 Dec: held still while a search box in this outer page has the keyboard up
    var w = W.innerWidth, h = W.innerHeight, cs = getComputedStyle(z), t = parseFloat(cs.paddingTop) || 0, b = parseFloat(cs.paddingBottom) || 0, l = parseFloat(cs.paddingLeft) || 0, r = parseFloat(cs.paddingRight) || 0;
    if (h > w) {   // upright: the frame is h wide, w tall, turned so its top is on the right; the notch (top of the screen) becomes a side margin
      f.style.width = (h - t - b) + 'px'; f.style.height = w + 'px'; f.style.transform = 'translate(' + w + 'px,' + t + 'px) rotate(90deg)'; }
    else { f.style.width = (w - l - r) + 'px'; f.style.height = h + 'px'; f.style.transform = 'translate(' + l + 'px,0)'; } }
  fit(); W.addEventListener('resize', fit); W.addEventListener('orientationchange', function () { setTimeout(fit, 250); });
  f.src = location.href;
  // keep the address bar's link and title in step with the page inside (so a shared link opens the same page)
  f.addEventListener('load', function () { try { var cw = f.contentWindow; D.title = cw.document.title; var u = cw.location.href; if (u !== location.href) history.replaceState(null, '', u); } catch (e) {} });
})();
