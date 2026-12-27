// Step 1 of the Atlas export: takes the adventure out of the DM helper.
// Opens the built Eulenbach_DM-Helfer_2.0.html in Chromium and writes to atlas/build/:
//   content.json  scenes and knowledge as Markdown, monsters, encounters, heroes, maps, tokens
//   maps/*.webp   the built-in sketches as the players see them (no grid, no DM layer, no spoiler labels)
//   tokens/*.webp one medallion per hero class, monster and person
// The texts are copied word for word; only the layout becomes Markdown.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'atlas', 'build');
const FILE = 'file://' + path.join(ROOT, 'Eulenbach_DM-Helfer_2.0.html');
const V5 = fs.readFileSync(path.join(ROOT, 'ref', 'eulenbach_dm_helfer_v5.html'), 'utf8');

/** A `var NAME = …;` literal of the v5 script, evaluated on its own (plain data, no functions). */
function v5Literal(name, close) {
  const start = V5.indexOf('var ' + name + ' = ');
  if (start < 0) throw new Error('v5: ' + name + ' not found');
  const end = V5.indexOf(close, start);
  const src = V5.slice(start + ('var ' + name + ' = ').length, end + close.length - 1);
  return vm.runInNewContext('(' + src + ')');
}

/* ---------- runs in the page ---------- */
function pageExtract() {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clean = (s) => s.replace(/\s+/g, ' ').trim();

  // Inline HTML to Markdown: bold, italics, line breaks; everything else as its text.
  function inline(node) {
    let out = '';
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) { out += n.textContent.replace(/\s+/g, ' '); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName.toLowerCase();
      if (tag === 'button' || tag === 'input' || tag === 'svg') return;
      if (tag === 'br') { out += '\n'; return; }
      const inner = inline(n);
      if (!inner.trim()) { out += inner; return; }
      if (tag === 'b' || tag === 'strong') out += '**' + inner.trim() + '**' + (/\s$/.test(inner) ? ' ' : '');
      else if (tag === 'em' || tag === 'i') out += '*' + inner.trim() + '*' + (/\s$/.test(inner) ? ' ' : '');
      else out += inner;
    });
    return out;
  }
  const text = (n) => inline(n).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').trim();
  const quote = (s) => s.split('\n').map((l) => '> ' + l).join('\n');
  // A pill (DC, effect …) becomes a bold or italic tag after the line.
  const pill = (p) => (p.classList.contains('dc') ? '**' + clean(p.textContent) + '**' : '*' + clean(p.textContent) + '*');

  function list(ul, ordered) {
    return $$(':scope > li', ul).map((li, i) => {
      const mark = ordered ? (i + 1) + '. ' : '- ';
      const box = $('input[type=checkbox]', li);
      const spans = $$(':scope > span, :scope > label > span', li);
      let body;
      if (spans.length) {
        const main = spans.find((s) => !s.classList.contains('pill')) || spans[0];
        const tags = $$('.pill', li).filter((p) => !main.contains(p) || p.parentNode === main).map(pill);
        // pills inside the main span (clue lines) are part of the line
        const inner = main.cloneNode(true); $$('.pill', inner).forEach((p) => p.remove());
        body = text(inner) + (tags.length ? ' · ' + tags.join(' · ') : '');
      } else body = text(li);
      return (box ? '- [ ] ' : mark) + body.replace(/\n/g, ' ');
    }).join('\n');
  }

  function block(el) {
    const c = el.classList;
    if (c.contains('scene-head')) return null;
    if (c.contains('read')) return '> [!quote] Vorlesen\n' + quote(text(el));
    if (c.contains('handout')) {
      const head = clean($('.eyebrow', el).textContent);
      const body = $$('p', el).map(text).join('\n\n');
      return '> [!example] ' + head + '\n' + quote(body);
    }
    if (c.contains('callout')) {
      const box = c.contains('fightc') ? ($(':scope > div', el) || el) : el;
      const title = $('b', box); const t = title ? clean(title.textContent) : '';
      const rest = box.cloneNode(true); const rb = $('b', rest); if (rb) rb.remove(); $$('button', rest).forEach((b) => b.remove());
      const kind = c.contains('fightc') ? 'danger' : c.contains('cliff') ? 'tip' : 'info';
      const btn = $('button[data-enc]', el);
      const enc = btn ? '\n>\n> Begegnung in Atlas: **' + ({ fest: 'Herbstfest · Welle 1', tor: 'Tor', keller: 'Keller', halle: 'Halle', finale: 'Finale' })[btn.dataset.enc] + '**' : '';
      return '> [!' + kind + '] ' + t + '\n' + quote(text(rest)) + enc;
    }
    if (c.contains('blk')) {
      const parts = [];
      el.childNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toLowerCase();
        if (tag === 'h4') parts.push('## ' + clean(n.textContent));
        else if (tag === 'ul') parts.push(list(n, false));
        else if (tag === 'ol') parts.push(list(n, true));
        else if (n.classList.contains('callout')) parts.push(block(n));
        else if (tag === 'p') parts.push(text(n));
      });
      return parts.join('\n\n');
    }
    if (c.contains('spot')) return '**Spotlight:** ' + $$('.pill', el).map((p) => clean(p.textContent)).join(' · ');
    if (el.tagName === 'P') return text(el);
    // anything else was added by the 2.0 helper (scene bar, buttons), not by the adventure
    return null;
  }

  const scenes = $$('#scenes article.scene').map((a) => {
    const head = $('.scene-head', a);
    const pills = $$('.pill', head).map((p) => clean(p.textContent));
    const md = $$(':scope > *', a).map(block).filter(Boolean).join('\n\n');
    const encs = $$('button[data-enc]', a).map((b) => b.dataset.enc);
    return { short: a.dataset.short, session: Number(a.dataset.s), minutes: Number(a.dataset.time), title: clean($('h3', head).textContent), pills, md, encs };
  });

  // Knowledge: each card becomes a section of one note.
  function card(k) {
    const parts = ['## ' + clean($('h3', k).textContent)];
    $$(':scope > *', k).forEach((n) => {
      const tag = n.tagName.toLowerCase();
      if (tag === 'h3') return;
      if (tag === 'ol') parts.push(list(n, true));
      else if (tag === 'ul') parts.push(list(n, false));
      else if (tag === 'p') parts.push(text(n));
      else if (n.classList.contains('npcs')) parts.push($$('.npc', n).map((p) => '- **' + clean($('b', p).textContent) + '** · ' + clean($('.voice', p).textContent) + ' · ' + clean($('q', p).textContent)).join('\n'));
      else if (n.classList.contains('tblwrap')) {
        const rows = $$('tr', n).map((tr) => '| ' + $$('th,td', tr).map((td) => text(td)).join(' | ') + ' |');
        rows.splice(1, 0, '|' + ' --- |'.repeat($$('tr:first-child th', n).length));
        parts.push(rows.join('\n'));
      } else parts.push(text(n));
    });
    return parts.join('\n\n');
  }
  const wissen = $$('#kgrid .kcard').map(card).join('\n\n');
  const npcs = $$('#kgrid .npc').map((p) => ({ name: clean($('b', p).textContent), voice: clean($('.voice', p).textContent), quote: clean($('q', p).textContent) }));
  return { scenes, wissen, npcs };
}

