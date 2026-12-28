// Map editor: generate, open on the table, draw by hand, undo, save, world map, phone.
export default async ({ open, ok }) => {
  const t = await open('#/m/karteneditor'), { page } = t;
  await page.waitForFunction(() => document.querySelectorAll('.ke-tafel[data-bereit]').length === 7, null, { timeout: 60_000 });
  ok(true, 'Startseite zeigt sieben fertig gezeichnete Karten'); await t.shot('start');

  // generator: same number, same picture
  await page.locator('.ke-dungeon').click(); await page.locator('.ke-schau canvas').waitFor();
  const pic = () => page.waitForTimeout(700).then(() => page.locator('.ke-schau canvas').evaluate((c) => c.toDataURL('image/webp', 0.3)));
  const zahl = page.getByLabel('Zahl der Karte'), fill = async (n) => { await zahl.fill(String(n)); await zahl.press('Enter'); };
  await fill(4711); const a = await pic(); await fill(99); const b = await pic(); await fill(4711); const c = await pic();
  ok(a !== b && a === c, 'Gleiche Zahl gibt die gleiche Karte');
  await page.evaluate(async () => { const { createEntity, db } = await import('/src/core/db.ts'); if (!(await db.entities.where('kind').equals('monster').count())) await createEntity('monster', { name: 'Prüfling', data: { cr: 1, hp: 20 } }); });
  await page.getByRole('button', { name: 'Auf den Spieltisch' }).click();
  await page.waitForURL(/#\/m\/spieltisch\//, { timeout: 30_000 }); await page.locator('.st-tisch canvas').first().waitFor(); await page.waitForTimeout(1500); await t.shot('am-tisch');
  const id = page.url().split('/').pop().split('?')[0];
  const read = (i) => page.evaluate(async (x) => { const { db } = await import('/src/core/db.ts'); const e = await db.entities.get(x), s = e.data.background?.assetId && (await db.assets.get(e.data.background.assetId)); return { ...e.data, name: e.name, px: s ? [s.w, s.h] : null, bild: e.data.background?.assetId }; }, i);
  const m = await read(id);
  ok(m.px?.[0] === m.w * m.cell && m.px[0] <= 4096, `Kartenbild gebacken (${m.px})`);
  ok(m.walls.some((w) => w.kind === 'tuer') && m.lights.length > 3, 'Wände, Türen und Lichter sind echt');
  ok(m.tokens.length > 0 && m.tokens.every((x) => x.hidden), `${m.tokens.length} Gegner stehen versteckt`);
  const seen = await page.evaluate(async (x) => { const { db } = await import('/src/core/db.ts'), { forPlayers } = await import('/src/core/visibility.ts'); return JSON.stringify(forPlayers(await db.entities.get(x))); }, id);
  ok(!seen.includes('"falle"') && !seen.includes('geheimtuer') && !seen.includes('"editor"'), 'Fallen, Geheimtüren und Ebenen gehen nicht an Spielende');

  // draw by hand
  await page.goto(page.url().replace(/#.*/, '#/m/karteneditor')); await page.getByRole('button', { name: 'Leere Karte' }).click(); await page.waitForURL(/karteneditor\/.{6,}/); const own = page.url().split('/').pop();
  await page.locator('.ke-flaeche canvas').waitFor(); await page.waitForTimeout(700);
  const box = await page.locator('.ke-flaeche').boundingBox(), k = Math.min((box.width - 24) / 30, (box.height - 24) / 20), at = (x, y) => [box.x + box.width / 2 + (x - 15) * k, box.y + box.height / 2 + (y - 10) * k];
  const drag = async (...pts) => { await page.mouse.move(...at(...pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...at(...p), { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(120); };
  const tap = async (x, y) => { await page.mouse.click(...at(x, y)); await page.waitForTimeout(100); };
  await page.keyboard.press('r'); await drag([3, 3], [11, 9]); await drag([19, 3], [27, 10]);
  await page.keyboard.press('g'); await drag([10.5, 6.5], [19.5, 6.5]);
  await page.keyboard.press('t'); await tap(7.4, 3); await page.getByRole('button', { name: /^Geheimtür/ }).click(); await tap(22.4, 10);
  await page.keyboard.press('b'); await drag([6, 14], [12, 16], [18, 14]); await page.getByRole('button', { name: 'Wasser', exact: true }).click(); await drag([11, 15.6], [12.5, 15.6]);
  await page.keyboard.press('o'); await page.getByRole('button', { name: 'Kamin' }).click(); await tap(23, 3.6); await page.getByRole('button', { name: 'Runder Tisch' }).click(); await tap(7, 6);
  await page.keyboard.press('x'); await page.getByLabel('Text', { exact: true }).fill('Alte Wache'); await page.waitForTimeout(150); await tap(7, 11);
  await page.keyboard.press('m'); await page.getByLabel('Art der Marke').selectOption('falle'); await tap(15, 6.5); await t.shot('editor');
  await page.getByText('Gesichert', { exact: true }).waitFor({ timeout: 25_000 });
  const n = await read(own);
  ok(n.walls.filter((w) => w.kind === 'tuer').length === 1 && n.walls.filter((w) => w.kind === 'geheimtuer').length === 1, 'Tür und Geheimtür sitzen in der Wand');
  ok(!n.walls.some((w) => w.kind === 'wand' && w.a[0] === 11 && w.b[0] === 11 && Math.min(w.a[1], w.b[1]) < 6.5 && Math.max(w.a[1], w.b[1]) > 6.5), 'Der Gang öffnet die Raumwand');
  ok(n.walls.some((w) => w.id.startsWith('fels-')) && n.zones.some((z) => z.type === 'wasser'), 'Gemalte Höhle hat Wände, Wasser ist eine Zone');
  ok(n.lights.length === 1 && n.objects.some((o) => o.type === 'falle' && o.hidden), 'Kamin leuchtet, Falle ist versteckt'); ok(!!n.bild, 'Das Bild ist gemalt'); ok(n.editor.labels[0]?.text === 'Alte Wache', 'Die Schrift steht auf der Karte');
  // select, delete, undo, redo
  await page.keyboard.press('Escape'); await page.keyboard.press('v'); await tap(7, 6); await page.getByRole('heading', { name: 'Runder Tisch' }).waitFor(); await page.keyboard.press('Delete');
  const stamps = () => page.waitForTimeout(1100).then(() => read(own)).then((d) => d.editor.stamps.length); ok((await stamps()) === 1, 'Entf entfernt das Objekt');
  await page.keyboard.press('Control+z'); ok((await stamps()) === 2, 'Strg Z holt es zurück'); await page.keyboard.press('Control+Shift+z'); ok((await stamps()) === 1, 'Wiederholen geht');
  // layers and grid
  await page.getByRole('tab', { name: 'Ebenen' }).click(); await page.getByRole('button', { name: 'Objekte sperren' }).click(); await page.getByRole('tab', { name: 'Karte' }).click(); await page.getByRole('button', { name: 'Hexfelder' }).click(); await page.waitForTimeout(900);
  const l = await read(own); ok(l.grid.type === 'hex' && l.editor.layers.objekte.locked, 'Hexfelder und Ebenensperre');
  await page.getByRole('button', { name: /Am Spieltisch öffnen/ }).click(); await page.waitForURL(/spieltisch/, { timeout: 25_000 }); ok(true, 'Öffnet am Spieltisch');

  // phone
  const p = await open('#/m/karteneditor', { width: 400, height: 800, touch: true }); await p.page.waitForFunction(() => document.querySelectorAll('.ke-tafel[data-bereit]').length === 7, null, { timeout: 60_000 }); await p.shot('start-400');
  await p.page.locator('.ke-welt').click(); await p.page.waitForTimeout(1500); await p.shot('gen-400'); await p.page.getByRole('button', { name: 'Im Editor ausarbeiten' }).click(); await p.page.waitForURL(/karteneditor\/[^/]{6,}$/, { timeout: 30_000 }); await p.page.waitForTimeout(1500);
  await p.page.getByRole('button', { name: /^Objekte/ }).click(); await p.page.getByRole('button', { name: 'Einstellungen zeigen' }).click(); await p.page.waitForTimeout(600); await p.shot('editor-400');
  ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= 400), 'Nichts ragt am Handy hinaus');
};
