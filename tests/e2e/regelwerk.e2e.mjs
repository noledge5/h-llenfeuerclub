// Search, article with both editions, house rule that shows up at the rule, favourites, cheat sheet, phone.
export default async ({ open, ok }) => {
  const t = await open('#/m/regelwerk'), p = t.page, search = p.getByRole('combobox', { name: 'Regeln durchsuchen' });
  await p.getByRole('heading', { name: 'Regelwerk' }).waitFor();
  await search.fill('erschöpfung'); await p.getByRole('option').first().waitFor();
  ok(/Erschöpf/i.test(await p.getByRole('option').first().innerText()), 'Suche findet Erschöpfung zuerst');
  await search.press('Enter'); await p.locator('.rw-artikel h1', { hasText: /Erschöpf/ }).waitFor();
  const own = async () => p.locator('.rw-eigene').innerText();
  await p.getByRole('group', { name: 'Fassung der Regeln' }).getByRole('button', { name: '2024' }).click(); const neu = await own();
  await p.getByRole('group', { name: 'Fassung der Regeln' }).getByRole('button', { name: '2014' }).click(); await p.waitForTimeout(200); const alt = await own();
  ok(neu.includes('Fassung 2024') && alt.includes('Fassung 2014') && neu !== alt, 'beide Regelfassungen, umschaltbar'); await t.shot('regel');
  await p.getByRole('button', { name: 'Zu den Favoriten' }).click(); await p.locator('.rw-favoriten').waitFor(); ok(true, 'Favorit steht im Inhalt');
  const url = p.url();
  await p.getByRole('button', { name: 'Durch Hausregel ersetzen' }).click(); await p.waitForTimeout(500);
  await p.goto(url); await p.locator('.rw-haus', { hasText: 'Hausregel weicht ab' }).waitFor(); ok(true, 'Hausregel meldet sich an der Regel');
  await p.getByRole('link', { name: 'Hausregeln' }).click(); await p.locator('.rw-hausliste li').first().waitFor(); ok(await p.locator('.rw-hausliste li').count() === 1, 'und steht in der Liste der Hausregeln');
  await search.fill('xyzqwertz'); ok(await p.getByText('Nichts zu „xyzqwertz“').isVisible(), 'keine Treffer: Angebot, eine Regel zu schreiben'); await search.press('Escape');
  await p.getByRole('link', { name: 'Spickzettel' }).click(); await p.getByRole('group', { name: 'Spickzettel' }).waitFor(); await p.waitForTimeout(300); await t.shot('spickzettel'); ok(true, 'Spickzettel öffnet');
  // every article opens without a dead reference
  const dead = await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const all = await db.entities.where('kind').equals('rule').toArray(), ids = new Set(all.map((r) => r.id)); return all.flatMap((r) => (r.data.related ?? []).filter((x) => !ids.has(x) && !all.some((q) => q.id.endsWith(`-${x}`))).map((x) => `${r.id}→${x}`)); });
  ok(!dead.length, `Querverweise zeigen auf echte Regeln ${dead.slice(0, 5).join(', ')}`);
  const h = await open('#/m/regelwerk', { width: 400, height: 800, touch: true }); await h.page.getByRole('combobox', { name: 'Regeln durchsuchen' }).fill('deckung'); await h.page.getByRole('option').first().click(); await h.page.getByRole('link', { name: 'Zum Inhalt' }).waitFor(); await h.shot('regel-handy');
  ok(await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'am Handy läuft nichts über den Rand');
};
