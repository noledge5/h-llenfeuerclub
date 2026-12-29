// Story editor: template, star map, editor, undo, tree, play mode, trigger, export.
const db = (page, f, arg) => page.evaluate(`(async (arg) => { const { db } = await import('/src/core/db.ts'); const scenes = async () => (await db.entities.where('kind').equals('scene').toArray()).filter((e) => !e.deletedAt && e.campaignId === localStorage.getItem('hfc-campaign')); return (${f})(db, scenes, arg); })(${JSON.stringify(arg ?? null)})`);
export default async ({ open, ok }) => {
  const t = await open('#/m/abenteuer?neu=1'), { page } = t;
  await page.getByRole('button', { name: /^Dorf in Not/ }).click();
  await page.getByLabel('Name des Dorfes').fill('Rabenau');
  await t.shot('vorlage');
  await page.getByRole('button', { name: 'Abenteuer anlegen' }).click();
  await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(700);
  ok((await page.locator('.ab-knoten').count()) === 10, 'Vorlage legt 10 Szenen an');
  ok(await page.getByRole('heading', { name: 'Rabenau in Not' }).isVisible(), 'Platzhalter sind gefüllt');
  ok(await page.getByRole('button', { name: 'Alles verbunden' }).isVisible(), 'Prüfung meldet keine Lücken');
  await t.shot('sternenkarte');

  const board = page.url();

  // drag a scene, undo, redo
  const node = page.locator('.react-flow__node', { hasText: 'Spuren am Brunnen' }), x = () => db(page, `async (db, scenes) => { const s = (await scenes()).find((e) => e.name === 'Spuren am Brunnen').data; return s.x + s.y; }`);
  const x0 = await x(), b = await node.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 30, b.y + 90, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
  ok((await x()) !== x0, 'Verschieben wird gespeichert');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(700);
  ok((await x()) === x0, 'Rückgängig stellt die Lage wieder her');

  // pull a new scene out of an ending
  const end = page.locator('.react-flow__node', { hasText: 'Ein Fest mit Schatten' }); await end.hover();
  const h = await end.locator('.ab-quelle').boundingBox(), free = await page.locator('.ab-brett').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x - 60, free.y + free.height - 190, { steps: 8 }); await page.mouse.move(h.x - 120, free.y + free.height - 180, { steps: 4 }); await page.mouse.up();
  await page.waitForSelector('.schublade'); await page.waitForTimeout(400);
  const made = await db(page, `async (db, scenes) => { const all = await scenes(), n = all.find((e) => e.name === 'Neue Szene'); return n && all.find((e) => e.data.next.some((x) => x.to === n.id))?.name; }`);
  ok(made === 'Ein Fest mit Schatten', `Ziehen ins Leere legt eine verbundene Szene an (${made})`);
  await page.getByLabel('Titel der Szene').fill('Epilog'); await page.getByRole('button', { name: 'Ende', exact: true }).last().click(); await page.waitForTimeout(700);
  await t.shot('editor');
  ok((await db(page, `async (db, scenes) => (await scenes()).find((e) => e.name === 'Epilog')?.data.type`)) === 'ende', 'Titel und Art werden gespeichert');
  await page.getByRole('tab', { name: 'Ablauf' }).click(); await t.shot('editor-ablauf');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // delete and take back
  await page.locator('.react-flow__node', { hasText: 'Epilog' }).click(); await page.keyboard.press('Delete'); await page.waitForTimeout(400);
  ok((await db(page, `async (db, scenes) => (await scenes()).length`)) === 10, 'Entf legt die Szene in den Papierkorb');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  ok((await db(page, `async (db, scenes) => (await scenes()).length`)) === 11, 'Rückgängig holt sie zurück');

  // tree: chapter, move the adventure into it by its grip
  await page.getByRole('button', { name: 'Kapitel', exact: true }).click(); await page.waitForSelector('.ab-zeile input'); await page.keyboard.type('Kapitel Eins'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const grip = await page.locator('.ab-zeile[data-ebene="abenteuer"] .ab-griffel').first().boundingBox(), target = await page.locator('.ab-zeile[data-ebene="kapitel"]').boundingBox();
  await page.mouse.move(grip.x + 8, grip.y + 15); await page.mouse.down(); await page.mouse.move(target.x + 90, target.y + target.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400);
  ok(await db(page, `async (db) => { const a = (await db.entities.where('kind').equals('adventure').toArray()).filter((e) => !e.deletedAt); return a.find((e) => e.name === 'Rabenau in Not').data.parentId === a.find((e) => e.name === 'Kapitel Eins').id; }`), 'Abenteuer lässt sich in ein Kapitel ziehen');
  await t.shot('kapitel');

  // play
  await page.goto(board); await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(500);
  await page.locator('.react-flow__node', { hasText: 'Ankunft in Rabenau' }).click(); await page.locator('.ab-leiste').getByRole('button', { name: 'Spielen' }).click();
  await page.getByRole('button', { name: 'Szene starten' }).click(); await page.waitForTimeout(400);
  await page.locator('.ab-checkliste input').first().click(); await t.shot('spielen');
  ok(await page.getByRole('button', { name: 'Szene abschließen' }).isVisible(), 'Szene läuft');
  await page.getByRole('button', { name: /Selbst umsehen/ }).click(); await page.waitForTimeout(500);
  ok(await page.getByRole('heading', { name: 'Spuren am Brunnen', level: 1 }).isVisible(), 'Wahl führt zur nächsten Szene');
  ok(await db(page, `async (db) => (await db.log.toArray()).some((l) => l.type === 'note.logged' && l.marked && l.text.includes('Selbst umsehen'))`), 'Entscheidung steht markiert im Protokoll');
  await t.shot('nach-wahl');

  // a scene waiting for a time
  await page.evaluate(async () => { const { db, updateEntity } = await import('/src/core/db.ts'); const { advanceTime } = await import('/src/core/clock.ts'); const c = await db.entities.get(localStorage.getItem('hfc-campaign')); const s = (await db.entities.where('kind').equals('scene').toArray()).find((e) => e.name === 'Epilog'); await updateEntity(s.id, { data: { trigger: { kind: 'zeit', at: c.data.time + 30 } } }); await advanceTime(c.id, 60); });
  ok(await page.getByText(/Fällig: Epilog/).waitFor({ timeout: 4000 }).then(() => true, () => false), 'Fälliges Ereignis meldet sich');
  await page.goto(board); await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(700); await t.shot('gespielt');

  await page.getByRole('link', { name: 'Export' }).click(); await page.waitForSelector('.ab-papier'); await t.shot('druck');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Markdown sichern' }).click()]);
  ok(file.suggestedFilename() === 'Rabenau in Not.md', `Markdown-Datei heißt ${file.suggestedFilename()}`);

  // one click starts everything that is linked to the scene
  const made2 = await page.evaluate(async () => {
    const { createEntity, db, updateEntity } = await import('/src/core/db.ts'), campaignId = localStorage.getItem('hfc-campaign'), mk = (k, name, data, more) => createEntity(k, { name, campaignId, data, ...more });
    const place = await mk('place', 'Rabenau', { type: 'dorf' }), map = await mk('map', 'Marktplatz', {}), npc = await mk('npc', 'Schulzin Marta', { job: 'Dorfvorsteherin', voice: 'leise, hastig', motivation: 'Die Schuld loswerden', attitude: 10 }), enc = await mk('encounter', 'Vorbote', { foes: [] }), h = await mk('handout', 'Brief der Schulzin', { text: 'Kommt schnell.' });
    const s = (await db.entities.where('kind').equals('scene').toArray()).find((e) => !e.deletedAt && e.name === 'Die Bitte von Schulzin Marta');
    await updateEntity(s.id, { data: { placeId: place.id, mapId: map.id, npcIds: [npc.id], encounterId: enc.id, handoutIds: [h.id], playerNotes: 'Seit drei Nächten geht etwas um.' } });
    return { scene: s.id, place: place.id, map: map.id, enc: enc.id };
  });
  await page.goto(`${board.split('#')[0]}#/m/abenteuer/${made2.scene}/spielen`); await page.getByRole('button', { name: 'Szene starten' }).click(); await page.waitForTimeout(500);
  const now = await db(page, `async (db) => ({ stage: (await db.kv.get('stage'))?.value, c: (await db.entities.get(localStorage.getItem('hfc-campaign'))).data, moved: (await db.log.toArray()).some((l) => l.type === 'party.moved') })`);
  ok(now.stage?.mode === 'karte' && now.stage.mapId === made2.map, 'Szene starten: Karte steht auf der Bühne');
  ok(now.c.locationId === made2.place && now.c.currentSceneId === made2.scene && now.moved, 'Szene starten: Gruppe ist am Ort');
  ok((await page.getByRole('link', { name: 'Kampf starten' }).getAttribute('href')) === `#/m/begegnungen/${made2.enc}?start=1`, 'Kampf starten führt zur Begegnung');
  await page.waitForTimeout(400); await t.shot('spielen-voll');

  // copy, paste, arrange
  await page.goto(board); await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(600);
  await page.locator('.react-flow__node', { hasText: 'Ein ehrliches Dorf' }).click(); await page.locator('.react-flow__node', { hasText: 'Ein Fest mit Schatten' }).click({ modifiers: ['Control'] });
  ok(await page.getByText('2 Szenen gewählt').isVisible(), 'Mehrfachauswahl mit Strg');
  await page.keyboard.press('Control+c'); await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  ok((await page.locator('.ab-knoten').count()) === 13, 'Kopieren und Einfügen');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Automatisch anordnen' }).click(); await page.waitForTimeout(1200); await t.shot('angeordnet');
  await page.locator('.ab-schild').first().click(); await page.getByLabel('Wahl der Gruppe').fill('Marta trauen'); await page.waitForTimeout(700); await t.shot('wahl');
  ok(await db(page, `async (db, scenes) => (await scenes()).some((s) => s.data.next.some((n) => n.label === 'Marta trauen'))`), 'Beschriftung einer Linie wird gespeichert');

  // versions
  await page.goto(`${board.split('#')[0]}#/m/abenteuer/${made2.scene}`); await page.getByRole('tab', { name: 'Verlauf' }).click(); await page.getByRole('button', { name: 'Wiederherstellen' }).last().click(); await page.waitForTimeout(400);
  ok((await db(page, `async (db, scenes, id) => (await db.entities.get(id)).data.placeId ?? null`, made2.scene)) === null, 'Verlauf stellt eine frühere Fassung wieder her'); await t.shot('verlauf');

  // phone: board, structure, play mode, no sideways scrolling
  await page.setViewportSize({ width: 400, height: 800 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await page.goto(board); await page.waitForSelector('.ab-knoten'); await page.waitForTimeout(700); await t.shot('handy-karte'); ok(await fits(), 'Sternenkarte passt aufs Handy');
  await page.getByRole('button', { name: 'Aufbau' }).click(); await page.waitForTimeout(400); await t.shot('handy-aufbau');
  await page.locator('.ab-name', { hasText: 'Kampf gegen' }).click(); await page.waitForSelector('.schublade'); await page.waitForTimeout(500); await t.shot('handy-editor');
  await page.getByRole('button', { name: 'Am Tisch spielen' }).click(); await page.waitForTimeout(500); await t.shot('handy-spielen'); ok(await fits(), 'Spielmodus passt aufs Handy');
};
