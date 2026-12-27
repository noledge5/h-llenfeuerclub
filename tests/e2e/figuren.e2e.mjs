// Vitrine, gestalten, speichern, zuweisen, auf die Karte stellen, drucken. Mit der Beispielkampagne.
export default async function ({ open, ok }) {
  const t = await open('#/'), p = t.page;
  await p.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'), { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); });
  const read = (fn, a) => p.evaluate(async ([src, x]) => { const { db } = await import('/src/core/db.ts'); return new Function('db', 'x', `return (${src})(db, x)`)(db, x); }, [fn.toString(), a]);
  await p.goto(p.url().replace(/#.*/, '#/m/figuren')); await p.getByRole('heading', { name: 'Mit einer Vorlage beginnen' }).waitFor();
  ok((await p.locator('.fg-vorlagen .figur').count()) === 23, '23 Vorlagen sind gezeichnet');
  await t.shot('1-vitrine-leer');
  await p.locator('.fg-vorlagen button', { hasText: 'Kämpfer' }).click(); await p.locator('.fg-editor').waitFor();
  await p.getByLabel('Name der Figur').fill('Prüfstein'); await p.getByLabel('Name der Figur').press('Enter');
  await p.waitForTimeout(300); await t.shot('2-werkbank');
  const id = p.url().split('/').pop();
  await p.locator('.fg-bildwahl', { hasText: 'Zwerg' }).click();
  await p.getByRole('button', { name: 'Hände' }).click(); await p.locator('.fg-bildwahl', { hasText: /^Axt$/ }).click(); await t.shot('3-haende');
  await p.getByRole('button', { name: 'Haare' }).click(); await p.waitForTimeout(300); await t.shot('4-haare');
  await p.getByRole('button', { name: 'Angriff' }).click();
  await p.waitForTimeout(3200);
  let f = await read(async (db, x) => (await db.entities.get(x)), id);
  ok(f.name === 'Prüfstein' && f.data.design.rechts === 'axt' && f.data.design.spezies === 'zwerg' && f.data.design.pose === 'angriff', 'Gestaltung ist gespeichert');
  const pic = await read(async (db, x) => { const f = await db.entities.get(x), a = await db.assets.get(f.data.tokenAsset), b = await db.assets.get(f.data.portraitAsset); return [a.w, a.h, a.type, b.w, b.h, a.size > 5000]; }, id);
  ok(JSON.stringify(pic) === '[512,512,"image/webp",768,1024,true]', `Token und Porträt gemalt: ${pic}`);
  await p.getByRole('button', { name: 'Rückgängig' }).first().click(); ok((await p.getByRole('button', { name: 'Stand', exact: true }).getAttribute('aria-pressed')) === 'true', 'Rückgängig stellt die Pose zurück');
  // held fast parts survive the big roll
  await p.getByRole('button', { name: 'Hände' }).click(); await p.getByRole('button', { name: 'Festhalten' }).click(); await p.getByRole('button', { name: 'Neu würfeln' }).click();
  ok((await p.locator('.fg-bildwahl', { hasText: /^Axt$/ }).getAttribute('aria-pressed')) === 'true', 'Festgehaltenes bleibt beim Würfeln'); await p.waitForTimeout(500); await t.shot('5-gewuerfelt');
  // give it to a character
  await p.getByRole('button', { name: 'Verwenden' }).click(); await p.getByPlaceholder('Name suchen').fill('Thora'); await p.locator('.dialog .eintrag', { hasText: 'Thora' }).first().click(); await p.getByRole('button', { name: 'Figur zuweisen' }).click(); await p.getByText('Benutzt von').waitFor();
  await t.shot('6-verwenden');
  await p.getByRole('button', { name: 'Ausrüstung vom Bogen' }).click().catch(() => {}); await p.waitForTimeout(2800);
  const thora = await read(async (db, x) => { const e = await db.entities.get('bsp-held-thora'), f = await db.entities.get(x); return e.data.figureId === f.id && e.image === f.data.portraitAsset; }, id);
  ok(thora, 'Thora hat Figur und Porträt, auch nach einer Änderung');
  // on a map
  const mapId = await p.evaluate(async () => { const { createEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); return (await createEntity('map', { name: 'Prüfkarte', campaignId: useApp.getState().campaignId, data: { background: { color: '#4b4458' } } })).id; });
  await p.locator('.dialog').getByRole('button', { name: 'Ändern' }).click().catch(() => {}); await p.getByPlaceholder('Karte suchen').fill('Prüfkarte'); await p.locator('.dialog .eintrag', { hasText: 'Prüfkarte' }).click(); await p.getByRole('button', { name: 'Als Token auf die Karte' }).click(); await p.waitForTimeout(700);
  const tok = await read(async (db, [m, x]) => { const k = (await db.entities.get(m)).data.tokens[0], f = await db.entities.get(x); return !!k && k.figureId === x && k.image === f.data.tokenAsset && k.entityId === 'bsp-held-thora' && k.side === 'held' && k.name.startsWith('Thora'); }, [mapId, id]);
  ok(tok, 'Token steht mit Bild und Charakter auf der Karte');
  await p.goto(p.url().replace(/#.*/, `#/m/spieltisch/${mapId}`)); await p.waitForTimeout(1500); await t.shot('7-spieltisch');
  // own picture: left half red, right half blue; dragged so that the token shows only blue
  await p.goto(p.url().replace(/#.*/, '#/m/figuren')); await p.getByRole('heading', { name: 'Mit einer Vorlage beginnen' }).waitFor();
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#d02020'; g.fillRect(0, 0, 400, 400); g.fillStyle = '#2040d0'; g.fillRect(400, 0, 400, 400); return c.toDataURL('image/png').split(',')[1]; });
  await p.getByLabel('Eigenes Bild als Token').setInputFiles({ name: 'Bild.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.locator('.fg-zuschnitt img').waitFor(); await p.waitForTimeout(400);
  const c = await p.locator('.fg-zuschnitt').boundingBox(); await p.mouse.move(c.x + c.width * 0.8, c.y + c.height / 2); await p.mouse.down(); await p.mouse.move(c.x + 5, c.y + c.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(3000); await t.shot('12-eigenes-bild');
  const px = await p.evaluate(async (x) => { const { db } = await import('/src/core/db.ts'); const f = await db.entities.get(x), b = await createImageBitmap((await db.assets.get(f.data.tokenAsset)).blob), k = new OffscreenCanvas(512, 512), g = k.getContext('2d'); g.drawImage(b, 0, 0); return [g.getImageData(90, 256, 1, 1).data, g.getImageData(420, 256, 1, 1).data, g.getImageData(3, 3, 1, 1).data].map((d) => [...d]); }, p.url().split('/').pop());
  ok(px[0][2] > 150 && px[0][0] < 90 && px[1][2] > 150 && px[2][3] === 0, `Eigenes Bild: Ausschnitt und runder Rand stimmen (${JSON.stringify(px)})`);
  // paper miniatures
  await p.goto(p.url().replace(/#.*/, '#/m/figuren')); await p.getByRole('button', { name: 'Zufällige Figur' }).click(); await p.locator('.fg-editor').waitFor(); await p.waitForTimeout(2600); await p.goto(p.url().replace(/#.*/, '#/m/figuren')); await p.locator('.fg-bretter .fg-stueck').nth(1).waitFor(); await t.shot('8-vitrine');
  await p.getByRole('button', { name: 'Papierminiaturen' }).click(); await p.getByLabel('Anzahl Prüfstein erhöhen').click(); await p.waitForTimeout(400); await t.shot('9-druck');
  await p.emulateMedia({ media: 'print' }); await p.waitForTimeout(300);
  const mini = await p.locator('.fg-lasche').first().evaluate((e) => [Math.round((e.getBoundingClientRect().width / 96) * 25.4), document.querySelectorAll('.fg-mini').length, getComputedStyle(document.querySelector('#root')).display]);
  ok(JSON.stringify(mini) === '[25,4,"none"]', `Druckbogen: Fuß 25 mm, vier Streifen (${mini})`); await t.shot('10-bogen'); await p.emulateMedia({ media: 'screen' });
  const h = await open('#/m/figuren', { width: 400, height: 800 });
  await h.page.locator('.fg-vorlagen button', { hasText: 'Barde' }).click(); await h.page.locator('.fg-editor').waitFor(); await h.page.waitForTimeout(500); await h.shot('11-handy'); await h.page.locator('.fg-gruppen').evaluate((e) => e.scrollIntoView()); await h.page.waitForTimeout(300); await h.shot('13-handy-pult');
  ok(await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Handy: nichts ragt heraus');
}
