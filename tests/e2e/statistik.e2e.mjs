// Empty state, then the example campaign with a played evening: figures, filters, titles on the stage without secrets.
const example = (page) => page.evaluate(async () => {
  const { createExample } = await import('/src/beispiel/index.ts'), { useApp } = await import('/src/core/store.ts'), { db } = await import('/src/core/db.ts');
  const id = await createExample(); useApp.getState().setCampaign(id);
  const all = await db.entities.where('campaignId').equals(id).toArray(), party = all.find((e) => e.kind === 'campaign').data.party.map((p) => all.find((e) => e.id === p));
  return { id, party: party.map((p) => ({ id: p.id, name: p.name })) };
});
/** Fixed dice, so every number below can be checked. */
const evening = (page, x) => page.evaluate(async ({ id, party }) => {
  const { db } = await import('/src/core/db.ts');
  const s = (await db.entities.where('[campaignId+kind]').equals([id, 'session']).toArray()).filter((e) => e.data.status === 'fertig').sort((a, b) => a.data.number - b.data.number);
  const rows = []; let seed = 7; const rnd = (n) => { seed = (seed * 16807) % 2147483647; return 1 + (seed % n); };
  s.forEach((e, k) => { let at = e.data.startedAt + 60000; const add = (type, payload, marked) => rows.push({ at: (at += 20000), campaignId: id, type, payload, marked });
    for (let i = 0; i < 40; i++) { const h = party[i % party.length], v = rnd(20); add('dice.rolled', { id: `${k}-${i}`, expr: '1d20+4', total: v + 4, characterId: h.id, by: h.name, crit: v === 20 ? 'treffer' : v === 1 ? 'patzer' : undefined, dice: [{ sides: 20, value: v }] }); }
    add('combat.started', { combatId: 'k' }); party.forEach((h, i) => { add('creature.damaged', { name: `Glutkultist ${i + 1}`, amount: 6 + i + k, hp: i % 2, by: h.name }); if (i % 2 === 0) add('creature.damaged', { entityId: h.id, name: h.name, amount: 4 + i, hp: 8, by: 'Glutkultist' }); });
    add('creature.healed', { entityId: party[0].id, name: party[0].name, amount: 7 }); add('creature.defeated', { name: 'Glutkultist 1', side: 'gegner', xp: 50 }); add('creature.defeated', { name: 'Glutkultist 2', side: 'gegner', xp: 50 }); add('creature.defeated', { name: 'Aschenwolf', side: 'gegner', xp: 50 }); add('combat.ended', { rounds: 4, victory: true });
    add('spell.cast', { name: 'Feuerpfeil', casterId: party[1].id }); add('spell.cast', { name: k ? 'Licht' : 'Heilendes Wort', casterId: party[1].id }); add('party.moved', { name: k ? 'Alte Mine' : 'Rabengrund' }); add('gold.changed', { amount: 30 }); add('gold.changed', { amount: -12 });
    add('note.logged', { text: 'Den Wirt nicht verraten' }, true); });
  rows.push({ at: s.at(-1).data.startedAt + 5000, campaignId: id, type: 'dice.rolled', payload: { expr: '1d20', total: 99, by: 'Der geheime Verräter', secret: true, dice: [{ sides: 20, value: 20 }] } });
  await db.log.bulkAdd(rows);
  return { sessions: s.map((e) => e.id), rolls: rows.filter((r) => r.type === 'dice.rolled').length };
}, x);

export default async ({ open, ok }) => {
  const t = await open('#/m/statistik'), { page } = t;
  await page.getByText('Noch ist nichts gespielt').waitFor(); ok(true, 'leere Kampagne sagt es ehrlich'); await t.shot('leer');
  const ex = await example(page); await page.waitForTimeout(500);
  await page.locator('.stat-held').waitFor(); ok(/Std\./.test(await page.locator('.stat-held').innerText()), 'Beispielkampagne zeigt echte Spielzeit'); await t.shot('beispiel-ohne-wuerfe');
  const e = await evening(page, ex); await page.locator('.stat-w20 svg').waitFor(); await page.waitForTimeout(400);
  ok((await page.locator('.stat-werte').innerText()).includes(`${e.rolls}\n`), 'alle Würfe gezählt'); await t.shot('zahlen');
  await page.locator('.stat-w20 svg').focus(); await page.keyboard.press('ArrowRight'); ok(/-mal die 1/.test(await page.locator('.stat-w20 figcaption').innerText()), 'Diagramm per Tastatur lesbar');
  await page.locator('.stat-helden').scrollIntoViewIfNeeded(); await t.shot('zahlen-2'); await page.evaluate(() => scrollTo(0, 99999)); await page.waitForTimeout(200); await t.shot('zahlen-3');
  await page.getByLabel('Person', { exact: true }).selectOption({ label: ex.party[0].name }); await page.waitForTimeout(200); ok((await page.locator('.stat-held b').innerText()) === '24', 'Filter nach Person'); await page.evaluate(() => scrollTo(0, 0)); await t.shot('person');
  await page.getByLabel('Sitzung', { exact: true }).selectOption(e.sessions[0]); await page.waitForTimeout(200); ok((await page.locator('.stat-held b').innerText()) === '8', 'Filter nach Sitzung');
  await page.getByLabel('Sitzung', { exact: true }).selectOption(''); await page.getByRole('button', { name: 'Von bis' }).click(); await page.getByLabel('Von', { exact: true }).fill('2090-01-01'); await page.waitForTimeout(200); ok(await page.getByText('nichts verzeichnet').count() === 1, 'leerer Zeitraum sagt es');
  await page.getByRole('button', { name: 'Alles' }).click(); await page.getByRole('tab', { name: 'Rekorde und Titel' }).click(); await page.locator('.stat-titel').first().waitFor(); await t.shot('titel');
  await page.locator('.stat-titel').first().click(); const gone = await page.locator('.stat-titel').first().locator('span').innerText();
  await page.getByRole('button', { name: 'Am Spielerbildschirm zeigen' }).click(); await page.waitForTimeout(300);
  const stage = await page.evaluate(async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value);
  ok(stage.mode === 'titel' && stage.text.includes(':') && !stage.text.includes(gone), 'gewählte Titel stehen auf der Bühne'); ok(!/99|Verräter|Wirt/.test(stage.text), 'kein geheimer Wurf und keine Notiz auf der Bühne');
  await page.goto(`${page.url().split('#')[0]}#/spieler`); await page.waitForTimeout(1200); await t.shot('spielerbildschirm');

  const m = await open('#/m/statistik', { width: 400, height: 800, touch: true }); await evening(m.page, await example(m.page)); await m.page.locator('.stat-w20 svg').waitFor(); await m.page.waitForTimeout(400); await m.shot('handy');
  ok(await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'kein Querscrollen auf dem Handy'); await m.page.locator('.stat-w20').scrollIntoViewIfNeeded(); await m.shot('handy-2');
};
