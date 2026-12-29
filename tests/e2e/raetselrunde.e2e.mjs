import { startServer } from '../../server/index.mjs';
import { BASE } from './lib.mjs';
/** A puzzle on the stage: beamer and two phones solve it together over the relay. Every machine is solved by touching a phone, and no byte gives the answer away. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const dm = await open('#/m/spieler'), shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null);
    await dm.page.getByText('Zum ersten Mal?').click(); await dm.page.getByLabel(/Adresse des Servers/).fill(server); await dm.page.getByRole('button', { name: 'Runde öffnen' }).click();
    await dm.page.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await dm.page.textContent('.rd-code strong');
    const phone = async (name, size) => { const t = await open(`#/spieler/${code}?server=${server}`, { ...size, campaign: false, touch: true }); const x = { ...t, bytes: '' }; t.page.on('websocket', (ws) => ws.on('framereceived', (f) => { x.bytes += f.payload; })); await t.page.getByLabel('Dein Name').fill(name); await t.page.getByRole('button', { name: 'Beitreten' }).click(); await t.page.locator('.rd-tasten').waitFor(); return x; };
    const lea = await phone('Lea', { width: 390, height: 780 }), tim = await phone('Tim', { width: 360, height: 640 });
    const beamer = await dm.ctx.newPage(); await beamer.setViewportSize({ width: 1280, height: 720 }); await beamer.goto(`${BASE}#/spieler`); await dm.page.bringToFront();
    const make = (type, level, more = {}) => dm.page.evaluate(async ([type, level, more]) => {
      const { createPuzzle, showPuzzle } = await import('/src/modules/raetsel/store.ts'), { updateEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), l = await import('/src/modules/raetsel/logic.ts');
      const e = await createPuzzle(type, useApp.getState().campaignId, level), { seed, state } = e.data; await updateEntity(e.id, { data: { consequence: 'GEHEIM Der Drache erwacht.', ...more } }); await showPuzzle(e.id);
      const plan = { zahlen: () => [...l.numberLock(level, seed).code.flatMap((c, i) => Array(c > 5 ? 10 - c : c).fill(`Rad ${i + 1} ${c > 5 ? 'tiefer' : 'höher'}`)), 'Riegel ziehen'], kombi: () => [...l.gemLock(level, seed).code.map((c) => l.GEMS[c]), 'Kombination prüfen'], logik: () => [`Tür hinter ${l.GUARDS[l.guards(level, seed).door].dat} öffnen`],
        paare: () => { const c = l.pairCards(level, seed); return [...new Set(c)].flatMap((v) => c.flatMap((x, k) => (x === v ? [`Verdeckte Platte ${k + 1}`] : []))); }, runen: () => l.sequence(type, level, seed).map((x) => `Rune ${x + 1}`), klang: () => l.sequence(type, level, seed).map((x) => `Glocke ${x + 1}`),
        hebel: () => state.open.flatMap((p, i) => (p ? [`Schale ${i + 1}, `] : [])), spiegel: () => { const p = l.mirrorPuzzle(level, seed); return Object.keys(p.mirrors).filter((k) => p.mirrors[k] !== state.m[k]).map((k) => `Spiegel Reihe ${Math.floor(k / p.n) + 1} Spalte ${(k % p.n) + 1} drehen`); }, labyrinth: () => { const m = l.maze(level, seed); return l.mazePath(m).map((c) => [((c % m.n) + .5) / m.n, (Math.floor(c / m.n) + .5) / m.n]); }, schiebe: () => [] }[type]();
      return { id: e.id, seed, plan };
    }, [type, level, more]);
    const data = (id) => dm.page.evaluate(async (i) => (await (await import('/src/core/db.ts')).db.entities.get(i)).data, id), seeds = [];
    const press = (p, name) => p.page.locator('.rz-spiel').getByRole('button', { name, exact: !name.endsWith(', ') }).tap();

    // ---- the first one: from the hint on the phone to the open door, two people at once
    const first = await make('zahlen', 1); seeds.push(first.seed);
    await lea.page.getByText('Vor euch: Zahlenschloss').waitFor(); await lea.page.waitForTimeout(300); await shot(lea.page, 'rr-ruf'); await lea.page.getByRole('button', { name: 'Mitlösen' }).click();
    await tim.page.getByRole('tab', { name: 'Bühne' }).click(); for (const x of [lea, tim]) await x.page.locator('.rd-seite .rz-geraet').waitFor();
    ok(true, 'Beide Handys zeigen das Rätsel');
    await beamer.locator('.rd-raetsel .rz-geraet').waitFor(); await beamer.waitForTimeout(1300); await shot(beamer, 'rr-beamer'); await shot(lea.page, 'rr-zahlen');
    const fits = (sel) => [...document.querySelectorAll(sel)].every((e) => { const b = e.getBoundingClientRect(); return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; });
    ok(await beamer.evaluate(fits, '.rd-raetsel .rz-geraet, .rd-raetsel header, .rd-raetsel .rz-gravur'), 'Auf dem Beamer passt alles ins Bild');
    ok(await tim.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Am kleinen Handy ragt nichts hinaus');
    await Promise.all([press(lea, 'Rad 1 höher'), press(tim, 'Rad 2 höher')]); await lea.page.waitForTimeout(600);
    ok(String((await data(first.id)).state.wheels) === '1,1,0', 'Zwei Hände zugleich: kein Zug geht verloren');
    await press(lea, 'Rad 1 tiefer'); await press(tim, 'Rad 2 tiefer');
    await dm.page.evaluate(async (i) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(i, (e) => { e.data.hints[0].shown = true; }); }, first.id);
    await lea.page.locator('.rz-hinweis').waitFor(); ok(!(await lea.page.locator('.rd-geraet').innerText()).includes('Lösung'), 'Freigegebener Hinweis kommt an');
    for (const [i, n] of first.plan.entries()) await press(i % 2 ? lea : tim, n);
    ok(!(lea.bytes + tim.bytes).includes('GEHEIM'), 'Was dahinter wartet, bleibt bis zur Lösung geheim');
    for (const x of [lea, tim]) await x.page.locator('.rz-sieg').waitFor(); await beamer.locator('.rz-sieg').waitFor(); await lea.page.waitForTimeout(500); await shot(lea.page, 'rr-geloest'); await shot(beamer, 'rr-beamer-geloest');
    ok((await lea.page.textContent('.rz-sieg')).includes('Der Drache erwacht') && (await data(first.id)).solved, 'Gemeinsam gelöst, die Folge erscheint bei allen');
    ok(await dm.page.evaluate(async () => (await (await import('/src/core/db.ts')).db.log.where('type').equals('note.logged').toArray()).some((l) => /Rätsel gelöst: Zahlenschloss, die letzte Hand hatte (Lea|Tim)/.test(l.text))), 'Steht mit Namen im Protokoll');
    lea.bytes = tim.bytes = '';

    // ---- all the others, touched on the phone only
    for (const type of ['kombi', 'logik', 'paare', 'hebel', 'spiegel', 'runen', 'klang', 'labyrinth', 'schiebe']) {
      const { id, seed, plan } = await make(type, 1, { consequence: '' }); seeds.push(seed); await lea.page.waitForFunction((n) => document.querySelector('.rd-ratekopf h1')?.textContent === n, await dm.page.evaluate(async (i) => (await (await import('/src/core/db.ts')).db.entities.get(i)).name, id)); await lea.page.waitForTimeout(150);
      if (type === 'labyrinth') {
        const b = await lea.page.locator('.rz-geraet').boundingBox(), at = ([x, y]) => [b.x + b.width * (40 + 520 * x) / 600, b.y + b.height * (40 + 520 * y) / 600];
        await lea.page.mouse.move(...at(plan[0])); await lea.page.mouse.down(); for (const c of plan.slice(1)) await lea.page.mouse.move(...at(c)); await lea.page.mouse.up();
      } else if (type === 'runen' || type === 'klang') for (let k = 2; k <= plan.length; k++) { for (const n of plan.slice(0, k)) await press(lea, n); if (k < plan.length) await lea.page.waitForTimeout(900 + 350 + (k + 1) * 720 + 300); }
      else if (type === 'schiebe') { const before = String((await data(id)).state.tiles); for (const t of await lea.page.locator('.rz-platte > rect').all()) { const b = await t.boundingBox(); await lea.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await lea.page.waitForTimeout(60); if (String((await data(id)).state.tiles) !== before) break; } let neu = before; for (let i = 0; i < 40 && neu === before; i++) { await lea.page.waitForTimeout(100); neu = String((await data(id)).state.tiles); } ok(neu !== before, 'schiebe: Platten rutschen'); }
      else for (const n of plan) { if (await lea.page.locator('.rz-sieg').count()) break; await press(lea, n); }
      await shot(lea.page, `rr-${type}`);
      if (type !== 'schiebe') { const won = await lea.page.locator('.rz-sieg').waitFor({ timeout: 4000 }).then(() => true, () => false); ok(won, `${type}: am Handy lösbar`); }
    }
    ok(lea.bytes.length > 2000 && !seeds.some((s) => (lea.bytes + tim.bytes).includes(s)), 'Keine Startzahl kam auf einem Handy an');

    // ---- the fullest sheets on the big screen
    for (const [type, level] of [['zahlen', 3], ['logik', 3], ['kombi', 3]]) {
      const { id } = await make(type, level, { consequence: 'Die Wand gleitet zur Seite, und kalte Luft schlägt euch entgegen.' }); await dm.page.evaluate(async (i) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(i, (e) => { e.data.hints.forEach((h) => { h.shown = true; }); }); }, id);
      await beamer.locator('.rd-ebene.kommt .rz-hinweis').nth(1).waitFor(); await beamer.waitForTimeout(1300); await shot(beamer, `rr-voll-${type}`);
      ok(await beamer.evaluate(fits, '.rd-raetsel .rz-geraet, .rd-raetsel header, .rd-raetsel .rz-beiwerk > *, .rd-raetsel li'), `${type}, schwer, mit allen Hinweisen: passt auf den Beamer`);
      await dm.page.evaluate(async (i) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(i, { data: { solved: true } }); }, id); await beamer.locator('.rd-ebene.kommt .rz-sieg').waitFor(); await beamer.waitForTimeout(700); await shot(beamer, `rr-offen-${type}`);
      ok(await beamer.evaluate(fits, '.rd-raetsel .rz-geraet, .rd-raetsel header, .rd-raetsel .rz-beiwerk > *, .rd-raetsel li'), `${type}, gelöst: passt auch`);
    }

    // ---- rights, touching the beamer, taking it off again
    const last = await make('hebel', 2); await tim.page.locator('.rd-ratekopf h1', { hasText: 'Flammenfeld' }).waitFor();
    await dm.page.getByRole('button', { name: 'Tim verwalten' }).click(); await dm.page.locator('.rd-person').getByRole('switch', { name: 'Rätsel lösen' }).click({ force: true });
    await tim.page.getByText('Du schaust gerade zu').waitFor(); ok(await tim.page.locator('.rz-spiel').evaluate((e) => e.inert), 'Ohne Recht schaut man nur zu');
    const old = String((await data(last.id)).state.open); await beamer.locator('.rz-spiel').getByRole('button', { name: /^Schale 1,/ }).click(); await beamer.waitForTimeout(400); ok(String((await data(last.id)).state.open) !== old, 'Auch am Beamerbild anfassbar');
    await dm.page.waitForTimeout(300); await shot(dm.page, 'rr-leitung');
    await dm.page.evaluate(async () => { const { hidePuzzle } = await import('/src/modules/raetsel/store.ts'); await hidePuzzle(); }); await lea.page.locator('.rd-ratekopf').waitFor({ state: 'detached' }); await lea.page.locator('.rd-buehne[data-art=titel]').waitFor(); ok(true, 'Danach steht wieder da, was vorher zu sehen war');
    for (const x of [dm, lea, tim]) ok(!x.errors.length, `keine Fehler ${x.errors.slice(0, 2).join(' | ')}`);
    for (const x of [lea, tim, dm]) await x.close();
  } finally { await relay.close?.(); }
};
