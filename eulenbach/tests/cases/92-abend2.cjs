// After the second evening (02.12.2026, with Lu): figures that lived showed as dead and beamer and Spieltisch disagreed
// (C13), nobody knew when the second wave comes (C14), the initiative bar did not fit the beamer (B12), "Weiter" did not
// start the next scene (E5), the music was far too quiet and uneven (F11) and a piece that does not start stayed silent (F12).
const { launch, openBeamer, startScene, view, check } = require('../helpers.cjs');

const mine = (page) => page.evaluate(() => { const g = k => JSON.parse(localStorage.getItem('eulenbach3-' + k)); const ST = g('v2'); return { C: g('combat'), key: ST.vtMap, M: (g('maps') || {})[ST.vtMap], ST }; });
const listen = (pop) => pop.evaluate(() => { window.__S = null; addEventListener('message', e => { if (e.data && e.data.ev === 'state') window.__S = e.data.s; }); });
const beamS = (pop) => pop.evaluate(() => window.__S);
const tname = (t) => t.num ? t.n + ' ' + t.num : t.n;
async function cell(page, pop, cx, cy) { // click the middle of a square of the Spieltisch
  const M = (await beamS(pop)).map, r = await page.locator('#vttCv').boundingBox();
  await page.mouse.click(r.x + (M.ox + (cx + 0.5) * M.cell) / M.w * r.width, r.y + (M.oy + (cy + 0.5) * M.cell) / M.h * r.height);
}
async function row(page, name) {
  await view(page, 'spielen');
  const li = page.locator('#d-kampf li.cmb', { has: page.locator('.cmb-name > span', { hasText: new RegExp('^' + name + '$') }) }).first();
  if (await li.locator('.cmb-x').isHidden()) await li.locator('.cmb-main').click();
  return li;
}
async function fight(page) { // Herbstfest: scene, map uncovered, fight, figures on the map, initiative
  await startScene(page, 1); await page.waitForTimeout(1200);
  await page.locator('[data-bl="reveal"]:visible').first().click();
  await page.click('.scene:not([hidden]) [data-enc="fest"]'); await page.waitForTimeout(400);
  await view(page, 'tisch'); await page.click('#plHeroes'); await page.click('#plFoes');
  await view(page, 'spielen'); await page.click('#d-kampf [data-act="autoini"]'); await page.waitForTimeout(300);
}
async function toWave(page) { let n = 0; while (n++ < 40 && !(await page.locator('#d-kampf .banner [data-act="wave"]').count())) { await page.locator('#d-kampf [data-act="next"]').first().click(); await page.waitForTimeout(60); } }
const addWave = (page) => page.click('#d-kampf .banner [data-act="wave"]');
async function agree(page, pop) { // every enemy figure on the map: the same state in the fight, on the DM map and at the beamer
  await page.waitForTimeout(900);
  const d = await mine(page), S = await beamS(pop), C = d.C, bad = [];
  const toks = d.M.tokens.filter(t => t.t === 'foe');
  toks.forEach(t => {
    const cs = C.list.filter(c => c.name === tname(t)), b = S.map.tokens.filter(x => x.t === 'foe' && x.n === t.n && (x.num || 0) === (t.num || 0));
    if (cs.length !== 1) bad.push(tname(t) + ': ' + cs.length + ' fighters'); else if (b.length !== 1 || b[0].dead !== (cs[0].hp <= 0)) bad.push(tname(t) + ': fight ' + (cs[0].hp > 0 ? 'alive' : 'dead') + ', beamer ' + b.map(x => x.dead ? 'dead' : 'alive'));
  });
  const names = C.list.map(c => c.name), tn = toks.map(tname);
  return { bad, dupFight: names.filter((n, i) => names.indexOf(n) !== i), dupMap: tn.filter((n, i) => tn.indexOf(n) !== i), toks, C };
}

