import { readFileSync } from 'node:fs';
export default async ({ open, ok }) => {
  const t = await open('#/m/einstellungen'), { page } = t, go = async (p) => { await page.goto(page.url().replace(/#.*/, `#/m/einstellungen/${p}`)); await page.waitForTimeout(350); };
  await page.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); });
  await page.getByText('Noch nie gesichert').waitFor();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Alles sichern' }).click()]);
  const file = await dl.path();
  ok(readFileSync(file).length > 20000 && /^hoellenfeuerclub-.*\.zip$/.test(dl.suggestedFilename()), 'ZIP wird gespeichert');
  await page.getByText('Zuletzt gesichert').waitFor();
  await t.shot('sichern');
  await page.evaluate(async () => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity('bsp-npc-oda', { summary: 'geändert' }); });
  await page.locator('input[type=file]').setInputFiles({ name: 'sicherung.zip', mimeType: 'application/zip', buffer: readFileSync(file) });
  await page.getByText('Einträge unterscheiden sich').waitFor().catch(() => {});
  await page.getByText('Ersetzen', { exact: true }).click();
  await t.shot('einspielen');
  await page.getByRole('button', { name: 'Ersetzen' }).click(); await page.getByRole('button', { name: 'Wirklich ersetzen?' }).click();
  await page.getByText(/Einträge eingespielt/).waitFor();
  ok((await page.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.get('bsp-npc-oda')).summary)) !== 'geändert', 'Sicherung ersetzt den Stand');
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText('Das ist keine Sicherung').waitFor(); ok(true, 'Fremde Datei wird abgelehnt');

  await page.evaluate(async () => { const { deleteEntity, updateEntity } = await import('/src/core/db.ts'); await deleteEntity('bsp-npc-wanda'); await updateEntity('bsp-npc-hedwig', { summary: 'Wirtin mit Holzlöffel' }); await updateEntity('bsp-tracker-ritual', { data: { value: 9 } }); });
  await go('papierkorb');
  await t.shot('papierkorb');
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await page.getByText('Der Papierkorb ist leer').waitFor(); ok(true, 'Papierkorb: zurückgeholt');
  await go('verlauf'); await t.shot('verlauf');
  await go('verlauf/bsp-npc-hedwig');
  await t.shot('verlauf-eintrag');
  await page.getByRole('button', { name: /Stand „Vorher“/ }).first().click(); await page.getByRole('button', { name: 'Diese Fassung zurückholen?' }).click();
  await page.getByText('Fassung zurückgeholt').waitFor();
  ok((await page.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.get('bsp-npc-hedwig')).summary)).startsWith('Wirtin, die jeden'), 'Fassung zurückgeholt');

  await go('aussehen');
  for (const name of ['Pergament', 'Tiefenwald', 'Hochkontrast']) { await page.getByRole('button', { name }).click(); await page.waitForTimeout(250); await t.shot(`aussehen-${name.toLowerCase()}`); }
  await page.getByRole('button', { name: /^Nacht/ }).click();
  await page.getByText('Farbensicht unterstützen').click(); await page.getByRole('button', { name: 'Riesig' }).click(); await page.getByRole('button', { name: 'Niedrig' }).click();
  await page.waitForTimeout(300);
  ok(JSON.stringify(await page.evaluate(() => { const d = document.documentElement; return [d.dataset.theme, d.dataset.farben, d.dataset.leistung, d.style.getPropertyValue('--schrift-faktor')]; })) === '["nacht","sicher","niedrig","1.3"]', 'Aussehen wirkt sofort');
  await t.shot('aussehen-riesig');
  await page.getByRole('button', { name: 'Normal' }).click(); await page.getByText('Farbensicht unterstützen').click();
  for (const p of ['speicher', 'tasten', 'ueber']) { await go(p); await t.shot(p); }
  await page.getByText('Datenschutz, in einfachen Worten').waitFor();
  await page.setViewportSize({ width: 400, height: 800 });
  for (const p of ['sichern', 'aussehen', 'verlauf', 'speicher', 'tasten', 'ueber']) { await go(p); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${p}: passt auf 400 px`); }
  await go('sichern'); await t.shot('sichern-schmal');
};
