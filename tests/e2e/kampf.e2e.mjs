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
for (let i = 0; i < 40 && !(await db.entities.get('srd-monster-goblin')); i++) await new Promise((r) => setTimeout(r, 250)); // library is seeded at boot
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
  ok(await p.getByText('Goblin 3', { exact: true }).first().waitFor({ timeout: 5000 }).then(() => true, () => false), 'drei Goblins, nummeriert');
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
  await p.locator('.kampf-ergebnis').waitFor({ timeout: 5000 }).catch(() => t.shot('fehler'));
  await t.shot('angriff');
  const doch = p.getByRole('button', { name: 'Trifft doch, Schaden würfeln' });
  if (await doch.count()) await doch.click();
  await p.getByRole('button', { name: /Schaden anwenden/ }).click(); await p.waitForTimeout(400);
  const hp = await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.filter((e) => e.name === 'Mira').first()).data.hp; });
  ok(hp < 24, `Schaden kommt am Charakter an (${hp})`);
  await p.keyboard.press('u'); await p.getByText('Letzter Schritt zurückgenommen.').waitFor({ timeout: 4000 }).catch(() => ok(false, 'Taste U'));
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

  // poison hangs on a saving throw after the hit
  const g2 = await open('#/m/kampf'), q = g2.page;
  await gruppe(q);
  await q.getByLabel('Monster suchen').fill('riesenspinne'); await q.getByRole('button', { name: 'Riesenspinne hinzufügen', exact: true }).click();
  await q.getByText('Auch für die Gruppe würfeln').click(); await q.getByRole('button', { name: 'Initiative würfeln' }).click(); await q.getByRole('button', { name: 'Der Kampf beginnt' }).click(); await q.locator('.kampf-reihe').waitFor();
  for (let i = 0; i < 6 && !(await q.locator('.kampf-kopf h2').innerText()).startsWith('Riesenspinne'); i++) { await q.keyboard.press('n'); await q.waitForTimeout(250); }
  await q.locator('.kampf-aktionen button', { hasText: 'Biss' }).first().click(); await q.locator('.kampf-ziele button', { hasText: 'Borin' }).click(); await q.locator('.kampf-ergebnis').waitFor();
  const trifft = q.getByRole('button', { name: 'Trifft doch, Schaden würfeln' }); if (await trifft.count()) await trifft.click();
  ok(await q.getByRole('button', { name: 'Erst den Rettungswurf eintragen' }).isDisabled(), 'Gift wartet auf den Rettungswurf');
  const betrag = async () => { await q.waitForTimeout(300); return Number(await q.locator('.kampf-schaden input').first().inputValue()); };
  await q.locator('.kampf-rettung button', { hasText: 'Geschafft' }).click(); const halb = await betrag();
  await q.locator('.kampf-rettung button', { hasText: 'Misslungen' }).click(); const ganz = await betrag();
  await g2.shot('gift');
  ok(ganz > halb, `misslungen tut mehr weh (${ganz} statt ${halb})`);
  await q.locator('.kampf-anwenden').click(); await q.waitForTimeout(400);
  const rest = await q.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.filter((e) => e.name === 'Borin' && !e.deletedAt).last()).data.hp; });
  ok(rest === Math.max(0, 31 - ganz), `Gift kommt am Charakter an (${rest})`);
};
