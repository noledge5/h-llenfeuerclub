// The table in space on the beamer: its own window, nothing hidden, follows the crop of the game master.
export default async ({ open, ok }) => {
  const t = await open('#/m/einstellungen'), { page } = t; page.setDefaultTimeout(20000);
  await page.evaluate(async () => { const { createExampleMap } = await import('/src/modules/spieltisch/beispiel.ts'); const m = await createExampleMap(null); location.hash = `#/m/spieltisch/${m.id}`; });
  await page.waitForFunction(() => window.__tisch?.map); await page.getByRole('button', { name: '3D-Ansicht (3)' }).click(); await page.waitForFunction(() => window.__raum?.stats.triangles > 100);
  await page.getByRole('button', { name: 'Auf Beamer zeigen' }).click(); await page.getByRole('button', { name: 'Ausschnitt zeigen' }).waitFor();
  // two windows draw by software here: the crop is chosen first, then the table of the game master rests
  await page.evaluate(() => { window.__raum.look(17, 15, 12); }); await page.waitForFunction(() => !window.__raum.stats.flying); const b = await t.ctx.newPage(), errors = []; b.on('pageerror', (e) => errors.push(String(e))); await b.goto(`${page.url().split('#')[0]}#/spieler`);
  ok(await b.waitForFunction(() => window.__raum?.stats.triangles > 100, null, { timeout: 20000 }).then(() => true, () => false), 'der Beamer zeigt den Raum');
  const wide = await b.evaluate(() => window.__raum.view().zoom);
  await page.getByRole('button', { name: 'Ausschnitt zeigen' }).click();
  ok(await b.waitForFunction((w) => { const v = window.__raum.view(); return Math.abs(v.x - 17) < 0.6 && v.zoom < w - 3; }, wide, { timeout: 15000 }).then(() => true, () => false), 'der Beamer folgt dem Ausschnitt');
  const m = await b.evaluate(() => { const m = window.__tisch.map; return { names: m.tokens.map((k) => k.name), hidden: m.tokens.some((k) => k.hidden), trap: m.objects.some((o) => o.type === 'falle'), secret: m.walls.some((w) => w.kind === 'geheimtuer'), figures: window.__raum.stats.ids.length }; });
  ok(!m.names.includes('Skelett 4') && !m.hidden && !m.trap && !m.secret && m.figures <= m.names.length, 'auch dort steht nichts Verstecktes');
  await page.evaluate(() => { location.hash = '#/m/einstellungen'; }); ok(await b.waitForFunction(() => { const s = window.__raum.stats; return s.figures > 0 && s.cast === s.figures; }, null, { timeout: 45000 }).then(() => true, () => false), 'alle Figuren sind gegossen');
  await b.waitForTimeout(400); await b.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/beamer3d.png` });
  ok(errors.length === 0, `keine Fehler am Beamer ${errors.join(' ')}`); await t.close();
};
