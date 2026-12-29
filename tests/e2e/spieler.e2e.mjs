import { startServer } from '../../server/index.mjs';
import { BASE } from './lib.mjs';

/** Beamer window, then a round over the relay: join, choose, roll, move, chat, reconnect. Listens to every byte the phone gets. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const dm = await open('#/m/spieler');
    const ids = await dm.page.evaluate(async () => {
      const { createEntity, updateEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), { saveAsset } = await import('/src/core/assets.ts');
      const campaignId = useApp.getState().campaignId;
      const c = document.createElement('canvas'); c.width = 1000; c.height = 600; const g = c.getContext('2d'); g.fillStyle = '#6b5a44'; g.fillRect(0, 0, 1000, 600); g.fillStyle = '#8f7a5a'; for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) g.fillRect(i * 50, j * 50, 50, 50); g.fillStyle = '#ff00ff'; g.fillRect(800, 100, 150, 400);
      const pic = await saveAsset(await new Promise((r) => c.toBlob(r, 'image/png')), { name: 'Boden' });
      const old = document.createElement('i'); old.remove();
      const hero = await createEntity('character', { name: 'Mira Funkenlied', campaignId, secret: 'GEHEIM erbt den Thron', data: { species: 'Elf', classes: [{ id: 'magier', name: 'Magierin', level: 3, hitDie: 6 }], hp: 14, maxHp: 18, abilities: { str: 8, dex: 14, con: 13, int: 17, wis: 12, cha: 10 }, skills: { 'arkane-kunde': 1, wahrnehmung: 1 }, saves: ['int', 'wis'], resources: [{ id: 'r', name: 'Arkane Erholung', max: 2, used: 0, per: 'lang' }], conditions: [], inventory: [{ id: 'd', name: 'Dolch', qty: 1, equipped: true }] } });
      await updateEntity(campaignId, { data: { party: [hero.id], subtitle: 'Der lange Winter' } });
      const wirt = await createEntity('npc', { name: 'Berta Humpen', campaignId, visibility: 'players', secret: 'GEHEIM Spionin', summary: 'GEHEIM arbeitet für den Feind', body: 'Lacht laut, schenkt reichlich ein.', data: { job: 'Wirtin' } });
      const map = await createEntity('map', { name: 'GEHEIM Drachenhöhle', campaignId, data: { w: 20, h: 12, cell: 50, background: { assetId: pic.id }, walls: [{ id: 'GEHEIM-t', a: [8, 0], b: [8, 12], kind: 'geheimtuer' }], fog: { enabled: true, ops: [{ k: 'rechteck', v: true, a: [0, 0], b: [12, 12] }] }, tokens: [{ id: 't1', x: 3.5, y: 5.5, size: 1, name: 'Mira', side: 'held', entityId: hero.id, hp: 14, maxHp: 18 }, { id: 't2', x: 5.5, y: 3.5, size: 1, name: 'Goblin', side: 'gegner', hp: 7, maxHp: 7 }, { id: 't3', x: 6.5, y: 7.5, size: 1, name: 'GEHEIM Schleicher', side: 'gegner', hidden: true }] } });
      return { hero: hero.id, map: map.id, wirt: wirt.id };
    });
    const stage = (p) => dm.page.evaluate(async (x) => { const { setStage } = await import('/src/core/stage.ts'); await setStage({ entityId: null, assetId: null, title: undefined, text: undefined, ...x }); }, p);

    // ---- beamer
    const beamer = await dm.ctx.newPage(); await beamer.setViewportSize({ width: 1280, height: 720 });
    await beamer.goto(`${BASE}#/spieler`); await beamer.waitForSelector('.rd-mitte h1');
    const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null);
    await beamer.waitForTimeout(1300); await shot(beamer, 'beamer-titel');
    ok((await beamer.textContent('.rd-mitte h1')).length > 3, 'Beamer zeigt den Titel');
    await stage({ mode: 'dialog', entityId: ids.wirt, text: 'Setzt euch, der Eintopf ist noch heiß!' });
    await beamer.waitForSelector('.rd-rede p'); await beamer.waitForTimeout(1500); await shot(beamer, 'beamer-dialog');
    ok(!(await beamer.content()).includes('GEHEIM'), 'Beamer kennt keine Geheimnisse der Person');
    await dm.page.evaluate(async () => { const { roll } = await import('/src/core/dice.ts'); roll('1d20+3', { label: 'Geheimwurf', secret: true }); roll('1d20+5', { label: 'Wahrnehmung', by: 'Mira', manual: [20] }); });
    await beamer.waitForSelector('.rd-wurf'); await beamer.waitForTimeout(700); await shot(beamer, 'beamer-wurf');
    ok((await beamer.textContent('.rd-wurf')).includes('25') && !(await beamer.content()).includes('Geheimwurf'), 'Offener Wurf erscheint, geheimer nicht');
    await stage({ mode: 'karte', mapId: ids.map });
    await beamer.waitForSelector('.rd-karte canvas'); await beamer.waitForTimeout(1500); await shot(beamer, 'beamer-karte');
    await stage({ mode: 'titel' });
    await dm.page.bringToFront(); await dm.page.waitForTimeout(900); await dm.shot('leitung-zu');

    // ---- round
    await dm.page.getByRole('button', { name: 'Runde öffnen' }).click(); await dm.page.waitForSelector('[role=alert]');
    ok(true, 'Ohne Server sagt die App ehrlich Bescheid');
    dm.errors.splice(0);
    await dm.page.getByLabel(/Adresse des Servers/).fill(server); await dm.page.getByRole('button', { name: 'Runde öffnen' }).click();
    await dm.page.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? ''));
    const code = await dm.page.textContent('.rd-code strong');
    const p = await open(`#/spieler/${code}?server=${server}`, { width: 400, height: 800, campaign: false, touch: true });
    let bytes = ''; p.page.on('websocket', (ws) => ws.on('framereceived', (f) => { bytes += f.payload; }));
    await shot(p.page, 'handy-tuer');
    await p.page.getByLabel('Dein Name').fill('Lea'); await p.page.getByRole('button', { name: 'Beitreten' }).click();
    await p.page.getByRole('button', { name: /Mira Funkenlied/ }).click(); await p.page.waitForSelector('.rd-leben');
    ok(true, 'Beitreten und Figur wählen');
    await p.page.waitForTimeout(500); await shot(p.page, 'handy-held');
    await p.page.getByRole('button', { name: '1 Schaden' }).click(); await p.page.waitForFunction(() => document.querySelector('.rd-leben strong')?.textContent === '13');
    ok((await dm.page.evaluate(async (id) => (await (await import('/src/core/db.ts')).db.entities.get(id)).data.hp, ids.hero)) === 13, 'Schaden landet im echten Bogen');
    await p.page.getByRole('tab', { name: 'Proben' }).click(); await p.page.getByRole('button', { name: 'Intelligenz würfeln' }).click(); await p.page.waitForSelector('.rd-ergebnis');
    ok((await p.page.textContent('.rd-ergebnis')).includes('Intelligenz'), 'Wurf vom Handy');
    await p.page.getByRole('button', { name: 'Bereit' }).click(); await dm.page.waitForSelector('.rd-punkt.bereit'); await p.page.getByRole('button', { name: 'Melden' }).click(); await dm.page.waitForSelector('.rd-person.meldet');
    ok(true, 'Bereit und Melden kommen an');
    // ---- map and movement
    await stage({ mode: 'karte', mapId: ids.map }); await p.page.getByRole('tab', { name: 'Bühne' }).click();
    await p.page.waitForSelector('.rd-geraet .st-tisch canvas'); await p.page.waitForTimeout(1500); await p.page.getByRole('button', { name: 'Ganze Karte' }).click(); await p.page.waitForTimeout(900); await shot(p.page, 'handy-karte');
    const box = await p.page.locator('.rd-geraet .st-tisch').boundingBox(), cam = await p.page.evaluate(() => window.__tisch.cam), at = (x, y) => [box.x + (x - cam.x) * cam.zoom, box.y + (y - cam.y) * cam.zoom];
    const drag = async (a, b) => { await p.page.mouse.move(...at(...a)); await p.page.mouse.down(); await p.page.mouse.move(...at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), { steps: 4 }); await p.page.mouse.move(...at(...b), { steps: 4 }); await p.page.mouse.up(); await p.page.waitForTimeout(700); };
    const pos = () => dm.page.evaluate(async (id) => { const t = (await (await import('/src/core/db.ts')).db.entities.get(id)).data.tokens[0]; return `${t.x},${t.y}`; }, ids.map);
    await drag([3.5, 5.5], [6.5, 5.5]); ok((await pos()) === '6.5,5.5', `Eigene Figur gezogen (${await pos()})`);
    await drag([6.5, 5.5], [10.5, 5.5]); ok((await pos()) === '6.5,5.5', 'Die Geheimtür hält auf wie eine Wand');
    // ---- chat, poll, call, reconnect
    await p.page.getByRole('tab', { name: 'Runde' }).click(); await p.page.getByLabel('Nachricht').fill('Wir gehen rein!'); await p.page.getByRole('button', { name: 'Senden' }).click();
    await dm.page.waitForFunction(() => document.querySelector('.rd-chat')?.textContent.includes('Wir gehen rein!')); ok(true, 'Nachricht kommt an');
    await dm.page.getByLabel('Frage').fill('In die Mine?'); await dm.page.waitForTimeout(100); await dm.page.getByRole('button', { name: 'Abstimmen lassen' }).click(); await p.page.getByRole('button', { name: 'Ja', exact: true }).click(); await dm.page.getByRole('button', { name: 'Auflösen' }).click(); await p.page.waitForSelector('.rd-wahl'); ok(true, 'Abstimmung');
    await p.page.waitForTimeout(400); await shot(p.page, 'handy-runde'); await dm.page.waitForTimeout(300); await dm.shot('leitung-offen');
    await dm.page.getByRole('button', { name: 'Alle zusammenrufen' }).click(); await p.page.waitForSelector('.rd-ruf'); await p.page.getByRole('button', { name: 'Ich komme' }).click(); ok(true, 'Alle zusammenrufen');
    await p.page.reload(); await p.page.waitForSelector('.rd-leben'); ok((await p.page.textContent('.rd-leben strong')) === '13', 'Nach dem Neuladen ist alles wieder da');
    await p.page.getByRole('tab', { name: 'Wissen' }).click(); await p.page.getByRole('button', { name: /Berta/ }).click(); await p.page.waitForTimeout(300); await shot(p.page, 'handy-wissen');
    // ---- only for one person, a map with sight, the widget, throwing out
    await dm.page.evaluate(async (c) => { const { createEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); await createEntity('handout', { name: 'Zerknüllter Zettel', campaignId: useApp.getState().campaignId, secret: 'GEHEIM', data: { text: 'Traue dem Müller nicht.', solution: 'GEHEIM Lösung' } }); }, 0);
    await dm.page.getByRole('button', { name: 'Lea verwalten' }).click(); await dm.page.getByLabel('Geheime Nachricht an Lea').fill('Du hörst ein Flüstern.'); await dm.page.locator('.rd-person').getByRole('button', { name: 'Senden' }).click();
    await dm.page.locator('.rd-person').getByLabel('Handout suchen').click(); await dm.page.getByText('Zerknüllter Zettel').click(); await dm.page.waitForTimeout(200); await dm.shot('leitung-person'); await dm.page.getByRole('button', { name: 'Zustecken' }).click();
    await p.page.locator('.rd-abschrift').waitFor(); await shot(p.page, 'handy-zettel'); ok(true, 'Handout nur für eine Person');
    await p.page.keyboard.press('Escape'); await p.page.getByRole('tab', { name: 'Runde' }).click(); await p.page.getByText('Du hörst ein Flüstern.').waitFor(); ok(true, 'Geheime Nachricht');
    await dm.page.evaluate(async (id) => { const { updateEntity } = await import('/src/core/db.ts'); await updateEntity(id, (m) => { m.data.vision = true; m.data.fog = { enabled: false, ops: [] }; m.data.ambient = 1; m.data.tokens.push({ id: 't9', x: 15.5, y: 5.5, size: 1, name: 'GEHEIM hinter der Wand', side: 'gegner' }); }); }, ids.map);
    await p.page.getByRole('tab', { name: 'Bühne' }).click(); await p.page.waitForTimeout(2500); await shot(p.page, 'handy-sicht');
    ok(await p.page.locator('.rd-geraet .st-tisch canvas').count(), 'Karte mit Sicht erscheint');
    // ---- a sheet in another script, and a camera move
    const tafel = await dm.page.evaluate(async () => { const { createEntity } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'); return (await createEntity('handout', { name: 'Steintafel', campaignId: useApp.getState().campaignId, body: 'GEHEIM Übersetzung', data: { style: 'pergament', title: 'Tafel am Tor', language: 'zwergisch', text: 'Unter der Brücke\nliegt Gold, 12 Barren!' } })).id; });
    await stage({ mode: 'handout', entityId: tafel }); await p.page.waitForSelector('.rd-geraet .ho-schrift path'); await p.page.waitForTimeout(1500); await shot(p.page, 'handy-schrift');
    ok(!bytes.includes('Unter der Br') && !(await p.page.locator('.rd-geraet .ho-uebersetzung').count()), 'Fremde Schrift kommt als Zeichen, ohne Klartext');
    const bild = await dm.page.evaluate(async (id) => (await (await import('/src/core/db.ts')).db.entities.get(id)).data.background.assetId, ids.map), x = () => beamer.evaluate(() => { const i = document.querySelector('.rd-ebene.kommt .rd-fahrt'); return i ? new DOMMatrix(getComputedStyle(i).transform).a : 0; });
    await stage({ mode: 'bild', assetId: bild, camera: { x: .5, y: .5, zoom: 1 } }); await dm.page.waitForTimeout(120); await stage({ mode: 'bild', assetId: bild, camera: { x: .5, y: .5, zoom: 1.25 } });
    await beamer.bringToFront(); await beamer.waitForSelector('.rd-ebene.kommt .rd-fahrt'); await beamer.waitForTimeout(1500); const a = await x(); await beamer.waitForTimeout(2500); const b = await x(); ok(a >= 1 && b > a && b < 1.25, `Kamera fährt (${a.toFixed(3)} bis ${b.toFixed(3)})`); await dm.page.bringToFront();
    await dm.page.evaluate(() => { location.hash = '#/'; }); await dm.page.waitForTimeout(900);
    ok((await p.page.locator('.rd-band').count()) === 0, 'Die Runde läuft weiter, wenn die Spielleitung die Seite wechselt');
    await dm.page.evaluate(() => { location.hash = '#/m/spieler'; }); await dm.page.getByRole('button', { name: 'Lea verwalten' }).click();
    const raus = dm.page.locator('.rd-person').getByRole('button', { name: 'Entfernen' }); await raus.click(); await dm.page.locator('.rd-person .mehr .reihe').last().getByRole('button').last().click();
    await p.page.waitForSelector('.rd-tuer [role=alert]'); await shot(p.page, 'handy-raus'); ok(true, 'Entfernen');
    ok(bytes.length > 2000 && !bytes.includes('GEHEIM') && !bytes.includes('geheimtuer'), `Kein Geheimnis in ${Math.round(bytes.length / 1000)} kB an das Handy`);
    await dm.page.evaluate(() => { location.hash = '#/m/spieler'; });
    await dm.page.setViewportSize({ width: 400, height: 800 }); await dm.page.waitForTimeout(400); await dm.shot('leitung-schmal');
    // the fresh tab of the dev server warns once when a socket closes in the middle of the reload
    for (const x of [p, dm]) for (let i = x.errors.length - 1; i >= 0; i--) if (/WebSocket is closed|ERR_/.test(x.errors[i])) x.errors.splice(i, 1);
  } finally { await relay.close(); }
};
