// Memory: honest empty state, questions, the loom, putting away, one-tap remedies with undo, rules, widget, phone.
const example = (page) => page.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'), { useApp } = await import('/src/core/store.ts'); const id = await createExample(); useApp.getState().setCampaign(id); return id; });
const get = (page, name) => page.evaluate(async (n) => { const { db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); return (await db.entities.where('campaignId').equals(useApp.getState().campaignId).toArray()).find((e) => e.name === n && !e.deletedAt); }, name);
const change = (page, name, data) => page.evaluate(async ({ name, data }) => { const { db, updateEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); const e = (await db.entities.where('campaignId').equals(useApp.getState().campaignId).toArray()).find((x) => x.name === name); await updateEntity(e.id, { data }); }, { name, data });

export default async ({ open, ok }) => {
  const t = await open('#/m/gedaechtnis'), { page } = t, ask = page.getByLabel('Frage an das Gedächtnis'), best = page.locator('.gd-beste b'), group = (k) => page.locator(`.gd-gruppe[data-art=${k}]`), count = async (k) => Number(await group(k).locator('header b').innerText());
  await page.getByText('Alles passt zusammen.').waitFor(); ok(await count('faden') === 0, 'leere Kampagne: keine erfundenen Funde');
  await example(page); await page.locator('.gd-faden').first().waitFor(); await t.shot('gedaechtnis');

  await ask.fill('Wer war der Wirt in Rabengrund?'); await page.waitForFunction(() => document.querySelector('.gd-beste b')?.textContent === 'Hedwig Krugbrecht'); ok(true, 'findet die Wirtin über den Ort');
  await ask.fill('Wer hat das Siegel gestohlen?'); await page.waitForFunction(() => document.querySelector('.gd-beste b')?.textContent === 'Tobin Kiesel'); ok((await page.locator('.gd-beste em').innerText()).includes('Nur für dich'), 'nennt die geheime Quelle');
  await ask.fill('Zeppelin'); await page.getByText('Dazu steht nirgends etwas').waitFor(); ok(await best.count() === 0, 'sagt ehrlich, wenn nichts da ist');
  await ask.fill(''); await page.locator('.gd-beispiele button').first().click(); await best.waitFor(); ok(true, 'Beispielfrage hat eine Antwort'); await ask.fill('');

  ok(await page.locator('.gd-faden').count() === 9, 'neun Personen im Gewebe');
  await page.locator('.gd-faden[aria-label^="Bruder Anselm"]').focus(); await page.keyboard.press('Enter'); ok((await page.locator('.gd-spur').innerText()).includes('Als Nächstes'), 'Faden öffnet sich mit der Tastatur und zeigt den nächsten Auftritt');
  await page.locator('.gd-spur').getByRole('button', { name: 'Schließen' }).click(); await page.getByRole('button', { name: 'Orte', exact: true }).click(); ok(await page.locator('.gd-faden[aria-label^="Rabengrund"]').count() === 1, 'Orte haben eigene Fäden');

  // putting away lasts, also after a reload, and can be taken back
  const before = await count('vergessen'); await page.getByRole('button', { name: /^Weglegen: Dorgrim/ }).click(); await page.waitForFunction((n) => Number(document.querySelector('.gd-gruppe[data-art=vergessen] header b').textContent) === n - 1, before);
  await page.reload(); await page.locator('.gd-gruppe').first().waitFor(); await page.waitForTimeout(300); ok(await count('vergessen') === before - 1, 'Weggelegtes bleibt nach dem Neuladen weg');
  await page.getByRole('button', { name: '1 weggelegt' }).click(); await page.locator('.gd-weg').getByRole('button', { name: 'Zurückholen' }).click(); await page.waitForFunction((n) => Number(document.querySelector('.gd-gruppe[data-art=vergessen] header b').textContent) === n, before); ok(true, 'und lässt sich zurückholen');

  // remedies
  await group('widerspruch').locator('.gd-fund', { hasText: 'Mirella' }).getByRole('button', { name: 'Der Gruppe bekannt machen' }).click(); await page.waitForTimeout(400); ok((await get(page, 'Mirella Sand')).visibility === 'players', 'macht Mirella mit einem Tipp bekannt');
  await page.getByRole('button', { name: 'Rückgängig' }).last().click(); await page.waitForTimeout(400); ok((await get(page, 'Mirella Sand')).visibility === 'dm', 'und nimmt es zurück');
  await group('faden').locator('.gd-fund', { hasText: 'Blieb offen' }).getByRole('button', { name: 'Ist erledigt' }).click(); await page.waitForTimeout(400); ok((await get(page, 'Verschwundener Priester')).data.checklist.every((c) => c.done), 'hakt den offenen Punkt ab');

  // it reads along: a death makes contradictions at once
  await change(page, 'Hedwig Krugbrecht', { status: 'tot' }); await page.getByText('Hedwig Krugbrecht ist tot und hat noch einen Auftrag offen').first().waitFor(); ok(true, 'bemerkt sofort, dass eine Tote noch Aufträge gibt'); await t.shot('gedaechtnis-tot');
  await page.getByRole('button', { name: 'Prüfungen' }).click(); await t.shot('gedaechtnis-pruefungen'); await page.getByText('Verstorbene, die noch etwas tun').last().click(); await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.gd-funde').textContent.includes('ist tot und')); ok(true, 'eine Prüfung lässt sich abschalten');

  // search palette and widget
  await page.keyboard.press('Control+k'); await page.getByLabel('Suchen', { exact: true }).last().fill('wer hört das klopfen'); await page.getByText('Das Gedächtnis fragen: wer hört das klopfen').click(); await page.waitForFunction(() => document.querySelector('.gd-beste b')?.textContent === 'Hedwig Krugbrecht'); ok(true, 'die Suche reicht ganze Fragen weiter');
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(500); ok(await page.locator('a[href="#/m/gedaechtnis"]').count() > 0, 'steht auf der Startseite');
  ok(!t.errors.length, `keine Fehler ${t.errors.slice(0, 2)}`); await t.close();

  const s = await open('#/m/gedaechtnis', { width: 400, height: 860, touch: true }); await example(s.page); await s.page.locator('.gd-faden').first().waitFor(); await s.page.waitForTimeout(500);
  const [wide, left] = await s.page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('.gd-rahmen').scrollLeft]); ok(wide <= 0, 'passt aufs Handy'); ok(left > 0, 'das Gewebe beginnt bei der jüngsten Sitzung'); await s.shot('gedaechtnis-handy'); ok(!s.errors.length, 'keine Fehler am Handy'); await s.close();
};
