// Build an encounter, check it, try it out, start the fight.
import { gruppe } from './kampf.e2e.mjs';
export default async ({ open, ok }) => {
  const t = await open('#/m/begegnungen'), p = t.page;
  await gruppe(p);
  await p.getByRole('button', { name: 'Neue Begegnung' }).first().click();
  await p.getByLabel('Name der Begegnung').fill('Hinterhalt an der Furt');
  await p.getByLabel('Monster suchen').fill('goblin');
  const g = p.getByRole('button', { name: 'Goblin hinzufügen', exact: true });
  for (let i = 0; i < 4; i++) { await g.click(); await p.waitForTimeout(150); }
  await p.getByRole('button', { name: 'Hobgoblin hinzufügen' }).click();
  await p.getByLabel('Welle Hobgoblin').selectOption('2');
  await p.getByRole('heading', { name: 'Welle 2' }).waitFor();
  await p.waitForTimeout(500);
  ok((await p.locator('.glut-kopf span').first().innerText()).includes('300 EP'), 'EP zählen mit'); ok(await p.locator('.glut-kopf strong').first().innerText() === 'Leicht', 'Schwierigkeit für vier auf Stufe 3');
  await p.mouse.move(600, 10); await t.shot('bau');
  await p.getByRole('button', { name: 'Regeln 2014' }).click(); ok((await p.locator('.glut-kopf span').first().innerText()).includes('mal 2'), 'Faktor der Regeln 2014');
  await p.getByRole('tab', { name: 'Ablauf' }).click(); await p.getByPlaceholder('Das Ritual aufhalten').fill('Den Karren schützen');
  await p.getByRole('tab', { name: 'Beute' }).click(); await p.getByLabel('Gold', { exact: true }).fill('25'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Probelauf' }).click(); ok(/\d+ %/.test(await p.locator('.orakel-kugel b').innerText()), 'Probelauf nennt die Siegchance'); await p.waitForTimeout(500); await t.shot('probelauf'); await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Als Vorlage sichern' }).click(); await p.getByRole('button', { name: 'Nutzen' }).first().waitFor({ timeout: 5000 }); ok(true, 'Vorlage in der Liste');
  await p.getByRole('button', { name: 'Kampf starten' }).click(); await p.getByText('Auch für die Gruppe Initiative würfeln').click(); await p.getByRole('button', { name: 'Initiative würfeln' }).click();
  await p.getByRole('heading', { name: 'Initiative!' }).waitFor(); ok(await p.getByText(/Welle 2 ab Runde 2/).isVisible(), 'Welle wartet');
};
