
  /* ================= m7: Heldinnen-Bögen (printable character sheets) ================= */
  var SHEET_SKILLS = [['Akrobatik', 1], ['Arkane Kunde', 3], ['Athletik', 0], ['Auftreten', 5], ['Einschüchtern', 5], ['Einsicht', 4], ['Fingerfertigkeit', 1], ['Geschichte', 3], ['Heilkunde', 4], ['Heimlichkeit', 1], ['Mit Tieren umgehen', 4], ['Nachforschungen', 3], ['Naturkunde', 3], ['Religion', 3], ['Täuschen', 5], ['Überlebenskunst', 4], ['Überzeugen', 5], ['Wahrnehmung', 4]];
  var SHEET_ABFULL = ['Stärke', 'Geschicklichkeit', 'Konstitution', 'Intelligenz', 'Weisheit', 'Charisma'];
  var SHEET_ABHINT = ['heben, schlagen', 'flink, zielen', 'aushalten', 'wissen, rätseln', 'bemerken, spüren', 'reden, auftreten'];
  var SHEET_TRACK = [[/Durchatmen/, 'Durchatmen', 2, 'kurze Rast: 1 zurück'], [/2 Zauberplätze/, 'Zauberplätze', 2, 'lange Rast: alle zurück'], [/Bardische Inspiration/, 'Bardische Inspiration', 3, 'lange Rast: alle zurück'], [/Jägermal/, 'Jägermal', 2, 'lange Rast: alle zurück']];
  function sheetLantern(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 24 34" aria-hidden="true"><path d="M9 4h6M12 1v3M7 7h10l-1 3H8zM8 10h8v15H8zM6 25h12l-1 3H7zM12 14c2 2.5 2.5 4 2.5 5.3a2.5 2.5 0 0 1-5 0c0-1.3.5-2.8 2.5-5.3z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M8 10l-2 15M16 10l2 15" fill="none" stroke="currentColor" stroke-width=".6"/></svg>';
  }
  function sheetSign(n) { return n < 0 ? '−' + Math.abs(n) : '+' + n; }
  function sheetParseSk(h) {
    var saves = {}, skills = {}, other = [];
    h.sk.split(' · ').forEach(function (part) {
      if (/^Rettungswürfe /.test(part)) {
        part.replace(/^Rettungswürfe /, '').split(', ').forEach(function (t) { var m = t.match(/^(\S+) (\S+)$/); if (m) saves[m[1]] = m[2]; });
        return;
      }
      part.split(', ').forEach(function (t) {
        var m = t.match(/^(.+?) ([+−-]\d+)(?: \((.+)\))?$/);
        var known = m && SHEET_SKILLS.some(function (s) { return s[0] === m[1]; });
        if (known) skills[m[1]] = { v: m[2], note: m[3] || '' }; else other.push(t);
      });
    });
    return { saves: saves, skills: skills, other: other };
  }
  function sheetParseAtk(t) {
    var m = t.match(/^(.+?) ([+−-]\d+), (?:([\d,/]+ m), )?(\d+W\d+(?:[+−-]\d+)?) ([^.]+)\.\s*(.*)$/);
    if (m) return { n: m[1], b: m[2], r: m[3] || 'Nahkampf', d: m[4] + ' ' + m[5], x: m[6] };
    var c = t.indexOf(': ');
    if (c > 0) { var p = t.slice(c + 2).split(', '); return { n: t.slice(0, c), b: p[0], r: '', d: p[1] || '', x: p.slice(2).join(', ') }; }
    return { n: t, b: '', r: '', d: '', x: '' };
  }
  function sheetBoxes(n, cls) { var s = ''; for (var i = 0; i < n; i++) s += '<i class="' + cls + '"></i>'; return s; }
  function sheetLines(n) { var s = ''; for (var i = 0; i < n; i++) s += '<div class="sh-wl"></div>'; return s; }
  function sheetFeat(t) {
    var c = t.search(/[:.]/);
    if (c > 0 && c < 34) return '<b>' + esc(t.slice(0, c + 1)) + '</b>' + esc(t.slice(c + 1));
    return esc(t);
  }
  function sheetHtml(h) {
    var pl = (typeof PLAYERS !== 'undefined' && PLAYERS && PLAYERS[h.n]) || {};
    var parts = h.s.split(' · '), sk = sheetParseSk(h), g = typeof heroG === 'function' ? heroG(h.n) : 'f';
    var head = '<header class="sh-head"><div class="sh-title">' + sheetLantern('sh-lamp') +
      '<div class="sh-namef"><div class="sh-brand">' + (g === 'm' ? 'Heldenbogen' : 'Heldinnen-Bogen') + ' <small>Die Laterne von Eulenbach</small></div><div class="sh-name">' + esc(pl.hero || '') + '</div><span class="sh-lbl">' + (g === 'm' ? 'Name des Helden' : 'Name der Heldin') + '</span></div></div>' +
      '<div class="sh-meta">' +
      [['Klasse', gform(h.clsName || h.n, g)], ['Volk', gform(parts[0] || '', g)], ['Hintergrund', gform(parts[1] || '', g)], ['Stufe', '1'], [g === 'm' ? 'Spieler' : 'Spielerin', pl.player || ''], ['Rolle in der Gruppe', parts[2] || '']].map(function (f) {
        return '<div><div class="sh-val">' + esc(f[1]) + '</div><span class="sh-lbl">' + f[0] + '</span></div>';
      }).join('') + '</div></header>';
    var abil = '<div class="sh-col sh-abil">' + h.ab.map(function (v, i) {
      return '<div class="sh-ab"><span class="sh-abn">' + SHEET_ABFULL[i] + '</span><b class="sh-mod">' + amod(v) + '</b><span class="sh-score">' + v + '</span><span class="sh-hint">' + SHEET_ABHINT[i] + '</span></div>';
    }).join('') + '<div class="sh-pp"><b>' + h.pp + '</b><span>Passive Wahrnehmung</span></div></div>';
    var saves = ABN.map(function (a, i) {
      var tr = sk.saves[a];
      return '<li><i class="sh-dot' + (tr ? ' on' : '') + '"></i><b>' + (tr || amod(h.ab[i])) + '</b> ' + SHEET_ABFULL[i] + '</li>';
    }).join('');
    var skills = SHEET_SKILLS.map(function (s) {
      var tr = sk.skills[s[0]];
      return '<li><i class="sh-dot' + (tr ? ' on' : '') + (tr && tr.note ? ' ex' : '') + '"></i><b>' + (tr ? tr.v : amod(h.ab[s[1]])) + '</b> ' + esc(s[0]) + ' <small>(' + ABN[s[1]] + ')</small></li>';
    }).join('');
    var colB = '<div class="sh-col sh-skills">' +
      '<div class="sh-mini"><b>+2</b><span>Übungsbonus</span></div>' +
      '<div class="sh-box"><h4>Rettungswürfe</h4><ul class="sh-list">' + saves + '</ul><p class="sh-tip">● = geübt. Würfel W20 + Zahl, wenn Dir Gefahr droht.</p></div>' +
      '<div class="sh-box"><h4>Fertigkeiten</h4><ul class="sh-list">' + skills + '</ul><p class="sh-tip">W20 + Zahl. Je höher, desto besser.' + (Object.keys(sk.skills).some(function (k) { return sk.skills[k].note; }) ? ' ◉ = Expertise.' : '') + '</p>' +
      (sk.other.length ? '<p class="sh-other"><b>Werkzeug:</b> ' + esc(sk.other.join(', ')) + '</p>' : '') + '</div></div>';
    var shield = '<div class="sh-stat sh-ac"><svg viewBox="0 0 60 70" aria-hidden="true"><path d="M30 3 L56 11 C56 40 46 58 30 67 C14 58 4 40 4 11 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M30 7 L52 14 C52 40 43 55 30 63 C17 55 8 40 8 14 Z" fill="none" stroke="currentColor" stroke-width=".5"/></svg><b>' + h.ac + '</b><span>Rüstungs-<br>klasse</span></div>';
    var atk = h.a.map(sheetParseAtk).map(function (a) {
      return '<tr><td><b>' + esc(a.n) + '</b>' + (a.x ? '<small>' + esc(a.x) + '</small>' : '') + '</td><td class="c">' + esc(a.b) + '</td><td>' + esc(a.d) + (a.r ? '<small>' + esc(a.r) + '</small>' : '') + '</td></tr>';
    }).join('') + '<tr class="blank"><td></td><td></td><td></td></tr>';
    var colC = '<div class="sh-col sh-core">' +
      '<div class="sh-trio">' + shield +
      '<div class="sh-stat"><b>' + sheetSign(h.ini) + '</b><span>Initiative</span></div>' +
      '<div class="sh-stat"><b>' + esc(h.speed) + '</b><span>Bewegung</span></div></div>' +
      '<p class="sh-tip c">RK: So schwer bist Du zu treffen. · Initiative: Wer zuerst dran ist. · Bewegung: so weit pro Zug.</p>' +
      '<div class="sh-box sh-hp"><h4>Trefferpunkte <span class="sh-max">Maximum <b>' + h.hp + '</b></span></h4>' +
      '<div class="sh-hpticks">' + sheetBoxes(h.hp, 'sh-sq') + '</div>' +
      '<p class="sh-tip">Für jeden Schaden ein Kästchen ankreuzen, bei Heilung wieder radieren. Bei 0 fällst Du um.</p>' +
      '<div class="sh-temp"><span>Vorübergehende TP</span><i></i></div></div>' +
      '<div class="sh-duo"><div class="sh-box"><h4>Todesrettungswürfe</h4>' +
      '<div class="sh-ds"><span>Erfolge</span>' + sheetBoxes(3, 'sh-ring') + '</div><div class="sh-ds"><span>Fehlschläge</span>' + sheetBoxes(3, 'sh-ring') + '</div>' +
      '<p class="sh-tip">Bei 0 TP: W20. 10 oder mehr = Erfolg.</p></div>' +
      '<div class="sh-box sh-insp"><h4>Heldenhafte Inspiration</h4><i class="sh-sq big"></i><p class="sh-tip">Einmal einen Würfel neu würfeln.</p></div></div>' +
      '<div class="sh-box"><h4>Angriffe und Zaubertricks</h4><table class="sh-atk"><thead><tr><th>Waffe / Zauber</th><th>Bonus</th><th>Schaden</th></tr></thead><tbody>' + atk + '</tbody></table>' +
      '<p class="sh-tip">Angriff: W20 + Bonus. Erreichst Du die RK, triffst Du. Dann würfelst Du den Schaden.</p></div>' +
      '<div class="sh-box sh-turn"><h4>Dein Zug</h4><p><b>Bewegung</b> + <b>1 Aktion</b> + vielleicht <b>1 Bonusaktion</b>.</p>' +
      '<p class="sh-acts">Aktionen: Angreifen · Zaubern · Spurten · Verstecken · Helfen · Etwas benutzen</p><p class="sh-tip">Eine Bonusaktion hast Du nur, wenn eine Fähigkeit oder ein Zauber es erlaubt.</p></div></div>';
    var allF = h.f.join(' ');
    var trk = h.res ? h.res.map(function (r) { return [null, r[0], r[1], r[2] + ': alle zurück']; }) : SHEET_TRACK.filter(function (t) { return t[0].test(allF); });
    var track = trk.map(function (t) {
      return '<div class="sh-trk"><span><b>' + t[1] + '</b> <small>' + t[3] + '</small></span><span>' + sheetBoxes(t[2], 'sh-ring') + '</span></div>';
    }).join('');
    var colD = '<div class="sh-col sh-feat"><div class="sh-box sh-fill"><h4>Fähigkeiten und Zauber</h4>' +
      (track ? '<div class="sh-track">' + track + '<p class="sh-tip">Benutzt? Kreis ausmalen. Nach der Rast wieder frei.</p></div>' : '') +
      h.f.map(function (t) { return '<p>' + sheetFeat(gformPrefix(t, g)) + '</p>'; }).join('') +
      '<div class="sh-notes"><span class="sh-lbl">Notizen</span>' + sheetLines(4) + '</div></div></div>';
    var inv = START_INV[h.n] || [];
    var foot = '<div class="sh-foot"><div class="sh-box sh-inv"><h4>Ausrüstung <span class="sh-gold">Gold <b>' + (typeof INV !== 'undefined' && INV[h.n] ? INV[h.n].gold : (h.gold != null ? h.gold : 10)) + '</b> GM</span></h4>' +
      '<ul>' + inv.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul>' + sheetLines(Math.max(3, 13 - inv.length)) + '</div>' +
      '<div class="sh-box sh-rp"><h4>Wer bist Du?</h4>' +
      [['Ich bin an der Abenteuerschule, weil …', 2], ['Mit … bin ich am längsten befreundet, weil …', 2], ['Davor habe ich Angst:', 2], ['Aussehen', 2]].map(function (q) {
        return '<div class="sh-q"><span>' + q[0] + '</span>' + sheetLines(q[1]) + '</div>';
      }).join('') + '</div></div>';
    return '<section class="sh">' + head + '<div class="sh-main">' + abil + colB + colC + colD + '</div>' + foot +
      '<footer class="sh-sig">' + sheetLantern('sh-lamp sm') + 'Die Laterne von Eulenbach · Abenteuerschule · D&amp;D 2024</footer></section>';
  }
  var SHEET_CSS = [
    '#sheetPrint{display:none}',
    '@page{size:A4 portrait;margin:8mm}',
    '@media print{',
    'html.print-sheets,html.print-sheets body{background:#fff!important;height:auto!important;overflow:visible!important;color:#1a1410}',
    'html.print-sheets body>*:not(#sheetPrint){display:none!important}',
    'html.print-sheets #sheetPrint{display:block!important}',
    '}',
    '#sheetPrint{color:#1a1410;font-family:var(--font-body);font-size:8.6pt;line-height:1.22;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
    '#sheetPrint *{box-sizing:border-box}',
    '#sheetPrint .sh{width:194mm;height:280mm;padding:0 .4mm;display:flex;flex-direction:column;gap:2.4mm;break-after:page;page-break-after:always;overflow:hidden;position:relative}',
    '#sheetPrint .sh:last-child{break-after:auto;page-break-after:auto}',
    '#sheetPrint h4{font-family:var(--font-display);font-size:7.6pt;letter-spacing:.06em;text-transform:uppercase;margin:0 0 1.2mm;font-weight:700;display:flex;justify-content:space-between;align-items:baseline;border-bottom:.2mm solid #1a1410;padding-bottom:.6mm}',
    '#sheetPrint p{margin:0 0 1.2mm}',
    '#sheetPrint .sh-lbl{display:block;font-family:var(--font-display);font-size:6.4pt;letter-spacing:.08em;text-transform:uppercase;color:#4a3b2c}',
    '#sheetPrint .sh-tip{font-style:italic;font-size:7.2pt;color:#3e3226;margin:1mm 0 0;line-height:1.2}',
    '#sheetPrint .sh-tip.c{text-align:center;margin:0}',
    '#sheetPrint .sh-box{border:.25mm solid #1a1410;border-radius:2mm;padding:1.6mm 2mm}',
    '#sheetPrint .sh-head{display:grid;grid-template-columns:72mm minmax(0,1fr);gap:4mm;align-items:end;border-bottom:.5mm double #1a1410;padding-bottom:2mm}',
    '#sheetPrint .sh-title{display:flex;align-items:flex-end;gap:2.5mm}',
    '#sheetPrint .sh-lamp{width:9mm;height:13mm;flex:none;color:#1a1410}',
    '#sheetPrint .sh-lamp.sm{width:3mm;height:4.2mm;vertical-align:-1mm;margin-right:1.2mm}',
    '#sheetPrint .sh-namef{flex:1}',
    '#sheetPrint .sh-brand small{display:block;font-family:var(--font-body);font-style:italic;text-transform:none;letter-spacing:0;font-weight:400;font-size:8.4pt;margin-top:.5mm}',
    '#sheetPrint .sh-brand{font-family:var(--font-display);font-size:10pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin-bottom:3mm}',
    '#sheetPrint .sh-name{font-family:var(--font-display);font-size:17pt;font-weight:700;min-height:10mm;border-bottom:.3mm solid #1a1410;padding:0 1mm;line-height:10mm}',
    '#sheetPrint .sh-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.6mm 3mm;border:.25mm solid #1a1410;border-radius:2mm;padding:1.8mm 2.5mm}',
    '#sheetPrint .sh-val{font-size:10pt;font-weight:600;min-height:5mm;border-bottom:.2mm solid #8a7a66;line-height:5mm;white-space:nowrap;overflow:hidden}',
    '#sheetPrint .sh-main{display:grid;grid-template-columns:24mm 45mm 64mm minmax(0,1fr);gap:2.2mm;flex:1;min-height:0}',
    '#sheetPrint .sh-col{display:flex;flex-direction:column;gap:2mm;min-height:0;min-width:0}',
    '#sheetPrint .sh-ab{border:.25mm solid #1a1410;border-radius:2.5mm;text-align:center;padding:1.2mm .5mm 1mm;position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center}',
    '#sheetPrint .sh-abn{font-family:var(--font-display);font-size:5.6pt;font-weight:700;letter-spacing:.04em;text-transform:uppercase}',
    '#sheetPrint .sh-mod{font-family:var(--font-display);font-size:17pt;line-height:1.1}',
    '#sheetPrint .sh-score{border:.25mm solid #1a1410;border-radius:50%;min-width:9mm;padding:0 1.4mm;font-size:9pt;font-weight:600;line-height:4.6mm;background:#fff}',
    '#sheetPrint .sh-hint{font-style:italic;font-size:6.2pt;color:#3e3226;margin-top:.5mm;line-height:1}',
    '#sheetPrint .sh-pp,#sheetPrint .sh-mini{border:.25mm solid #1a1410;border-radius:2mm;display:flex;align-items:center;gap:1.5mm;padding:1mm 1.5mm}',
    '#sheetPrint .sh-pp{flex-direction:column;gap:0;text-align:center;font-size:6.4pt;line-height:1.1}',
    '#sheetPrint .sh-pp b,#sheetPrint .sh-mini b{font-family:var(--font-display);font-size:12pt;line-height:1.1}',
    '#sheetPrint .sh-mini span{font-family:var(--font-display);font-size:6.6pt;text-transform:uppercase;letter-spacing:.06em}',
    '#sheetPrint .sh-mini b{border:.25mm solid #1a1410;border-radius:50%;width:8mm;height:8mm;display:grid;place-items:center;font-size:10pt}',
    '#sheetPrint .sh-list{list-style:none;margin:0;padding:0}',
    '#sheetPrint .sh-list li{display:flex;align-items:baseline;gap:1.2mm;border-bottom:.15mm solid #cfc4b4;padding:.15mm 0;white-space:nowrap;font-size:8.2pt}',
    '#sheetPrint .sh-list b{display:inline-block;min-width:5mm;text-align:right;border-bottom:.2mm solid #1a1410}',
    '#sheetPrint .sh-list small{color:#4a3b2c;font-size:6.4pt}',
    '#sheetPrint .sh-dot{width:2.3mm;height:2.3mm;border:.25mm solid #1a1410;border-radius:50%;flex:none;align-self:center}',
    '#sheetPrint .sh-dot.on{background:#1a1410}',
    '#sheetPrint .sh-dot.ex{box-shadow:0 0 0 .5mm #fff,0 0 0 .75mm #1a1410}',
    '#sheetPrint .sh-other{font-size:7.6pt;margin-top:1mm}',
    '#sheetPrint .sh-skills .sh-box{flex:none}',
    '#sheetPrint .sh-skills .sh-box:last-child{flex:1}',
    '#sheetPrint .sh-trio{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm}',
    '#sheetPrint .sh-stat{border:.25mm solid #1a1410;border-radius:2mm;text-align:center;padding:1.5mm .5mm 1mm;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:19mm;position:relative}',
    '#sheetPrint .sh-stat b{font-family:var(--font-display);font-size:15pt;line-height:1.15}',
    '#sheetPrint .sh-stat span{font-family:var(--font-display);font-size:5.8pt;text-transform:uppercase;letter-spacing:.05em}',
    '#sheetPrint .sh-ac{border:0}',
    '#sheetPrint .sh-ac svg{position:absolute;inset:0;width:100%;height:100%;color:#1a1410}',
    '#sheetPrint .sh-ac b,#sheetPrint .sh-ac span{position:relative}',
    '#sheetPrint .sh-ac span{font-size:4.8pt;line-height:1.05;margin-bottom:3mm}',
    '#sheetPrint .sh-max{font-family:var(--font-body);text-transform:none;letter-spacing:0;font-size:8pt;font-weight:400}',
    '#sheetPrint .sh-max b{font-family:var(--font-display);font-size:12pt;border:.25mm solid #1a1410;border-radius:1mm;padding:0 1.6mm;margin-left:1mm}',
    '#sheetPrint .sh-hpticks{display:flex;flex-wrap:wrap;gap:.8mm;margin:1mm 0}',
    '#sheetPrint .sh-sq{display:inline-block;width:3.6mm;height:3.6mm;border:.25mm solid #1a1410;border-radius:.4mm}',
    '#sheetPrint .sh-sq.big{width:8mm;height:8mm;border-radius:1mm;display:block;margin:1mm auto}',
    '#sheetPrint .sh-temp{display:flex;align-items:end;gap:2mm;font-size:7.4pt;margin-top:1mm}',
    '#sheetPrint .sh-temp i{flex:1;border-bottom:.2mm solid #1a1410;height:4mm}',
    '#sheetPrint .sh-duo{display:grid;grid-template-columns:1.45fr 1fr;gap:2mm}',
    '#sheetPrint .sh-insp{text-align:center}',
    '#sheetPrint .sh-insp h4{justify-content:center;font-size:5.6pt;letter-spacing:.02em}',
    '#sheetPrint .sh-insp{padding-left:1.2mm;padding-right:1.2mm}',
    '#sheetPrint .sh-ds{display:flex;align-items:center;gap:1.2mm;font-size:7.6pt;margin:.6mm 0}',
    '#sheetPrint .sh-ds span{width:15mm}',
    '#sheetPrint .sh-ring{display:inline-block;width:3.4mm;height:3.4mm;border:.25mm solid #1a1410;border-radius:50%;margin-left:.9mm;vertical-align:middle}',
    '#sheetPrint .sh-atk{width:100%;border-collapse:collapse;font-size:7.8pt}',
    '#sheetPrint .sh-atk th{font-family:var(--font-display);font-size:5.8pt;text-transform:uppercase;letter-spacing:.05em;text-align:left;font-weight:700;padding:0 1mm .6mm 0}',
    '#sheetPrint .sh-atk td{border-top:.15mm solid #8a7a66;padding:.8mm 1mm .8mm 0;vertical-align:top}',
    '#sheetPrint .sh-atk th:nth-child(2),#sheetPrint .sh-atk td.c{width:10mm}',
    '#sheetPrint .sh-atk th:nth-child(3){width:19mm}',
    '#sheetPrint .sh-atk td.c{text-align:center;white-space:nowrap;font-weight:700}',
    '#sheetPrint .sh-atk small{display:block;font-size:6.8pt;color:#3e3226;line-height:1.15}',
    '#sheetPrint .sh-atk tr.blank td{height:5.5mm}',
    '#sheetPrint .sh-turn p{margin:0 0 .6mm}',
    '#sheetPrint .sh-acts{font-size:7.6pt}',
    '#sheetPrint .sh-core>.sh-box:last-child{flex:1}',
    '#sheetPrint .sh-fill{flex:1;display:flex;flex-direction:column}',
    '#sheetPrint .sh-feat p{font-size:8.2pt;margin-bottom:1.4mm}',
    '#sheetPrint .sh-track{border:.2mm dashed #6b5a46;border-radius:1.5mm;padding:1mm 1.5mm;margin-bottom:1.6mm}',
    '#sheetPrint .sh-trk{display:flex;justify-content:space-between;align-items:center;gap:1mm;margin:.4mm 0}',
    '#sheetPrint .sh-trk>span:last-child{flex:none;white-space:nowrap}',
    '#sheetPrint .sh-trk small{display:block}',
    '#sheetPrint .sh-trk small{font-style:italic;color:#3e3226;font-size:6.6pt}',
    '#sheetPrint .sh-track .sh-ring{width:4mm;height:4mm}',
    '#sheetPrint .sh-notes{margin-top:auto}',
    '#sheetPrint .sh-wl{border-bottom:.2mm solid #8a7a66;height:5.6mm}',
    '#sheetPrint .sh-foot{display:grid;grid-template-columns:71mm minmax(0,1fr);gap:2.2mm;height:58mm;flex:none}',
    '#sheetPrint .sh-inv ul{margin:0;padding:0;list-style:none;columns:2;column-gap:3mm}',
    '#sheetPrint .sh-inv li{border-bottom:.15mm solid #cfc4b4;padding:.3mm 0;font-size:8pt;break-inside:avoid}',
    '#sheetPrint .sh-inv .sh-wl{height:5mm}',
    '#sheetPrint .sh-gold{font-family:var(--font-body);text-transform:none;letter-spacing:0;font-size:8pt;font-weight:400}',
    '#sheetPrint .sh-gold b{font-family:var(--font-display);font-size:10pt;border:.25mm solid #1a1410;border-radius:50%;padding:0 1.8mm;margin:0 .8mm}',
    '#sheetPrint .sh-rp{display:grid;grid-template-columns:1fr 1fr;gap:0 4mm;align-content:start}',
    '#sheetPrint .sh-rp h4{grid-column:1/-1}',
    '#sheetPrint .sh-q{margin-bottom:1.4mm}',
    '#sheetPrint .sh-q span{font-style:italic;font-size:8.4pt}',
    '#sheetPrint .sh-q .sh-wl{height:6.8mm}',
    '#sheetPrint .sh-sig{text-align:center;font-family:var(--font-display);font-size:6pt;letter-spacing:.12em;text-transform:uppercase;color:#4a3b2c;flex:none}'
  ].join('\n');
  function sheetPrint(list) {
    var box = document.getElementById('sheetPrint');
    if (!box) { box = document.createElement('div'); box.id = 'sheetPrint'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box); }
    box.innerHTML = list.map(sheetHtml).join('');
    document.documentElement.classList.add('print-sheets');
    window.print();
  }
  (function sheetInit() {
    var css = document.createElement('style'); css.id = 'sheetCss'; css.textContent = SHEET_CSS; document.head.appendChild(css);
    window.addEventListener('afterprint', function () { document.documentElement.classList.remove('print-sheets'); });
    var row = document.querySelector('#v-heldinnen .view-head .row');
    if (row) {
      var all = document.createElement('button'); all.type = 'button'; all.className = 'btn ghost'; all.id = 'sheetsAll'; all.textContent = 'Bögen drucken';
      all.title = 'Alle fünf Heldinnen-Bögen drucken, je eine A4-Seite';
      all.addEventListener('click', function () { sheetPrint(HEROES); });
      row.insertBefore(all, row.firstChild);
    }
    var list = document.getElementById('heroList');
    if (list) {
      list.querySelectorAll('article.hero').forEach(function (art, hi) {
        var hd = art.querySelector('header') || art;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost sm sheet-one'; b.dataset.sheet = String(hi); b.textContent = 'Bogen drucken';
        b.setAttribute('aria-label', 'Bogen drucken: ' + HEROES[hi].n);
        hd.appendChild(b);
      });
      list.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-sheet]'); if (!b) return;
        var h = HEROES[parseInt(b.dataset.sheet, 10)]; if (h) sheetPrint([h]);
      });
    }
  })();
