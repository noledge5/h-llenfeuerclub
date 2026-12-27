export default async ({ open, ok }) => {
  const t = await open('#/m/tracker'); const p = t.page;
  const make = async (name) => { await p.getByRole('button', { name: /Neuer Tracker|Ersten Tracker/ }).first().click(); await p.locator('.tr-vorlagen button', { hasText: name }).click(); await p.getByRole('button', { name: 'Anlegen', exact: true }).click(); await p.locator('.tr-haupt h2', { hasText: name }).waitFor(); };
  for (const n of ['Verdacht der Stadtwache', 'Vertrauen des Königs', 'Einsturz der Höhle', 'Vollmond', 'Ausbreitung der Seuche', 'Ritual der Kultisten']) await make(n);
  const run = (code) => p.evaluate(code);
  await run(async () => { const { db, createEntity, updateEntity } = await import('/src/core/db.ts'); const { campaignId } = await import('/src/core/store.ts'); const S = await import('/src/modules/tracker/service.ts'); const c = campaignId();
    const by = async (n) => (await db.entities.where('name').equals(n).toArray()).find((e) => e.kind === 'tracker' && !e.deletedAt).id;
    await S.setTracker(await by('Verdacht der Stadtwache'), 45); await S.setTracker(await by('Vertrauen des Königs'), 3); await S.setTracker(await by('Ausbreitung der Seuche'), 62);
    await S.patchTracker(await by('Ritual der Kultisten'), { thresholds: [{ at: 4, text: 'Kerzen erlöschen' }, { at: 8, text: 'Der Boden bebt' }, { at: 10, text: 'Etwas steigt aus dem Kreis' }] }); await S.setTracker(await by('Ritual der Kultisten'), 7);
    if (!(await db.entities.where('kind').equals('faction').count())) { await createEntity('faction', { name: 'Stadtwache', campaignId: c, data: { reputation: -30 } }); await createEntity('faction', { name: 'Gilde der Fährleute', campaignId: c, data: { reputation: 40 } }); }
    const h = await createEntity('character', { name: 'Testheldin Ava', campaignId: c, data: { hp: 7, maxHp: 24, resources: [{ id: 'r', name: 'Zweiter Wind', max: 2, used: 1, per: 'kurz' }] } }); await updateEntity(c, (e) => { e.data.party.push(h.id); });
    const time = (await db.entities.get(c)).data.time; await createEntity('quest', { name: 'Den Priester finden', campaignId: c, data: { deadline: time + 1440 * 3 } }); });
  await p.waitForTimeout(500);
  ok((await p.locator('.tr-haupt .tr-verlauf li').count()) >= 1, 'Verlauf zeigt die Änderung');
  ok(await p.getByText('Kerzen erlöschen').first().isVisible(), 'Schwelle steht da');
  await p.waitForTimeout(4000); await t.shot('tracker');
  await run(async () => { const { emit } = await import('/src/core/bus.ts'); emit('combat.round', { combatId: 'e2e', round: 1 }); emit('combat.round', { combatId: 'e2e', round: 2 }); const { advanceTime } = await import('/src/core/clock.ts'); const { campaignId } = await import('/src/core/store.ts'); await advanceTime(campaignId(), 1440); });
  ok(await p.getByText('noch 3 Runden').first().waitFor({ timeout: 3000 }).then(() => true, () => false), 'Countdown folgt den Kampfrunden');
  ok(await p.getByText('noch 1 Tag', { exact: true }).first().waitFor({ timeout: 3000 }).then(() => true, () => false), 'Countdown folgt der Spielzeit');
  await p.locator('.tr-zeile', { hasText: 'Ritual der Kultisten' }).locator('.tr-name').click();
  for (let i = 0; i < 3; i++) { await p.locator('.tr-steuer').getByRole('button', { name: 'Erhöhen' }).click(); await p.waitForTimeout(150); }
  await p.locator('.tr-finale').waitFor({ timeout: 3000 }); await p.waitForTimeout(700); await t.shot('tracker-finale');
  ok(await p.getByRole('alert').getByText('Etwas steigt aus dem Kreis').isVisible(), 'Finale mit dem Text der Schwelle');
  await p.waitForTimeout(5000);
  await p.getByRole('button', { name: 'Einrichten' }).click(); await p.waitForTimeout(300); await t.shot('tracker-einrichten'); await p.keyboard.press('Escape');
  await p.getByRole('tab', { name: 'Alle Werte' }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Rationen erhöhen' }).click(); await p.getByRole('button', { name: 'Trefferpunkte Testheldin Ava erhöhen' }).click(); await p.waitForTimeout(400);
  ok(await run(async () => { const { db } = await import('/src/core/db.ts'); const { campaignId } = await import('/src/core/store.ts'); const all = await db.entities.where('name').equals('Testheldin Ava').toArray(); return (await db.entities.get(campaignId())).data.vorraete.nahrung === 1 && all[0].data.hp === 8; }), 'Werte lassen sich in der Übersicht ändern');
  await t.shot('tracker-werte');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(300); await t.shot('tracker-werte-handy');
  await p.evaluate(() => { location.hash = '#/m/tracker'; }); await p.waitForTimeout(500); await t.shot('tracker-handy');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 400), 'Kein Querscrollen am Handy');
};
