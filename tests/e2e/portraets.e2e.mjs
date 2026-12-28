// Many portraits at once: names of files find their people, doubts wait, somebody new, cut, undo, folder, phone width.
export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen', { width: 1440, height: 900 }), p = t.page; p.setDefaultTimeout(9000);
  await p.evaluate(async () => { const { createEulenbach } = await import('/src/eulenbach/index.ts'), { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createEulenbach()); });
  const png = async (hue, w = 416, h = 608) => Buffer.from(await p.evaluate(async ([hue, w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = `hsl(${hue} 45% 22%)`; g.fillRect(0, 0, w, h); g.fillStyle = `hsl(${hue} 50% 40%)`; g.beginPath(); g.ellipse(w / 2, h * .95, w * .42, h * .42, 0, 0, 7); g.fill(); g.fillStyle = '#e8b48c'; g.beginPath(); g.ellipse(w / 2, h * .3, w * .19, h * .16, 0, 0, 7); g.fill(); g.fillStyle = `hsl(${hue + 180} 60% 25%)`; g.beginPath(); g.ellipse(w / 2, h * .2, w * .22, h * .09, 0, 0, 7); g.fill(); g.fillStyle = '#201018'; for (const x of [.44, .56]) { g.beginPath(); g.arc(w * x, h * .3, w * .018, 0, 7); g.fill(); } return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())]; }, [hue, w, h]));
  const pic = async (name, hue, w, h) => ({ name, mimeType: 'image/png', buffer: await png(hue, w, h) });
  const see = (name) => p.evaluate(async (name) => { const { db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); return (await db.entities.where('name').equals(name).toArray().catch(async () => (await db.entities.toArray()).filter((e) => e.name === name))).filter((e) => !e.deletedAt && ['npc', 'monster', 'character'].includes(e.kind) && (e.campaignId === useApp.getState().campaignId || e.campaignId === null)).map((e) => ({ id: e.id, kind: e.kind, image: e.image, face: e.data.face, cut: e.data.faceCut })); }, name);
  const card = (n) => p.locator('.mp-karte', { hasText: n }), part = (id) => p.locator(`#mp-${id} .mp-karte`), use = (n) => card(n).locator('.schalter', { hasText: 'Übernehmen' }), lot = (l) => p.getByLabel('Bilder wählen').setInputFiles(l);

  // ---- way in, and who is still missing
  await p.evaluate(() => { location.hash = '#/m/personen'; }); await p.getByRole('link', { name: 'Porträts zuordnen' }).click(); await p.locator('.mp-ablage').waitFor(); await p.locator('.mp-offen summary').click(); ok(await p.locator('.mp-offen code', { hasText: 'Hedda_Eulenfeder' }).count() === 1, 'Die Liste nennt, wer noch kein Bild hat und wie die Datei heißen soll'); await t.shot('mp-leer');
  const before = await see('Snirk'), hedda0 = (await see('Hedda Eulenfeder'))[0];

  // ---- a mixed pile
  await lot([await pic('Hedda_Eulenfeder_00001_.png', 330), await pic('Hedda_Eulenfeder_00002_.png', 20), await pic('snirk.png', 110), await pic('ComfyUI_kaempferin_00007_.png', 210), await pic('zweigling-final-v2.png', 90), await pic('Wolf_00001_.png', 250), await pic('roter_drache.png', 0), await pic('meister_holger_00003_.png', 45), await pic('ComfyUI_00001_.png', 160), { name: 'kaputt.png', mimeType: 'image/png', buffer: Buffer.from('kein Bild') }]);
  await p.locator('.mp-leiste').waitFor(); await p.waitForTimeout(400); await t.shot('mp-stapel');
  ok(await part('sicher').count() === 6 && await part('pruefen').count() === 1 && await part('niemand').count() === 2, 'Sechs passen, eines ist zu prüfen, zwei gehören noch niemandem'); ok(await p.getByText('Nicht lesbar: kaputt.png').count() === 1, 'Eine kaputte Datei hält den Rest nicht auf');
  ok(await p.getByRole('button', { name: '5 Bilder übernehmen' }).isVisible(), 'Von zwei Bildern für Hedda ist nur eines gewählt'); ok(await card('snirk.png').getByText('Auch für Snirk').count() === 1, 'Snirk steht zweimal in der Kampagne und bekommt es für beide');
  await use('Hedda_Eulenfeder_00001_').click(); ok(await use('Hedda_Eulenfeder_00001_').locator('input').isChecked() && !(await use('Hedda_Eulenfeder_00002_').locator('input').isChecked()), 'Das andere Bild wählen legt das erste zur Seite');

  // ---- doubts and somebody new
  await card('roter_drache').locator('.mp-wahl button').first().click(); await card('meister_holger').getByRole('button', { name: 'Neue Person' }).click(); ok(await card('meister_holger').getByRole('textbox').inputValue() === 'Meister Holger', 'Der Dateiname wird zum Namen der neuen Person');
  await card('ComfyUI_00001_').getByRole('button', { name: 'Figur suchen' }).click(); await p.keyboard.type('Rankenhirte'); await p.locator('.mp-suche .eintrag', { hasText: 'Rankenhirte' }).first().click(); await card('ComfyUI_00001_').locator('.mp-wer', { hasText: 'Rankenhirte' }).waitFor(); ok(await use('ComfyUI_00001_').locator('input').isChecked(), 'Von Hand gesucht ist gleich ausgewählt');
  await card('kaempferin').getByRole('button', { name: /Ausschnitt ändern/ }).click(); await p.locator('.zuschnitt img').waitFor(); await p.getByLabel('Bildausschnitt').focus(); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowDown'); await t.shot('mp-ausschnitt'); await p.getByRole('button', { name: 'So passt es' }).click();
  await t.shot('mp-bereit');

  // ---- leaving the page loses nothing, then everything at once
  await p.evaluate(() => { location.hash = '#/m/personen'; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/m/medien/portraits'; }); await p.getByRole('button', { name: '8 Bilder übernehmen' }).click(); await p.locator('.mp-ergebnis').waitFor({ timeout: 20000 }); await p.waitForTimeout(300); await t.shot('mp-fertig');
  ok(/8 Bilder übernommen/.test(await p.locator('.mp-ergebnis').textContent()) && /9 Figuren/.test(await p.locator('.mp-ergebnis').textContent()) && /eine neue Person/i.test(await p.locator('.mp-ergebnis').textContent()), 'Acht Bilder für neun Figuren, eine davon neu');
  const snirk = await see('Snirk'), held = (await see('Kämpferin')).find((e) => e.kind === 'character'), holger = (await see('Meister Holger'))[0]; ok(snirk.length === 2 && snirk.every((e) => e.face && e.face === snirk[0].face), 'Person und Bestie Snirk tragen dasselbe Gesicht'); ok(!!held?.face && held.cut.y > 0.3, 'Der verschobene Ausschnitt gilt'); ok(holger?.kind === 'npc' && !!holger.face, 'Meister Holger ist als Person da'); ok((await see('Wolf')).some((e) => e.face) && (await see('Rankenhirte'))[0].face, 'Wolf und Rankenhirte auch');
  ok(await p.locator('.mp-karte').count() === 1 && await card('Hedda_Eulenfeder_00002_').getByText('Hat schon ein eigenes Bild').count() === 1, 'Das zweite Bild für Hedda liegt noch da');

  // ---- take it back, pile returns
  await p.getByRole('button', { name: 'Alles rückgängig' }).click(); await p.locator('.mp-karte').nth(8).waitFor(); const back = await see('Snirk'); ok(JSON.stringify(back) === JSON.stringify(before.map((e) => ({ ...e, face: null, cut: null }))) || back.every((e, i) => e.image === before[i].image && !e.face), 'Rückgängig holt die alten Bilder'); ok((await see('Hedda Eulenfeder'))[0].image === hedda0.image && (await see('Meister Holger')).length === 0, 'und die neue Person verschwindet wieder');
  await p.getByRole('button', { name: /Bilder übernehmen/ }).click(); await p.locator('.mp-ergebnis').waitFor({ timeout: 20000 });

  // ---- existing pictures are safe until chosen
  await p.getByRole('button', { name: 'Leeren' }).click(); await p.getByRole('button', { name: 'Stapel leeren?' }).click(); await p.locator('.mp-ablage').waitFor(); await lot([await pic('snirk_neu.png', 300)]); await card('snirk_neu').waitFor(); ok(!(await use('snirk_neu').locator('input').isChecked()) && await p.getByRole('button', { name: 'Nichts ausgewählt' }).isDisabled(), 'Wer schon ein eigenes Bild hat, behält es, bis Du es sagst');

  // ---- a folder dropped on the page
  await p.evaluate((d) => { const f = new File([new Uint8Array(d)], 'gerda.png', { type: 'image/png' }), dt = new DataTransfer(); dt.items.add(f); document.querySelector('.mp-seite').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, [...await png(70)]); await card('gerda.png').waitFor(); ok(await p.locator('.mp-karte').count() === 2, 'Ablegen auf der Seite geht auch');
  await p.setViewportSize({ width: 400, height: 860 }); await p.waitForTimeout(400); await t.shot('mp-klein'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Bei 400 px ragt nichts hinaus');
  ok(!t.errors.length, `keine Fehler ${t.errors.slice(0, 2).join(' | ')}`); await t.close();
};
