// Quick start, live tracking and rolling on the sheet, guided creation, level up, print, party widget.
const hero = (page) => page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return db.entities.get(decodeURIComponent(location.hash.split('/')[3] ?? '')); });
export default async ({ open, ok }) => {
  const t = await open('#/m/charaktere'), { page } = t;
  await page.evaluate(async () => { const { on } = await import('/src/core/bus.ts'); window.__rolls = []; window.__ev = []; on('*', (p, m) => { window.__ev.push(m.type); if (m.type === 'dice.rolled') window.__rolls.push(p); }); });
  // the event follows the click, so wait for the expected number of rolls instead of reading at once
  let seen = 0; const rolls = () => page.evaluate(() => window.__rolls), rolled = () => page.waitForFunction((n) => window.__rolls.length > n, seen, { timeout: 4000 }).then(async () => { seen = (await rolls()).length; }, () => {});
  await page.click('.cb-schnell button:has-text("Magier")');
  await page.waitForSelector('.cb-bogen');
  let h = await hero(page);
  ok(h.data.maxHp > 5 && h.data.classes[0].id === 'magier', 'Schnellstart legt einen Magier an');
  ok(h.data.spells.length === 10, `Magier hat Zauber (${h.data.spells.length})`);
  ok(await page.evaluate(async (id) => { const { db } = await import('/src/core/db.ts'); const c = await db.entities.get(localStorage.getItem('hfc-campaign')); return c.data.party.includes(id); }, h.id), 'steht in der Gruppe');
  await page.waitForTimeout(500);
  await t.shot('bogen');
  await page.click('.cb-fertigkeit:has-text("Arkane Kunde") .cb-wurf'); await rolled();
  ok((await rolls()).at(-1)?.label === 'Arkane Kunde' && (await rolls()).at(-1).characterId === h.id, 'Fertigkeit würfelt mit Namen');
  await page.click('.cb-fertigkeit:has-text("Heimlichkeit") .cb-wurf', { modifiers: ['Shift'] });
  await page.click('.cb-menue button:has-text("Mit Vorteil")'); await rolled();
  ok((await rolls()).at(-1).dice.length === 2, 'Umschalttaste bietet Vorteil an');
  await page.fill('.cb-lebenwerk input', '4'); await page.click('.cb-schaden'); await page.waitForTimeout(200);
  ok((await hero(page)).data.hp === h.data.maxHp - 4, 'Schaden wird abgezogen');
  await page.fill('.cb-lebenwerk input', '2'); await page.click('.cb-heilung'); await page.waitForTimeout(200);
  ok((await hero(page)).data.hp === h.data.maxHp - 2, 'Heilung kommt dazu');
  await page.click('.cb-gemmen button.voll'); await page.waitForTimeout(150);
  ok((await hero(page)).data.slotsUsed[1] === 1, 'Zauberplatz verbraucht');
  await page.click('button:has-text("Inventar")'); await page.click('.cb-ding:has-text("Dolch") .cb-anlegen');
  await page.waitForSelector('.cb-angriff:has-text("Dolch")'); ok(true, 'ausgerüstete Waffe steht bei den Angriffen');
  await page.click('.cb-kopf button:has-text("Rasten")'); await page.click('button:has-text("Lange Rast abschließen")'); await page.waitForTimeout(200);
  h = await hero(page); ok(h.data.hp === h.data.maxHp && !h.data.slotsUsed[1], 'lange Rast stellt alles her');
  for (let l = 2; l <= 4; l++) {
    await page.click('.cb-kopf button:has-text("Aufsteigen")');
    if (l === 2) await page.locator('section:has(> h3:text-is("Expertise")) button').first().click();
    if (l === 3) await page.click('.cb-karte:has-text("Hervorrufer")');
    if (l === 4) { const plus = page.getByLabel('Intelligenz erhöhen'); await plus.click(); await page.getByLabel('Geschicklichkeit erhöhen').click(); }
    await page.click(`.dialog button:has-text("Stufe ${l} erreichen")`); await page.waitForSelector('.dialog', { state: 'detached' });
  }
  h = await hero(page); ok(h.data.classes[0].level === 4 && h.data.classes[0].subclass === 'Hervorrufer', 'Aufstieg bis Stufe 4 mit Unterklasse');
  await page.waitForTimeout(200); ok((await hero(page)).data.derived.level === 4, 'Kurzform wird nachgeführt');
  ok((await page.evaluate(() => window.__ev)).filter((x) => x === 'character.levelup').length === 3, 'Aufstieg wird gemeldet');
  if (process.env.SHOTS) await page.pdf({ path: `${process.env.SHOTS}/druck.pdf`, preferCSSPageSize: true }).catch(() => {});
  await page.emulateMedia({ media: 'print' }); ok(await page.locator('.cb-druck h1').isVisible() && !(await page.locator('#root').isVisible()), 'Druckansicht zeigt nur den Bogen'); await page.emulateMedia({ media: 'screen' });

  // guided creation
  await page.goto(page.url().split('#')[0] + '#/m/charaktere?neu=1'); await page.waitForSelector('.cb-schmiede');
  const next = () => page.click('.cb-weiter button:has-text("Weiter")');
  await page.click('.cb-wahl button:has-text("Kleriker")'); await next();
  await page.click('.cb-wahl button:has-text("Mensch")'); await page.click('.cb-karte:has-text("Wachsam")'); await next();
  await page.click('.cb-wahl button:has-text("Akolyth")'); await next();
  await page.click('.cb-vorrat-werte button:text-is("15")'); await page.click('.cb-faecher button:has-text("Weisheit")');
  await page.click('button:has-text("Passend für Kleriker verteilen")'); await page.click('.cb-detail button:has-text("Weisheit")'); await page.click('.cb-detail button:has-text("Charisma")');
  await t.shot('schmiede'); await next();
  await page.click('.cb-detail button:has-text("Heilkunde")'); await page.click('.cb-detail button:has-text("Geschichte")'); await page.locator('.cb-detail:has-text("Mensch") button:has-text("Wahrnehmung")').click(); await page.click('.cb-karte:has-text("Thaumaturg")'); await next();
  await next();
  await page.click('button:has-text("Empfehlung übernehmen")'); if (await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return db.entities.where('kind').equals('spell').count(); })) { await page.locator('.cb-zauberliste button:has-text("Widerstand")').first().click(); } else { const box = page.getByLabel('Name des Zaubers').first(); await box.fill('Widerstand'); await page.locator('button:text-is("Eintragen")').first().click(); } await next();
  await page.fill('.cb-zwei input.eingabe', 'Mira'); await page.click('button:has-text("Eigenheiten vorschlagen")');
  await page.click('button:has-text("Figur erschaffen")'); await page.waitForSelector('.cb-bogen');
  h = await hero(page);
  ok(h.name === 'Mira' && h.data.abilities.wis === 17 && h.data.abilities.cha === 13, 'geführte Erschaffung mit Attributsbonus');
  ok(h.data.spells.length >= 10, `Zauber aus Klasse und Talent (${h.data.spells.length})`);
  const library = await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return db.entities.where('kind').equals('spell').count(); });
  ok(!library || h.data.spells.every((s) => s.spellId), library ? 'Zauber sind mit der Bibliothek verknüpft' : 'Zauberbibliothek noch leer, Namen reichen');
  ok(h.data.skills['wahrnehmung'] === 1 && h.data.derived.passive === 15, `passive Wahrnehmung ${h.data.derived.passive}`);
  await page.goto(page.url().split('#')[0] + '#/m/charaktere'); await page.waitForSelector('.cb-halle article'); await page.waitForTimeout(300); await t.shot('halle'); await page.goBack(); await page.waitForSelector('.cb-bogen');
  await page.setViewportSize({ width: 400, height: 800 }); await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 400), 'kein seitliches Rollen bei 400 px');
  await page.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/handy.png`, fullPage: true });
};
