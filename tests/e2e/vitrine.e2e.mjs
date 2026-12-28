// Showcase of the 3D table: turntable, picture, STL for the printer, models of one's own.
export default async ({ open, ok }) => {
  const t = await open('#/m/einstellungen'), { page } = t; page.setDefaultTimeout(12000);
  await page.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); });
  await page.evaluate(() => { location.hash = '#/m/tisch3d'; }); await page.waitForSelector('.t3-buehne[data-fertig]', { timeout: 30000 }); await page.waitForTimeout(500); await t.shot('vitrine-1-vitrine');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'STL für den 3D-Drucker' }).click()]); const { statSync, readFileSync } = await import('node:fs'), path = await file.path(), buf = readFileSync(path); ok(statSync(path).size > 100000 && buf.readUInt32LE(80) * 50 + 84 === buf.length, 'die STL-Datei ist vollständig');
  // a model of one's own: the file that was just saved
  await page.setInputFiles('.t3-taten input[type=file]', { name: 'Probe.stl', mimeType: 'model/stl', buffer: buf }); ok(await page.getByRole('button', { name: 'Modell abnehmen' }).waitFor({ timeout: 15000 }).then(() => true, () => false), 'eigenes Modell zugeordnet'); await page.waitForTimeout(900); await t.shot('vitrine-2-modell');
  await page.setInputFiles('.t3-taten input[type=file]', { name: 'kaputt.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('kein Modell') }); ok(await page.getByText('lässt sich nicht als Körper lesen').waitFor({ timeout: 8000 }).then(() => true, () => false), 'eine kaputte Datei wird erklärt');
  ok(t.errors.length === 0, `keine Fehler in der Konsole ${t.errors.slice(0, 3).join(' | ')}`); await t.close();
};
