// Grimoire: wheel, search, page, casting with a higher slot, workshop with preview, own ability.
export default async ({ open, ok }) => {
  const t = await open('#/m/zauber'), { page } = t, base = page.url().split('#')[0];
  await page.waitForSelector('.zb-zeile'); await page.waitForTimeout(500);
  ok(/3\d\d Zauber/.test(await page.getByRole('status').first().innerText()), 'Grimoire ist gefüllt');
  await page.locator('.zb-rad > button', { hasText: 'Nekromantie' }).click(); await page.waitForTimeout(300);
  ok(Number((await page.getByRole('status').first().innerText()).split(' ')[0]) < 60, 'Rad filtert nach Schule');
  await page.getByRole('button', { name: 'Filter löschen' }).click();
  await page.getByPlaceholder('Name, deutsch oder englisch').fill('fireball'); await page.waitForTimeout(400);
  await page.locator('.zb-zeile', { hasText: 'Feuerball' }).first().click(); await page.waitForSelector('.zb-blatt');
  ok(await page.getByRole('heading', { name: 'Feuerball' }).isVisible(), 'Seite öffnet sich'); await t.shot('zauber-blatt');

  await page.evaluate(async () => { const { on } = await import('/src/core/bus.ts'); window.__cast = []; on('spell.cast', (p) => { window.__cast.push(p); }); });
  await page.getByRole('button', { name: 'Wirken', exact: true }).click(); const box = page.getByRole('dialog');
  await box.getByRole('button', { name: '5.', exact: true }).click(); await page.waitForTimeout(200);
  ok(/10W6/.test(await box.innerText()), 'Fünfter Grad würfelt 10W6');
  await box.getByRole('button', { name: 'Wirken', exact: true }).click(); await page.waitForSelector('.zb-ergebnis');
  const cast = await page.evaluate(() => window.__cast), sum = Number(await page.locator('.zb-ergebnis b').last().innerText());
  ok(sum >= 10 && sum <= 60, `Schaden gewürfelt (${sum})`); ok(cast.length === 1, 'Ereignis spell.cast gesendet');
  await page.waitForTimeout(2600); await t.shot('zauber-wirken'); await box.getByRole('button', { name: 'Schließen' }).last().click();

  await page.getByRole('button', { name: 'Variante' }).click(); await page.waitForSelector('.zb-werkstatt');
  await page.getByLabel('Name', { exact: true }).fill('Aschenregen'); await page.waitForTimeout(900);
  ok(await page.locator('.zb-vorschau').getByRole('heading', { name: 'Aschenregen' }).isVisible(), 'Vorschau folgt der Eingabe'); await t.shot('zauber-werkstatt');

  await page.goto(base + '#/m/zauber?liste=faehigkeiten'); await page.getByRole('button', { name: 'Fähigkeit', exact: true }).click(); await page.waitForSelector('.zb-punkte');
  await page.locator('.zb-punkte button').first().click(); await page.waitForTimeout(500);
  const used = () => page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('feature').toArray()).filter((e) => e.name === 'Neue Fähigkeit').at(-1)?.data.uses.used; });
  ok((await used()) === 1, 'Einsatz verbraucht'); await t.shot('zauber-faehigkeit');
  await page.evaluate(async () => { const { emit } = await import('/src/core/bus.ts'); emit('rest.long', { characterIds: [] }); }); await page.waitForTimeout(700);
  ok((await used()) === 0, 'Lange Rast füllt auf');
  ok(!t.errors.length, `Keine Fehler ${t.errors.slice(0, 3).join(' | ')}`); await t.close();
};
