// Main path: example map, select, move around walls, damage, doors, fog, player view, fight.
const mapOf = (page) => page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.get(location.hash.split('/')[3])).data; });
const at = (page, x, y) => page.evaluate(([x, y]) => { const t = window.__tisch, r = document.querySelector('.st-tisch').getBoundingClientRect(); return { x: r.left + (x - t.cam.x) * t.cam.zoom, y: r.top + (y - t.cam.y) * t.cam.zoom }; }, [x, y]);
const drag = async (page, a, b, up = true) => { const p = await at(page, ...a), q = await at(page, ...b); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 }); await page.mouse.move(q.x, q.y, { steps: 5 }); if (up) { await page.mouse.up(); await page.waitForTimeout(450); } };
const click = async (page, x, y) => { const p = await at(page, x, y); await page.mouse.click(p.x, p.y); await page.waitForTimeout(300); };

const until = async (page, test) => { for (let i = 0; i < 25; i++) { if (test(await mapOf(page))) return true; await page.waitForTimeout(120); } return false; };
export default async ({ open, ok }) => {
  const t = await open('#/m/spieltisch'), { page } = t;
  ok(await page.getByRole('button', { name: 'Beispielkarte öffnen' }).waitFor({ timeout: 15000 }).then(() => true, () => false), 'leerer Tisch bietet die Beispielkarte an');
  await page.getByRole('button', { name: 'Beispielkarte öffnen' }).click();
  await page.waitForSelector('.st-tisch', { timeout: 20000 }); await page.waitForFunction(() => window.__tisch?.map); await page.waitForTimeout(1500);
  await t.shot('1-tisch');
  let m = await mapOf(page);
  const hero = m.tokens.find((k) => k.side === 'held'), foe = m.tokens.find((k) => k.name === 'Skelett 1');
  await drag(page, [hero.x, hero.y], [hero.x, 13.5], false); await t.shot('2-ziehen'); await page.mouse.up(); await page.waitForTimeout(500);
  m = await mapOf(page); ok(m.tokens.find((k) => k.id === hero.id).y === 13.5, 'Figur gezogen und eingerastet');
  ok(!!m.fog.explored, 'Erkundetes wird gemerkt');
  await page.keyboard.press('Control+z'); ok(await until(page, (d) => d.tokens.find((k) => k.id === hero.id).y === hero.y), 'Rückgängig');
  await page.keyboard.press('Control+y'); ok(await until(page, (d) => d.tokens.find((k) => k.id === hero.id).y === 13.5), 'Wiederholen');
  await drag(page, [hero.x, 13.5], [1.5, 11.5]); ok((await mapOf(page)).tokens.find((k) => k.id === hero.id).x === hero.x, 'Wände halten Figuren auf');
  await click(page, foe.x, foe.y); await page.getByLabel('Schaden oder Heilung').fill('5'); await page.getByRole('button', { name: 'Schaden', exact: true }).click(); await page.waitForTimeout(400);
  ok(await until(page, (d) => d.tokens.find((k) => k.id === foe.id).hp === foe.hp - 5), 'Schaden auf dem Tisch');
  await page.getByRole('button', { name: 'Liegend', exact: true }).click(); await page.waitForTimeout(300); ok(await until(page, (d) => d.tokens.find((k) => k.id === foe.id).conditions?.includes('liegend')), 'Zustand gesetzt');
  const door = m.walls.find((w) => w.kind === 'tuer' && !w.open && !w.locked); await click(page, (door.a[0] + door.b[0]) / 2, (door.a[1] + door.b[1]) / 2); ok(await until(page, (d) => d.walls.find((w) => w.id === door.id).open), 'Tür geht auf');
  await page.keyboard.press('f'); await drag(page, [17, 12], [17, 8]); m = await mapOf(page); ok(m.templates?.length === 1, 'Fläche gesetzt'); ok(await page.getByText('im Bereich').isVisible(), 'Fläche nennt ihre Ziele');
  await t.shot('3-flaeche'); await page.getByRole('button', { name: 'Fläche entfernen' }).click();
  await page.getByRole('button', { name: 'Spielersicht' }).click(); await page.waitForTimeout(900); await t.shot('4-spielersicht');
  ok(await page.evaluate(() => !window.__tisch.map.tokens.some((k) => k.name === 'Skelett 4' || k.hidden) && !window.__tisch.map.objects.some((o) => o.type === 'falle')), 'Spielersicht enthält nichts Verstecktes');
  await page.getByRole('button', { name: 'Zurück zur Leitung' }).click(); await page.waitForTimeout(500);
  await page.keyboard.press('n'); await page.getByRole('button', { name: 'Alles verhüllen' }).click(); await page.waitForTimeout(300); await drag(page, [13, 8], [20, 8]); m = await mapOf(page); ok(m.fog.enabled && m.fog.ops.some((o) => o.k === 'pinsel' && o.v), 'Nebel aufgedeckt');
  await page.keyboard.press('w'); const walls = m.walls.length; await drag(page, [14, 11], [18, 11]); ok(await until(page, (d) => d.walls.length === walls + 1), 'Wand gezogen'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Monster' }).click(); await page.waitForTimeout(300);
  const before = (await mapOf(page)).tokens.length; await page.locator('.st-zeile').first().dragTo(page.locator('.st-mitte'), { targetPosition: { x: 380, y: 330 } }); ok(await until(page, (d) => d.tokens.length === before + 1 && d.tokens.at(-1).entityId), 'Monster aus der Bibliothek auf den Tisch gezogen');
  await page.keyboard.press('Delete'); ok(await until(page, (d) => d.tokens.length === before), 'und mit Entf wieder heruntergenommen');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click(); await page.waitForTimeout(900);
  ok(await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const c = await db.entities.where('kind').equals('combat').first(); return location.hash === `#/m/kampf/${c?.id}` && c.data.combatants.length >= 7 && c.data.combatants.every((k) => k.tokenId); }), 'Kampf aus den Figuren auf dem Tisch');
};
