// World book: start page, article, state, visibility, codex, atlas, network, family tree.
export async function seedWorld(page) {
  return page.evaluate(async () => {
    const { createEntity } = await import('/src/core/db.ts');
    const { useApp } = await import('/src/core/store.ts');
    const c = useApp.getState().campaignId, mk = (k, name, data = {}, rest = {}) => createEntity(k, { name, campaignId: c, data, ...rest });
    const kont = await mk('place', 'Aschmark', { type: 'kontinent', climate: 'rau' }, { body: 'Ein alter Kontinent.' });
    const reich = await mk('place', 'Krone von Vael', { type: 'reich', parentId: kont.id, government: 'Wahlkönigtum' });
    const tal = await mk('place', 'Nebeltal', { type: 'region', parentId: reich.id, climate: 'feucht' }, { summary: 'Ein Tal, das morgens verschwindet.' });
    const dorf = await mk('place', 'Eschenfurt', { type: 'dorf', parentId: tal.id, population: 340, government: 'Schulzin Marthe', climate: 'kühl, viel Regen', knownFor: 'Glocken aus schwarzem Erz', state: 'bedroht' }, { summary: 'Ein Dorf an der Furt, in dem niemand nach Einbruch der Nacht läutet.', body: 'Die Häuser stehen so dicht, als wollten sie sich wärmen. Über der Furt hängt die [[Schwarze Glocke]], und [[Marthe Kessler]] trägt den einzigen Schlüssel.\n\nIm Wirtshaus [[Zum halben Kahn]] erzählt man von der [[Grube Dreizehn]].', secret: 'Unter dem Altar liegt der Eingang zur [[Grube Dreizehn]].' });
    await mk('place', 'Zum halben Kahn', { type: 'gebaeude', parentId: dorf.id }, { summary: 'Wirtshaus mit schiefem Boden.' });
    await mk('place', 'Glockenturm', { type: 'wahrzeichen', parentId: dorf.id });
    await mk('place', 'Dornwald', { type: 'wildnis', parentId: tal.id });
    const m = await mk('npc', 'Marthe Kessler', { job: 'Schulzin', placeId: dorf.id }), g = await mk('npc', 'Gregor Kessler', { job: 'Müller', placeId: dorf.id, relations: [{ to: m.id, type: 'Ehe', value: 40 }] });
    const l = await mk('npc', 'Lene Kessler', { job: 'Lehrling', placeId: dorf.id, relations: [{ to: m.id, type: 'Elternteil', value: 50 }, { to: g.id, type: 'Elternteil', value: 10 }] });
    await mk('npc', 'Alma Rauch', { status: 'tot', relations: [{ to: m.id, type: 'Kind', value: 0 }] });
    await mk('npc', 'Till Kessler', { job: 'Glöckner', relations: [{ to: m.id, type: 'Elternteil', value: 0 }] });
    const f = await mk('faction', 'Die Stillen', { type: 'Geheimbund', seatId: dorf.id, leaderId: g.id });
    await mk('quest', 'Wer läutet nachts?', { type: 'haupt', status: 'aktiv', placeId: dorf.id, giverId: m.id, goals: [] });
    await mk('lore', 'Orvane', { type: 'gott', domain: 'Glut und Heimkehr', symbol: 'Flamme in einer Hand', commandments: 'Lösche kein fremdes Feuer.\nKehre heim.' }, { visibility: 'players', summary: 'Göttin der Herdfeuer.', body: 'Man ruft [[Orvane]] an, wenn jemand auf dem Heimweg ist. Ihr Feind wohnt in der [[Grube Dreizehn]].' });
    await mk('lore', 'Haus Kessler', { type: 'haus', headId: m.id, motto: 'Wir halten den Klöppel.' });
    const hero = await mk('character', 'Mirna', {});
    return { dorf: dorf.id, tal: tal.id, lene: l.id, f: f.id, hero: hero.id, c };
  });
}
const get = (page, id) => page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); return db.entities.get(i); }, id);

