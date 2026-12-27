// F8 (Lu after the first evening: the built-in music "sounds artificial"): the built-in music is recorded music by
// Kevin MacLeod (CC BY 4.0), embedded in the file. Every mood plays as a looping recording, one at a time, below clipping,
// offline, and the pieces are credited.
const { launch, startScene, view, check } = require('../helpers.cjs');

const playing = (page) => page.evaluate(() => window.__media.filter(x => !x.paused).map(x => ({ blob: x.src.startsWith('blob:'), dur: Math.round(x.duration), loop: x.loop, t: x.currentTime, err: x.error && x.error.code })));

module.exports = async () => {
  const { browser, page, errors, requests } = await launch({ tap: true });
  await page.click('#audioOn'); await page.waitForTimeout(300);
  await startScene(page, 1); await page.waitForTimeout(2500);
  const m = await playing(page);
  check('F8 the scene music is a recording from the file (Village Consort, 3:35, looping)', m.length === 1 && m[0].blob && m[0].dur === 215 && m[0].loop && m[0].t > 1, m);
  check('F8 now playing names the piece', /Village Consort/.test(await page.textContent('#nowPlay')), await page.textContent('#nowPlay'));

  await view(page, 'sound');
  await page.locator('#masterVol').evaluate(el => { el.value = 100; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const res = {};
  for (const [id, len] of [['syn:pad-night', 206], ['syn:pad-wonder', 135], ['syn:pad-tension', 265], ['syn:pad-fight', 376], ['syn:pad-day', 215]]) {
    await page.selectOption('select[data-snd="music"]', id); await page.waitForTimeout(4000); // 3 s cross-fade, then the old one stops
    await page.evaluate(() => { window.__maxPeak = 0; }); await page.waitForTimeout(2500);
    const p = await playing(page);
    res[id] = { n: p.length, dur: p[0] && p[0].dur, want: len, t: p[0] && +p[0].t.toFixed(1), max: +(await page.evaluate(() => window.__maxPeak)).toFixed(2) };
  }
  check('F8 all five pieces play, one at a time, with their full length', Object.values(res).every(r => r.n === 1 && r.dur === r.want && r.t > 2), res);
  check('F9 no piece clips at full volume (with the atmosphere of the scene)', Object.values(res).every(r => r.max > 0.02 && r.max < 0.8), res);
  check('F8 the music is credited (Kevin MacLeod, CC BY 4.0)', /Kevin MacLeod/.test(await page.textContent('#chMusic')) && /BY 4\.0/.test(await page.textContent('#chMusic')));
  check('A1 music: no network requests, no console errors', requests.length === 0 && errors.length === 0, [requests, errors]);
  await browser.close();
};