/* The built-in sketches, as builtinRaster in src/m1_store.js draws them for the players (spoiler labels hidden),
   plus what only the game master sees: the marks of the sketch and the DM texts, in picture pixels. */
async function pageMaps(spec) {
  const font = (/@font-face\{font-family:'EB Garamond';[^}]*font-style:normal[^}]*\}/.exec(document.getElementById('fontfaces').textContent) || [''])[0];
  const out = {};
  for (const key of Object.keys(spec.BUILTIN)) {
    const B = spec.BUILTIN[key];
    const src = document.querySelector('#' + B.src + ' svg');
    const k = B.cols ? spec.P / B.cs : 2.4, W = Math.round(B.crop[2] * k), H = Math.round(B.crop[3] * k);
    const inCrop = (x, y) => x >= B.crop[0] && x <= B.crop[0] + B.crop[2] && y >= B.crop[1] - 20 && y <= B.crop[1] + B.crop[3];
    const px = (x, y) => ({ x: Math.round((x - B.crop[0]) * k), y: Math.round((y - B.crop[1]) * k) });
    const clone = src.cloneNode(true);
    clone.setAttribute('viewBox', B.crop.join(' ')); clone.setAttribute('width', W); clone.setAttribute('height', H);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.querySelectorAll('.m-grid, .m-frame').forEach((n) => n.remove());
    const marks = [], gmTexts = [];
    clone.querySelectorAll('g').forEach((g) => {
      const c = g.firstElementChild;
      if (c && /\bmk-/.test(c.getAttribute('class') || '')) {
        const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy');
        if (inCrop(cx, cy)) marks.push({ ...px(cx, cy), type: c.getAttribute('class').replace('mk-', ''), label: g.textContent.trim() });
        g.setAttribute('class', 'dm');
      }
    });
    const spoil = spec.SPOILER[B.src] || [];
    clone.querySelectorAll('text').forEach((t) => {
      const s = t.textContent.trim();
      const isDm = !!t.closest('.dm') || /^S Snirk ·/.test(s) || spoil.includes(s);
      if (!isDm) return;
      const x = +t.getAttribute('x'), y = +t.getAttribute('y');
      if (!t.closest('g.dm') || !/\bmk-t\b/.test(t.getAttribute('class') || '')) {
        if (inCrop(x, y)) gmTexts.push({ ...px(x, y), text: s, anchor: t.getAttribute('text-anchor') || 'start' });
      }
      if (!t.closest('.dm')) { const w = document.createElementNS('http://www.w3.org/2000/svg', 'g'); w.setAttribute('class', 'dm'); t.parentNode.insertBefore(w, t); w.appendChild(t); }
    });
    clone.querySelectorAll('.dm').forEach((n) => n.remove());
    const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = font + spec.SVG_CSS; clone.insertBefore(st, clone.firstChild);
    const d = new XMLSerializer().serializeToString(clone).replace(/var\((--[a-z-]+)\)/g, (m, v) => spec.COLORS[v] || '#000');
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d); });
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#e9d9b5'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
    out[key] = { name: B.name, w: W, h: H, cols: B.cols, rows: B.rows, cell: B.cols ? spec.P : 0, ox: B.ox * k, oy: B.oy * k,
      data: c.toDataURL('image/webp', 0.92), marks, gmTexts };
  }
  return out;
}

