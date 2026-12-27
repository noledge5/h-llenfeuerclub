export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen', { campaign: false }), { page } = t;
  await page.getByText('Die Halle ist noch leer').waitFor();
  await t.shot('halle-leer');
  await page.getByRole('button', { name: 'Beispielkampagne laden' }).click();
  await page.locator('.kampagnen-titel input').waitFor();
  ok((await page.locator('.kampagnen-titel input').inputValue()) === 'Die Mine von Rabengrund', 'Beispiel geladen und geöffnet');
  await page.getByText('gespielt von Alex').waitFor();
  await page.waitForTimeout(5000);
  await t.shot('seite');

  await page.goto(page.url().replace(/#.*/, '#/m/kampagnen/neu'));
  // the dev server may reload in between while others edit
  for (let i = 0; i < 4; i++) {
    await page.getByLabel('Wie heißt deine Geschichte?').fill('Das Lied der sieben Brücken');
    await page.getByText('Frost', { exact: true }).click();
    if (!i) await t.shot('neu');
    if (await page.getByRole('button', { name: 'Kampagne beginnen' }).click({ timeout: 3000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => !location.hash.endsWith('/neu'));
  const own = await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const c = await db.entities.get(location.hash.split('/')[3]); return [c.name, c.campaignId === c.id, c.data.scenery, localStorage.getItem('hfc-campaign') === c.id]; });
  ok(own[0] === 'Das Lied der sieben Brücken' && own[1] && own[2] === 'frost' && own[3], 'Neue Kampagne angelegt und aktiv');

  await page.goto(page.url().replace(/#.*/, '#/m/kampagnen'));
  const card = page.locator('.kampagnen-karte', { hasText: 'Die Mine von Rabengrund' });
  await card.getByRole('button', { name: 'Kopieren' }).click();
  await page.locator('.kampagnen-karte', { hasText: '(Kopie)' }).waitFor();
  ok(true, 'Kopie erscheint');
  await page.waitForTimeout(300);
  await t.shot('halle');
  await page.locator('.kampagnen-karte', { hasText: '(Kopie)' }).getByRole('button', { name: 'Archivieren' }).click();
  await page.getByRole('button', { name: /Archiv öffnen \(1\)/ }).waitFor();
  ok(true, 'Archiviert');
  await card.first().getByRole('button', { name: 'Löschen' }).click();
  await card.first().getByRole('button', { name: 'Löschen' }).click();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.locator('.kampagnen-karte', { hasText: 'Die Mine von Rabengrund' }).first().waitFor();
  ok(true, 'Löschen und Rückgängig');

  await page.goto(page.url().replace(/#.*/, '#/m/kampagnen/bsp-kampagne/zeitlinien'));
  await page.getByLabel('Name des Zeitpunkts').fill('Vor dem Bosskampf');
  await page.getByRole('button', { name: 'Festhalten' }).click();
  const row = page.locator('.kampagnen-zeitstrahl li', { hasText: 'Vor dem Bosskampf' });
  await row.waitFor();
  await page.evaluate(async () => { const { updateEntity, createEntity } = await import('/src/core/db.ts'); await updateEntity('bsp-tracker-ritual', { data: { value: 10 } }); await createEntity('note', { name: 'Später', campaignId: 'bsp-kampagne' }); });
  await row.getByRole('button', { name: 'Vergleichen' }).click();
  await page.getByText('Ritual der Kultisten').waitFor();
  await page.getByText('Ritual der Kultisten').click();
  await t.shot('vergleich');
  await page.getByRole('button', { name: 'Hierher zurückspulen' }).click();
  await page.getByRole('button', { name: 'Wirklich zurückspulen?' }).click();
  await page.getByText('Zurück bei „Vor dem Bosskampf“').waitFor();
  ok((await page.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.get('bsp-tracker-ritual')).data.value)) === 7, 'Zurückgespult');
  await page.getByLabel('Name der Zeitlinie').fill('Der Drache überlebt');
  await page.getByRole('button', { name: 'Abzweigen' }).click();
  await page.locator('.kampagnen-aeste', { hasText: 'Der Drache überlebt' }).waitFor();
  ok(true, 'Zeitlinie abgezweigt');
  await t.shot('zeitlinien');
  for (const [tab, name] of [['aussehen', 'landschaft'], ['', 'seite-schmal'], ['zeitlinien', 'zeitlinien-schmal']]) { if (name.endsWith('schmal')) await page.setViewportSize({ width: 400, height: 800 }); await page.goto(page.url().replace(/#.*/, `#/m/kampagnen/bsp-kampagne/${tab}`)); await page.waitForTimeout(400); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nichts läuft seitlich heraus`); await t.shot(name); }
  await page.goto(page.url().replace(/#.*/, '#/m/kampagnen')); await page.waitForTimeout(400); await t.shot('halle-schmal');
};
