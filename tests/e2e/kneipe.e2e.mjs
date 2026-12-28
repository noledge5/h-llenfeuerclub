/** Tavern games on the game master's own screen: who sits down, every game played by clicking, gold at the end, taking back, a small screen and the keyboard. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
export default async ({ open, ok }) => {
  const t = await open('#/', { width: 1440, height: 900 }), p = t.page;
  await p.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); location.hash = '#/m/raetsel?ansicht=spiele'; });
  await p.addStyleTag({ content: '.au-post { display: none !important }' }); await p.locator('.kn-deckel').waitFor();
  const kn = (f, a) => p.evaluate(`(async()=>{const k = await import('/src/modules/raetsel/kneipe/tisch.ts'), { useApp } = await import('/src/core/store.ts'), { db } = await import('/src/core/db.ts'), c = useApp.getState().campaignId, t = await k.loadTable(c); return (${f})({ k, c, t, db }, ${JSON.stringify(a ?? null)}); })()`);
  ok(await p.locator('.kn-deckel button').count() === 8, 'Acht Spiele liegen auf dem Tresen');

  // ---- who sits down
  await p.getByRole('button', { name: /Drachenauge/ }).click(); await p.locator('.kn-gaeste li').first().waitFor(); const n = await p.locator('.kn-gaeste li').count(); ok(n >= 3, `Die Gruppe sitzt schon (${n})`);
  while (await p.locator('.kn-gaeste li').count() > 1) await p.locator('.kn-gaeste li').last().getByRole('button', { name: /steht auf/ }).click();
  ok(await p.getByRole('button', { name: 'Es fehlt noch jemand' }).isDisabled(), 'Allein spielt niemand'); await p.getByRole('button', { name: 'Gast', exact: true }).click(); const gast = p.locator('.kn-gaeste li').last(); ok(await gast.getByLabel('Name am Tisch').inputValue() === 'Der Wirt', 'Der Wirt setzt sich dazu');
  await gast.getByLabel(/Eigenes Bild/).setInputFiles({ name: 'wirt.png', mimeType: 'image/png', buffer: PNG }); await gast.locator('.kn-gesicht img').waitFor(); ok(true, 'Auch ein Gast bekommt ein eigenes Bild'); ok(await p.locator('.kn-gaeste li').first().getByRole('button', { name: /Eigenes Bild/ }).isVisible(), 'Helden auch');
  await p.getByLabel('Name am Tisch').last().fill('Der Vermummte'); await p.getByRole('textbox', { name: 'Gold pro Person' }).fill('3'); await p.getByLabel('Außerdem geht es um').fill('ein Gerücht'); await t.shot('kneipe-aufbau');
  await p.getByRole('button', { name: 'An den Tisch' }).click(); await p.locator('.kn-laeuft').waitFor(); ok(/3 GM und ein Gerücht/.test(await p.locator('.kn-einsatz').textContent()), 'Der Einsatz steht über dem Spiel'); ok(await p.locator('.kn-plaetze img').count() === 1, 'Das Bild sitzt mit am Tisch');

  // ---- Drachenauge until the end, the house plays by itself
  await p.getByRole('button', { name: 'Würfeln', exact: true }).click(); await p.waitForFunction(() => /wirft|blinzelt|Drachenaugen/.test(document.querySelector('.kn-ansage').textContent)); ok(true, 'Der erste Wurf wird angesagt');
  await kn(`async ({ k, c, t }) => { await k.editTable(c, t.id, (x) => ({ s: { ...x.s, at: x.seats[1].id, pot: 0 } })); }`); await p.waitForFunction(() => /Der Vermummte/.test(document.querySelector('.kn-ansage').textContent), null, { timeout: 6000 }); ok(true, 'Der Gast spielt von selbst');
  const gold = () => kn(`async ({ db, t }) => (await import('/src/modules/handel/markt.ts')).inCopper((await db.entities.get(t.seats[0].entityId)).data.coins) / 100`); const before = await gold();
  await kn(`async ({ k, c, t }) => { await k.editTable(c, t.id, (x) => ({ s: { ...x.s, at: x.seats[0].id, pot: 50 } })); }`); await p.getByRole('button', { name: 'Topf sichern' }).click(); await p.locator('.kn-ansage strong', { hasText: 'gewinnt' }).waitFor(); await p.waitForTimeout(500); await t.shot('kneipe-ende');
  ok(await gold() === before, 'Gold bleibt, wo es ist, bis du verbuchst'); await p.getByRole('button', { name: 'Auf den Bögen verbuchen' }).click(); await p.getByText('Steht auf den Bögen.').waitFor(); ok(await gold() === before + 3, 'Verbucht: drei Gold mehr');
  await p.locator('.meldung', { hasText: 'Verbucht' }).getByRole('button', { name: 'Rückgängig' }).click(); await p.getByRole('button', { name: 'Auf den Bögen verbuchen' }).waitFor(); ok(await gold() === before, 'und wieder zurück');
  await p.getByRole('button', { name: 'Revanche' }).click(); await p.getByRole('button', { name: 'Würfeln', exact: true }).waitFor(); ok(await kn(`async ({ t }) => t.seats[1].name + Object.values(t.s.score)`) === 'Der Vermummte0,0', 'Revanche mit denselben Leuten');

  // ---- take back, stop the clock
  await p.getByRole('switch', { name: 'Der Tisch läuft von selbst' }).click({ force: true }); await p.getByRole('button', { name: 'Würfeln', exact: true }).click(); await p.waitForTimeout(250); await p.getByRole('button', { name: 'Zug zurück' }).click(); await p.waitForTimeout(250); ok(await kn(`async ({ t }) => t.s.n`) === 0, 'Ein Zug lässt sich zurücknehmen');
  await kn(`async ({ k, c, t }) => { await k.editTable(c, t.id, (x) => ({ s: { ...x.s, at: x.seats[1].id } })); }`); await p.waitForTimeout(1800); ok(await kn(`async ({ t }) => t.s.n`) === 0, 'Ohne Automatik wartet auch der Gast'); await p.getByRole('button', { name: 'Nächster Schritt' }).click(); await p.waitForTimeout(250); ok(await kn(`async ({ t }) => t.s.n`) === 1, 'bis du weitergibst');
  await p.evaluate(() => { location.hash = '#/m/wuerfel'; }); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = '#/m/raetsel?ansicht=spiele'; }); await p.locator('.kn-laeuft').waitFor(); ok(true, 'Wer zurückkommt, findet den Tisch, wie er war');
  await p.getByRole('button', { name: 'Alle Spiele' }).click(); await p.getByText('Am Tisch läuft noch').waitFor(); await p.getByRole('button', { name: 'Weiterspielen' }).click(); await p.getByRole('button', { name: 'Abbrechen' }).click(); await p.getByRole('button', { name: 'Spiel wegräumen?' }).click(); await p.locator('.kn-deckel').waitFor(); ok(!(await kn(`async ({ t }) => t`)), 'Weggeräumt');

  // ---- every other game to its end, all seats by hand
  const go = async (name, step) => {
    await p.locator('.kn-deckel button', { hasText: name }).click(); await p.locator('.kn-gaeste li').first().waitFor(); await p.getByRole('button', { name: 'An den Tisch' }).click(); await p.locator('.kn-laeuft').waitFor(); await kn(`async ({ k, c, t }) => { await k.editTable(c, t.id, (x) => ({ auto: false, seats: x.seats.map((s) => ({ ...s, auto: false })) })); }`); await p.waitForTimeout(120);
    // one move after the other: go on only when the last one has reached the screen
    const zug = () => p.locator('.kn-laeuft').getAttribute('data-zug');
    for (let i = 0; i < 260 && !(await p.locator('.kn.vorbei').count()); i++) {
      const n = await zug(), next = p.getByRole('button', { name: 'Nächster Schritt' }), waits = await next.count() && (await next.isEnabled());
      if (waits) await next.click(); else { const lift = p.locator('.kn-hand .knopf.haupt', { hasText: /lüften:|aufnehmen:|wählen:/ }); if (await lift.count()) await lift.click(); await step(i); }
      await p.waitForFunction((x) => document.querySelector('.kn-laeuft')?.dataset.zug !== x, n, { timeout: 5000, polling: 20 });
    }
    ok(await p.locator('.kn.vorbei .kn-ansage strong').count() === 1, `${name}: gespielt bis zum Ende`); await p.getByRole('button', { name: 'Alle Spiele' }).click(); await p.locator('.kn-deckel').waitFor();
  };
  const hand = p.locator('.kn-hand'), press = (name) => hand.getByRole('button', { name }).first().click({ timeout: 4000 });
  await p.locator('.kn-deckel').waitFor(); let seen = '';
  // shorter games: two at the table
  await go('Lügenbecher', async (i) => { const bid = await kn(`async ({ t }) => !!t.s.bid`); if (!i) { ok(await hand.locator('.kn-eigen svg').count() > 2, 'Der Becher wird erst auf Knopfdruck gelüftet'); await hand.getByRole('button', { name: 'Sechsen' }).click(); await press('Mehr'); seen = await hand.locator('.knopf.haupt').textContent(); await t.shot('kneipe-becher'); } await press(bid ? 'Lüge!' : /bieten$/); });
  ok(seen === '2 Sechsen bieten', `Der Knopf sagt, was geboten wird (${seen})`);
  await go('Narrenkönig', async () => { await hand.locator('.kn-blatt button').first().click(); await press(/ablegen$/); });
  await go('Armdrücken', async () => press(await hand.getByRole('button', { name: /^Drücken/ }).isEnabled() ? /^Drücken/ : /^Halten/)); await go('Höllensuppe', async () => press('Löffeln')); await go('Messerwerfen', async (i) => press(['Aufs Brett', 'In den Ring', 'Ins Auge'][i % 3]));
  await go('Krötenrennen', async (i) => press(['Baron', 'Moosbart', 'Grüne'][i % 3]));

  // ---- keyboard and small screen
  await p.locator('.kn-deckel button', { hasText: 'Messerwerfen' }).focus(); await p.keyboard.press('Enter'); await p.getByRole('button', { name: 'An den Tisch' }).focus(); await p.keyboard.press('Enter'); await hand.getByRole('button', { name: /Aufs Brett/ }).focus(); await p.keyboard.press('Enter'); await p.waitForFunction(() => /zielt aufs Brett/.test(document.querySelector('.kn-ansage').textContent)); ok(true, 'Auch ohne Maus');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(300); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Der Tisch passt auf 400 Pixel'); await p.getByRole('button', { name: 'Alle Spiele' }).click(); await p.locator('.kn-deckel button', { hasText: 'Lügenbecher' }).click(); await p.locator('.kn-gaeste li').first().waitFor(); await p.waitForTimeout(300); await t.shot('kneipe-m-aufbau'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Die Aufstellung auch');
};