module.exports = async () => {
  // C14 + B12: the wave is announced, comes at round 3 and stands at the Ostgasse; the initiative bar fits the beamer
  {
    const { browser, ctx, page, errors } = await launch();
    const { pop, errors: pe } = await openBeamer(ctx, page); await listen(pop); await page.waitForTimeout(2200);
    await fight(page);
    const note = await page.textContent('#d-kampf');
    check('C14 before round 3 the fight says when the second wave comes', /Welle 2/.test(note) && /Runde 3/.test(note), note.slice(0, 300));
    await toWave(page);
    check('C14 the wave is due at the start of round 3, with a message', (await mine(page)).C.round === 3 && /Welle 2/.test(await page.textContent('#toast')), [(await mine(page)).C.round, await page.textContent('#toast')]);
    await addWave(page); await page.waitForTimeout(900);
    let a = await agree(page, pop);
    const wave = a.toks.filter(t => t.num >= 4);
    check('C14 the new Zweiglinge stand on the map at once, at the Ostgasse', wave.length === 3 && wave.every(t => t.x >= 13), a.toks.map(t => tname(t) + '@' + t.x + ',' + t.y));
    check('C13 after the wave fight, map and beamer agree', !a.bad.length && !a.dupFight.length && !a.dupMap.length, a);
    await (await row(page, 'Zweigling 2')).locator('[data-q="5"]').click(); await page.waitForTimeout(800);
    const fits = await pop.evaluate(() => { const r = [...document.querySelectorAll('#init .med')].map(m => m.getBoundingClientRect()); return { n: r.length, right: Math.max(...r.map(x => x.right)), vw: innerWidth }; });
    const alive = (await mine(page)).C.list.filter(c => c.hp > 0).length;
    check('B12 the initiative bar fits the beamer with 11 in the fight', fits.right <= fits.vw && fits.n >= alive, fits);
    check('C13 no console errors', !errors.length && !pe.length, errors.concat(pe));
    await browser.close();
  }
  // C13: the DM tidies up (a beaten Zweigling off the map and out of the list), then the wave; figures set again by hand
  {
    const { browser, ctx, page, errors } = await launch();
    const { pop } = await openBeamer(ctx, page); await listen(pop); await page.waitForTimeout(2200);
    await fight(page);
    const off = async (nm) => { await view(page, 'tisch'); const t = (await mine(page)).M.tokens.find(x => tname(x) === nm); await cell(page, pop, t.x, t.y); await page.waitForTimeout(150); await page.click('#tkDel'); await page.click('#tkDel'); await page.waitForTimeout(200); };
    const byHand = async (x, y) => { await view(page, 'tisch'); await page.locator('#tokPal [data-tpl]', { hasText: /^Zweigling$/ }).first().click(); await cell(page, pop, x, y); await page.click('#vttTools [data-tool="select"]'); await page.waitForTimeout(300); };
    await off('Zweigling 3'); await byHand(11, 2);
    let a = await agree(page, pop);
    check('C13 a figure set again by hand gets the number of the fighter without a figure (3), not a new one', a.toks.some(t => tname(t) === 'Zweigling 3' && t.x === 11) && !a.dupMap.length, a.toks.map(t => tname(t) + '@' + t.x + ',' + t.y));
    await (await row(page, 'Zweigling 2')).locator('[data-q="5"]').click();
    await toWave(page);
    await off('Zweigling 2'); await (await row(page, 'Zweigling 2')).locator('[data-act="del"]').click();
    await addWave(page); await page.waitForTimeout(600);
    await off('Zweigling 5'); await byHand(12, 6);
    a = await agree(page, pop);
    check('C13 numbers are never given twice (fight and map)', !a.dupFight.length && !a.dupMap.length, { fight: a.C.list.map(c => c.name), map: a.toks.map(tname) });
    check('C13 every enemy on the map belongs to exactly one fighter, alive or beaten alike at the beamer', !a.bad.length && a.toks.length === 5, { bad: a.bad, map: a.toks.map(tname) });
    await (await row(page, 'Zweigling 3')).locator('[data-q="5"]').click();
    a = await agree(page, pop);
    const dead = (await beamS(pop)).map.tokens.filter(t => t.dead).map(tname);
    check('C13 beating Zweigling 3 crosses out only Zweigling 3 at the beamer', !a.bad.length && JSON.stringify(dead) === '["Zweigling 3"]', { dead, bad: a.bad });
    check('C13 no console errors (2)', !errors.length, errors);
    await browser.close();
  }
  // E5: "Weiter" moves the running game on (sound, map, beamer); a scene only looked at does not
  {
    const { browser, ctx, page } = await launch();
    const { pop } = await openBeamer(ctx, page); await listen(pop); await page.waitForTimeout(2200);
    await startScene(page, 0); await page.waitForTimeout(800);
    await page.click('#nextScene'); await page.waitForTimeout(1800);
    const now = (await page.textContent('#nowPlay')).replace(/\s+/g, ' ');
    check('E5 "Weiter" during the game starts the next scene (Herbstfest: fire, village map)', /Feuer/.test(now) && (await beamS(pop)).map.key === 'b:village', [now, (await beamS(pop)).map.key]);
    await page.click('#stepper [data-i="4"]'); await page.waitForTimeout(300);
    const bar = await page.textContent('.scene:not([hidden]) .scenebar');
    check('E5 a scene that is only looked at says which scene is still running', /Herbstfest/.test(bar), bar);
    await page.click('#nextScene'); await page.waitForTimeout(1200);
    check('E5 "Weiter" from a scene that is only looked at does not start anything', /Feuer/.test((await page.textContent('#nowPlay')).replace(/\s+/g, ' ')));
    const open = await page.evaluate(() => ['#checkCtl', '#introCtl'].map(s => document.querySelector(s).open));
    check('E5 once the game runs, Probelauf and Einführung are folded away (less on the screen)', open.every(o => !o), open);
    await browser.close();
  }
  // F11: the five built-in pieces are about equally loud and well audible (not 10 to 20 dB under the effects)
  {
    const { browser, ctx, page } = await launch({ tap: true });
    await ctx.addInitScript(() => { window.__mes = []; const o = AudioContext.prototype.createMediaElementSource; AudioContext.prototype.createMediaElementSource = function (el) { const n = o.call(this, el); window.__mes.push(n); return n; }; });
    await page.evaluate(() => { const k = 'eulenbach3-v2', ST = JSON.parse(localStorage.getItem(k)) || {}; ST.scenes = ST.scenes || {}; ST.scenes[1] = Object.assign({}, ST.scenes[1], { atmo: [] }); localStorage.setItem(k, JSON.stringify(ST)); });
    await page.reload(); await page.waitForTimeout(1200);
    await startScene(page, 1); await view(page, 'sound');
    const loud = await page.evaluate(async () => { // loudness of each whole piece (400 ms blocks above -50 dB), read from the embedded files
      const ac = new AudioContext(), out = {};
      for (const k of ['day', 'night', 'wonder', 'tension', 'fight']) {
        const n = document.getElementById('rec-' + k), bin = atob(n.textContent.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const b = await ac.decodeAudioData(u.buffer), L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L, blk = Math.round(b.sampleRate * 0.4); let s = 0, c = 0;
        for (let i = 0; i + blk <= L.length; i += blk) { let p = 0; for (let j = i; j < i + blk; j++) { const v = (L[j] + R[j]) / 2; p += v * v; } p /= blk; if (p > 1e-5) { s += p; c++; } }
        out[k] = Math.sqrt(s / c);
      }
      return out;
    });
    const res = {};
    for (const k of ['day', 'night', 'wonder', 'tension', 'fight']) {
      await page.selectOption('#chMusic select[data-snd="music"]', 'syn:pad-' + k); await page.waitForTimeout(4200);
      const g = await page.evaluate(async () => { // gain from the piece to the speakers: the trim, the music bus and the master volume
        const n = window.__mes[window.__mes.length - 1], a = n.context.createAnalyser(); a.fftSize = 2048; n.connect(a);
        const t1 = performance.now(); // until the new piece plays and the one before is gone
        while (performance.now() - t1 < 8000 && !(n.mediaElement.currentTime > 1.5 && window.__mes.slice(0, -1).every(m => m.mediaElement.paused))) await new Promise(r => setTimeout(r, 100));
        const d = n.context.__tap, buf = new Float32Array(2048); let x = 0, y = 0; const t0 = performance.now();
        while (performance.now() - t0 < 2500) { a.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; x += s; d.getFloatTimeDomainData(buf); s = 0; for (const v of buf) s += v * v; y += s; await new Promise(r => setTimeout(r, 40)); }
        return Math.sqrt(y / x);
      });
      res[k] = +(loud[k] * g).toFixed(4);
    }
    const v = Object.values(res), db = (x) => 20 * Math.log10(x), spread = db(Math.max(...v)) - db(Math.min(...v));
    check('F11 the five pieces are within 4 dB of each other', spread <= 4, { res, spread: +spread.toFixed(1) });
    check('F11 music is well audible at the default volume (about -24 dBFS, not -30 or below)', Math.min(...v) >= 0.045, res);
    await browser.close();
  }
  // F12: a recording that does not start: the Probelauf says so, then a stand-in plays
  {
    const { browser, ctx, page } = await launch({ tap: true });
    await ctx.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return new Promise(() => {}); }; });
    await page.evaluate(() => { const k = 'eulenbach3-v2', ST = JSON.parse(localStorage.getItem(k)) || {}; ST.scenes = ST.scenes || {}; ST.scenes[1] = Object.assign({}, ST.scenes[1], { atmo: [] }); localStorage.setItem(k, JSON.stringify(ST)); });
    await page.reload(); await page.waitForTimeout(1200);
    await startScene(page, 1); await page.waitForTimeout(4300);
    await page.click('#checkCtl summary').catch(() => {}); if (!(await page.isVisible('#checkCtl [data-chk="run"]'))) await page.click('#checkCtl summary');
    await page.click('#checkCtl [data-chk="run"]'); await page.waitForTimeout(1300);
    const it = await page.$$eval('#chkList li', l => l.map(x => x.className + ': ' + x.querySelector('b').textContent));
    check('F12 the Probelauf finds music that is set but silent', it.some(x => /^bad: .*Musik.*stumm/.test(x)), it);
    await page.waitForTimeout(7000);
    const rms = await page.evaluate(() => window.__rms), toast = await page.textContent('#toast');
    check('F12 a piece that does not start is replaced by the stand-in music, with a message', rms > 0.004 && /Ersatz/.test(toast), { rms, toast });
    await browser.close();
  }
  // F13: the audio device fails (speakers changed, the projector takes the sound): the sound starts again by itself
  {
    const { browser, ctx, page, errors } = await launch({ tap: true });
    await startScene(page, 1); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__ctxs[0].dispatchEvent(new Event('error')));
    await page.waitForTimeout(3500);
    const st = await page.evaluate(() => window.__ctxs.map(c => c.state));
    const toast = await page.textContent('#toast'), now = (await page.textContent('#nowPlay')).replace(/\s+/g, ' ');
    check('F13 after a failure of the audio device the sound runs again on a new context, with a message', st.length === 2 && st[0] === 'closed' && st[1] === 'running' && /Village Consort/.test(now) && /Feuer/.test(now), { st, now, toast });
    await view(page, 'spielen'); await page.click('#checkCtl summary'); await page.click('#checkCtl [data-chk="run"]'); await page.waitForTimeout(1300);
    const it = await page.$$eval('#chkList li', l => l.map(x => x.className + ': ' + x.querySelector('b').textContent));
    check('F13 the Probelauf names the failure and offers a restart', it.some(x => /^warn: Der Ton ist vorhin ausgefallen/.test(x)), it);
    check('F13 no console errors', !errors.length, errors);
    await browser.close();
  }
};
