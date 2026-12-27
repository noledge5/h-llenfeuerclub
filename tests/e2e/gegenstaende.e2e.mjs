// Armoury: search, card, forge with preview, unidentified hand-over, party inventory with dragging, purse, potion.
const db = (page, f, arg) => page.evaluate(`(async (arg) => { const m = await import('/src/core/db.ts'); const { useApp } = await import('/src/core/store.ts'); return (${f})(m, useApp.getState().campaignId, arg); })(${JSON.stringify(arg ?? null)})`);
export default async ({ open, ok }) => {
  const t = await open('#/m/gegenstaende'), { page } = t;
  await page.waitForSelector('.gg-zeile'); await page.waitForTimeout(700);
  ok(/6\d\d Gegenstände/.test(await page.getByRole('status').first().innerText()), 'Rüstkammer ist gefüllt');
  await t.shot('kammer');
  await page.getByPlaceholder('Name, deutsch oder englisch').fill('potion of healing'); await page.waitForTimeout(400);
  ok(await page.locator('.gg-zeile', { hasText: 'Heiltrank' }).first().isVisible(), 'Englische Suche findet den Heiltrank');
  await page.getByRole('button', { name: 'Filter löschen' }).click();

  // two heroes
  const [a, b] = await db(page, `async (m, c) => { const mk = (name, hp) => m.createEntity('character', { name, campaignId: c, data: { hp, maxHp: 30 } }); const x = await mk('Mira', 5), y = await mk('Borin', 30); await m.updateEntity(c, { data: { party: [x.id, y.id], gold: 0, stash: [] } }); return [x.id, y.id]; }`);

  // forge
  await page.getByRole('button', { name: 'Neu', exact: true }).click(); await page.waitForSelector('.gg-werkstatt');
  await page.getByLabel('Name', { exact: true }).fill('Klinge der Asche'); await page.getByLabel('Kategorie').last().selectOption('waffe');
  await page.getByLabel('Seltenheit').last().selectOption('legendaer'); await page.getByLabel('Bonus hinzufügen').selectOption('attack');
  await page.getByRole('button', { name: 'Tarnnamen vergeben' }).click(); await page.getByLabel('Name für die Runde').fill('Rußige Klinge'); await page.waitForTimeout(900);
  const card = page.locator('.gg-vorschau');
  ok(await card.getByText('Angriff +1').isVisible() && await card.getByText('Rußige Klinge').isVisible() && await card.getByRole('heading', { name: 'Klinge der Asche' }).isVisible(), 'Vorschau zeigt Name, Bonus und Tarnnamen');
  await t.shot('schmiede');
  await page.getByRole('button', { name: 'An Charakter geben' }).click(); await t.shot('geben');
  await page.getByRole('button', { name: 'Mira' }).click(); await page.waitForTimeout(400);
  const inv = (id) => db(page, `async (m, c, id) => { const e = await m.db.entities.get(id); return e.data.inventory ?? e.data.stash ?? []; }`, id);
  ok((await inv(a))[0]?.unidentified === true, 'Unerkannt übergeben');

  for (const [id, n] of [['srd-ding-nimmervoller-beutel', 1], ['srd-ding-heiltrank', 3], ['srd-ding-plattenpanzer', 1]]) {
    await page.goto(page.url().split('#')[0] + `#/m/gegenstaende/${id}`); await page.getByRole('button', { name: 'In die Gruppenkasse' }).click();
    await page.getByRole('dialog').getByLabel('Anzahl').last().fill(String(n)); await page.getByRole('button', { name: 'In die Truhe legen' }).click(); await page.waitForTimeout(500);
  }
  await t.shot('karte');

  // party inventory: drag armour into the bag, the potions to Mira
  await page.goto(page.url().split('#')[0] + '#/m/gegenstaende?ansicht=gruppe'); await page.waitForSelector('.gg-spalte'); await page.waitForTimeout(600);
  const drag = async (what, to) => { const p = await page.locator('.gg-stueck', { hasText: what }).first().boundingBox(), z = await to.boundingBox(); await page.mouse.move(p.x + 30, p.y + 20); await page.mouse.down(); await page.mouse.move(z.x + z.width / 2, z.y + 24, { steps: 8 }); if (what === 'Plattenpanzer') await t.shot('ziehen'); await page.mouse.up(); await page.waitForTimeout(500); };
  await drag('Plattenpanzer', page.locator('.gg-stueck', { hasText: 'Nimmervoller Beutel' }));
  const camp = await db(page, 'async (m, c) => c'), stash = await inv(camp), bag = stash.find((e) => e.name === 'Nimmervoller Beutel');
  ok(!!bag && stash.find((e) => e.name === 'Plattenpanzer')?.parentId === bag.id, 'Panzer liegt im Beutel');
  await drag('Heiltrank', page.locator('.gg-spalte', { hasText: 'Mira' }));
  ok((await inv(a)).find((e) => e.name === 'Heiltrank')?.qty === 3, 'Drei Tränke bei Mira');
  await page.locator('.gg-stueck', { hasText: 'Heiltrank' }).click(); await page.getByRole('button', { name: 'Trinken' }).click(); await page.waitForTimeout(600);
  const hero = await db(page, 'async (m, c, id) => (await m.db.entities.get(id)).data', a);
  ok(hero.hp > 5 && hero.inventory.find((e) => e.name === 'Heiltrank').qty === 2, 'Trank heilt und wird verbraucht');
  await page.locator('.gg-stueck', { hasText: 'Klinge der Asche' }).click(); await t.shot('menue'); await page.getByRole('button', { name: 'Als erkannt zeigen' }).click(); await page.waitForTimeout(300); await page.keyboard.press('Escape');
  ok((await inv(a)).find((e) => e.name === 'Klinge der Asche').unidentified === false, 'Klinge ist erkannt');

  // purse
  await page.getByLabel('Betrag in Gold').last().fill('101'); await page.getByRole('button', { name: 'Einnehmen' }).click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Aufteilen' }).click(); await page.getByRole('button', { name: /Je 50 GM/ }).click(); await page.waitForTimeout(500);
  const gold = await db(page, 'async (m, c, id) => [(await m.db.entities.get(c)).data.gold, (await m.db.entities.get(id)).data.coins.gm]', b);
  ok(gold[0] === 1 && gold[1] === 50, `Gold ist geteilt (${gold})`);
  await t.shot('gruppe');
  ok(!t.errors.length, `Keine Fehler ${t.errors.slice(0, 3).join(' | ')}`);
  await t.close();
  const h = await open('#/m/gegenstaende', { width: 400, height: 800, touch: true }); await h.page.waitForSelector('.gg-zeile'); await h.shot('mliste');
  await h.page.goto(h.page.url().split('#')[0] + '#/m/gegenstaende/srd-ding-langschwert'); await h.page.waitForSelector('.gg-karte'); await h.page.waitForTimeout(600); await h.shot('mkarte');
  await h.page.goto(h.page.url().split('#')[0] + '#/m/gegenstaende?ansicht=gruppe'); await h.page.waitForSelector('.gg-kasse'); await h.page.waitForTimeout(300); await h.shot('mgruppe');
  ok(await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Handy ohne Querlauf');
  await h.close();
};
