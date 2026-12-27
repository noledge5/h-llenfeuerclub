// Build a puzzle, play it on the tablet view until solved, release a hint, fire a trap, play the games.
export default async ({ open, ok: check }) => {
  const ok = (text, cond) => check(cond, text);
  const t = await open('#/m/raetsel');
  const { page } = t;
  await page.waitForSelector('.rz-regal button');
  ok('ten devices', (await page.locator('.rz-regal button').count()) === 10);
  await page.waitForTimeout(300); await t.shot('regal');
  await page.getByRole('button', { name: /Zahlenschloss/ }).click();
  await page.waitForSelector('.rz-gravur');
  ok('clues are engraved', (await page.locator('.rz-gravur li').count()) >= 2);
  await page.getByRole('switch', { name: /Hinweis 1/ }).click({ force: true });
  await page.waitForSelector('.rz-hinweis');
  await page.waitForTimeout(300); await t.shot('zahlenschloss');
  const id = page.url().split('/').pop();
  const code = await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); const { numberLock } = await import('/src/modules/raetsel/logic.ts'); const e = await db.entities.get(i); return numberLock(e.data.level, e.data.seed).code; }, id);
  // second window: same data, a hint released here shows up there at once
  const two = await page.context().newPage(); await two.goto(`${page.url().split('#')[0]}#/m/raetsel/${id}/spielen`); await two.waitForSelector('.rz-buehne');
  await page.evaluate(async (i) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(i, (e) => { e.data.hints[1].shown = true; }); }, id);
  await two.waitForFunction(() => document.querySelectorAll('.rz-hinweis').length === 2, null, { timeout: 5000 });
  ok('second window follows live, without the solution', !(await two.innerText('.rz-buehne')).includes('Lösung')); await two.close();
  await page.getByRole('button', { name: 'Tablet herumgeben' }).click();
  const stage = page.locator('.rz-buehne');
  ok('players never see the solution', !(await stage.innerText()).includes('Lösung'));
  for (let i = 0; i < code.length; i++) for (let k = 0; k < code[i]; k++) { await stage.getByRole('button', { name: `Rad ${i + 1} höher` }).click(); await page.waitForTimeout(60); }
  await stage.getByRole('button', { name: 'Riegel ziehen' }).click();
  await page.waitForSelector('.rz-buehne .rz-sieg');
  ok('lock opens', true);
  const logged = await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.log.where('type').equals('note.logged').toArray()).some((l) => l.text?.includes('Rätsel gelöst')); });
  ok('solved puzzle is in the log', logged);
  await t.shot('geloest');
  ok('no more hints once it is open', (await page.locator('.rz-buehne .rz-hinweis').count()) === 0);
  const b = await page.locator('.rz-verlassen').boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.waitForTimeout(1400); await page.mouse.up();
  ok('long press leaves', (await page.locator('.rz-buehne').count()) === 0);

  // every other device: draw it at medium level and solve it through its own state
  for (const type of ['kombi', 'schiebe', 'runen', 'klang', 'spiegel', 'hebel', 'labyrinth', 'paare', 'logik']) {
    const pid = await page.evaluate(async (k) => { const { createPuzzle } = await import('/src/modules/raetsel/store.ts'); const { useApp } = await import('/src/core/store.ts'); return (await createPuzzle(k, useApp.getState().campaignId, 2)).id; }, type);
    await page.evaluate((h) => { location.hash = h; }, `#/m/raetsel/${pid}`);
    await page.waitForSelector('.rz-tisch .rz-geraet'); await page.waitForTimeout(250);
    if (type === 'spiegel') {
      const todo = await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); const l = await import('/src/modules/raetsel/logic.ts'); const { data: d } = await db.entities.get(i); const p = l.mirrorPuzzle(d.level, d.seed); return Object.keys(p.mirrors).filter((k) => p.mirrors[k] !== d.state.m[k]).map((k) => `Spiegel Reihe ${Math.floor(k / p.n) + 1} Spalte ${(k % p.n) + 1} drehen`); }, pid);
      for (const n of todo) { if (await page.locator('.rz-sieg').count()) break; await page.getByRole('button', { name: n }).click(); await page.waitForTimeout(120); }
      await page.waitForTimeout(200); ok('light reaches the crystal', (await page.locator('.rz-sieg').count()) === 1);
    }
    if (type === 'hebel') {
      const todo = await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); const { data: d } = await db.entities.get(i); return d.state.open.flatMap((p, k) => (p ? [k + 1] : [])); }, pid);
      for (const n of todo) { await page.getByRole('button', { name: new RegExp(`^Schale ${n},`) }).click(); await page.waitForTimeout(120); }
      await page.waitForTimeout(200); ok('all bowls burn', (await page.locator('.rz-sieg').count()) === 1);
    }
    if (type === 'schiebe') { const before = await page.locator('.rz-platte').first().getAttribute('style'); const tiles = page.locator('.rz-platte'); for (let i = 0; i < 8; i++) await tiles.nth(i).dispatchEvent('click'); await page.waitForTimeout(200); ok('tiles move', (await Promise.all([...Array(8)].map((_, i) => tiles.nth(i).getAttribute('style')))).some((s) => s !== before)); }
    if (type === 'labyrinth') { const g = page.locator('.rz-irrgarten'); await g.focus(); for (const k of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(k); await page.waitForTimeout(200); ok('the spark moves', await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); return (await db.entities.get(i)).data.state.at !== 0; }, pid)); }
    await t.shot(type);
    if (['kombi', 'runen', 'klang', 'logik', 'paare'].includes(type)) {
      const plan = await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); const l = await import('/src/modules/raetsel/logic.ts'); const { type, level, seed } = (await db.entities.get(i)).data;
        if (type === 'kombi') return [...l.gemLock(level, seed).code.map((c) => l.GEMS[c]), 'Kombination prüfen'];
        if (type === 'logik') return [`Tür hinter ${l.GUARDS[l.guards(level, seed).door].dat} öffnen`];
        if (type === 'paare') { const c = l.pairCards(level, seed); return [...new Set(c)].flatMap((v) => c.flatMap((x, k) => (x === v ? [`Verdeckte Platte ${k + 1}`] : []))); }
        return l.sequence(type, level, seed).map((x) => `${type === 'runen' ? 'Rune' : 'Glocke'} ${x + 1}`); }, pid);
      const tap = async (name) => { await page.locator('.rz-tisch').getByRole('button', { name, exact: true }).dispatchEvent('click'); await page.waitForTimeout(70); };
      if (type === 'runen' || type === 'klang') for (let k = 2; k <= plan.length; k++) { for (const n of plan.slice(0, k)) await tap(n); if (k < plan.length) await page.waitForTimeout(900 + 350 + (k + 1) * 620 + 200); }
      else for (const [i, n] of plan.entries()) { await tap(n); if (type === 'paare' && i % 2) await page.waitForTimeout(600); }
      await page.waitForTimeout(300); ok(`${type} can be solved by hand`, (await page.locator('.rz-sieg').count()) === 1);
    }
  }
  await page.evaluate(() => { location.hash = '#/m/raetsel?ansicht=fallen'; });
  await page.waitForSelector('.rz-fallen a');
  ok('25 traps', (await page.locator('.rz-fallen a').count()) >= 25);
  await t.shot('fallen');
  await page.getByRole('link', { name: /Pfeilorgel/ }).click();
  await page.getByRole('button', { name: 'Auslösen' }).click();
  await page.waitForSelector('.rz-ergebnis'); await page.waitForTimeout(300); await t.shot('falle');
  await page.getByRole('button', { name: 'In die Kampagne übernehmen' }).click();
  await page.waitForSelector('.rz-felder');
  await page.waitForTimeout(300); await t.shot('falle-eigen');
  const placed = await page.evaluate(async () => { const { db, createEntity } = await import('/src/core/db.ts'); const { placeOnMap } = await import('/src/modules/raetsel/store.ts'); const i = location.hash.split('/').pop(); const m = await createEntity('map', { name: 'Testkarte', campaignId: (await db.entities.get(i)).campaignId, data: { w: 20, h: 14 } }); await placeOnMap(await db.entities.get(i), m.id); const o = (await db.entities.get(m.id)).data.objects[0]; return { m: m.id, hidden: o.hidden, state: o.state, x: o.x }; });
  ok('trap lies hidden and armed on the map', placed.hidden === true && placed.state === 'scharf' && placed.x === 10.5);
  await page.waitForTimeout(300); await page.getByRole('button', { name: 'Auslösen' }).click(); await page.waitForTimeout(500);
  ok('fired trap shows on the map', await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); const o = (await db.entities.get(i)).data.objects[0]; return o.state === 'ausgelöst' && !o.hidden; }, placed.m));
  await page.evaluate(async () => { const { createEntity } = await import('/src/core/db.ts'); const { useApp } = await import('/src/core/store.ts'); const e = await createEntity('trap', { name: 'Karge Falle', campaignId: useApp.getState().campaignId, data: { custom: true, trigger: 'Ein Faden', effectText: 'Es rumst.' } }); location.hash = `#/m/raetsel/${e.id}`; });
  await page.waitForFunction(() => document.querySelector('.rz-name')?.value === 'Karge Falle');
  ok('trap from the generator opens', (await page.locator('.rz-ablauf li').count()) === 1);
  await page.evaluate(() => { location.hash = '#/m/raetsel?ansicht=verse'; }); await page.waitForSelector('.rz-schriftrolle');
  await page.getByRole('button', { name: 'Antwort', exact: true }).click(); await t.shot('verse');
  await page.evaluate(() => { location.hash = '#/m/raetsel?ansicht=spiele'; }); await page.waitForSelector('.rz-filz');
  await page.getByRole('button', { name: 'Würfeln', exact: true }).click(); await page.waitForTimeout(300); await t.shot('drachenauge');
  await page.getByRole('button', { name: 'Schloss knacken' }).click(); await page.getByRole('button', { name: 'Dietrich ansetzen' }).click(); await page.waitForTimeout(300); await t.shot('schloss');
  ok('no console errors', !t.errors.length);
  const m = await open('#/m/raetsel', { width: 400, height: 800 });
  await m.page.waitForSelector('.rz-regal button'); await m.page.waitForTimeout(400); await m.shot('mobil');
  await m.page.getByRole('button', { name: /Edelsteinschloss/ }).click(); await m.page.waitForSelector('.rz-tisch'); await m.page.waitForTimeout(300); await m.shot('mobil-kombi');
  for (const [n, h] of [['mobil-fallen', '#/m/raetsel?ansicht=fallen'], ['mobil-spiel', '#/m/raetsel?ansicht=spiele'], ['mobil-verse', '#/m/raetsel?ansicht=verse']]) { await m.page.evaluate((x) => { location.hash = x; }, h); await m.page.waitForTimeout(500); await m.shot(n); ok(`${n} fits`, await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
  await m.page.evaluate(() => { location.hash = '#/m/raetsel?ansicht=fallen'; }); await m.page.getByRole('link', { name: /Pfeilorgel/ }).click(); await m.page.waitForSelector('.rz-ablauf'); await m.page.waitForTimeout(300); await m.shot('mobil-falle');
  ok('no sideways scroll on a phone', await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
};
