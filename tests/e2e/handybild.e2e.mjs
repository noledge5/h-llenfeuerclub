import { startServer } from '../../server/index.mjs';
import { BASE } from './lib.mjs';

/** A picture from a player's phone: shrink, cut, send in pieces, the game master's yes, token and sheet, undo, no, companion, right taken away. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const t = await open('#/m/spieler'), p = t.page; p.setDefaultTimeout(9000);
    const ids = await p.evaluate(async () => {
      const { createEntity, updateEntity, db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), { heroToken } = await import('/src/modules/spieltisch/beispiel.ts'), { setStage } = await import('/src/core/stage.ts'), campaignId = useApp.getState().campaignId;
      const mk = (name) => createEntity('character', { name, campaignId, data: { classes: [{ id: 'waldlaeufer', name: 'Waldläuferin', level: 3, hitDie: 10 }], hp: 20, maxHp: 20, abilities: { str: 12, dex: 14, con: 12, int: 10, wis: 14, cha: 10 } } }), hero = await mk('Mira'), zwei = await mk('Tarek');
      const wolf = await createEntity('monster', { name: 'Wolf', campaignId, data: { ac: 13, hp: 11, abilities: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 }, speed: { gehen: 12 } } }), tier = await createEntity('npc', { name: 'Grauohr', campaignId, data: { statblockId: wolf.id, begleiter: { von: hero.id, art: 'begleiter', hp: 11, maxHp: 11 } } });
      await updateEntity(campaignId, { data: { party: [hero.id, zwei.id] } }); const map = await createEntity('map', { name: 'Wald', campaignId, data: { w: 16, h: 12, cell: 50, fog: { enabled: false, ops: [] }, ambient: 1, tokens: [{ ...heroToken(await db.entities.get(hero.id), [4.5, 5.5]), id: 'mira' }] } });
      await setStage({ mode: 'karte', mapId: map.id, entityId: null, assetId: null }); return { hero: hero.id, zwei: zwei.id, tier: tier.id, map: map.id };
    });
    const bis = async (fn, text) => { for (let i = 0; i < 90; i++) { if (await fn()) return ok(true, text); await p.waitForTimeout(100); } ok(false, text); };
    // a photo as phones make them: big, noisy, with a red face in the upper third
    const foto = Buffer.from(await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 2400; c.height = 3200; const g = c.getContext('2d'), im = g.createImageData(2400, 3200), d = new Uint32Array(im.data.buffer); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = 0xff000000 | (s >>> 8 & 0x3f3f3f) + 0x502010; } g.putImageData(im, 0, 0); g.fillStyle = '#ff2020'; g.beginPath(); g.arc(1200, 960, 420, 0, 7); g.fill();
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)); return (await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); })).split(',')[1];
    }), 'base64'), datei = { name: 'IMG_2041.jpg', mimeType: 'image/jpeg', buffer: foto };
    await p.getByLabel(/Adresse des Servers/).fill(server); await p.getByRole('button', { name: 'Runde öffnen' }).click(); await p.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await p.textContent('.rd-code strong');
    const handy = async (name, hero) => { const f = await open(`#/spieler/${code}?server=${server}`, { width: 390, height: 800, campaign: false, touch: true }), q = f.page; q.setDefaultTimeout(12000); let bytes = 0, text = '', groesste = 0; q.on('websocket', (ws) => { ws.on('framereceived', (x) => { bytes += x.payload.length; text += String(x.payload).slice(0, 200); }); ws.on('framesent', (x) => { groesste = Math.max(groesste, x.payload.length); }); }); await q.getByLabel('Dein Name').fill(name); await q.getByRole('button', { name: 'Beitreten' }).click(); await q.getByRole('button', { name: hero }).click(); await q.locator('.rd-leben').waitFor(); return { ...f, q, bytes: () => bytes, groesste: () => groesste }; };
    const lea = await handy('Lea', /Mira/), tim = await handy('Tim', /Tarek/), q = lea.q, karte = p.locator('.rd-bildkarte');
    const stand = (id) => p.evaluate(async (x) => { const { db } = await import('/src/core/db.ts'), e = await db.entities.get(x), m = (await db.entities.where('kind').equals('map').toArray())[0], f = e.data.face && await db.assets.get(e.data.face); let rot = false; if (f) { const b = await createImageBitmap(f.blob), c = new OffscreenCanvas(1, 1), g = c.getContext('2d'); g.drawImage(b, b.width / 2, b.height / 2, 1, 1, 0, 0, 1, 1); rot = g.getImageData(0, 0, 1, 1).data[0] > 180; } return { image: e.image, face: e.data.face, rot, token: m.data.tokens[0].image }; }, id);
    const waehle = async () => { await q.getByRole('dialog').getByLabel('Bild wählen').setInputFiles(datei); await q.locator('.rd-portraet .zuschnitt img').waitFor(); };

    // ---- choose, cut, send
    await q.getByRole('button', { name: 'Porträt von Mira' }).click(); await q.getByText('Noch kein eigenes Bild').waitFor(); await lea.shot('handybild-leer'); await waehle(); await q.waitForTimeout(400); await lea.shot('handybild-ausschnitt');
    const vorher = tim.bytes(); await p.evaluate(() => { location.hash = '#/m/kampagnen'; }); await q.getByRole('button', { name: 'Abschicken' }).click(); await karte.waitFor(); ok(true, 'Das Bild liegt vor der Spielleitung, auf jeder Seite'); await q.getByText('liegt bei der Spielleitung').waitFor(); ok(true, 'Das Handy sagt, dass es wartet'); await p.waitForTimeout(500); await t.shot('handybild-karte');
    ok(lea.groesste() < 16384, `Kein Paket ist zu groß für den Server (${lea.groesste()})`); ok(!(await stand(ids.hero)).image && tim.bytes() - vorher < 20_000, 'Vor dem Ja bekommt niemand das Bild zu sehen');
    const roh = await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'), r = (await db.kv.toArray()).find((x) => x.key.startsWith('spieler:portraet-datei:')); const b = await createImageBitmap(r.value.blob); return { w: b.width, h: b.height, kb: Math.round(r.value.blob.size / 1000), exif: (await r.value.blob.text()).includes('Exif') }; }); ok(Math.max(roh.w, roh.h) <= 1024 && roh.kb <= 330 && !roh.exif, `Aus ${Math.round(foto.length / 1000)} kB werden ${roh.kb} kB (${roh.w} × ${roh.h})`);
    await karte.getByRole('button', { name: 'Bild groß ansehen' }).click(); await p.locator('.rd-bildgross').waitFor(); await p.keyboard.press('Escape'); await p.locator('.rd-bildgross').waitFor({ state: 'detached' }); ok(true, 'Vorher groß ansehen');

    // ---- yes
    await karte.getByRole('button', { name: 'Übernehmen' }).click(); await bis(async () => { const s = await stand(ids.hero); return s.image && s.rot && s.token === s.face; }, 'Bild am Bogen, Gesicht auf der Spielmarke'); await karte.waitFor({ state: 'detached' });
    await q.getByText('Neues Bild für Mira!').waitFor(); await q.locator('.rd-portraet img.gross').waitFor(); await q.waitForFunction(() => { const i = document.querySelector('.rd-kopf .bild img'); return i?.naturalWidth === 512 && i.naturalHeight === 512; }); ok(true, 'Das Handy zeigt das neue Porträt'); await q.waitForTimeout(300); await lea.shot('handybild-da');
    await tim.q.getByRole('tab', { name: 'Runde' }).click(); await tim.q.waitForFunction(() => [...document.querySelectorAll('.rd-mitspieler')].find((x) => x.textContent.includes('Mira'))?.querySelector('img')?.naturalWidth > 0); ok(true, 'und die anderen sehen es auch');
    await p.locator('.toast, [class*=meldung]').filter({ hasText: 'Mira hat ein neues Bild' }).getByRole('button', { name: 'Rückgängig' }).last().click(); await bis(async () => !(await stand(ids.hero)).face, 'Rückgängig nimmt es wieder weg');

    // ---- no, and the companion
    await waehle(); await q.getByRole('button', { name: 'Abschicken' }).click(); await karte.getByRole('button', { name: 'Ablehnen' }).click(); await q.getByText('hat die Spielleitung nicht genommen').waitFor(); ok(!(await stand(ids.hero)).image && !(await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.kv.toCollection().primaryKeys()).some((k) => k.startsWith('spieler:portraet-datei:')))), 'Abgelehnt: nichts geändert, Datei gelöscht');
    await q.evaluate(() => history.back()); await q.locator('.rd-portraet').waitFor({ state: 'detached' }); await q.getByRole('button', { name: 'Bild von Grauohr' }).click(); await waehle(); await q.getByRole('button', { name: 'Abschicken' }).click(); await karte.getByText('Neues Bild für Grauohr').waitFor(); await karte.getByRole('button', { name: 'Übernehmen' }).click(); await bis(async () => (await stand(ids.tier)).rot, 'Auch der Begleiter bekommt sein Bild'); await q.waitForFunction(() => document.querySelector('.rd-begleiter .bild img')?.naturalWidth > 0); await q.keyboard.press('Escape');

    // ---- a file that is no picture, a picture for somebody else, the right taken away
    await q.getByRole('tab', { name: 'Können' }).click(); await q.getByRole('button', { name: 'Eigenes Bild für Mira' }).click(); await q.getByRole('dialog').getByLabel('Bild wählen').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('kein Bild') }); await q.getByRole('alert').getByText('lässt sich nicht lesen').waitFor(); ok(true, 'Eine kaputte Datei wird erklärt'); await q.keyboard.press('Escape');
    await p.evaluate(async () => { const { aendereRunde } = await import('/src/modules/spieler/verwaltung.ts'); await aendereRunde((r) => ({ ...r, rechte: { ...r.rechte, portraet: false } })); }); await q.getByRole('button', { name: 'Eigenes Bild für Mira' }).waitFor({ state: 'detached' }); await q.getByRole('button', { name: 'Porträt von Mira' }).click(); await q.locator('.rd-portraet').waitFor(); ok(await q.getByRole('button', { name: 'Neues Bild wählen' }).count() === 0, 'Ohne das Recht gibt es keinen Knopf dafür');
    ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Kein Querrollen');
    const err = [...lea.errors, ...tim.errors, ...t.errors]; ok(!err.length, `keine Fehler ${err.slice(0, 3).join(' | ')}`); await lea.close(); await tim.close(); await t.close();
  } finally { await relay.close?.(); }
};
