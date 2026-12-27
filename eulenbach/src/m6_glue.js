
  /* ============================================================
     2.0: Szenenleiste, Sound-Ansicht, Vorbereiten, Export, Tasten
     ============================================================ */
  var DEF_EV = { flicker: 'syn:hiss', out: 'syn:thud', wave: 'syn:crack', down: 'syn:thud', nat20: 'syn:fanfare' };
  var EV_LABEL = { fight: 'Kampf beginnt', end: 'Kampf endet', flicker: 'Laterne flackert', out: 'Laterne erlischt', wave: 'Welle 2 kommt', down: 'Heldin fällt auf 0 TP', nat20: 'Natürliche 20' };
  function fireEv(name) { var id = ST.evsnd[name] !== undefined ? ST.evsnd[name] : DEF_EV[name]; if (id && AU.ctx && AU.ctx.state === 'running') playFx(id); }
  var prevC = null;
  EV.combatChanged = function () {
    var down = C.list.filter(function (c) { return c.hero && c.hp <= 0; }).length;
    var downN = C.list.filter(function (c) { return c.hero && c.hp <= 0; }).map(cName);
    var s = { active: C.active, out: C.lantern ? C.lantern.out : 0, max: C.lantern ? C.lantern.max : 0, down: down, downN: downN, waveDone: C.waveDone, enc: C.enc, round: C.round, prompt: C.prompt };
    if (prevC && BOOTED) { // event sounds, and the same moments in the Logbuch (Notizen)
      if (!prevC.active && s.active) { fireEv('fight'); logEv('Kampf beginnt' + (ENC[C.enc] ? ': ' + ENC[C.enc].name : '')); }
      if (prevC.active && !s.active) { fireEv('end'); logEv('Kampf vorbei' + (prevC.round ? ' nach ' + prevC.round + (prevC.round === 1 ? ' Runde' : ' Runden') : '')); }
      if (C.lantern && prevC.enc === s.enc && s.out > prevC.out) { fireEv(s.out >= s.max ? 'out' : 'flicker'); logEv(s.out >= s.max ? 'Die Laterne erlischt' : 'Die Laterne flackert (' + s.out + ' von ' + s.max + ' Flammen aus)'); }
      if (s.down > prevC.down) { fireEv('down'); logEv(downN.filter(function (n) { return prevC.downN.indexOf(n) < 0; }).join(', ') + ' auf 0 TP'); }
      if (prevC.active && s.active && !prevC.waveDone && s.waveDone && prevC.enc === s.enc) { fireEv('wave'); logEv('Welle 2 kommt'); wavePlace(); }
      // the wave is due: say so wherever the DM is (the banner is only in the Kampf tab, the DM may be at the Spieltisch)
      if (s.active && s.prompt === 'wave' && prevC.prompt !== 'wave' && ENC[C.enc] && ENC[C.enc].wave) toast('Runde ' + C.round + ': Welle 2 ist fällig (' + ENC[C.enc].wave.text.replace(/^Welle 2:\s*/, '') + '). Im Kampf auf „Hinzufügen“ tippen.');
      if (prevC.active !== s.active && AU.ctx) applyScenePlan(cur, s.active);
    }
    prevC = s;
    if (BOOTED) vttCombatChanged();
  };
  // the second wave stands on the map at once when this fight is played with figures (at the Ostgasse on the Dorfplatz)
  function wavePlace() {
    var e = ENC[C.enc], what = e && e.wave ? e.wave.text.replace(/^Welle 2:\s*/, '') : '';
    var M = VT.ras && getMap(VT.key), played = M && M.tokens.some(function (t) { return t.t === 'foe' && tokFighters(t).length; });
    if (!played) { toast('Welle 2 ist da: ' + what + '. Am Spieltisch setzt „Kampf-Gegner setzen“ die Figuren.'); return; }
    var n = autoPlace('foe', true);
    toast('Welle 2 ist da: ' + what + '. ' + (n ? 'Sie stehen schon auf der Karte.' : ''));
  }
  EV.dice = function (total, det, cls) {
    curDice = { id: SID + ':' + (++diceSeq), t: Date.now(), total: total, det: det, cls: cls || '' };
    if (cls === 'crit') { fireEv('nat20'); if (BOOTED) logEv('Natürliche 20'); } else if (cls === 'fail' && BOOTED) logEv('Natürliche 1');
    if (ST.diceShow && BOOTED) pushState();
  };

  /* ----- Szenenleiste ----- */
  function mapNames(cf) { return cf.maps.map(function (k) { return getMap(k).name || k; }).join(', ') || '–'; }
  function renderSceneBars() {
    scenes.forEach(function (sc, i) {
      var bar = sc.querySelector('.scenebar'); if (!bar) { bar = document.createElement('div'); bar.className = 'scenebar'; var hd = sc.querySelector('.scene-head'); hd.parentNode.insertBefore(bar, hd.nextSibling); }
      var cf = sceneCfg(i);
      // several maps: chips to switch the map that is shown (also at the beamer)
      var mp = cf.maps.length > 1 ? cf.maps.map(function (k) { return '<button class="chip" type="button" data-scmapk="' + k + '" aria-pressed="' + (k === VT.key) + '">' + esc(getMap(k).name || k) + '</button>'; }).join(' ') : esc(mapNames(cf));
      var runNote = RUN != null && RUN !== i ? '<p class="fine runnote">Ton und Beamer gehören noch zur Szene „' + esc(scenes[RUN].dataset.short) + '“. „Szene starten“ stellt hierher um.</p>' : '';
      bar.innerHTML = runNote + '<button class="btn" type="button" data-start="' + i + '">Szene starten</button><div class="meta"><span><b>Karte</b>' + mp + '</span><span><b>Bild</b>' + (cf.mood ? esc((libMeta(cf.mood) || {}).name || '?') : 'keins') + '</span><span><b>Ton</b>' + esc(soundName(cf.music)) + '</span></div>' +
        '<button class="btn quiet sm" type="button" data-show="map">Karte zeigen</button><button class="btn quiet sm" type="button" data-show="mood">Bild zeigen</button><div class="beamline" data-beamline="scene"></div>';
    });
    renderBeamLine();
  }

  /* ----- What the beamer shows: under the current scene (with a small picture) and on the Spieltisch -----
     A map that lies completely under fog is only grey mist on the projector (first evening with the group), so that case is
     named and can be lifted with one tap. */
  var STAGE_NAME = { map: 'Karte', mood: 'Stimmungsbild', title: 'Titelbild', pause: 'Pause', intro: 'Einführung', handout: 'Handout' };
  var beamQ = 0;
  function renderBeamLine() { if (!beamQ) beamQ = requestAnimationFrame(function () { beamQ = 0; drawBeamLine(); }); }
  function drawBeamLine() {
    if (!BOOTED) return;
    var st = PB.stage, M = VT.key ? getMap(VT.key) : null, fogged = beamFogged(), what = STAGE_NAME[st] || st;
    if (st === 'map' && M) what += ' · ' + (M.name || VT.key) + (M.fogOn === false ? ' · ohne Nebel' : '');
    if (st === 'handout' && PB.handout) what += ' · ' + PB.handout.title;
    if (st === 'intro') { var it = introState(); what = deck === 'fb' ? 'Feedback-Runde' : 'Einführung'; if (it) what += ' · Folie ' + (it.i + 1) + ' von ' + it.n; }
    var txt = '<div class="bl-txt"><b>Am Beamer</b>' + esc(what) + (pwAlive() ? '' : ' · Beamer ist noch zu') + '</div>' +
      (ST.send === 'manual' ? '<div class="verdict warn bl-warn">Senden steht auf „von Hand“: der Beamer zeigt erst nach „An Beamer senden“, was du änderst.<div class="row mt"><button class="btn sm" type="button" data-bl="auto">Wieder automatisch</button></div></div>' : '');
    $$('[data-scmapk]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.scmapk === VT.key)); });
    var here = { scene: scenes[cur] && scenes[cur].querySelector('[data-beamline="scene"]'), tisch: $('[data-beamline="tisch"]') };
    $$('[data-beamline]').forEach(function (el) { if (el !== here.scene && el !== here.tisch) el.innerHTML = ''; });
    Object.keys(here).forEach(function (k) {
      var el = here[k]; if (!el) return;
      el.innerHTML = (k === 'scene' ? '<canvas class="bl-thumb" width="192" height="108" role="img" aria-label="So sieht es gerade am Beamer aus"></canvas>' : '') + txt +
        (fogged ? '<div class="verdict warn bl-warn">Die Karte liegt noch ganz im Nebel. Am Beamer ist nur grauer Dunst zu sehen.<div class="row mt"><button class="btn sm" type="button" data-bl="reveal">Alles aufdecken</button><button class="btn sm quiet" type="button" data-bl="fogoff">Nebel aus</button>' +
          (k === 'scene' ? '<button class="btn sm quiet" type="button" data-bl="tisch">Am Spieltisch aufdecken</button>' : '') + '</div></div>' : '');
      var cv = el.querySelector('canvas'); if (cv) drawBeamThumb(cv);
    });
  }
  // the players' view in small: map, figures the players may see, fog in the grey of the projector mist
  function drawBeamThumb(cv) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.fillStyle = '#060403'; g.fillRect(0, 0, W, H);
    if (PB.stage === 'map' && VT.ras) {
      var M = getMap(VT.key), r = VT.ras, s = Math.min(W / r.w, H / r.h), fog = null;
      if (M.fogOn !== false && VT.fogC) {
        fog = document.createElement('canvas'); fog.width = Math.max(1, Math.round(r.w * s)); fog.height = Math.max(1, Math.round(r.h * s));
        var f = fog.getContext('2d'); f.drawImage(VT.fogC, 0, 0, fog.width, fog.height); f.globalCompositeOperation = 'source-in'; f.fillStyle = '#3b4035'; f.fillRect(0, 0, fog.width, fog.height);
      }
      var MM = modelFor(M, true); MM.pings = [];
      evDrawMap(g, MM, { base: r.base, fog: fog, dm: null }, { dm: false, scale: s, tx: (W - r.w * s) / 2, ty: (H - r.h * s) / 2, fogAlpha: 1, now: Date.now() });
      return;
    }
    g.fillStyle = '#e8c76a'; g.font = '700 16px Cinzel, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText((STAGE_NAME[PB.stage] || '').toUpperCase(), W / 2, H / 2);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bl]'); if (!b || !VT.ras) return;
    var M = getMap(VT.key);
    if (b.dataset.bl === 'reveal') { fogAll(M, 0); toast('Alles aufgedeckt. Am Spieltisch nimmst du es mit „↶ Nebel“ zurück.'); }
    else if (b.dataset.bl === 'fogoff') { setFogOn(false); toast('Nebel aus: die Kinder sehen die ganze Karte. Am Spieltisch („Nebel“) schaltest du ihn wieder ein.'); }
    else if (b.dataset.bl === 'auto') { ST.send = 'auto'; saveST(); $('#vttSend').value = 'auto'; $('#vttPush').hidden = true; pushState(); toast('Der Beamer folgt wieder jeder Änderung.'); }
    else if (b.dataset.bl === 'tisch') { showView('tisch'); setTool('reveal'); toast('Mit dem Pinsel über die Karte malen deckt auf. „Raum“ deckt ein Rechteck auf.'); }
  });
  $('#scenes').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.scmapk) { loadVtt(b.dataset.scmapk); return; }
    if (b.dataset.start != null && b.closest('.scenebar')) { auResume(); startScene(parseInt(b.dataset.start, 10)); }
    else if (b.dataset.show && b.closest('.scenebar')) { if (!pwAlive()) openBeamer(); loadSceneMap(cur).then(function () { setStage(b.dataset.show); }); }
    else if (b.classList.contains('ho-btn')) {
      var ho = b.closest('.handout'), on = PB.stage === 'handout' && PB.handout && PB.handout.src === ho.dataset.ho;
      if (on) { PB.handout = null; setStage(ST.stage === 'handout' ? 'map' : ST.stage); b.textContent = 'Auf Beamer zeigen'; return; }
      if (!pwAlive()) openBeamer();
      var p = ho.querySelector('p');
      PB.handout = { src: ho.dataset.ho, title: ho.querySelector('.eyebrow').textContent.replace(/^Handout\s*·\s*/, ''), html: p ? p.innerHTML : '', text: p ? p.textContent : '' };
      setStage('handout'); b.textContent = 'Zurück zur Karte';
    }
  });
  $$('#scenes .handout').forEach(function (h, i) { h.dataset.ho = 'h' + i; var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm ho-btn'; b.textContent = 'Auf Beamer zeigen'; h.appendChild(b); });
  // first: the scene starts with its first map; otherwise any map of the scene that is already shown stays
  function loadSceneMap(i, first) { var cf = sceneCfg(i); if (!cf.maps.length) return Promise.resolve(); if (VT.ras && (first ? VT.key === cf.maps[0] : cf.maps.indexOf(VT.key) >= 0)) return Promise.resolve(); return loadVtt(cf.maps[0]); }
  /* The scene whose sound, map and beamer run now (only in memory: after a reload nothing runs until "Szene starten").
     "Weiter" from that scene starts the next one (second evening: "Weiter" only turned the page and the music never came);
     the stepper and "Zurück" only show a scene. */
  var RUN = null;
  $('#nextScene').addEventListener('click', function () { if (RUN != null && RUN === cur - 1) { auResume(); startScene(cur); } }); // v5 has already turned the page
  function startScene(i) {
    RUN = i;
    showScene(i, true); logEv('Szene gestartet: ' + scenes[i].querySelector('.scene-head h3').textContent);
    renderSceneBars();
    // the cards for before the game (Probelauf, Einführung) fold away once the game runs
    ['#checkCtl', '#introCtl'].forEach(function (s) { var d = $(s); if (d && d.open) d.open = false; });
    var cf = sceneCfg(i);
    applyScenePlan(i, C.active);
    loadSceneMap(i, true).then(function () {
      var st = cf.stage || (cf.mood ? 'mood' : (cf.maps.length ? 'map' : 'title'));
      PB.handout = null; $$('.ho-btn').forEach(function (b) { b.textContent = 'Auf Beamer zeigen'; });
      setStage(st, true); renderVttUi(); renderFxBar();
      var fogNote = beamFogged() ? ' Die Karte liegt noch ganz im Nebel: unter der Szene „Alles aufdecken“.' : '';
      if (!pwAlive()) toast('Szene gestartet. Der Beamer ist noch nicht verbunden (Knopf oben).'); else toast('Szene gestartet: Ton und Beamer sind umgestellt.' + fogNote);
    });
  }

  /* ----- Karten tab: put a sketch on the beamer directly ----- */
  function showMapOnBeamer(key) { if (!pwAlive()) openBeamer(); loadVtt(key).then(function () { setStage('map'); if (!beamFogged()) toast('Am Beamer: ' + (getMap(key).name || key)); }); }
  [['mc-village', [['village', 'Am Beamer zeigen']]], ['mc-hall', [['hall', 'Am Beamer zeigen']]], ['mc-cellar', [['cellar', 'Keller am Beamer'], ['tower', 'Turmstube am Beamer']]], ['mc-region', [['region', 'Am Beamer zeigen']]]].forEach(function (r) {
    var hd = $('#' + r[0] + ' header'); if (!hd) return;
    var row = document.createElement('div'); row.className = 'row mapbeam';
    r[1].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.dataset.mapBeam = x[0]; b.textContent = x[1]; row.appendChild(b); });
    hd.parentNode.insertBefore(row, hd.nextSibling);
  });
  $('#v-karten').addEventListener('click', function (e) { var b = e.target.closest('[data-map-beam]'); if (b) showMapOnBeamer(b.dataset.mapBeam); });

  /* ----- Effekt-Leiste ----- */
  function fxIds() { return sceneCfg(cur).fx; }
  function renderFxBar() {
    var ids = fxIds();
    $('#fxBar').innerHTML = ids.slice(0, 9).map(function (id, i) { return '<button class="slot' + (id ? '' : ' empty') + '" type="button" data-fx="' + i + '" title="' + esc(soundName(id)) + '"><kbd>' + (i + 1) + '</kbd>' + esc(soundName(id)) + '</button>'; }).join('');
  }
  $('#fxBar').addEventListener('click', function (e) { var b = e.target.closest('[data-fx]'); if (b) playFx(fxIds()[parseInt(b.dataset.fx, 10)], b); });
  $('#audioOn').addEventListener('click', auResume);
  $('#fxToggle').addEventListener('click', function () { var o = $('#sndbar').classList.toggle('open'); this.setAttribute('aria-expanded', String(o)); });
  $('#panicBtn').addEventListener('click', panic); $('#panicBtn2').addEventListener('click', panic);
  var duckT; $('#duckBtn').addEventListener('click', function () { auResume(); var on = !AU.ducked; duck(on); clearTimeout(duckT); if (on) duckT = setTimeout(function () { duck(false); }, 180000); });
  function setVolUi() { $('#masterVol').value = ST.vol; $('#muteBtn').setAttribute('aria-pressed', String(ST.mute)); $('#muteBtn').style.opacity = ST.mute ? .55 : 1; }
  $('#masterVol').addEventListener('input', function () { ST.vol = parseInt(this.value, 10); ST.mute = false; saveST(); setVolUi(); auResume(); setMaster(); });
  $('#muteBtn').addEventListener('click', function () { ST.mute = !ST.mute; saveST(); setVolUi(); setMaster(); });
  document.addEventListener('pointerdown', function () {
    if (AU.ctx && AU.ctx.state !== 'running') auResume();
    var h = AU.music.h; if (h && h.el && h.el.paused && !h.el.error) h.el.play().catch(function () {}); // a piece the browser did not let start
  }, { once: false });

  /* ----- Sound-Ansicht ----- */
  function optsFor(kind, sel) {
    var syn = Object.keys(SYN_NAMES).filter(function (k) { return kind === 'music' ? k.indexOf('syn:pad') === 0 : kind === 'atmo' ? ['syn:wind', 'syn:fire', 'syn:rain', 'syn:hum', 'syn:drops'].indexOf(k) >= 0 : ['syn:hit', 'syn:door', 'syn:bell', 'syn:thunder', 'syn:sparkle', 'syn:crack', 'syn:hiss', 'syn:thud', 'syn:fanfare'].indexOf(k) >= 0; });
    var lib = LIB.filter(function (x) { return x.kind === kind; }).map(function (x) { return x.id; });
    var ids = [''].concat(lib, syn);
    return ids.map(function (id) { return '<option value="' + esc(id) + '"' + (id === (sel || '') ? ' selected' : '') + '>' + esc(id ? (id.indexOf('syn:') === 0 ? '✦ ' : '') + soundName(id) : '– keine –') + '</option>'; }).join('');
  }
  function renderSoundView() {
    if ($('#v-sound').hidden) return;
    var cf = sceneCfg(cur), nm = scenes[cur].dataset.short;
    $('#chMusic').innerHTML = '<p class="fine">Für die Szene <b>' + esc(nm) + '</b>. Änderungen gelten sofort und werden für die Szene gemerkt.</p>' +
      '<label class="field">Musik (Überblendung 3 s)<select data-snd="music">' + optsFor('music', cf.music) + '</select></label>' +
      '<label class="field">Kampfmusik (läuft während eines Kampfes)<select data-snd="comb">' + optsFor('music', cf.comb) + '</select></label>' +
      '<label class="field">Lautstärke Musik (alle Szenen) <span id="mvolOut">' + Math.round((ST.mvol == null ? 1 : ST.mvol) * 100) + ' %</span><input type="range" id="mvol" min="0" max="150" step="5" value="' + Math.round((ST.mvol == null ? 1 : ST.mvol) * 100) + '"></label>' +
      '<p class="fine">Eingebaute Musik: Kevin MacLeod (incompetech.com), Lizenz Creative Commons BY 4.0. Atmosphäre und Effekte: Aufnahmen von freesound.org (CC0). Eigene Stücke legst du unten in der Bibliothek ab.</p>';
    var h = ''; for (var i = 0; i < 3; i++) { var id = cf.atmo[i] || ''; h += '<div class="chrow"><label class="field">Spur ' + (i + 1) + '<select data-snd="atmo" data-i="' + i + '">' + optsFor('atmo', id) + '</select></label><label class="field">Lautstärke<input type="range" data-vol="' + esc(id) + '" min="0" max="100" value="' + Math.round((ST.avol[id] == null ? 0.6 : ST.avol[id]) * 100) + '"' + (id ? '' : ' disabled') + '></label></div>'; }
    $('#chAtmo').innerHTML = h;
    var mus = LIB.filter(function (x) { return x.kind === 'music'; });
    $('#chMood').innerHTML = '<p class="fine">Gilt in allen Szenen. Lege eigene Stücke in der Bibliothek ab; heißt eine Datei zum Beispiel „kampf“, „dorf“ oder „nacht“, wird sie beim Hinzufügen selbst zugeordnet.</p>' +
      MOOD_IDS.map(function (id) { var nm = SYN_NAMES[id].split(' · '), sel = ST.moodMusic[id] || ''; return '<label class="field">' + esc(nm[0]) + '<select data-mood="' + id + '"><option value="">✦ Eingebaut: ' + esc(nm[1]) + '</option>' + mus.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>'; }).join('');
    $('#fxGrid').innerHTML = cf.fx.slice(0, 9).map(function (id, i) { return '<div style="display:grid;gap:4px;width:150px"><button class="slot" style="width:100%" type="button" data-fx="' + i + '"><kbd>' + (i + 1) + '</kbd>' + esc(soundName(id)) + '</button><select data-snd="fx" data-i="' + i + '" aria-label="Taste ' + (i + 1) + '">' + optsFor('fx', id) + '</select></div>'; }).join('');
    $('#libList').innerHTML = LIB.filter(function (x) { return x.kind === 'music' || x.kind === 'atmo' || x.kind === 'fx'; }).map(function (x) { return '<li><span class="nm">' + esc(x.name) + '<small>' + ({ music: 'Musik', atmo: 'Atmosphäre', fx: 'Effekt' }[x.kind]) + ' · ' + (x.size / 1048576).toFixed(1) + ' MB</small></span><span class="row"><button class="btn quiet sm" type="button" data-lib-play="' + x.id + '" data-kind="' + x.kind + '">Probehören</button><button class="btn danger sm" type="button" data-lib-del="' + x.id + '">Löschen</button></span></li>'; }).join('') || '<li class="fine">Noch keine eigenen Töne. Die mit ✦ markierten Klänge sind eingebaut.</li>';
    var fxOpts = function (sel) { return '<option value="">– kein Ton –</option>' + optsFor('fx', sel).replace('<option value="">– keine –</option>', ''); };
    $('#evSounds').innerHTML = Object.keys(EV_LABEL).map(function (k) { var cur2 = ST.evsnd[k] !== undefined ? ST.evsnd[k] : (DEF_EV[k] || ''); return '<label class="field">' + EV_LABEL[k] + '<select data-ev="' + k + '">' + optsFor('fx', cur2) + '</select></label>'; }).join('');
  }
  var probe = null;
  $('#v-sound').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fx != null) { auResume(); return playFx(fxIds()[parseInt(b.dataset.fx, 10)], b); }
    if (b.dataset.libPlay) {
      auResume(); if (b.dataset.kind === 'fx') return playFx(b.dataset.libPlay);
      var was = $('#libList [data-on="1"]'); if (probe) { probe.pause(); probe = null; } if (was) { was.dataset.on = ''; was.textContent = 'Probehören'; if (was === b) return; }
      getUrl(b.dataset.libPlay).then(function (u) { if (!u) return; var pr = probe = new Audio(u); pr.volume = ST.mute ? 0 : Math.min(1, ST.vol / 100); pr.onended = function () { b.dataset.on = ''; b.textContent = 'Probehören'; }; pr.play(); b.dataset.on = '1'; b.textContent = 'Stopp'; });
    }
    if (b.dataset.libDel) {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Sicher?'; setTimeout(function () { if (b.isConnected) { b.dataset.armed = '0'; b.textContent = 'Löschen'; } }, 3000); return; }
      var id = b.dataset.libDel; Object.keys(ST.moodMusic).forEach(function (k) { if (ST.moodMusic[k] === id) delete ST.moodMusic[k]; }); removeMedia(id).then(function () { Object.keys(ST.scenes).forEach(function (k) { var o = ST.scenes[k]; if (o.music === id) o.music = null; if (o.comb === id) o.comb = null; if (o.atmo) o.atmo = o.atmo.map(function (x) { return x === id ? '' : x; }); if (o.fx) o.fx = o.fx.map(function (x) { return x === id ? '' : x; }); }); saveST(); delete fxBuf[id]; if (AU.music.id === id) playMusic(null, 1); if (AU.atmo[id]) setAtmo(Object.keys(AU.atmo).filter(function (k) { return k !== id; }), 1); renderSoundView(); renderFxBar(); renderSceneBars(); });
    }
  });
  $('#v-sound').addEventListener('input', function (e) { if (e.target.id === 'mvol') { setMusicVol(e.target.value / 100); $('#mvolOut').textContent = e.target.value + ' %'; } });
  $('#v-sound').addEventListener('change', function (e) {
    if (e.target.id === 'mvol') return;
    var t = e.target, cf = sceneCfg(cur);
    if (t.dataset.vol != null && t.dataset.vol !== '') return setAtmoVol(t.dataset.vol, t.value / 100);
    if (t.dataset.ev) { ST.evsnd[t.dataset.ev] = t.value; saveST(); return; }
    if (t.dataset.mood) { var mid = t.dataset.mood; if (t.value) ST.moodMusic[mid] = t.value; else delete ST.moodMusic[mid]; saveST(); auResume(); if (AU.music.id === mid) playMusic(mid, 2, true); else renderNow(); renderSceneBars(); return; }
    var k = t.dataset.snd; if (!k) return; auResume();
    if (k === 'music') { setSceneCfg(cur, { music: t.value || null }); if (!C.active) playMusic(t.value || null, 3); }
    else if (k === 'comb') { setSceneCfg(cur, { comb: t.value || null }); if (C.active) playMusic(t.value || null, 3); }
    else if (k === 'atmo') { var a = cf.atmo.slice(); while (a.length < 3) a.push(''); a[parseInt(t.dataset.i, 10)] = t.value; setSceneCfg(cur, { atmo: a }); setAtmo(a); }
    else if (k === 'fx') { var f = cf.fx.slice(); f[parseInt(t.dataset.i, 10)] = t.value; setSceneCfg(cur, { fx: f }); renderFxBar(); }
    renderSoundView(); renderSceneBars();
  });
  var MOOD_IDS = ['syn:pad-day', 'syn:pad-night', 'syn:pad-wonder', 'syn:pad-tension', 'syn:pad-fight'];
  // music files whose name says the mood go to that mood (only where no own piece is set yet); fight before the others
  var MOOD_WORDS = [['syn:pad-fight', /kampf|fight|battle|combat|schlacht|boss|action/i], ['syn:pad-tension', /unheim|spann|tension|creepy|eerie|dark|dunkel|suspense|grusel|horror/i],
    ['syn:pad-wonder', /staun|wonder|magic|magie|zauber|wunder|fairy|feen|enchant/i], ['syn:pad-night', /nacht|night|myster|geheim|goblin|sneak|schleich/i], ['syn:pad-day', /dorf|village|tavern|fest|markt|market|town|stadt|inn|gasthaus/i]];
  function autoMood(ids) {
    var done = [];
    ids.forEach(function (id) { var m = libMeta(id); if (!m) return; for (var i = 0; i < MOOD_WORDS.length; i++) { var w = MOOD_WORDS[i]; if (w[1].test(m.name)) { if (!ST.moodMusic[w[0]]) { ST.moodMusic[w[0]] = id; done.push(SYN_NAMES[w[0]].split(' · ')[0] + ': ' + m.name); } break; } } });
    if (done.length) saveST(); return done;
  }
  function takeFiles(files, kind) {
    var list = Array.prototype.slice.call(files).filter(function (f) { return /^audio\//.test(f.type) || /\.(mp3|ogg|wav|m4a|flac|opus)$/i.test(f.name); });
    if (!list.length) return toast('Das waren keine Tondateien');
    Promise.all(list.map(function (f) { return addMedia(kind, f); })).then(function (ids) {
      var auto = kind === 'music' ? autoMood(ids) : [];
      toast(list.length + ' Datei(en) hinzugefügt' + (auto.length ? '. Zugeordnet: ' + auto.join(', ') : ''));
      renderSoundView(); renderSceneBars(); renderNow();
    }).catch(function (er) { toast('Speichern ging nicht: ' + er.message); });
  }
  // a dropped folder arrives as one entry: walk it (and its subfolders) for the files
  function filesFromDrop(dt) {
    var ents = Array.prototype.slice.call(dt.items || []).map(function (it) { return it.webkitGetAsEntry && it.webkitGetAsEntry(); }).filter(Boolean);
    if (!ents.some(function (en) { return en.isDirectory; })) return Promise.resolve(Array.prototype.slice.call(dt.files));
    var out = [];
    function walk(en) {
      if (en.isFile) return new Promise(function (res) { en.file(function (f) { out.push(f); res(); }, function () { res(); }); });
      if (!en.isDirectory) return Promise.resolve();
      var rd = en.createReader(), all = [];
      return new Promise(function (res) { (function more() { rd.readEntries(function (es) { if (!es.length) { Promise.all(all.map(walk)).then(res); return; } all = all.concat(es); more(); }, function () { res(); }); })(); });
    }
    return Promise.all(ents.map(walk)).then(function () { return out; });
  }
  $('#sndFile').addEventListener('change', function () { takeFiles(this.files, $('#sndKind').value); this.value = ''; });
  $('#sndDir').addEventListener('change', function () { takeFiles(this.files, $('#sndKind').value); this.value = ''; });
  // the zone is a <label>: a click already opens the dialog (a second click() opened it twice)
  $('#dropZone').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#sndFile').click(); } });
  // a file dropped beside the zone must not make the browser leave the page
  ['dragover', 'drop'].forEach(function (n) { document.addEventListener(n, function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); }); });
  ['dragover', 'dragenter'].forEach(function (n) { $('#dropZone').addEventListener(n, function (e) { e.preventDefault(); this.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { $('#dropZone').addEventListener(n, function (e) { e.preventDefault(); this.classList.remove('over'); if (n === 'drop') { var kind = $('#sndKind').value; filesFromDrop(e.dataTransfer).then(function (fs) { takeFiles(fs, kind); }); } }); });

  /* ----- Vorbereiten: Karten, Bilder, Maße ----- */
  function mapKeys() { return Object.keys(BUILTIN).concat(ST.custom || []); }
  function dimsOf(key) {
    var M = getMap(key); if (M.img) { var m = libMeta(M.img); return m ? { w: m.w, h: m.h } : null; }
    var B = BUILTIN[key]; if (!B) return null; var k = B.cols ? P_IDEAL / B.cs : 2.4; return { w: Math.round(B.crop[2] * k), h: Math.round(B.crop[3] * k) };
  }
  function verdict(w, h, cols, rows, Pfix) {
    if (!cols) return { cls: '', msg: 'Ohne Raster. Ideal 2560 × 1440 px (16:9). Am Beamer wird das Bild eingepasst.', P: 0 };
    var P = Pfix || w / cols, rr = Math.max(1, Math.round(h / P)), rows2 = rows || rr, rec = Math.max(P_IDEAL, Math.ceil(1080 / rows2)), s = Math.min(1920 / w, 1080 / h), bpx = Math.round(P * s);
    var cls = P >= 140 ? 'ok' : P >= 100 ? '' : 'warn', q = P >= 140 ? 'sehr scharf' : P >= 100 ? 'gut genug' : 'zu klein, wird unscharf';
    return { cls: cls, P: P, msg: Math.round(P) + ' px pro Feld (' + q + '). Am Beamer ' + bpx + ' px pro Feld. Ideal für ' + cols + ' × ' + rows2 + ' Felder: ' + cols * rec + ' × ' + rows2 * rec + ' px (mindestens ' + cols * P_MIN + ' × ' + rows2 * P_MIN + ').' };
  }
  var P_MIN = 100;
  function mapCard(key) {
    var M = getMap(key), d = dimsOf(key) || { w: 0, h: 0 }, v = verdict(d.w, d.h, M.cols, M.rows, (!M.img && BUILTIN[key] && BUILTIN[key].cols) ? P_IDEAL : (M.P || 0)), custom = !BUILTIN[key], hasImg = !!M.img;
    return '<div class="prepscene" data-map="' + key + '"><div class="row"><img class="thumb" data-thumb="' + key + '" alt=""><div style="flex:1 1 220px;min-width:0"><h4>' + esc(M.name || key) + '</h4><div class="fine">' + (d.w ? d.w + ' × ' + d.h + ' px' : '') + (hasImg ? ' · eigenes Bild' : ' · mitgelieferte Skizze') + '</div></div>' +
      '<label class="btn sm quiet" style="cursor:pointer">' + (hasImg ? 'Bild ersetzen' : 'Eigene Karte laden') + '<input type="file" accept="image/png,image/jpeg,image/webp" data-up-map="' + key + '" hidden></label>' +
      (hasImg && !custom ? '<button class="btn sm quiet" type="button" data-map-reset="' + key + '">Zurück zur Skizze</button>' : '') + (custom ? '<button class="btn sm danger" type="button" data-map-del="' + key + '">Löschen</button>' : '') + '</div>' +
      '<div class="calgrid" style="grid-template-columns:repeat(5,minmax(0,1fr))">' +
      [['cols', 'Spalten', M.cols], ['rows', 'Reihen', M.rows], ['P', 'px pro Feld', Math.round(M.P || (!M.img && BUILTIN[key] && BUILTIN[key].cols ? P_IDEAL : (M.cols ? d.w / M.cols : 0)))], ['ox', 'Versatz x', Math.round(M.ox || 0)], ['oy', 'Versatz y', Math.round(M.oy || 0)]].map(function (f) { return '<label class="field">' + f[1] + '<input type="number" min="0" step="1" data-cal="' + f[0] + '" value="' + f[2] + '"' + (!hasImg && !custom ? ' disabled' : '') + '></label>'; }).join('') + '</div>' +
      '<div class="verdict ' + v.cls + '">' + esc(v.msg) + '</div></div>';
  }
  function sceneCard(i) {
    var cf = sceneCfg(i), sc = scenes[i];
    return '<div class="prepscene" data-scene="' + i + '"><h4>' + esc(sc.dataset.short) + ' <span class="fine">· Sitzung ' + sc.dataset.s + '</span></h4>' +
      '<div class="fieldrow"><div class="field" style="flex:1 1 260px">Karten dieser Szene (die erste startet)<div class="chips" style="margin-top:4px">' + mapKeys().map(function (k) { return '<button class="chip" type="button" data-sc-map="' + k + '" aria-pressed="' + (cf.maps.indexOf(k) >= 0) + '">' + esc(getMap(k).name || k) + '</button>'; }).join('') + '</div></div></div>' +
      '<div class="fieldrow"><img class="thumb" data-mood-thumb="' + i + '" alt="" ' + (cf.mood ? '' : 'hidden') + '><label class="btn sm quiet" style="cursor:pointer">' + (cf.mood ? 'Stimmungsbild ersetzen' : 'Stimmungsbild laden') + '<input type="file" accept="image/png,image/jpeg,image/webp" data-up-mood="' + i + '" hidden></label>' + (cf.mood ? '<button class="btn sm quiet" type="button" data-mood-del="' + i + '">Entfernen</button>' : '') +
      '<label class="field">Beamer startet mit<select data-sc-stage="' + i + '"><option value="">automatisch</option><option value="map"' + (cf.stage === 'map' ? ' selected' : '') + '>Karte</option><option value="mood"' + (cf.stage === 'mood' ? ' selected' : '') + '>Stimmungsbild</option><option value="title"' + (cf.stage === 'title' ? ' selected' : '') + '>Titel</option></select></label></div>' +
      '<div class="fine">Ton: Musik ' + esc(soundName(cf.music)) + ' · Atmosphäre ' + esc(cf.atmo.filter(Boolean).map(soundName).join(', ') || '–') + '. Ändern im Reiter Sound.</div></div>';
  }
  function renderPrep() {
    if ($('#v-vorbereitung').hidden) return;
    $('#prepScenes').innerHTML = '<h4 style="margin:6px 0">Kartenbibliothek</h4>' + mapKeys().map(mapCard).join('') +
      '<div class="row mt"><label class="btn sm" style="cursor:pointer">Neue Karte hinzufügen<input type="file" accept="image/png,image/jpeg,image/webp" id="newMapFile" hidden></label><span class="fine">PNG, JPG oder WebP. Danach Spalten und Reihen eintragen.</span></div>' +
      '<h4 style="margin:22px 0 6px">Szenen</h4>' + scenes.map(function (s, i) { return sceneCard(i); }).join('');
    mapKeys().forEach(function (k) {
      var im = $('[data-thumb="' + k + '"]'); if (!im) return; var M = getMap(k);
      if (M.img) getUrl(M.img).then(function (u) { if (u) im.src = u; }); else builtinRaster(k).then(function (r) { try { im.src = r.base.toDataURL('image/jpeg', 0.6); } catch (e) {} });
    });
    scenes.forEach(function (s, i) { var cf = sceneCfg(i); if (cf.mood) getUrl(cf.mood).then(function (u) { var im = $('[data-mood-thumb="' + i + '"]'); if (im && u) im.src = u; }); });
    renderMath();
  }
  function renderMath() {
    var rows = [['Dorfplatz', 16, 12], ['Halle', 10, 10], ['Keller', 6, 6], ['Turmstube', 6, 6]].map(function (r) {
      var P = Math.max(140, Math.ceil(1080 / r[2])), w = r[1] * P, h = r[2] * P, s = Math.min(1920 / w, 1080 / h);
      return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + ' × ' + r[2] + '</td><td>' + P + ' px</td><td>' + w + ' × ' + h + '</td><td>' + Math.round(w * s) + ' × ' + Math.round(h * s) + '</td><td>' + Math.round(P * s) + ' px</td></tr>';
    }).join('') + '<tr><td><b>Die Gegend</b></td><td>ohne Raster</td><td>–</td><td>2560 × 1440</td><td>1920 × 1080</td><td>–</td></tr><tr><td><b>Stimmungsbild</b></td><td>–</td><td>–</td><td>1920 × 1080</td><td>1920 × 1080</td><td>–</td></tr>';
    function f(str) { var m = /([\d,]+)\s*m/.exec(str || ''); return m ? Math.round(parseFloat(m[1].replace(',', '.')) / 1.5) : null; }
    var mv = HEROES.map(function (h) { return [h.n, f(h.speed)]; }).concat(Object.keys(MON).map(function (k) { return [MON[k].name, f(MON[k].speed)]; }));
    $('#prepMath').innerHTML = '<p class="muted"><b>1 Feld = 5 ft = 1,5 m.</b> Pixel pro Feld = Bildbreite geteilt durch Spalten. Ziel 140 px, mindestens 100 px. Regel für die Bildgröße: <b>px pro Feld = größer von 140 und (1080 geteilt durch Reihen)</b>, damit das Bild am Beamer nicht hochgezogen wird. Der Beamer zeigt das Bild mit dem Faktor <b>kleiner von (1920 geteilt durch Breite) und (1080 geteilt durch Höhe)</b>.</p>' +
      '<div class="tblwrap"><table class="tbl2"><tr><th>Karte</th><th>Felder</th><th>px pro Feld</th><th>Bildgröße</th><th>am Beamer</th><th>Feld am Beamer</th></tr>' + rows + '</table></div>' +
      '<h4 style="margin:16px 0 6px">Bewegung (Felder pro Zug)</h4><div class="tblwrap"><table class="tbl2"><tr><th>Figur</th><th>Normal</th><th>Schwieriges Gelände, Klettern, Schwimmen, Kriechen</th><th>Spurt (Dash)</th></tr>' + mv.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td><b>' + m[1] + '</b></td><td>' + Math.floor(m[1] / 2) + '</td><td>' + m[1] * 2 + '</td></tr>'; }).join('') + '</table></div>' +
      '<p class="muted mt">Aufstehen aus Liegend kostet die halbe Bewegung. Das Lineal zählt jedes Feld einschließlich Diagonale als 1 Feld (Standard). Variante 5-10-5: jede zweite Diagonale zählt doppelt. Reichweiten: 1,5 m = 1 Feld, 3 m = 2 Felder, 9/36 m (Wurfspeer) = 6/24 Felder, 24/96 m (Kurzbogen) = 16/64 Felder. Meter geteilt durch 1,5 ergibt Felder.</p>';
  }
  $('#v-vorbereitung').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.scMap) { var i = parseInt(b.closest('[data-scene]').dataset.scene, 10), cf = sceneCfg(i), a = cf.maps.slice(), p = a.indexOf(b.dataset.scMap); if (p >= 0) a.splice(p, 1); else a.push(b.dataset.scMap); setSceneCfg(i, { maps: a }); renderPrep(); renderSceneBars(); if (i === cur) renderVttUi(); }
    else if (b.dataset.moodDel) { var j = parseInt(b.dataset.moodDel, 10), id = sceneCfg(j).mood; setSceneCfg(j, { mood: null }); if (id) removeMedia(id); renderPrep(); renderSceneBars(); }
    else if (b.dataset.mapReset) { var k = b.dataset.mapReset, M = getMap(k), old = M.img; M.img = null; M.P = 0; M.ox = 0; M.oy = 0; saveMaps(); if (old) removeMedia(old); sentMedia = {}; if (VT.key === k) loadVtt(k); renderPrep(); }
    else if (b.dataset.mapDel) {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Sicher?'; setTimeout(function () { if (b.isConnected) { b.dataset.armed = '0'; b.textContent = 'Löschen'; } }, 3000); return; }
      var k2 = b.dataset.mapDel, M2 = getMap(k2); if (M2.img) removeMedia(M2.img); delete MAPS[k2]; ST.custom = (ST.custom || []).filter(function (x) { return x !== k2; }); Object.keys(ST.scenes).forEach(function (s) { if (ST.scenes[s].maps) ST.scenes[s].maps = ST.scenes[s].maps.filter(function (x) { return x !== k2; }); }); saveST(); saveMaps(); renderPrep(); renderSceneBars();
    }
  });
  $('#v-vorbereitung').addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'newMapFile' && t.files[0]) {
      var file = t.files[0]; addMedia('map', file).then(function (id) {
        var m = libMeta(id), key = newId('u'), M = defMap(key); M.name = file.name.replace(/\.[^.]+$/, ''); M.img = id; M.calibrated = false; M.cols = Math.max(1, Math.min(60, Math.round(m.w / P_IDEAL))); M.P = 0; M.rows = Math.max(1, Math.round(m.h / (m.w / M.cols)));
        MAPS[key] = M; ST.custom = (ST.custom || []).concat(key); saveST(); saveMaps(); renderPrep(); renderVttUi(); toast('Karte hinzugefügt. Prüfe Spalten und Reihen.' + shrinkNote(id));
      }).catch(function (er) { toast('Bild konnte nicht gelesen werden: ' + er.message); }); t.value = ''; return;
    }
    if (t.dataset.upMap) {
      var k = t.dataset.upMap, f = t.files[0]; if (!f) return;
      addMedia('map', f).then(function (id) { var M = getMap(k), old = M.img; M.img = id; M.P = 0; M.ox = 0; M.oy = 0; var m = libMeta(id); if (M.cols) M.rows = Math.max(1, Math.round(m.h / (m.w / M.cols))); M.calibrated = true; saveMaps(); if (old) removeMedia(old); sentMedia = {}; if (VT.key === k) loadVtt(k); renderPrep(); toast('Karte ersetzt. Prüfe Spalten und Reihen.' + shrinkNote(id)); }).catch(function (er) { toast('Bild konnte nicht gelesen werden: ' + er.message); });
      t.value = ''; return;
    }
    if (t.dataset.upMood) {
      var si = parseInt(t.dataset.upMood, 10), f2 = t.files[0]; if (!f2) return;
      addMedia('mood', f2).then(function (id) { var old = sceneCfg(si).mood; setSceneCfg(si, { mood: id }); if (old) removeMedia(old); var m = libMeta(id), ar = m.w / m.h; renderPrep(); renderSceneBars(); toast((Math.abs(ar - 16 / 9) > 0.05 ? 'Hinweis: Das Bild ist nicht 16:9, am Beamer wird es zugeschnitten (ideal 1920 × 1080).' : 'Stimmungsbild gespeichert.') + shrinkNote(id)); }).catch(function (er) { toast('Bild konnte nicht gelesen werden: ' + er.message); });
      t.value = ''; return;
    }
    if (t.dataset.scStage != null) { setSceneCfg(parseInt(t.dataset.scStage, 10), { stage: t.value || null }); return; }
    if (t.dataset.cal) {
      var key = t.closest('[data-map]').dataset.map, M3 = getMap(key), d = dimsOf(key), v = Math.max(0, parseFloat(t.value) || 0);
      if (t.dataset.cal === 'cols') { M3.cols = Math.round(v); M3.P = 0; M3.rows = M3.cols ? Math.max(1, Math.round(d.h / (d.w / M3.cols))) : 0; }
      else if (t.dataset.cal === 'rows') M3.rows = Math.round(v);
      else if (t.dataset.cal === 'P') { M3.P = v; M3.cols = v ? Math.max(1, Math.round(d.w / v)) : 0; M3.rows = v ? Math.max(1, Math.round(d.h / v)) : 0; }
      else M3[t.dataset.cal] = v;
      saveMaps(); if (VT.key === key) loadVtt(key); renderPrep();
    }
  });

  /* ----- spoiler labels of the sketches (SPOILER_LABELS): hidden from the players unless Lu switches them on ----- */
  $('#spoilShow').checked = !!ST.spoilers;
  $('#spoilShow').addEventListener('change', function () {
    ST.spoilers = this.checked; saveST(); builtinCache = {}; sentMedia = {};
    if (VT.key && BUILTIN[VT.key] && !getMap(VT.key).img) loadVtt(VT.key);
    toast(this.checked ? 'Die Kinder sehen jetzt alle Beschriftungen der Skizzen.' : 'Spoiler-Beschriftungen sieht nur noch du.');
  });

  /* ----- Export / Import -----
     One JSON file: settings, maps, scene setup and every picture and sound as a data URL. A JavaScript string cannot be longer
     than about 512 million characters, so a project above MAX_JSON is refused with a clear message instead of crashing. */
  var MAX_JSON = 480 * 1048576;
  function blobToDataUrl(b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error || new Error('Lesefehler')); }; r.readAsDataURL(b); }); }
  function mb(n) { return (n / 1048576).toFixed(n > 10485760 ? 0 : 1); }
  function info(t, toastToo) { $('#expInfo').textContent = t; if (toastToo) toast(t); }
  $('#expBtn').addEventListener('click', function () {
    var btn = this; if (btn.disabled) return; btn.disabled = true;
    function fail(t) { btn.disabled = false; info(t, true); }
    info('Wird gepackt …'); saveST(); if (!NOSAVE) save('maps', MAPS);
    var ls = {}; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(KEY) === 0) ls[k] = localStorage.getItem(k); } } catch (e) {}
    dbAll().then(function (all) {
      var total = all.reduce(function (n, r) { return n + (r.blob ? r.blob.size : 0); }, 0);
      if (total * 4 / 3 > MAX_JSON) throw new Error('Das Projekt ist mit ' + mb(total) + ' MB zu groß für eine Datei (höchstens etwa 350 MB Bilder und Töne). Lösche große Töne oder Bilder und exportiere nochmal.');
      var parts = ['{"app":"eulenbach-dm-helfer","v":2,"saved":' + JSON.stringify(new Date().toISOString()) + ',"ls":' + JSON.stringify(ls) + ',"blobs":['], n = 0;
      function next(j) {
        if (j >= all.length) { parts.push(']}'); return Promise.resolve(); }
        var r = all[j]; info('Wird gepackt … ' + (j + 1) + ' von ' + all.length);
        return blobToDataUrl(r.blob).then(function (d) {
          var head = JSON.stringify({ id: r.id, kind: r.kind, name: r.name, type: r.type, size: r.size, w: r.w, h: r.h });
          parts.push(new Blob([(j ? ',' : '') + head.slice(0, -1) + ',"data":"', d, '"}'])); // each entry is handed to the Blob at once, so memory is freed
          n++; return next(j + 1);
        });
      }
      return next(0).then(function () { return { blob: new Blob(parts, { type: 'application/json' }), n: n }; });
    }).then(function (r) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = 'eulenbach-projekt-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      btn.disabled = false; ST.lastExport = Date.now(); saveST(); info('Fertig: ' + mb(r.blob.size) + ' MB, ' + r.n + ' Medien.');
    }).catch(function (er) { fail('Export ging nicht: ' + (er && er.message || er)); });
  });
  $('#impFile').addEventListener('change', function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    if (f.size > MAX_JSON) return info('Die Datei ist mit ' + mb(f.size) + ' MB zu groß zum Einlesen (höchstens etwa 480 MB).', true);
    info('Wird gelesen …');
    f.text().then(function (txt) {
      var j; try { j = JSON.parse(txt); } catch (e) { throw new Error('Das ist keine Projektdatei'); }
      if (!j || j.app !== 'eulenbach-dm-helfer') throw new Error('Das ist keine Projektdatei');
      return j;
    }, function () { throw new Error('Die Datei ist zu groß für den Arbeitsspeicher'); }).then(function (j) {
      var bl = j.blobs || [];
      function put(i) { // pictures and sounds first: this is where memory or disk can run out
        if (i >= bl.length) return Promise.resolve();
        var b = bl[i]; info('Wird eingelesen … ' + (i + 1) + ' von ' + bl.length);
        return fetch(b.data).then(function (x) { return x.blob(); }).then(function (blob) { b.data = null; return dbPut({ id: b.id, kind: b.kind, name: b.name, type: b.type, size: b.size, w: b.w, h: b.h, blob: blob, t: Date.now() }); }).then(function () { return put(i + 1); });
      }
      return put(0).then(function () {
        NOSAVE = true; // from here the page must not write its old state over the restored one
        var old = {}, i, k;
        try {
          for (i = localStorage.length - 1; i >= 0; i--) { k = localStorage.key(i); if (k && k.indexOf(KEY) === 0) { old[k] = localStorage.getItem(k); localStorage.removeItem(k); } }
          Object.keys(j.ls || {}).forEach(function (key) { if (key.indexOf(KEY) === 0) localStorage.setItem(key, j.ls[key]); });
        } catch (e) { // roll back, nothing is lost
          Object.keys(j.ls || {}).forEach(function (key) { try { localStorage.removeItem(key); } catch (e2) {} });
          Object.keys(old).forEach(function (key) { try { localStorage.setItem(key, old[key]); } catch (e2) {} });
          NOSAVE = false; throw new Error('Der Browser-Speicher ist voll');
        }
        info('Projekt geladen. Neu starten …', true); setTimeout(function () { location.reload(); }, 900);
      });
    }).catch(function (er) { NOSAVE = false; info('Import ging nicht: ' + (er && er.message || er), true); });
  });

  /* ----- Thema, Tasten, Start ----- */
  function applyTheme() { document.documentElement.dataset.theme = ST.theme; $('#themeBtn').setAttribute('aria-pressed', String(ST.theme === 'candle')); }
  $('#themeBtn').addEventListener('click', function () { ST.theme = ST.theme === 'candle' ? 'tome' : 'candle'; saveST(); applyTheme(); });
  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '9') { var id = fxIds()[parseInt(e.key, 10) - 1]; if (id) { auResume(); playFx(id, $('#fxBar [data-fx="' + (parseInt(e.key, 10) - 1) + '"]')); } }
    else if (e.key === 'm' || e.key === 'M') { auResume(); if (AU.music.id) playMusic(null, 1.5); else { var cf = sceneCfg(cur); playMusic(C.active && cf.comb ? cf.comb : cf.music, 3); } }
    else if (e.key === 'f' || e.key === 'F') { if (!pwAlive()) return; setStage(PB.stage === 'map' ? 'mood' : 'map'); }
    else if (e.key === 'd' || e.key === 'D') { $('#duckBtn').click(); }
    else if (e.key === 'Escape') { setTool('select'); VT.tpl = null; }
  });
  var BOOTED = false;
  function onView(id) {
    if (!BOOTED) return;
    if (id === 'tisch') { fitZoom(); renderVttUi(); draw(); }
    if (id === 'sound') { renderSoundView(); auUi(); }
    if (id === 'vorbereitung') renderPrep();
  }
  function injectToggles() {
    $('.vtt-side').insertAdjacentHTML('beforeend', '<h3>Am Beamer einblenden</h3><label class="row"><input type="checkbox" id="optInit"' + (ST.initShow ? ' checked' : '') + '> <span>Reihenfolge im Kampf</span></label><label class="row"><input type="checkbox" id="optDice"' + (ST.diceShow ? ' checked' : '') + '> <span>Würfelergebnisse</span></label>');
    $('#optInit').addEventListener('change', function () { ST.initShow = this.checked; saveST(); pushState(); });
    $('#optDice').addEventListener('change', function () { ST.diceShow = this.checked; saveST(); if (!this.checked) curDice = null; pushState(); });
  }
  applyTheme(); setVolUi();
  dbOpen().then(dbAll).then(function (all) {
    LIB = all.map(function (r) { return { id: r.id, kind: r.kind, name: r.name, size: r.size, w: r.w, h: r.h }; });
    buildTpl(); injectToggles(); renderSceneBars(); renderFxBar(); beamerStatus(); auUi();
    BOOTED = true; prevC = null; EV.combatChanged();
    var cf = sceneCfg(cur); return loadVtt(cf.maps.indexOf(ST.vtMap) >= 0 ? ST.vtMap : (cf.maps[0] || 'village'));
  }).then(function () { setStage(PB.stage); renderVttUi(); var v = load('view', 'spielen'); onView(v); }).catch(function (er) { try { console.error(er); } catch (e) {} });
  window.addEventListener('beforeunload', function () { if (NOSAVE) return; saveST(); save('maps', MAPS); });
