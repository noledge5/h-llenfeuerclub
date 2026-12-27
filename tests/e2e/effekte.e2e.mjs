// Effects: table layer (weather, area spell, damage number), editor with own copy.
export default async ({ open, ok }) => {
  const t = await open('#/m/effekte'), p = t.page;
  await p.waitForSelector('.fx-kachel');
  ok((await p.locator('.fx-kachel').count()) >= 29, 'mindestens 29 Effekte an der Wand');
  await p.waitForTimeout(1500); await t.shot('editor');
  await p.locator('.fx-wand').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('.fx-wand').scrollIntoView()); await p.waitForTimeout(2500); await t.shot('wand');
  await p.evaluate(() => scrollTo(0, 0));
  await p.getByRole('button', { name: 'Als eigenen Effekt kopieren' }).click();
  await p.waitForSelector('.fx-kopfdaten');
  const bar = p.locator('.fx-balken').nth(2); await bar.focus();
  const before = await bar.getAttribute('aria-valuenow'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  ok(Number(await bar.getAttribute('aria-valuenow')) > Number(before), 'Pfeiltaste verschiebt den Beginn');
  const box = await bar.boundingBox(); await p.mouse.move(box.x + 12, box.y + 10); await p.mouse.down(); await p.mouse.move(box.x + 92, box.y + 10, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok(Number(await bar.getAttribute('aria-valuenow')) > Number(before) + 100, 'Ziehen verschiebt den Beginn');
  const n = await p.locator('.fx-zeile').count(); await p.getByLabel('Schritt hinzufügen').selectOption('tornado'); await p.waitForTimeout(300);
  ok((await p.locator('.fx-zeile').count()) === n + 1, 'Schritt hinzugefügt');
  await t.shot('eigener');

  // a map with a hero and a foe, storm over it
  const map = await p.evaluate(async () => {
    const { createEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts');
    const tok = (id, x, side, more = {}) => ({ id, x, y: 5.5, size: 1, name: id, side, hp: 20, maxHp: 20, ...more });
    return (await createEntity('map', { name: 'Testarena', campaignId: useApp.getState().campaignId, data: { w: 20, h: 11, weather: 'gewitter', tokens: [tok('Held', 4.5, 'held'), tok('Oger', 13.5, 'gegner'), tok('Dieb', 9.5, 'gegner', { hidden: true })] } })).id;
  });
  await p.getByRole('button', { name: 'Am Spieltisch abspielen' }).click();
  await p.getByRole('button', { name: 'Zum Spieltisch' }).click();
  await p.waitForSelector('canvas.fx-ebene'); ok((await p.locator('canvas.fx-wetter').count()) === 1, 'Wetter liegt auf dem Tisch');
  const lit = (sel) => p.evaluate((s) => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 20) k++; return k; }, sel);
  await p.waitForTimeout(1700); ok((await lit('.fx-ebene')) > 200, 'der eigene Effekt spielt nach dem Wechsel'); ok((await lit('.fx-wetter')) > 200, 'Regen ist zu sehen');
  await p.waitForTimeout(4500); ok((await lit('.fx-ebene')) === 0, 'danach ist die Ebene leer');
  await p.evaluate(async (mapId) => { const { emit } = await import('/src/core/bus.ts'); emit('fx.play', { effect: 'feuer', size: 4, mapId, from: [4.5, 5.5], to: [13.5, 5.5] }); setTimeout(() => emit('creature.damaged', { tokenId: 'Oger', name: 'Oger', amount: 28, type: 'feuer', hp: 0, maxHp: 20, crit: true }), 600); }, map);
  await p.waitForTimeout(900); ok((await lit('.fx-ebene')) > 500, 'Flächenzauber „feuer“ explodiert'); await t.shot('tisch');
};
