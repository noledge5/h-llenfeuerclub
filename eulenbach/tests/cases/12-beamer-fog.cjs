// B9 (Lu after the first evening with the group: "the beamer only showed grey mist"): the DM sees what the beamer shows,
// a map that lies completely under fog is named and lifted with one tap. C3: the "Nebel" switch hides the fog without losing
// the work and survives a reload. B7: with the fog off, hidden figures and DM markers still never reach the beamer.
const { launch, openBeamer, startScene, view, check } = require('../helpers.cjs');

// mean red value in the middle of the beamer canvas: the fog is dark grey mist, the open map is parchment
const bright = (pop) => pop.evaluate(() => { const d = document.querySelector('#cv').getContext('2d').getImageData(760, 380, 400, 320).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { s += d[i]; n++; } return Math.round(s / n); });
const thumb = (page, sel) => page.evaluate((s) => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(60, 25, 70, 55).data; let r = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; n++; } return Math.round(r / n); }, sel);
// pixels in the colour of a foe ring (#e0675c) and of a DM marker on parchment
const foeRing = (p) => p.evaluate(() => { const d = document.querySelector('#cv').getContext('2d').getImageData(0, 0, 1920, 1080).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 224) < 10 && Math.abs(d[i + 1] - 103) < 10 && Math.abs(d[i + 2] - 92) < 10) n++; return n; });
const dmMark = (p) => p.evaluate(() => { const d = document.querySelector('#cv').getContext('2d').getImageData(0, 0, 1920, 1080).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 140) < 14 && Math.abs(d[i + 1] - 59) < 14 && Math.abs(d[i + 2] - 54) < 14) n++; return n; });
const tpl = (page, name) => page.click(`#tokPal [data-tpl]:has-text("${name}")`);

module.exports = async () => {
  const { browser, ctx, page, errors } = await launch();
  const { pop, errors: popErrors } = await openBeamer(ctx, page);
  await startScene(page, 1); await page.waitForTimeout(1000);
  const bar = '.scene:not([hidden]) .scenebar';
  check('B9 "Szene starten" names the fog when the map is still covered', /ganz im Nebel/.test(await page.textContent('#toast')), await page.textContent('#toast'));
  check('B9 the scene bar says what the beamer shows', /Am Beamer\s*Karte · Dorfplatz/.test(await page.textContent(bar + ' [data-beamline]')), await page.textContent(bar + ' [data-beamline]'));
  check('B9 the scene bar warns about the fog and offers to lift it', await page.isVisible(bar + ' [data-bl="reveal"]'));
  check('B9 a small picture of the players view is in the scene bar', await page.isVisible(bar + ' canvas.bl-thumb'));
  const fogged = await bright(pop), thFog = await thumb(page, bar + ' canvas.bl-thumb');
  check('B9 beamer: the covered map is dark mist', fogged < 110, fogged);
  check('B9 small picture: grey like the mist', thFog < 110, thFog);

  await page.click(bar + ' [data-bl="reveal"]'); await page.waitForTimeout(1000);
  const open = await bright(pop);
  check('B9 one tap "Alles aufdecken" shows the map on the beamer', open > 150, open);
  check('B9 the warning is gone once the map is open', !(await page.isVisible(bar + ' [data-bl="reveal"]')));
  const thOpen = await thumb(page, bar + ' canvas.bl-thumb');
  check('B9 the small picture follows (map open)', thOpen > 150, thOpen);

  // C3: the "Nebel" switch
  await view(page, 'tisch'); await page.click('#fogAllOn'); await page.waitForTimeout(900);
  check('B9 the Spieltisch names the covered map too', await page.isVisible('[data-beamline="tisch"] [data-bl="reveal"]'));
  await page.click('#vttFog'); await page.waitForTimeout(900);
  check('C3 Nebel off: the whole map at the beamer', await bright(pop) > 150, await bright(pop));
  check('C3 Nebel off: the line says so and the warning is gone', /ohne Nebel/.test(await page.textContent('[data-beamline="tisch"]')) && !(await page.isVisible('[data-beamline="tisch"] [data-bl="reveal"]')));

  // B7 with the fog off: a foe shows, but not once it is hidden; a DM marker never shows
  await tpl(page, 'Zweigling');
  const box = await page.locator('#vttCv').boundingBox();
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.55); await page.waitForTimeout(900);
  check('B7 check works: a visible foe shows at the beamer with the fog off', await foeRing(pop) > 200, await foeRing(pop));
  await page.check('#tkHid'); await page.waitForTimeout(900);
  check('B7 fog off: a hidden foe stays hidden at the beamer', await foeRing(pop) === 0, await foeRing(pop));
  await tpl(page, 'Falle'); await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.55); await page.waitForTimeout(900);
  check('B7 fog off: a DM marker (trap) never shows at the beamer', await dmMark(pop) === 0, await dmMark(pop));
  check('B7 the DM sees the trap', await page.evaluate(() => JSON.parse(localStorage.getItem('eulenbach3-maps')).village.tokens.some(t => t.t === 'dm')));

  await page.reload(); await page.waitForTimeout(1500); await view(page, 'tisch');
  check('C3 the Nebel switch survives a reload', !(await page.isChecked('#vttFog')));
  await page.click('#vttTools [data-tool="reveal"]'); await page.waitForTimeout(1200);
  check('C3 choosing the fog brush switches the fog on again', await page.isChecked('#vttFog'));
  check('C3 the fog work is kept: the map is covered again', await bright(pop) < 110, await bright(pop));

  // the line follows the stage; switching to a covered map gives a hint
  await page.click('[data-stage="title"]'); await page.waitForTimeout(300);
  check('B9 the line follows the stage (Titelbild)', /Titelbild/.test(await page.textContent('[data-beamline="tisch"]')), await page.textContent('[data-beamline="tisch"]'));
  await page.click('[data-stage="map"]'); await page.waitForTimeout(300);
  check('B9 switching the beamer to a covered map gives a hint', /ganz im Nebel/.test(await page.textContent('#toast')), await page.textContent('#toast'));
  check('B9 no console errors (DM and beamer)', errors.length === 0 && popErrors.length === 0, [errors, popErrors]);
  await browser.close();
};
