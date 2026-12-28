// Opens the built single file from file:// like a double click: example campaign, every module, reload keeps the data.
//   node tests/e2e/datei.mjs [path]
import { resolve } from 'node:path';
import { chromium } from 'playwright';
const url = `file://${resolve(process.argv[2] ?? 'dist-datei/index.html')}`;
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-audio-output'] }), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' }), p = await ctx.newPage();
const err = [], net = []; let bad = 0;
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text())); p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) net.push(r.url()); });
const say = (ok, t) => { if (!ok) bad++; console.log(ok ? 'ok    ' : 'FEHLER', t); };
await p.goto(url); await p.getByRole('button', { name: 'Beispiel ansehen' }).click(); await p.locator('.held-text h1', { hasText: 'Rabengrund' }).waitFor({ timeout: 20000 });
say(true, 'Beispielkampagne per Klick'); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/datei.png` });
const ids = await p.evaluate(() => [...document.querySelectorAll('.atlas li a')].map((a) => a.getAttribute('href').split('/')[2]));
for (const id of ids) { err.length = 0; await p.evaluate((x) => { location.hash = `#/m/${x}`; }, id); await p.waitForTimeout(500); const t = await p.evaluate(() => document.querySelector('.buehne')?.innerText ?? ''); say(t.length > 20 && !/gestolpert/.test(t) && !err.length, `${id} ${err[0]?.slice(0, 200) ?? ''}`); }
err.length = 0; await p.evaluate(() => { location.hash = '#/m/welt?ansicht=karte'; }); await p.locator('.wn-zeit li button', { hasText: 'Der Aschenkrieg' }).click(); await p.locator('.wn-damals').waitFor(); say(await p.locator('.wn-name').count() === 2 && await p.locator('.welt-atlas-flaeche img').count() === 1 && !err.length, `Weltkarte mit Zeitständen ${err.slice(0, 2).join(' ')}`);
err.length = 0; await p.evaluate(() => { location.hash = '#/m/medien/portraits'; }); await p.getByLabel('Bilder wählen').setInputFiles({ name: 'Thora_00001_.png', mimeType: 'image/png', buffer: Buffer.from(await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 300; c.height = 420; c.getContext('2d').fillRect(0, 0, 300, 420); return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())]; })) }); await p.getByRole('button', { name: 'Ein Bild übernehmen' }).click(); say(await p.locator('.mp-ergebnis').waitFor({ timeout: 8000 }).then(() => true, () => false) && !err.length, `Porträt über den Dateinamen ${err.slice(0, 2).join(' ')}`);
err.length = 0; await p.evaluate(() => { location.hash = '#/m/raetsel?ansicht=spiele'; }); await p.getByRole('button', { name: /Krötenrennen/ }).click(); await p.locator('.kn-gaeste li').first().waitFor(); while (await p.locator('.kn-gaeste li').count() > 1) await p.locator('.kn-gaeste li').last().getByRole('button', { name: /steht auf/ }).click(); await p.getByRole('button', { name: 'An den Tisch' }).click(); await p.locator('.kn-hand').getByRole('button', { name: /Baron Quak/ }).click();
say(await p.locator('.kn.vorbei').waitFor({ timeout: 40000 }).then(() => true, () => false) && !err.length, `Krötenrennen bis ins Ziel ${err.slice(0, 2).join(' ')}`);
await p.goto(`${url}#/`); await p.reload(); say(await p.locator('.held-text h1', { hasText: 'Rabengrund' }).waitFor({ timeout: 9000 }).then(() => true, () => false), 'nach dem Neuladen ist alles noch da');
err.length = 0; await p.evaluate(() => { location.hash = '#/m/kampagnen'; }); await p.getByRole('button', { name: 'Die Laterne von Eulenbach' }).first().click(); await p.getByRole('button', { name: 'Neu beginnen' }).click();
say(await p.waitForFunction(() => location.hash === '#/m/kampagnen/eul-kampagne' && !document.querySelector('[role=dialog]') && /Waldläuferin/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true, () => false) && !err.length, `Eulenbach per Klick ${err[0]?.slice(0, 200) ?? ''}`);
say(!net.length, `keine Netzzugriffe ${net.slice(0, 3).join(' ')}`);
await b.close(); process.exit(bad ? 1 : 0);
