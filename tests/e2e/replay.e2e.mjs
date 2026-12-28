// A fight is recorded, played back, shown on the beamer without secrets, and can be deleted.
import { BASE } from './lib.mjs';
import { gruppe } from './kampf.e2e.mjs';
/** A fight in a generated dungeon, played by the functions the buttons use. */
export async function gefecht(page, { ende = true } = {}) {
  await gruppe(page);
  return page.evaluate(async (ende) => {
    const { createEntity, updateEntity, db } = await import('/src/core/db.ts'), { useApp } = await import('/src/core/store.ts'), { emit } = await import('/src/core/bus.ts');
    const A = await import('/src/modules/kampf/aktionen.ts'), L = await import('/src/modules/kampf/logik.ts'), F = await import('/src/modules/kampf/filmTaten.ts'), campaignId = useApp.getState().campaignId, ruhe = (ms) => new Promise((r) => setTimeout(r, ms));
    const party = (await db.entities.get(campaignId)).data.party, ork = await db.entities.get('srd-monster-ork') ?? await db.entities.get('srd-monster-goblin'), map = await createEntity('map', { name: 'Krypta', campaignId, data: { w: 24, h: 14, type: 'dungeon', walls: [{ id: 'w1', a: [12, 0], b: [12, 6], kind: 'wand' }, { id: 't1', a: [12, 6], b: [12, 8], kind: 'tuer', open: false }, { id: 'w2', a: [12, 8], b: [12, 14], kind: 'wand' }] } });
    const k = await A.bereiteKampf({ campaignId, name: 'Hinterhalt des Grafen', gegner: [{ monsterId: 'srd-monster-goblin', count: 2 }, { monsterId: ork.id, count: 1, hidden: true }], party, mapId: map.id });
    const wer = async () => (await db.entities.get(k.id)).data.combatants, von = async (n) => (await wer()).find((c) => c.name === n), tk = (n, x, y) => updateEntity(map.id, (e) => { const t = e.data.tokens.find((q) => q.name === n); t.x = x; t.y = y; });
    const heimlich = (await wer()).find((c) => c.hidden).name;
    await updateEntity(map.id, (e) => { const orte = { Mira: [4.5, 5.5], Borin: [6.5, 7.5], Selma: [3.5, 8.5], Tarek: [5.5, 9.5], 'Goblin 1': [16.5, 5.5], 'Goblin 2': [17.5, 8.5], [heimlich]: [21.5, 3.5] }; for (const t of e.data.tokens) [t.x, t.y] = orte[t.name] ?? [t.x, t.y]; });
    await A.tu(k.id, (s) => ({ ...s, combatants: s.combatants.map((c, i) => ({ ...c, initiative: { Mira: 21, Borin: 18, 'Goblin 1': 15, Selma: 12, 'Goblin 2': 9, Tarek: 7 }[c.name] ?? 4 })).sort((a, b) => b.initiative - a.initiative) }), { undo: false });
    await A.tu(k.id, (s) => L.starte(s), { undo: false }); await ruhe(150);
    const wurf = async (total, label, wer, crit, secret) => { emit('dice.rolled', { id: `r${Math.random()}`, expr: '1W20+5', total, label, by: wer, crit, secret, dice: [{ sides: 20, value: crit ? 20 : Math.max(2, total - 5) }] }, campaignId); await ruhe(60); };
    const hieb = async (a, b, n, total, o = {}) => { const x = await von(a), y = await von(b); await wurf(total, `${a}: ${o.was ?? 'Hieb'} gegen ${b}`, a, o.krit ? 'treffer' : undefined, o.geheim); await A.tu(k.id, (s) => L.schaden(s, y.id, [{ betrag: n, typ: o.typ ?? 'hieb' }], { von: a, vonId: x.id, krit: o.krit })); await ruhe(60); };
    const weiter = async () => { await A.tu(k.id, (s) => L.naechster(s)); await ruhe(60); };
    await updateEntity(map.id, (e) => { e.data.walls.find((w) => w.id === 't1').open = true; }); await ruhe(250);
    await hieb('Mira', 'Goblin 1', 5, 17, { was: 'Langbogen', typ: 'stich' }); await weiter();
    for (const [x, y] of [[8.5, 7.5], [11.5, 7], [14.5, 7], [15.5, 5.5]]) { await tk('Borin', x, y); await ruhe(200); } await hieb('Borin', 'Goblin 1', 14, 26, { krit: true, was: 'Streitaxt' }); await weiter();
    if ((await von('Goblin 1')).dead && (await db.entities.get(k.id)).data.combatants[(await db.entities.get(k.id)).data.turn].name === 'Goblin 1') await weiter();
    emit('fx.play', { mapId: map.id, effect: 'feuer', from: [3.5, 8.5], to: [17.5, 8.5], r: 2 }, campaignId); await ruhe(80); await hieb('Selma', 'Goblin 2', 4, 15, { was: 'Feuerpfeil', typ: 'feuer' }); await weiter();
    await tk('Goblin 2', 15.5, 6.5); await ruhe(200); await hieb('Goblin 2', 'Borin', 6, 19, { was: 'Krummsäbel' }); await weiter(); await weiter();
    await hieb(heimlich, 'Selma', 17, 22, { was: 'Wurfspeer', typ: 'stich', geheim: true }); await weiter();
    const selma = await von('Selma'); await A.tu(k.id, (s) => L.heile(s, selma.id, 8, 'Tarek')); await ruhe(60); await hieb('Mira', 'Goblin 2', 9, 18, { was: 'Langbogen', typ: 'stich' });
    if (ende) { const o = await von(heimlich); await A.tu(k.id, (s) => L.beende(s, true), { undo: false }); } await ruhe(300); await F.filmFertig();
    return { id: k.id, map: map.id, heimlich, film: (await db.kv.get(`kampf-film:${campaignId}:${k.id}`))?.value };
  }, ende);
}
export default async ({ open, ok }) => {
  const t = await open('#/m/kampf'), p = t.page, k = await gefecht(p), f = k.film;
  ok(!!f && f.schritte.length > 20, `der Kampf ist aufgezeichnet (${f?.schritte.length} Schritte)`);
  ok(f.schritte.some((s) => s.weg && Object.values(s.weg)[0].length >= 4) && f.schritte.some((s) => s.d?.tueren) && f.schritte.some((s) => s.fx) && f.schritte.some((s) => s.w?.krit === 'treffer'), 'Weg, Tür, Effekt und Krit sind darin');
  const treffer = f.schritte.flatMap((s) => (s.t ?? []).filter((x) => x.art === 'schaden')); ok(treffer.length === 6 && treffer.every((x) => x.von), `jeder Treffer genau einmal, mit Namen (${treffer.length})`);
  await p.goto(`${BASE}#/m/kampf/${k.id}`); await p.getByRole('link', { name: 'Noch einmal ansehen' }).click();
  await p.locator('.film-wand').waitFor(); await p.locator('.film-titel').waitFor(); await p.locator('.st-tisch canvas').first().waitFor(); await t.shot('replay-anfang');
  const stand = () => p.locator('.film-wand').getAttribute('data-schritt').then(Number);
  ok(await p.waitForFunction(() => Number(document.querySelector('.film-wand').dataset.schritt) >= 3, null, { timeout: 12000 }).then(() => true, () => false), 'läuft von allein los');
  const m = p.locator('.film-momente button'); ok((await m.count()) >= 4, `Höhepunkte (${await m.count()})`);
  ok((await p.locator('.film-momente').innerText()).includes('Borin'), 'Borins Volltreffer steht dabei');
  await m.filter({ hasText: 'Borin' }).first().click(); await p.locator('.film-wurf.treffer').waitFor({ timeout: 6000 }).then(() => ok(true, 'der kritische Wurf ist groß zu sehen'), () => ok(false, 'der kritische Wurf ist groß zu sehen')); await t.shot('replay-krit'); await p.waitForTimeout(1700); await t.shot('replay-treffer');
  await p.locator('.film-play').focus(); await p.getByRole('button', { name: 'Anhalten' }).click(); const a = await stand(); await p.waitForTimeout(700); ok(await stand() === a, 'Anhalten hält an');
  await p.locator('.film-kopfzeile h1').click(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); const b = await stand(); ok(b === a + 1, `Pfeil nach rechts: ein Schritt vor (${a}, ${b})`); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); ok(await stand() === a, 'Pfeil nach links: ein Schritt zurück');
  await p.getByLabel('Stelle im Kampf').focus(); await p.keyboard.press('End'); await p.waitForTimeout(300); ok(await stand() === f.schritte.length, 'Ende-Taste springt ans Ende'); await t.shot('replay-ende');
  await p.getByRole('tab', { name: 'Wer tat was' }).click(); ok(/Borin[\s\S]*1 besiegt, 1 kritisch/.test(await p.locator('.film-wertung').innerText()), 'wer was getan hat'); ok(/Tarek[\s\S]*8 TP geheilt/.test(await p.locator('.film-wertung').innerText()), 'Heilung zählt für Tarek'); await t.shot('replay-leistung');
  await p.getByRole('tab', { name: 'Verlauf' }).click(); await p.locator('.film-verlauf button').nth(3).click(); await p.waitForTimeout(200); ok(await stand() < 12, 'eine Zeile im Verlauf springt dorthin');
  await p.locator('.film-tasten').getByText('Arena', { exact: true }).click(); await p.locator('.film-arena').waitFor(); ok(await p.locator('.film-arena li').count() === 7, 'Arena zeigt alle sieben'); await p.getByRole('tab', { name: 'Höhepunkte' }).click(); await m.filter({ hasText: 'Borin' }).first().click(); await p.locator('.film-kopf strong').first().waitFor({ timeout: 9000 }).catch(() => ok(false, 'Schaden fliegt in der Arena')); await t.shot('replay-arena');
  await p.locator('.film-tasten').getByText('Karte', { exact: true }).click();

  // the beamer: same moment, nothing secret
  const beamer = await t.ctx.newPage(); await beamer.setViewportSize({ width: 1280, height: 720 }); await beamer.goto(`${BASE}#/spieler`);
  await p.bringToFront(); await p.getByRole('button', { name: 'Auf Beamer zeigen' }).click(); await beamer.locator('.film-wand.offen').waitFor({ timeout: 8000 }).then(() => ok(true, 'läuft auf dem Beamer'), () => ok(false, 'läuft auf dem Beamer'));
  const pause = p.getByRole('button', { name: 'Anhalten' }); if (await pause.count()) await pause.click();
  let leck = ''; for (let i = 0; i <= f.schritte.length; i += 1) { await p.evaluate((x) => { const e = document.querySelector('.film-leiste input'); e.value = String(x); e.dispatchEvent(new Event('input', { bubbles: true })); }, 900 + i * 1400); await p.waitForTimeout(90); const x = await beamer.locator('body').innerText(); if (x.includes(k.heimlich) || x.includes('Grafen') || /\d+ von \d+/.test(x)) leck = x; }
  ok(!leck, `Verstecktes bleibt versteckt${leck && `: ${leck.slice(0, 200)}`}`);
  await p.locator('.film-momente button').filter({ hasText: 'Borin' }).first().click(); await beamer.locator('.film-wurf.treffer').waitFor({ timeout: 6000 }).catch(() => ok(false, 'Beamer zeigt den Krit')); await beamer.screenshot({ path: `${process.env.SHOTS ?? 'tests/out'}/replay-beamer.png` });
  await p.getByRole('button', { name: 'Vom Beamer nehmen' }).click(); await beamer.locator('.film-wand').waitFor({ state: 'detached', timeout: 5000 }).then(() => ok(true, 'und wieder herunter'), () => ok(false, 'und wieder herunter')); await beamer.close();

  // small, light, and gone
  await p.setViewportSize({ width: 400, height: 820 }); await p.waitForTimeout(500); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '400 px ohne Querrollen'); await t.shot('replay-400');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'pergament')); await p.waitForTimeout(400); await t.shot('replay-hell');
  const weg = p.getByRole('button', { name: 'Löschen' }); await weg.click(); await p.getByRole('button', { name: /Aufzeichnung löschen/ }).click(); await p.getByText('Die Aufzeichnung ist gelöscht').waitFor({ timeout: 4000 }).catch(() => ok(false, 'Aufzeichnung löschen'));
  ok(await p.getByRole('link', { name: 'Noch einmal ansehen' }).waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false), 'danach kein toter Knopf');
  await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'nacht'));

  // in the middle of a fight: from the present round, and the fight goes on
  const r = await open('#/m/kampf'), q = r.page, l = await gefecht(q, { ende: false }); await q.goto(`${BASE}#/m/kampf/${l.id}`);
  await q.getByRole('button', { name: 'Noch einmal ansehen, ab dieser Runde' }).click(); await q.locator('.film-wand').waitFor(); ok(await q.locator('.film-wand').getAttribute('data-schritt').then(Number) >= 15 && !(await q.getByRole('button', { name: 'Löschen' }).count()), 'mitten im Kampf: ab dieser Runde, ohne Löschen');
  await q.getByRole('link', { name: 'Zum Kampf' }).click(); await q.locator('.kampf-kopf h2').waitFor(); ok(!r.errors.length, `keine Fehler im zweiten Kampf ${r.errors[0] ?? ''}`); await r.close();
  ok(!t.errors.length, `keine Fehler in der Konsole ${t.errors.slice(0, 2).join(' | ')}`); await t.close();
};
