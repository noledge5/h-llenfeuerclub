// Fighting without leaving the table: names in a crowd, the map between the bars, attack with and without a running fight, area with saves, turns, undo.
import { fileURLToPath } from 'node:url';
const KARTE = 'eul-karte-halle';
export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen', { width: 1366, height: 768 }), { page: p } = t, btn = (name, o = {}) => p.getByRole('button', { name, ...o });
  const read = (f, a) => p.evaluate(`(async () => { const { db } = await import('/src/core/db.ts'); return (${f})(db, ${JSON.stringify(a ?? null)}); })()`), until = async (f, a) => { for (let i = 0; i < 30; i++) { if (await read(f, a)) return true; await p.waitForTimeout(120); } return false; };
  const hp = (name) => read(`async (db, n) => (await db.entities.get('${KARTE}')).data.tokens.find((k) => k.name === n).hp`, name), hpIs = (name, v) => until(`async (db, [n, v]) => (await db.entities.get('${KARTE}')).data.tokens.find((k) => k.name === n).hp === v`, [name, v]);
  const spot = (x, y) => p.evaluate(([x, y]) => { const T = window.__tisch, r = T.host.getBoundingClientRect(); return [r.left + (x - T.cam.x) * T.cam.zoom, r.top + (y - T.cam.y) * T.cam.zoom]; }, [x, y]);
  const tap = async (name) => { const k = await p.evaluate((n) => { const q = window.__tisch.map.tokens.find((x) => x.name === n); return [q.x, q.y]; }, name); await p.mouse.click(...await spot(...k)); await p.waitForTimeout(250); };
  await btn('Die Laterne von Eulenbach').last().click(); await p.getByLabel('Projektdatei wählen').setInputFiles(fileURLToPath(new URL('./eulenbach-spielstand.json', import.meta.url)));
  await btn('So übernehmen').click(); await p.waitForFunction(() => location.hash.includes('eul-kampagne'), null, { timeout: 90000 });
  await p.evaluate(async (id) => {
    const { db, updateEntity } = await import('/src/core/db.ts'), { tokenFor } = await import('/src/modules/spieltisch/aktionen.ts'), all = await db.entities.toArray();
    const her = all.filter((e) => e.kind === 'character' && !e.deletedAt).slice(0, 4), foes = ['Goblin-Krieger', 'Snirk', 'Rankenhirte'].map((n) => all.find((e) => e.kind === 'monster' && e.name === n && e.campaignId)), dragon = all.find((e) => e.kind === 'monster' && e.name === 'Junger roter Drache');
    await updateEntity(id, (m) => { const out = []; her.forEach((h, i) => out.push(tokenFor(h, [5.5 + i, 6.5], out))); for (let i = 0; i < 6; i++) out.push(tokenFor(foes[i % 3], [4.5 + i, 7.5], out)); out.push(tokenFor(dragon, [7, 10], out)); m.data.tokens = out; });
  }, KARTE);
  await p.evaluate((id) => { location.hash = `#/m/spieltisch/${id}`; }, KARTE); await p.waitForFunction(() => window.__tisch?.map?.tokens.length === 11); await p.waitForTimeout(900);
  const frame = await p.evaluate(() => { const T = window.__tisch, h = T.host.getBoundingClientRect(), z = T.cam.zoom, box = (s) => document.querySelector(s).getBoundingClientRect(); return { top: h.top - T.cam.y * z, bottom: h.top + (T.map.h - T.cam.y) * z, left: h.left - T.cam.x * z, bar: box('.st-werkzeuge').bottom, foot: box('.st-schnell').top, decks: box('.st-decks').right }; });
  ok(frame.top >= frame.bar && frame.bottom <= frame.foot && frame.left >= frame.decks, 'Die ganze Karte passt zwischen die Leisten'); await t.shot('1-gedraenge');

  // without a running fight
  const hero = await p.evaluate(() => window.__tisch.map.tokens.filter((k) => k.side === 'held')[2].name), foe = 'Snirk 1', full = await hp(foe);
  await tap(hero); await p.locator('.st-angriff').first().waitFor(); ok(true, 'Auch Helden haben ihre Angriffe am Tisch');
  await p.locator('.st-angriff button').first().click(); await p.locator('.kampf-ziele button').first().waitFor();
  ok(/1,5 m/.test(await p.locator('.kampf-ziele button').first().innerText()) && await p.getByText('zu weit weg').count() > 0, 'Ziele stehen nach Entfernung, zu ferne sind benannt');
  await tap(foe); await p.locator('.kampf-ergebnis').waitFor(); ok((await p.locator('.kampf-ergebnis').innerText()).includes(foe), 'Ein Tipp auf die Karte bestimmt das Ziel'); await t.shot('2-angriff');
  const sure = async () => { const b = btn('Trifft doch, Schaden würfeln'); if (await b.count()) await b.click(); await p.locator('.kampf-summe input').fill('7'); await p.locator('.kampf-summe input').blur(); await p.locator('.kampf-anwenden').click(); };
  await sure(); ok(await hpIs(foe, full - 7), 'Der Schaden kommt an, auch ohne laufenden Kampf'); await p.keyboard.press('Control+z'); ok(await hpIs(foe, full), 'und Strg Z nimmt ihn zurück');

  // the breath of a dragon
  await tap('Junger roter Drache 1'); await p.locator('.st-angriff', { hasText: 'Feuerodem' }).locator('button').first().click(); await p.waitForTimeout(300);
  await p.mouse.move(...await spot(7, 9)); await p.mouse.down(); await p.mouse.move(...await spot(7, 4), { steps: 6 }); await p.mouse.up(); await p.locator('.kampf-rettung').waitFor(); await p.waitForTimeout(300);
  const drin = await p.locator('.kampf-ziele button[aria-pressed=true]').count(); ok(drin > 1, `Wer in der Fläche steht, ist schon gewählt (${drin})`);
  await btn('Verwerfen').click(); ok(await until(`async (db) => !(await db.entities.get('${KARTE}')).data.templates?.length`), 'Verwerfen räumt die Fläche weg');

  // the fight itself
  await p.keyboard.press('Escape'); await btn('Kampf', { exact: true }).last().click(); await btn('App würfeln lassen').click(); await p.waitForTimeout(300); await btn('Der Kampf beginnt').click(); await p.locator('.kampf-fuss').waitFor();
  ok(await read(`async (db) => { const c = (await db.entities.where('kind').equals('combat').toArray()).at(-1).data.combatants, d = c.find((k) => k.name.startsWith('Junger')); return d.immune?.includes('feuer') && d.speed > 9 && d.xp > 0 && c.every((k) => k.speed); }`), 'Vom Tisch gestartet kennt der Kampf Immunitäten, Tempo und Erfahrungspunkte');
  await p.evaluate((id) => { location.hash = `#/m/spieltisch/${id}`; }, KARTE); await p.locator('.st-dran').waitFor(); await p.waitForTimeout(500);
  const turn = () => read(`async (db) => { const d = (await db.entities.where('kind').equals('combat').toArray()).at(-1).data; return d.combatants[d.turn].name; }`), first = await turn();
  await p.keyboard.press('t'); await p.waitForFunction((n) => document.querySelector('.st-dran b')?.textContent !== n, first); const second = await turn(); ok(second !== first && (await p.locator('.st-wer').innerText()) === second, 'T gibt weiter und wählt die nächste Figur');
  await p.locator('.st-angriff button').first().click(); await p.locator('.kampf-ziele button').first().waitFor(); const opfer = await p.locator('.kampf-ziele button > span:last-child > b').first().innerText(), da = await hp(opfer); await p.locator('.kampf-ziele button').first().click(); await p.locator('.kampf-ergebnis').waitFor(); await sure();
  ok(await until(`async (db, [n, v]) => { const d = (await db.entities.where('kind').equals('combat').toArray()).at(-1).data, c = d.combatants.find((k) => k.name === n); return c.hp < v && d.combatants[d.turn].used?.aktion && d.log.some((l) => l.text.includes(n)); }`, [opfer, da]), 'Der Angriff steht im Kampf: Trefferpunkte, Aktion, Protokoll'); await t.shot('3-kampf');
  await p.waitForTimeout(300); await p.keyboard.press('Control+z'); ok(await until(`async (db, [n, v]) => { const d = (await db.entities.where('kind').equals('combat').toArray()).at(-1).data; return d.combatants.find((k) => k.name === n).hp === v && !d.combatants[d.turn].used?.aktion; }`, [opfer, da]) && await hpIs(opfer, da), 'Ein Strg Z nimmt beides zurück');
  await p.keyboard.press('Control+z'); ok(await until(`async (db, n) => { const d = (await db.entities.where('kind').equals('combat').toArray()).at(-1).data; return d.combatants[d.turn].name === n; }`, first), 'noch eines den Zugwechsel');
};
