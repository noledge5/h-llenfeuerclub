// The chain reaction from the fall of a dragon to the changed world, plus switches, editor, trial run and log.
export default async ({ open, ok }) => {
  const t = await open('#/m/automatik'), p = t.page, seen = (l, ms = 6000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);
  const cid = await p.evaluate(async () => {
    const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); const { createEntity, linkEntities } = await import('/src/core/db.ts');
    const c = await createExample(); useApp.getState().setCampaign(c);
    const place = await createEntity('place', { name: 'Knochenklamm', campaignId: c, data: { type: 'dungeon' } }), faction = await createEntity('faction', { name: 'Silberwacht', campaignId: c, data: { reputation: 10 } });
    const quest = await createEntity('quest', { name: 'Der Schatten über der Klamm', campaignId: c, data: { status: 'aktiv', goals: [{ id: 'z', text: 'Vharzul besiegen', done: false }], reward: { gold: 120 } } });
    const d = await createEntity('monster', { name: 'Vharzul', tags: ['Boss'], campaignId: c, data: { type: 'Drache', cr: 5, xp: 1800, hp: 100 } });
    await linkEntities(d.id, place.id, 'Aufenthaltsort'); await linkEntities(d.id, faction.id, 'Bedroht'); await linkEntities(d.id, quest.id, 'Quest');
    window.__t = { c, place: place.id, faction: faction.id, quest: quest.id, d: d.id }; return c;
  });
  const lies = (id) => p.evaluate(async (i) => (await (await import('/src/core/db.ts')).db.entities.get(i))?.data, id), ids = await p.evaluate(() => window.__t);
  ok(await seen(p.getByText('Der Fall eines Mächtigen')), 'Fertige Regeln stehen da'); await p.waitForTimeout(500); await t.shot('regeln');

  await p.evaluate(async () => { const { emit } = await import('/src/core/bus.ts'); emit('creature.defeated', { entityId: window.__t.d, name: 'Vharzul', side: 'gegner', boss: true, xp: 1800 }); });
  const siegel = p.locator('.au-siegel'); ok(await seen(siegel), 'Siegelbrief erscheint'); await p.waitForTimeout(900); await t.shot('siegel');
  ok((await lies(ids.quest)).status === 'aktiv', 'Ohne Ja bleibt alles, wie es war');
  await siegel.click(); const f = p.getByRole('dialog'); ok(await seen(f.getByRole('heading', { name: 'Vharzul ist gefallen' })), 'Bestätigungsfenster'); await p.waitForTimeout(400); await t.shot('fenster');
  const ruf = f.locator('li', { hasText: 'Ruf bei „Silberwacht“' }); await ruf.getByRole('textbox').fill('25'); await ruf.getByRole('textbox').press('Enter');
  ok(await seen(f.getByText('Ruf bei „Silberwacht“ um +25 ändern')), 'Wert lässt sich ändern');
  await f.locator('li', { hasText: 'EP auf die Gruppe' }).getByRole('checkbox').click(); ok(await seen(f.getByRole('button', { name: /\d+ von \d+ übernehmen/ })), 'Zeile abgewählt');
  const xp = (await lies('bsp-held-thora')).xp; await f.getByRole('button', { name: /\d+ von \d+ übernehmen/ }).click(); ok(await seen(p.getByText(/Vharzul ist gefallen: \d+ Folgen übernommen/)), 'Rückmeldung');
  ok((await lies(ids.quest)).status === 'erledigt' && (await lies(ids.quest)).goals[0].done, 'Quest erledigt'); ok((await lies(ids.faction)).reputation === 35, 'Ruf 35'); ok((await lies(ids.place)).state === 'befreit von Vharzul', 'Ort befreit'); ok(!!(await lies(ids.d)).defeatedAt, 'Drache besiegt'); ok((await lies('bsp-held-thora')).xp === xp, 'Abgewählte EP nicht verteilt');
  ok(await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('name').equals('Vharzul ist gefallen').toArray()).some((e) => e.kind === 'event')), 'Weltgeschichte ergänzt');
  await p.getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(600); ok((await lies(ids.quest)).status === 'aktiv' && (await lies(ids.faction)).reputation === 10 && !(await lies(ids.place)).state, 'Alles zurückgenommen');

  // tracker module -> letter, boss phase -> slip
  await p.evaluate(async () => { const { setTracker } = await import('/src/modules/tracker/service.ts'); await setTracker('bsp-tracker-ritual', 8); const { emit } = await import('/src/core/bus.ts'); emit('creature.damaged', { entityId: 'bsp-monster-ashvarra', name: 'Ashvarra', amount: 30, hp: 50, maxHp: 127 }); });
  ok(await seen(p.locator('.au-zettel', { hasText: 'Die Glut erwacht' })), 'Boss-Phase wird angesagt'); await p.waitForTimeout(400); await p.getByRole('tab', { name: /Vorschläge/ }).click(); ok(await seen(p.locator('.au-briefe').getByText('Ein Maß ist voll')), 'Tracker-Schwelle wird zum Brief'); await p.waitForTimeout(400); await t.shot('post');
  await p.locator('.au-zettel').getByRole('button', { name: 'Zettel weglegen' }).first().click();

  // editor
  await p.getByRole('tab', { name: 'Regeln' }).click(); await p.getByRole('button', { name: 'Neue Regel' }).click(); await p.getByLabel('Auslöser').selectOption('quest.completed');
  await p.getByRole('button', { name: 'Bedingung', exact: true }).click(); await p.getByLabel('Was wird geprüft').selectOption('event.ziele'); await p.getByRole('button', { name: 'Aktion', exact: true }).click(); await p.getByLabel('Aktion', { exact: true }).selectOption('ep');
  await p.waitForTimeout(500); await p.getByRole('button', { name: 'Aktion', exact: true }).click(); await p.getByLabel('Aktion', { exact: true }).last().selectOption('klang'); await p.waitForTimeout(500); await t.shot('editor');
  await p.locator('.au-block-kopf > button[aria-expanded="true"]').click(); await p.getByRole('button', { name: /^Verschieben/ }).last().press('ArrowUp'); await p.waitForTimeout(400);
  ok(/Geräusch.*100 EP/.test(await p.locator('.au-spruch').innerText()), 'Aktionen umsortiert, Satz stimmt');
  const g = await p.getByRole('button', { name: /^Verschieben/ }).first().boundingBox(), z = await p.getByRole('button', { name: /^Verschieben/ }).last().boundingBox();
  await p.mouse.move(g.x + 10, g.y + 10); await p.mouse.down(); await p.mouse.move(z.x + 10, z.y + 14, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400); ok(/100 EP.*Geräusch/.test(await p.locator('.au-spruch').innerText()), 'Ziehen sortiert um');
  await p.getByRole('switch').first().click({ force: true }); await p.getByRole('button', { name: 'Ausprobieren' }).click(); ok(await seen(p.getByText(/Die Regel greift/)), 'Probelauf'); await p.waitForTimeout(800); await p.locator('.au-probe').scrollIntoViewIfNeeded(); await t.shot('probelauf');

  // switches and log
  await p.goto(p.url().replace(/#.*/, '#/m/automatik')); const s = p.getByRole('switch', { name: 'Nach dem Sieg eingeschaltet' }); await s.click({ force: true }); await p.waitForTimeout(300); ok(!(await s.isChecked()), 'Einzelner Schalter');
  await p.locator('.au-haupt .schalter').click(); ok(await seen(p.getByText('Alles pausiert')), 'Hauptschalter'); await p.locator('.au-haupt .schalter').click();
  await p.getByRole('tab', { name: 'Verlauf' }).click(); ok(await seen(p.locator('.au-verlauf li').nth(2)), 'Verlauf'); await p.waitForTimeout(300); await t.shot('verlauf');
  await p.setViewportSize({ width: 400, height: 800 }); await p.goto(p.url().replace(/#.*/, '#/m/automatik')); await p.waitForTimeout(500); await t.shot('regeln-400');
  await p.goto(p.url().replace(/#.*/, '#/m/automatik/automatik-schwelle')); await p.waitForTimeout(600); await t.shot('regel-400'); await siegel.click(); await p.waitForTimeout(500); await t.shot('fenster-400');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Nichts ragt bei 400 px hinaus');
};
