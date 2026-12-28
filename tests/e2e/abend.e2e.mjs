// A whole evening from start to end: start page, session, fight, beamer, rewards, rest and its undo, end of the session, backup and restore.
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const all = (page, f) => page.evaluate(`(async () => { const { db } = await import('/src/core/db.ts'); return (${f})(db, (id) => db.entities.get(id)); })()`);
export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen', { width: 1366, height: 768 }), { page } = t, btn = (name, o = {}) => page.getByRole('button', { name, ...o });
  const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(500); };
  await btn('Die Laterne von Eulenbach').last().click(); await page.getByLabel('Projektdatei wählen').setInputFiles(fileURLToPath(new URL('./eulenbach-spielstand.json', import.meta.url)));
  await btn('So übernehmen').click(); await page.waitForFunction(() => location.hash.includes('eul-kampagne'), null, { timeout: 90000 });

  await go('#/'); const play = page.getByRole('link', { name: 'Spielen', exact: true }).first(); await play.waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('a')].some((a) => a.textContent === 'Spielen' && a.getAttribute('href').endsWith('/spielen')), null, { timeout: 5000 });
  ok(true, 'Spielen führt in die Szene, die gerade dran ist');
  await go('#/m/kalender'); await page.waitForTimeout(500); ok((await all(page, `async (_, e) => (await e('eul-kampagne')).data.weather`)).kind === 'nebel', 'Der Nebel aus der Geschichte bleibt, wenn man den Kalender öffnet');
  await go('#/m/sitzungen'); await btn('Sitzung starten').first().click(); await page.getByPlaceholder(/Was passiert gerade/).waitFor();

  // the fight, with the music on
  const beamer = await t.ctx.newPage(); await beamer.setViewportSize({ width: 1366, height: 768 }); await beamer.goto(page.url().replace(/#.*/, '#/spieler')); await beamer.waitForTimeout(800);
  await go('#/m/begegnungen'); ok((await page.locator('.beg-karte').count()) === 5, 'Alle Begegnungen liegen aus'); await page.locator('.beg-karte', { hasText: 'Finale' }).click();
  await btn('Kampf starten').click(); await btn('Initiative würfeln').click(); await page.waitForTimeout(1500);
  const f = page.locator('main input:visible'); for (let i = 0; i < 4; i++) await f.nth(i).fill(String(30 - i)); await btn('Der Kampf beginnt').click(); await page.locator('.kampf-fuss').waitFor();
  await btn('Karte zeigen').click(); await beamer.locator('.rd-reihe').waitFor(); await beamer.waitForTimeout(1200); ok(true, 'Ein Tipp bringt die Kampfkarte auf den Beamer');
  const cut = await beamer.locator('.rd-reihe b').evaluateAll((l) => l.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)); ok(!cut.length, `Am Beamer ist kein Name abgeschnitten ${cut}`);
  ok((await beamer.locator('.rd-reihe').innerText()).includes('Rankenhirte'), 'Alle acht stehen in der Leiste');
  await beamer.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/abend-beamer.png` });
  const free = await page.locator('.kampf-fuss button').evaluateAll((l) => l.filter((b) => { const r = b.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !b.contains(x); }).map((b) => b.textContent || b.ariaLabel)); ok(!free.length, `Nichts verdeckt die Knöpfe im Kampf ${free}`);
  await go('#/m/spieltisch'); await page.waitForFunction(() => location.hash.endsWith('eul-karte-halle'), null, { timeout: 5000 }); ok(true, 'Der Spieltisch öffnet die Karte des Kampfes');
  await go('#/'); await page.getByRole('link', { name: 'Zum Kampf' }).first().click(); await page.locator('.kampf-fuss').waitFor();
  const hit = async (name, n) => { await page.locator('.kampf-band').getByRole('button', { name: new RegExp(`^${name}`) }).first().click(); for (const d of String(n)) await page.locator('.kampf-rechts').getByRole('button', { name: d, exact: true }).click(); await page.locator('.kampf-rechts').getByRole('button', { name: `${n} Schaden` }).click(); await page.waitForTimeout(250); };
  await hit('Funkel', 3); for (const i of [1, 2, 3]) await hit(`Zweigling ${i}`, 4); await hit('Rankenhirte', 45);
  await btn('Kampf beenden').first().click(); await page.locator('.dialog').getByRole('button', { name: 'Kampf beenden', exact: true }).click(); await btn('Verteilen').click(); await page.getByText('Belohnungen sind verteilt').waitFor();
  const heroes = () => all(page, `async (db, e) => (await db.entities.bulkGet((await e('eul-kampagne')).data.party)).map((x) => [x.name, x.data.hp, x.data.xp])`), hurt = await heroes(), funkel = (l) => l.find((x) => x[0] === 'Funkel');
  ok(funkel(hurt)[1] === 5 && hurt.every((x) => x[2] > 0), 'Schaden und EP stehen auf den Bögen');

  await go('#/m/kalender'); await btn('Lange Rast').click(); await page.getByText('Alle sind ausgeruht').waitFor(); ok(funkel(await heroes())[1] === 8, 'Die lange Rast der Gruppe heilt');
  await btn('Rückgängig').last().click(); await page.waitForTimeout(500); ok(funkel(await heroes())[1] === 5, 'Und lässt sich zurücknehmen');
  await btn('Lange Rast').click(); await page.waitForTimeout(500);

  await go('#/m/sitzungen'); await page.getByPlaceholder(/Was passiert gerade/).fill('Pip verteilt Kekse'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const log = await page.locator('main').innerText(); ok(log.includes('Pip verteilt Kekse') && log.includes('Es vergehen 8 Std.') && !/undefined|NaN/.test(log), 'Das Protokoll liest sich richtig');
  await btn('Beenden').click(); await btn('Jetzt beenden?').click(); await btn('Entwurf erstellen').click(); await page.waitForTimeout(400);
  ok((await page.locator('main').innerText()).includes('Was bisher geschah'), 'Nach dem Ende liegt die Nachbereitung bereit'); await t.shot('abend-ende');

  await go('#/m/einstellungen'); const [d] = await Promise.all([page.waitForEvent('download'), btn('Alles sichern').click()]), file = join(tmpdir(), `hfc-${process.pid}.zip`); await d.saveAs(file);
  ok(!t.errors.length, `Keine Fehler: ${t.errors.join(' | ')}`); await t.close();

  const u = await open('#/m/einstellungen', { campaign: false }); await u.page.locator('input[type=file]').first().setInputFiles(file); await u.page.getByRole('button', { name: 'Einspielen' }).click();
  await u.page.waitForFunction(() => import('/src/core/db.ts').then(({ db }) => db.entities.get('eul-kampagne')).then((e) => !!e), null, { timeout: 20000 }); await u.page.waitForTimeout(800);
  const back = await all(u.page, `async (db, e) => ({ h: (await db.entities.bulkGet((await e('eul-kampagne')).data.party)).map((x) => x.name), a: await db.assets.count(), l: await db.log.count() })`);
  ok(back.h.includes('Funkel') && back.a > 20 && back.l > 5, 'Auf einem leeren Gerät ist alles wieder da'); ok(!u.errors.length, `Keine Fehler beim Einspielen: ${u.errors.join(' | ')}`); await u.close();
};
