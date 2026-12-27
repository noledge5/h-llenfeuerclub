// Hall of banners, diplomacy, reputation with bus event, clock, arms editor, widgets, phone.
import { seedPeople } from './personen.e2e.mjs';
export default async ({ open, ok }) => {
  const t = await open('#/m/fraktionen'), p = t.page;
  ok(await p.getByText('Der Wappensaal ist leer').waitFor({ timeout: 15000 }).then(() => true, () => false), 'leerer Saal bietet eine Gründung an');
  await seedPeople(p); await p.waitForSelector('.fraktionen-diplomatie');
  await p.getByRole('button', { name: 'Die Leisen Finger zu Haus Falkenau: Neutral' }).click(); await p.getByRole('button', { name: 'Krieg', exact: true }).click(); await p.getByLabel('Warum?').fill('Gestohlenes Siegel'); await p.getByRole('button', { name: 'Fertig' }).click();
  ok(await p.getByRole('button', { name: 'Haus Falkenau zu Die Leisen Finger: Krieg' }).isVisible(), 'Krieg gilt auf beiden Seiten');
  for (const [a, b, s] of [['Zunft der Glutschmiede', 'Haus Falkenau', 'Bündnis'], ['Freie Flotte', 'Die Leisen Finger', 'Freundlich']]) { await p.getByRole('button', { name: `${a} zu ${b}: Neutral` }).click(); await p.getByRole('dialog').getByRole('button', { name: s, exact: true }).click(); await p.getByRole('button', { name: 'Fertig' }).click(); }
  await t.shot('saal');
  await p.getByRole('link', { name: /Zunft der Glutschmiede/ }).first().click(); await p.waitForSelector('.fraktionen-kopf');
  await p.evaluate(async () => { const { on } = await import('/src/core/bus.ts'); window.__rep = []; on('faction.reputation', (e) => window.__rep.push(e.delta)); });
  await p.getByLabel('Grund').fill('Rettete die Esse'); await p.getByRole('button', { name: '+10' }).click(); await p.waitForTimeout(500);
  ok((await p.evaluate(() => window.__rep.join())) === '10' && await p.getByText('Rettete die Esse').isVisible(), 'Ruf meldet sich und steht in der Chronik');
  await p.getByLabel('Neuer Plan').fill('Der große Hammer'); await p.getByRole('button', { name: 'Uhr anlegen' }).click(); await p.getByRole('button', { name: 'Der große Hammer weiter' }).click(); await p.getByRole('button', { name: 'Der große Hammer weiter' }).click(); await p.waitForTimeout(300); ok(await p.getByLabel('Der große Hammer: 2 von 6').isVisible(), 'Uhr läuft'); await t.shot('fraktion');
  const props = await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('kind').equals('proposal').toArray()).map((x) => x.data.status)); ok(props.length === 1 && props[0] === 'offen', 'Mitglieder reagieren nur als Vorschlag');
  await p.getByRole('button', { name: 'Wappen ändern' }).click(); await p.getByRole('button', { name: 'Drache' }).click(); await p.getByRole('button', { name: 'Geviert' }).click(); await p.waitForTimeout(200); await t.shot('wappen');
  ok(await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('kind').equals('faction').toArray()).some((f) => f.data.arms?.charge === 'drache' && f.data.arms.division === 'geviert')), 'Wappen gespeichert');
  await p.setViewportSize({ width: 400, height: 800 }); await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Handy läuft nicht über'); await t.shot('handy');
};
