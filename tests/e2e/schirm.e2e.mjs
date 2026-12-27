export default async ({ open, ok }) => {
  const t = await open('#/m/schirm'); const p = t.page;
  await p.locator('.fenster').first().waitFor(); await p.waitForTimeout(1500);
  ok((await p.locator('.fenster').count()) >= 5, 'Erkundung steht voll'); await t.shot('schirm-erkundung');
  const box = async (l) => l.boundingBox();
  const w = p.locator('.fenster', { hasText: 'Das sehen alle' }).first(), before = await box(w);
  await p.mouse.move(before.x + 60, before.y + 20); await p.mouse.down(); await p.mouse.move(before.x + 200, before.y + 160, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  const after = await box(w); ok(Math.abs(after.x - before.x) > 80 && after.y > before.y + 60, 'Fenster verschoben und gemerkt');
  await p.mouse.move(after.x + after.width - 8, after.y + after.height - 8); await p.mouse.down(); await p.mouse.move(after.x + after.width - 120, after.y + after.height - 60, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  ok((await box(w)).width < after.width - 60, 'Größe geändert');
  await w.hover(); await w.getByRole('button', { name: /ablegen/ }).click(); await p.locator('.schirm-ablage button').click(); await p.waitForTimeout(300);
  ok(await w.isVisible(), 'Ablegen und zurückholen');
  await w.hover(); const [pop] = await Promise.all([t.ctx.waitForEvent('page'), w.getByRole('button', { name: /eigenem Fenster/ }).click()]);
  await pop.locator('.schirm-solo .buehnenbild').waitFor(); ok(true, 'Fenster im eigenen Browserfenster'); await pop.close();
  await p.getByRole('button', { name: 'Schirm einrichten' }).click(); await p.getByRole('button', { name: 'Zurücksetzen' }).click(); await p.getByRole('button', { name: 'Wieder wie am Anfang?' }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(Math.abs((await box(w)).x - before.x) < 3, 'Zurücksetzen');
  await p.evaluate(async () => { (await import('/src/core/bus.ts')).emit('combat.started', { combatId: 'e2e' }); }); await p.waitForTimeout(1500);
  ok((await p.getByRole('tab', { name: 'Kampf' }).getAttribute('aria-selected')) === 'true', 'Kampfbeginn wechselt die Anordnung'); await t.shot('schirm-kampf');
  await p.evaluate(async () => { (await import('/src/core/bus.ts')).emit('combat.ended', { combatId: 'e2e', rounds: 2 }); }); await p.waitForTimeout(400);
  ok((await p.getByRole('tab', { name: 'Erkundung' }).getAttribute('aria-selected')) === 'true', 'Danach zurück');
  for (const [n, f] of [['Gespräch', 'gespraech'], ['Reise', 'reise']]) { await p.getByRole('tab', { name: n }).click(); await p.waitForTimeout(1100); await t.shot(`schirm-${f}`); }
  await p.getByRole('tab', { name: 'Gespräch' }).click();
  const note = p.getByRole('textbox', { name: 'Notizzettel' }); await note.fill('Der Wirt schuldet uns 5 Gold'); await p.waitForTimeout(800); await p.reload(); await note.waitFor();
  await p.waitForTimeout(500); ok((await note.inputValue()).includes('5 Gold'), 'Notizzettel bleibt');
  await p.getByRole('button', { name: 'Fenster', exact: true }).click(); await p.waitForTimeout(300); await t.shot('schirm-auswahl'); await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(700); await t.shot('schirm-handy');
  ok((await p.locator('.schirm-punkte button').count()) >= 5, 'Am Handy ein Stapel zum Wischen');
};
