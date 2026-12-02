
  /* ============================================================
     2.1: Spielleitung leichter: Namen der Spielerinnen, Regeln-Spickzettel,
     NSC-Ideen und ein einfacherer Kampf (überschreibt renderCombat und showDock aus v5)
     ============================================================ */

  var RULES_HTML = '<input type="search" class="rsearch" placeholder="Regel suchen: Vorteil, liegend, 0 TP …" aria-label="Regeln durchsuchen">' + [
    ['Wann wird gewürfelt?', '<p>Nur wenn es <b>spannend</b> ist und schiefgehen kann. Sonst einfach: „Klappt.“</p><p><b>W20 + Bonus</b> gegen den Schwierigkeitsgrad (SG). Gleich oder höher = geschafft.</p><table><tr><td>5</td><td>sehr leicht</td></tr><tr><td>10</td><td>leicht</td></tr><tr><td>15</td><td>mittel</td></tr><tr><td>20</td><td>schwer</td></tr><tr><td>25</td><td>sehr schwer</td></tr></table><p>Knapp daneben? „Ja, aber …“ – geschafft mit einem Haken.</p>'],
    ['Vorteil und Nachteil', '<p><b>Vorteil:</b> 2 W20, den höheren nehmen. <b>Nachteil:</b> 2 W20, den niedrigeren.</p><p>Beides gleichzeitig hebt sich auf. Mehrfach-Vorteil zählt nur einmal.</p><p>Gute Idee, cleverer Plan, Hilfe einer anderen Heldin → Vorteil. Dunkel, Nebel, liegend schießen → Nachteil.</p>'],
    ['Dein Zug im Kampf', '<ul><li><b>Bewegung</b> bis zur Bewegungsrate (meist 9 m = 6 Felder), auch aufgeteilt.</li><li><b>1 Aktion</b> (siehe unten).</li><li><b>1 Bonusaktion</b>, nur wenn eine Fähigkeit das sagt.</li><li><b>1 Reaktion</b> pro Runde, auch im Zug der anderen (z. B. Gelegenheitsangriff, Schild).</li><li>Nebenbei: einen Gegenstand nehmen, Tür öffnen, kurz etwas rufen.</li></ul>'],
    ['Aktionen', '<ul><li><b>Angreifen:</b> W20 + Angriffsbonus gegen RK.</li><li><b>Zaubern</b> (Magie).</li><li><b>Spurten:</b> doppelte Bewegung.</li><li><b>Rückzug:</b> weggehen ohne Gelegenheitsangriff.</li><li><b>Ausweichen:</b> Angriffe gegen dich mit Nachteil.</li><li><b>Helfen:</b> eine andere bekommt Vorteil.</li><li><b>Verstecken:</b> Heimlichkeit SG 15, außer Sicht.</li><li><b>Suchen / Untersuchen:</b> Wahrnehmung oder Nachforschungen.</li><li><b>Gegenstand benutzen</b>, z. B. Heiltrank (2W4+2).</li><li><b>Vorbereiten:</b> „Wenn der Goblin kommt, schlage ich zu.“ (kostet die Reaktion).</li></ul><p>Und alles, was den Kindern einfällt. Lass es zu und such einen passenden Wurf.</p>'],
    ['Angriff und Schaden', '<p>W20 + Bonus ≥ RK = Treffer, dann Schaden würfeln.</p><p><b>Natürliche 20:</b> trifft immer, Schadenswürfel doppelt (Bonus nicht). <b>Natürliche 1:</b> verfehlt immer.</p><p><b>Fernkampf</b> mit Gegner direkt daneben: Nachteil.</p><p><b>Gelegenheitsangriff:</b> Wer aus der Reichweite eines Gegners geht (ohne Rückzug), kassiert einen Angriff als Reaktion.</p><p><b>Deckung:</b> halb +2 RK, drei Viertel +5 RK.</p>'],
    ['0 Trefferpunkte', '<p>Heldin fällt um, ist <b>bewusstlos</b>. Zu Beginn ihres Zuges: <b>Todesrettungswurf</b> (W20 ohne Bonus).</p><ul><li>10 oder mehr: Erfolg. 3 Erfolge = stabil.</li><li>unter 10: Fehlschlag. 3 Fehlschläge = hier greift das <b>Sicherheitsnetz</b> des Abenteuers.</li><li>20: sofort wieder 1 TP und wach.</li><li>1: zählt als zwei Fehlschläge.</li><li>Schaden bei 0 TP: ein Fehlschlag (kritisch: zwei).</li><li>Jede Heilung weckt sie sofort auf.</li><li>Medizin SG 10 (Aktion) stabilisiert.</li></ul>'],
    ['Zustände', '<ul><li><b>Liegend:</b> nur kriechen. Aufstehen kostet halbe Bewegung. Nahangriffe gegen sie mit Vorteil, Fernangriffe mit Nachteil.</li><li><b>Festgesetzt:</b> Bewegung 0, Angriffe gegen sie mit Vorteil, ihre eigenen mit Nachteil.</li><li><b>Verängstigt:</b> Nachteil, solange sie die Quelle sieht; darf nicht näher hingehen.</li><li><b>Vergiftet:</b> Nachteil auf Angriffe und Würfe.</li><li><b>Blind:</b> eigene Angriffe mit Nachteil, Angriffe gegen sie mit Vorteil.</li><li><b>Bewusstlos:</b> fällt hin, kann nichts tun. Treffer aus 1,5 m sind kritisch.</li><li><b>Unsichtbar:</b> eigene Angriffe mit Vorteil, Angriffe gegen sie mit Nachteil.</li><li><b>Konzentration:</b> bei Schaden KO-Rettungswurf SG 10 (oder halber Schaden), sonst endet der Zauber.</li></ul>'],
    ['Proben: welche Fertigkeit?', '<ul><li><b>Stärke:</b> Athletik (klettern, springen, schwimmen, schieben).</li><li><b>Geschicklichkeit:</b> Akrobatik, Fingerfertigkeit, Heimlichkeit.</li><li><b>Intelligenz:</b> Arkane Kunde, Geschichte, Nachforschungen, Naturkunde, Religion.</li><li><b>Weisheit:</b> Einsicht (lügt er?), Heilkunde, Mit Tieren umgehen, Wahrnehmung, Überlebenskunst.</li><li><b>Charisma:</b> Auftreten, Einschüchtern, Täuschen, Überzeugen.</li></ul><p><b>Passive Wahrnehmung</b> (auf dem Bogen): ohne Wurf vergleichen, z. B. mit versteckten Fallen.</p>'],
    ['Rasten', '<p><b>Kurze Rast</b> (1 Stunde): Trefferwürfel ausgeben und heilen. Manche Fähigkeiten kommen zurück (Durchatmen, Arkane Erholung).</p><p><b>Lange Rast</b> (8 Stunden): alle TP und Zauberplätze zurück, Heldenhafte Inspiration für Menschen.</p>'],
    ['Heldenhafte Inspiration', '<p>Belohnung für tolle Ideen, mutiges oder lustiges Rollenspiel. Die Spielerin darf damit <b>einen Würfel neu würfeln</b>. Großzügig verteilen – das motiviert.</p>'],
    ['Spielleiten mit der Klasse', '<ul><li><b>„Was macht ihr?“</b> – lieber fragen als erzählen.</li><li><b>Ja, und …</b> / <b>Ja, aber …</b> statt Nein.</li><li>Ruhige Kinder direkt ansprechen: „Und deine Heldin, was sieht sie?“</li><li>Nach einem Erfolg: die Spielerin beschreiben lassen, wie es aussieht.</li><li>Regel unklar? Schnell entscheiden, nach der Stunde nachschlagen.</li><li>10 Minuten vor Schluss: Cliffhanger, dann aufhören.</li></ul>']
  ].map(function (r) { return '<details><summary>' + r[0] + '</summary>' + r[1] + '</details>'; }).join('');

  var PLAYERS = load('players', {});
  // renderCombat below replaces the v5 one and is hoisted, so v5 calls it before these vars are set.
  function who(heroN) { return (PLAYERS && PLAYERS[heroN]) || {}; }
  // Name shown for a hero: the name the student gave her, else the class ("Kämpferin").
  function heroDisp(heroN) { var p = who(heroN); return (p.hero || '').trim() || gform(heroN, heroG(heroN)); }
  function cName(c) { return c.hero ? heroDisp(c.hero) : c.name; }
  function cSub(c) { if (!c.hero) return ''; var p = who(c.hero), bits = []; if ((p.hero || '').trim()) bits.push(gform(c.hero, heroG(c.hero))); if ((p.player || '').trim()) bits.push(p.player.trim()); return bits.join(' · '); }

  (function injectCss() {
    var st = document.createElement('style'); st.id = 'dmplus-css';
    st.textContent = [
      '.who{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px;margin:4px 0 10px}', '.who input{width:100%;min-width:0;box-sizing:border-box}', '.who .gsw{grid-column:1/-1;margin:0}',
      '.who label{display:flex;flex-direction:column;gap:2px;font-family:var(--font-display);font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-muted)}',
      '.who input{font:inherit;font-family:var(--font-body);font-size:1.02rem;letter-spacing:0;text-transform:none;color:var(--ink);background:color-mix(in srgb,var(--page),#fff 35%);border:1px solid var(--gold-ink);border-radius:var(--radius-sm);padding:6px 8px;min-height:40px}',
      '.cmb-name small.who-sub{display:block;font-family:var(--font-body);font-size:.8rem;color:var(--ink-muted);letter-spacing:0;text-transform:none;font-weight:400}',
      '.turncard{border:1px solid var(--forest);border-radius:var(--radius-md);padding:10px 12px;margin:8px 0 10px;background:color-mix(in srgb,var(--forest),var(--page) 88%)}',
      '.turncard.foe{border-color:var(--wine);background:color-mix(in srgb,var(--wine),var(--page) 90%)}',
      '.turncard h4{margin:0;font-family:var(--font-display);font-size:1.15rem;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}',
      '.turncard h4 small{font-family:var(--font-body);font-size:.85rem;color:var(--ink-muted);font-weight:400}',
      '.turncard .eyebrow{display:block;margin-bottom:2px}',
      '.turncard ul{margin:6px 0 0;padding-left:1.1rem}.turncard li{margin:2px 0;font-size:.95rem}',
      '.turncard .acts{margin-top:6px}',
      '.turncard .tip{margin:6px 0 0;font-size:.9rem;color:var(--ink-muted)}',
      '.turncard .next-up{margin:8px 0 0;font-size:.88rem;color:var(--ink-muted)}',
      '.bignext{width:100%;min-height:48px;font-size:1.05rem;margin-top:8px}',
      '.wavenote{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:6px 0 8px;padding:6px 10px;border-left:4px solid var(--wine);border-radius:var(--radius-sm);background:color-mix(in srgb,var(--wine),var(--page) 92%);font-size:.95rem}',
      '.qpad{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}',
      '.qpad button{min-width:44px;min-height:40px;padding:0 8px;border-radius:var(--radius-sm);border:1px solid var(--gold-ink);background:color-mix(in srgb,var(--page),#fff 30%);color:var(--ink);font:inherit;font-weight:700;cursor:pointer}',
      '.qpad.dmg button{border-color:var(--wine);color:var(--wine)}',
      '.qpad.heal button{border-color:var(--forest);color:var(--forest)}',
      '.qpad button:active{transform:translateY(1px)}',
      '.modesw{display:flex;gap:6px;margin-top:4px}',
      '.cmb-x details{margin-top:6px}.cmb-x summary{cursor:pointer;font-size:.85rem;color:var(--ink-muted)}',
      '.rules h4{font-family:var(--font-display);font-size:.95rem;letter-spacing:.06em;margin:14px 0 4px;color:var(--forest)}',
      '.rules h4:first-child{margin-top:4px}',
      '.rules p,.rules li{font-size:.95rem;margin:2px 0}.rules ul{margin:0;padding-left:1.1rem}',
      '.rules table{width:100%;border-collapse:collapse;font-size:.95rem}.rules td{padding:3px 6px;border-bottom:1px solid color-mix(in srgb,var(--gold-ink),transparent 60%)}',
      '.rules td:first-child{font-weight:700;width:3.2em;text-align:right;font-variant-numeric:tabular-nums}',
      '.rules details{border-top:1px solid color-mix(in srgb,var(--gold-ink),transparent 50%);padding:6px 0}',
      '.rules summary{cursor:pointer;font-family:var(--font-display);font-size:.95rem;letter-spacing:.05em;color:var(--forest);min-height:32px;display:flex;align-items:center}',
      '.rules .rsearch{width:100%;font:inherit;padding:6px 10px;min-height:40px;border:1px solid var(--gold-ink);border-radius:var(--radius-sm);background:color-mix(in srgb,var(--page),#fff 35%);color:var(--ink);margin-bottom:6px}',
      '.npc{border-top:1px solid color-mix(in srgb,var(--gold-ink),transparent 50%);margin-top:12px;padding-top:10px}',
      '.npc .npcout{display:block;margin-top:6px;line-height:1.45}',
      '.npc .npcout b{font-family:var(--font-display);letter-spacing:.03em}',
      '.npc .row{display:flex;gap:6px;flex-wrap:wrap}',
      '.roster{margin:0 0 16px}.roster h3{margin:0 0 8px}.roster .chips{margin-bottom:8px}',
      '.rlist{list-style:none;padding:0;margin:8px 0;display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr))}',
      '.rlist li{border:1px solid var(--gold-ink);border-radius:var(--radius-md);padding:8px 10px;background:color-mix(in srgb,var(--page),#fff 25%)}',
      '.rrow{display:flex;gap:8px;align-items:flex-end}.rrow .field{flex:1 1 0;min-width:0}.rrow select{width:100%}',
      '.rdesc{margin:4px 0 6px}',
      '.rpacks{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
      '.rpack{text-align:left;font:inherit;font-size:.82rem;line-height:1.3;padding:6px 8px;border-radius:var(--radius-sm);border:1px solid var(--gold-ink);background:transparent;color:var(--ink);cursor:pointer}',
      '.rpack b{display:block;font-family:var(--font-display);font-size:.8rem;letter-spacing:.05em}',
      '.rpack[aria-pressed="true"]{border:2px solid var(--forest);background:color-mix(in srgb,var(--forest),var(--page) 85%)}',
      '.npc .npcout b{display:inline;font-family:var(--font-body);font-size:inherit;font-weight:700;letter-spacing:0;text-transform:none}',
      '.npc .npcout b:first-child{font-family:var(--font-display);font-size:1.05rem;letter-spacing:.03em}',
      '.dock-tabs{display:flex}.dock-tabs button{flex:1 1 0;min-width:0;padding-left:2px;padding-right:2px;letter-spacing:.03em;font-size:.68rem}.dock-tabs button:first-child{padding-left:16px}.dock-tabs button:last-child{padding-right:16px}'
    ].join('\n');
    document.head.appendChild(st);
  })();

  /* ----- Namen: wer spielt welche Heldin ----- */
  function renderWho() {
    $$('#heroList article.hero').forEach(function (art, hi) {
      var h = HEROES[hi]; if (!h || art.querySelector('.who')) return;
      var p = who(h.n), d = document.createElement('div'); d.className = 'who';
      d.innerHTML = '<label>Spielerin<input type="text" data-who="player" data-h="' + esc(h.n) + '" value="' + esc(p.player || '') + '" placeholder="Wer spielt sie?" autocomplete="off"></label>' +
        '<label>Name<input type="text" data-who="hero" data-h="' + esc(h.n) + '" value="' + esc(p.hero || '') + '" placeholder="z. B. Brunhild oder Bjarne" autocomplete="off"></label>' +
        '<div class="chips gsw" role="radiogroup" aria-label="Heldin oder Held"><button class="chip" type="button" data-g="f" data-h="' + esc(h.n) + '" aria-pressed="' + (p.g !== 'm') + '">Heldin</button><button class="chip" type="button" data-g="m" data-h="' + esc(h.n) + '" aria-pressed="' + (p.g === 'm') + '">Held</button></div>';
      var hd = art.querySelector('header'); hd.parentNode.insertBefore(d, hd.nextSibling);
    });
    renderHeroTitles();
  }
  function renderHeroTitles() {
    $$('#heroList article.hero').forEach(function (art, hi) { var h = HEROES[hi]; if (!h) return; var g = heroG(h.n), t = art.querySelector('header h3'), s = art.querySelector('header .muted'); if (t) t.textContent = gform(h.n, g); if (s) s.textContent = gform(h.s, g); });
  }
  $('#heroList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-g]'); if (!b || !b.closest('.who')) return;
    var n = b.dataset.h; PLAYERS[n] = PLAYERS[n] || {}; PLAYERS[n].g = b.dataset.g; save('players', PLAYERS);
    b.parentNode.querySelectorAll('[data-g]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    renderHeroTitles(); renderCombat();
  });
  $('#heroList').addEventListener('input', function (e) {
    var f = e.target; if (!f.dataset.who) return;
    var n = f.dataset.h; PLAYERS[n] = PLAYERS[n] || {}; PLAYERS[n][f.dataset.who] = f.value; save('players', PLAYERS);
    renderCombat();
  });
  renderWho();

  /* ----- Dock: Reiter "Regeln" ----- */
  function showDock(id) {
    $$('.dock-tabs button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.dock === id)); });
    ['kampf', 'gegner', 'wuerfel', 'ideen', 'regeln', 'notizen'].forEach(function (d) { var el = $('#d-' + d); if (el) el.hidden = d !== id; });
    save('dock', id);
  }
  (function addRulesTab() {
    var tabs = $('.dock-tabs'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.dock = 'regeln'; b.setAttribute('aria-selected', 'false'); b.textContent = 'Regeln';
    b.addEventListener('click', function () { showDock('regeln'); });
    tabs.appendChild(b);
    var body = document.createElement('div'); body.className = 'dock-body rules'; body.id = 'd-regeln'; body.hidden = true;
    body.innerHTML = RULES_HTML; $('#paneDock').appendChild(body);
    body.querySelector('.rsearch').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase();
      body.querySelectorAll('details').forEach(function (d) { var hit = !q || d.textContent.toLowerCase().indexOf(q) >= 0; d.hidden = !hit; d.open = !!q && hit; });
    });
    showDock(load('dock', 'kampf'));
  })();


  /* ----- Gruppe zusammenstellen (Bereich Heldinnen) ----- */
  (function rosterUi() {
    if (typeof heroChoices !== 'function') return;
    var R = rosterGet(), CH = heroChoices(), draft = JSON.parse(JSON.stringify(R)), PREGEN = ['Kämpferin', 'Schurkin', 'Magierin', 'Bardin', 'Waldläuferin'];
    if (draft.list.length > 6) draft.list = draft.list.slice(0, 6);
    if (!draft.list.length) draft.list = [{ cls: 'kaempferin', sp: 'zwergin', pack: 'A' }, { cls: 'schurkin', sp: 'halbling', pack: 'A' }, { cls: 'magierin', sp: 'elfin', pack: 'A' }, { cls: 'bardin', sp: 'mensch', pack: 'A' }, { cls: 'waldlaeuferin', sp: 'mensch', pack: 'A' }];
    var card = document.createElement('div'); card.className = 'card roster'; card.id = 'rosterCard';
    if (R.on && R.list.length) { var ip = $('#v-heldinnen > p.muted'); if (ip) ip.textContent = 'Eure eigene Gruppe auf Stufe 1 (' + HEROES.map(function (x) { return x.n; }).join(', ') + '). Das Inventar speichert dieser Browser.'; }
    var intro = $('#v-heldinnen > p.muted'); intro.parentNode.insertBefore(card, intro.nextSibling);
    function opts(list, sel) { return list.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === sel ? ' selected' : '') + '>' + esc(c[1]) + '</option>'; }).join(''); }
    function packLine(e, p) { try { var h = buildHero(e.cls, e.sp, p, 'x'); return 'RK ' + h.ac + ' · ' + h.items.filter(function (t) { return !/Schulabzeichen/.test(t); }).join(', ') + (h.gold ? ' · ' + h.gold + ' GM' : ''); } catch (err) { return '–'; } }
    function render() {
      var on = draft.on;
      var h = '<h3>Gruppe zusammenstellen</h3>' +
        '<div class="chips" role="radiogroup" aria-label="Welche Heldinnen?"><button class="chip" type="button" data-rmode="0" aria-pressed="' + !on + '">Die 5 Heldinnen des Abenteuers</button><button class="chip" type="button" data-rmode="1" aria-pressed="' + on + '">Eigene Gruppe</button></div>';
      if (!on) {
        var only = draft.only && draft.only.length ? draft.only : PREGEN.slice();
        h += '<p class="fine">Wer spielt heute mit? Mindestens 3. Für 6 Kinder nimm „Eigene Gruppe“.</p><div class="chips">' + PREGEN.map(function (n) { return '<button class="chip" type="button" data-ronly="' + esc(n) + '" aria-pressed="' + (only.indexOf(n) >= 0) + '">' + esc(n) + '</button>'; }).join('') + '</div>';
      }
      if (on) {
        h += '<p class="fine">Jedes Kind wählt Klasse, Volk und Ausrüstung A oder B. Werte und Fertigkeiten stehen pro Klasse fest.</p><ol class="rlist">' + draft.list.map(function (e, i) {
          var hero = null; try { hero = buildHero(e.cls, e.sp, e.pack, 'x'); } catch (err) {}
          var cdesc = (CH.classes.filter(function (c) { return c[0] === e.cls; })[0] || [])[2] || '';
          return '<li data-i="' + i + '"><div class="rrow">' +
            '<label class="field">Klasse<select data-rk="cls">' + opts(CH.classes, e.cls) + '</select></label>' +
            '<label class="field">Volk<select data-rk="sp">' + opts(CH.species, e.sp) + '</select></label>' +
            (draft.list.length > 3 ? '<button class="btn quiet sm" type="button" data-rdel="' + i + '" aria-label="Figur entfernen">✕</button>' : '') + '</div>' +
            '<p class="fine rdesc">' + esc(cdesc) + (hero ? ' · RK ' + hero.ac + ' · TP ' + hero.hp + ' · Bew. ' + esc(hero.speed) : '') + '</p>' +
            '<div class="rpacks" role="radiogroup" aria-label="Ausrüstung">' + ['A', 'B'].map(function (p) { return '<button type="button" class="rpack" data-rpack="' + p + '" aria-pressed="' + (e.pack === p) + '"><b>Paket ' + p + '</b><span>' + esc(packLine(e, p)) + '</span></button>'; }).join('') + '</div></li>';
        }).join('') + '</ol>' +
        '<div class="row"><button class="btn ghost sm" type="button" data-radd="1"' + (draft.list.length >= 6 ? ' disabled' : '') + '>+ Figur</button><span class="fine">' + draft.list.length + ' von 3 bis 6 Kindern</span></div>';
      }
      var changed = JSON.stringify(draft) !== JSON.stringify(R);
      h += '<div class="row mt"><button class="btn" type="button" id="rosterApply"' + (changed ? '' : ' disabled') + '>Gruppe übernehmen</button><span class="fine">' + (changed ? 'Die Seite lädt neu. Inventare der Heldinnen starten frisch, Namen bleiben.' : 'So ist die Gruppe gerade eingestellt.') + '</span></div>';
      card.innerHTML = h;
    }
    card.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var li = b.closest('li[data-i]'), i = li ? parseInt(li.dataset.i, 10) : -1;
      if (b.dataset.rmode) { draft.on = b.dataset.rmode === '1'; return render(); }
      if (b.dataset.ronly) { var o = draft.only && draft.only.length ? draft.only.slice() : PREGEN.slice(), k = o.indexOf(b.dataset.ronly); if (k >= 0) { if (o.length <= 3) { toast('Mindestens 3 Kinder'); return; } o.splice(k, 1); } else o.push(b.dataset.ronly); draft.only = o.length === PREGEN.length ? null : PREGEN.filter(function (n) { return o.indexOf(n) >= 0; }); return render(); }
      if (b.dataset.rpack && i >= 0) { draft.list[i].pack = b.dataset.rpack; return render(); }
      if (b.dataset.rdel != null) { draft.list.splice(parseInt(b.dataset.rdel, 10), 1); return render(); }
      if (b.dataset.radd) { if (draft.list.length >= 6) return; draft.list.push({ cls: 'kaempferin', sp: 'mensch', pack: 'A' }); return render(); }
      if (b.id === 'rosterApply') {
        if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Sicher? Nochmal tippen'; setTimeout(function () { if (b.isConnected) { b.dataset.armed = '0'; b.textContent = 'Gruppe übernehmen'; } }, 3000); return; }
        save('roster', draft); try { localStorage.removeItem(KEY + 'inv'); } catch (err) {}
        location.reload();
      }
    });
    card.addEventListener('change', function (e) {
      var s = e.target, li = s.closest('li[data-i]'); if (!s.dataset.rk || !li) return;
      draft.list[parseInt(li.dataset.i, 10)][s.dataset.rk] = s.value; render();
    });
    render();
  })();

  /* ----- Ideen: spontane Figuren ----- */
  var NPC = {
    vor: { Mensch: ['Anselm', 'Berta', 'Konrad', 'Greta', 'Lorenz', 'Mila', 'Ottokar', 'Rosa', 'Till', 'Wiebke', 'Hannes', 'Frieda'], Zwerg: ['Bodrik', 'Dagna', 'Gromli', 'Hilda', 'Thorbin', 'Vistra', 'Barundar', 'Eldeth'], Halbling: ['Bimbo', 'Kiri', 'Lido', 'Merle', 'Pim', 'Tilda', 'Wendel', 'Rosie'], Elf: ['Aelar', 'Ilyana', 'Lirien', 'Sariel', 'Thalion', 'Velora'], Goblin: ['Grik', 'Snaggel', 'Murz', 'Pikka', 'Zibbel', 'Kratz', 'Nubb', 'Wuzz'] },
    job: ['Bäckerin', 'Schmied', 'Fährfrau', 'Kräuterhexe', 'Nachtwächter', 'Händlerin', 'Müller', 'Gauklerin', 'Jäger', 'Schäferin', 'Wirt', 'Bote', 'Kerzenmacherin', 'Fischer', 'Bettler', 'Gelehrte'],
    voice: ['spricht sehr langsam und überlegt jedes Wort', 'redet schnell und lässt niemanden ausreden', 'flüstert, als ob jemand lauscht', 'hat eine tiefe, brummige Stimme', 'singt manche Wörter', 'wiederholt immer das letzte Wort', 'räuspert sich ständig', 'spricht von sich in der dritten Person', 'stellt dauernd Gegenfragen', 'lacht über die eigenen Witze', 'redet in ganz kurzen Sätzen', 'sagt zu allen „Kindchen“'],
    quirk: ['kaut ständig auf einem Grashalm', 'hat eine zahme Krähe auf der Schulter', 'zählt nervös Münzen', 'trägt drei Hüte übereinander', 'niest bei jedem Zauber', 'riecht nach Zwiebeln', 'hat Angst vor Katzen', 'sammelt Knöpfe', 'putzt dauernd seine Brille', 'ist barfuß, auch im Herbst', 'erzählt von ihrer Großmutter', 'trägt ein viel zu großes Schwert'],
    want: ['will die Heldinnen etwas verkaufen', 'sucht ihr verlorenes Huhn', 'braucht Hilfe beim Tragen', 'will unbedingt mit auf Abenteuer', 'hat Angst vor dem Nebel und will weg', 'will ein Geheimnis loswerden', 'will die Laterne zurück – aber für sich', 'möchte nur in Ruhe gelassen werden', 'sucht seinen Bruder', 'will eine Wette abschließen'],
    secret: ['hat die Goblins heimlich gefüttert', 'ist in Wahrheit sehr reich', 'kann ein bisschen zaubern', 'hat gestern etwas im Moor gesehen', 'schuldet Bror Geld', 'ist eigentlich gar nicht von hier', 'hat Heddas altes Kochbuch', 'kennt einen Geheimgang', 'hat Angst im Dunkeln', 'ist heimlich ein großer Held gewesen']
  };
  function npcLine(kind) {
    var vol = kind || pick(['Mensch', 'Mensch', 'Mensch', 'Zwerg', 'Halbling', 'Elf']);
    var nm = pick(NPC.vor[vol]) + (vol === 'Goblin' ? '' : ' ' + pick(N));
    var job = vol === 'Goblin' ? pick(['Topfwächter', 'Späher', 'Laternenträger', 'Koch', 'Pilzsammlerin', 'Trommler']) : pick(NPC.job);
    return '<b>' + esc(nm) + '</b> (' + esc(vol) + ', ' + esc(job) + ')<br><b>Stimme:</b> ' + esc(pick(NPC.voice)) + '.<br><b>Eigenart:</b> ' + esc(pick(NPC.quirk)) + '.<br><b>Will:</b> ' + esc(pick(NPC.want)) + '.<br><b>Geheimnis:</b> ' + esc(pick(NPC.secret)) + '.';
  }
  (function addNpc() {
    var box = document.createElement('div'); box.className = 'npc';
    box.innerHTML = '<div class="gen"><header><h4>Spontane Figur</h4><button class="btn sm" type="button" data-npc="">Würfeln</button></header>' +
      '<div class="row"><button class="btn ghost sm" type="button" data-npc="Mensch">Mensch</button><button class="btn ghost sm" type="button" data-npc="Zwerg">Zwerg</button><button class="btn ghost sm" type="button" data-npc="Halbling">Halbling</button><button class="btn ghost sm" type="button" data-npc="Elf">Elf</button><button class="btn ghost sm" type="button" data-npc="Goblin">Goblin</button></div>' +
      '<output class="npcout" id="npcOut">' + npcLine() + '</output></div>' +
      '<div class="gen"><header><h4>Nur ein Name</h4><button class="btn ghost sm" type="button" data-npcname="1">Würfeln</button></header><output id="npcName">' + esc(pick(V) + ' ' + pick(N)) + '</output></div>';
    $('#d-ideen').insertBefore(box, $('#d-ideen').firstChild);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.npc != null) $('#npcOut').innerHTML = npcLine(b.dataset.npc || null);
      if (b.dataset.npcname) { var all = [].concat(NPC.vor.Mensch, NPC.vor.Zwerg, NPC.vor.Halbling, NPC.vor.Elf, V); $('#npcName').textContent = pick(all) + ' ' + pick(N); }
    });
  })();

  /* ----- Kampf, einfacher ----- */
  /* Replaces addMon of v5 (same name, declared later, so this one wins): a number is never given twice in one fight. v5 counted
     the Zweiglinge still in the list, so after a beaten one was removed the second wave got "Zweigling 3" a second time, and the
     figure of the living one showed the cross of the beaten one (second evening). The figures on the map are matched by name. */
  function addMon(id, count, label) {
    var m = MON[id], ini = rnd(20) + m.ini; // gleiche Gegnerart würfelt gemeinsam (DMG-Empfehlung)
    var base = m.name + (label ? ' (' + label + ')' : '');
    C.seq = C.seq || {};
    var high = C.list.reduce(function (mx, c) { return c.mon === id ? Math.max(mx, numOf(c.name) || 1) : mx; }, 0);
    var from = Math.max(C.seq[id] || 0, high), numbered = count > 1 || from > 0;
    for (var i = 0; i < count; i++) {
      var nm = numbered ? m.name + ' ' + (from + i + 1) : m.name;
      C.list.push({ id: nid(), name: nm, mon: id, ini: ini, hp: m.hp, max: m.hp, ac: m.ac, cond: [], ds: [0, 0], tag: label || '' });
    }
    C.seq[id] = from + count;
    return base;
  }
  // "Zweigling 3" -> 3 and "Zweigling"; a name without a number -> 0
  function numOf(name) { var mt = /^(.*\S) (\d+)$/.exec(name || ''); return mt ? parseInt(mt[2], 10) : 0; }
  function baseOf(name) { var mt = /^(.*\S) (\d+)$/.exec(name || ''); return mt ? mt[1] : name; }
  // the second wave: when it comes, until it is there (Lu: "unclear when the second wave comes")
  function waveNote() {
    var e = C.enc && ENC[C.enc]; if (!e || !e.wave || C.waveDone || C.prompt === 'wave') return '';
    var left = e.wave.round - C.round, what = e.wave.text.replace(/^Welle 2:\s*/, '');
    return '<div class="wavenote"><span><b>Welle 2</b> ' + (left > 0 ? 'kommt zu Beginn von Runde ' + e.wave.round + (left === 1 ? ' (nächste Runde)' : ' (in ' + left + ' Runden)') : 'ist fällig') + ': ' + esc(what) + '.</span>' +
      '<button class="btn quiet sm" type="button" data-act="wave">Jetzt holen</button></div>';
  }
  var hpMode = {};
  function heroOf(c) { return c.hero && HEROES.filter(function (h) { return h.n === c.hero; })[0]; }
  function nextAlive(from) { for (var k = 1; k <= C.list.length; k++) { var j = (from + k) % C.list.length, x = C.list[j]; if (x && (x.hp > 0 || x.hero)) return x; } return null; }
  function turnCard() {
    var c = C.list[C.turn]; if (!c) return '';
    var m = c.mon && MON[c.mon], h = heroOf(c), s = '<div class="turncard' + (c.hero ? '' : ' foe') + '"><span class="eyebrow">Am Zug</span>';
    s += '<h4>' + esc(cName(c)) + (cSub(c) ? ' <small>' + esc(cSub(c)) + '</small>' : '') + ' <small>RK ' + c.ac + ' · TP ' + c.hp + '/' + c.max + '</small></h4>';
    if (h && c.hp <= 0) {
      s += '<p class="tip"><b>Todesrettungswurf:</b> W20 ohne Bonus. Ab 10 Erfolg, darunter Fehlschlag. 20 = sofort 1 TP, 1 = zwei Fehlschläge. Unten bei der Heldin abhaken.</p>';
    } else if (h) {
      s += '<ul>' + h.a.map(function (t) { return '<li>' + esc(t.split('. Meisterschaft')[0]) + '</li>'; }).join('') + '</ul>';
      s += '<p class="tip">Frag: „Wohin bewegst du dich, und was tust du?“ Bewegung ' + esc(h.speed) + ', eine Aktion, vielleicht eine Bonusaktion.</p>';
    } else if (m) {
      s += '<div class="acts">' + m.acts.map(function (a, ai) { return actHTML(c.mon, a, ai); }).join('') + '</div>';
      s += '<p class="tip"><b>Taktik.</b> ' + esc(m.tac) + '</p>';
    }
    var nx = nextAlive(C.turn); if (nx && nx !== c) s += '<p class="next-up">Danach: ' + esc(cName(nx)) + ' – schon mal überlegen lassen.</p>';
    return s + '<button class="btn bignext" type="button" data-act="next">Nächster Zug (N)</button></div>';
  }
  function qpad(c) {
    var mode = (hpMode && hpMode[c.id]) || 'dmg', nums = mode === 'dmg' ? [1, 2, 3, 4, 5, 6, 7, 8, 10, 12] : [1, 2, 3, 4, 5, 6, 8, 10];
    return '<div class="modesw" role="group" aria-label="Schaden oder Heilen"><button class="chip" type="button" data-hpmode="dmg" aria-pressed="' + (mode === 'dmg') + '">Schaden</button><button class="chip" type="button" data-hpmode="heal" aria-pressed="' + (mode === 'heal') + '">Heilen</button></div>' +
      '<div class="qpad ' + mode + '">' + nums.map(function (n) { return '<button type="button" data-q="' + n + '" aria-label="' + (mode === 'dmg' ? n + ' Schaden' : n + ' heilen') + '">' + (mode === 'dmg' ? '−' : '+') + n + '</button>'; }).join('') + '</div>';
  }
  function renderCombat() {
    EV.combatChanged();
    var box = $('#d-kampf'), chip = $('#combatChip');
    if (!C.active && !C.list.length) {
      chip.hidden = true;
      box.innerHTML = '<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/></svg><p><b>Kein Kampf aktiv.</b><br>Starte eine Begegnung aus der Szene oder hier:</p></div>' +
        '<div class="presets">' + Object.keys(ENC).map(function (k) { return '<button class="btn quiet" type="button" data-start="' + k + '">' + ENC[k].name + '</button>'; }).join('') + '</div>' +
        '<div class="addrow"><button class="btn ghost sm" type="button" data-act="heroes">Nur Heldinnen eintragen</button></div>';
      return;
    }
    var now = C.list[C.turn], ini = needIni();
    chip.hidden = false; chip.textContent = 'Runde ' + C.round + (now && !ini ? ' · ' + cName(now) : '');
    var html = '<div class="cbar"><div class="round">Runde ' + C.round + '<small>' + esc(C.name || 'Kampf') + (now && !ini ? ' · am Zug: ' + esc(cName(now)) : '') + '</small></div>' +
      '<button class="btn quiet sm" type="button" data-act="undo"' + (undo.length ? '' : ' disabled') + ' title="Rückgängig" aria-label="Rückgängig">↶</button></div>';
    if (ini) {
      html += '<div class="banner ember"><span><b>Schritt 1: Initiative.</b> Alle Heldinnen würfeln W20 + Ini-Bonus und sagen die Zahl. Trag sie links in die Kästchen ein. Die Gegner haben schon gewürfelt.</span>' +
        '<span class="row"><button class="btn ember sm" type="button" data-act="autoini">Für Fehlende würfeln</button><button class="btn quiet sm" type="button" data-act="sort">Fertig, sortieren</button></span></div>';
    }
    if (C.prompt === 'wave') html += '<div class="banner danger"><span>' + esc(ENC[C.enc].wave.text) + '</span><span class="row"><button class="btn danger sm" type="button" data-act="wave">Hinzufügen</button><button class="btn quiet sm" type="button" data-act="dismiss">Später</button></span></div>';
    html += waveNote();
    if (C.prompt === 'lantern') html += '<div class="banner ember"><span><b>Rundenende:</b> Steht ein Gegner direkt neben der Laterne?</span><span class="row"><button class="btn ember sm" type="button" data-act="flicker">Ja, flackern</button><button class="btn quiet sm" type="button" data-act="dismiss">Nein</button></span></div>';
    if (C.lantern) {
      var L = C.lantern, outAll = L.out >= L.max;
      html += '<div class="lantern"><span class="lbl">' + (outAll ? 'Laterne erloschen! Nebel: Nachteil auf Angriffe' : 'Laterne · ' + (L.max - L.out) + '/' + L.max) + '</span>';
      for (var i = 0; i < L.max; i++) html += '<button class="flame" type="button" data-flame="' + i + '" aria-pressed="' + (i >= L.max - L.out) + '" aria-label="Flamme ' + (i + 1) + '"><svg viewBox="0 0 20 26"><path class="f" d="M10 1c5 6 8 10 8 15a8 8 0 0 1-16 0c0-5 3-9 8-15z"/></svg></button>';
      html += '<button class="chip" type="button" data-act="twin" aria-pressed="' + (L.max === 4) + '">Zwilling</button><button class="btn ghost sm" type="button" data-act="relight">Entzündet</button></div>';
    }
    if (!ini) html += turnCard();
    html += '<ul class="combatants">' + C.list.map(function (c, i) {
      var pct = Math.round(c.hp / c.max * 100), isOpen = open[c.id], m = c.mon && MON[c.mon], h = heroOf(c);
      var s = '<li class="cmb' + (i === C.turn && !ini ? ' now' : '') + (c.hp <= 0 ? ' down' : '') + '" data-id="' + c.id + '"><div class="cmb-row">' +
        '<input class="ini' + (c.ini == null ? ' need' : '') + '" type="number" inputmode="numeric" id="ini-' + c.id + '" value="' + (c.ini == null ? '' : c.ini) + '" placeholder="?" data-act="ini" aria-label="Initiative ' + esc(cName(c)) + (h ? ' (W20 + ' + h.ini + ')' : '') + '" title="' + (h ? 'W20 + ' + h.ini : 'Initiative') + '">' +
        '<button class="cmb-main" type="button" data-act="toggle" aria-expanded="' + !!isOpen + '"><span class="cmb-name"><span>' + esc(cName(c)) + (cSub(c) ? '<small class="who-sub">' + esc(cSub(c)) + '</small>' : '') + '</span><span class="ac">RK ' + c.ac + '</span></span>' +
        '<span class="hpbar"><i class="' + (pct <= 25 ? 'low' : '') + '" style="width:' + pct + '%"></i></span>' +
        (c.cond.length ? '<span class="conds">' + c.cond.map(function (k) { return '<span class="pill">' + esc(k) + '</span>'; }).join('') + '</span>' : '') + '</button>' +
        '<span class="hp">' + c.hp + '<small>/' + c.max + '</small></span></div>';
      s += '<div class="cmb-x"' + (isOpen ? '' : ' hidden') + '>' + qpad(c) +
        '<div class="hpctl"><input type="number" inputmode="numeric" min="1" id="amt-' + c.id + '" placeholder="Zahl" aria-label="Betrag"><button class="btn danger sm" type="button" data-act="dmg">Schaden</button><button class="btn ghost sm" type="button" data-act="heal">Heilen</button><button class="btn quiet sm" type="button" data-act="del" title="Entfernen" aria-label="Entfernen">✕</button></div>';
      if (c.hero && c.hp === 0) s += '<div class="dsave"><span>Erfolge ' + [0, 1, 2].map(function (k) { return '<button class="pip ok" type="button" data-ds="0:' + k + '" aria-pressed="' + (k < c.ds[0]) + '" aria-label="Erfolg ' + (k + 1) + '"></button>'; }).join('') + '</span><span>Fehlschläge ' + [0, 1, 2].map(function (k) { return '<button class="pip bad" type="button" data-ds="1:' + k + '" aria-pressed="' + (k < c.ds[1]) + '" aria-label="Fehlschlag ' + (k + 1) + '"></button>'; }).join('') + '</span></div>';
      s += '<details' + (c.cond.length ? ' open' : '') + '><summary>Zustände' + (c.cond.length ? ' (' + c.cond.length + ')' : '') + '</summary><div class="chips">' + COND.map(function (k) { return '<button class="chip" type="button" data-cond="' + k + '" aria-pressed="' + (c.cond.indexOf(k) >= 0) + '">' + k + '</button>'; }).join('') + '</div></details>';
      if (m && i !== C.turn) s += '<details><summary>Angriffe</summary><div class="acts">' + m.acts.map(function (a, ai) { return actHTML(c.mon, a, ai); }).join('') + '<p class="muted" style="margin:0;font-size:.88rem">' + esc(m.notes[0]) + '</p></div></details>';
      return s + '</div></li>';
    }).join('') + '</ul>';
    html += '<p class="fine" style="margin:4px 0 0">Tippe auf eine Figur für Schaden, Heilung und Zustände.</p>';
    html += '<form class="addrow" id="addForm" autocomplete="off"><input type="text" id="addName" placeholder="Weitere Figur" aria-label="Name"><input type="number" id="addHp" placeholder="TP" inputmode="numeric" aria-label="TP"><input type="number" id="addAc" placeholder="RK" inputmode="numeric" aria-label="RK"><button class="btn sm" type="submit" aria-label="Figur hinzufügen">+</button></form>';
    html += '<div class="addrow"><button class="btn danger sm" type="button" data-act="end">Kampf beenden</button></div>';
    box.innerHTML = html;
  }
  $('#d-kampf').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var li = b.closest('.cmb'), id = li && li.dataset.id;
    if (b.dataset.hpmode && id) { hpMode[id] = b.dataset.hpmode; return renderCombat(); }
    if (b.dataset.q && id) { var v = parseInt(b.dataset.q, 10); return hpChange(id, (hpMode[id] || 'dmg') === 'dmg' ? -v : v); }
    if (b.dataset.act === 'autoini') {
      snap();
      C.list.forEach(function (c) { if (c.ini == null) { var h = heroOf(c); c.ini = rnd(20) + (h ? h.ini : 0); } });
      sortList(); C.turn = 0; persist(); toast('Reihenfolge steht. Los geht’s!');
    }
  });
  renderCombat();



  /* ----- Eigene Gruppe: Klasse, Volk und Paket frei wählbar (Daten in m9_classes.js) -----
     Function declarations only: rosterHeroes runs from the v5 script (build.py patch) before this module's statements. */
  function rosterGet() { var R = load('roster', null); return R && R.list ? R : { on: false, list: [] }; }
  function rosterBuild(list) {
    var total = {}, seen = {}, cd = classData(), out = [];
    list.forEach(function (e) { if (cd[e.cls]) total[e.cls] = (total[e.cls] || 0) + 1; });
    list.forEach(function (e) {
      if (!cd[e.cls]) return;
      seen[e.cls] = (seen[e.cls] || 0) + 1;
      var n = cd[e.cls].name + (total[e.cls] > 1 ? ' ' + seen[e.cls] : '');
      try { out.push(buildHero(e.cls, e.sp, e.pack || 'A', n)); } catch (err) { console.warn('Heldin nicht gebaut', e, err); }
    });
    return out;
  }
  function rosterHeroes(def) {
    var R = rosterGet();
    if (!R.on) { if (R.only && R.only.length >= 3) { var sub = def.filter(function (h) { return R.only.indexOf(h.n) >= 0; }); if (sub.length >= 3) return sub; } return def; }
    if (!R.list.length || typeof buildHero !== 'function') return def;
    var out = rosterBuild(R.list); return out.length ? out : def;
  }
  function rosterInv(SI) { HEROES.forEach(function (h) { if (h.items) SI[h.n] = h.items.slice(); }); }
  function rosterFixInv(I) { HEROES.forEach(function (h) { if (!I[h.n]) I[h.n] = { gold: h.gold != null ? h.gold : 10, items: (START_INV[h.n] || []).slice() }; }); }

  /* ----- Held oder Heldin: male forms for class, species and background (display only; keys stay as they are) ----- */
  function gDict() { return { 'Kämpferin': 'Kämpfer', 'Schurkin': 'Schurke', 'Magierin': 'Magier', 'Bardin': 'Barde', 'Waldläuferin': 'Waldläufer', 'Barbarin': 'Barbar', 'Druidin': 'Druide', 'Hexenmeisterin': 'Hexenmeister', 'Klerikerin': 'Kleriker', 'Mönchin': 'Mönch', 'Paladinin': 'Paladin', 'Zauberin': 'Zauberer',
    'Zwergin': 'Zwerg', 'Elfin': 'Elf', 'Hochelfin': 'Hochelf', 'Gnomin': 'Gnom', 'Waldgnomin': 'Waldgnom', 'Orkin': 'Ork', 'Tieflingin': 'Tiefling', 'Drachenblütige': 'Drachenblütiger',
    'Soldatin': 'Soldat', 'Unterhalterin': 'Unterhalter', 'Bäuerin': 'Bauer', 'Scharlatanin': 'Scharlatan', 'Einsiedlerin': 'Einsiedler', 'Weise': 'Weiser', 'Vagabundin': 'Vagabund', 'Adlige': 'Adliger', 'Kriminelle': 'Krimineller', 'Händlerin': 'Händler', 'Akolythin': 'Akolyth', 'Elfin:': 'Elf:' }; }
  function heroG(n) { var p = (typeof PLAYERS !== 'undefined' && PLAYERS && PLAYERS[n]) || {}; return p.g === 'm' ? 'm' : 'f'; }
  function gform(s, g) { if (g !== 'm' || !s) return s; var D = gDict(); return String(s).replace(/[A-Za-zÄÖÜäöüß]+/g, function (w) { return D[w] || w; }); }
  function gformPrefix(t, g) { var c = String(t).indexOf(':'); return c > 0 && c < 40 ? gform(t.slice(0, c), g) + t.slice(c) : t; }

  /* ----- Begegnungen an 3 bis 6 Kinder anpassen: nur die Schwärme (Zweiglinge, Goblins), Bosse bleiben ----- */
  (function scaleEncounters() {
    var n = HEROES.length; if (n === 5) return;
    function sc(m) { if (m[0] !== 'zweigling' && m[0] !== 'goblin') return m; return [m[0], Math.max(1, Math.round(m[1] * n / 5))].concat(m.slice(2)); }
    Object.keys(ENC).forEach(function (k) { var e = ENC[k]; e.mons = e.mons.map(sc); if (e.wave) { e.wave.mons = e.wave.mons.map(sc); e.wave.text = e.wave.text.replace(/\d+ Zweiglinge/, e.wave.mons[0][1] + (e.wave.mons[0][1] === 1 ? ' Zweigling' : ' Zweiglinge')); } });
    var note = document.createElement('p'); note.className = 'fine'; note.style.margin = '6px 0 0';
    note.textContent = 'Gruppe mit ' + n + ' Kindern: Zweiglinge und Goblins sind angepasst, Bosse nicht.';
    var hd = $('#v-heldinnen > p.muted'); if (hd) hd.appendChild(document.createTextNode(' ' + note.textContent));
  })();


  /* ============================================================
     Einführung für die Kinder: Folien am Beamer (Bühne 'intro').
     Der DM blättert hier; der Beamer zeigt nur Kicker, Titel und Folie, nie die Tipps.
     ============================================================ */
  function iDie(sides, label) {
    var pts = { 4: '80,14 150,140 10,140', 6: '22,22 138,22 138,138 22,138', 8: '80,8 150,80 80,152 10,80', 10: '80,8 148,64 80,152 12,64', 12: '80,8 152,60 124,146 36,146 8,60' }[sides];
    return '<figure><svg viewBox="0 0 160 160"><polygon points="' + pts + '" fill="#1c3a28" stroke="#c9a24b" stroke-width="6" stroke-linejoin="round"/><text x="80" y="' + (sides === 4 ? 116 : 96) + '" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="44" fill="#f8efd9">' + sides + '</text></svg><figcaption>' + label + '</figcaption></figure>';
  }
  function iD20() {
    return '<svg class="d20" viewBox="0 0 200 200"><polygon points="100,6 182,53 182,147 100,194 18,147 18,53" fill="#1c3a28" stroke="#c9a24b" stroke-width="6" stroke-linejoin="round"/>' +
      '<polygon points="100,46 152,136 48,136" fill="#2a5238" stroke="#c9a24b" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M100,6 100,46 M182,53 152,136 M18,53 48,136 M182,147 152,136 M18,147 48,136 M100,194 100,170 M100,46 182,53 M100,46 18,53 M48,136 100,194 152,136" stroke="#c9a24b" stroke-width="3" fill="none" opacity=".75"/>' +
      '<text x="100" y="118" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="44" fill="#f3d27c">20</text></svg>';
  }
  function iCards(list, cls) { return '<div class="' + (cls || 'cols') + '">' + list.map(function (c, i) { return '<div class="cd">' + (c[2] ? '<i class="n">' + c[2] + '</i>' : '') + '<b>' + c[0] + '</b><span>' + c[1] + '</span></div>'; }).join('') + '</div>'; }
  var INTRO = [
    { k: 'Willkommen im', t: 'Höllenfeuerclub', b: function () { return lampSvg() + '<p>Heute werdet ihr zu Heldinnen und Helden.</p>'; },
      note: 'Licht etwas dimmen, Musik „Abend im Dorf“ an (Taste M). Kurz sagen, wie lange ihr heute spielt.' },
    { t: 'Was ist ein Rollenspiel?', b: function () { return '<p>Wir erzählen zusammen eine Geschichte.</p>' + iCards([['Ihr', 'spielt jede und jeder eine Figur und entscheidet, was sie tut.'], ['Ich', 'bin die Spielleitung. Ich beschreibe die Welt und spiele alle anderen.']]); },
      note: 'Frag: Wer hat schon mal so etwas gespielt, z. B. Theater, Werwolf oder ein Rollenspiel am Computer?' },
    { t: 'Wer gewinnt?', b: function () { return '<p class="big">Ihr alle, zusammen.</p><p>Ihr spielt nicht gegeneinander. Es gibt kein Spielbrett: Die Welt entsteht in unseren Köpfen. Alles, was ihr euch traut, dürft ihr versuchen.</p>'; },
      note: 'Wichtig: Fehler sind erlaubt und oft das Lustigste. Niemand fliegt raus.' },
    { t: 'So läuft das Spiel', b: function () { return iCards([['Ich erzähle', 'was ihr seht, hört und riecht.', '1'], ['Ihr sagt, was ihr tut', '„Ich schleiche zur Tür und lausche.“', '2'], ['Die Würfel entscheiden', 'wenn etwas schiefgehen kann.', '3']]); },
      note: 'Mini-Beispiel spielen: „Vor euch ist eine verschlossene Kiste. Was tut ihr?“ Ein Kind antwortet, du erzählst weiter.' },
    { t: 'Der W20', b: function () { return iD20() + '<p>Würfeln, Bonus vom Bogen dazu. Ist das Ergebnis hoch genug, klappt es.</p><div class="bds"><span class="bd">20 = Volltreffer!</span><span class="bd bad">1 = Patzer</span></div>'; },
      note: 'Alle werfen einmal den W20. Wer am höchsten würfelt, stellt sich nachher zuerst vor.' },
    { t: 'Die anderen Würfel', b: function () { return '<div class="drow">' + iDie(4, 'W4') + iDie(6, 'W6') + iDie(8, 'W8') + iDie(10, 'W10') + iDie(12, 'W12') + '</div><p>Sie zeigen, wie stark ein Treffer ist oder wie gut eine Heilung wirkt. „1W8“ heißt: einen Achter würfeln.</p>'; },
      note: 'Würfel der Größe nach vor sich hinlegen lassen. Wer welche Würfel braucht, steht auf dem Bogen.' },
    { t: 'Euer Heldenbogen', b: function () { return iCards([['Klasse und Volk', 'Wer bist du? Was kannst du?'], ['Trefferpunkte', 'Deine Lebenskraft. Bei 0 fällst du um.'], ['Rüstungsklasse', 'So schwer bist du zu treffen.'], ['Attribute', 'Stärke, Geschick, Konstitution, Intelligenz, Weisheit, Charisma.'], ['Fertigkeiten', 'Darin bist du besonders gut, zum Beispiel Schleichen.'], ['Ausrüstung', 'Waffen, Werkzeug, Proviant und dein Schulabzeichen.']], 'gr'); },
      note: 'Jetzt die Bögen austeilen. Name der Figur und Name des Kindes eintragen lassen.' },
    { k: 'Was kannst du?', t: 'Zwölf Klassen', b: function () { return iCards([['Barbar/in', 'stark und wild'], ['Barde/Bardin', 'Musik und Magie'], ['Druide/Druidin', 'Kräfte der Natur'], ['Hexenmeister/in', 'Magie aus einem Pakt'], ['Kämpfer/in', 'Meister der Waffen'], ['Kleriker/in', 'heilt mit göttlicher Kraft'], ['Magier/in', 'Zauber aus Büchern'], ['Mönch/Mönchin', 'flink, kämpft mit bloßen Händen'], ['Paladin/in', 'Schwur und Schwert'], ['Schurke/Schurkin', 'schleicht und knackt Schlösser'], ['Waldläufer/in', 'Spuren und Pfeil und Bogen'], ['Zauberer/Zauberin', 'Magie im Blut']], 'gr g4'); },
      note: 'Wer frei wählen will: unter „Heldinnen“ → „Gruppe zusammenstellen“ → „Eigene Gruppe“ eintragen und die Bögen drucken.' },
    { k: 'Woher kommst du?', t: 'Zehn Völker', b: function () { return iCards([['Mensch', 'vielseitig'], ['Elf/Elfe', 'scharfe Sinne'], ['Zwerg/in', 'zäh wie Stein'], ['Halbling', 'klein und mutig'], ['Gnom/in', 'klug und neugierig'], ['Ork/Orkin', 'stark und ausdauernd'], ['Drachenblütige', 'Odem wie ein Drache'], ['Tiefling', 'Funken aus dem Feuer'], ['Goliath', 'riesig und kräftig'], ['Aasimar', 'ein Licht von oben']], 'gr g4 g5'); },
      note: 'Volk und Klasse sind frei kombinierbar.' },
    { t: 'Im Kampf', b: function () { return iCards([['Initiative', 'Alle würfeln W20. Wer hoch würfelt, ist früher dran.', '1'], ['Dein Zug', 'Bewegen und eine Aktion: angreifen, zaubern, helfen …', '2'], ['Bei 0 Trefferpunkten', 'fällst du um. Freunde können dir wieder aufhelfen.', '3']]); },
      note: 'Kampf ist nur ein Teil. Reden, schleichen und tricksen klappt oft genauso gut.' },
    { t: 'Unsere Tischregeln', b: function () { return '<ul class="rl"><li>Alle kommen dran. Wir hören einander zu.</li><li>Wir lachen miteinander, nicht übereinander.</li><li>Gewürfelt wird auf dem Tisch. Das Ergebnis gilt.</li><li>Handys bleiben weg.</li><li>Die Spielleitung entscheidet. Fragen darf man immer.</li><li>Zu gruselig? Tipp auf die X-Karte. Niemand muss etwas erklären.</li></ul>'; },
      note: 'Eine Karte mit großem X in die Tischmitte legen. Wird sie angetippt: Szene sofort umlenken, ohne nachzufragen.' },
    { k: 'Unser Abenteuer', t: 'Die Laterne von Eulenbach', b: function () { return '<p>Ihr lernt an der Abenteuerschule in Weidenfurt. Die Herbstferien beginnen, und euer Auftrag klingt leicht: einen Brief nach Eulenbach bringen und dann das Herbstfest feiern.</p><p class="big">Was soll da schon schiefgehen?</p>'; },
      note: 'Spannung aufbauen, nichts verraten.' },
    { t: 'Auf geht’s!', b: function () { return lampSvg() + '<p>Nehmt euren Bogen, sucht euch Würfel aus und gebt eurer Figur einen Namen.</p>'; },
      note: 'Weiter mit Szene 1 „Die Freundesgruppe“: Jedes Kind stellt seine Figur mit zwei Sätzen vor. Dann oben „Titel“ oder „Karte“ wählen.' }
  ];
  var introI = Math.min(Math.max(0, load('intro', 0) | 0), INTRO.length - 1);
  // the 'intro' stage shows a slide deck: this introduction, or the feedback round at the end of a session (FEEDBACK, m10)
  var deck = 'intro', fbI = 0;
  function introState() {
    var D = deck === 'fb' ? FEEDBACK : INTRO, i = deck === 'fb' ? fbI : introI;
    if (!D) return null;
    var s = D[i];
    return { i: i, n: D.length, k: s.k || '', t: s.t, b: s.b() };
  }
  function deckStep(d) { if (deck === 'fb') fbGo(fbI + d); else introGo(introI + d); }
  function introGo(i) {
    deck = 'intro'; introI = Math.min(Math.max(0, i), INTRO.length - 1); save('intro', introI); introUi();
    if (PB.stage === 'intro') pushState(); else setStage('intro');
  }
  function introUi() {
    var c = $('#introCtl'); if (!c) return; var s = INTRO[introI];
    $('#introPos').textContent = (introI + 1) + ' / ' + INTRO.length;
    $('#introT').textContent = (s.k ? s.k + ' ' : '') + s.t;
    $('#introNote').textContent = s.note;
    $$('#introCtl [data-ijump]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.ijump === introI)); });
    $('#introCtl [data-intro="-1"]').disabled = introI === 0;
    $('#introCtl [data-intro="1"]').disabled = introI === INTRO.length - 1;
  }
  (function introCard() {
    var pane = $('#paneScene'); if (!pane) return;
    var d = document.createElement('details'); d.className = 'card introctl'; d.id = 'introCtl'; d.open = load('introOpen', true);
    d.innerHTML = '<summary><b>Einführung für die Kinder</b> <span class="muted">' + INTRO.length + ' Folien am Beamer</span></summary>' +
      '<div class="row ibar"><button class="btn sm" type="button" data-intro="show">Am Beamer zeigen</button><button class="btn ghost sm" type="button" data-intro="-1">← Zurück</button><b id="introPos" aria-live="polite"></b><button class="btn ghost sm" type="button" data-intro="1">Weiter →</button><button class="btn quiet sm" type="button" data-intro="end">Beenden</button></div>' +
      '<p class="inow"><b id="introT"></b></p><p class="inote"><span>Tipp für dich:</span> <span id="introNote"></span></p>' +
      '<div class="ijump">' + INTRO.map(function (s, i) { return '<button type="button" class="chip" data-ijump="' + i + '" aria-pressed="false" title="' + esc(s.t) + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<p class="muted ikeys">Blättern mit Pfeiltasten, Leertaste oder Presenter, auch im Beamer-Fenster.</p>';
    pane.insertBefore(d, pane.firstChild);
    d.addEventListener('toggle', function () { save('introOpen', d.open); });
    d.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ijump != null) { introGo(+b.dataset.ijump); return; }
      var a = b.dataset.intro;
      if (a === 'show') { deck = 'intro'; if (!pwAlive()) openBeamer(); setStage('intro'); }
      else if (a === 'end') { setStage('title'); }
      else if (a) introGo(introI + parseInt(a, 10));
    });
    var css = document.createElement('style'); css.textContent =
      '.introctl{margin:0 0 14px}.introctl>summary{cursor:pointer;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}.introctl .ibar{margin-top:12px;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.introctl #introPos{min-width:4.5em;text-align:center}.introctl .inow{margin:12px 0 4px;font-size:1.1rem}.introctl .inote{margin:0 0 10px}.introctl .inote>span:first-child{font-weight:700}' +
      '.introctl .ijump{display:flex;gap:6px;flex-wrap:wrap}.introctl .ijump .chip{min-width:2.4em}.introctl .ikeys{margin:10px 0 0;font-size:.9rem}';
    document.head.appendChild(css);
    introUi();
  })();
  document.addEventListener('keydown', function (e) {
    if (PB.stage !== 'intro' || e.target.matches('input, textarea, select, button') && e.key === ' ' || e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    var dk = (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') ? 1 : (e.key === 'ArrowLeft' || e.key === 'PageUp') ? -1 : 0;
    if (dk) { e.preventDefault(); deckStep(dk); }
  });
  window.addEventListener('message', function (e) {
    var m = e.data; if (!m || m.app !== 'eulenbach-beamer' || m.ev !== 'ikey' || e.source !== PW) return;
    if (PB.stage === 'intro') deckStep(m.d > 0 ? 1 : -1);
  });
