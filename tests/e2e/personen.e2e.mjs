// Main path: roll a person, card, attitude, conversation, players' screen, hall, list, phone.
export const seedPeople = (page, n = 14) => page.evaluate(async (n) => {
  const { createEntity, db } = await import('/src/core/db.ts'), { randomPerson } = await import('/src/modules/personen/generator.ts'), { relate } = await import('/src/modules/personen/logic.ts'), { useApp } = await import('/src/core/store.ts');
  const cid = useApp.getState().campaignId, place = await createEntity('place', { name: 'Rauhfurt', campaignId: cid, data: { type: 'dorf' } }), ids = [];
  const f = await Promise.all([['Zunft der Glutschmiede', 'Handwerkszunft', 45], ['Die Leisen Finger', 'Diebesbande', -48], ['Orden vom Letzten Licht', 'Tempelorden', 12], ['Haus Falkenau', 'Adelshaus', 76], ['Freie Flotte', 'Seefahrer', -8]].map(([name, type, reputation]) => createEntity('faction', { name, campaignId: cid, data: { type, reputation, influence: 40 + name.length } })));
  await db.entities.where('id').equals(cid).modify((c) => { c.data.locationId = place.id; });
  for (let i = 0; i < n; i++) { const p = randomPerson({ seed: `e2e${i}` }); ids.push((await createEntity('npc', { ...p, id: `e2e-${i}`, campaignId: cid, favorite: i === 3, data: { ...p.data, attitude: [0, 45, -60, 80, -20, 12][i % 6], placeId: i < 4 ? place.id : null, factionId: f[i % 7]?.id ?? null, status: i === 7 ? 'tot' : i === 9 ? 'vermisst' : 'lebt' } })).id); }
  await relate(ids[0], ids[1], 'familie'); await relate(ids[0], ids[2], 'feind'); return ids;
}, n);
export default async ({ open, ok }) => {
  const t = await open('#/m/personen'), p = t.page;
  ok(await p.getByText('Der Saal ist noch leer').waitFor({ timeout: 15000 }).then(() => true, () => false), 'leerer Saal bietet eine Person an');
  await p.getByRole('button', { name: 'Zufällige Person' }).click();
  await p.getByRole('dialog').getByLabel('Kultur').selectOption('zwerg');
  await t.shot('wurf');
  await p.getByRole('button', { name: 'In die Kampagne aufnehmen' }).click(); await p.waitForSelector('.personen-karte');
  await p.getByLabel('Name', { exact: true }).fill('Runa Eisenlied'); await p.waitForTimeout(600);
  await p.getByRole('slider').focus(); for (let i = 0; i < 20; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(900);
  const stored = () => p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('kind').equals('npc').toArray()).find((e) => e.name === 'Runa Eisenlied'));
  let e = await stored(); ok(e?.data.attitude === 20 && e.data.attitudeLog.length === 1, `Schieber: ein Zug ist ein Schritt (${e?.data.attitude}, ${e?.data.attitudeLog?.length})`);
  const ids = await seedPeople(p);
  await p.getByRole('link', { name: 'Gespräch führen' }).click(); await p.getByRole('button', { name: /Begeistert/ }).click(); await p.getByLabel('Schnelle Notiz').fill('Kennt den Weg zur Mine'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  e = await stored(); ok(e.data.attitude === 35 && e.data.talkNotes[0].text === 'Kennt den Weg zur Mine', 'Gespräch: Haltung und Notiz gespeichert');
  await p.getByRole('button', { name: 'Porträt zeigen' }).click(); await p.waitForTimeout(200);
  const st = await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value); ok(st.mode === 'dialog' && st.entityId === e.id && (await stored()).visibility === 'players', 'Porträt steht auf der Bühne');
  await p.goto(p.url().split('#')[0] + '#/m/personen'); await p.waitForSelector('.personen-saal'); await p.waitForTimeout(700);
  ok((await p.locator('.personen-hier .personen-rahmen').count()) >= 3, 'Wer am Ort ist, hängt oben'); await t.shot('saal');
  await p.getByLabel('Haltung', { exact: true }).selectOption('schlecht'); ok((await p.locator('.personen-rahmen').count()) < 8, 'Filter nach Haltung'); await p.getByLabel('Haltung', { exact: true }).selectOption('');
  await p.goto(p.url().split('#')[0] + `#/m/personen/${ids[0]}`); await p.waitForSelector('.personen-band'); await p.waitForTimeout(500); await t.shot('karte');
  // a line of a suggestion can be switched off and stays off
  await p.evaluate(async (id) => { const { createEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); await createEntity('proposal', { name: 'Probe', campaignId: useApp.getState().campaignId, data: { status: 'offen', reason: '', actions: [{ type: 'haltung', text: 'Haltung sinkt', on: true, params: { id, delta: -10 } }] } }); }, ids[0]);
  await p.goto(p.url().split('#')[0] + '#/m/personen'); const haken = p.locator('.personen-vorschlaege section[aria-label="Probe"] input'); await haken.waitFor(); await haken.click(); await p.waitForTimeout(500); ok(!(await haken.isChecked()), 'Vorschlag lässt sich zeilenweise abwählen');
  const m = await open('#/m/personen', { width: 400, height: 800 }); const mids = await seedPeople(m.page); await m.page.goto(m.page.url().split('#')[0] + `#/m/personen/${mids[1]}/gespraech`); await m.page.waitForTimeout(700); await m.shot('handy-gespraech');
  ok(await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Handy läuft nicht über');
};
