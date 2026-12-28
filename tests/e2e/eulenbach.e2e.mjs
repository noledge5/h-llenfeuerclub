// The adventure of the game master: loading, playing a scene, beamer without secrets, fight, lantern, taking over a save of the old helper.
import { fileURLToPath } from 'node:url';
const all = (page, f, arg) => page.evaluate(`(async (arg) => { const { db } = await import('/src/core/db.ts'); const e = async (id) => db.entities.get(id); return (${f})(db, e, arg); })(${JSON.stringify(arg ?? null)})`);
export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen'), { page } = t, go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(500); };
  await page.getByRole('button', { name: 'Die Laterne von Eulenbach' }).click();
  await page.getByRole('dialog').waitFor(); await t.shot('angebot');
  await page.getByRole('button', { name: 'Neu beginnen' }).click();
  await page.getByText('ist bereit').first().waitFor({ timeout: 90000 }); await page.waitForTimeout(500);
  ok(page.url().includes('eul-kampagne'), 'Das Abenteuer wird geladen und geöffnet'); await t.shot('kampagne');
  ok(await all(page, `async (db) => { const r = await db.entities.where('campaignId').equals('eul-kampagne').toArray(); return r.filter((e) => e.kind === 'map' && e.data.background.assetId).length === 5 && r.filter((e) => ['npc', 'monster', 'character'].includes(e.kind)).every((e) => e.image); }`), 'Fünf Karten und alle Personen sind gemalt');

  // the story as a map, then a scene at the table
  await go('#/m/abenteuer/eul-abenteuer'); await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(700); await t.shot('ablauf');
  ok((await page.locator('.ab-knoten').count()) === 10, 'Zehn Szenen sind verbunden');
  await go('#/m/abenteuer/eul-szene-1/spielen'); await page.locator('.ab-spiel').waitFor(); await page.waitForTimeout(500);
  ok((await page.locator('.ab-lesen').count()) === 2, 'Das Herbstfest hat zwei Vorlesetexte');
  ok(await page.locator('.kasten[data-art=danger]', { hasText: '3 Zweiglinge vom Waldpfad' }).isVisible(), 'Der Kampf steht als Kasten im Text');
  ok(!(await page.locator('.ab-spiel').innerText()).includes('[!'), 'Keine Auszeichnung bleibt als Text stehen'); await t.shot('szene');
  const beamer = await t.ctx.newPage(); await beamer.goto(page.url().replace(/#.*/, '#/spieler')); await beamer.waitForTimeout(1200);
  await page.locator('.ab-lesen').nth(1).getByRole('button', { name: 'Text zeigen' }).click(); await beamer.getByText('Unten verstummt das Lied').waitFor({ timeout: 5000 });
  ok(true, 'Der zweite Text kommt auf den Spielerbildschirm');
  await page.locator('.ab-lesen').nth(0).getByRole('button', { name: 'Vorlesen', exact: true }).click(); await page.locator('.ab-lesen').nth(1).getByRole('button', { name: 'Vorlesen', exact: true }).click();
  ok((await page.locator('.ab-lesen[data-liest]').count()) === 1, 'Nur ein Text wird zugleich vorgelesen');

  await go('#/m/abenteuer/eul-szene-2/spielen'); await page.getByText('Hinweise · abhaken').waitFor();
  ok((await page.locator('.ab-checkliste input').count()) === 7, 'Sieben Hinweise zum Abhaken');
  await page.locator('.ab-checkliste input').first().click(); await page.waitForTimeout(300);
  ok(await all(page, `async (db, e) => (await e('eul-szene-2')).data.checklist[0].done`), 'Ein Haken bleibt');

  // nothing hidden on the beamer: map of the hall with all goblins still covered
  await go('#/m/abenteuer/eul-szene-5/spielen'); await page.locator('.ab-spiel').waitFor(); await page.getByRole('button', { name: 'Karte zeigen' }).click(); await beamer.waitForTimeout(2500);
  const seen = await beamer.locator('body').innerText(); ok(!/Snirk|Grizzel|Mok|Oma|Fackelkind|Falltür|Zweigling|Rankenhirte|Nebelhülle/.test(seen), 'Der Beamer verrät keinen Goblin und keine Falltür');
  await beamer.screenshot({ path: `${process.env.SHOTS ?? 'shots'}/eulenbach-beamer.png` });
  await page.getByRole('button', { name: 'Hinauf zur Eulentür' }).isVisible();

  // fight of the finale: the figures stand where the plan says, and the lantern is asked for
  await go('#/m/begegnungen/eul-kampf-finale'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Kampf starten' }).click(); await page.getByRole('button', { name: 'Initiative würfeln' }).click(); await page.waitForTimeout(1500);
  const stand = await all(page, `async (db, e) => (await e('eul-karte-halle')).data.tokens.map((k) => ({ n: k.name, side: k.side, x: k.x, y: k.y, r: Math.hypot(k.x - 7, k.y - 7) }))`), party = stand.filter((k) => k.side === 'held'), foes = stand.filter((k) => /Rankenhirte|Zweigling/.test(k.n));
  ok(party.length === 5 && party.every((k) => k.r < 4.7), 'Im Finale steht die Gruppe in der Halle bei der Laterne'); ok(foes.length === 5 && foes.every((k) => k.r < 4.7 && k.y > 10), 'Die Gegner stehen am Tor'); ok(new Set(stand.map((k) => `${k.x}/${k.y}`)).size === stand.length, 'Niemand steht auf einem anderen');
  await page.evaluate(async () => { const { emit } = await import('/src/core/bus.ts'); for (const round of [1, 2]) { emit('combat.round', { combatId: 'x', round, encounterId: 'eul-kampf-fest' }, 'eul-kampagne'); } emit('combat.round', { combatId: 'x', round: 1, encounterId: 'eul-kampf-finale' }, 'eul-kampagne'); }); await page.waitForTimeout(900);
  ok((await page.getByText('Steht ein Gegner direkt neben der Laterne?').count()) === 0, 'In anderen Kämpfen und in Runde 1 fragt niemand nach der Laterne');
  await page.evaluate(async () => { const { emit } = await import('/src/core/bus.ts'); emit('combat.round', { combatId: 'x', round: 2, encounterId: 'eul-kampf-finale' }, 'eul-kampagne'); });
  await page.getByText('Steht ein Gegner direkt neben der Laterne?').first().waitFor({ timeout: 5000 }); await t.shot('laterne');
  ok((await all(page, `async (db, e) => (await e('eul-tracker-laterne')).data.value`)) === 0, 'Ohne Ja der Spielleitung flackert nichts');

  await beamer.close();
  // a real save, made with the old helper
  await go('#/m/kampagnen'); await page.getByRole('button', { name: 'Die Laterne von Eulenbach' }).last().click(); await page.getByRole('dialog').waitFor();
  const input = page.getByLabel('Projektdatei wählen');
  await input.setInputFiles({ name: 'falsch.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await page.getByRole('alert').waitFor(); ok(true, 'Eine falsche Datei wird mit einem klaren Satz abgelehnt');
  await input.setInputFiles(fileURLToPath(new URL('./eulenbach-spielstand.json', import.meta.url))); await page.getByRole('heading', { name: 'Kommt mit' }).waitFor(); await t.shot('vorschau');
  const text = await page.getByRole('dialog').innerText(); ok((await page.getByLabel('Name: Magierin 1').inputValue()) === 'Funkel' && (await page.getByLabel('Gespielt von: Magierin 1').inputValue()) === 'Kim' && text.includes('Szene „Snirk“'), 'Die Vorschau nennt Gruppe und Stand');
  await page.getByRole('button', { name: 'So übernehmen' }).click(); await page.getByText('Euer Spielstand ist da').first().waitFor({ timeout: 90000 });
  const got = await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const c = await db.entities.get(location.hash.split('/')[3]); const h = await db.entities.bulkGet(c.data.party), s = await db.entities.get(c.data.currentSceneId); return { id: c.id, names: h.map((x) => x.name), linked: h.every((x) => x.data.inventory.some((i) => i.itemId) && x.image), scene: s.name, gold: h[2].data.coins.gm }; });
  ok(got.id !== 'eul-kampagne' && got.names.join() === 'Funkel,Magierin 2,Ronja,Schurkin', 'Die Gruppe kommt als eigene Kampagne, die erste bleibt'); ok(got.linked && got.scene === 'Snirk' && got.gold === 31, `Gold, Ausrüstung, Bilder und Szene stimmen (${got.scene}, ${got.gold} GM)`);
  await t.shot('uebernommen');
  // the helper was played in this browser: its group is there without a file, own pictures too, and the helper stays as it is
  await page.evaluate(async () => {
    const put = (k, v) => localStorage.setItem(`eulenbach3-${k}`, JSON.stringify(v));
    put('players', { Bardin: { hero: 'Lio', player: 'Test', g: 'm' }, 'Magierin 2': { hero: 'Mira', g: 'f' }, Druidin: { hero: 'Oda', player: 'Test 2' } }); put('scene', 3);
    const base = await new Promise((done) => { const r = indexedDB.open('eulenbach-v2', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs', { keyPath: 'id' }); r.onsuccess = () => done(r.result); });
    const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); const blob = await new Promise((d) => c.toBlob(d));
    await new Promise((done) => { const x = base.transaction('blobs', 'readwrite'); x.objectStore('blobs').put({ id: 'b1', kind: 'image', name: 'Eigener Turm', size: blob.size, blob }); x.oncomplete = done; }); base.close();
  });
  const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('eulenbach3')).sort()));
  await go('#/m/kampagnen'); await page.getByRole('button', { name: 'Die Laterne von Eulenbach' }).last().click(); await page.getByText('Eure Gruppe ist schon da').waitFor(); await t.shot('gefunden');
  ok((await page.locator('.kampagnen-fund').innerText()).includes('Mira'), 'Die Gruppe aus dem DM-Helfer wird im selben Browser gefunden');
  await page.getByRole('button', { name: 'Eure Gruppe laden' }).click(); await page.getByRole('heading', { name: 'Kommt mit' }).waitFor(); ok((await page.getByRole('dialog').innerText()).includes('1 eigenes Bild'), 'Eigene Bilder kommen mit');
  ok((await page.locator('.kampagnen-namen li').nth(3).innerText()).includes('Barde'), 'Die Vorschau nennt Lio einen Barden');
  ok((await page.getByLabel('Name: Magierin').inputValue()) === 'Mira', 'Ein Name findet nach dem Umstellen der Gruppe zurück'); ok((await page.locator('.kampagnen-verwaist').innerText()).includes('Oda (Druidin)'), 'Namen ohne Platz werden genannt');
  await page.getByLabel('Name: Kämpferin').fill('Oda'); await page.getByLabel('Name: Kämpferin').blur(); await page.waitForTimeout(200); ok((await page.getByLabel('Gespielt von: Kämpferin').inputValue()) === 'Test 2', 'Ein vorgeschlagener Name bringt mit, wer spielt'); ok((await page.locator('.kampagnen-verwaist').count()) === 0, 'Ein vergebener Name gilt nicht mehr als übrig');
  await page.locator('.kampagnen-namen li').nth(1).getByRole('button', { name: 'Held', exact: true }).click(); await page.getByLabel('Name: Schurke').fill('Fips'); await t.shot('namen');
  await page.setViewportSize({ width: 400, height: 860 }); await page.waitForTimeout(300); ok(await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return document.documentElement.scrollWidth <= 401 && [...d.querySelectorAll('*')].every((x) => x.getBoundingClientRect().right <= 401); }), 'Die Namensliste passt auf 400 Pixel'); await t.shot('namen-schmal'); await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'So übernehmen' }).click(); await page.waitForFunction(() => /m\/kampagnen\/.+/.test(location.hash), null, { timeout: 90000 }); await page.waitForTimeout(800);
  const group = await page.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const c = await db.entities.get(location.hash.split('/')[3]), h = await db.entities.bulkGet(c.data.party); return h.map((x) => `${x.name}: ${x.data.classes[0].name}`).join(); });
  ok(group === 'Oda: Kämpferin,Fips: Schurke,Mira: Magierin,Lio: Barde,Waldläuferin: Waldläuferin', `Namen und Heldenform stimmen (${group})`);
  ok(before === await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('eulenbach3')).sort())), 'Der DM-Helfer bleibt, wie er ist'); await t.shot('gruppe');
  // names of a group that is already there, all in one place
  await go('#/m/charaktere'); await page.getByRole('button', { name: 'Namen eintragen' }).click(); const field = page.locator('.cb-namen li').first().getByLabel(/^Name/), was = await field.inputValue();
  await field.fill('Neuname'); await page.locator('.cb-namen li').first().getByLabel(/^Gespielt/).fill('Test 3'); await page.waitForTimeout(700); await t.shot('namen-spaeter'); await page.getByRole('button', { name: 'Fertig' }).click(); await page.waitForTimeout(300);
  ok(await page.locator('.cb-halle h2', { hasText: 'Neuname' }).isVisible() && !(await page.locator('.cb-halle h2', { hasText: was }).count()), 'Namen lassen sich auch später alle auf einmal eintragen');
  await page.setViewportSize({ width: 400, height: 860 }); await go('#/m/kampagnen'); await page.getByRole('button', { name: 'Die Laterne von Eulenbach' }).last().click(); await page.waitForTimeout(500);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= 401), 'Passt auf 400 Pixel'); await t.shot('schmal');
};
