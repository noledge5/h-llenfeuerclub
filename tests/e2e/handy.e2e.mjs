import { startServer } from '../../server/index.mjs';

/** A fight on a player's phone: roll for initiative, aim, wait for the game master's yes, spell slots, damage from the sheet, end of turn, the back button. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const t = await open('#/m/spieler'), p = t.page; p.setDefaultTimeout(9000);
    const ids = await p.evaluate(async () => {
      const { createEntity, updateEntity, db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), { heroToken } = await import('/src/modules/spieltisch/beispiel.ts'), campaignId = useApp.getState().campaignId;
      const spell = await createEntity('spell', { name: 'Brennende Hände', campaignId, visibility: 'players', body: 'Du legst die Daumen aneinander, spreizt die Finger, und ein Fächer aus Flammen schießt hervor.', data: { level: 1, school: 'hervorrufung', castingTime: '1 Aktion', range: 'Selbst (Kegel 4,5 m)', duration: 'Sofort', components: { v: true, s: true }, damage: [{ dice: '3d6', type: 'feuer' }], perLevel: '1d6', save: 'dex', halfOnSave: true } });
      const klinge = await createEntity('item', { name: 'Klinge', campaignId, visibility: 'players', body: 'Gut geschliffen.', data: { category: 'waffe', weapon: { damage: '1d6', type: 'hieb', group: 'einfach', properties: ['leicht'] } } });
      const hero = await createEntity('character', { name: 'Mira', campaignId, secret: 'GEHEIM erbt den Thron', data: { classes: [{ id: 'magier', name: 'Magierin', level: 3, hitDie: 6 }], hp: 14, maxHp: 18, abilities: { str: 12, dex: 14, con: 12, int: 16, wis: 10, cha: 10 }, inventory: [{ id: 'k', itemId: klinge.id, name: 'Klinge', qty: 1, equipped: true }], spells: [{ spellId: spell.id, name: spell.name, level: 1, prepared: true }] } });
      await updateEntity(campaignId, { data: { party: [hero.id] } });
      const goblin = await createEntity('monster', { name: 'GEHEIM Vampir', campaignId, data: { ac: 7331, hp: 40, abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 } } });
      const h = (await db.entities.get(hero.id)), map = await createEntity('map', { name: 'Höhle', campaignId, data: { w: 20, h: 12, cell: 50, fog: { enabled: false, ops: [] }, ambient: 1, tokens: [{ ...heroToken(h, [3.5, 5.5]), id: 'mira' }, { id: 'gob', x: 4.5, y: 5.5, size: 1, name: 'Goblin', side: 'gegner', entityId: goblin.id, hp: 40, maxHp: 40 }, { id: 'weit', x: 17.5, y: 5.5, size: 1, name: 'Späher', side: 'gegner', entityId: goblin.id, hp: 40, maxHp: 40 }] } });
      return { hero: hero.id, map: map.id };
    });
    const kampf = () => p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); return (await db.entities.where('kind').equals('combat').toArray())[0]; }), held = () => p.evaluate(async (id) => (await (await import('/src/core/db.ts')).db.entities.get(id)).data, ids.hero);
    const bis = async (fn, text) => { for (let i = 0; i < 60; i++) { if (await fn()) return ok(true, text); await p.waitForTimeout(100); } ok(false, text); };
    await p.getByText('Zum ersten Mal?').click(); await p.getByLabel(/Adresse des Servers/).fill(server); await p.getByRole('button', { name: 'Runde öffnen' }).click(); await p.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await p.textContent('.rd-code strong');
    const f = await open(`#/spieler/${code}?server=${server}`, { width: 390, height: 800, campaign: false, touch: true }), q = f.page; q.setDefaultTimeout(9000); let bytes = ''; q.on('websocket', (ws) => ws.on('framereceived', (x) => { bytes += x.payload; }));
    await q.getByLabel('Dein Name').fill('Lea'); await q.getByRole('button', { name: 'Beitreten' }).click(); await q.getByRole('button', { name: /Mira/ }).click(); await q.locator('.rd-leben').waitFor();

    // ---- the sheet: five parts, spells and things with text, free dice
    await q.getByRole('tab', { name: 'Zauber' }).click(); await q.getByRole('button', { name: /Brennende Hände/ }).click(); await q.locator('.rd-zauberblatt dl').waitFor(); ok((await q.locator('.rd-zauberblatt').innerText()).length > 80, 'Zauber öffnen sich mit Text');
    await q.evaluate(() => history.back()); await q.locator('.rd-zauberblatt').waitFor({ state: 'detached' }); ok(await q.locator('.rd-tasten').count() === 1, 'Zurück schließt das Blatt, nicht die Runde');
    await q.getByRole('tab', { name: 'Gepäck' }).click(); await q.locator('summary', { hasText: 'Klinge' }).click(); await q.getByText('Gut geschliffen').waitFor(); ok(true, 'Gepäck mit Beschreibung');
    await q.getByRole('button', { name: 'Würfel', exact: true }).click(); await q.getByRole('button', { name: /^W8 dazu/ }).click(); await q.getByRole('button', { name: '1W8 würfeln' }).click(); await q.locator('.rd-ergebnis', { hasText: 'Freier Wurf' }).waitFor(); ok(true, 'Freie Würfel');
    await q.getByRole('tab', { name: 'Kampf' }).click();

    // ---- everybody rolls for initiative
    await p.evaluate(async (map) => { const { db } = await import('/src/core/db.ts'), { setStage } = await import('/src/core/stage.ts'), { startCombat } = await import('/src/modules/spieltisch/aktionen.ts'); await setStage({ mode: 'karte', mapId: map, entityId: null, assetId: null }); await startCombat(await db.entities.get(map), []); }, ids.map);
    await p.getByRole('button', { name: 'Handys würfeln lassen' }).click(); await q.getByText('Es geht los!').waitFor(); await f.shot('handy-initiative'); await q.locator('.rd-zug .knopf').click();
    await bis(async () => (await kampf()).data.combatants.find((c) => c.entityId === ids.hero).initiative >= 3, 'Initiative vom Handy steht im Kampf');
    await p.getByRole('button', { name: 'App würfeln lassen' }).click(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Der Kampf beginnt' }).click(); await bis(async () => (await kampf()).data.status === 'laeuft', 'Der Kampf läuft');
    await p.evaluate(async ([id, hero]) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(id, (e) => { e.data.turn = e.data.combatants.findIndex((c) => c.entityId === hero); e.data.paused = false; }); }, [(await kampf()).id, ids.hero]);
    await q.getByText('Du bist dran').waitFor(); ok(true, 'Das Handy sagt: Du bist dran');

    // ---- an attack: nothing happens before the yes, wherever the game master is
    const tp = async (name) => (await kampf()).data.combatants.find((c) => c.name === name).hp;
    await p.evaluate(() => { location.hash = '#/m/handouts'; }); await q.locator('.rd-angriff .rd-knopfreihe', { hasText: 'Klinge' }).click();
    ok((await q.locator('.rd-ziele').innerText()).includes('zu weit weg') && (await q.locator('.rd-ziele button').first().innerText()).includes('Goblin'), 'Ziele mit Entfernung, das nächste zuerst'); await f.shot('handy-ziel');
    await q.locator('.rd-ziele button', { hasText: 'Goblin' }).click(); await q.getByRole('button', { name: 'Angreifen' }).click();
    const karte = p.locator('.rd-antraege article'); await karte.waitFor(); ok((await tp('Goblin')) === 40, 'Vor dem Ja passiert nichts'); await q.locator('.rd-ergebnis', { hasText: 'Die Spielleitung schaut drauf' }).waitFor(); await t.shot('handy-antrag');
    await karte.getByRole('button', { name: 'Trifft', exact: true }).click(); await karte.getByLabel('Schaden', { exact: true }).fill('20'); // more than the dice can give, so it is always a change
     await karte.getByRole('button', { name: '20 Schaden anwenden' }).click();
    await bis(async () => (await tp('Goblin')) === 20, 'Nach dem Ja kommt der Schaden an'); await q.locator('.rd-ergebnis', { hasText: /Treffer!|Natürliche/ }).waitFor(); await f.shot('handy-treffer'); ok(await q.getByRole('button', { name: 'Aktion: verbraucht' }).count() === 1, 'Die Aktion ist verbraucht');

    // ---- a spell costs its slot and gets it back when the game master takes it away
    await q.getByRole('button', { name: 'Ergebnis schließen' }).click(); await q.locator('.rd-knopfreihe', { hasText: 'Brennende Hände' }).click(); await q.getByRole('button', { name: 'Grad 2' }).click(); await q.locator('.rd-ziele button', { hasText: 'Goblin' }).click(); await q.getByRole('button', { name: 'Wirken' }).click();
    await karte.waitFor(); await bis(async () => (await held()).slotsUsed[2] === 1, 'Der Zauberplatz ist verbraucht'); await karte.getByRole('button', { name: /^Zurücknehmen/ }).click(); await bis(async () => !(await held()).slotsUsed[2], 'Zurückgenommen, der Platz ist wieder da'); ok((await tp('Goblin')) === 20, 'und niemand hat gelitten');

    // ---- damage from the sheet reaches the fight and the figure while the game master is elsewhere
    await q.getByRole('button', { name: '1 Schaden' }).click(); await bis(async () => (await tp('Mira')) === 13, 'Schaden vom Handy steht im laufenden Kampf');
    ok(await p.evaluate(async (id) => (await (await import('/src/core/db.ts')).db.entities.get(id)).data.tokens.find((x) => x.id === 'mira').hp, ids.map) === 13, 'und an der Figur auf der Karte');

    // ---- stage, back button, end of turn
    await q.getByRole('tab', { name: 'Bühne' }).click(); await q.locator('.rd-folge [aria-current]', { hasText: 'Mira' }).waitFor(); await q.waitForTimeout(1500); await f.shot('handy-buehne');
    const cam = await q.evaluate(() => { const k = window.__tisch, c = document.querySelector('.st-tisch').getBoundingClientRect(); return [(3.5 - k.cam.x) * k.cam.zoom / c.width, (5.5 - k.cam.y) * k.cam.zoom / c.height]; }); ok(cam.every((v) => v > 0.05 && v < 0.95), `Die eigene Figur ist im Bild (${cam.map((v) => v.toFixed(2))})`);
    await q.setViewportSize({ width: 800, height: 390 }); await q.waitForTimeout(500); await f.shot('handy-quer'); const hoch = (await q.locator('.rd-bild').boundingBox()).height; ok(hoch > 180, `Quer bleibt Platz für die Karte (${Math.round(hoch)} px)`); await q.setViewportSize({ width: 390, height: 800 });
    await q.evaluate(() => history.back()); await q.locator('.rd-leben').waitFor(); await q.evaluate(() => history.back()); await q.getByText('Noch einmal Zurück').waitFor(); ok(true, 'Zurück führt zum Bogen und fragt vor dem Verlassen nach');
    await q.getByRole('button', { name: 'Zug beenden' }).click(); await q.getByText('Du bist dran').waitFor({ state: 'detached' }); await bis(async () => { const c = (await kampf()).data; return c.combatants[c.turn].entityId !== ids.hero; }, 'Zug vom Handy beendet');

    ok(!/GEHEIM|7331/.test(bytes), 'Kein Geheimnis und keine Rüstungsklasse in der Leitung'); ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Kein Querrollen');
    ok(!f.errors.length && !t.errors.length, `keine Fehler ${[...f.errors, ...t.errors].slice(0, 3).join(' | ')}`); await f.close(); await t.close();
  } finally { await relay.close?.(); }
};
