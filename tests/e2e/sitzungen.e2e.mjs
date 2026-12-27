// Main path: plan an evening, play it with notes, pause and X card, end it, get a draft, prepare the next one.
const get = (page, f, arg) => page.evaluate(f, arg);
export default async ({ open, ok }) => {
  const t = await open('#/m/sitzungen'), { page } = t;
  await get(page, async () => { const { createEntity, updateEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); const cid = useApp.getState().campaignId; const h = await createEntity('character', { name: 'Runa Sturmhand', campaignId: cid, data: { player: 'Mia', xp: 100 } }); await updateEntity(cid, { data: { party: [h.id] } }); const n = await createEntity('npc', { name: 'Alwine', campaignId: cid }); await createEntity('scene', { name: 'Ankunft im Dorf', campaignId: cid, data: { npcIds: [n.id] } }); await createEntity('scene', { name: 'Die Mine', campaignId: cid }); });
  await page.getByRole('button', { name: 'Erste Sitzung planen' }).click(); await page.getByText('X-Karte erklären').or(page.locator('input[value="X-Karte erklären"]')).first().waitFor(); ok(true, 'erste Sitzung mit Checkliste');
  for (const s of ['Ankunft', 'Die Mine']) { await page.getByLabel('Szene für diesen Abend suchen oder anlegen').fill(s); await page.waitForTimeout(250); await page.keyboard.press('Enter'); await page.waitForTimeout(250); }
  await page.getByRole('button', { name: 'Alwine' }).waitFor(); ok(true, 'Personen der Szenen sammeln sich von selbst');
  await page.getByLabel('Wann').fill('2031-05-09T18:30'); await page.waitForTimeout(400); await page.evaluate(() => scrollTo(0, 0)); await t.shot('vorher');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Kalenderdatei' }).click()]); ok(/\.ics$/.test(file.suggestedFilename()), 'Kalenderdatei');
  await page.getByRole('button', { name: 'Sitzung starten' }).click(); await page.getByTestId('uhr').waitFor();
  await page.getByLabel('Notiz').fill('Alwine lügt'); await page.keyboard.press('Enter'); await page.getByLabel('Notiz').fill('Den Vorarbeiter verschonen'); await page.getByRole('button', { name: 'Wichtige Entscheidung' }).click();
  await page.getByLabel('Spontan erfunden').fill('Krämer Ulf: verkauft Lampenöl'); await page.keyboard.press('Enter');
  await page.getByLabel('Ankunft im Dorf: gespielt').click(); await page.locator('.sitz-protokoll li.wichtig').waitFor(); await page.waitForTimeout(400);
  ok(await page.locator('.sitz-protokoll li').count() >= 4, 'Protokoll schreibt mit'); await page.evaluate(() => scrollTo(0, 0)); await t.shot('jetzt');
  await page.locator('.sitz-buehne').getByRole('button', { name: 'X-Karte' }).click(); await page.getByText('Pause seit').waitFor();
  ok(await get(page, async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value.mode) === 'pause', 'X-Karte hält Bildschirm und Uhr an');
  await page.locator('.sitz-buehne').getByRole('button', { name: 'Weiterspielen' }).click(); await page.waitForTimeout(300); ok(await get(page, async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value.mode) === 'titel', 'Weiterspielen zeigt wieder, was vorher zu sehen war');
  await page.getByRole('button', { name: 'Beenden' }).click(); await page.getByRole('button', { name: 'Jetzt beenden?' }).click();
  await page.getByRole('button', { name: 'Entwurf erstellen' }).click(); await page.waitForTimeout(400); const text = await page.locator('.sitz-chronik').innerText();
  ok(text.includes('Den Vorarbeiter verschonen') && !text.includes('Alwine lügt'), 'Entwurf erzählt Entscheidungen, aber keine Notizen'); await page.evaluate(() => scrollTo(0, 0)); await t.shot('nachher');
  await page.getByRole('button', { name: 'Am Spielerbildschirm zeigen' }).click(); await page.waitForTimeout(250); ok(await get(page, async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value.title) === 'Was bisher geschah', 'Rückblick auf der Bühne');
  await page.getByRole('button', { name: 'Nächste Sitzung vorbereiten' }).click(); await page.waitForTimeout(500); const open2 = page.locator('.sitz-szene'); ok(await open2.count() === 1 && (await open2.innerText()).includes('Die Mine'), 'offene Szene wandert mit');
  await page.getByRole('tab', { name: 'Aufgaben' }).click(); for (const a of ['Karte drucken', 'Snacks kaufen']) { await page.getByLabel('Neue Aufgabe').fill(a); await page.keyboard.press('Enter'); await page.waitForTimeout(250); }
  await page.getByLabel(/Snacks kaufen verschieben/).focus(); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(300); ok(await page.locator('.sitz-aufgabe input:not([type])').first().or(page.locator('.sitz-aufgabe input[type=text]').first()).first().inputValue() === 'Snacks kaufen', 'Reihenfolge der Aufgaben'); await t.shot('aufgaben');
  await page.getByRole('tab', { name: 'Sitzung null' }).click(); await page.getByRole('button', { name: '+ Folter' }).click(); await page.waitForTimeout(300); await t.shot('sitzung-null');
  await page.emulateMedia({ media: 'print' }); ok(await page.locator('.sitz-druck').isVisible() && !(await page.locator('#root').isVisible()), 'Druckseite allein auf dem Blatt'); await t.shot('druck'); await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 400, height: 800 }); await page.goto(`${page.url().split('#')[0]}#/m/sitzungen`); await page.waitForTimeout(500); await t.shot('handy'); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'kein Querscrollen auf dem Handy');
};
