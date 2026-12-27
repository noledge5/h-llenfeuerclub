// F8 (after the first evening: the built-in sounds were synthesised and sounded artificial): atmosphere and effects are CC0
// recordings embedded in the file; the atmosphere loops gaplessly (looping buffer). F10: own music per mood replaces the
// built-in piece in every scene, also from a whole folder whose file names say the mood.
const fs = require('fs');
const path = require('path');
const { launch, startScene, view, check, OUT } = require('../helpers.cjs');
const { wav } = require('../fixtures.cjs');

// every AudioBufferSource that starts: its length and whether it loops (the recordings play as buffers)
const SPY = 'window.__bufs = []; (function () { const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { if (this.buffer) window.__bufs.push({ d: +this.buffer.duration.toFixed(2), loop: this.loop }); return st.apply(this, arguments); }; })();';
const bufs = (page) => page.evaluate(() => window.__bufs.slice());

module.exports = async () => {
  const { browser, ctx, page, errors, requests } = await launch({ tap: true });
  await ctx.addInitScript({ content: SPY }); await page.reload(); await page.waitForTimeout(1200);
  await page.click('#audioOn'); await page.waitForTimeout(300);
  await startScene(page, 1); await page.waitForTimeout(2500);
  const b1 = await bufs(page);
  check('F8 the fire of the scene is a recorded loop (55 s, looping buffer, no gap)', b1.some(b => b.loop && Math.abs(b.d - 55) < 0.1), b1);
  await page.evaluate(() => { window.__bufs = []; });
  await page.keyboard.press('1'); await page.waitForTimeout(900); await page.keyboard.press('4'); await page.waitForTimeout(900);
  const b2 = await bufs(page);
  check('F8 effect keys play recordings (1 = sword hit 0.76 s, 4 = thunder 11 s)', b2.some(b => !b.loop && Math.abs(b.d - 0.76) < 0.05) && b2.some(b => !b.loop && Math.abs(b.d - 11) < 0.1), b2);
  await startScene(page, 7); await page.waitForTimeout(2500);
  const b3 = await bufs(page);
  check('F8 rain and fog hum of the finale are recorded loops too (34 s and 31 s)', b3.some(b => b.loop && Math.abs(b.d - 34) < 0.1) && b3.some(b => b.loop && Math.abs(b.d - 31) < 0.1), b3);

  // F10: a whole folder; file names that say the mood are assigned
  const dir = path.join(OUT, 'musikordner'); fs.mkdirSync(dir, { recursive: true });
  for (const [n, f] of [['Kampf gegen Goblins.wav', 330], ['dorf-fest.wav', 392], ['anderes.wav', 262]]) fs.copyFileSync(wav('tmp-' + f + '.wav', 6, f), path.join(dir, n));
  await view(page, 'sound'); await page.selectOption('#sndKind', 'music');
  await page.setInputFiles('#sndDir', dir); await page.waitForTimeout(1200);
  check('F10 a whole folder of music is added', (await page.locator('#libList li').count()) === 3, await page.locator('#libList li').allTextContents());
  const sel = async (id) => page.$eval('select[data-mood="' + id + '"]', s => s.options[s.selectedIndex].text);
  check('F10 file names say the mood: "Kampf …" goes to Kampf, "dorf-fest" to Abend im Dorf', (await sel('syn:pad-fight')) === 'Kampf gegen Goblins' && (await sel('syn:pad-day')) === 'dorf-fest', [await sel('syn:pad-fight'), await sel('syn:pad-day')]);
  check('F10 a name without a mood stays unassigned', (await sel('syn:pad-night')).startsWith('✦ Eingebaut'), await sel('syn:pad-night'));
  // the own piece plays wherever the mood plays: scene 1 uses "Abend im Dorf"
  await startScene(page, 1); await page.waitForTimeout(3500);
  check('F10 scene 1 now plays the own piece for "Abend im Dorf"', /Abend im Dorf · dorf-fest/.test(await page.textContent('#nowPlay')), await page.textContent('#nowPlay'));
  const playing = await page.evaluate(() => window.__media.filter(m => !m.paused).map(m => Math.round(m.duration)));
  check('F10 and it is the file (6 s) that plays, nothing else', playing.length === 1 && playing[0] === 6, playing);
  await view(page, 'sound'); await page.selectOption('select[data-mood="syn:pad-day"]', ''); await page.waitForTimeout(3800);
  check('F10 back to the built-in piece at once', /Village Consort/.test(await page.textContent('#nowPlay')), await page.textContent('#nowPlay'));
  await page.reload(); await page.waitForTimeout(1200); await view(page, 'sound');
  check('F10 the assignment survives a reload', (await sel('syn:pad-fight')) === 'Kampf gegen Goblins');
  check('F8/F10: no network, no console errors', requests.length === 0 && errors.length === 0, [requests, errors]);
  await browser.close();
};
