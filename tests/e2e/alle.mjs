// Opens every module once in one browser and reports console errors, empty pages and sideways scrolling on a phone.
//   node tests/e2e/alle.mjs [module…]      SHOTS=dir for pictures
import { mkdirSync } from 'node:fs';
import { BASE, open } from './lib.mjs';
const t = await open('#/'), { page } = t, shots = process.env.SHOTS;
const all = await page.evaluate(() => [...document.querySelectorAll('.atlas li a')].map((a) => a.getAttribute('href').split('/')[2]));
if (process.env.BEISPIEL) { const id = await page.evaluate(async () => { const id = await (await import('/src/beispiel/index.ts')).createExample(); (await import('/src/core/store.ts')).useApp.getState().setCampaign(id); return id; }); console.log('Beispiel', id); }
let bad = 0; if (shots) mkdirSync(shots, { recursive: true });
for (const id of process.argv.length > 2 ? process.argv.slice(2) : all) {
  t.errors.length = 0;
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(`${BASE}#/m/${id}`); await page.waitForTimeout(900);
  const text = await page.evaluate(() => document.querySelector('.buehne')?.innerText ?? ''); if (shots) await page.screenshot({ path: `${shots}/${id}.png` });
  await page.setViewportSize({ width: 400, height: 800 }); await page.waitForTimeout(250);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (shots) await page.screenshot({ path: `${shots}/${id}-handy.png` });
  const e = [...(text.length < 20 ? ['leer'] : []), ...(/gestolpert/.test(text) ? ['gestolpert'] : []), ...(wide > 1 ? [`${wide}px zu breit am Handy`] : []), ...t.errors.map((x) => x.slice(0, 200))];
  if (e.length) bad++; console.log(e.length ? 'FEHLER' : 'ok    ', id, e.slice(0, 3).join(' | '));
}
await t.close(); process.exit(bad ? 1 : 0);
