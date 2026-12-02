
  /* ============================================================
     2.2: Spielabend: Probelauf, Notizen mit Logbuch, Rückblick und Feedback-Runde
     ============================================================ */

  /* ----- Logbuch: writes itself (scenes, fights, lantern, heroes at 0 HP, natural 20 and 1), per session ----- */
  var LOG = load('log', []); if (!Array.isArray(LOG)) LOG = [];
  var NOTES = load('notes', {}) || {}, noteSess = null, noteT = 0;
  function sessOf(i) { return (scenes[i] && scenes[i].dataset.s) || '1'; }
  function sessions() { var o = []; scenes.forEach(function (sc) { var s = sc.dataset.s; if (s && o.indexOf(s) < 0) o.push(s); }); return o; }
  function logEv(text) {
    LOG.push({ t: Date.now(), s: sessOf(cur), x: text }); if (LOG.length > 400) LOG = LOG.slice(-400);
    save('log', LOG); renderLog();
  }
  function when(t) { var d = new Date(t); return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ', ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }

  /* ----- Notizen (tab in the side panel): per session, kept in this browser and in the export ----- */
  var NOTE_FIELDS = [['sum', 'Was ist passiert? Zwei bis vier Sätze, die du als Rückblick zeigen kannst', 4], ['loot', 'Beute und Belohnungen', 2],
    ['open', 'Offene Spuren und Fragen', 2], ['fb', 'Was sagen die Kinder? (Feedback-Runde)', 2], ['next', 'Für nächstes Mal', 2]];
  function curNoteSess() { return noteSess || sessOf(cur); }
  function renderNotes() {
    var body = $('#d-notizen'); if (!body || body.hidden) return;
    var s = curNoteSess(), N = NOTES[s] || {};
    body.innerHTML = '<div class="row nsess"><span class="fine">Sitzung</span>' + sessions().map(function (x) { return '<button class="chip" type="button" data-nsess="' + x + '" aria-pressed="' + (x === s) + '">' + x + '</button>'; }).join('') + '</div>' +
      NOTE_FIELDS.map(function (f) { return '<label class="field">' + f[1] + '<textarea data-note="' + f[0] + '" rows="' + f[2] + '">' + esc(N[f[0]] || '') + '</textarea></label>'; }).join('') +
      '<div class="row mt"><button class="btn sm" type="button" data-nact="recap">Rückblick am Beamer</button><button class="btn quiet sm" type="button" data-nact="fb">Feedback-Runde am Beamer</button></div>' +
      '<h4 class="mt">Logbuch</h4><p class="fine">Schreibt sich von selbst: Szenen, Kämpfe, Laterne, Heldinnen auf 0 TP, natürliche 20 und 1.</p><ol class="nlog" id="nlog"></ol>' +
      '<div class="row"><button class="btn danger sm" type="button" data-nact="clear">Logbuch dieser Sitzung leeren</button></div>';
    renderLog();
  }
  function renderLog() {
    var el = $('#nlog'); if (!el) return; var s = curNoteSess();
    var L = LOG.filter(function (x) { return x.s === s; }).reverse();
    el.innerHTML = L.length ? L.map(function (x) { return '<li><time>' + esc(when(x.t)) + '</time>' + esc(x.x) + '</li>'; }).join('') : '<li class="fine">Noch nichts für Sitzung ' + esc(s) + '.</li>';
  }
  function saveNotes() { clearTimeout(noteT); noteT = setTimeout(function () { save('notes', NOTES); }, 400); }
  // the summary of the chosen session, or else of the last earlier one that has one ("Was bisher geschah" at the start of the next evening)
  function recapText() {
    var ss = sessions(), s = curNoteSess(), i = ss.indexOf(s);
    for (var k = i; k >= 0; k--) { var t = ((NOTES[ss[k]] || {}).sum || '').trim(); if (t) return t; }
    return '';
  }
  function showRecap() {
    var txt = recapText();
    if (!txt) { toast('Schreib zuerst unter „Was ist passiert?“ zwei bis vier Sätze.'); return; }
    if (!pwAlive()) openBeamer();
    PB.handout = { src: 'recap', title: 'Was bisher geschah', text: txt, html: txt.split(/\n+/).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') };
    setStage('handout'); toast('Rückblick am Beamer. „Karte zeigen“ oder ein Knopf unter „Stimmung am Beamer“ schaltet weiter.');
  }
  (function notesTab() {
    var tabs = $('.dock-tabs'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.dock = 'notizen'; b.setAttribute('aria-selected', 'false'); b.textContent = 'Notizen';
    b.addEventListener('click', function () { showDock('notizen'); renderNotes(); });
    tabs.appendChild(b);
    var body = document.createElement('div'); body.className = 'dock-body notes'; body.id = 'd-notizen'; body.hidden = true;
    $('#paneDock').appendChild(body);
    body.addEventListener('input', function (e) {
      var t = e.target; if (!t.dataset.note) return; var s = curNoteSess();
      NOTES[s] = NOTES[s] || {}; NOTES[s][t.dataset.note] = t.value; saveNotes();
      if (t.dataset.note === 'fb' && $('#fbText') && s === sessOf(cur)) $('#fbText').value = t.value;
    });
    body.addEventListener('click', function (e) {
      var x = e.target.closest('button'); if (!x) return;
      if (x.dataset.nsess) { noteSess = x.dataset.nsess; renderNotes(); return; }
      var a = x.dataset.nact;
      if (a === 'recap') showRecap();
      else if (a === 'fb') fbGo(fbI);
      else if (a === 'clear') {
        if (x.dataset.armed !== '1') { x.dataset.armed = '1'; x.textContent = 'Wirklich? Nochmal tippen'; setTimeout(function () { if (x.isConnected) { x.dataset.armed = '0'; x.textContent = 'Logbuch dieser Sitzung leeren'; } }, 3000); return; }
        var s = curNoteSess(); LOG = LOG.filter(function (l) { return l.s !== s; }); save('log', LOG); renderNotes();
      }
    });
    window.addEventListener('beforeunload', function () { if (!NOSAVE) save('notes', NOTES); });
    showDock(load('dock', 'kampf')); renderNotes();
  })();

  /* ----- Feedback-Runde: a second slide deck for the 'intro' stage (see deck in m8), at the end of an evening ----- */
  var FEEDBACK = [
    { k: 'Ausklang', t: 'Wie war’s?', note: 'Fünf Minuten reichen. Jedes Kind sagt einen Satz, niemand muss.', b: function () { return lampSvg() + '<p>Bevor ihr geht: eine kurze Runde. Jede und jeder sagt einen Satz.</p>'; } },
    { t: 'Daumen-Abstimmung', note: 'Zähl die Daumen und schreib sie unten auf.', b: function () { return '<p>Wie hat euch das Spiel heute gefallen?</p>' + iCards([['Daumen hoch', 'Hat Spaß gemacht. Gerne genau so weiter.'], ['Daumen zur Seite', 'War okay. Manches könnte anders sein.'], ['Daumen runter', 'Hat mir nicht gefallen. Sag gern, warum.']]); } },
    { t: 'Euer Lieblingsmoment', note: 'Lob, was gut lief: Wer hatte eine gute Idee?', b: function () { return '<p class="big">Was war heute am besten?</p><p>Ein Moment, eine Idee, ein Würfelwurf: Was bleibt euch im Kopf?</p>'; } },
    { t: 'Was machen wir anders?', note: 'Nicht erklären oder verteidigen, nur zuhören und aufschreiben.', b: function () { return iCards([['Zu lang?', 'Kampf, Reden, Rätsel: Was hat sich gezogen?'], ['Mehr davon!', 'Kämpfe, Rätsel, Erkunden oder Reden mit Figuren?'], ['Unklar?', 'Welche Regel oder welcher Moment war verwirrend?']]); } },
    { t: 'Danke fürs Mitspielen!', note: 'Sag, wann es weitergeht.', b: function () { return lampSvg() + '<p>Die Laterne von Eulenbach wartet auf euch.</p>'; } }
  ];
  function fbGo(i) {
    deck = 'fb'; fbI = Math.min(Math.max(0, i), FEEDBACK.length - 1); fbUi();
    if (!pwAlive()) openBeamer();
    if (PB.stage === 'intro') pushState(); else setStage('intro');
  }
  function fbUi() {
    if (!$('#fbCtl')) return; var s = FEEDBACK[fbI];
    $('#fbPos').textContent = (fbI + 1) + ' / ' + FEEDBACK.length; $('#fbT').textContent = s.t; $('#fbNote').textContent = s.note;
    $('#fbCtl [data-fb="-1"]').disabled = fbI === 0; $('#fbCtl [data-fb="1"]').disabled = fbI === FEEDBACK.length - 1;
    $('#fbText').value = (NOTES[sessOf(cur)] || {}).fb || '';
  }
  (function fbCard() {
    var sc = scenes[scenes.length - 1], hd = sc && sc.querySelector('.scene-head'); if (!hd) return;
    var d = document.createElement('details'); d.className = 'card introctl'; d.id = 'fbCtl'; d.open = true;
    d.innerHTML = '<summary><b>Feedback-Runde mit den Kindern</b> <span class="muted">' + FEEDBACK.length + ' Folien am Beamer, auch nach jeder anderen Sitzung (Notizen)</span></summary>' +
      '<div class="row ibar"><button class="btn sm" type="button" data-fb="show">Am Beamer zeigen</button><button class="btn ghost sm" type="button" data-fb="-1">← Zurück</button><b id="fbPos" aria-live="polite"></b><button class="btn ghost sm" type="button" data-fb="1">Weiter →</button><button class="btn quiet sm" type="button" data-fb="end">Beenden</button></div>' +
      '<p class="inow"><b id="fbT"></b></p><p class="inote"><span>Tipp für dich:</span> <span id="fbNote"></span></p>' +
      '<label class="field">Was sagen die Kinder? (steht dann in den Notizen dieser Sitzung)<textarea id="fbText" rows="3"></textarea></label>';
    hd.parentNode.insertBefore(d, hd.nextSibling);
    d.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !b.dataset.fb) return; var a = b.dataset.fb;
      if (a === 'show') fbGo(fbI); else if (a === 'end') setStage('title'); else fbGo(fbI + parseInt(a, 10));
    });
    $('#fbText').addEventListener('input', function () { var s = sessOf(cur); NOTES[s] = NOTES[s] || {}; NOTES[s].fb = this.value; saveNotes(); });
    fbUi();
  })();

  /* ----- Probelauf: one click before the kids arrive (sound, beamer, screens, fullscreen, map, music, group, backup) ----- */
  var CHK_ACT = [];
  function runCheck() {
    auResume(); setTimeout(function () { playFx('syn:bell'); }, 150);
    $('#chkList').innerHTML = '<li class="info"><i>…</i><div><b>Prüfe …</b></div></li>';
    setTimeout(function () {
      var L = []; CHK_ACT = [];
      function add(st, title, text, act) {
        L.push('<li class="' + st + '"><i>' + ({ ok: 'OK', warn: 'Prüfen', bad: 'Fehlt', info: 'Info' })[st] + '</i><div><b>' + esc(title) + '</b>' + (text ? '<span>' + esc(text) + '</span>' : '') +
          (act ? '<button class="btn quiet sm" type="button" data-chk-act="' + (CHK_ACT.push(act[1]) - 1) + '">' + esc(act[0]) + '</button>' : '') + '</div></li>');
      }
      var on = AU.ctx && AU.ctx.state === 'running';
      if (AU.err && Date.now() - AU.err < 600000) add('warn', 'Der Ton ist vorhin ausgefallen', 'Das Audiogerät hat gewechselt oder war gestört. Hörst du die Glocke nicht, prüfe am Laptop die Tonausgabe.', ['Ton neu starten', function () { auRestart(); setTimeout(runCheck, 1500); }]);
      if (!on) add('bad', 'Ton ist noch aus', 'Der Browser spielt erst nach einem Klick Ton ab.', ['Ton aktivieren', auResume]);
      else if (ST.mute) add('warn', 'Ton ist stumm geschaltet', '', ['Stumm aus', function () { $('#muteBtn').click(); runCheck(); }]);
      else add(ST.vol < 25 ? 'warn' : 'ok', 'Ton läuft', 'Du solltest gerade eine Glocke hören. Lautstärke oben: ' + ST.vol + ' %.');
      var conn = pwAlive() && Date.now() - lastAlive < 7000;
      if (conn) add('ok', 'Beamer verbunden', '');
      else if (pwAlive()) add('warn', 'Beamer verbindet noch', 'Warte ein paar Sekunden und prüfe nochmal.', ['Nochmal prüfen', runCheck]);
      else add('bad', 'Beamer-Fenster ist zu', '', ['Beamer öffnen', function () { openBeamer(); setTimeout(runCheck, 2500); }]);
      if (screen.isExtended === false) add('bad', 'Nur ein Bildschirm erkannt', 'Der Beamer zeigt dann dasselbe wie dein Laptop (Spiegeln), die Kinder sehen deine Notizen. Stelle auf „Erweitern“: Mac: Systemeinstellungen → Displays, beim Beamer „Erweiterter Bildschirm“ statt „Synchronisieren“. Windows: Win + P → Erweitern.');
      else if (screen.isExtended === true) add('ok', 'Zwei Bildschirme erkannt', '');
      else add('info', 'Bildschirme unbekannt', 'Dein Browser sagt es nicht. Prüfe, dass der Beamer auf „Erweitern“ steht, nicht auf „Spiegeln“.');
      if (conn && BEAM && BEAM.scr && screen.isExtended) {
        if (BEAM.scr[0] === (screen.availLeft || 0) && BEAM.scr[1] === (screen.availTop || 0)) add('warn', 'Das Beamer-Fenster liegt noch auf deinem Bildschirm', 'Zieh es auf den Beamer, oder lass es hinschieben (der Browser fragt einmal, ob er Fenster verwalten darf).', ['Auf den Beamer schieben', placeFlow]);
        else add('ok', 'Beamer-Fenster liegt auf dem zweiten Bildschirm', '');
      }
      if (conn) { if (BEAM && BEAM.fs) add('ok', 'Beamer im Vollbild', ''); else add('warn', 'Beamer noch nicht im Vollbild', 'Klick einmal ins Beamer-Fenster und drück F (oder doppelklicken).'); }
      if (VT.ras) {
        var M = getMap(VT.key), nm = M.name || VT.key;
        if (fogCover() > 0.97) add('warn', 'Karte „' + nm + '“ liegt ganz im Nebel', 'Am Beamer sehen die Kinder nur grauen Dunst, bis du aufdeckst. Gewollt? Sonst:', ['Alles aufdecken', function () { fogAll(M, 0); runCheck(); }]);
        else add('ok', 'Karte „' + nm + '“ ist bereit', M.fogOn === false ? 'Ohne Nebel: die Kinder sehen die ganze Karte.' : 'Teilweise aufgedeckt.');
      }
      var cf = sceneCfg(cur), opus = false; try { opus = !!new Audio().canPlayType('audio/ogg; codecs="opus"'); } catch (e) {}
      if (!opus) add('warn', 'Dein Browser spielt die eingebauten Aufnahmen nicht', 'Es klingt dann der Synthesizer. Nimm Chrome oder Edge.');
      // listen whether music really arrives (second evening: the music was not heard)
      var mid = AU.music.id, mv = ST.mvol == null ? 1 : ST.mvol;
      if (on && !mid) add('info', 'Gerade läuft keine Musik', 'Sie startet mit „Szene starten“ (oder Taste M). Diese Szene: ' + soundName(cf.music) + '.', ['Musik probehören', function () { playMusic(C.active && cf.comb ? cf.comb : cf.music, 2); setTimeout(runCheck, 4500); }]);
      else if (on && mid && Date.now() - (AU.music.t0 || 0) < 4000) add('info', 'Musik „' + soundName(mid) + '“ startet gerade', '', ['Nochmal prüfen', runCheck]);
      else if (on && mid && musicRms() < 0.002) add('bad', 'Musik „' + soundName(mid) + '“ ist eingestellt, aber stumm', mv < 0.1 ? 'Die Musik-Lautstärke steht auf ' + Math.round(mv * 100) + ' % (Sound → Musik).' : 'Es kommt nichts an den Lautsprechern an.', ['Musik neu starten', function () { playMusic(mid, 1, true); setTimeout(runCheck, 5500); }]);
      else if (on && mid) add(mv < 0.5 || AU.ducked ? 'warn' : 'ok', 'Musik spielt: ' + soundName(mid), AU.ducked ? 'Gerade leiser, weil „Vorlesen“ an ist.' : mv < 0.5 ? 'Die Musik-Lautstärke steht auf ' + Math.round(mv * 100) + ' % (Sound → Musik).' : '');
      var named = HEROES.filter(function (h) { var p = PLAYERS[h.n] || {}; return (p.player || '').trim(); }).length;
      if (named === HEROES.length) add('ok', HEROES.length + ' Heldinnen, alle Kindernamen eingetragen', '');
      else add('info', named + ' von ' + HEROES.length + ' Kindernamen eingetragen', 'Mit Namen zeigen Kampfleiste und Bögen, wer dran ist.', ['Zu den Heldinnen', function () { showView('heldinnen'); }]);
      var days = ST.lastExport ? Math.floor((Date.now() - ST.lastExport) / 86400000) : -1;
      if (days >= 0 && days < 14) add('ok', 'Gesichert ' + (days === 0 ? 'heute' : 'vor ' + days + (days === 1 ? ' Tag' : ' Tagen')), '');
      else add('warn', days < 0 ? 'Noch nie gesichert' : 'Letzte Sicherung vor ' + days + ' Tagen', 'Eine Sicherung holt alles zurück, falls der Browser-Speicher geleert wird.', ['Jetzt sichern', function () { showView('vorbereitung'); $('#expBtn').click(); }]);
      $('#chkList').innerHTML = L.join('');
    }, 800);
  }
  function placeFlow() {
    if (!window.getScreenDetails) { toast('Dein Browser kann das nicht. Zieh das Beamer-Fenster von Hand auf den Beamer.'); return; }
    wantScreens().then(function (d) {
      if (!d) { toast('Ohne die Erlaubnis „Fenster verwalten“ geht es nicht. Zieh das Fenster von Hand auf den Beamer.'); return; }
      if (!projScreen()) { toast('Nur ein Bildschirm erkannt. Stelle den Beamer auf „Erweitern“ statt „Spiegeln“.'); return; }
      if (pwAlive()) { placeBeamer(); toast('Das Beamer-Fenster liegt jetzt auf dem Beamer. Dort F für Vollbild.'); setTimeout(runCheck, 1500); }
      else toast('Beamer erkannt. Tippe jetzt auf „Beamer“: das Fenster öffnet sich gleich dort.');
    });
  }
  (function checkCard() {
    var pane = $('#paneScene'); if (!pane) return;
    var d = document.createElement('details'); d.className = 'card introctl checkctl'; d.id = 'checkCtl'; d.open = load('checkOpen', true);
    d.innerHTML = '<summary><b>Probelauf vor dem Spiel</b> <span class="muted">Ton, Beamer, Karte und Sicherung mit einem Klick prüfen</span></summary>' +
      '<div class="row ibar"><button class="btn sm" type="button" data-chk="run">Probelauf starten</button><button class="btn quiet sm" type="button" data-chk="place">Beamer auf den Projektor legen</button></div><ul class="chk" id="chkList"></ul>';
    pane.insertBefore(d, pane.firstChild);
    d.addEventListener('toggle', function () { save('checkOpen', d.open); });
    d.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.chk === 'run') runCheck(); else if (b.dataset.chk === 'place') placeFlow(); else if (b.dataset.chkAct) CHK_ACT[+b.dataset.chkAct]();
    });
  })();
