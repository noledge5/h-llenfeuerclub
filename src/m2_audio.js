
  /* ============================================================
     2.0: Ton (Web Audio): Musik mit Überblendung, Atmosphäre, Effekte
     ============================================================ */
  var AU = { ctx: null, master: null, bus: {}, music: { cur: null, nodes: [] }, atmo: {}, ducked: false, panic: false };
  function auInit() {
    if (AU.ctx) return AU.ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    var c = AU.ctx = new AC();
    // the audio device failed (speakers or headphones changed, the projector took over the sound): Chrome fires "error" and the
    // context stays silent. Then a new context is built and music and atmosphere start again; at most three times a minute.
    c.addEventListener('error', function () { if (c === AU.ctx) auFailed(); });
    AU.master = c.createGain(); AU.master.gain.value = ST.mute ? 0 : Math.pow(ST.vol / 100, 1.6);
    // soft limiter: quiet sounds pass unchanged, peaks bend towards 0.73 and can never clip
    var lim = c.createWaveShaper(), curve = new Float32Array(2049); for (var q = 0; q < 2049; q++) { var x = q / 1024 - 1; curve[q] = Math.tanh(1.1 * x) / 1.1; }
    lim.curve = curve; lim.oversample = '2x'; AU.master.connect(lim); lim.connect(c.destination);
    ['music', 'atmo', 'fx'].forEach(function (k) { var g = c.createGain(); g.gain.value = k === 'fx' ? 0.75 : k === 'music' ? musicGain() : 1; g.connect(AU.master); AU.bus[k] = g; });
    AU.musAn = c.createAnalyser(); AU.musAn.fftSize = 32768; AU.bus.music.connect(AU.musAn); // the Probelauf listens whether music arrives
    var rl = c.sampleRate * 3, ir = c.createBuffer(2, rl, c.sampleRate); for (var ch = 0; ch < 2; ch++) { var dd = ir.getChannelData(ch); for (var i2 = 0; i2 < rl; i2++) dd[i2] = (Math.random() * 2 - 1) * Math.pow(1 - i2 / rl, 2.6); }
    AU.ir = ir;
    var n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0), b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; }
    AU.noise = n;
    return c;
  }
  var auFails = [];
  function auFailed() {
    AU.err = Date.now(); auFails = auFails.filter(function (t) { return AU.err - t < 60000; }); auFails.push(AU.err);
    if (auFails.length > 3) { toast('Der Ton ist ausgefallen und kommt nicht wieder. Prüfe am Laptop die Tonausgabe (Lautsprecher) und lade die Seite neu.'); return; }
    toast('Der Ton ist ausgefallen (Lautsprecher gewechselt?). Er startet neu.');
    setTimeout(auRestart, 400);
  }
  function auRestart() {
    var mid = AU.music.id, at = Object.keys(AU.atmo), old = AU.ctx;
    try { if (AU.music.h) AU.music.h.stop(); at.forEach(function (k) { var e = AU.atmo[k]; if (e && e.h) e.h.stop(); }); } catch (e) {}
    AU.ctx = null; AU.music = { cur: null, nodes: [] }; AU.atmo = {}; AU.musAn = null;
    try { old.close(); } catch (e) {}
    auResume(); if (!AU.ctx) return;
    if (mid) playMusic(mid, 1, true);
    if (at.length) setAtmo(at, 1);
  }
  function auResume() {
    var c = auInit(); if (!c) return;
    if (c.state !== 'running') c.resume().then(auUi, auUi); else auUi();
  }
  function auUi() { var on = AU.ctx && AU.ctx.state === 'running'; $('#audioOn').hidden = !!on; var h = $('#audioHint'); if (h) h.textContent = on ? 'Ton ist aktiv. Die Lautstärke regelst du oben rechts.' : 'Browser spielen erst nach einem Klick Ton ab. Tippe auf „Ton aktivieren“.'; }
  // music volume (Sound → Musik, 0 to 150 %) times the dip while reading aloud
  function musicGain() { return (ST.mvol == null ? 1 : ST.mvol) * (AU.ducked ? 0.3 : 1); }
  function setMusicVol(v) { ST.mvol = v; saveST(); if (AU.ctx) AU.bus.music.gain.setTargetAtTime(musicGain(), AU.ctx.currentTime, 0.05); }
  // loudness of the music that reaches the speakers right now (the last 0.7 s), 0 when no sound runs
  function musicRms() { if (!AU.musAn || AU.ctx.state !== 'running') return 0; var d = new Float32Array(AU.musAn.fftSize), s = 0; AU.musAn.getFloatTimeDomainData(d); for (var i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); }
  function setMaster() { if (!AU.master) return; AU.master.gain.setTargetAtTime(ST.mute ? 0 : Math.pow(ST.vol / 100, 1.6), AU.ctx.currentTime, 0.05); }
  function noiseSrc(rate) { var s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.playbackRate.value = rate || 1; s.start(0, Math.random() * 2); return s; }

  /* ----- Klangerzeugung (kein Download nötig) ----- */
  var SYN_LOOPS = {
    'syn:wind': function (out) {
      var c = AU.ctx, s = noiseSrc(0.7), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.8;
      var l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.11; lg.gain.value = 260; l.connect(lg); lg.connect(f.frequency); l.start();
      var g = c.createGain(); g.gain.value = 0.9; s.connect(f); f.connect(g); g.connect(out);
      return function () { try { s.stop(); l.stop(); } catch (e) {} };
    },
    'syn:rain': function (out) {
      var c = AU.ctx, s = noiseSrc(1.6), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1400; var g = c.createGain(); g.gain.value = 0.55;
      var s2 = noiseSrc(0.5), f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 260; var g2 = c.createGain(); g2.gain.value = 1.1;
      s.connect(f); f.connect(g); g.connect(out); s2.connect(f2); f2.connect(g2); g2.connect(out);
      return function () { try { s.stop(); s2.stop(); } catch (e) {} };
    },
    'syn:fire': function (out) {
      var c = AU.ctx, s = noiseSrc(0.9), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; var g = c.createGain(); g.gain.value = 0.7;
      s.connect(f); f.connect(g); g.connect(out); var alive = true;
      (function crack() {
        if (!alive) return;
        var t = c.currentTime, o = noiseSrc(2 + Math.random() * 3), bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 1500 + Math.random() * 2500; bf.Q.value = 4;
        var eg = c.createGain(); eg.gain.setValueAtTime(0.0001, t); eg.gain.exponentialRampToValueAtTime(0.5 * Math.random() + 0.15, t + 0.004); eg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.06);
        o.connect(bf); bf.connect(eg); eg.connect(out); setTimeout(function () { try { o.stop(); } catch (e) {} }, 200);
        setTimeout(crack, 80 + Math.random() * 700);
      })();
      return function () { alive = false; try { s.stop(); } catch (e) {} };
    },
    'syn:hum': function (out) {
      var c = AU.ctx, a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      a.type = 'sawtooth'; b.type = 'sawtooth'; a.frequency.value = 55; b.frequency.value = 55.7; f.type = 'lowpass'; f.frequency.value = 180; g.gain.value = 0.22;
      var l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.07; lg.gain.value = 70; l.connect(lg); lg.connect(f.frequency);
      a.connect(f); b.connect(f); f.connect(g); g.connect(out); a.start(); b.start(); l.start();
      return function () { try { a.stop(); b.stop(); l.stop(); } catch (e) {} };
    },
    'syn:drops': function (out) {
      var c = AU.ctx, alive = true;
      (function drop() {
        if (!alive) return; var t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
        var f0 = 900 + Math.random() * 900; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.12);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25); setTimeout(drop, 900 + Math.random() * 3200);
      })();
      return function () { alive = false; };
    }
  };
  /* Recorded music (built in): five pieces by Kevin MacLeod (incompetech.com), licence CC BY 4.0 (assets/music/CREDITS.md).
     build.py embeds them as Ogg Opus (base64) in <script type="text/plain" id="rec-…"> blocks after the main script; the
     first play turns one into a blob URL. trim brings every piece to the same loudness: the RMS of the whole piece (400 ms
     blocks above -50 dB) was 0.024 (Lost Frontier) to 0.245 (Village Consort); times trim it is about 0.085, which at the default
     volume of 80 % gives about -24 dBFS at the speakers, as loud as the effects. Before the second evening the trims aimed at
     0.06 from a short excerpt: the quiet pieces came out at -30 to -38 dBFS and the music was not heard in the classroom.
     Night stays 3 dB lower so its drum hits (peak 0.98) do not hit the limiter. A browser without Opus, or a piece that does
     not start, plays the synthesised bed of the mood instead (MOODS below, watchMusic). */
  var REC = {
    'syn:pad-day': { el: 'rec-day', t: 'Village Consort', trim: 0.35 },
    'syn:pad-night': { el: 'rec-night', t: 'The Path of the Goblin King', trim: 1.4 },
    'syn:pad-wonder': { el: 'rec-wonder', t: 'Frost Waltz', trim: 0.78 },
    'syn:pad-tension': { el: 'rec-tension', t: 'Lost Frontier', trim: 3.5 },
    'syn:pad-fight': { el: 'rec-fight', t: 'Clash Defiant', trim: 0.43 }
  };
  var recUrls = {}, canOpus = null;
  // bytes of an embedded Ogg Opus block, or null (no block, or a browser without Opus)
  function embeddedBytes(elId) {
    if (canOpus === null) { try { canOpus = !!new Audio().canPlayType('audio/ogg; codecs="opus"'); } catch (e) { canOpus = false; } }
    var n = canOpus && document.getElementById(elId); if (!n) return null;
    var bin = atob(n.textContent.trim()), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function recUrl(id) {
    if (recUrls[id]) return recUrls[id];
    var u = REC[id] && embeddedBytes(REC[id].el); if (!u) return null;
    return (recUrls[id] = URL.createObjectURL(new Blob([u], { type: 'audio/ogg' })));
  }
  /* Recorded atmosphere and effects (built in): CC0 recordings from freesound.org (assets/sound/CREDITS.md), cut, levelled
     and made loopable with tools/prep_sound.py, embedded like the music ('snd-…' blocks). Each is decoded once into an
     AudioBuffer; the atmosphere plays as a looping AudioBufferSource (no gap at the loop point, unlike <audio loop>). The ids
     stay 'syn:*', so saved scenes keep working; without Opus the synthesised sounds below play instead. */
  var SND = {};
  ['wind', 'fire', 'rain', 'hum', 'drops'].forEach(function (k) { SND['syn:' + k] = { el: 'snd-' + k, loop: true }; });
  ['hit', 'door', 'bell', 'thunder', 'sparkle', 'crack', 'hiss', 'thud', 'fanfare'].forEach(function (k) { SND['syn:' + k] = { el: 'snd-' + k }; });
  var sndBuf = {};
  function sndBuffer(id) { // Promise<AudioBuffer|null>, or null when there is no recording
    if (sndBuf[id]) return sndBuf[id];
    var u = SND[id] && embeddedBytes(SND[id].el); if (!u) return null;
    return (sndBuf[id] = new Promise(function (res) { AU.ctx.decodeAudioData(u.buffer, res, function () { res(null); }); }).then(function (buf) {
      if (!buf) { delete sndBuf[id]; return null; }
      if (SND[id].loop) { // Opus keeps the sound, not the exact waveform: a 4 ms fade on both sides of the loop point hides any step
        var m = Math.min(192, buf.length >> 2);
        for (var c = 0; c < buf.numberOfChannels; c++) { var d = buf.getChannelData(c); for (var i = 0; i < m; i++) { var g = i / m; d[i] *= g; d[d.length - 1 - i] *= g; } }
      }
      return buf;
    }));
  }
  /* Synthesised music beds, only a fallback now (Lu: they sounded artificial). Small generated compositions instead of free-floating drones. Each mood has a key (mode), a tempo, a metre,
     a chord progression and fixed parts: a plucked lute/harp (Karplus-Strong string, cached per pitch), a soft pad, a bass,
     a flute that plays composed four-bar phrases (motif, repeat with a closing cadence, then rest), bells for "Staunen" and
     frame drums and a staccato string ostinato for "Spannung". Everything is scheduled ahead on the audio clock (no drift).
     Notes are semitones above the mood's root. */
  var MOODS = {
    // D dorian, 3/4 like a village dance: Dm C F C | Dm C G Dm
    'syn:pad-day': { root: 146.83, bpm: 92, bar: 6, scale: [0, 2, 3, 5, 7, 9, 10], vol: 0.62,
      prog: [[0, 3, 7], [-2, 2, 5], [3, 7, 10], [-2, 2, 5], [0, 3, 7], [-2, 2, 5], [5, 9, 12], [0, 3, 7]],
      arp: [0, 2, 1, 2, 3, 2], pad: 0.5, bass: [0], flute: 1, padCut: 1500 },
    // A aeolian, slow 4/4, dark and sparse: Am F Dm E
    'syn:pad-night': { root: 110, bpm: 58, bar: 8, scale: [0, 2, 3, 5, 7, 8, 10], vol: 0.6,
      prog: [[0, 3, 7], [-4, 0, 3], [5, 8, 12], [7, 11, 14]],
      arp: [0, -1, -1, 2, -1, -1, 1, -1], arpOct: 24, pad: 0.75, bass: [0], drone: true, flute: 0.5, fluteLow: true, padCut: 800 },
    // C lydian, floating: C D/C Em D
    'syn:pad-wonder': { root: 130.81, bpm: 76, bar: 8, scale: [0, 2, 4, 6, 7, 9, 11], vol: 0.55,
      prog: [[0, 4, 7], [2, 6, 9], [4, 7, 11], [2, 6, 9]],
      arp: [0, 1, 2, 3, 2, 1, 3, 2], arpOct: 12, bells: true, pad: 0.6, bass: [0], flute: 0.6, padCut: 2400 },
    // D harmonic minor, driving 4/4: Dm Bb C A
    'syn:pad-fight': { root: 73.42, bpm: 116, bar: 8, scale: [0, 2, 3, 5, 7, 8, 11], vol: 0.6,
      prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [7, 11, 14]],
      ost: [0, 0, 12, 0, 0, 12, 0, 7], drums: [1, 0, 0, 2, 1, 0, 2, 0], pad: 0.45, brass: true, bass: [0], flute: 0, padCut: 1300 }
  };
  var KS_CACHE = {};
  function ksBuffer(c, f) { // Karplus-Strong plucked string, 2.6 s, cached by pitch
    var key = Math.round(f * 10); if (KS_CACHE[key]) return KS_CACHE[key];
    var sr = c.sampleRate, len = Math.floor(sr * 2.6), N = Math.max(2, Math.round(sr / f)), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), i, prev = 0;
    for (i = 0; i < N; i++) { var w = Math.random() * 2 - 1; prev = prev * 0.55 + w * 0.45; d[i] = prev; } // softened pick
    var decay = f > 600 ? 0.993 : 0.997;
    for (i = N; i < len; i++) d[i] = decay * 0.5 * (d[i - N] + d[i - N + 1 < i ? i - N + 1 : i - N]);
    var peak = 0; for (i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i])); if (peak > 0) for (i = 0; i < len; i++) d[i] /= peak;
    KS_CACHE[key] = b; return b;
  }
  function musicBed(id, out) {
    var c = AU.ctx, cfg = MOODS[id], nodes = [], alive = true;
    var bus = c.createGain(); bus.gain.value = cfg.vol; bus.connect(out);
    var rv = c.createConvolver(); rv.buffer = AU.ir; var rg = c.createGain(); rg.gain.value = 0.5; rv.connect(rg); rg.connect(bus);
    var echo = c.createDelay(2), eg = c.createGain(); echo.delayTime.value = 60 / cfg.bpm * 0.75; eg.gain.value = 0.28; echo.connect(eg); eg.connect(echo); eg.connect(bus);
    var padF = c.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = cfg.padCut; padF.Q.value = 0.5; padF.connect(bus); padF.connect(rv);
    var lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.05; lg.gain.value = cfg.padCut * 0.25; lfo.connect(lg); lg.connect(padF.frequency); lfo.start(); nodes.push(lfo);
    var dry = c.createGain(); dry.gain.value = 1; dry.connect(bus); dry.connect(rv);
    var wet = c.createGain(); wet.gain.value = 1; wet.connect(bus); wet.connect(rv); wet.connect(echo);
    function hz(semi) { return cfg.root * Math.pow(2, semi / 12); }
    function track(src, g) { nodes.push(src); src.onended = function () { var i = nodes.indexOf(src); if (i >= 0) nodes.splice(i, 1); try { g.disconnect(); } catch (e) {} }; }
    function env(g, t, a, hold, r, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); }
    function osc(type, f, t, a, hold, r, peak, dest, detune) { var o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune || 0; env(g, t, a, hold, r, peak); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + hold + r + 0.05); track(o, g); return o; }
    function pluck(semi, t, vel, dest) { var s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = ksBuffer(c, hz(semi)); f.type = 'lowpass'; f.frequency.value = 2600; g.gain.value = 0.32 * vel; s.connect(f); f.connect(g); g.connect(dest || wet); s.start(t); s.stop(t + 2.6); track(s, g); }
    function bell(semi, t, vel) { [1, 2, 3.01].forEach(function (m, i) { osc('sine', hz(semi) * m, t, 0.004, 0, 2.4 / (i + 1), 0.08 * vel / (i + 1), wet); }); }
    function pad(ch, t, dur) { ch.forEach(function (sm) { var f = hz(sm + 12); osc('triangle', f, t, Math.min(1.6, dur * 0.3), dur * 0.55, 1.8, 0.05 * cfg.pad, padF, -4); osc('sine', f, t, Math.min(1.6, dur * 0.3), dur * 0.55, 1.8, 0.05 * cfg.pad, padF, 4); }); }
    function brass(ch, t, dur) { ch.forEach(function (sm) { osc('sawtooth', hz(sm + 12), t, 0.25, dur * 0.6, 0.8, 0.022, padF, -3); osc('sawtooth', hz(sm + 12), t, 0.25, dur * 0.6, 0.8, 0.022, padF, 3); }); }
    function bass(sm, t, dur) { osc('sine', hz(sm - 12), t, 0.04, dur * 0.7, 0.5, 0.22, dry); osc('triangle', hz(sm - 12), t, 0.04, dur * 0.5, 0.4, 0.06, dry); }
    function drone(t, dur) { osc('sine', hz(-12), t, 2, dur, 2, 0.08, padF); osc('sine', hz(-5), t, 2, dur, 2, 0.04, padF); }
    function flute(semi, t, dur, vel) {
      var f = hz(semi), o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sine'; o.frequency.value = f; v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.5, dur)); v.connect(vg); vg.connect(o.frequency);
      lp.type = 'lowpass'; lp.frequency.value = 3200; var peak = 0.11 * vel;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.08); g.gain.setValueAtTime(peak * 0.85, t + Math.max(0.1, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
      o.connect(lp); lp.connect(g); g.connect(wet); var o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'triangle'; o2.frequency.value = f * 2; g2.gain.value = 0.12; o2.connect(g2); g2.connect(lp);
      [o, o2, v].forEach(function (x) { x.start(t); x.stop(t + dur + 0.3); }); track(o, g); track(o2, g2); track(v, vg);
    }
    function drum(kind, t) {
      var o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(kind === 1 ? 120 : 190, t); o.frequency.exponentialRampToValueAtTime(kind === 1 ? 48 : 90, t + 0.18);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 1 ? 0.55 : 0.28, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 1 ? 0.45 : 0.25));
      o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.5); track(o, g);
      var s = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain(); s.buffer = AU.noise; sf.type = 'bandpass'; sf.frequency.value = kind === 1 ? 300 : 1200; sf.Q.value = 0.8;
      sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(kind === 1 ? 0.12 : 0.1, t + 0.004); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      s.connect(sf); sf.connect(sg); sg.connect(dry); s.start(t, Math.random()); s.stop(t + 0.15); track(s, sg);
    }
    // ----- melody: four-bar phrases built from chord tones and scale steps, repeated with a cadence -----
    function scaleNotes(lo, hi) { var out = []; for (var o = -24; o <= 36; o += 12) cfg.scale.forEach(function (s) { var n = s + o; if (n >= lo && n <= hi) out.push(n); }); return out.sort(function (a, b) { return a - b; }); }
    var MEL = scaleNotes(cfg.fluteLow ? 7 : 12, cfg.fluteLow ? 24 : 31);
    var RHY = cfg.bar === 6 ? [[0, 2, 4], [0, 3, 4], [0, 2, 3, 4], [0, 4]] : [[0, 2, 4, 6], [0, 3, 4, 6], [0, 4], [0, 2, 3, 4, 6], [0, 6]];
    function nearest(list, x) { var b = list[0]; list.forEach(function (n) { if (Math.abs(n - x) < Math.abs(b - x)) b = n; }); return b; }
    function makePhrase(startBar) {
      var ph = [], last = MEL[Math.floor(MEL.length / 2)];
      for (var b = 0; b < 4; b++) {
        var ch = cfg.prog[(startBar + b) % cfg.prog.length], r = RHY[Math.floor(Math.random() * RHY.length)];
        if (b === 3) r = [0, cfg.bar === 6 ? 3 : 4];
        var notes = r.map(function (st, k) {
          var n;
          if (k === 0) { var tones = MEL.filter(function (m) { return ch.some(function (cn) { return ((m - cn) % 12 + 12) % 12 === 0; }); }); n = nearest(tones.length ? tones : MEL, last); }
          else { var i = MEL.indexOf(nearest(MEL, last)), dir = Math.random() < 0.5 ? -1 : 1; if (i + dir < 0 || i + dir >= MEL.length) dir = -dir; n = MEL[Math.max(0, Math.min(MEL.length - 1, i + dir * (Math.random() < 0.25 ? 2 : 1)))]; }
          last = n; return [st, n];
        });
        ph.push(notes);
      }
      return ph;
    }
    function cadence(ph, startBar) { // second time: end on the root of the last chord
      var c2 = JSON.parse(JSON.stringify(ph)), lastBar = c2[3], ch = cfg.prog[(startBar + 3) % cfg.prog.length];
      lastBar[lastBar.length - 1][1] = nearest(MEL.filter(function (m) { return ((m - ch[0]) % 12 + 12) % 12 === 0; }), lastBar[lastBar.length - 1][1]);
      return c2;
    }
    var spb = 60 / cfg.bpm / 2, barDur = spb * cfg.bar, t0 = c.currentTime + 0.1, barNo = 0, phrase = null, phraseStart = 0;
    function playBar(n, t) {
      var ch = cfg.prog[n % cfg.prog.length];
      if (cfg.pad && n % 2 === 0) pad(ch, t, barDur * 2);
      if (cfg.brass && n % 2 === 0) brass(ch, t, barDur * 2);
      if (cfg.drone && n % 4 === 0) drone(t, barDur * 4);
      if (cfg.bass) bass(ch[0], t, cfg.ost ? barDur / 2 : barDur);
      if (cfg.ost) { cfg.ost.forEach(function (o, i) { var tt = t + i * spb; osc('sawtooth', hz(ch[0] + o), tt, 0.005, spb * 0.35, 0.12, 0.045, padF); }); if (cfg.bass) bass(ch[0], t + barDur / 2, barDur / 2); }
      if (cfg.drums) { var fill = n % 8 === 7; cfg.drums.forEach(function (k, i) { if (k || (fill && i > 4)) drum(k || 2, t + i * spb); }); }
      if (cfg.arp) cfg.arp.forEach(function (k, i) {
        if (k < 0) return; var tt = t + i * spb, sm = ch[k % ch.length] + 12 * Math.floor(k / ch.length) + (cfg.arpOct || 0);
        if (cfg.bells) bell(sm + 12, tt, i === 0 ? 1 : 0.7); else pluck(sm, tt, i === 0 ? 1 : 0.75);
      });
      // flute: phrase A (bars 0-3), A with cadence (4-7), rest (8-11), new phrase from bar 12 …
      if (cfg.flute && Math.random() <= 1) {
        var cyc = n % 12;
        if (cyc === 0) { phrase = makePhrase(n); phraseStart = n; }
        if (phrase && cyc < 8 && (cfg.flute >= 1 || n % 24 < 12)) {
          var ph = cyc < 4 ? phrase : cadence(phrase, phraseStart), bar = ph[cyc % 4];
          bar.forEach(function (nt, k) { var nextSt = k + 1 < bar.length ? bar[k + 1][0] : cfg.bar, dur = (nextSt - nt[0]) * spb * 0.95; flute(nt[1], t + nt[0] * spb, dur, k === 0 ? 1 : 0.85); });
        }
      }
    }
    function tick() {
      if (!alive) return; var now = c.currentTime;
      while (t0 + barNo * barDur < now + 1.2) { playBar(barNo, t0 + barNo * barDur); barNo++; }
    }
    tick(); var timer = setInterval(tick, 250);
    return function () { alive = false; clearInterval(timer); nodes.slice().forEach(function (o) { try { o.stop(); } catch (e) {} }); };
  }
  function synFx(id) {
    var c = AU.ctx, t = c.currentTime, out = AU.bus.fx;
    function env(g, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak || 0.6, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function osc(type, f1, f2, a, d, peak) { var o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); env(g, a, d, peak); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05); }
    function nz(ftype, freq, a, d, peak, rate) { var s = c.createBufferSource(); s.buffer = AU.noise; s.playbackRate.value = rate || 1; var f = c.createBiquadFilter(); f.type = ftype; f.frequency.value = freq; var g = c.createGain(); env(g, a, d, peak); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.05); }
    switch (id) {
      case 'syn:hit': nz('lowpass', 900, 0.003, 0.18, 0.9); osc('sine', 180, 50, 0.003, 0.2, 0.8); break;
      case 'syn:door': osc('sawtooth', 90, 140, 0.05, 0.6, 0.25); nz('bandpass', 400, 0.05, 0.7, 0.35, 0.4); break;
      case 'syn:bell': [1, 2.76, 5.4].forEach(function (m, i) { osc('sine', 392 * m, 0, 0.004, 2.8 / (i + 1), 0.4 / (i + 1)); }); break;
      case 'syn:thunder': nz('lowpass', 220, 0.2, 3.2, 1.0, 0.35); osc('sine', 60, 30, 0.1, 2.5, 0.6); break;
      case 'syn:sparkle': [0, 1, 2, 3, 4, 5].forEach(function (k) { setTimeout(function () { var tt = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 1200 + Math.random() * 2200; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.25, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.35); o.connect(g); g.connect(out); o.start(tt); o.stop(tt + 0.4); }, k * 70); }); break;
      case 'syn:crack': nz('highpass', 2000, 0.002, 0.12, 1.0, 2); osc('square', 220, 70, 0.002, 0.1, 0.3); break;
      case 'syn:hiss': nz('highpass', 3500, 0.05, 0.5, 0.5, 1.5); break;
      case 'syn:thud': osc('sine', 90, 35, 0.004, 0.3, 1.0); break;
      case 'syn:fanfare': [[392, 0], [523, 0.14], [659, 0.28], [784, 0.46]].forEach(function (n) { setTimeout(function () { var tt = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = n[0]; var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.3, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.5); o.connect(f); f.connect(g); g.connect(out); o.start(tt); o.stop(tt + 0.55); }, n[1] * 1000); }); break;
    }
  }

  /* ----- Kanäle ----- */
  // a looping <audio> through Web Audio: source -> trim (fixed level) -> gain (fades) -> bus
  function mediaSource(u, bus, trim) {
    var el = new Audio(); el.src = u; el.loop = true; el.crossOrigin = 'anonymous'; el.preload = 'auto';
    var src = AU.ctx.createMediaElementSource(el), t = AU.ctx.createGain(), g = AU.ctx.createGain(); t.gain.value = trim == null ? 1 : trim;
    src.connect(t); t.connect(g); g.connect(bus);
    el.play().catch(function () {});
    return { gain: g, el: el, stop: function () { try { el.pause(); src.disconnect(); } catch (e) {} } };
  }
  function mkSource(id, bus) {
    // liefert Promise<{stop(), el?}> ; Schleife
    // own music for a mood (Sound → Musik je Stimmung) replaces the built-in piece in every scene
    var own = (MOODS[id] || REC[id]) && ST.moodMusic[id] && libMeta(ST.moodMusic[id]);
    if (own) return getUrl(own.id).then(function (u) { if (!u) return null; var h = mediaSource(u, bus); h.own = true; return h; });
    var bp = SND[id] && SND[id].loop && sndBuffer(id);
    if (bp) return bp.then(function (buf) {
      if (!buf) { var gs = AU.ctx.createGain(); gs.connect(bus); return { gain: gs, stop: SYN_LOOPS[id](gs) }; }
      var s = AU.ctx.createBufferSource(), g = AU.ctx.createGain(); g.gain.value = 0.0001; s.buffer = buf; s.loop = true; s.connect(g); g.connect(bus);
      s.start(0, Math.random() * buf.duration); // a different place each time, so the loop is not heard twice the same
      return { gain: g, stop: function () { try { s.stop(); } catch (e) {} } };
    });
    var ru = REC[id] && recUrl(id);
    if (ru) return Promise.resolve(mediaSource(ru, bus, REC[id].trim));
    if (MOODS[id] || REC[id]) { var g0 = AU.ctx.createGain(); g0.connect(bus); var st = musicBed(MOODS[id] ? id : 'syn:pad-night', g0); return Promise.resolve({ gain: g0, stop: st }); }
    if (SYN_LOOPS[id]) { var g1 = AU.ctx.createGain(); g1.connect(bus); var st1 = SYN_LOOPS[id](g1); return Promise.resolve({ gain: g1, stop: st1 }); }
    return getUrl(id).then(function (u) { return u ? mediaSource(u, bus) : null; });
  }
  function fadeIn(node, to, sec) { var t = AU.ctx.currentTime; node.gain.cancelScheduledValues(t); node.gain.setValueAtTime(0.0001, t); node.gain.linearRampToValueAtTime(to, t + sec); }
  function fadeOut(h, sec) { if (!h) return; var t = AU.ctx.currentTime; h.gain.gain.cancelScheduledValues(t); h.gain.gain.setValueAtTime(h.gain.gain.value, t); h.gain.gain.linearRampToValueAtTime(0.0001, t + sec); setTimeout(function () { try { h.stop(); h.gain.disconnect(); } catch (e) {} }, sec * 1000 + 120); }
  var musicToken = 0;
  function playMusic(id, sec, force) {
    if (!auInit()) return; sec = sec == null ? 3 : sec;
    if (AU.music.id === id && !force) return;
    var tok = ++musicToken, old = AU.music.h; AU.music.id = id; AU.music.h = null; AU.music.t0 = Date.now();
    if (old) fadeOut(old, sec);
    renderNow();
    if (!id) return;
    mkSource(id, AU.bus.music).then(function (h) { if (!h) { toast('Musik nicht gefunden'); return; } if (tok !== musicToken) { h.stop(); return; } AU.music.h = h; fadeIn(h.gain, 1, sec); if (h.el) watchMusic(h, id, tok); });
  }
  /* A recording that does not start (blocked, a broken own file, no codec) used to stay silent without a word. After 5 s it is
     asked once more to play; after 7.5 s an own piece gives way to the built-in one and that one to the synthesised bed. */
  function watchMusic(h, id, tok) {
    var el = h.el, t0 = el.currentTime;
    function fine() { return !el.error && !el.paused && el.currentTime > t0 + 0.5; }
    function mine() { return tok === musicToken && AU.music.h === h && AU.ctx.state === 'running'; }
    setTimeout(function () {
      if (!mine() || fine()) return;
      if (!el.error) el.play().catch(function () {});
      setTimeout(function () {
        if (!mine() || fine()) return;
        var ru = h.own && REC[id] && recUrl(id), nh;
        if (ru) nh = mediaSource(ru, AU.bus.music, REC[id].trim);
        else if (MOODS[id] || REC[id]) { var g0 = AU.ctx.createGain(); g0.connect(AU.bus.music); nh = { gain: g0, stop: musicBed(MOODS[id] ? id : 'syn:pad-night', g0) }; }
        else { toast('Die Musik „' + soundName(id) + '“ lässt sich nicht abspielen.'); return; }
        h.stop(); try { h.gain.disconnect(); } catch (e) {}
        AU.music.h = nh; fadeIn(nh.gain, 1, 1); if (nh.el) watchMusic(nh, id, tok);
        toast('Die Musik „' + soundName(id) + '“ startet nicht. Es spielt ' + (ru ? 'das eingebaute Stück' : 'Ersatzmusik') + '.');
      }, 2500);
    }, 5000);
  }
  function setAtmo(ids, sec) {
    if (!auInit()) return; ids = (ids || []).filter(Boolean).slice(0, 3); // empty slots stay empty
    Object.keys(AU.atmo).forEach(function (k) { if (ids.indexOf(k) < 0) { fadeOut(AU.atmo[k].h, sec == null ? 2 : sec); delete AU.atmo[k]; } });
    ids.forEach(function (id) {
      if (AU.atmo[id]) return; var ent = AU.atmo[id] = { h: null };
      mkSource(id, AU.bus.atmo).then(function (h) { if (!h) { delete AU.atmo[id]; return; } if (AU.atmo[id] !== ent) { h.stop(); return; } ent.h = h; fadeIn(h.gain, ST.avol[id] == null ? 0.6 : ST.avol[id], 2); });
    });
    renderNow();
  }
  function setAtmoVol(id, v) { ST.avol[id] = v; saveST(); var e = AU.atmo[id]; if (e && e.h) e.h.gain.gain.setTargetAtTime(v, AU.ctx.currentTime, 0.05); }
  var fxBuf = {}, fxOn = {};
  function playFx(id, slotEl) {
    if (!id) return; auResume(); if (!AU.ctx) return;
    if (slotEl) { slotEl.classList.add('is-on'); setTimeout(function () { slotEl.classList.remove('is-on'); }, 450); }
    var go = function (buf) { var s = AU.ctx.createBufferSource(); s.buffer = buf; s.connect(AU.bus.fx); s.start(); };
    if (id.indexOf('syn:') === 0) { var bp = sndBuffer(id); if (!bp) return synFx(id); bp.then(function (buf) { if (buf) go(buf); else synFx(id); }); return; }
    if (fxBuf[id]) return go(fxBuf[id]);
    getBlob(id).then(function (b) { return b && b.arrayBuffer(); }).then(function (ab) { if (!ab) return; return new Promise(function (r, j) { AU.ctx.decodeAudioData(ab, r, j); }); }).then(function (buf) { if (buf) { fxBuf[id] = buf; go(buf); } }).catch(function () { toast('Effekt konnte nicht gelesen werden'); });
  }
  function duck(on) {
    AU.ducked = on; $('#duckBtn').setAttribute('aria-pressed', String(on));
    if (AU.ctx) { AU.bus.music.gain.setTargetAtTime(musicGain(), AU.ctx.currentTime, 0.25); AU.bus.atmo.gain.setTargetAtTime(on ? 0.5 : 1, AU.ctx.currentTime, 0.25); }
  }
  function panic() {
    if (!AU.ctx) return; var t = AU.ctx.currentTime, m = AU.master.gain;
    m.cancelScheduledValues(t); m.setValueAtTime(m.value, t); m.linearRampToValueAtTime(0.0001, t + 2);
    setTimeout(function () {
      playMusic(null, 0.01); setAtmo([], 0.01);
      setTimeout(function () { setMaster(); }, 600); // after the sources are stopped (fadeOut stops them 120 ms later)
    }, 2100);
    toast('Alles wird ausgeblendet …');
  }
  function renderNow() {
    var nm = AU.music.id ? soundName(AU.music.id) : 'Stille', at = Object.keys(AU.atmo).map(soundName);
    $('#nowPlay').innerHTML = '<b>Musik</b><span>' + esc(nm) + '</span>' + (at.length ? ' · <b>Atmosphäre</b><span>' + esc(at.join(', ')) + '</span>' : '');
    if (typeof renderSoundView === 'function') renderSoundView();
  }
  function applyScenePlan(i, combat) {
    var cf = sceneCfg(i);
    playMusic(combat && cf.comb ? cf.comb : cf.music, 3);
    setAtmo(cf.atmo);
  }
