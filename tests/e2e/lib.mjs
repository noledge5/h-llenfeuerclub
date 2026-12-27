// Small Playwright helper. The dev server runs on port 5173.
//   import { open } from './lib.mjs';
//   const t = await open('#/m/wuerfel');            // { page, errors, shot, close }
//   await t.shot('wuerfel');                         // PNG in $SHOTS or tests/out
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

export const BASE = process.env.BASE ?? 'http://127.0.0.1:5173/';
const OUT = process.env.SHOTS ?? 'tests/out';

export async function open(hash = '#/', { width = 1440, height = 900, scale = 1, campaign = true, touch = false } = {}) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, locale: 'de-DE' });
  const page = await ctx.newPage();
  // RUHIG=1: no hot reload in the middle of a test while others edit files
  if (process.env.RUHIG) await page.routeWebSocket(/5173/, () => {});
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => !!document.querySelector('#root > *'));
  if (campaign) await ensureCampaign(page);
  await page.goto(BASE + hash);
  await page.waitForTimeout(600);
  return { browser, ctx, page, errors, shot: async (name) => { mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: `${OUT}/${name}.png` }); return `${OUT}/${name}.png`; }, close: () => browser.close() };
}
/** An empty test campaign, unless one is active already (example campaign). */
export async function ensureCampaign(page) {
  await page.evaluate(async () => {
    const { createEntity, db } = await import('/src/core/db.ts');
    const { useApp } = await import('/src/core/store.ts');
    const id = useApp.getState().campaignId;
    if (id && (await db.entities.get(id))) return;
    const c = await createEntity('campaign', { name: 'Testkampagne', data: { time: 1440 * 200 + 20 * 60 } });
    await db.entities.update(c.id, { campaignId: c.id });
    useApp.getState().setCampaign(c.id);
  });
}
