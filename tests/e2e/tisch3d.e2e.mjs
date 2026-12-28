// The table in space: same tools and the same secrets as on the flat map, other eyes. The beamer and the showcase have their own tests (beamer3d, vitrine).
const mapOf = (page) => page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.get(location.hash.split('/')[3])).data; });
const at = (page, x, y, up = 0) => page.evaluate(([x, y, up]) => { const [a, b] = window.__raum.where(x, y, up); return { x: a, y: b }; }, [x, y, up]);
const until = async (page, test) => { for (let i = 0; i < 40; i++) { if (test(await mapOf(page))) return true; await page.waitForTimeout(150); } return false; };
const calm = async (page) => { await page.waitForFunction(() => window.__raum && !window.__raum.stats.flying, null, { timeout: 15000 }); await page.waitForTimeout(150); };
const cast = (page) => page.waitForFunction(() => { const s = window.__raum?.stats; return s && s.triangles > 100 && s.figures > 0 && s.cast === s.figures; }, null, { timeout: 60000 }).then(() => true, () => false);

export default async ({ open, ok }) => {
  const t = await open('#/m/einstellungen'), { page } = t; page.setDefaultTimeout(12000);
  await page.evaluate(async () => { const { createExampleMap } = await import('/src/modules/spieltisch/beispiel.ts'); const m = await createExampleMap(null); location.hash = `#/m/spieltisch/${m.id}`; });
  await page.waitForFunction(() => window.__tisch?.map); await page.getByRole('button', { name: '3D-Ansicht (3)' }).click();
  ok(await cast(page), 'die Krypta steht im Raum, alle Figuren sind gegossen'); await calm(page); await t.shot('tisch3d-1-krypta');
  let m = await mapOf(page); const hero = m.tokens.find((k) => k.side === 'held'), foe = m.tokens.find((k) => k.name === 'Skelett 1');

  // hand: a figure is taken at its body, not at the ground behind it
  await page.evaluate(() => window.__raum.look(17, 14.5, 15)); await calm(page);
  let p = await at(page, hero.x, hero.y, 0.7), q = await at(page, hero.x, 13.5, 0.7); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await page.mouse.move(q.x, q.y, { steps: 4 }); await page.waitForTimeout(300); await t.shot('tisch3d-2-ziehen'); await page.mouse.up();
  ok(await until(page, (d) => d.tokens.find((k) => k.id === hero.id).y < 14.6 && d.tokens.find((k) => k.id === hero.id).y > 12.4), 'Figur am Körper gegriffen und gezogen');
  await page.keyboard.press('Control+z'); ok(await until(page, (d) => d.tokens.find((k) => k.id === hero.id).y === hero.y), 'Rückgängig gilt auch hier');
  const door = m.walls.find((w) => w.kind === 'tuer' && !w.open && !w.locked); await page.evaluate(([x, y]) => window.__raum.look(x, y, 12), [(door.a[0] + door.b[0]) / 2, (door.a[1] + door.b[1]) / 2]); await calm(page);
  p = await at(page, (door.a[0] + door.b[0]) / 2, (door.a[1] + door.b[1]) / 2, 0.75); await page.mouse.click(p.x, p.y); ok(await until(page, (d) => d.walls.find((w) => w.id === door.id).open), 'Klick auf das Türblatt öffnet die Tür');

  // eye: right button turns, a right click still picks
  const turn = () => page.evaluate(() => window.__raum.stats.turn), before = await turn(), box = await page.locator('.st-tisch').boundingBox(), c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(c.x, c.y); await page.mouse.down({ button: 'right' }); await page.mouse.move(c.x + 90, c.y + 10, { steps: 4 }); await page.mouse.up({ button: 'right' }); ok(Math.abs((await turn()) - before) > 15, 'rechte Maustaste dreht den Tisch');
  await page.evaluate(() => window.__raum.setBlick('schraeg')); await page.evaluate(([x, y]) => window.__raum.look(x, y, 10), [foe.x, foe.y]); await calm(page); p = await at(page, foe.x, foe.y, 0.6); await page.mouse.click(p.x, p.y, { button: 'right' });
  ok(await page.evaluate((id) => window.__tisch.selection.has(id), foe.id), 'Rechtsklick wählt die Figur'); ok(await page.locator('.t3-name.gewaehlt', { hasText: 'Skelett 1' }).isVisible(), 'ihr Name steht über ihr');
  const a = await turn(); await page.keyboard.press('e'); await calm(page); ok(Math.abs((await turn()) - a - 45) < 1, 'E dreht um 45 Grad'); await t.shot('tisch3d-3-gewaehlt');
  await page.getByRole('button', { name: 'Isometrisch' }).click(); await calm(page); await t.shot('tisch3d-4-iso');

  // through the eyes of a hero: the arrow walks where one looks
  await page.evaluate((id) => { window.__tisch.choose([id]); }, hero.id); await page.getByRole('button', { name: 'Augenhöhe' }).click(); await page.evaluate(() => window.__raum.turn(-window.__raum.heading)); await calm(page); await page.waitForTimeout(400); await t.shot('tisch3d-5-augen');
  await page.keyboard.press('ArrowUp'); ok(await until(page, (d) => d.tokens.find((k) => k.id === hero.id).y === hero.y - 1), 'Pfeil nach oben geht in Blickrichtung');

  // settings
  await page.getByRole('button', { name: 'Schräg' }).click(); await page.getByRole('button', { name: 'Ansicht einstellen' }).click(); await page.getByRole('button', { name: 'Bronze', exact: true }).click(); await page.waitForTimeout(500); await t.shot('tisch3d-6-bronze'); await page.getByRole('button', { name: 'Bemalt', exact: true }).click(); await page.keyboard.press('Escape');

  // the group sees nothing hidden
  const look = () => page.evaluate(() => { const m = window.__tisch.map; return { role: document.querySelector('.st-tisch').classList.contains('spieler'), hidden: m.tokens.some((k) => k.name === 'Skelett 4'), trap: m.objects.some((o) => o.type === 'falle'), secret: m.walls.some((w) => w.kind === 'geheimtuer'), figures: window.__raum.stats.ids.length, tokens: m.tokens.length, editor: 'editor' in m }; });
  await page.mouse.click(c.x, box.y + box.height - 130); await page.getByRole('button', { name: 'Spielersicht' }).click(); await page.waitForFunction(() => document.querySelector('.st-tisch.spieler') && window.__raum?.stats.triangles > 100); await cast(page); await page.waitForTimeout(500); let s = await look(); await t.shot('tisch3d-7-spieler');
  ok(s.role && !s.hidden && !s.trap && !s.secret && !s.editor, 'Spielersicht in 3D enthält nichts Verstecktes'); ok(s.figures <= s.tokens, 'nur sichtbare Figuren stehen dort');
  await page.getByRole('button', { name: 'Zurück zur Leitung' }).click(); await page.waitForFunction(() => document.querySelector('.st-tisch.dm') && window.__raum);

  // back to the flat table
  await page.keyboard.press('3'); ok(await page.waitForFunction(() => !window.__raum && window.__tisch && document.querySelectorAll('.st-ebene').length === 6 && !document.querySelector('.t3-leinwand')).then(() => true, () => false), 'Taste 3 führt zur flachen Karte zurück');
  ok(t.errors.length === 0, `keine Fehler in der Konsole ${t.errors.slice(0, 3).join(' | ')}`); await t.close();
};
