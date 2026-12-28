export default async ({ open, ok }) => {
  const t = await open('#/m/medien'), p = t.page;
  await p.getByText('Noch keine Dateien').waitFor({ timeout: 15000 }).catch(() => t.shot('start'));
  ok(await p.getByText('Noch keine Dateien').isVisible(), 'Leere Bibliothek sagt, was zu tun ist');
  // pictures drawn in the page: two of them look the same but have different sizes
  const make = (w, h, hue) => p.evaluate(async ([w, h, hue]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const f = g.createRadialGradient(w * .3, h * .4, 5, w * .5, h * .5, w * .7); f.addColorStop(0, `hsl(${hue} 70% 70%)`); f.addColorStop(1, `hsl(${hue + 60} 50% 12%)`); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#0008'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * (hue % 100) / 100, h * .4); g.lineTo(w, h); g.fill(); return c.toDataURL('image/png').split(',')[1]; }, [w, h, hue]);
  const pic = async (name, w, h, hue) => ({ name, mimeType: 'image/png', buffer: Buffer.from(await make(w, h, hue), 'base64') });
  const wav = Buffer.alloc(8044); wav.write('RIFF', 0); wav.writeUInt32LE(8036, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40);
  await p.locator('input[aria-label="Dateien wählen"]').setInputFiles([await pic('Höhle.png', 1400, 700, 30), await pic('Höhle klein.png', 700, 350, 30), await pic('Hexe.png', 500, 800, 280), await pic('Küste.png', 1200, 800, 170), { name: 'Glocke.wav', mimeType: 'audio/wav', buffer: wav }]);
  await p.waitForSelector('.md-zeile audio'); await p.waitForTimeout(600);
  ok(await p.locator('.md-bild').count() === 4, 'Vier Bilder und ein Klang sind da'); await t.shot('wand');
  await p.getByRole('button', { name: 'Doppelte suchen' }).click(); await p.waitForSelector('.md-zwilling');
  await p.getByRole('button', { name: 'Größte behalten' }).click(); await p.waitForTimeout(500);
  ok(await p.locator('.md-bild').count() === 3 && await p.locator('.md-bild', { hasText: /^Höhle$/ }).count() === 1, 'Doppeltes Bild ist zusammengelegt');

  await p.locator('.md-bild', { hasText: 'Höhle' }).click();
  await p.getByLabel('Ordner', { exact: true }).last().fill('Karten'); await p.keyboard.press('Enter');
  await p.getByLabel('Lizenz', { exact: true }).fill('Selbst gemacht'); await p.keyboard.press('Enter');
  await p.getByLabel('Person, Monster oder Charakter suchen').fill('Schreckenswolf'); await p.locator('.schublade .eintrag', { hasText: 'Schreckenswolf' }).first().click(); await p.waitForTimeout(700); ok(await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'), e = (await db.entities.where('kind').equals('monster').toArray()).find((x) => x.name === 'Schreckenswolf'); return !!e.data.face && e.image !== e.data.face; }), 'Als Porträt vergeben: ganzes Bild und Gesicht'); if (await p.locator('.schublade').count() === 0) await p.locator('.md-bild', { hasText: 'Höhle' }).click();
  await p.getByRole('button', { name: 'Als Karte' }).click(); await p.waitForTimeout(400); await t.shot('detail');
  ok(await p.locator('.md-ordner', { hasText: 'Karten' }).count() === 1, 'Ordner entsteht');
  await p.getByRole('button', { name: 'Karte anlegen' }).click(); await p.waitForTimeout(900);
  const map = await p.evaluate(async () => (await import('/src/core/db.ts')).db.entities.where('kind').equals('map').first());
  ok(map?.data.w === 20 && map.data.h === 10 && map.data.cell === 70, 'Karte hat das richtige Raster');
  await p.goto(`${p.url().split('#')[0]}#/m/medien/${map.image}`); await p.waitForTimeout(600);
  ok(await p.locator('.schublade').getByText('Wird benutzt in').isVisible() && await p.locator('.schublade .verweis').count() > 0, 'Verwendung wird gezeigt');
  await p.getByRole('button', { name: 'Löschen', exact: true }).click();
  ok(await p.getByText('Fehlt dann in einem Eintrag').isVisible(), 'Löschen warnt vor der Lücke');

  await p.goto(`${p.url().split('#')[0]}#/m/medien/quellen`); await p.waitForTimeout(500); await t.shot('quellen');
  const text = await p.locator('.md-urkunde').innerText();
  ok(['SRD 5.1', 'SRD 5.2', 'game-icons.net', 'CC BY 3.0', 'Lucide', 'ISC', 'SIL Open Font License', 'Kevin MacLeod', 'freesound.org', 'Selbst gemacht'].every((x) => text.includes(x)), 'Quellen sind vollständig');
  await p.setViewportSize({ width: 400, height: 800 }); await p.goto(`${p.url().split('#')[0]}#/m/medien`); await p.waitForSelector('.md-bild img'); await p.waitForTimeout(400); await t.shot('klein');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 401), 'Passt auf 400 Pixel Breite');
};
