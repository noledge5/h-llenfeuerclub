
  /* ============================================================
     2.0: Spieltisch (VTT): Karte, Raster, Nebel, Figuren, Lineal, Ping
     ============================================================ */
  var VT = { key: null, ras: null, fogC: null, fogRev: 0, zoom: 1, tool: 'select', sel: null, tpl: null, ruler: null, drag: null, op: null, rect: null, loading: 0 };
  var vcv = $('#vttCv'), vg = vcv.getContext('2d'), drawQ = 0;
  function mapPx(M, ras) { return M.P > 0 ? M.P : (M.cols ? ras.w / M.cols : 0); }
  function loadVtt(key) {
    var tok = ++VT.loading;
    var M = getMap(key);
    var p;
    if (M.img) {
      p = getBlob(M.img).then(function (b) { if (!b) return null; return createImageBitmap(b).then(function (bm) { return { key: 'm:' + key + ':' + M.img, w: bm.width, h: bm.height, base: bm, dm: null }; }); });
    } else {
      p = builtinRaster(key).then(function (r) { if (!M.P && r.P) { M.P = r.P; M.ox = r.ox; M.oy = r.oy; M.cols = r.cols; M.rows = r.rows; } return { key: 'b:' + key, w: r.w, h: r.h, base: r.base, dm: r.dm }; });
    }
    return p.then(function (ras) {
      if (tok !== VT.loading) return;
      VT.key = key; ST.vtMap = key; saveST();
      if (!ras) { VT.ras = null; draw(); return; }
      ras.P = mapPx(M, ras); ras.ox = M.ox || 0; ras.oy = M.oy || 0; ras.cell = ras.P || Math.round(ras.w / 16); // without a grid figures use a virtual square
      VT.ras = ras; VT.fogC = evBuildFog(M.fog, ras.w, ras.h); VT.fogRev = (VT.fogRev || 0) + 1; VT.sel = null;
      fitZoom(); $('#vttGrid').checked = M.grid !== false; $('#vttFog').checked = M.fogOn !== false;
      renderVttUi(); draw(); schedulePush();
    });
  }
  function fitZoom() {
    if (!VT.ras) return; var st = $('#vttStage'), w = st.clientWidth || 900;
    VT.zoom = Math.max(0.1, Math.min(1.2, (w - 4) / VT.ras.w));
  }
  /* Which fighter a figure on the map stands for: the one with its name ("Zweigling 3"); a figure "Snirk 1" also finds the only
     "Snirk". The DM map, the small picture in the "Am Beamer" line and the beamer all use this one rule, so they cannot
     disagree (second evening: the DM saw a Zweigling alive that the beamer crossed out). A figure is shown as beaten only when
     all its fighters are at 0, never because of a namesake. */
  function tokFighters(t) {
    if (t.t === 'dm') return [];
    var nm = t.num ? t.n + ' ' + t.num : t.n, hit = C.list.filter(function (c) { return c.name === nm; });
    if (!hit.length && t.num) { var one = C.list.filter(function (c) { return c.name === t.n; }); if (one.length === 1) hit = one; }
    return hit;
  }
  function tokDead(t) { var f = tokFighters(t); return f.length > 0 && f.every(function (c) { return c.hp <= 0; }); }
  function modelFor(M, forPlayer) {
    return Object.assign({}, M, { w: VT.ras.w, h: VT.ras.h, P: VT.ras.P, cell: VT.ras.cell, ox: VT.ras.ox, oy: VT.ras.oy, tokens: M.tokens.filter(function (t) { return !(forPlayer && (t.hid || t.t === 'dm')); }).map(function (t) { return Object.assign({}, t, { dead: tokDead(t) }); }), pings: PB.pings });
  }
  function vttPlayerTokens(M) { return M.tokens.filter(function (t) { return !t.hid && t.t !== 'dm'; }).map(function (t) { return { t: t.t, n: t.n, num: t.num, ch: t.ch, x: t.x, y: t.y, s: t.s || 1, c: t.c || [], dead: tokDead(t) }; }); }
  function draw() {
    if (drawQ) return; drawQ = requestAnimationFrame(function () {
      drawQ = 0;
      var hint = $('#vttHint');
      if (!VT.ras) { vcv.width = 10; vcv.height = 10; hint.hidden = false; return; }
      hint.hidden = true;
      var M = getMap(VT.key), z = VT.zoom, w = Math.round(VT.ras.w * z), h = Math.round(VT.ras.h * z);
      if (vcv.width !== w || vcv.height !== h) { vcv.width = w; vcv.height = h; }
      vg.clearRect(0, 0, w, h);
      var prev = $('#vttPreview').checked;
      var MM = modelFor(M, prev);
      evDrawMap(vg, MM, { base: VT.ras.base, fog: VT.fogC, dm: prev ? null : VT.ras.dm }, { dm: !prev, scale: z, tx: 0, ty: 0, fogAlpha: prev ? 1 : 0.55, now: Date.now(), ruler: VT.tool === 'ruler' ? VT.ruler : null });
      vg.save(); vg.setTransform(z, 0, 0, z, 0, 0);
      var t = VT.sel && M.tokens.find(function (x) { return x.id === VT.sel; });
      if (t && !prev) { var P = VT.ras.cell, s = t.s || 1; vg.strokeStyle = '#fff1bf'; vg.lineWidth = Math.max(3, P * 0.05); vg.setLineDash([P * 0.12, P * 0.08]); vg.strokeRect(VT.ras.ox + t.x * P, VT.ras.oy + t.y * P, s * P, s * P); }
      if (VT.rect) { var R = VT.rect; vg.strokeStyle = '#e8c76a'; vg.lineWidth = Math.max(3, (VT.ras.cell) * 0.05); vg.setLineDash([12, 8]); vg.strokeRect(R.x, R.y, R.w, R.h); }
      vg.restore();
      if ((PB.pings || []).some(function (p) { return Date.now() - p.t0 < 1700; })) draw();
    });
  }
  function toImg(e) { var r = vcv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VT.ras.w, y: (e.clientY - r.top) / r.height * VT.ras.h }; }
  function cellOf(p) { var P = VT.ras.cell; return { x: Math.floor((p.x - VT.ras.ox) / P), y: Math.floor((p.y - VT.ras.oy) / P) }; }
  function tokAt(M, p) {
    var P = VT.ras.cell;
    for (var i = M.tokens.length - 1; i >= 0; i--) { var t = M.tokens[i], s = t.s || 1, x0 = VT.ras.ox + t.x * P, y0 = VT.ras.oy + t.y * P; if (p.x >= x0 && p.x <= x0 + s * P && p.y >= y0 && p.y <= y0 + s * P) return t; }
    return null;
  }
  function fogChanged(M) { VT.fogRev++; saveMaps(); draw(); schedulePush(); }
  // "all" ops are a clean slate. Only when the list is long (more than 300 steps) what lies before the previous one is dropped, so it stays small.
  function fogAll(M, v) {
    var last = -1; M.fog.forEach(function (o, i) { if (o.k === 'all') last = i; });
    M.fog.push({ k: 'all', v: v }); if (M.fog.length > 300 && last > 0) M.fog = M.fog.slice(last);
    VT.fogC = evBuildFog(M.fog, VT.ras.w, VT.ras.h); fogChanged(M);
  }
  vcv.addEventListener('pointerdown', function (e) {
    if (!VT.ras) return; var M = getMap(VT.key), p = toImg(e), P = VT.ras.cell; vcv.setPointerCapture(e.pointerId);
    var tool = VT.tool;
    if (tool === 'select') {
      var t = tokAt(M, p); VT.sel = t ? t.id : null;
      if (t) { VT.drag = { t: t, dx: p.x - (VT.ras.ox + t.x * P), dy: p.y - (VT.ras.oy + t.y * P), moved: false, ox: t.x, oy: t.y }; }
      renderTokSel(); draw();
    } else if (tool === 'reveal' || tool === 'hide') {
      var r = Math.max(8, (parseFloat($('#brushSz').value) || 2) * P / 2);
      VT.op = { k: 'b', v: tool === 'hide' ? 1 : 0, r: Math.round(r), p: [Math.round(p.x), Math.round(p.y)] }; M.fog.push(VT.op);
      evFogApply(VT.fogC.getContext('2d'), VT.op, VT.ras.w, VT.ras.h); draw();
    } else if (tool === 'rect') { VT.rect0 = p; VT.rect = { x: p.x, y: p.y, w: 0, h: 0 }; VT.shift = e.shiftKey; }
    else if (tool === 'ruler') { var q = snapRuler(p); VT.ruler = { x1: q.x, y1: q.y, x2: q.x, y2: q.y }; rulerOut(); draw(); }
    else if (tool === 'ping') { PB.pings.push({ x: p.x, y: p.y, t0: Date.now() }); PB.pings = PB.pings.slice(-4); draw(); pushState(); }
    else if (tool === 'add') { var c = cellOf(p); if (VT.tpl) placeToken(VT.tpl, c.x, c.y); else toast('Erst eine Figur rechts wählen'); }
  });
  vcv.addEventListener('pointermove', function (e) {
    if (!VT.ras) return; var p = toImg(e), M = getMap(VT.key), P = VT.ras.cell;
    if (VT.drag) { var t = VT.drag.t; t.x = (p.x - VT.drag.dx - VT.ras.ox) / P; t.y = (p.y - VT.drag.dy - VT.ras.oy) / P; VT.drag.moved = true; draw(); }
    else if (VT.op) { var pts = VT.op.p, lx = pts[pts.length - 2], ly = pts[pts.length - 1]; if (Math.hypot(p.x - lx, p.y - ly) > VT.op.r / 4) { var seg = { k: 'b', v: VT.op.v, r: VT.op.r, p: [lx, ly, Math.round(p.x), Math.round(p.y)] }; pts.push(Math.round(p.x), Math.round(p.y)); evFogApply(VT.fogC.getContext('2d'), seg, VT.ras.w, VT.ras.h); draw(); } }
    else if (VT.rect) { VT.rect = { x: Math.min(VT.rect0.x, p.x), y: Math.min(VT.rect0.y, p.y), w: Math.abs(p.x - VT.rect0.x), h: Math.abs(p.y - VT.rect0.y) }; draw(); }
    else if (VT.tool === 'ruler' && VT.ruler && e.buttons) { var q2 = snapRuler(p); VT.ruler.x2 = q2.x; VT.ruler.y2 = q2.y; rulerOut(); draw(); }
  });
  function endPointer() {
    if (!VT.ras) return; var M = getMap(VT.key), P = VT.ras.cell;
    if (VT.drag) { var t = VT.drag.t; if (VT.drag.moved) { var s = t.s || 1; var mc = (VT.ras.P ? M.cols : Math.floor(VT.ras.w / P)) - s, mr = (VT.ras.P ? M.rows : Math.floor(VT.ras.h / P)) - s; t.x = Math.max(0, Math.min(Math.max(0, mc), Math.round(t.x))); t.y = Math.max(0, Math.min(Math.max(0, mr), Math.round(t.y))); saveMaps(); schedulePush(); } VT.drag = null; draw(); }
    if (VT.op) { VT.op = null; VT.fogC = evBuildFog(M.fog, VT.ras.w, VT.ras.h); fogChanged(M); }
    if (VT.rect) {
      var R = VT.rect; VT.rect = null;
      if (R.w > 8 && R.h > 8) {
        if (P && M.cols) { var x0 = Math.floor((R.x - VT.ras.ox) / P), y0 = Math.floor((R.y - VT.ras.oy) / P), x1 = Math.ceil((R.x + R.w - VT.ras.ox) / P), y1 = Math.ceil((R.y + R.h - VT.ras.oy) / P); R = { x: VT.ras.ox + x0 * P, y: VT.ras.oy + y0 * P, w: Math.max(P, (x1 - x0) * P), h: Math.max(P, (y1 - y0) * P) }; }
        var op = { k: 'r', v: VT.shift ? 1 : 0, x: Math.round(R.x), y: Math.round(R.y), w: Math.round(R.w), h: Math.round(R.h) };
        M.fog.push(op); evFogApply(VT.fogC.getContext('2d'), op, VT.ras.w, VT.ras.h); fogChanged(M);
      } else draw();
    }
  }
  vcv.addEventListener('pointerup', endPointer); vcv.addEventListener('pointercancel', endPointer);
  vcv.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.altKey) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
  function zoomBy(f) { VT.zoom = Math.max(0.1, Math.min(2.5, VT.zoom * f)); draw(); }

  /* Fog-Hilfen */
  // Fog on or off for the players (the "Nebel" switch). Off keeps the fog work, on brings it back as it was.
  function setFogOn(on) { if (!VT.ras) return; var M = getMap(VT.key); M.fogOn = on; $('#vttFog').checked = on; VT.fogRev++; saveMaps(); draw(); schedulePush(); }
  $('#vttFog').addEventListener('change', function () { setFogOn(this.checked); toast(this.checked ? 'Nebel an: die Kinder sehen nur, was du aufgedeckt hast.' : 'Nebel aus: die Kinder sehen die ganze Karte.'); });
  // share of the map under fog, 0 to 1, read from a 40 x 40 copy of the fog mask (cached per map and fog revision)
  var coverKey = '', coverV = 0;
  function fogCover() {
    if (!VT.ras || !VT.fogC) return 0; if (getMap(VT.key).fogOn === false) return 0;
    var k = VT.key + '|' + VT.fogRev; if (k === coverKey) return coverV;
    var c = document.createElement('canvas'); c.width = c.height = 40; var g = c.getContext('2d'); g.drawImage(VT.fogC, 0, 0, 40, 40);
    var d = g.getImageData(0, 0, 40, 40).data, n = 0; for (var i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    coverKey = k; coverV = n / 1600; return coverV;
  }
  // the players see a map, but it lies (almost) completely under fog: on the projector that is only grey mist
  function beamFogged() { return PB.stage === 'map' && !!VT.ras && fogCover() > 0.97; }
  $('#fogAllOn').addEventListener('click', function () { if (!VT.ras) return; if (getMap(VT.key).fogOn === false) setFogOn(true); fogAll(getMap(VT.key), 1); toast('Alles verdeckt. Mit „↶ Nebel“ nimmst du es zurück.'); });
  $('#fogAllOff').addEventListener('click', function () { if (!VT.ras) return; fogAll(getMap(VT.key), 0); toast('Alles aufgedeckt. Mit „↶ Nebel“ nimmst du es zurück.'); });
  $('#fogUndo').addEventListener('click', function () {
    if (!VT.ras) return; var M = getMap(VT.key); if (M.fog.length <= 1) return toast('Nichts zum Zurücknehmen'); M.fog.pop(); VT.fogC = evBuildFog(M.fog, VT.ras.w, VT.ras.h); fogChanged(M);
  });

  /* Werkzeuge */
  function setTool(t) {
    if ((t === 'reveal' || t === 'hide' || t === 'rect') && VT.ras && getMap(VT.key).fogOn === false) { setFogOn(true); toast('Nebel ist wieder an.'); }
    VT.tool = t; VT.rect = null;
    $$('#vttTools .tool').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tool === t)); });
    vcv.style.cursor = t === 'select' ? 'default' : t === 'add' ? 'copy' : 'crosshair'; draw();
  }
  $('#vttTools').addEventListener('click', function (e) { var b = e.target.closest('.tool'); if (b) setTool(b.dataset.tool); });
  (function () {
    var bar = $('#vttTools'), z = document.createElement('span');
    z.innerHTML = '<span class="sep"></span><button class="btn quiet sm" id="zOut" type="button" aria-label="Verkleinern">−</button> <button class="btn quiet sm" id="zFit" type="button">Einpassen</button> <button class="btn quiet sm" id="zIn" type="button" aria-label="Vergrößern">+</button>';
    z.style.display = 'contents'; // so the zoom buttons wrap with the others on narrow screens
    bar.appendChild(z);
    $('#zOut').addEventListener('click', function () { zoomBy(1 / 1.2); }); $('#zIn').addEventListener('click', function () { zoomBy(1.2); }); $('#zFit').addEventListener('click', function () { fitZoom(); draw(); });
  })();
  $('#vttGrid').addEventListener('change', function () { var M = getMap(VT.key); M.grid = this.checked; saveMaps(); draw(); schedulePush(); });
  $('#vttPreview').addEventListener('change', draw);
  $('#vttSend').value = ST.send;
  $('#vttSend').addEventListener('change', function () { ST.send = this.value; saveST(); $('#vttPush').hidden = ST.send !== 'manual'; if (ST.send === 'auto') pushState(); else renderBeamLine(); });
  $('#vttPush').addEventListener('click', function () { pushState(true); toast('Gesendet'); });
  $('#vttOpen').addEventListener('click', openBeamer); $('#beamerBtn').addEventListener('click', openBeamer);
  $('#vttMapSel').addEventListener('change', function () { loadVtt(this.value); });
  $$('[data-stage]').forEach(function (b) { b.addEventListener('click', function () { setStage(b.dataset.stage); }); });
  window.addEventListener('resize', function () { if (!$('#v-tisch').hidden) { fitZoom(); draw(); } });

  /* Lineal */
  function snapRuler(p) {
    if (!VT.ras.P) return p; var P = VT.ras.P;
    return { x: VT.ras.ox + (Math.floor((p.x - VT.ras.ox) / P) + 0.5) * P, y: VT.ras.oy + (Math.floor((p.y - VT.ras.oy) / P) + 0.5) * P };
  }
  function rulerSquares(R) {
    var P = VT.ras.cell, dx = Math.round(Math.abs(R.x2 - R.x1) / P * 2) / 2, dy = Math.round(Math.abs(R.y2 - R.y1) / P * 2) / 2, mx = Math.max(dx, dy), mn = Math.min(dx, dy);
    var sq = $('#ruler510').checked ? mx + Math.floor(mn / 2) : mx; return Math.round(sq * 2) / 2;
  }
  function rulerOut() {
    var el = $('#rulerOut'), R = VT.ruler; if (!R || !VT.ras) { el.textContent = '–'; return; }
    if (!VT.ras.P) { el.textContent = 'Diese Karte hat kein Raster, das Lineal kann nicht messen.'; return; }
    var sq = rulerSquares(R), ft = sq * 5, ms = sq * 1.5, mv = parseInt($('#moveSel').value, 10), sqm = Math.floor(mv / 5);
    el.innerHTML = sq + ' Felder · ' + ms.toLocaleString('de-DE') + ' m · ' + ft + ' ft<br><span class="fine">' + (sq <= sqm ? 'Reicht mit ' + sqm + ' Feldern Bewegung' : 'Zu weit für ' + sqm + ' Felder (mit Spurt ' + sqm * 2 + ')') + '</span>';
  }
  $('#ruler510').addEventListener('change', rulerOut); $('#moveSel').addEventListener('change', function () { moveInfo(); rulerOut(); });
  function moveInfo() {
    var ft = parseInt($('#moveSel').value, 10), sq = Math.floor(ft / 5);
    $('#moveOut').innerHTML = '<table class="tbl2"><tr><td>Normal</td><td><b>' + sq + '</b> Felder</td></tr><tr><td>Schwieriges Gelände, Klettern, Schwimmen, Kriechen</td><td><b>' + Math.floor(sq / 2) + '</b></td></tr><tr><td>Spurt (Dash)</td><td><b>' + sq * 2 + '</b></td></tr><tr><td>Aufstehen aus Liegend</td><td>kostet <b>' + Math.floor(sq / 2) + '</b></td></tr></table>';
  }

  /* Figuren */
  var TPL = [];
  function buildTpl() {
    TPL = HEROES.map(function (h) { return { t: 'hero', n: h.n, ch: h.n.charAt(0), label: h.n }; });
    Object.keys(MON).forEach(function (k) { TPL.push({ t: 'foe', n: MON[k].name, ch: MON[k].name.charAt(0), label: MON[k].name, mon: k }); });
    TPL.push({ t: 'ally', n: 'Bror', ch: 'B', label: 'Bror' }, { t: 'ally', n: 'Verbündete', ch: 'V', label: 'NSC' });
    TPL.push({ t: 'dm', n: 'Falle', ch: 'F', label: 'Falle', hid: true }, { t: 'dm', n: 'Truhe', ch: 'T', label: 'Truhe', hid: true }, { t: 'dm', n: 'Geheimnis', ch: '!', label: 'Geheimnis', hid: true });
  }
  function renderTokPal() {
    $('#tokPal').innerHTML = TPL.map(function (t, i) { return '<button class="tokbtn ' + t.t + '" type="button" data-tpl="' + i + '" aria-pressed="' + (VT.tpl === t) + '"><i></i>' + esc(t.label) + '</button>'; }).join('') +
      '<div style="flex:1 1 100%;display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn sm quiet" type="button" id="plHeroes">Alle Heldinnen setzen</button><button class="btn sm quiet" type="button" id="plFoes">Kampf-Gegner setzen</button></div>';
  }
  $('#tokPal').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tpl]');
    if (b) { VT.tpl = TPL[parseInt(b.dataset.tpl, 10)]; setTool('add'); renderTokPal(); return; }
    if (e.target.id === 'plHeroes') { autoPlace('hero'); }
    if (e.target.id === 'plFoes') { autoPlace('foe'); }
  });
  function cellFree(M, x, y) { return !M.tokens.some(function (t) { var s = t.s || 1; return x >= t.x && x < t.x + s && y >= t.y && y < t.y + s; }); }
  function placeToken(tpl, cx, cy) {
    if (!VT.ras) return; var M = getMap(VT.key);
    var t = { id: newId('t-'), t: tpl.t, n: tpl.n, ch: tpl.ch, x: Math.max(0, cx), y: Math.max(0, cy), s: 1, hid: !!tpl.hid, c: [] };
    if (tpl.t === 'foe') { t.num = foeNum(M, tpl.n) || undefined; }
    if (tpl.t === 'hero') { var ex = M.tokens.find(function (x) { return x.t === 'hero' && x.n === tpl.n; }); if (ex) { ex.x = t.x; ex.y = t.y; VT.sel = ex.id; saveMaps(); draw(); schedulePush(); renderTokSel(); return; } }
    M.tokens.push(t); VT.sel = t.id; saveMaps(); draw(); schedulePush(); renderTokSel();
  }
  // number for a new enemy figure from the palette: the lowest fighter of that kind still without a figure on this map, else a
  // number no fighter and no figure has yet (v5 counted the figures, so after one was removed a number came twice)
  function foeNum(M, n) {
    var onMap = {}, high = 0;
    M.tokens.forEach(function (t) { if (t.t === 'foe' && t.n === n) { onMap[t.num || 0] = 1; high = Math.max(high, t.num || 1); } });
    var free = C.list.filter(function (c) { return !c.hero && c.hp > 0 && baseOf(c.name) === n && !onMap[numOf(c.name)]; }).map(function (c) { return numOf(c.name); }).sort(function (a, b) { return a - b; });
    if (free.length) return free[0];
    C.list.forEach(function (c) { if (baseOf(c.name) === n) high = Math.max(high, numOf(c.name)); });
    return high + 1;
  }
  /* Where the adventure puts the enemies of a fight: the numbered marks of the sketches (Dorfplatz: wave 1 on the Waldpfad,
     wave 2 in the Ostgasse; Keller; Halle for the Finale). Cells per monster; more enemies (bigger group) stand next to them. */
  var SPAWN = {
    fest: { map: 'village', zweigling: [[5, 0], [6, 1], [7, 0]], wave: [[15, 4], [14, 5], [15, 6]] },
    keller: { map: 'cellar', zweigling: [[1, 1], [3, 1], [4, 2]] },
    finale: { map: 'hall', rankenhirte: [[5, 8]], zweigling: [[3, 8], [6, 8], [3, 9], [6, 9]] }
  };
  function nearFree(M, x, y, cols, rows) {
    for (var r = 0; r < Math.max(cols, rows); r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; var cx = x + dx, cy = y + dy;
      if (cx >= 0 && cy >= 0 && cx < cols && cy < rows && cellFree(M, cx, cy)) return [cx, cy];
    }
    return null;
  }
  // kind 'hero': all heroes at the bottom edge; 'foe': every enemy of the fight still standing that has no figure yet. Returns the count.
  function autoPlace(kind, quiet) {
    if (!VT.ras) return 0; var M = getMap(VT.key), cols = M.cols || Math.floor(VT.ras.w / VT.ras.cell), rows = M.rows || Math.floor(VT.ras.h / VT.ras.cell);
    var sp = kind === 'foe' && C.enc && SPAWN[C.enc] && SPAWN[C.enc].map === VT.key ? SPAWN[C.enc] : null, cursor = {};
    var list = kind === 'hero' ? HEROES.map(function (h) { return { t: 'hero', n: h.n, ch: h.n.charAt(0) }; }) : C.list.filter(function (c) { return !c.hero && c.hp > 0; }).map(function (c) { var key = c.tag === 'Welle 2' ? 'wave' : c.mon; return { t: 'foe', n: baseOf(c.name), num: numOf(c.name), ch: c.name.charAt(0), spot: sp && sp[key] ? key : null }; });
    if (kind === 'foe' && !list.length) { if (!quiet) toast('Kein Kampf mit Gegnern aktiv'); return 0; }
    var placed = 0;
    list.forEach(function (tp) {
      if (M.tokens.some(function (t) { return t.t === tp.t && t.n === tp.n && (t.num || 0) === (tp.num || 0); })) return;
      var at = null;
      if (tp.spot) { var cells = sp[tp.spot], k = cursor[tp.spot] || 0; cursor[tp.spot] = k + 1; var want = cells[Math.min(k, cells.length - 1)]; at = nearFree(M, want[0], want[1], cols, rows); }
      if (!at) {
        var ys = []; for (var y = 0; y < rows; y++) ys.push(kind === 'hero' ? rows - 1 - y : y);
        outer: for (var yi = 0; yi < ys.length; yi++) for (var d = 0; d < cols; d++) { var x = Math.floor(cols / 2) + (d % 2 ? -(d + 1) / 2 | 0 : d / 2 | 0); if (x < 0 || x >= cols) continue; if (cellFree(M, x, ys[yi])) { at = [x, ys[yi]]; break outer; } }
      }
      if (at) { M.tokens.push({ id: newId('t-'), t: tp.t, n: tp.n, num: tp.num || undefined, ch: tp.ch, x: at[0], y: at[1], s: 1, hid: false, c: [] }); placed++; }
    });
    saveMaps(); draw(); schedulePush(); if (!quiet) toast(placed + ' Figuren gesetzt');
    return placed;
  }
  function renderTokSel() {
    var M = VT.key && getMap(VT.key), t = M && M.tokens.find(function (x) { return x.id === VT.sel; }), el = $('#tokSel');
    if (!t) { el.innerHTML = '<p class="fine">Figur anklicken, um sie zu ändern. Ziehen verschiebt sie auf das nächste Feld.</p>'; return; }
    el.innerHTML = '<div class="verdict"><b>' + esc(t.n) + (t.num ? ' ' + t.num : '') + '</b>' +
      '<div class="fieldrow mt"><label class="check" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="tkHid"' + (t.hid ? ' checked' : '') + '> <span>Versteckt (nur du siehst sie)</span></label></div>' +
      '<div class="fieldrow mt"><label class="field">Größe<select id="tkSize"><option value="1"' + (t.s === 1 || !t.s ? ' selected' : '') + '>Mittel (1 Feld)</option><option value="2"' + (t.s === 2 ? ' selected' : '') + '>Groß (2×2)</option><option value="3"' + (t.s === 3 ? ' selected' : '') + '>Riesig (3×3)</option></select></label></div>' +
      '<div class="chips mt">' + COND.map(function (k) { return '<button class="chip" type="button" data-tc="' + k + '" aria-pressed="' + ((t.c || []).indexOf(k) >= 0) + '">' + k + '</button>'; }).join('') + '</div>' +
      '<div class="row mt"><button class="btn sm danger" id="tkDel" type="button">Entfernen</button></div></div>';
  }
  $('#tokSel').addEventListener('click', function (e) {
    var M = getMap(VT.key), t = M.tokens.find(function (x) { return x.id === VT.sel; }); if (!t) return;
    var c = e.target.closest('[data-tc]');
    if (c) { var k = c.dataset.tc, i = (t.c = t.c || []).indexOf(k); if (i >= 0) t.c.splice(i, 1); else t.c.push(k); saveMaps(); renderTokSel(); draw(); schedulePush(); return; }
    if (e.target.id === 'tkDel') {
      var b = e.target; if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Wirklich? Nochmal tippen'; setTimeout(function () { if (b.isConnected) { b.dataset.armed = '0'; b.textContent = 'Entfernen'; } }, 3000); return; }
      M.tokens = M.tokens.filter(function (x) { return x.id !== t.id; }); VT.sel = null; saveMaps(); renderTokSel(); draw(); schedulePush();
    }
  });
  $('#tokSel').addEventListener('change', function (e) {
    var M = getMap(VT.key), t = M.tokens.find(function (x) { return x.id === VT.sel; }); if (!t) return;
    if (e.target.id === 'tkHid') t.hid = e.target.checked; if (e.target.id === 'tkSize') t.s = parseInt(e.target.value, 10);
    saveMaps(); draw(); schedulePush();
  });

  /* Kopfzeile des Spieltischs */
  function vttInfo() {
    var el = $('#vttInfo'); if (!VT.ras) { el.textContent = ''; return; }
    var M = getMap(VT.key), r = VT.ras, s = Math.min(1920 / r.w, 1080 / r.h);
    el.textContent = (M.name || VT.key) + ' · Bild ' + r.w + ' × ' + r.h + ' px' + (r.P ? ' · ' + M.cols + ' × ' + M.rows + ' Felder · ' + Math.round(r.P) + ' px pro Feld · am Beamer ' + Math.round(r.P * s) + ' px pro Feld' : ' · ohne Raster') + '. Strg + Mausrad zoomt.';
    $('#vttEyebrow').textContent = '1 Feld = 1,5 m = 5 ft';
  }
  function renderVttUi() {
    var cf = sceneCfg(cur), sel = $('#vttMapSel');
    var keys = cf.maps.slice(); if (VT.key && keys.indexOf(VT.key) < 0) keys.unshift(VT.key); // the map that is really shown is always selectable
    var rest = mapKeys().filter(function (k) { return keys.indexOf(k) < 0; }); // every other map too, also uploaded ones not yet given to a scene
    var opt = function (k) { return '<option value="' + k + '"' + (k === VT.key ? ' selected' : '') + '>' + esc(getMap(k).name || k) + '</option>'; };
    sel.innerHTML = '<optgroup label="Diese Szene">' + keys.map(opt).join('') + '</optgroup>' + (rest.length ? '<optgroup label="Alle Karten">' + rest.map(opt).join('') + '</optgroup>' : '');
    $('#vttPush').hidden = ST.send !== 'manual';
    vttInfo(); renderTokPal(); renderTokSel(); moveInfo();
    $$('[data-stage]').forEach(function (b) { b.classList.toggle('quiet', b.dataset.stage !== PB.stage); });
    renderBeamLine();
  }
  // Kampf-Änderungen wirken auf tote Figuren und die Beamer-Leiste
  function vttCombatChanged() { if (VT.ras) draw(); schedulePush(); }
