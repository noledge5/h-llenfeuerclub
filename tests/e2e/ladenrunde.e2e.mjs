import { startServer } from '../../server/index.mjs';
import { BASE } from './lib.mjs';
/** Shopping and bidding by phone over the relay: the group taps, the game master says yes, and nobody learns what lies under the counter. */
export default async ({ open, ok }) => {
  const relay = await startServer({ port: 0, host: '127.0.0.1' }), server = `127.0.0.1:${relay.port}`;
  try {
    const dm = await open('#/'), d = dm.page, shot = (p, n) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : null);
    await d.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); location.hash = '#/m/spieler'; }); await d.addStyleTag({ content: '.au-post { display: none !important }' });
    await d.getByText('Zum ersten Mal?').click(); await d.getByLabel(/Adresse des Servers/).fill(server); await d.getByRole('button', { name: 'Runde öffnen' }).click(); await d.waitForFunction(() => /^[A-Z]{6}$/.test(document.querySelector('.rd-code strong')?.textContent ?? '')); const code = await d.textContent('.rd-code strong');
    const t = await open(`#/spieler/${code}?server=${server}`, { width: 390, height: 780, campaign: false, touch: true }), lea = t.page; let bytes = ''; lea.on('websocket', (ws) => ws.on('framereceived', (f) => { bytes += f.payload; }));
    await lea.getByLabel('Dein Name').fill('Lea'); await lea.getByRole('button', { name: 'Beitreten' }).click(); await lea.locator('.rd-tasten').waitFor();
    const db = (f, a) => d.evaluate(`(async()=>{const { db, updateEntity } = await import('/src/core/db.ts'); const get = (i) => db.entities.get(i); return (${f})(${JSON.stringify(a ?? null)}, { db, get, updateEntity }); })()`);
    await d.getByRole('button', { name: 'Lea verwalten' }).click(); await d.locator('.rd-person').getByRole('combobox').first().selectOption({ label: 'Thora Eisenfaust' }).catch(async () => { const o = await d.locator('.rd-person select option').allTextContents(); await d.locator('.rd-person select').first().selectOption({ index: Math.min(1, o.length - 1) }); }); await d.waitForTimeout(400);
    // the market behind the curtain, with something hidden under the counter
    await d.evaluate(async () => { const { createEntity, updateEntity } = await import('/src/core/db.ts'); await createEntity('item', { id: 'lib-geheim', campaignId: null, name: 'GEHEIM Drachengift', data: { category: 'trank', price: 40, unidentified: { name: 'Trübes Fläschchen' } } }); await updateEntity('bsp-laden-vorhang', (e) => { e.data.stock.push({ id: 'v9', itemId: 'lib-geheim', name: 'GEHEIM Drachengift', price: 40, qty: 1 }); }); });
    await d.evaluate(async () => { const { showShop } = await import('/src/modules/handel/aktionen.ts'); await showShop('bsp-laden-vorhang'); });
    await lea.getByText(/Ihr seid im Laden/).waitFor(); await shot(lea, 'lr-ruf'); await lea.getByRole('tab', { name: 'Bühne' }).click(); await lea.locator('.hd-theke.handy .hd-regal li').first().waitFor(); await lea.waitForTimeout(400); await shot(lea, 'lr-laden');
    ok(!bytes.includes('Kopie des Rabensiegels'), 'Was unter dem Ladentisch liegt, kommt auf keinem Handy an'); ok(await lea.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Der Laden passt aufs Handy');
    ok(await lea.getByRole('button', { name: /^Trübes Fläschchen/ }).isVisible() && !bytes.includes('GEHEIM'), 'Unerkannte Ware aus der Bibliothek verrät ihren Namen nicht');
    await lea.locator('.hd-regal').getByRole('button', { name: /^Gefälschter Passierschein/ }).tap(); await d.waitForFunction(async () => (await (await import('/src/core/db.ts')).db.entities.get('bsp-laden-vorhang')).data.wishes?.length === 1); ok(true, 'Wunsch vom Handy liegt auf der Theke');
    await d.evaluate(() => { location.hash = '#/m/handel/bsp-laden-vorhang'; }); await d.getByText('Gefälschter Passierschein').first().waitFor(); await d.waitForTimeout(500); await shot(d, 'lr-theke'); { const tags = (p) => p.locator('.hd-regal li').evaluateAll((l) => Object.fromEntries(l.map((x) => [x.querySelector('.hd-name')?.textContent, x.querySelector('.hd-preis')?.textContent]))), a = await tags(lea), b = await tags(d); ok(Object.keys(a).length > 4 && Object.entries(a).every(([n, x]) => n === 'Trübes Fläschchen' || b[n] === x), `Handy und Theke nennen dieselben Preise ${JSON.stringify(a)}`); }
    const before = await db(`async (_, x) => (await x.get('bsp-laden-vorhang')).data.gold`); await d.locator('.hd-wuensche').getByRole('button', { name: /Verkaufen|Kaufen|Ja/ }).first().click(); await d.waitForTimeout(700); ok((await db(`async (_, x) => (await x.get('bsp-laden-vorhang')).data.gold`)) > before, 'Verkauft wird erst mit dem Ja der Spielleitung');
    await d.evaluate(async () => { const { db, updateEntity } = await import('/src/core/db.ts'); for (const h of await db.entities.where('kind').equals('character').toArray()) await updateEntity(h.id, (e) => { e.data.coins = { ...(e.data.coins ?? {}), gm: 300 }; }); });
    // auction
    await d.evaluate(async () => { const { startAuction } = await import('/src/modules/handel/aktionen.ts'), { db } = await import('/src/core/db.ts'); const s = await db.entities.get('bsp-laden-vorhang'); await startAuction(s, s.data.stock.find((w) => w.id === 'v2')); });
    await lea.locator('.hd-podium').waitFor(); await shot(lea, 'lr-auktion'); await lea.locator('.hd-podium').getByRole('button').first().tap(); await lea.getByText('Das ist dein Gebot').waitFor({ timeout: 6000 }).then(() => ok(true, 'Gebot vom Handy zählt'), () => ok(false, 'Gebot vom Handy zählt'));
    ok(!/"limit"|"bidders"/.test(bytes), 'Obergrenzen der anderen bleiben geheim');
    // the castle
    await d.evaluate(async () => { const { showFort } = await import('/src/modules/festungen/aktionen.ts'); await showFort('bsp-festung-rabenwacht'); }); await lea.locator('.fe-panorama .fe-burg').waitFor(); await lea.waitForTimeout(1300); await shot(lea, 'lr-burg'); ok(!/Brunnen der Burg|"mood"|"troops"/.test(bytes), 'Burg am Handy, ohne Kasse und Geheimnis');
    for (const x of [dm, t]) ok(!x.errors.length, `keine Fehler ${x.errors.slice(0, 2).join(' | ')}`); await t.close(); await dm.close();
  } finally { await relay.close?.(); }
};
