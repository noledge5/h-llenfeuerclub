
  /* ============================================================
     2.0: Beamer-Fenster (zweites Fenster, wird vom DM-Fenster gesteuert)
     ============================================================ */
  function playerMain() {
    var $ = function (s) { return document.querySelector(s); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var stage = $('#stage'), cv = $('#cv'), g = cv.getContext('2d');
    var S = null, assets = {}, fogC = null, fogKey = '', diceId = 0, diceTimer = 0, anim = 0, sid = null, born = Date.now();
    var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    function fit() { var s = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')'; }
    addEventListener('resize', fit); fit();
    // Only messages travel between the two windows (after a reload the pages are different origins).
    function post(m) { m.app = 'eulenbach-beamer'; try { window.opener.postMessage(m, '*'); } catch (e) {} }
    addEventListener('message', function (e) {
      var m = e.data; if (!m || m.app !== 'eulenbach-dm' || e.source !== window.opener) return;
      if (m.ev === 'ping') { beat(); return; }
      if (m.ev === 'place') { try { window.moveTo(m.x, m.y); window.resizeTo(m.w, m.h); } catch (er) {} return; }
      sid = m.sid;
      if (m.ev === 'media') { createImageBitmap(m.blob).then(function (b) { assets[m.key] = b; apply(); }); }
      else if (m.ev === 'state') { S = m.s; apply(); }
    });
    // Heartbeat: the DM window (also after its reload) learns that we are here and resends everything when it does not know us.
    // the heartbeat also says whether the window is fullscreen and on which screen it lies (Probelauf)
    function beat() {
      post({ ev: 'alive', sid: sid, fs: !!document.fullscreenElement, scr: [screen.availLeft || 0, screen.availTop || 0, screen.width, screen.height] });
      var nl = $('#noLink'); if (!nl) return;
      nl.hidden = !!S || Date.now() - born < 3000;
      nl.textContent = window.opener ? 'Warte auf den DM-Helfer …' : 'Dieses Fenster gehört zu keinem DM-Helfer. Schließe es und öffne es über den Knopf „Beamer“.';
    }
    setInterval(beat, 2000); beat(); document.addEventListener('fullscreenchange', beat);
    // Screens cross-fade (about 0.8 s): the old screen stays on top and fades out over the new one. The map screen
    // is the empty #vMap layer plus the canvas below all layers, so the canvas fades with it.
    var curView = null, xT = 0;
    function viewEls(v) { return v === 'vMap' ? [$('#vMap'), cv] : [$('#' + v)]; }
    function show(id) {
      if (id === curView) return;
      var prev = curView; curView = id; clearTimeout(xT);
      Array.prototype.forEach.call(document.querySelectorAll('.xout'), function (e) { e.classList.remove('xout'); });
      ['vMap', 'vMood', 'vHand', 'vTitle', 'vPause', 'vIntro'].forEach(function (v) { $('#' + v).hidden = v !== id && (RM || v !== prev); });
      if (!prev || RM) return;
      viewEls(prev).forEach(function (e) { void e.offsetWidth; e.classList.add('xout'); });
      xT = setTimeout(function () { viewEls(prev).forEach(function (e) { e.classList.remove('xout'); }); if (curView !== prev) $('#' + prev).hidden = true; }, 850);
    }
    var lastMoodHtml = '', lastHand = '', lastIntro = '';
    function apply() {
      if (!S) return;
      document.body.dataset.theme = 'beamer';
      var m = S.stage;
      show(m === 'map' ? 'vMap' : m === 'mood' ? 'vMood' : m === 'handout' ? 'vHand' : m === 'pause' ? 'vPause' : m === 'intro' ? 'vIntro' : 'vTitle');
      if (m === 'intro' && S.intro) {
        var it = S.intro, ik = it.i + '|' + it.n + '|' + it.t;
        if (ik !== lastIntro) {
          lastIntro = ik; var ic = $('#introC');
          ic.innerHTML = (it.k ? '<div class="k">' + esc(it.k) + '</div>' : '') + '<h1>' + esc(it.t) + '</h1>' + (it.b || '');
          ic.style.animation = 'none'; void ic.offsetWidth; ic.style.animation = '';
          var dots = ''; for (var di = 0; di < it.n; di++) dots += '<i' + (di === it.i ? ' class="on"' : '') + '></i>';
          $('#introN').innerHTML = dots;
        }
      }
      if (m === 'mood') {
        var md = S.mood || {}, html = md.key && assets[md.key] ? '' : (md.key ? 'wait' : 'gen'), t = (md.title || '') + '|' + (md.sub || '') + '|' + md.key;
        if (t !== lastMoodHtml) {
          lastMoodHtml = t;
          $('#moodCap').innerHTML = '<h2>' + esc(md.title) + '</h2>' + (md.sub ? '<p>' + esc(md.sub) + '</p>' : '');
        }
        var im = $('#moodImg');
        if (md.key && assets[md.key]) { var c2 = im; if (c2.dataset.k !== md.key) { c2.dataset.k = md.key; c2.width = 1920; c2.height = 1080; var gg = c2.getContext('2d'), b = assets[md.key], sc = Math.max(1920 / b.width, 1080 / b.height); gg.drawImage(b, (1920 - b.width * sc) / 2, (1080 - b.height * sc) / 2, b.width * sc, b.height * sc); } im.style.display = 'block'; $('#moodGen').style.display = 'none'; }
        else { im.style.display = 'none'; $('#moodGen').style.display = 'block'; }
      }
      if (m === 'handout') {
        $('#vHand').classList.toggle('withbar', !!S.init);
        var h = S.handout || {}, hh = (h.title || '') + '|' + (h.text || '');
        if (hh !== lastHand) { lastHand = hh; $('#handT').textContent = h.title || 'Handout'; $('#handB').innerHTML = h.html || esc(h.text); }
      }
      renderInit(); renderDice(); draw();
      if (!RM && !mistRaf && m === 'map') mistRaf = requestAnimationFrame(mistLoop);
    }
    function renderInit() {
      var el = $('#init'), I = S.init;
      if (!I || !S.stage || S.stage === 'title' || S.stage === 'pause' || S.stage === 'intro') { el.hidden = true; return; }
      el.hidden = false;
      var h = '<div class="rd"><span>Runde</span><b>' + I.round + '</b></div><div class="row">';
      I.items.forEach(function (it) {
        h += '<div class="med ' + it.side + (it.active ? ' act' : '') + (it.dead ? ' dead' : '') + '"><div class="ring"><div class="face">' + esc((it.n || '?').charAt(0).toUpperCase()) + '</div></div>' +
          '<div class="pl" style="font-size:' + (it.n.length > 10 ? 20 : it.n.length > 8 ? 23 : 27) + 'px">' + esc(it.n) + '</div>' + (it.side === 'hero' ? '<div class="hp"><i style="width:' + Math.round(it.hp * 100) + '%"></i></div>' : '<div class="wd">' + esc(it.word) + '</div>') + (it.active ? '<div class="am">am Zug</div>' : '') + '</div>';
      });
      h += '</div>';
      if (I.lantern) { h += '<div class="lan"><span>Laterne</span>'; for (var i = 0; i < I.lantern.max; i++) h += '<i class="fl' + (i >= I.lantern.max - I.lantern.out ? ' out' : '') + '"></i>'; h += '</div>'; }
      el.innerHTML = h;
      // many in the fight: the medallions shrink until the row fits the 1920 px of the stage (11 did not fit on the second evening)
      var row = el.querySelector('.row'), n = I.items.length, room = 1920 - 80 - 160 - 30 - (I.lantern ? 250 : 0), need = n * 178 + (n - 1) * 26 + 20;
      row.style.zoom = need > room ? Math.max(0.45, room / need).toFixed(3) : '';
    }
    function renderDice() {
      var D = S.dice, el = $('#dice');
      if (!D) { el.hidden = true; return; }
      if (D.id !== diceId) {
        diceId = D.id; clearTimeout(diceTimer);
        if (Date.now() - D.t > 6000) { el.hidden = true; return; } // an old roll (late connection, reloaded beamer) is not replayed
        var sp = '';
        if (D.cls === 'crit' && !RM) for (var k = 0; k < 18; k++) sp += '<em class="sp" style="--a:' + (k * 20 + Math.random() * 12) + 'deg;--d:' + (260 + Math.random() * 220 | 0) + 'px;animation-delay:' + (Math.random() * 0.25).toFixed(2) + 's"></em>';
        el.hidden = true; void el.offsetWidth; // restart the entrance animation for every roll
        el.className = 'dice ' + (D.cls || ''); el.innerHTML = sp + '<b>' + esc(D.total) + '</b><span>' + esc(D.det) + '</span>'; el.hidden = false;
        diceTimer = setTimeout(function () { el.hidden = true; }, 5500);
      }
    }
    function draw() {
      if (!S || S.stage !== 'map') return;
      var M = S.map; g.clearRect(0, 0, 1920, 1080); g.fillStyle = '#060403'; g.fillRect(0, 0, 1920, 1080);
      var A = M && assets[M.key];
      $('#mapWait').hidden = !!A;
      if (!A) return;
      var fk = M.key + '|' + M.w + '|' + M.fogRev;
      if (fk !== fogKey) { fogKey = fk; fogC = evBuildFog(M.fogOps, M.w, M.h); mistPrep(M); }
      var top = (S.init && S.stage === 'map') ? 224 : 0, s = Math.min(1920 / M.w, (1080 - top) / M.h), tx = (1920 - M.w * s) / 2, ty = top + (1080 - top - M.h * s) / 2, now = Date.now();
      evDrawMap(g, M, { base: A, fog: M.fogOn !== false ? mistFog(M, RM ? 0 : now) : fogC, dm: null }, { dm: false, scale: s, tx: tx, ty: ty, fogAlpha: 1, now: now });
      var live = (M.pings || []).some(function (p) { return now - p.t0 < 1700; });
      if (live && !anim) { anim = requestAnimationFrame(function () { anim = 0; draw(); }); }
    }
    /* ----- Fog of war as slow mist (beamer only) -----
       The plain fog mask (fogC) is always drawn first, so whatever it covers stays covered. On top of it lies a moving
       mist texture, cut to the same mask at a lower resolution, plus a faint halo where fog meets the open map. */
    var mistTex = null, mistS = null, mistEdge = null, mistOut = null, mistRaf = 0, mistLast = 0;
    function makeMistTex() {
      // tileable value noise, 256 x 256, four octaves; dark smoke colours
      var N = 256, c = document.createElement('canvas'); c.width = c.height = N;
      var x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, seed = 7;
      function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      var oct = [4, 8, 16, 32].map(function (p) { var a = []; for (var i = 0; i < p * p; i++) a.push(rnd()); return { p: p, a: a }; });
      function sm(t) { return t * t * (3 - 2 * t); }
      for (var py = 0; py < N; py++) for (var px = 0; px < N; px++) {
        var v = 0, amp = 0.55, tot = 0;
        oct.forEach(function (o) {
          var fx = px / N * o.p, fy = py / N * o.p, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0), x1 = (x0 + 1) % o.p, y1 = (y0 + 1) % o.p;
          var a = o.a[y0 * o.p + x0], b = o.a[y0 * o.p + x1], cc = o.a[y1 * o.p + x0], dd = o.a[y1 * o.p + x1];
          v += amp * (a + (b - a) * tx + (cc - a) * ty + (a - b - cc + dd) * tx * ty); tot += amp; amp *= 0.5;
        });
        v = Math.max(0, Math.min(1, (v / tot - 0.25) * 1.8)); v = v * v;
        var q = (py * N + px) * 4; d[q] = 10 + v * 46; d[q + 1] = 9 + v * 46; d[q + 2] = 7 + v * 40; d[q + 3] = 255;
      }
      x.putImageData(im, 0, 0); return c;
    }
    function mistPrep(M) {
      if (!mistTex) mistTex = makeMistTex();
      var q = Math.min(1, 1280 / M.w), w = Math.max(1, Math.round(M.w * q)), h = Math.max(1, Math.round(M.h * q));
      mistS = document.createElement('canvas'); mistS.width = w; mistS.height = h;
      mistOut = document.createElement('canvas'); mistOut.width = M.w; mistOut.height = M.h;
      // halo: the blurred mask minus the sharp mask, tinted like pale lantern-lit mist
      mistEdge = document.createElement('canvas'); mistEdge.width = w; mistEdge.height = h;
      var e = mistEdge.getContext('2d');
      e.filter = 'blur(' + Math.max(4, Math.round(w / 90)) + 'px)'; e.drawImage(fogC, 0, 0, w, h); e.filter = 'none';
      e.globalCompositeOperation = 'destination-out'; e.drawImage(fogC, 0, 0, w, h);
      e.globalCompositeOperation = 'source-in'; e.fillStyle = 'rgb(214,196,150)'; e.fillRect(0, 0, w, h);
    }
    function mistFog(M, now) {
      if (!fogC || !mistS) return fogC;
      var w = mistS.width, h = mistS.height, m = mistS.getContext('2d'), t = now / 1000, k = w / 520;
      m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1; m.clearRect(0, 0, w, h);
      var p = m.createPattern(mistTex, 'repeat');
      p.setTransform(new DOMMatrix([k, 0, 0, k, (t * 9) % (256 * k), (t * 3) % (256 * k)])); m.fillStyle = p; m.fillRect(0, 0, w, h);
      var p2 = m.createPattern(mistTex, 'repeat'), k2 = k * 1.9;
      p2.setTransform(new DOMMatrix([0, k2, -k2, 0, -(t * 6) % (256 * k2), (t * 4) % (256 * k2)])); m.globalAlpha = 0.5; m.fillStyle = p2; m.fillRect(0, 0, w, h);
      m.globalAlpha = 1; m.globalCompositeOperation = 'destination-in'; m.drawImage(fogC, 0, 0, w, h);
      m.globalCompositeOperation = 'source-over'; m.globalAlpha = 0.5 + 0.12 * Math.sin(t * 0.9) + 0.06 * Math.sin(t * 2.3); m.drawImage(mistEdge, 0, 0);
      var o = mistOut.getContext('2d'); o.globalAlpha = 1; o.clearRect(0, 0, M.w, M.h);
      o.drawImage(fogC, 0, 0);
      // lift the fog from near-black to a dim, lantern-lit grey-green so the projector shows mist, not a dead screen
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(86,96,80,0.62)'; o.fillRect(0, 0, M.w, M.h); o.globalCompositeOperation = 'source-over';
      o.drawImage(mistS, 0, 0, M.w, M.h);
      o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(150,160,138,0.22)'; o.fillRect(0, 0, M.w, M.h); o.globalCompositeOperation = 'source-over';
      return mistOut;
    }
    // about 12 frames a second, only while the map is shown (and never with reduced motion)
    function mistLoop(t) {
      mistRaf = 0;
      if (RM || !S || S.stage !== 'map' || !S.map || S.map.fogOn === false) return;
      if (t - mistLast > 80 && !document.hidden) { mistLast = t; draw(); }
      mistRaf = requestAnimationFrame(mistLoop);
    }
    document.addEventListener('dblclick', function () { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); });
    document.addEventListener('keydown', function (e) {
      if (S && S.stage === 'intro') { var dk = (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') ? 1 : (e.key === 'ArrowLeft' || e.key === 'PageUp') ? -1 : 0; if (dk) { e.preventDefault(); post({ ev: 'ikey', d: dk }); return; } }
      if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); } });
    var idle = setTimeout(function () { document.body.style.cursor = 'none'; }, 2500);
    document.addEventListener('mousemove', function () { document.body.style.cursor = 'default'; clearTimeout(idle); idle = setTimeout(function () { document.body.style.cursor = 'none'; }, 2500); });
    // Canvas text needs the fonts loaded before the first draw (they are only fetched when something uses them).
    Promise.all(['700 40px Cinzel', '700 40px "Cinzel Decorative"', 'italic 40px "IM Fell English"', '40px "EB Garamond"'].map(function (f) { return document.fonts && document.fonts.load ? document.fonts.load(f).catch(function () {}) : Promise.resolve(); })).then(function () { draw(); });
  }
  function playerCss() { return '*{box-sizing:border-box}html,body{margin:0;height:100%;background:#000;overflow:hidden}body{font-family:"EB Garamond",Georgia,serif;color:#f8efd9}' +
    '#stage{position:absolute;left:50%;top:50%;width:1920px;height:1080px;transform-origin:50% 50%;overflow:hidden;background:#060403}[hidden]{display:none!important}' +
    '#stage>.layer,#stage>canvas{position:absolute;inset:0}#cv{width:1920px;height:1080px}' +
    '#noLink{position:absolute;left:0;right:0;bottom:70px;text-align:center;font:italic 44px "IM Fell English",serif;color:#c4b391;z-index:5;padding:0 120px}#mapWait{display:grid;place-items:center;font:700 48px Cinzel,serif;letter-spacing:.1em;color:#c4b391}' +
    '#vMood{background:#060403}#moodImg,#moodGen{position:absolute;inset:0;width:1920px;height:1080px}' +
    '#moodGen{background:radial-gradient(ellipse at 50% 55%,rgba(224,138,46,.28),transparent 45%),radial-gradient(ellipse at 50% 50%,#1d2c22 0,#0c130e 70%,#060403 100%)}' +
    '#moodCap{position:absolute;left:0;right:0;bottom:0;padding:120px 120px 70px;background:linear-gradient(180deg,transparent,rgba(6,4,3,.88) 60%);text-align:center}' +
    '#moodCap h2{margin:0;font:700 88px/1.1 "Cinzel Decorative",Cinzel,serif;letter-spacing:.04em;color:#f3d27c;text-shadow:0 3px 10px #000}#moodCap p{margin:12px 0 0;font:italic 48px/1.3 "IM Fell English",serif;color:#f8efd9;text-shadow:0 2px 8px #000}' +
    '#vHand.withbar{padding-top:224px}#vHand.withbar .sheet{max-height:800px}#vHand{display:grid;place-items:center;background:radial-gradient(ellipse at 50% 50%,#1b140f,#060403)}' +
    '.sheet{position:relative;width:1560px;min-height:700px;max-height:960px;padding:70px 110px;color:#1c130b;border-radius:4px;border:3px double #5f4410;background:radial-gradient(ellipse at 50% 42%,#efe0bd 58%,#e0cc9c 100%);box-shadow:inset 0 0 90px rgba(120,80,30,.45),0 20px 60px #000}' +
    '.sheet h3{margin:0 0 30px;font:700 40px Cinzel,serif;letter-spacing:.2em;text-transform:uppercase;color:#5f4410;text-align:center}#handB{font:italic 54px/1.4 "IM Fell English",serif;text-align:center}#handB p{margin:0 0 .3em}' +
    '#vTitle,#vPause{display:grid;place-items:center;text-align:center;background:radial-gradient(ellipse at 50% 45%,rgba(224,138,46,.22),transparent 45%),radial-gradient(ellipse at 50% 50%,#1d2c22,#0a100c 70%,#060403)}' +
    '#vTitle h1{margin:20px 0 0;font:700 128px/1.05 "Cinzel Decorative",Cinzel,serif;color:#f3d27c;text-shadow:0 4px 18px #000;letter-spacing:.03em}#vTitle p,#vPause p{margin:24px 0 0;font:italic 52px "IM Fell English",serif;color:#f8efd9}' +
    '#vIntro{display:grid;place-items:center;background:radial-gradient(ellipse at 50% 40%,rgba(224,138,46,.16),transparent 50%),radial-gradient(ellipse at 50% 50%,#1d2c22,#0a100c 70%,#060403)}' +
    '.ic{position:relative;z-index:1;width:1680px;text-align:center;animation:icin .7s ease both}@keyframes icin{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}' +
    '.ic .k{font:700 34px Cinzel,serif;letter-spacing:.24em;text-transform:uppercase;color:#c9a24b;margin:0 0 12px}.ic h1{margin:0 0 46px;font:700 100px/1.08 "Cinzel Decorative",Cinzel,serif;color:#f3d27c;text-shadow:0 4px 18px #000;letter-spacing:.02em}' +
    '.ic p{margin:0 auto 26px;max-width:1440px;font:italic 54px/1.35 "IM Fell English",serif;color:#f8efd9;text-shadow:0 2px 8px #000}.ic p.big{font:700 62px/1.2 Cinzel,serif;color:#f3d27c}' +
    '.ic .cols{display:flex;gap:40px;justify-content:center;margin-top:16px}.ic .cd{flex:1;max-width:540px;padding:34px 32px;border:2px solid #8a6d2b;border-radius:10px;background:rgba(16,11,8,.74);text-align:left;box-shadow:0 10px 40px rgba(0,0,0,.5)}' +
    '.ic .cd b{display:block;font:700 40px/1.15 Cinzel,serif;color:#f3d27c;margin-bottom:12px}.ic .cd span{display:block;font:italic 40px/1.3 "IM Fell English",serif;color:#f8efd9}' +
    '.ic .cd i.n{display:grid;place-items:center;width:80px;height:80px;border-radius:50%;margin-bottom:18px;background:radial-gradient(circle at 35% 30%,#4c8a5f,#1c3a28);border:3px solid #c9a24b;font:700 44px Cinzel,serif;font-style:normal;color:#f8efd9}' +
    '.ic .gr{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}.ic .gr .cd{max-width:none;padding:24px 28px}.ic .gr.g4{grid-template-columns:repeat(4,1fr);gap:18px}.ic .g4 .cd{padding:18px 22px}.ic .g4 .cd b{font-size:31px;margin-bottom:6px}.ic .g4 .cd span{font-size:30px}.ic .gr.g5{grid-template-columns:repeat(5,1fr)}.ic .g5 .cd b{font-size:29px}' +
    '.ic ul.rl{list-style:none;padding:0;margin:0 auto;max-width:1440px;text-align:left}.ic ul.rl li{position:relative;padding:16px 0 16px 76px;font:italic 48px/1.3 "IM Fell English",serif;color:#f8efd9;border-bottom:1px solid rgba(138,109,43,.5)}.ic ul.rl li:before{content:"";position:absolute;left:18px;top:34px;width:22px;height:22px;transform:rotate(45deg);background:#e08a2e;box-shadow:0 0 14px rgba(224,138,46,.7)}' +
    '.ic .drow{display:flex;gap:64px;justify-content:center;margin:0 0 46px}.ic .drow figure{margin:0}.ic .drow svg{width:160px;height:160px;display:block}.ic .drow figcaption{margin-top:10px;font:700 42px Cinzel,serif;color:#f3d27c}' +
    '.ic .d20{width:300px;height:300px;display:block;margin:-10px auto 34px;filter:drop-shadow(0 0 34px rgba(224,138,46,.55))}.ic .bds{display:flex;gap:40px;justify-content:center}.ic .bd{padding:16px 40px;border-radius:999px;border:2px solid #c9a24b;background:rgba(16,11,8,.74);font:700 44px Cinzel,serif;color:#f3d27c}.ic .bd.bad{border-color:#a63a34;color:#e0a59c}.ic .lampw{margin-bottom:30px}' +
    '#introN{position:absolute;left:0;right:0;bottom:44px;z-index:1;display:flex;gap:14px;justify-content:center}#introN i{width:14px;height:14px;border-radius:50%;border:2px solid #8a6d2b}#introN i.on{background:#f3d27c;border-color:#f3d27c;box-shadow:0 0 12px rgba(243,210,124,.8)}' +
    '#vPause h1{margin:30px 0 0;font:700 120px Cinzel,serif;color:#f3d27c;letter-spacing:.08em;text-transform:uppercase}' +
    '.lamp{width:150px;height:200px;margin:0 auto;display:block;filter:drop-shadow(0 0 40px rgba(224,138,46,.7))}.flicker{animation:fl 1.7s ease-in-out infinite alternate;transform-origin:50% 80%}@keyframes fl{from{transform:scale(1) rotate(-1deg);opacity:.9}to{transform:scale(1.07,1.1) rotate(1.5deg);opacity:1}}' +
    '#init{position:absolute;left:0;right:0;top:0;height:224px;padding:18px 40px 0;display:flex;align-items:flex-start;gap:30px;background:linear-gradient(180deg,rgba(16,11,8,.96),rgba(16,11,8,.78) 80%,transparent);border-bottom:2px solid #8a6d2b}' +
    '#init .rd{flex:none;text-align:center;font:700 26px Cinzel,serif;letter-spacing:.16em;color:#d8c9a6;text-transform:uppercase;padding-top:14px}#init .rd b{display:block;font:700 84px/1 "Cinzel Decorative",Cinzel,serif;color:#f3d27c;letter-spacing:0}' +
    '#init .row{flex:1;display:flex;gap:26px;justify-content:center;flex-wrap:nowrap}.med{width:178px;text-align:center;transition:transform .3s}.med.act{transform:scale(1.08);transform-origin:50% 0}.med.dead{opacity:.45;filter:grayscale(1)}' +
    '.ring{width:92px;height:92px;margin:0 auto;border-radius:50%;padding:6px;background:radial-gradient(circle at 35% 30%,#e8c76a,#c9a24b 50%,#8a6d2b)}.med.act .ring{box-shadow:0 0 30px rgba(243,210,124,.8),0 0 50px rgba(224,138,46,.5)}' +
    '.face{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;font:700 52px "Cinzel Decorative",Cinzel,serif;color:#f6efd9;background:radial-gradient(circle at 35% 30%,#4c8a5f,#1c3a28)}.med.foe .face{background:radial-gradient(circle at 35% 30%,#a63a34,#3a1010)}' +
    '.pl{margin-top:6px;font:700 28px Cinzel,serif;color:#f8efd9;letter-spacing:.02em;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.med.act .pl{color:#1c130b;background:linear-gradient(180deg,#f3d27c,#c9a24b);border-radius:3px}' +
    '.hp{height:12px;margin:6px 14px 0;border:1px solid #8a6d2b;background:#0f0a07;border-radius:6px;overflow:hidden}.hp i{display:block;height:100%;background:#7fcf98}.wd{margin-top:4px;font:italic 28px "IM Fell English",serif;color:#e0a59c}' +
    '.am{font:700 22px Cinzel,serif;letter-spacing:.14em;text-transform:uppercase;color:#f3d27c;margin-top:2px}' +
    '.lan{flex:none;text-align:center;padding-top:12px;font:700 22px Cinzel,serif;letter-spacing:.14em;text-transform:uppercase;color:#d8c9a6}.lan .fl{display:inline-block;width:34px;height:50px;margin:8px 5px 0;border-radius:50% 50% 50% 50%/68% 68% 32% 32%;background:radial-gradient(ellipse at 50% 75%,#f3d27c,#e08a2e 70%);box-shadow:0 0 26px rgba(224,138,46,.7);animation:fl 1.7s ease-in-out infinite alternate}.lan .fl.out{background:transparent;border:3px dashed #8a6d2b;box-shadow:none;animation:none}' +
    '.dice{position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);min-width:520px;padding:40px 70px;text-align:center;border:3px double #c9a24b;border-radius:10px;background:rgba(16,11,8,.92);box-shadow:0 0 90px rgba(0,0,0,.9),0 0 60px rgba(243,210,124,.35)}.dice b{display:block;font:700 260px/1 "Cinzel Decorative",Cinzel,serif;color:#f3d27c}.dice span{display:block;font:italic 52px "IM Fell English",serif;color:#f8efd9}.dice.fail b{color:#e0675c}.dice.crit b{color:#8fe0a8}' +
    /* atmosphere: drifting mist, vignette, grain, lantern glow and embers (title, pause, generated mood picture) */
    '.atmo{position:absolute;inset:0;overflow:hidden;pointer-events:none}#vTitle>div:not(.atmo),#vPause>div:not(.atmo){position:relative;z-index:1}' +
    '.mist{position:absolute;left:-25%;top:-25%;width:150%;height:150%;will-change:transform}' +
    '.mist.m1{background:radial-gradient(ellipse 30% 18% at 28% 70%,rgba(196,204,184,.13),transparent 70%),radial-gradient(ellipse 26% 14% at 70% 62%,rgba(196,204,184,.10),transparent 70%);animation:md1 46s ease-in-out infinite alternate}' +
    '.mist.m2{background:radial-gradient(ellipse 34% 16% at 60% 78%,rgba(180,190,170,.12),transparent 70%),radial-gradient(ellipse 22% 12% at 22% 40%,rgba(180,190,170,.08),transparent 70%);animation:md2 63s ease-in-out infinite alternate}' +
    '.mist.m3{background:radial-gradient(ellipse 40% 12% at 45% 86%,rgba(210,200,170,.11),transparent 70%),radial-gradient(ellipse 18% 10% at 82% 30%,rgba(210,200,170,.07),transparent 70%);animation:md3 37s ease-in-out infinite alternate}' +
    '@keyframes md1{from{transform:translate(-5%,1%)}to{transform:translate(6%,-2%)}}@keyframes md2{from{transform:translate(5%,-1%) scale(1.06)}to{transform:translate(-7%,2%) scale(1)}}@keyframes md3{from{transform:translate(-3%,2%)}to{transform:translate(4%,-1%) scale(1.08)}}' +
    '.vig{position:absolute;inset:0;background:radial-gradient(ellipse 75% 70% at 50% 48%,transparent 55%,rgba(0,0,0,.55) 85%,rgba(0,0,0,.85))}' +
    '.atmo::after{content:"";position:absolute;inset:0;opacity:.09;mix-blend-mode:screen;background-image:url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'256\' height=\'256\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'.8\' numOctaves=\'2\' stitchTiles=\'stitch\'/><feColorMatrix values=\'0 0 0 0 .85 0 0 0 0 .72 0 0 0 0 .52 0 0 0 1.2 -.45\'/></filter><rect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/></svg>")}' +
    '.lampw{position:relative;width:150px;height:200px;margin:0 auto}.lampw .lamp{position:relative}' +
    '.lglow{position:absolute;left:50%;top:48%;width:520px;height:520px;margin:-260px 0 0 -260px;border-radius:50%;background:radial-gradient(circle,rgba(224,138,46,.34),rgba(224,138,46,.12) 38%,transparent 68%);animation:lg 4.3s linear infinite}' +
    '@keyframes lg{0%{opacity:.8;transform:scale(1)}9%{opacity:.95}17%{opacity:.72;transform:scale(.97)}31%{opacity:1;transform:scale(1.04)}38%{opacity:.86}52%{opacity:.93;transform:scale(1.01)}61%{opacity:.7;transform:scale(.96)}74%{opacity:.98;transform:scale(1.03)}88%{opacity:.82}100%{opacity:.8;transform:scale(1)}}' +
    '.lamp .flicker{animation:fl2 2.9s linear infinite}.lamp .flicker+.flicker{animation-duration:2.3s;animation-delay:-.9s}' +
    '@keyframes fl2{0%{transform:scale(1,1) rotate(-1deg);opacity:.92}11%{transform:scale(1.03,1.07) rotate(.8deg);opacity:1}19%{transform:scale(.98,.95) rotate(-.4deg);opacity:.88}33%{transform:scale(1.05,1.12) rotate(1.6deg);opacity:1}41%{transform:scale(1.01,1.02) rotate(.2deg);opacity:.95}58%{transform:scale(.97,.93) rotate(-1.4deg);opacity:.86}67%{transform:scale(1.04,1.09) rotate(.6deg);opacity:1}83%{transform:scale(1,.98) rotate(-.6deg);opacity:.9}100%{transform:scale(1,1) rotate(-1deg);opacity:.92}}' +
    '.emb{position:absolute;left:0;right:0;top:46px;height:0}.emb i{position:absolute;top:0;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:#ffc46b;box-shadow:0 0 8px 3px rgba(224,138,46,.75);opacity:0;animation:rise 5s linear infinite}' +
    '@keyframes rise{0%{opacity:0;transform:translate(0,0) scale(1)}12%{opacity:1}55%{opacity:.75;transform:translate(calc(var(--dx) * .5),-150px) scale(.8)}100%{opacity:0;transform:translate(var(--dx),-330px) scale(.3)}}' +
    /* cross-fade between screens */
    '.xout{z-index:3!important;animation:xo .8s ease-in-out forwards}@keyframes xo{from{opacity:1}to{opacity:0}}#init{z-index:5}' +
    /* dice: entrance, ember burst on a natural 20, dark red shake on a natural 1; active medallion breathes */
    '.dice{z-index:6}.dice:not([hidden]){animation:dpop .5s cubic-bezier(.2,1.5,.4,1) both}@keyframes dpop{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}' +
    '.dice.crit{border-color:#f3d27c;box-shadow:0 0 90px rgba(0,0,0,.9),0 0 140px rgba(224,138,46,.7),inset 0 0 70px rgba(224,138,46,.22)}.dice.crit b{text-shadow:0 0 34px rgba(143,224,168,.55)}' +
    '.dice .sp{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:#ffd27a;box-shadow:0 0 16px 5px rgba(224,138,46,.9);opacity:0;animation:spk 1.2s ease-out both;pointer-events:none}' +
    '@keyframes spk{0%{opacity:1;transform:rotate(var(--a)) translateX(40px) scale(1.5)}100%{opacity:0;transform:rotate(var(--a)) translateX(var(--d)) scale(.3)}}' +
    '.dice.fail{background:rgba(42,8,8,.95);border-color:#a63a34;box-shadow:0 0 90px rgba(0,0,0,.9),0 0 90px rgba(123,31,31,.8)}.dice.fail:not([hidden]){animation:dpop .35s both,dsh .6s .3s both}' +
    '@keyframes dsh{0%,100%{transform:translate(-50%,-50%)}15%{transform:translate(calc(-50% - 18px),-50%) rotate(-1.5deg)}30%{transform:translate(calc(-50% + 16px),-50%) rotate(1.2deg)}45%{transform:translate(calc(-50% - 12px),-50%)}60%{transform:translate(calc(-50% + 8px),-50%)}80%{transform:translate(calc(-50% - 4px),-50%)}}' +
    '.med.act .ring{animation:act 3.1s ease-in-out infinite}@keyframes act{0%,100%{box-shadow:0 0 26px rgba(243,210,124,.7),0 0 44px rgba(224,138,46,.45)}50%{box-shadow:0 0 40px rgba(243,210,124,.95),0 0 70px rgba(224,138,46,.65)}}' +
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'; }
  function atmoHtml() { return '<div class="atmo"><div class="mist m1"></div><div class="mist m2"></div><div class="mist m3"></div><div class="vig"></div></div>'; }
  function lampSvg() { return '<div class="lampw"><div class="lglow"></div>' + '<svg class="lamp" viewBox="0 0 150 200"><rect x="48" y="8" width="54" height="16" rx="4" fill="#c9a24b"/><path d="M40 28h70l-8 140H48z" fill="rgba(30,20,10,.5)" stroke="#c9a24b" stroke-width="5"/><path class="flicker" d="M75 55c22 26 24 52 0 78-24-26-22-52 0-78z" fill="#e08a2e"/><path class="flicker" d="M75 80c10 14 10 28 0 42-10-14-10-28 0-42z" fill="#f3d27c"/><rect x="34" y="168" width="82" height="14" rx="4" fill="#c9a24b"/></svg>' + '<div class="emb"><i style="left:50%;animation-delay:-0s;animation-duration:4.6s;--dx:-22px"></i><i style="left:44%;animation-delay:-1.3s;animation-duration:5.4s;--dx:30px"></i><i style="left:56%;animation-delay:-2.6s;animation-duration:4.1s;--dx:-40px"></i><i style="left:48%;animation-delay:-3.4s;animation-duration:6s;--dx:18px"></i><i style="left:53%;animation-delay:-0.7s;animation-duration:5.1s;--dx:44px"></i><i style="left:46%;animation-delay:-2.1s;animation-duration:4.8s;--dx:-12px"></i><i style="left:51%;animation-delay:-3.9s;animation-duration:5.7s;--dx:-34px"></i><i style="left:55%;animation-delay:-4.6s;animation-duration:4.4s;--dx:26px"></i></div></div>'; }
  function playerDoc() {
    var fonts = (document.getElementById('fontfaces') || {}).textContent || '';
    return '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Eulenbach · Beamer</title><style>' + fonts + playerCss() + '</style></head><body data-theme="beamer"><div id="stage">' +
      '<canvas id="cv" width="1920" height="1080"></canvas><div id="mapWait" class="layer" hidden>Die Karte wird geladen …</div>' +
      '<div id="vMap" class="layer"></div>' +
      '<div id="vMood" class="layer" hidden><canvas id="moodImg" width="1920" height="1080"></canvas><div id="moodGen">' + atmoHtml() + '<div style="position:absolute;left:0;right:0;top:230px">' + lampSvg() + '</div></div><div id="moodCap"></div></div>' +
      '<div id="vHand" class="layer" hidden><div class="sheet"><h3 id="handT"></h3><div id="handB"></div></div></div>' +
      '<div id="vTitle" class="layer" hidden>' + atmoHtml() + '<div>' + lampSvg() + '<h1>Die Laterne<br>von Eulenbach</h1><p>Ein Abenteuer für fünf Heldinnen</p></div></div>' +
      '<div id="vPause" class="layer" hidden>' + atmoHtml() + '<div>' + lampSvg() + '<h1>Kurze Pause</h1><p>Gleich geht es weiter</p></div></div>' +
      '<div id="vIntro" class="layer" hidden>' + atmoHtml() + '<div id="introC" class="ic"></div><div id="introN"></div></div>' +
      '<div id="init" hidden></div><div id="dice" class="dice" hidden></div><div id="noLink" hidden></div></div>' +
      '<script>' + evFogApply.toString() + evBuildFog.toString() + evDrawMap.toString() + '(' + playerMain.toString() + ')();<' + '/script></body></html>';
  }

  /* ----- Verbindung -----
     The beamer is this same file opened with #beamer. The two windows only exchange messages: after a reload of either
     page their origins differ, so any access to window properties would throw. The beamer sends a heartbeat ("alive",
     with the id of the DM page it last heard from); a DM page that does not match resends everything. */
  var PW = null, sentMedia = {}, pushT = 0, pingSeq = 0, diceSeq = 0, curDice = null, lastAlive = 0, BEAM = null;
  /* Projector: with the permission "Fenster verwalten" (Window Management API, asked once in the Probelauf) the beamer window
     opens on the second screen, and an open one is moved there by a message (it moves itself). */
  var SD = null;
  function wantScreens() { if (!window.getScreenDetails) return Promise.resolve(null); return window.getScreenDetails().then(function (d) { SD = d; return d; }, function () { return null; }); }
  if (window.getScreenDetails && navigator.permissions) navigator.permissions.query({ name: 'window-management' }).then(function (p) { if (p.state === 'granted') wantScreens(); }, function () {});
  function projScreen() { // the largest screen that is not the one of this window
    if (!SD || !SD.screens || SD.screens.length < 2) return null;
    return SD.screens.filter(function (s) { return s !== SD.currentScreen; }).sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0] || null;
  }
  function placeBeamer() { var ps = projScreen(); if (ps && pwAlive()) toPlayer({ ev: 'place', x: ps.availLeft, y: ps.availTop, w: ps.availWidth, h: ps.availHeight }); return !!ps; }
  var SID = Math.random().toString(36).slice(2) + Date.now().toString(36);
  var PB = { stage: ST.stage, handout: null, pings: [], key: null };
  function pwAlive() { return !!(PW && !PW.closed); }
  function toPlayer(m) { m.app = 'eulenbach-dm'; m.sid = SID; try { PW.postMessage(m, '*'); } catch (e) {} }
  var lastBeamSt = '';
  function beamerStatus() {
    var st = !pwAlive() ? 'off' : Date.now() - lastAlive < 7000 ? 'on' : 'wait';
    if (st !== lastBeamSt) { lastBeamSt = st; renderBeamLine(); }
    ['#beamerStat', '#beamerStat2'].forEach(function (s) { var el = $(s); if (el) { el.classList.toggle('on', st === 'on'); el.lastChild.textContent = st === 'on' ? 'Beamer verbunden' : st === 'wait' ? 'Beamer verbindet …' : 'Beamer aus'; } });
  }
  function beamerUrl() { return location.href.split('#')[0] + '#beamer'; }
  function openBeamer() {
    var w = null, ps = projScreen();
    var feat = ps ? 'left=' + ps.availLeft + ',top=' + ps.availTop + ',width=' + ps.availWidth + ',height=' + ps.availHeight : 'width=1280,height=720';
    try { w = window.open('', 'eulenbach-beamer', feat + ',menubar=no,toolbar=no'); } catch (e) {}
    if (!w) { toast('Das Fenster wurde blockiert. Erlaube Pop-ups für diese Seite und tippe nochmal.'); return; }
    PW = w;
    var fresh = false; try { fresh = w.location.href === 'about:blank'; } catch (e) {}
    function load() { try { w.location.href = beamerUrl(); } catch (e) { toast('Beamer-Fenster ließ sich nicht aufbauen'); } }
    if (fresh) load();
    else { // a window of that name exists: ask it, and rebuild it only when nobody answers
      var t0 = lastAlive; toPlayer({ ev: 'ping' });
      setTimeout(function () { if (lastAlive <= t0 && pwAlive()) load(); else { sentMedia = {}; pushState(true); } }, 700);
      if (ps) placeBeamer();
    }
    try { w.focus(); } catch (e) {}
    beamerStatus();
    // a mirrored projector shows the DM screen: the second window cannot help then (first evening: worth saying at once)
    if (screen.isExtended === false) toast('Beamer-Fenster offen. Es ist nur ein Bildschirm zu sehen: Stelle den Beamer auf „Erweitern“ statt „Spiegeln“ (Mac: Systemeinstellungen → Displays, Windows: Win + P).');
    else toast(ps ? 'Beamer-Fenster liegt auf dem Beamer. Dort F oder Doppelklick für Vollbild.' : 'Beamer-Fenster offen. Auf den Beamer ziehen und mit F oder Doppelklick Vollbild.');
  }
  window.addEventListener('message', function (e) {
    var m = e.data; if (!m || m.app !== 'eulenbach-beamer' || m.ev !== 'alive' || !e.source) return;
    if (e.source !== PW) PW = e.source; // also finds a beamer again after this page was reloaded
    lastAlive = Date.now(); BEAM = { fs: !!m.fs, scr: m.scr || null }; beamerStatus();
    if (m.sid !== SID) { sentMedia = {}; pushState(true); }
  });
  setInterval(beamerStatus, 1500);
  function mapBlob(key) {
    // Promise<{key, blob}> Basisbild der Karte
    var M = getMap(key);
    if (M.img) return getBlob(M.img).then(function (b) { return b ? { key: 'm:' + key + ':' + M.img, blob: b } : null; });
    return builtinRaster(key).then(function (r) { return canvasBlob(r.base).then(function (b) { return { key: 'b:' + key, blob: b }; }); });
  }
  function ensureMedia(key, blobP) {
    if (sentMedia[key]) return Promise.resolve();
    return blobP().then(function (b) { if (b && pwAlive()) { sentMedia[key] = 1; toPlayer({ ev: 'media', key: key, blob: b }); } });
  }
  function currentModelKey() { return VT && VT.key; }
  function initState() {
    if (!ST.initShow || !C.active || !C.list.length || needIni()) return null;
    // more than 8 in the fight: beaten enemies leave the bar (their figure on the map is crossed out), so the rest fits the beamer
    var many = C.list.length > 8;
    return {
      round: C.round,
      items: C.list.map(function (c, i) {
        var f = c.hp / c.max;
        return { n: cName(c), side: c.hero ? 'hero' : 'foe', hp: c.hero ? f : null, dead: c.hp <= 0, active: i === C.turn, word: c.hp <= 0 ? 'besiegt' : f <= 0.25 ? 'schwer verletzt' : f < 1 ? 'verletzt' : 'unverletzt' };
      }).filter(function (it) { return !many || it.side === 'hero' || !it.dead || it.active; }),
      lantern: C.lantern ? { max: C.lantern.max, out: C.lantern.out } : null
    };
  }
  function buildState() {
    var key = VT && VT.key, M = key ? getMap(key) : null, R = VT && VT.ras, cf = sceneCfg(cur);
    var st = {
      stage: PB.stage, scene: { title: scenes[cur].querySelector('.scene-head h3').textContent },
      mood: { key: cf.mood ? 'mood:' + cf.mood : null, title: scenes[cur].querySelector('.scene-head h3').textContent, sub: 'Sitzung ' + scenes[cur].dataset.s },
      handout: PB.handout, intro: PB.stage === 'intro' ? introState() : null, init: initState(), dice: ST.diceShow ? curDice : null, map: null
    };
    if (M && R) {
      st.map = { key: R.key, w: R.w, h: R.h, cols: M.cols, rows: M.rows, ox: R.ox, oy: R.oy, P: R.P, cell: R.cell, grid: M.grid, fogOn: M.fogOn, fogOps: M.fog, fogRev: VT.fogRev,
        tokens: vttPlayerTokens(M), pings: PB.pings.filter(function (p) { return Date.now() - p.t0 < 3000; }) };
    }
    return st;
  }
  function pushState(force) {
    renderBeamLine();
    if (!pwAlive()) return;
    var st = buildState(), jobs = [];
    if (st.map && VT && VT.ras && !sentMedia[VT.ras.key]) jobs.push(ensureMedia(VT.ras.key, function () { return mapBlob(VT.key).then(function (r) { return r && r.blob; }); }));
    var cf = sceneCfg(cur);
    if (cf.mood && !sentMedia['mood:' + cf.mood]) jobs.push(ensureMedia('mood:' + cf.mood, function () { return getBlob(cf.mood); }));
    Promise.all(jobs).then(function () { if (pwAlive()) toPlayer({ ev: 'state', s: buildState() }); });
  }
  function schedulePush() { if (ST.send === 'manual' && !arguments[0]) { $('#vttPush').hidden = false; renderBeamLine(); return; } clearTimeout(pushT); pushT = setTimeout(pushState, 60); }
  // quiet: the caller (Szene starten) names the fog in its own message
  function setStage(m, quiet) {
    PB.stage = m; ST.stage = m === 'handout' ? ST.stage : m; saveST();
    $$('[data-stage]').forEach(function (b) { b.classList.toggle('quiet', b.dataset.stage !== m); });
    pushState();
    if (m === 'map' && !quiet && pwAlive() && beamFogged()) toast('Am Beamer liegt die Karte noch ganz im Nebel. Tippe „Alles aufdecken“ oder decke am Spieltisch auf.');
  }
