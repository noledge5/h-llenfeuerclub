// After the first evening (01.12.2026, with Lu): H1 Probelauf, B10 beamer on the projector and the mirror hint, H2 notes,
// Logbuch and recap, H3 feedback round, C12 maps to the beamer from the Karten tab and the scene, D6 large maps are shrunk,
// B11 spoiler labels of the sketches stay with the DM.
const { launch, openBeamer, startScene, view, check } = require('../helpers.cjs');
const { png } = require('../fixtures.cjs');

// two screens for the Window Management API, and a beamer that records where it was asked to move
const SCREENS = "(function () { const a = { availLeft: 0, availTop: 0, availWidth: 1400, availHeight: 1000, width: 1400, height: 1000, isPrimary: true }, b = { availLeft: 1400, availTop: 0, availWidth: 1920, availHeight: 1080, width: 1920, height: 1080, isPrimary: false };" +
  " window.getScreenDetails = () => Promise.resolve({ screens: [a, b], currentScreen: a }); window.__moved = null; window.moveTo = (x, y) => { window.__moved = [x, y]; }; window.resizeTo = (w, h) => { window.__moved = (window.__moved || []).concat([w, h]); }; })();";
const items = (page) => page.$$eval('#chkList li', l => l.map(x => x.className + ': ' + x.querySelector('b').textContent));
const hash = (page, sel) => page.evaluate((s) => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 16) h = (h * 31 + d[i]) | 0; return h; }, sel);

