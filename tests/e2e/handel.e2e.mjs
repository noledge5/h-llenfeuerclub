export default async ({ open, ok }) => {
  const t = await open('#/'); const p = t.page;
  await p.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); });
  await p.addStyleTag({ content: '.au-post { display: none !important }' });
  const db = (f, a) => p.evaluate(`(async()=>{const { db } = await import('/src/core/db.ts'); const { campaignId } = await import('/src/core/store.ts'); const cid = campaignId(); const camp = await db.entities.get(cid); const shops = (await db.entities.where('kind').equals('shop').toArray()).filter((x) => !x.deletedAt && x.campaignId === cid); return (${f})(${JSON.stringify(a ?? null)}, { db, cid, camp, shops }); })()`);
  const go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(700); };
  await go('#/m/handel'); await p.locator('.hd-zeile > a').first().waitFor(); const before = await p.locator('.hd-zeile > a').count(); await t.shot('handel-gasse');
  // a new shop fills itself
  await p.getByRole('button', { name: 'Laden eröffnen' }).click(); await p.getByRole('button', { name: 'Schmiede', exact: true }).click(); await p.locator('.dialog').getByLabel('Name', { exact: true }).fill('Zum glühenden Nagel'); await p.getByLabel(/Wie groß ist der Ort/).selectOption('kleinstadt'); await t.shot('handel-eroeffnen'); await p.getByRole('button', { name: 'Türen auf' }).click();
  await p.locator('.hd-regal li').first().waitFor(); ok((await p.locator('.hd-regal li').count()) >= 8, 'Neue Schmiede hat volle Regale'); await p.waitForTimeout(500); await t.shot('handel-laden');
  // buy with the purse of the group, undo
  await db(`async (_, x) => { x.camp.data.gold = 500; await x.db.entities.put(x.camp); }`);
  await p.waitForTimeout(300); const gold = () => db(`(_, x) => x.camp.data.gold`);
  await p.locator('.hd-regal button').first().click(); const sum = await p.locator('.hd-summe').innerText(); await p.locator('.hd-handel').getByRole('button', { name: 'Kaufen', exact: true }).click(); await p.waitForTimeout(700);
  ok((await gold()) < 500, `Kauf kostet Gold (${sum})`); await t.shot('handel-gekauft'); await p.locator('.meldung', { hasText: 'gekauft' }).getByRole('button', { name: 'Rückgängig' }).click(); await p.waitForTimeout(600); ok((await gold()) === 500, 'Rückgängig gibt das Gold zurück');
  await p.locator('.hd-handel').getByRole('button', { name: 'Kaufen', exact: true }).click(); await p.waitForTimeout(600);
  // sell it back
  await p.getByRole('button', { name: 'Verkaufen', exact: true }).first().click(); const mid = await gold(); await p.locator('.hd-regal button').first().click(); await p.locator('.hd-handel').getByRole('button', { name: 'Verkaufen', exact: true }).click(); await p.waitForTimeout(600); ok((await gold()) > mid, 'Verkauf bringt Gold');
  // auction
  await p.getByRole('button', { name: 'Kaufen', exact: true }).first().click(); await p.locator('.hd-regal button').nth(2).click(); await p.getByRole('button', { name: 'Versteigern' }).click(); await p.locator('.hd-podium').waitFor(); await p.getByRole('button', { name: 'Der Saal ist dran' }).click(); await p.waitForTimeout(300); await t.shot('handel-auktion');
  for (let i = 0; i < 80 && (await p.getByRole('button', { name: 'Hammer heben' }).count()); i++) { await p.getByRole('button', { name: 'Der Saal ist dran' }).click(); await p.waitForTimeout(60); }
  await p.getByRole('button', { name: /Auktion schließen/ }).click(); await p.waitForTimeout(500); ok((await p.locator('.hd-podium').count()) === 0, 'Auktion endet mit dem dritten Ruf');
  // haggling
  await p.reload(); await p.waitForTimeout(900); await p.addStyleTag({ content: '.au-post { display: none !important }' }); await p.locator('.hd-handel').getByRole('button', { name: 'Feilschen' }).click(); await p.waitForTimeout(700); ok(await p.getByRole('button', { name: 'Noch einmal erlauben' }).isVisible(), 'Gefeilscht wird einmal am Tag');
  // setup
  await p.getByRole('button', { name: 'Laden einrichten' }).click(); await p.waitForTimeout(400); await t.shot('handel-einrichten');
  // stage
  await p.getByRole('button', { name: 'Der Gruppe zeigen' }).click(); await p.waitForTimeout(400); const id = p.url().split('/').pop();
  const q = await t.ctx.newPage(); await q.setViewportSize({ width: 1280, height: 720 }); await q.goto(`${p.url().split('#')[0]}#/spieler`); await q.locator('.hd-theke .hd-regal li').first().waitFor(); await q.waitForTimeout(1300); await q.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/handel-beamer.png` }); ok(true, 'Der Laden steht auf dem Beamer'); await q.close();
  await p.getByRole('button', { name: 'Von der Bühne nehmen' }).click();
  // prices
  await go('#/m/handel?ansicht=preise'); await p.getByPlaceholder(/Ort suchen/).fill('Falkenmark'); await p.locator('.hd-maerkte .tafel .eintrag', { hasText: 'Falkenmark' }).first().click(); await p.waitForTimeout(400); const sl = p.getByRole('slider', { name: 'Waffen' }); await sl.focus(); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500); ok(await p.locator('.hd-regler', { hasText: 'Waffen' }).getByText('+30 %').isVisible(), 'Regionaler Preis gesetzt'); await t.shot('handel-preise');
  // workshop: gather, craft, time passes, finish
  await go('#/m/handel?ansicht=werkstatt'); await t.shot('handel-werkstatt');
  await db(`async (_, x) => { x.camp.data.gold = 500; x.camp.data.workshop = []; x.camp.data.accounts = []; x.camp.data.stash = [...(x.camp.data.stash ?? []), { id: 'h1', itemId: 'hf-stoff-wundklee', name: 'Wundklee', qty: 6 }, { id: 'h2', itemId: 'hf-stoff-mondminze', name: 'Mondminze', qty: 2 }]; await x.db.entities.put(x.camp); }`); await p.waitForTimeout(400);
  await p.locator('.hd-rezepte article', { hasText: 'Heiltrank aus Wundklee' }).getByRole('button', { name: 'Herstellen' }).click(); await p.locator('.dialog').getByLabel('Wer arbeitet daran?').selectOption({ index: 1 }); await t.shot('handel-planen'); await p.getByRole('button', { name: 'An die Arbeit' }).click(); await p.locator('.hd-stueck').waitFor();
  await p.evaluate(async () => { const { advanceTime } = await import('/src/core/clock.ts'); const { campaignId } = await import('/src/core/store.ts'); await advanceTime(campaignId(), 1440 * 2); }); await p.getByText('Bereit zur Werkprobe', { exact: true }).waitFor(); ok(true, 'Zwei Tage später ist das Stück bereit'); await t.shot('handel-werkbank');
  for (let i = 0; i < 12 && (await p.locator('.hd-stueck').count()); i++) { const b = p.getByRole('button', { name: /^Werkprobe/ }); if (await b.count()) await b.click(); else await p.getByRole('button', { name: 'Ein Tag Arbeit' }).click(); await p.waitForTimeout(350); }
  ok(!(await p.locator('.hd-stueck').count()), 'Werkprobe bestanden, Trank im Gepäck');
  // bank
  await go('#/m/handel?ansicht=kontor'); await p.getByRole('button', { name: 'Konto oder Schuld' }).click(); await p.getByRole('button', { name: 'Schulden', exact: true }).click(); await p.locator('.dialog').getByLabel('Name', { exact: true }).fill('Darlehen der Gilde'); await p.getByRole('button', { name: 'Eintragen', exact: true }).click(); await p.waitForTimeout(600); ok((await gold()) === 595, `Geliehenes Geld liegt in der Kasse (${await gold()})`); await t.shot('handel-kontor');
  await go('#/m/handel'); await p.setViewportSize({ width: 400, height: 860 }); await p.waitForTimeout(500); await t.shot('handel-schmal'); await go(`#/m/handel/${id}`); await t.shot('handel-schmal-laden');
  ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 400, 'Passt auf 400 px'); ok(before >= 1, 'Beispielläden da');
  ok(!t.errors.length, `Keine Fehler ${t.errors.slice(0, 3).join(' | ')}`); await t.close();
};