/* A token: a parchment medallion with a short name, in the colour of its side. */
async function pageToken(t) {
  await document.fonts.ready;
  const S = 256, c = document.createElement('canvas'); c.width = S; c.height = S; const g = c.getContext('2d');
  const r = S / 2 - 4;
  const grad = g.createRadialGradient(S * 0.42, S * 0.38, S * 0.05, S / 2, S / 2, r);
  grad.addColorStop(0, '#f6ecd2'); grad.addColorStop(0.75, '#e9d9b5'); grad.addColorStop(1, '#cdb682');
  g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fillStyle = grad; g.fill();
  g.lineWidth = 10; g.strokeStyle = t.color; g.stroke();
  g.beginPath(); g.arc(S / 2, S / 2, r - 14, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = '#b08d3c'; g.stroke();
  g.fillStyle = t.color; g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = t.label.length <= 1 ? 140 : t.label.length === 2 ? 108 : 80;
  g.font = '700 ' + size + 'px Cinzel, "EB Garamond", Georgia, serif';
  g.fillText(t.label, S / 2, S / 2 + size * 0.06);
  return c.toDataURL('image/webp', 0.95);
}

const SPEC = {
  P: 140,
  // as in src/m1_store.js
  BUILTIN: {
    village: { name: 'Dorfplatz', src: 'mapVillage', crop: [0, 0, 572, 424], cols: 16, rows: 12, ox: 20, oy: 26, cs: 32 },
    hall: { name: 'Halle', src: 'mapHall', crop: [0, 0, 360, 370], cols: 10, rows: 10, ox: 20, oy: 26, cs: 32 },
    cellar: { name: 'Keller', src: 'mapCellar', crop: [0, 0, 232, 248], cols: 6, rows: 6, ox: 20, oy: 26, cs: 32 },
    tower: { name: 'Turmstube', src: 'mapCellar', crop: [242, 0, 232, 248], cols: 6, rows: 6, ox: 20, oy: 26, cs: 32 },
    region: { name: 'Die Gegend', src: 'mapRegion', crop: [0, 0, 400, 505], cols: 0, rows: 0, ox: 0, oy: 0, cs: 32 }
  },
  SPOILER: {
    mapHall: ['Falltür'],
    mapCellar: ['Falltür', 'Truhe', 'Rinne (C)', 'Ost (B)', 'Zwillings-', 'laterne'],
    mapRegion: ['Goblinhöhle', '(überflutet)', 'Wurzeldamm', 'Bach (fast trocken)']
  },
  COLORS: { '--map-ground': '#e9d9b5', '--danger': '#7b1f1f', '--muted': '#6b4f2a', '--accent': '#2d5a3d', '--ember': '#b4641c' }
};

// Colour roles of the app: forest green for the heroes, wine red for enemies, gold-brown for the people of the village.
const HERO = '#2d5a3d', FOE = '#7b1f1f', NPC = '#6b4f2a';
const TOKENS = [
  ['barbarin', 'Barbarin', 'Ba', HERO], ['bardin', 'Bardin', 'Bd', HERO], ['druidin', 'Druidin', 'Dr', HERO], ['hexenmeisterin', 'Hexenmeisterin', 'He', HERO],
  ['kaempferin', 'Kämpferin', 'Kä', HERO], ['klerikerin', 'Klerikerin', 'Kl', HERO], ['magierin', 'Magierin', 'Ma', HERO], ['moenchin', 'Mönchin', 'Mö', HERO],
  ['paladinin', 'Paladinin', 'Pa', HERO], ['schurkin', 'Schurkin', 'Sc', HERO], ['waldlaeuferin', 'Waldläuferin', 'Wa', HERO], ['zauberin', 'Zauberin', 'Za', HERO],
  ['zweigling', 'Zweigling', 'Z', FOE], ['goblin', 'Goblin-Krieger', 'G', FOE], ['snirk', 'Snirk', 'Sn', FOE], ['rankenhirte', 'Rankenhirte', 'R', FOE],
  ['bror', 'Bror Eisenfaust', 'Br', NPC], ['mirelle', 'Mirelle Tannhain', 'Mi', NPC], ['pip', 'Pip', 'Pip', NPC], ['grizzel', 'Grizzel', 'Gri', NPC],
  ['mok', 'Mok', 'Mok', NPC], ['oma', 'Oma Wurzelzahn', 'Oma', NPC], ['fackelkinder', 'Fackelkinder', 'FK', NPC], ['kranich', 'Meisterin Kranich', 'Kr', NPC]
];

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const d of ['maps', 'tokens']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
  const css = /var SVG_CSS = '([^']*)'/.exec(fs.readFileSync(path.join(ROOT, 'src', 'm1_store.js'), 'utf8'));
  if (!css) throw new Error('SVG_CSS not found in src/m1_store.js');
  SPEC.SVG_CSS = css[1];

  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(FILE);
  await page.waitForSelector('#scenes article.scene', { state: 'attached' });
  await page.waitForSelector('#mapVillage svg', { state: 'attached' });
  const content = await page.evaluate(pageExtract);
  const maps = await page.evaluate(pageMaps, SPEC);
  const tokens = {};
  for (const [id, name, label, color] of TOKENS) {
    const data = await page.evaluate(pageToken, { label, color });
    const file = 'tokens/' + id + '.webp';
    fs.writeFileSync(path.join(OUT, file), Buffer.from(data.split(',')[1], 'base64'));
    tokens[id] = { name, label, color, file, side: color === HERO ? 'hero' : color === FOE ? 'foe' : 'npc' };
  }
  await browser.close();
  if (errors.length) throw new Error('page errors: ' + errors.join('; '));

  for (const key of Object.keys(maps)) {
    const file = 'maps/' + key + '.webp';
    fs.writeFileSync(path.join(OUT, file), Buffer.from(maps[key].data.split(',')[1], 'base64'));
    delete maps[key].data; maps[key].file = file;
  }
  const data = {
    scenes: content.scenes, wissen: content.wissen, npcs: content.npcs, maps, tokens,
    mon: v5Literal('MON', '\n  };'), enc: v5Literal('ENC', '\n  };'), heroes: v5Literal('HEROES', '\n  ];')
  };
  fs.writeFileSync(path.join(OUT, 'content.json'), JSON.stringify(data, null, 1));
  console.log('scenes', data.scenes.length, '· maps', Object.keys(maps).length, '· tokens', Object.keys(tokens).length, '· monsters', Object.keys(data.mon).length);
}
main().catch((e) => { console.error(e); process.exit(1); });
