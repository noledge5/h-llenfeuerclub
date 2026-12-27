// The evening as it really is: built app in dist/, `node server/index.mjs`, game master on localhost, two phones over the network address.
//   npm run build && node tests/e2e/runde.mjs
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { chromium, devices } from 'playwright';
const PORT = 8791, ip = Object.values(networkInterfaces()).flat().find((n) => n.family === 'IPv4' && !n.internal)?.address ?? '127.0.0.1';
const srv = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r, no) => { srv.stdout.once('data', (d) => { console.log(String(d).trim()); r(); }); setTimeout(() => no(new Error('Server meldet sich nicht')), 8000); });
let bad = 0; const say = (ok, t) => { if (!ok) bad++; console.log(ok ? '  ok  ' : '  FEHLT', t); };
// a proxy of the test machine must not stand between two addresses of the same machine
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k)));
const b = await chromium.launch({ env, proxy: { server: 'http://127.0.0.1:9', bypass: `${ip},localhost,127.0.0.1` }, args: ['--enable-unsafe-swiftshader', '--disable-audio-output'] }), errors = [];
const watch = (p, n) => { p.on('pageerror', (e) => errors.push(`${n}: ${e}`)); p.on('console', (m) => m.type() === 'error' && errors.push(`${n}: ${m.text()}`)); p.setDefaultTimeout(15000); return p; };
const shot = (p, n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
try {
  const dm = watch(await (await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-DE' })).newPage(), 'Leitung');
  await dm.goto(`http://localhost:${PORT}/`); await dm.getByRole('button', { name: 'Beispiel ansehen' }).click(); await dm.locator('.held-text h1', { hasText: 'Rabengrund' }).waitFor();
  await dm.evaluate(() => { location.hash = '#/m/spieler'; }); await dm.getByRole('button', { name: 'Runde öffnen' }).click();
  await dm.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await dm.textContent('.rd-code strong');
  say(true, `Runde offen, Code ${code}`);
  const join = async (name, hero) => {
    const p = watch(await (await b.newContext({ ...devices['Pixel 7'], locale: 'de-DE' })).newPage(), name); let bytes = '';
    p.on('websocket', (ws) => ws.on('framereceived', (f) => { bytes += f.payload; }));
    await p.goto(`http://${ip}:${PORT}/#/spieler/${code}`); await p.getByLabel('Dein Name').fill(name); await p.getByRole('button', { name: 'Beitreten' }).click();
    await p.getByRole('button', { name: hero }).click(); await p.locator('.rd-leben').waitFor(); return { p, bytes: () => bytes };
  };
  const [lea, tim] = await Promise.all([join('Lea', /Thora/), join('Tim', /Lioba/)]); say(true, `zwei Handys über ${ip} dabei`);
  const hp = await lea.p.textContent('.rd-leben strong'); await lea.p.getByRole('button', { name: '1 Schaden' }).click();
  await lea.p.waitForFunction((old) => document.querySelector('.rd-leben strong')?.textContent !== old, hp); say(Number(await lea.p.textContent('.rd-leben strong')) === Number(hp) - 1, 'Schaden vom Handy');
  await dm.evaluate(() => { location.hash = '#/m/charaktere'; }); await dm.getByText(`${Number(hp) - 1}/${hp}`).first().waitFor(); say(true, 'steht im Bogen der Spielleitung');
  await lea.p.waitForTimeout(600); await shot(lea.p, 'runde-handy');
  const secret = await dm.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.databases().then((l) => { const o = indexedDB.open(l.find((x) => x.name)?.name); o.onsuccess = () => r(o.result); }); void q; }); const all = await new Promise((r) => { const q = d.transaction('entities').objectStore('entities').getAll(); q.onsuccess = () => r(q.result); }); return all.filter((e) => e.campaignId && e.secret?.length > 30).map((e) => e.secret.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, x) => x ?? a).slice(0, 30)); });
  const leak = secret.filter((s) => lea.bytes().includes(JSON.stringify(s).slice(1, -1)) || tim.bytes().includes(JSON.stringify(s).slice(1, -1)));
  say(secret.length > 3 && lea.bytes().length > 500 && !leak.length, `keins der ${secret.length} Geheimnisse der Kampagne kam auf einem Handy an ${leak.join(' | ')}`);
  // a puzzle for everybody: put on the stage by the game master, touched on one phone, seen on the other
  await dm.evaluate(() => { location.hash = '#/m/raetsel'; }); await dm.getByRole('button', { name: /Flammenfeld/ }).click(); await dm.getByRole('button', { name: 'Der Gruppe zeigen' }).click();
  await lea.p.getByRole('button', { name: 'Mitlösen' }).click(); await tim.p.getByRole('button', { name: 'Mitlösen' }).click();
  const bowls = (p) => p.locator('.rz-spiel [aria-label^="Schale"]').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')).join()), was = await bowls(tim.p); await lea.p.locator('.rz-spiel').getByRole('button', { name: /^Schale 5,/ }).tap();
  await tim.p.waitForFunction((old) => [...document.querySelectorAll('.rz-spiel [aria-label^="Schale"]')].map((x) => x.getAttribute('aria-label')).join() !== old, was); say(true, 'Rätsel: ein Griff am einen Handy, zu sehen am anderen');
  say(!/"seed"|"open":\[/.test(lea.bytes() + tim.bytes()), 'das Rätsel kommt ohne Startzahl und Lösung an'); await shot(tim.p, 'runde-raetsel');
  await tim.p.reload(); await tim.p.locator('.rd-leben').waitFor(); say(true, 'nach dem Neuladen wieder in der Runde');
  say(!errors.length, `keine Fehler ${errors.slice(0, 3).join(' | ')}`);
} catch (e) { say(false, e.stack.slice(0, 900)); console.log(errors.slice(0, 3)); } finally { await b.close(); srv.kill(); }
process.exit(bad ? 1 : 0);
