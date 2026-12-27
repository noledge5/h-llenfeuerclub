// Dice: 3D from any module, tray by keyboard, module with macros, group, mass, manual, statistics.
const settled = async (page, sel = '.wu-schau.fertig .wu-summe') => page.waitForSelector(sel, { timeout: 60000 });
const lastRoll = (page) => page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const r = (await db.log.where('type').equals('dice.rolled').toArray()).pop(); return r?.payload; });

export default async ({ open, ok }) => {
  const t = await open('#/bereich/spielen'), p = t.page;
  await p.waitForSelector('.wu-knopf');
  await p.evaluate(async () => { (await import('/src/core/dice.ts')).roll('2d6+1d20+3', { label: 'Fremdes Modul', manual: [2, 5, 14] }); });
  await settled(p);
  ok(await p.locator('.wu-flug canvas').count() === 1, 'roll() aus jedem Modul zeigt 3D-Würfel');
  ok((await p.locator('.wu-summe').innerText()) === '24', 'die Tafel zeigt die Summe');
  await t.shot('ueberall');
  await p.mouse.click(700, 300); await p.locator('.wu-schau .wu-tafel').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {}); // software rendering needs seconds for the last frames
  ok(await p.locator('.wu-schau .wu-tafel').count() === 0, 'ein Tipp räumt das Ergebnis weg');

  await p.keyboard.press('r');
  ok(await p.locator('.wu-schale').isVisible(), 'R öffnet die Schale');
  await p.locator('.wu-schale').getByLabel(/^W6 dazu/).click(); await p.locator('.wu-schale').getByLabel(/^W6 dazu/).click(); await p.locator('.wu-schale').getByLabel(/^W8 dazu/).click(); await p.locator('.wu-schale').getByLabel('Bonus erhöhen').click();
  ok((await p.locator('.wu-schale .wu-eingabe').inputValue()) === '1W8+2W6+1', 'getippte Würfel ergeben die Formel');
  await p.locator('.wu-schale').getByRole('button', { name: 'Geheim' }).click();
  await t.shot('schale');
  await p.locator('.wu-schale .wu-wurf').click(); await settled(p);
  const secret = await lastRoll(p);
  ok(secret.secret === true && secret.dice.length === 3, 'geheimer Wurf ist markiert');
  await p.locator('.wu-schale').getByRole('button', { name: 'Offen' }).click();
  await p.keyboard.press('Escape'); await p.locator('.wu-schale').press('Escape').catch(() => {});

  await p.goto(`${p.url().split('#')[0]}#/m/wuerfel`); await p.waitForSelector('.wu-tisch canvas');
  await p.locator('.wu-eingabe').fill('1W20+2');
  await p.evaluate(() => { const box = document.querySelector('.wu-ergebnis'); window.sums = []; new MutationObserver(() => { const t = box.querySelector('.wu-summe')?.textContent; if (/1W20\+2/.test(box.textContent) && !/Zuletzt/.test(box.textContent)) window.sums.push(t); }).observe(box, { childList: true, subtree: true, characterData: true }); });
  await p.locator('.wu-wurf').click();
  await p.waitForFunction(() => { const t = document.querySelector('.wu-ergebnis')?.textContent ?? ''; return /1W20\+2/.test(t) && !/Zuletzt|\?/.test(t); }, null, { timeout: 60000 });
  const r = await lastRoll(p);
  ok(r.total === r.dice[0].value + 2 && (await p.locator('.wu-ergebnis .wu-summe').innerText()) === String(r.total), 'Tisch und Protokoll sind gleich');
  ok(await p.evaluate(() => window.sums[0] === '?'), 'das Ergebnis steht nie vor dem Wurf da');
  await p.getByRole('button', { name: /als Makro|Neues Makro/ }).click();
  await p.locator('.dialog').getByLabel('Name').fill('Armbrust'); await p.waitForTimeout(500); await p.locator('.dialog').getByRole('button', { name: 'Schließen' }).click();
  await p.locator('.wu-makro', { hasText: 'Armbrust' }).locator('button').first().click(); await p.waitForTimeout(200);
  ok((await lastRoll(p)).label === 'Armbrust', 'Makro angelegt und gewürfelt');
  await p.locator('.wu-eingabe').fill('1W20+2'); await p.getByRole('tab', { name: 'Echte Würfel' }).click(); await p.locator('.wu-echt input').fill('17'); await p.getByRole('button', { name: 'Eintragen' }).click(); await p.waitForTimeout(200);
  ok((await lastRoll(p)).total === 19, 'echter Würfel wird verrechnet');
  await p.getByRole('tab', { name: 'Massenwurf' }).click(); await p.getByRole('button', { name: '12 × würfeln' }).click(); await p.waitForTimeout(200);
  ok((await p.locator('.wu-treffer').count()) === 12 && (await lastRoll(p)).label.startsWith('12 × Goblins'), 'Massenwurf zeigt zwölf Angriffe');
  await p.getByRole('tab', { name: 'Gruppenwurf' }).click(); ok(await p.getByText(/Noch keine Gruppe|Alle würfeln zugleich/).first().isVisible(), 'Gruppenwurf ist da');
  await p.getByRole('tab', { name: 'Statistik' }).click(); ok(await p.locator('.wu-diagramm svg').waitFor({ timeout: 5000 }).then(() => true, () => false), 'Statistik zeichnet die Verteilung');
  await p.waitForTimeout(3500); await p.evaluate(() => scrollTo(0, 0)); await t.shot('tisch');

  const h = await open('#/m/wuerfel', { width: 400, height: 800, touch: true });
  await h.page.waitForSelector('.wu-tisch canvas'); await h.page.locator('.wu-wurf').click(); await h.page.waitForTimeout(5000); await h.shot('handy-tisch');
  ok(await h.page.evaluate(() => document.documentElement.scrollWidth <= 400), 'am Handy läuft nichts über den Rand');
  await h.page.goto(`${h.page.url().split('#')[0]}#/bereich/spielen`); await h.page.locator('.wu-knopf').click(); await h.page.waitForTimeout(400); await h.shot('handy-schale');
  const calm = await open('#/bereich/spielen'); await calm.page.emulateMedia({ reducedMotion: 'reduce' });
  await calm.page.evaluate(async () => { (await import('/src/core/dice.ts')).roll('1d20', { manual: [20] }); }); await settled(calm.page);
  ok(await calm.page.locator('.wu-flug canvas').count() === 0, 'ohne Bewegung: ruhige Tafel statt 3D');
};
