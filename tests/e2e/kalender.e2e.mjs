export default async ({ open, ok }) => {
  const t = await open('#/m/kalender'); const p = t.page;
  const data = () => p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const { campaignId } = await import('/src/core/store.ts'); return (await db.entities.get(campaignId())).data; });
  await p.locator('.kal-astro').waitFor(); await p.waitForTimeout(700); await t.shot('kalender');
  const a = await data(); ok(a.weather.day === Math.floor(a.time / 1440) && a.weather.text, 'Der Tag hat sein Wetter');
  await p.getByRole('button', { name: '1 Std.', exact: true }).click(); await p.waitForTimeout(300); ok((await data()).time === a.time + 60, 'Eine Stunde vor');
  await p.getByRole('button', { name: 'Rückgängig' }).first().click(); await p.waitForTimeout(300); ok((await data()).time === a.time, 'Rückgängig');
  // turn the hour ring by a quarter
  const b = await p.locator('.kal-astro').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = (231 / 612) * b.width, now = (await data()).time;
  await p.mouse.move(cx, cy - r); await p.mouse.down(); for (let i = 1; i <= 9; i++) await p.mouse.move(cx + r * Math.sin(i * Math.PI / 18), cy - r * Math.cos(i * Math.PI / 18)); await p.waitForTimeout(150); await t.shot('kalender-drehen'); ok((await data()).time === now, 'Beim Drehen bleibt die Zeit noch stehen'); await p.mouse.up(); await p.waitForTimeout(500);
  const c = await data(); ok(Math.abs(c.time - now - 360) <= 10, `Viertel des Stundenrings sind 6 Stunden (${c.time - now})`);
  await p.getByRole('button', { name: '1 Tag', exact: true }).click(); await p.waitForTimeout(500); const d = await data(); ok(d.weather.day === Math.floor(d.time / 1440), 'Neuer Tag, neues Wetter');
  await p.getByRole('button', { name: 'Ändern', exact: true }).click(); await p.getByLabel('Wetter', { exact: true }).last().selectOption('sturm'); await p.waitForTimeout(400); ok((await data()).weather.kind === 'sturm' && (await data()).weather.manual, 'Wetter von Hand'); await t.shot('kalender-hand');
  await p.getByRole('tab', { name: 'Monat' }).click(); await p.getByPlaceholder(/Zum Beispiel/).fill('Markt in der Oberstadt'); await p.getByRole('button', { name: 'Eintragen' }).click(); await p.waitForTimeout(500); ok(await p.locator('.kal-punkt', { hasText: 'Markt in der Oberstadt' }).isVisible(), 'Ereignis steht im Monat'); await t.shot('kalender-monat');
  await p.getByText('Echte Termine').click(); await p.getByRole('button', { name: 'Sitzung planen' }).click(); await p.waitForTimeout(400); ok(await p.locator('.kal-punkt', { hasText: 'Sitzung 1' }).isVisible(), 'Echter Termin steht im Monat');
  await p.getByRole('tab', { name: 'Kalender bauen' }).click(); await p.locator('.eintrag', { hasText: 'Mondkalender' }).click(); await p.getByRole('button', { name: 'Kopieren und ändern' }).click(); await p.waitForTimeout(500);
  await p.getByLabel('Name von Monat 1', { exact: true }).fill('Rauhmond'); await p.waitForTimeout(600); await t.shot('kalender-bauen');
  ok(await p.evaluate(async (id) => { const { db } = await import('/src/core/db.ts'); const e = await db.entities.get(id); return e.data.months[0].name === 'Rauhmond' && e.data.moons.length === 2; }, (await data()).calendarId), 'Eigener Kalender gilt für die Kampagne');
  await p.getByRole('tab', { name: 'Himmel' }).click(); await p.waitForTimeout(500); await t.shot('kalender-monde');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(500); await t.shot('kalender-handy'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 400), 'Kein Querscrollen: Himmel');
  await p.getByRole('tab', { name: 'Monat' }).click(); await p.waitForTimeout(400); await t.shot('kalender-monat-handy'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 400), 'Kein Querscrollen: Monat');
  for (const name of ['Voriger Monat', 'Nächster Monat', 'Heute']) { const b = await p.getByRole('button', { name, exact: true }).boundingBox(); ok(b && b.x >= 14 && b.x + b.width <= 386, `${name} ist am Handy ganz zu sehen`); }
};