module.exports = async () => {
  const { browser, ctx, page, errors } = await launch();
  await ctx.addInitScript({ content: SCREENS }); await page.reload(); await page.waitForTimeout(1200);

  // H1: Probelauf before the beamer is open
  await page.click('#checkCtl [data-chk="run"]'); await page.waitForTimeout(1300);
  let it = await items(page);
  check('H1 Probelauf names the closed beamer', it.some(x => /^bad: Beamer-Fenster ist zu/.test(x)), it);
  check('H1 Probelauf checks sound, map, music, names and the backup', ['Ton läuft', 'Die Gegend', 'Musik', 'Kindernamen', 'Noch nie gesichert'].every(w => it.some(x => x.includes(w))), it);
  check('H1 a mirrored projector (one screen) is named', it.some(x => /Nur ein Bildschirm/.test(x)), it);

  // B10: opening says "Erweitern" when only one screen is there; "Auf den Projektor" moves the open window to screen 2
  const { pop, errors: popErrors } = await openBeamer(ctx, page);
  check('B10 opening the beamer with one screen says: Erweitern statt Spiegeln', /Erweitern/.test(await page.textContent('#toast')), await page.textContent('#toast'));
  await page.waitForTimeout(2500);
  await page.click('#checkCtl [data-chk="place"]'); await page.waitForTimeout(1500);
  check('B10 the beamer window moves itself to the second screen (1400, 0, 1920 x 1080)', JSON.stringify(await pop.evaluate(() => window.__moved)) === '[1400,0,1920,1080]', await pop.evaluate(() => window.__moved));
  await page.click('#checkCtl [data-chk="run"]'); await page.waitForTimeout(1300); it = await items(page);
  check('H1 with the beamer: connected, and a hint for fullscreen', it.some(x => /^ok: Beamer verbunden/.test(x)) && it.some(x => /Vollbild/.test(x)), it);
  await page.click('#chkList [data-chk-act]:has-text("Alles aufdecken")'); await page.waitForTimeout(1300); it = await items(page);
  check('H1 the fix buttons work (map uncovered, check runs again)', it.some(x => /^ok: Karte „Die Gegend“ ist bereit/.test(x)), it);

  // C12: maps to the beamer from the Karten tab and from the scene; the Spieltisch lists all maps
  await view(page, 'karten'); await page.click('[data-map-beam="tower"]'); await page.waitForTimeout(1500);
  await view(page, 'tisch');
  check('C12 Karten tab: "Turmstube am Beamer" loads it and the beamer shows the map', /Turmstube/.test(await page.textContent('#vttInfo')) && await pop.evaluate(() => !document.querySelector('#vMap').hidden), await page.textContent('#vttInfo'));
  check('C12 the Spieltisch lists all maps, not only those of the scene', (await page.$$eval('#vttMapSel optgroup', g => g.map(x => x.label))).join() === 'Diese Szene,Alle Karten');
  await startScene(page, 4); await page.click('.scene:not([hidden]) [data-scmapk="cellar"]'); await page.waitForTimeout(1200);
  await view(page, 'tisch');
  check('C12 scene with two maps: a tap on "Keller" in the scene bar switches the map', /^Keller/.test(await page.textContent('#vttInfo')), await page.textContent('#vttInfo'));

  // B11: spoiler labels of the sketches are only for the DM, unless switched on
  await view(page, 'tisch'); await page.selectOption('#vttMapSel', 'region'); await page.waitForTimeout(1000);
  await page.click('#fogAllOff'); await page.check('#vttPreview'); await page.waitForTimeout(800);
  const hOff = await hash(page, '#vttCv'), bOff = await hash(pop, '#cv');
  await view(page, 'vorbereitung'); await page.check('#spoilShow'); await page.waitForTimeout(1500); await view(page, 'tisch'); await page.waitForTimeout(800);
  const hOn = await hash(page, '#vttCv'), bOn = await hash(pop, '#cv');
  check('B11 spoiler labels: the players view changes when they are switched on (so by default they are hidden)', hOff !== hOn, [hOff, hOn]);
  check('B11 and the beamer gets the new picture', bOff !== bOn, [bOff, bOn]);
  await view(page, 'vorbereitung'); await page.uncheck('#spoilShow'); await page.waitForTimeout(1500); await view(page, 'tisch'); await page.waitForTimeout(800);
  check('B11 switched off again: same picture as before', (await hash(page, '#vttCv')) === hOff);
  await page.uncheck('#vttPreview');

  // D6: a very large map is made smaller when it is loaded
  const huge = png('huge5000.png', 5000, 2500, [200, 170, 110]);
  await view(page, 'vorbereitung'); await page.setInputFiles('#newMapFile', huge); await page.waitForTimeout(4000);
  check('D6 a 5000 px map is shrunk to 4096 px and the toast says so', /Verkleinert von 5000 × 2500 auf 4096 × 2048/.test(await page.textContent('#toast')), await page.textContent('#toast'));

  // H2: notes, Logbuch, recap on the beamer
  await startScene(page, 1); await page.click('.scene:not([hidden]) [data-enc="fest"]'); await page.waitForTimeout(400);
  await page.click('.dock-tabs [data-dock="notizen"]'); await page.waitForTimeout(300);
  const log = await page.textContent('#nlog');
  check('H2 the Logbuch writes itself (scene started, fight begins)', /Szene gestartet: Das Herbstfest/.test(log) && /Kampf beginnt/.test(log), log);
  await page.fill('#d-notizen textarea[data-note="sum"]', 'Beim Herbstfest griffen Zweiglinge an. Die Laterne ist weg.'); await page.waitForTimeout(700);
  await page.reload(); await page.waitForTimeout(1200); await page.click('.dock-tabs [data-dock="notizen"]'); await page.waitForTimeout(300);
  check('H2 notes survive a reload', /Zweiglinge/.test(await page.inputValue('#d-notizen textarea[data-note="sum"]')));
  await page.click('#d-notizen [data-nact="recap"]'); await page.waitForTimeout(1500);
  check('H2 "Rückblick am Beamer" shows the summary as "Was bisher geschah"', (await pop.textContent('#handT')) === 'Was bisher geschah' && /Zweiglinge/.test(await pop.textContent('#handB')), await pop.textContent('#handT'));

  // H3: feedback round as slides at the beamer, the answers go into the notes
  await view(page, 'spielen'); await page.click('#stepper [data-i="8"]'); await page.waitForTimeout(300);
  await page.click('#fbCtl [data-fb="1"]'); await page.waitForTimeout(1500);
  check('H3 feedback round: slide 2 "Daumen-Abstimmung" at the beamer', /Daumen-Abstimmung/.test(await pop.textContent('#introC h1')), await pop.textContent('#introC h1'));
  await pop.keyboard.press('ArrowRight'); await page.waitForTimeout(1200);
  check('H3 the arrow key in the beamer window turns the feedback slides', /Lieblingsmoment/.test(await pop.textContent('#introC h1')), await pop.textContent('#introC h1'));
  await page.fill('#fbText', '4 Daumen hoch, 1 zur Seite'); await page.waitForTimeout(700);
  check('H3 what the kids say lands in the notes of the session', /4 Daumen hoch/.test(await page.evaluate(() => localStorage.getItem('eulenbach3-notes'))));
  // since the second evening the card folds away when a scene starts; open it again
  if (!(await page.$eval('#introCtl', d => d.open))) await page.click('#introCtl > summary');
  await page.click('#introCtl [data-intro="show"]'); await page.waitForTimeout(1200);
  check('H3 the introduction is still its own deck', /Höllenfeuerclub|Rollenspiel|Wer gewinnt|So läuft|W20/.test(await pop.textContent('#introC h1')) && !/Daumen|Lieblings/.test(await pop.textContent('#introC h1')), await pop.textContent('#introC h1'));
  check('H no console errors (DM and beamer)', errors.length === 0 && popErrors.length === 0, [errors, popErrors]);
  await browser.close();
};
