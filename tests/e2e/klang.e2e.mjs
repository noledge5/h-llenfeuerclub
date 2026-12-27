// Main path: mood, layers, effects, own file, fight music, mini player. The meters prove that sound really comes out.
const wav = (sec) => { const n = 24000 * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 10) * 9000, 44 + i * 2); return b; };
export default async ({ open, ok }) => {
  const t = await open('#/m/klang'), { page } = t;
  // the running instance of a module (Vite adds ?t=… after an edit)
  await page.evaluate(() => { window.kl = (path) => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(path)).at(-1) ?? path; performance.setResourceTimingBufferSize(5000); });
  const probe = (ms = 0) => page.evaluate(async (ms) => { const e = await import(window.kl('/src/modules/klang/engine.ts')); let rms = 0, peak = 0, p; const end = performance.now() + ms; do { p = e.probe(); rms = Math.max(rms, p.rms); peak = Math.max(peak, p.peak); await new Promise((r) => setTimeout(r, 40)); } while (performance.now() < end); return { ...p, rms, peak, music: e.useKlang.getState().music?.id ?? null, layers: e.useKlang.getState().layers.map((l) => l.id) }; }, ms);
  const bus = (type, payload) => page.evaluate(async ([type, payload]) => { (await import(window.kl('/src/core/bus.ts'))).emit(type, payload); }, [type, payload]);
  await page.locator('.kl-platte', { hasText: 'Volle Taverne' }).click(); await page.waitForTimeout(3500);
  let p = await probe(2500); ok(p.music === 'dorf' && p.layers.length === 2, 'Szene setzt Musik und zwei Umgebungen'); ok(p.rms > 0.01, `Ton kommt heraus (${p.rms.toFixed(3)})`); ok(p.peak < 0.9, `nichts übersteuert (${p.peak.toFixed(2)})`);
  await t.shot('klang-pult');
  await page.getByRole('button', { name: /^Reise:/ }).click(); await page.waitForTimeout(700); ok((await probe()).decks === 2, 'zwei Stücke in der Überblendung');
  await page.waitForTimeout(3300); p = await probe(1500); ok(p.decks === 1 && p.rms > 0.01, 'danach spielt nur noch das neue');
  await bus('combat.started', { combatId: 'x' }); await page.waitForTimeout(600); ok((await probe()).music === 'kampf', 'Kampf wechselt die Musik');
  await bus('combat.ended', { combatId: 'x', rounds: 3, victory: true }); await page.waitForTimeout(600); ok((await probe()).music === 'reise', 'nach dem Kampf kommt das alte Stück zurück');
  await page.getByRole('slider', { name: 'Meer, Lautstärke' }).fill('0.5'); ok((await probe()).layers.includes('meer'), 'Kolben schaltet eine Umgebung dazu');
  await page.getByRole('button', { name: 'Stimmung speichern' }).click(); await page.waitForTimeout(400); ok(await page.locator('.kl-eigene-szenen button').count() === 1, 'Stimmung ist gespeichert');
  await page.getByRole('button', { name: 'Alles aus' }).click(); await page.waitForTimeout(3800); p = await probe(); ok(p.decks === 0 && p.layers.length === 0 && p.rms < 0.001, 'Alles aus ist still');
  await page.keyboard.press('5'); p = await probe(1200); ok(p.rms > 0.02 && p.peak < 0.9, `Taste 5 spielt den Feuerball (${p.peak.toFixed(2)})`);
  await page.locator('.kl-eigene-szenen button').click(); await page.waitForTimeout(500); p = await probe(); ok(p.music === 'reise' && p.layers.includes('meer'), 'gespeicherte Stimmung spielt wieder');
  await page.getByRole('tab', { name: 'Eigene Klänge' }).click(); await page.locator('input[type=file]').first().setInputFiles([{ name: 'Boss Theme.wav', mimeType: 'audio/wav', buffer: wav(14) }, { name: 'Schwerthieb.wav', mimeType: 'audio/wav', buffer: wav(1) }]);
  await page.waitForTimeout(900); ok(await page.locator('.kl-datei').count() === 2, 'zwei eigene Dateien'); ok((await page.locator('.kl-datei select').evaluateAll((l) => l.map((x) => x.value))).join().includes('musik') , 'Art nach Name und Länge');
  await page.getByRole('button', { name: 'Boss Theme anhören' }).click(); await page.waitForTimeout(3600); p = await probe(400); ok(p.decks === 1 && p.rms > 0.05, 'eigene Musik spielt'); await t.shot('klang-eigene');
  await page.getByRole('tab', { name: 'Playlists' }).click(); await page.getByRole('button', { name: 'Playlist anlegen' }).click(); await page.waitForTimeout(400);
  await page.getByLabel('Stück wählen').selectOption('eingebaut:ruhe'); await page.getByRole('button', { name: 'Anhängen' }).click(); await page.waitForTimeout(300); await page.getByLabel('Stück wählen').selectOption({ label: 'Boss Theme' }); await page.getByRole('button', { name: 'Anhängen' }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Abspielen' }).click(); await page.waitForTimeout(600); await page.getByRole('button', { name: 'Nächstes Stück' }).click(); await page.waitForTimeout(600); ok(await page.evaluate(async () => (await import(window.kl('/src/modules/klang/engine.ts'))).useKlang.getState().music.detail) === 'Boss Theme', 'Playlist springt weiter'); await t.shot('klang-playlist');
  await page.getByRole('tab', { name: 'Automatik' }).click(); await page.waitForTimeout(300); await t.shot('klang-automatik');
  await page.getByText('Kampfmusik').click(); await bus('combat.started', { combatId: 'y' }); await page.waitForTimeout(400); ok((await probe()).music !== 'kampf', 'abgeschaltete Kampfmusik bleibt aus');
  await page.evaluate(() => { location.hash = '#/m/wuerfel'; }); await page.locator('.kl-mini-name').click(); await page.waitForTimeout(300); await t.shot('klang-mini'); await page.getByRole('button', { name: 'Alles aus' }).click(); ok((await probe()).music === null, 'Mini-Spieler schaltet alles aus');
  await page.evaluate(() => { location.hash = '#/spieler'; }); await page.waitForTimeout(400); ok(await page.locator('.kl-mini').count() === 0, 'kein Mini-Spieler auf dem Spielerbildschirm');
  const m = await open('#/m/klang', { width: 400, height: 800 }); ok(await m.page.evaluate(() => document.documentElement.scrollWidth <= 400), 'Handybreite ohne Querlauf'); await m.shot('klang-handy'); await m.page.evaluate(() => document.querySelector('.kl-kolbenbrett').scrollIntoView()); await m.shot('klang-handy2');
};
