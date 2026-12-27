// Main path: hang up a quest, work on it, complete it with reward, take it back, look at the players' journal.
export async function sampleQuests(page) {
  return page.evaluate(async () => {
    const { createEntity, db, updateEntity } = await import('/src/core/db.ts');
    const { useApp } = await import('/src/core/store.ts');
    const cid = useApp.getState().campaignId, day = 1440, now = (await db.entities.get(cid)).data.time;
    for (const e of await db.entities.where('campaignId').equals(cid).toArray()) if (['quest', 'character', 'npc', 'item'].includes(e.kind) || (e.kind === 'note' && e.tags.includes('hinweis'))) await db.entities.delete(e.id);
    const g = (text, done = false, extra = {}) => ({ id: Math.random().toString(36).slice(2), text, done, ...extra });
    const h1 = await createEntity('character', { name: 'Runa Sturmhand', campaignId: cid, data: { xp: 250 } }), h2 = await createEntity('character', { name: 'Bodo Eichenfass', campaignId: cid, data: { xp: 180 } });
    await updateEntity(cid, { data: { party: [h1.id, h2.id], gold: 35 } });
    const npc = await createEntity('npc', { name: 'Bürgermeisterin Alwine', campaignId: cid });
    const item = await createEntity('item', { name: 'Laterne des Bergmanns', campaignId: cid });
    const guild = await createEntity('quest', { name: 'Die Fäden der Diebesgilde', campaignId: cid, summary: 'Jemand hat die Schmuggler bezahlt. Wer?', data: { type: 'geheim', status: 'geruecht', goals: [g('Den Geldgeber finden')] } });
    const main = await createEntity('quest', { name: 'Licht in der verlassenen Mine', campaignId: cid, visibility: 'players', summary: 'Seit drei Nächten brennt Licht in der alten Mine. Wer mutig ist, sieht nach und bringt die Vermissten heim.', data: { type: 'haupt', status: 'aktiv', giverId: npc.id, goals: [g('Den Eingang der Mine finden', true), g('Die drei Bergleute befreien'), g('Das Ritual stoppen', false, { hidden: true }), g('Den Vorarbeiter lebend fassen', false, { optional: true })], reward: { xp: 600, gold: 120, itemIds: [item.id] }, deadline: now + 3 * day, nextQuestIds: [guild.id], consequence: 'Die Bergleute werden Teil des Rituals.' } });
    await createEntity('quest', { name: 'Wölfe am Nordtor', campaignId: cid, visibility: 'players', summary: 'Zwei Schafe gerissen, der Hirte traut sich nicht mehr hinaus.', data: { type: 'neben', status: 'offen', goals: [g('Der Fährte folgen'), g('Das Rudel vertreiben')], reward: { xp: 150, gold: 25 }, deadline: now + 600 } });
    await createEntity('quest', { name: 'Runas verschollener Bruder', campaignId: cid, summary: 'Ein Ring auf dem Markt trägt sein Zeichen.', data: { type: 'persoenlich', status: 'offen', characterId: h1.id, goals: [g('Den Händler befragen')], reward: { text: 'Eine alte Schuld' } } });
    await createEntity('quest', { name: 'Nachtwache für die Kaufleute', campaignId: cid, summary: 'Jede Woche drei Nächte, zuverlässige Leute gesucht.', data: { type: 'wiederkehrend', status: 'offen', repeatDays: 7, goals: [g('Drei Nächte wachen')], reward: { gold: 15 } } });
    await createEntity('quest', { name: 'Ein Bündnis mit dem Waldvolk', campaignId: cid, summary: 'Die Älteste empfängt nur, wer ein Geschenk aus Silber bringt.', data: { type: 'fraktion', status: 'aktiv', goals: [g('Silber beschaffen', true), g('Vor den Rat treten')], reward: { xp: 200 } } });
    await createEntity('note', { name: 'Zerrissener Vertrag', campaignId: cid, tags: ['hinweis'], body: 'Unterschrieben mit einem Rabensiegel.', visibility: 'players', data: { foundAt: now - day } });
    await createEntity('note', { name: 'Kratzspuren an der Tür', campaignId: cid, tags: ['hinweis'] });
    return { main: main.id, guild: guild.id, h1: h1.id, cid };
  });
}
const read = (page, id) => page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); return db.entities.get(i); }, id);

export default async ({ open, ok }) => {
  const t = await open('#/m/quests'), { page } = t;
  const ids = await sampleQuests(page);
  await page.getByText('Licht in der verlassenen Mine').first().waitFor();
  ok(await page.locator('.quests-zettel').count() === 6, 'sechs Zettel am Brett');
  await t.shot('brett');
  await page.getByRole('tab', { name: 'Liste' }).click(); await page.waitForTimeout(250);
  ok(await page.locator('table.liste tbody tr').count() === 6, 'Liste zeigt alle Quests'); await t.shot('liste');
  await page.getByRole('tab', { name: 'Roter Faden' }).click(); await page.waitForTimeout(250);
  ok(await page.locator('.quests-knoten').count() === 2, 'Kette zeigt verbundene Quests'); await t.shot('faden');
  await page.getByRole('tab', { name: 'Spielerjournal' }).click(); await page.waitForTimeout(350);
  const book = page.locator('[data-testid=journal]');
  ok(await book.getByText('Wölfe am Nordtor').count() === 1, 'Journal zeigt sichtbare Quests');
  ok(await book.getByText('Das Ritual stoppen').count() === 0 && await book.getByText('Diebesgilde').count() === 0, 'Journal verrät keine versteckten Ziele und keine geheimen Quests');
  await page.getByLabel('Was die Gruppe festhalten will').fill('Alwine lügt über den Schlüssel'); await page.keyboard.press('Enter');
  await book.getByText('Alwine lügt über den Schlüssel').waitFor();
  await page.getByRole('button', { name: 'Gefunden', exact: true }).click();
  await book.getByText('Kratzspuren an der Tür').waitFor(); ok(true, 'Hinweis wandert ins Journal'); await t.shot('journal');

  await page.goto(`${page.url().split('#')[0]}#/m/quests/${ids.main}`);
  await page.getByRole('button', { name: 'Abschließen' }).waitFor(); await page.waitForTimeout(300); await t.shot('quest');
  await page.getByRole('button', { name: 'Abschließen' }).click();
  const dlg = page.getByRole('dialog'); await dlg.getByText('Gruppenkasse').waitFor(); await t.shot('abschluss');
  await dlg.getByRole('button', { name: 'Abschließen' }).click(); await page.waitForTimeout(500);
  ok((await read(page, ids.main)).data.status === 'erledigt' && (await read(page, ids.guild)).data.status === 'offen', 'Abschluss setzt Status und schaltet Folge-Quest frei');
  ok((await read(page, ids.h1)).data.xp === 550 && (await read(page, ids.cid)).data.gold === 155, 'EP und Gold sind verteilt'); await t.shot('erledigt');
  await page.getByRole('button', { name: 'Rückgängig' }).click(); await page.waitForTimeout(400);
  ok((await read(page, ids.main)).data.status === 'aktiv' && (await read(page, ids.h1)).data.xp === 250 && (await read(page, ids.cid)).data.gold === 35, 'Rückgängig nimmt alles zurück');

  const m = await open('#/m/quests', { width: 400, height: 800, touch: true }); await sampleQuests(m.page); await m.page.waitForTimeout(500); await m.shot('brett-handy');
  ok(await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'kein Querscrollen auf dem Handy');
  await m.page.getByRole('tab', { name: 'Spielerjournal' }).click(); await m.page.waitForTimeout(300); await m.shot('journal-handy');
};
