// Timeline: empty state, eras, events, zoom, planned event becomes due, party history.
export default async ({ open, ok }) => {
  const t = await open('#/m/zeitleiste'), { page } = t; await page.waitForTimeout(500); await t.shot('leer');
  ok(await page.getByText('Doppelklick auf eine leere Stelle').isVisible(), 'empty timeline explains itself');
  const id = await page.evaluate(async () => {
    const { createEntity, db } = await import('/src/core/db.ts'); const { useApp } = await import('/src/core/store.ts'); const { toTime, DEFAULT_CALENDAR: K } = await import('/src/core/clock.ts');
    const c = useApp.getState().campaignId, now = (await db.entities.get(c)).data.time, D = 1440, mk = (name, data, rest = {}) => createEntity('event', { name, campaignId: c, data, ...rest }), y = (n, m = 0) => toTime(K, n, m, 1);
    await mk('Zeitalter der Glut', { era: true, type: 'geschichte', time: y(-420), endTime: y(-180), color: 'var(--glut)' }); await mk('Der lange Frost', { era: true, type: 'geschichte', time: y(-180), endTime: y(-60), color: 'var(--arkan)' }); await mk('Zeit der Krone', { era: true, type: 'geschichte', time: y(-60), endTime: y(20) });
    await mk('Orvane entzündet das erste Feuer', { type: 'geschichte', time: y(-400) }); await mk('Untergang von Alt-Vael', { type: 'katastrophe', time: y(-181) }, { summary: 'Die Stadt sank in einer Nacht.' }); await mk('Krieg der drei Brücken', { type: 'krieg', time: y(-120), endTime: y(-108) }); await mk('Krönung in Vael', { type: 'geschichte', time: y(-60) }); await mk('Die Glocke schweigt', { type: 'geschichte', time: now - 40 * D }); await mk('Lichterfest', { type: 'feiertag', time: now - 9 * D });
    const p = await mk('Der Damm bricht', { type: 'geplant', time: now + 90 }); await mk('Der Baron trifft ein', { type: 'geplant', time: now + 5 * D });
    return { c, plan: p.id };
  });
  await page.getByRole('button', { name: 'Alles', exact: true }).click(); await page.waitForTimeout(400); await t.shot('alles');
  ok(await page.getByRole('button', { name: 'Zeitalter der Glut' }).first().isVisible(), 'eras are drawn');
  await page.evaluate(async (c) => { const { advanceTime } = await import('/src/core/clock.ts'); const { emit } = await import('/src/core/bus.ts'); emit('scene.completed', { sceneId: 's1', name: 'Ankunft an der Furt' }); await new Promise((r) => setTimeout(r, 30)); await advanceTime(c, 240); await new Promise((r) => setTimeout(r, 30)); emit('combat.ended', { combatId: 'k1', rounds: 4, victory: true }); }, id.c);
  await page.waitForTimeout(400);
  ok(await page.getByText('Jetzt fällig: Der Damm bricht').isVisible(), 'a passed planned event raises a notice');
  await page.getByRole('button', { name: 'Ansehen' }).click(); await page.waitForTimeout(400); await t.shot('editor');
  ok(await page.getByRole('dialog', { name: 'Ereignis' }).isVisible(), 'the notice opens the event');
  await page.getByRole('button', { name: 'Ist eingetreten' }).click(); await page.waitForTimeout(300);
  ok((await page.evaluate(async (i) => { const { db } = await import('/src/core/db.ts'); return (await db.entities.get(i)).data.type; }, id.plan)) === 'geschichte', 'planned event becomes history');
  await page.getByRole('button', { name: 'Schließen' }).click();
  await page.getByRole('button', { name: 'Monat', exact: true }).click(); await page.waitForTimeout(400); await t.shot('monat');
  ok(await page.locator('.zeit-marke', { hasText: 'Ankunft an der Furt' }).isVisible(), 'finished scene is part of the way of the party');
  await page.getByText('Weg der Gruppe').click(); await page.waitForTimeout(300); ok(!(await page.locator('.zeit-marke', { hasText: 'Ankunft' }).count()), 'party history can be switched off'); await page.getByText('Weg der Gruppe').click();
  const b = await page.locator('.zeit-buehne').boundingBox(), first = await page.locator('.zeit-strich').first().innerText(); await page.mouse.move(b.x + 400, b.y + 300); await page.mouse.wheel(0, -900); await page.waitForTimeout(300);
  ok((await page.locator('.zeit-strich').first().innerText()) !== first, 'wheel zooms');
  await page.getByRole('button', { name: 'Tage', exact: true }).click(); await page.waitForTimeout(300); await t.shot('tage');
  await page.setViewportSize({ width: 400, height: 800 }); await page.getByRole('button', { name: 'Alles', exact: true }).click(); await page.waitForTimeout(500); await page.waitForSelector('.zeit-marke', { timeout: 15000 }); await t.shot('klein');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling at 400 px');
};
