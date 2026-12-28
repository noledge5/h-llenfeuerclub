/** Start screen: the films play, the choice stays, calm devices see a still picture. */
export default async ({ open, ok }) => {
  const t = await open('#/'), p = t.page, playing = () => p.waitForFunction(() => { const v = document.querySelector('.kulisse video.da'); return v && !v.paused && v.currentTime > 0.2; });
  await playing(); ok((await p.locator('.kulisse').getAttribute('class')).includes('burg'), 'die Burg läuft als Film'); await p.waitForTimeout(1200); await t.shot('start-burg');
  ok(await p.locator('.tor').count() === 6 && await p.locator('.held-text h1').isVisible(), 'Titel und sechs Tore stehen davor');
  const waehle = async (n) => { await p.getByLabel('Hintergrund wählen').click(); await p.getByRole('button', { name: n }).click(); };
  await waehle(/Taverne bei Regen/); await p.locator('.kulisse.taverne').waitFor(); await playing(); await p.waitForTimeout(1200); await t.shot('start-taverne'); ok(true, 'die Taverne auch');
  ok(await p.evaluate(() => { const v = document.querySelector('.kulisse video'); return v.loop && v.muted && v.duration > 5 && v.duration < 8; }), 'als stumme Schleife');
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForFunction(() => document.querySelector('.kulisse video').paused); ok(true, 'hält an, wenn man wegscrollt'); await p.evaluate(() => scrollTo(0, 0)); await playing();
  await p.reload(); await p.locator('.kulisse.taverne').waitFor(); ok(true, 'die Wahl bleibt');
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.waitForFunction(() => !document.querySelector('.kulisse video')); ok(await p.locator('.kulisse img').evaluate((i) => i.naturalWidth === 1280), 'bei weniger Bewegung steht das Bild still'); await p.emulateMedia({ reducedMotion: null });
  await p.evaluate(() => { document.documentElement.dataset.theme = 'pergament'; }); await playing(); await p.waitForTimeout(900); await t.shot('start-hell'); await p.evaluate(() => { document.documentElement.dataset.theme = 'nacht'; });
  await p.setViewportSize({ width: 400, height: 820 }); await waehle(/Burg im Höllenfeuer/); await playing(); await p.waitForTimeout(1200); await p.mouse.move(5, 5); await t.shot('start-handy'); ok(new Set(await p.locator('.tor-stein').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)))).size === 2, 'auf dem Handy stehen die Tore in zwei geraden Reihen'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '400 px ohne Querrollen');
  await waehle(/Gemalte Zitadelle/); await p.locator('.panorama.da').waitFor(); ok(await p.locator('.kulisse').count() === 0, 'die gemalte Zitadelle gibt es weiter');
  await p.evaluate(() => { location.hash = '#/m/einstellungen/aussehen'; }); await p.getByLabel('Hintergrund', { exact: true }).selectOption({ label: 'Burg im Höllenfeuer' }); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = '#/'; }); await p.locator('.kulisse.burg').waitFor(); ok(true, 'auch in den Einstellungen wählbar'); await t.close();
};
