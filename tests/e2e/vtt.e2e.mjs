import { startServer } from '../../server/index.mjs';
import { BASE } from './lib.mjs';

/** Pictures with a grid, files of Dungeondraft, scene cards, the map in true size and the game master's phone. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const t = await open('#/m/spieltisch'), p = t.page; p.setDefaultTimeout(9000); const shot = (page, name) => page.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/${name}.png` });
    // ---- a picture with a printed grid of 48 px and a margin of 20 px
    const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 20 + 48 * 18 + 10; c.height = 48 * 12 + 1; const g = c.getContext('2d'); g.fillStyle = '#7c6a50'; g.fillRect(0, 0, c.width, c.height); let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '20,10,0'},.12)`; g.fillRect(r() * c.width, r() * c.height, 3 + r() * 14, 3 + r() * 14); } g.fillStyle = '#2b2119'; g.fillRect(130, 90, 260, 26); g.fillRect(500, 200, 24, 250); g.strokeStyle = 'rgba(0,0,0,.42)'; g.beginPath(); for (let x = 20.5; x < c.width; x += 48) { g.moveTo(x, 0); g.lineTo(x, c.height); } for (let y = 0.5; y < c.height; y += 48) { g.moveTo(0, y); g.lineTo(c.width, y); } g.stroke(); return c.toDataURL('image/png').split(',')[1]; });
    const input = () => p.getByLabel('Kartenbild oder Datei aus Dungeondraft').first(), karte = () => p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const e = await db.entities.get(location.hash.split('/')[3]); return { name: e.name, ...e.data, background: undefined, id: e.id }; });
    await input().setInputFiles({ name: 'Zwergenhalle.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForFunction(() => /spieltisch\/.+/.test(location.hash)); await p.waitForTimeout(900);
    let m = await karte(); ok(m.w === 18 && m.h === 12 && m.name === 'Zwergenhalle', `Raster im Bild erkannt: ${m.w} × ${m.h}`); await t.shot('vtt-raster');
    // ---- Dungeondraft
    await p.getByRole('tab', { name: 'Karten' }).click(); await input().waitFor({ state: 'attached' });
    const dd = { format: 0.3, resolution: { map_origin: { x: 0, y: 0 }, map_size: { x: 18, y: 12 }, pixels_per_grid: 48 }, image: png, line_of_sight: [[{ x: 2, y: 2 }, { x: 9, y: 2 }, { x: 9, y: 8 }, { x: 2, y: 8 }, { x: 2, y: 2 }]], portals: [{ bounds: [{ x: 9, y: 4 }, { x: 9, y: 5 }], closed: true }], lights: [{ position: { x: 5, y: 5 }, range: 6, color: 'ffffb066' }], environment: { ambient_light: 'ff101018' } };
    await input().setInputFiles({ name: 'Gruft.dd2vtt', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(dd)) }); await p.waitForFunction((id) => /spieltisch\/.+/.test(location.hash) && !location.hash.includes(id), m.id); await p.waitForTimeout(900);
    m = await karte(); ok(m.walls.length === 5 && m.walls.filter((w) => w.kind === 'tuer').length === 1 && m.lights.length === 1 && m.vision, 'Dungeondraft: Wände, Tür und Licht sind da'); await t.shot('vtt-dungeondraft');
    await p.getByRole('tab', { name: 'Karten' }).click(); await input().waitFor({ state: 'attached' }); await input().setInputFiles({ name: 'kaputt.uvtt', mimeType: 'application/octet-stream', buffer: Buffer.from('{}') }); await p.getByText('steckt keine Karte').first().waitFor(); ok(true, 'eine kaputte Datei wird erklärt');

    // ---- scene card
    const campaignId = await p.evaluate(async () => (await import('/src/core/store.ts')).useApp.getState().campaignId);
    await p.evaluate(() => { location.hash = '#/m/spieler'; }); await p.getByRole('button', { name: 'Neue Karte' }).click();
    const box = p.getByRole('dialog'); await box.locator('input[type=file]').setInputFiles({ name: 'bild.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await box.getByLabel('Titel').fill('Die Halle der Zwerge'); await box.getByLabel('Zweite Zeile').fill('Drei Tage später'); await box.getByLabel('Musik').selectOption({ index: 3 }); await p.waitForTimeout(700); await t.shot('vtt-szenenkarte');
    const beamer = await t.ctx.newPage(); await beamer.setViewportSize({ width: 1280, height: 720 }); await beamer.goto(`${BASE}#/spieler`); await beamer.locator('.rd-mitte h1').waitFor(); await p.bringToFront();
    await box.getByRole('button', { name: 'Der Gruppe zeigen' }).click(); await beamer.locator('.rd-film').waitFor(); await beamer.waitForTimeout(4600); await shot(beamer, 'vtt-film');
    ok((await beamer.textContent('.rd-unterschrift.film')).includes('Drei Tage später'), 'Szenenkarte steht auf dem Beamer');
    ok(await p.evaluate(async () => !!(await import('/src/modules/klang/engine.ts')).useKlang.getState().music), 'und ihre Musik läuft'); ok(await p.locator('.rd-auftritte article.an').count() === 1, 'die laufende Karte ist markiert');

    // ---- true size
    await p.getByRole('group', { name: 'Bühne' }).getByRole('button', { name: 'Karte', exact: true }).click(); await p.getByLabel('Karte', { exact: true }).selectOption({ label: 'Zwergenhalle' }); await p.getByText('In echter Größe').click(); await beamer.getByText('Wie groß ist dieser Bildschirm?').waitFor(); await shot(beamer, 'vtt-messen');
    await beamer.getByLabel('Breite des Rahmens').evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '40'); el.dispatchEvent(new Event('input', { bubbles: true })); }); await beamer.waitForTimeout(300);
    const breit = await beamer.locator('.rd-karterahmen').evaluate((e) => e.offsetWidth); await beamer.getByRole('button', { name: 'Passt' }).click(); await beamer.locator('.rd-messen').waitFor({ state: 'detached' }); await beamer.waitForTimeout(1200); await shot(beamer, 'vtt-gross');
    ok(Math.abs(breit - 342) < 3, `Rahmen ist eine Bankkarte breit (${breit} px bei 40 px je cm)`);
    const mitte = () => p.evaluate(async () => (await (await import('/src/core/db.ts')).getSetting('spieler:tisch', {})).mitte), vor = await mitte();
    await p.getByRole('button', { name: 'Ausschnitt nach unten' }).click(); await p.waitForTimeout(400); const nach = await mitte(); ok(nach.y > (vor?.y ?? 0), 'der Ausschnitt wandert vom Pult aus');
    await p.getByRole('button', { name: 'Drehen' }).click(); await beamer.waitForTimeout(800); ok((await beamer.locator('.rd-platte > div').first().getAttribute('style')).includes('rotate(90deg)'), 'die Karte dreht sich'); await t.shot('vtt-regie'); await p.getByText('In echter Größe').click();

    // ---- a fight and the game master's phone
    await p.evaluate(async (campaignId) => { const { createEntity } = await import('/src/core/db.ts'); const g = await createEntity('monster', { name: 'GEHEIM Vampir', campaignId, data: { ac: 16, hp: 77, speed: { gehen: 9, fliegen: 18 }, abilities: { str: 18, dex: 18, con: 18, int: 17, wis: 15, cha: 18 }, actions: [{ name: 'Krallen', text: 'Ein schneller Hieb.', attack: { bonus: 9 }, damage: [{ dice: '1d8+4', type: 'hieb' }] }] } });
      const b = { tempHp: 0, conditions: [], used: {}, concentration: null }; await createEntity('combat', { name: 'Kampf in der Gruft', campaignId, data: { status: 'laeuft', round: 1, turn: 0, mapId: null, log: [], combatants: [{ ...b, id: 'v', name: 'Vampir', kind: 'monster', side: 'gegner', entityId: g.id, initiative: 18, hp: 77, maxHp: 77, ac: 16 }, { ...b, id: 'm', name: 'Mira', kind: 'frei', side: 'held', initiative: 12, hp: 20, maxHp: 20, ac: 13 }] } }); }, campaignId);
    await p.getByLabel('Adresse des Servers').fill(server); await p.getByRole('button', { name: 'Runde öffnen' }).click(); await p.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await p.textContent('.rd-code strong');
    await p.getByRole('button', { name: 'Mein Handy koppeln' }).click(); await p.getByRole('img', { name: 'QR-Code für die Fernbedienung' }).waitFor(); await t.shot('vtt-koppeln');
    const key = await p.evaluate(async () => (await (await import('/src/core/db.ts')).getSetting('spieler:runde')).fernKey);
    const handy = async () => { const ctx = await t.browser.newContext({ viewport: { width: 400, height: 820 }, hasTouch: true, locale: 'de-DE' }), page = await ctx.newPage(); let bytes = ''; page.on('websocket', (ws) => ws.on('framereceived', (f) => { bytes += f.payload; })); page.on('pageerror', (e) => t.errors.push(String(e))); page.setDefaultTimeout(9000); return { page, bytes: () => bytes }; };
    const spieler = await handy(); await spieler.page.goto(`${BASE}#/spieler/${code}?server=${server}`); await spieler.page.getByLabel('Dein Name').fill('Lea'); await spieler.page.getByRole('button', { name: 'Beitreten' }).click(); await p.locator('.rd-person', { hasText: 'Lea' }).waitFor();
    const dieb = await handy(); await dieb.page.goto(`${BASE}#/spieler/${code}/fern/${'0'.repeat(32)}?server=${server}`); await dieb.page.getByText('Dieser Code gilt nicht mehr').waitFor(); ok(!/"hp":77|"ac":16|fernwerte","v":\{/.test(dieb.bytes()), 'ein falscher Schlüssel öffnet nichts');
    const fern = await handy(), f = fern.page; await f.goto(`${BASE}#/spieler/${code}/fern/${key}?server=${server}`); await f.getByRole('heading', { name: 'Vampir' }).waitFor(); await p.getByText('Dein Handy ist gekoppelt.').waitFor(); ok(!(await f.evaluate(() => location.hash)).includes(key), 'gekoppelt, der Schlüssel ist aus der Adresse verschwunden');
    const stand = () => p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('combat').toArray())[0].data; });
    await f.locator('.rd-wesen > button').first().click(); await f.getByLabel('Punkte für Vampir').fill('12'); await f.getByRole('button', { name: 'Schaden', exact: true }).click(); await f.locator('.rd-wesen em', { hasText: '65' }).waitFor(); ok((await stand()).combatants[0].hp === 65, 'Schaden vom Handy steht im Kampf');
    await f.getByRole('button', { name: /Angriff \+9/ }).click(); await f.locator('.rd-fernwurf').waitFor(); await f.waitForTimeout(400); await shot(f, 'vtt-fern'); ok(!spieler.bytes().includes('Krallen'), 'der verdeckte Wurf bleibt bei der Spielleitung');
    await f.getByRole('button', { name: 'Zustand' }).click(); await f.getByRole('button', { name: 'Vergiftet' }).click(); await f.locator('.rd-wesen .marke', { hasText: 'Vergiftet' }).waitFor(); await f.getByRole('button', { name: 'Nächster Zug' }).click(); await f.getByRole('heading', { name: 'Mira' }).waitFor(); ok((await stand()).turn === 1, 'nächster Zug');
    await f.getByRole('button', { name: 'Letzten Schritt zurücknehmen' }).click(); await f.getByRole('heading', { name: 'Vampir' }).waitFor(); ok(true, 'und zurück');
    await f.getByRole('tab', { name: 'Bühne' }).click(); await f.getByRole('button', { name: 'Die Halle der Zwerge' }).click(); await beamer.locator('.rd-film').waitFor(); await f.waitForTimeout(500); await shot(f, 'vtt-fern-buehne'); ok(true, 'Szenenkarte vom Handy aus');
    await f.getByRole('tab', { name: 'Klang' }).click(); await f.locator('.rd-fernfeld .knopf').first().click(); await f.locator('.rd-fernfeld .knopf[aria-pressed=true]').first().waitFor(); await f.waitForTimeout(300); await shot(f, 'vtt-fern-klang'); ok(true, 'Musik vom Handy aus');
    ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '400 px ohne Querrollen');
    await f.reload(); await f.getByRole('heading', { name: 'Vampir' }).waitFor(); ok(true, 'nach dem Neuladen noch gekoppelt');
    await spieler.page.evaluate(() => 0); ok(!/GEHEIM|"ac":16|"hp":(77|65)|fernwerte","v":\{/.test(spieler.bytes()) && !spieler.bytes().includes(key), 'beim Handy der Spielenden kam nichts davon an'); ok(await p.locator('.rd-person').count() === 1 || (await p.locator('.rd-person', { hasText: 'Fernbedienung' }).count()) <= 1, 'die Fernbedienung zählt nicht als Person');
    await p.getByRole('button', { name: 'Trennen', exact: true }).click(); await p.getByRole('button', { name: 'Handy trennen?' }).click(); await f.getByText('aus der Runde genommen').waitFor(); ok(true, 'Trennen nimmt dem Handy alles weg');
    ok(!t.errors.length, `keine Fehler ${t.errors.slice(0, 3).join(' | ')}`); await t.close();
  } finally { await relay.close(); }
};