export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen'), { page } = t, go = async (h, wait = 700) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(wait); };
  const id = await seedWorld(page);
  await go('#/m/welt', 1500); await t.shot('titel');
  ok(await page.getByText('Orte ohne Beschreibung').isVisible(), 'start page lists gaps');
  const red = page.locator('.welt-rot', { hasText: 'Grube Dreizehn' });
  await red.getByRole('button', { name: 'Ort' }).click(); await page.waitForTimeout(500);
  ok(!(await red.count()), 'a red link becomes a place with one click');
  await go(`#/m/welt/${id.dorf}`); await t.shot('artikel');
  ok(await page.getByRole('heading', { name: 'Personen hier' }).isVisible(), 'people of the place are listed');
  await page.getByRole('button', { name: 'Ändern' }).click(); await page.getByRole('button', { name: 'Zerstört' }).click(); await page.getByLabel('Was ist passiert?').fill('Die Glocke fiel.'); await page.getByRole('button', { name: 'Eintragen' }).click(); await page.waitForTimeout(300);
  ok((await get(page, id.dorf)).data.stateLog.length === 2, 'state change keeps the history');
  await page.getByRole('button', { name: 'Einzelne' }).click(); await page.getByRole('button', { name: 'Mirna' }).click(); await page.waitForTimeout(300);
  ok((await get(page, id.dorf)).knownBy?.includes(id.hero), 'a single character may know the place');
  await page.getByRole('button', { name: 'Bearbeiten' }).click(); await page.waitForTimeout(200); await t.shot('artikel-schreiben');
  // drag the village from the valley to the top level
  const grip = await page.getByRole('button', { name: 'Eschenfurt verschieben' }).boundingBox(); await page.mouse.move(grip.x + 10, grip.y + 10); await page.mouse.down(); await page.mouse.move(grip.x, grip.y + 30, { steps: 4 });
  const wald = await page.locator('.welt-ast', { hasText: 'Dornwald' }).boundingBox(); await page.mouse.move(wald.x + 90, wald.y + 20, { steps: 6 }); await t.shot('ziehen'); await page.mouse.up(); await page.waitForTimeout(400);
  ok((await get(page, id.dorf)).data.parentId !== id.tal, 'a place moves by drag and drop');
  await go('#/m/welt?ansicht=kodex'); const all = await page.locator('main').innerText();
  ok(all.includes('Orvane') && !all.includes('Eschenfurt'), 'codex shows only what everybody knows');
  await page.getByRole('button', { name: 'Mirna' }).click(); await page.waitForTimeout(300); const one = await page.locator('main').innerText(); await t.shot('kodex');
  ok(one.includes('Eschenfurt') && !one.includes('Unter dem Altar') && !one.includes('Schulzin Marthe'), 'codex of one character has the place, no secret, no hidden facts');
  await go('#/m/welt?ansicht=karte', 1200); await t.shot('karte-wahl');
  await page.getByRole('button', { name: 'Diese Welt nehmen' }).click(); await page.waitForSelector('.welt-atlas-bild', { timeout: 15000 }); await page.waitForTimeout(600);
  const set = async (name, x, y) => { await page.locator('.welt-atlas-rand .welt-zeile', { hasText: name }).click(); const b = await page.locator('.welt-atlas-bild').boundingBox(); await page.mouse.click(b.x + b.width * x, b.y + b.height * y); await page.waitForTimeout(300); };
  await set('Krone von Vael', .3, .35); await set('Nebeltal', .55, .6); await set('Eschenfurt', .7, .4);
  await page.getByRole('button', { name: 'Gruppe hierher' }).click(); await page.waitForTimeout(500); await t.shot('karte');
  ok((await get(page, id.dorf)).data.pin?.mapId && (await get(page, id.c)).data.locationId === id.dorf, 'pin set, party moved');
  ok(await page.locator('.welt-gruppe').isVisible(), 'party marker on the map');
  await go('#/m/welt?ansicht=netz', 1500); await t.shot('netz');
  ok(/mit \d\d Einträgen/.test(await page.locator('.welt-netz canvas').getAttribute('aria-label')), 'network has nodes');
  ok(await page.evaluate(() => { const c = document.querySelector('.welt-netz canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i]) n++; return n > 300; }), 'network is painted');
  await go(`#/m/welt?ansicht=netz&fokus=${id.f}`, 1000); await t.shot('netz-fokus');
  await go(`#/m/welt?ansicht=stamm&fokus=${id.lene}`); await t.shot('stammbaum');
  ok((await page.locator('.welt-ahne').count()) === 5, 'family tree shows three generations');
  await go('#/m/welt?ansicht=wissen&typ=gott'); await t.shot('wissen');
  await go('#/m/zentrale'); await go('#/', 1200); await t.shot('start');
  await page.setViewportSize({ width: 400, height: 800 });
  for (const [n, h] of [['titel', '#/m/welt'], ['artikel', `#/m/welt/${id.dorf}`], ['orte', '#/m/welt?ansicht=orte'], ['karte', '#/m/welt?ansicht=karte'], ['netz', '#/m/welt?ansicht=netz'], ['kodex', '#/m/welt?ansicht=kodex']]) { await go(h, 900); await t.shot(`klein-${n}`); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no sideways scrolling at 400 px: ${n}`); }
};
