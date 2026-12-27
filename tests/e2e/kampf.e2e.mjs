// Quick fight from the bestiary to the summary.
export async function gruppe(page) {
  return page.evaluate(async () => {
    const { createEntity, updateEntity, db } = await import('/src/core/db.ts');
    const { useApp } = await import('/src/core/store.ts');
    const c = useApp.getState().campaignId;
    const mk = (name, cls, hp, ac, dex) => createEntity('character', { name, campaignId: c, data: { hp, maxHp: hp, classes: [{ id: cls, name: cls, level: 3, hitDie: 8 }], abilities: { str: 14, dex, con: 13, int: 12, wis: 12, cha: 10 }, derived: { ac, initiative: Math.floor((dex - 10) / 2), passive: 12, pb: 2, level: 3 } } });
    const ids = [];
    for (const a of [['Mira', 'Waldläuferin', 24, 15, 16], ['Borin', 'Kämpfer', 31, 18, 10], ['Selma', 'Magierin', 17, 12, 14], ['Tarek', 'Kleriker', 25, 16, 10]]) ids.push((await mk(...a)).id);
    await updateEntity(c, { data: { party: ids } });
    if (!(await db.entities.where('kind').equals('monster').count())) await createEntity('monster', { name: 'Goblin', data: { type: 'Humanoid', hp: 7, ac: 15, cr: 0.25, xp: 50, behaviour: 'hinterhaeltig', actions: [{ name: 'Krummsäbel', text: 'Nah.', attack: { bonus: 4, kind: 'nah' }, damage: [{ dice: '1d6+2', type: 'hieb' }] }] } });
    return ids;
  });
}
export default async ({ open, ok }) => {
  const t = await open('#/m/kampf'), p = t.page;
  await gruppe(p);
  await p.getByRole('heading', { name: 'Zu den Waffen' }).waitFor();
  await p.getByLabel('Monster suchen').fill('goblin');
  const g = p.getByRole('button', { name: 'Goblin hinzufügen', exact: true });
  await g.click(); await g.click(); await g.click();
  await t.shot('start');
  await p.getByText('Auch für die Gruppe würfeln').click();
  await p.getByRole('button', { name: 'Initiative würfeln' }).click();
  await p.getByRole('heading', { name: 'Initiative!' }).waitFor();
  ok(await p.getByText('Goblin 3', { exact: true }).isVisible(), 'drei Goblins, nummeriert');
  await t.shot('vorbereitung');
  await p.getByRole('button', { name: 'Der Kampf beginnt' }).click();
  await p.locator('.kampf-reihe').waitFor();
  ok(await p.locator('.kampf-reihe li').count() === 7, 'sieben in der Reihe');
  await t.shot('platz');
  // until a goblin acts
  for (let i = 0; i < 7 && !(await p.locator('.kampf-kopf h2').innerText()).startsWith('Goblin'); i++) { await p.keyboard.press('n'); await p.waitForTimeout(250); }
  ok((await p.locator('.kampf-kopf h2').innerText()).startsWith('Goblin'), 'Taste N gibt den Zug weiter');
  await p.locator('.kampf-aktionen button', { hasText: 'Krummsäbel' }).first().click();
  await p.locator('.kampf-ziele button', { hasText: 'Mira' }).click();
  await p.locator('.kampf-ergebnis').waitFor();
  await t.shot('angriff');
  const doch = p.getByRole('button', { name: 'Trifft doch, Schaden würfeln' });
  if (await doch.count()) await doch.click();
  await p.getByRole('button', { name: /Schaden anwenden/ }).click(); await p.waitForTimeout(400);
  const hp = await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.filter((e) => e.name === 'Mira').first()).data.hp; });
  ok(hp < 24, `Schaden kommt am Charakter an (${hp})`);
  await p.keyboard.press('u'); await p.waitForTimeout(400);
  ok(await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.filter((e) => e.name === 'Mira').first()).data.hp; }) === 24, 'Rückgängig stellt die TP wieder her');
  for (const n of [1, 2, 3]) {
    await p.locator('.kampf-reihe button', { hasText: `Goblin ${n}` }).click();
    if (n === 1) { await p.getByRole('button', { name: 'Zustände', exact: true }).click(); await p.getByLabel('Dauer').selectOption('2'); await p.locator('.kampf-zustaende button', { hasText: 'Vergiftet' }).click(); await p.waitForTimeout(300); await t.shot('zustand'); ok(await p.getByText('Vergiftet, noch 2').isVisible(), 'Zustand mit Dauer'); await p.getByRole('button', { name: 'TP', exact: true }).click(); }
    await p.keyboard.press('d'); await p.waitForTimeout(80); await p.keyboard.type('12'); if (n === 2) await t.shot('ziel'); await p.keyboard.press('Enter'); await p.waitForTimeout(350);
  }
  await p.locator('.kampf-hinweis.gross').getByRole('button').click();
  await p.getByRole('dialog').getByRole('button', { name: 'Kampf beenden' }).click();
  await p.getByRole('button', { name: 'Verteilen' }).first().click(); await p.waitForTimeout(400);
  await t.shot('ende');
  ok(await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.filter((e) => e.name === 'Mira').first()).data.xp; }) === 37, 'EP verteilt (150 durch 4)');
};
