import { startServer } from '../../server/index.mjs';

/** Wild shape on the sheet, on the map and in a fight; companions, riding and summoning; then all of it on a phone. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const t = await open('#/m/charaktere'), p = t.page;
    await p.click('.cb-schnell button:has-text("Druide")'); await p.waitForSelector('.cb-leben');
    const ids = await p.evaluate(async () => {
      const { createEntity, updateEntity, db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), campaignId = useApp.getState().campaignId;
      for (let i = 0; i < 40 && !(await db.entities.filter((e) => e.kind === 'monster' && e.name === 'Wolf').first()); i++) await new Promise((r) => setTimeout(r, 250));
      const h = (await db.entities.where('kind').equals('character').toArray()).find((e) => !e.deletedAt);
      await updateEntity(h.id, (e) => { e.name = 'Runa'; e.secret = 'GEHEIM Werwolfblut'; e.data.rules = '2014'; e.data.classes[0].level = 4; e.data.hp = 27; e.data.maxHp = 33; e.data.resources = [{ id: 'wilde-gestalt', name: 'Wilde Gestalt', max: 2, used: 0, per: 'kurz' }]; });
      await updateEntity(campaignId, { data: { party: [h.id] } });
      const map = await createEntity('map', { name: 'Lichtung', campaignId, data: { w: 20, h: 12, cell: 50, tokens: [{ id: 'runa', x: 5.5, y: 5.5, size: 1, name: 'Runa', side: 'held', entityId: h.id, hp: 27, maxHp: 33 }] } });
      return { hero: h.id, map: map.id, campaignId };
    });
    const get = (id) => p.evaluate(async (x) => (await (await import('/src/core/db.ts')).db.entities.get(x)), id);
    const bis = async (f, name) => { for (let i = 0; i < 40; i++) { const v = await f(); if (v) { ok(true, name); return v; } await p.waitForTimeout(150); } ok(false, name); return null; };

    // ---- wild shape on the sheet
    await p.getByRole('button', { name: 'Wilde Gestalt', exact: true }).click();
    const d = p.getByRole('dialog'); await d.locator('.gw-karte').first().waitFor();
    ok(!(await d.locator('.gw-karte', { hasText: 'Adler' }).count()), 'Stufe 4 nach 5.1: noch nichts, was fliegt');
    await d.getByText('Auch gegen die Regeln').click(); await d.getByPlaceholder(/Wolf, Adler/).fill('adler');
    await d.locator('.gw-karte.nein', { hasText: 'Adler' }).first().waitFor(); ok(true, 'Auf Wunsch auch gegen die Regeln, mit Grund');
    await d.getByPlaceholder(/Wolf, Adler/).fill('schwarzb'); await d.getByRole('button', { name: /Schwarzbär als bekannte/ }).click();
    await d.getByRole('option', { name: /Schwarzbär/ }).click(); await p.waitForTimeout(500); await t.shot('gestalt-wahl');
    await d.getByRole('button', { name: 'Zu Schwarzbär werden' }).click(); await p.locator('.gw-band h2', { hasText: 'Schwarzbär' }).waitFor(); await p.waitForTimeout(900);
    let h = await get(ids.hero); ok(h.data.gestalt.eigen.hp === 27 && h.data.hp === 19 && h.data.resources[0].used === 1 && h.data.formen.length === 1, 'Bär mit eigenen TP, eine Anwendung weg');
    ok((await p.locator('.cb-angriffe, .cb-blatt').first().innerText().catch(() => p.locator('main').innerText())).includes('Biss'), 'Angriffe des Bären stehen im Bogen'); await t.shot('gestalt-bogen');
    let m = await bis(async () => { const x = await get(ids.map); return x.data.tokens[0].gestalt?.name === 'Schwarzbär' && x; }, 'Die Figur auf der Karte ist jetzt ein Bär');
    ok(!!m.data.tokens[0].image, 'mit eigenem Bild');

    // ---- companions
    await p.locator('.gw-tafel').getByRole('button', { name: 'Begleiter', exact: true }).click();
    await d.getByText('Reittier', { exact: true }).click(); await d.getByPlaceholder(/Wolf, Adler/).fill('reitpferd'); await d.getByRole('option', { name: /Reitpferd/ }).first().click();
    await d.getByLabel('Rufname').fill('Distel'); await p.waitForTimeout(300); await t.shot('gestalt-begleiterwahl'); await d.getByRole('button', { name: 'Distel zieht mit' }).click();
    await p.locator('.gw-begleiter', { hasText: 'Distel' }).waitFor(); ok(true, 'Reittier Distel steht im Bogen');
    await p.getByRole('button', { name: 'Zurückverwandeln' }).click(); await bis(async () => !(await get(ids.hero)).data.gestalt, 'Zurück: wieder ein Mensch'); h = await get(ids.hero); ok(h.data.hp === 27 && h.data.maxHp === 33, 'mit den eigenen TP');
    await p.getByRole('button', { name: 'Auf- oder absitzen' }).click();
    m = await bis(async () => { const x = await get(ids.map), r = x.data.tokens.find((k) => k.id === 'runa'), q = x.data.tokens.find((k) => k.name === 'Distel'); return q && r.reitet === q.id && r.x === q.x && r.y === q.y && x; }, 'Aufgesessen: beide auf einem Platz');
    await p.locator('.gw-tafel').getByRole('button', { name: 'Beschwören' }).click(); await d.getByPlaceholder(/Wolf, Adler/).fill('wolf'); await d.getByRole('option', { name: /^Wolf/ }).first().click(); await d.getByRole('textbox', { name: 'Anzahl' }).fill('3'); await d.getByRole('textbox', { name: 'Anzahl' }).blur();
    await d.getByRole('button', { name: /3 × Wolf rufen/ }).click(); await bis(async () => (await get(ids.map)).data.tokens.length === 5, 'Drei Wölfe stehen dabei');
    await p.locator('.gw-gerufen').waitFor(); await p.waitForTimeout(500); await p.locator('.gw-tafel').scrollIntoViewIfNeeded(); await t.shot('gestalt-tafel');
    await p.locator('.gw-gerufen button').click(); await bis(async () => (await get(ids.map)).data.tokens.length === 2, 'und sind wieder entlassen');

    // ---- fight
    await p.goto(p.url().replace(/#.*/, '#/m/kampf')); await p.getByLabel('Monster suchen').fill('goblin'); await p.getByRole('button', { name: 'Goblin hinzufügen', exact: true }).click();
    await p.getByText('Auch für die Gruppe würfeln').click(); await p.getByRole('button', { name: 'Initiative würfeln' }).click(); await p.getByRole('button', { name: 'Der Kampf beginnt' }).click(); await p.locator('.kampf-reihe').waitFor();
    const reihe = await p.locator('.kampf-reihe li').allInnerTexts(), i = reihe.findIndex((x) => x.includes('Runa')); ok(reihe.length === 3 && reihe[i + 1]?.includes('Distel'), `Distel handelt direkt nach Runa (${reihe.map((x) => x.replace(/\s+/g, ' ')).join(' | ')})`);
    await p.evaluate(async (id) => { const { db } = await import('/src/core/db.ts'), { werdeZu } = await import('/src/modules/charaktere/gestaltTaten.ts'); await werdeZu(id, await db.entities.filter((e) => e.kind === 'monster' && e.name === 'Schwarzbär').first(), { art: 'wild', stunden: 2 }); }, ids.hero);
    const kampf = () => p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('combat').toArray()).find((e) => e.data.status === 'laeuft')?.data; });
    await bis(async () => (await kampf()).combatants.find((c) => c.name === 'Runa')?.gestalt?.name === 'Schwarzbär', 'Verwandeln wirkt mitten im Kampf');
    for (let k = 0; k < 4 && !(await p.locator('.kampf-kopf h2').innerText()).startsWith('Runa'); k++) { await p.keyboard.press('n'); await p.waitForTimeout(300); }
    await p.locator('.kampf-gestalt').waitFor(); ok((await p.locator('.kampf-aktionen').first().innerText()).includes('Biss'), 'Am Zug mit Biss und Krallen'); await t.shot('gestalt-kampf');
    await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'), { tu } = await import('/src/modules/kampf/aktionen.ts'), L = await import('/src/modules/kampf/logik.ts'); const e = (await db.entities.where('kind').equals('combat').toArray()).find((x) => x.data.status === 'laeuft'); await tu(e.id, (s) => L.schaden(s, s.combatants.find((c) => c.name === 'Runa').id, 24)); });
    await bis(async () => { const x = await get(ids.hero); return !x.data.gestalt && x.data.hp === 22; }, '24 Schaden: Bär fort, 5 gehen auf Runa über, auch im Bogen');
    await bis(async () => { const x = (await get(ids.map)).data.tokens.find((k) => k.id === 'runa'); return !x.gestalt && x.size === 1; }, 'und auf der Karte steht wieder Runa');

    // ---- the spell on an enemy, held by concentration
    await p.locator('.kampf-reihe button', { hasText: 'Goblin' }).click(); await p.getByRole('button', { name: 'Mehr', exact: true }).click(); await p.getByRole('button', { name: 'Verwandeln', exact: true }).click();
    await d.locator('.gw-karte', { hasText: 'Ratte' }).first().locator('button').first().click(); await d.getByLabel('Wer hält den Zauber?').selectOption({ label: 'Runa konzentriert sich' }); await p.waitForTimeout(300); await t.shot('gestalt-zauber');
    await d.getByRole('button', { name: /^Zu .*ratte werden/i }).click(); await bis(async () => { const c = (await kampf()).combatants; return c.find((x) => x.name === 'Goblin').gestalt && c.find((x) => x.name === 'Runa').concentration === 'Verwandlung'; }, 'Goblin ist eine Ratte, Runa hält den Zauber');
    await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'), { tu } = await import('/src/modules/kampf/aktionen.ts'), L = await import('/src/modules/kampf/logik.ts'); const e = (await db.entities.where('kind').equals('combat').toArray()).find((x) => x.data.status === 'laeuft'); await tu(e.id, (s) => L.setzeKonzentration(s, s.combatants.find((c) => c.name === 'Runa').id, null)); });
    const halt = p.locator('.kampf-hinweis', { hasText: 'Niemand konzentriert sich mehr' }); await halt.waitFor(); ok(true, 'Zauber reißt ab: Die Leitung wird gefragt'); await t.shot('gestalt-halt');
    await halt.getByRole('button', { name: 'Zurückverwandeln' }).click(); await bis(async () => { const g = (await kampf()).combatants.find((x) => x.name === 'Goblin'); return !g.gestalt && g.hp === 7 && g.maxHp === 7; }, 'Goblin ist wieder Goblin');

    // ---- table panel
    await p.goto(p.url().replace(/#.*/, `#/m/spieltisch/${ids.map}`)); await p.locator('.st-tisch canvas').first().waitFor(); await p.waitForTimeout(900);
    await p.evaluate(() => window.__tisch.selection.clear?.()); { const b = await p.locator('.st-tisch').first().boundingBox(), k = (await get(ids.map)).data.tokens.find((x) => x.id === 'runa'), c = await p.evaluate(() => window.__tisch.cam); await p.mouse.click(b.x + (k.x - c.x) * c.zoom, b.y + (k.y - c.y) * c.zoom); }
    await p.getByText('Gestalt und Begleiter').waitFor(); await p.waitForTimeout(300); await t.shot('gestalt-tisch');
    await p.getByRole('button', { name: 'Verwandeln', exact: true }).click(); await d.getByRole('option', { name: /Schwarzbär/ }).click(); await d.getByRole('button', { name: 'Zu Schwarzbär werden' }).click(); await p.getByText('In Gestalt: Schwarzbär').waitFor(); ok(true, 'Verwandeln direkt am Tisch'); await p.waitForTimeout(1200); await t.shot('gestalt-tisch-baer');
    await p.getByRole('button', { name: 'Zurückverwandeln' }).click(); await bis(async () => !(await get(ids.hero)).data.gestalt, 'und zurück');

    // ---- phone
    await p.evaluate(async (x) => { const { updateEntity } = await import('/src/core/db.ts'), { setStage } = await import('/src/core/stage.ts'); await updateEntity(x.hero, (e) => { e.data.resources[0].used = 0; }); await setStage({ mode: 'karte', mapId: x.map, entityId: null, assetId: null }); }, ids);
    await p.goto(p.url().replace(/#.*/, '#/m/spieler')); await p.getByText('Zum ersten Mal?').click(); await p.getByLabel(/Adresse des Servers/).fill(server); await p.getByRole('button', { name: 'Runde öffnen' }).click();
    await p.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await p.textContent('.rd-code strong');
    const f = await open(`#/spieler/${code}?server=${server}`, { width: 400, height: 860, campaign: false, touch: true }), q = f.page; let bytes = ''; q.on('websocket', (ws) => ws.on('framereceived', (x) => { bytes += x.payload; }));
    await q.getByLabel('Dein Name').fill('Lea'); await q.getByRole('button', { name: 'Beitreten' }).click(); await q.getByRole('button', { name: /Runa/ }).click(); await q.locator('.rd-leben').waitFor();
    await q.locator('.rd-begleiter', { hasText: 'Distel' }).waitFor(); ok(true, 'Distel steht auf dem Handy');
    await q.locator('.rd-formen button', { hasText: 'Schwarzbär' }).click(); await q.getByRole('button', { name: 'Verwandeln', exact: true }).click(); await q.locator('.rd-gestalt b', { hasText: 'Schwarzbär' }).waitFor(); ok(true, 'Verwandeln vom Handy');
    await q.waitForTimeout(700); await f.shot('gestalt-handy'); await q.locator('.rd-begleiter').scrollIntoViewIfNeeded(); await q.waitForTimeout(300); await f.shot('gestalt-handy-begleiter');
    const vorTp = (await p.evaluate(async (id) => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('npc').toArray()).find((e) => e.data.begleiter?.von === id).data.begleiter.hp; }, ids.hero));
    await q.getByRole('button', { name: 'Distel: 1 Schaden' }).click(); await bis(async () => (await p.evaluate(async (id) => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('npc').toArray()).find((e) => e.data.begleiter?.von === id).data.begleiter.hp; }, ids.hero)) === vorTp - 1, 'Schaden am Begleiter landet bei der Spielleitung');
    await q.locator('.rd-gestalt button').click(); await q.locator('.rd-gestalt').waitFor({ state: 'detached' }); ok(true, 'und zurück');
    ok(!bytes.includes('GEHEIM'), 'Kein Geheimnis in der Leitung');
    ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Handy ohne Querrollen');
    ok(!f.errors.length, `Handy ohne Fehler ${f.errors.slice(0, 2).join(' ')}`); await f.close();

    // ---- narrow and light
    await p.setViewportSize({ width: 400, height: 860 }); await p.evaluate(async (id) => { location.hash = `#/m/charaktere/${id}`; document.documentElement.dataset.theme = 'pergament'; }, ids.hero); await p.locator('.gw-tafel').waitFor(); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '400 px ohne Querrollen'); await p.getByRole('button', { name: 'Wilde Gestalt', exact: true }).click(); await d.locator('.gw-karte').first().waitFor(); await d.locator('.gw-karte button').first().click(); await p.waitForTimeout(400); await t.shot('gestalt-schmal');
    ok(!t.errors.length, `ohne Fehler ${t.errors.slice(0, 3).join(' ')}`); await t.close();
  } finally { await relay.close?.(); }
};
