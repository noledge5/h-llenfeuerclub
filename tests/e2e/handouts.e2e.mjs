import { readFile } from 'node:fs/promises';

export default async ({ open, ok }) => {
  const t = await open('#/', { campaign: false }), p = t.page;
  await p.evaluate(async () => { const { createExample } = await import('/src/beispiel/index.ts'); const { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createExample()); });
  await p.goto(`${p.url().split('#')[0]}#/m/handouts`);
  await p.waitForSelector('.hd-stueck .ho'); await p.waitForTimeout(1500);
  // a preview never hangs below its own sheet
  const over = await p.$$eval('.hd-stueck', (els) => els.filter((e) => { const sheet = e.querySelector('.ho').getBoundingClientRect(), inner = e.querySelector('.ho-inhalt')?.getBoundingClientRect(); return inner && inner.bottom > sheet.bottom + 4; }).length);
  ok(over === 0, 'Vorschau zeigt das ganze Blatt');
  await p.locator('.hd-tisch').scrollIntoViewIfNeeded(); await t.shot('liste');

  await p.getByRole('button', { name: 'Vorlage Brief', exact: true }).click();
  await p.waitForSelector('.hd-werkbank .ho-schreibbar');
  await p.getByRole('textbox', { name: 'Text', exact: true }).fill('Kommt allein. Bringt die Laterne mit.');
  await p.waitForTimeout(900); await t.shot('brief');
  const id = () => p.evaluate(() => location.hash.split('/')[3]);
  const get = (i) => p.evaluate(async (x) => (await import('/src/core/db.ts')).db.entities.get(x), i);
  const brief = await id();
  ok((await get(brief)).data.text === 'Kommt allein. Bringt die Laterne mit.', 'Text auf dem Papier wird gespeichert');
  await p.getByRole('button', { name: 'Allen zeigen' }).click(); await p.waitForTimeout(400);
  const stage = await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.kv.get('stage')).value);
  ok(stage.mode === 'handout' && stage.entityId === brief && (await get(brief)).visibility === 'players', 'Zeigen legt es auf den Spielerbildschirm');
  await p.getByRole('button', { name: 'Drucken und PNG' }).click();
  const [file] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.getByRole('button', { name: 'Als PNG sichern' }).click()]);
  const path = `${process.env.SHOTS ?? 'tests/out'}/export.png`; await file.saveAs(path);
  ok((await readFile(path)).length > 60_000, 'PNG enthält ein Bild');
  await p.getByRole('button', { name: 'Schließen' }).last().click();

  const from = async (label) => { await p.goto(`${p.url().split('#')[0]}#/m/handouts`); await p.getByRole('button', { name: `Vorlage ${label}`, exact: true }).click(); await p.waitForSelector('.hd-werkbank'); await p.waitForTimeout(700); };
  await from('Buch'); await p.getByRole('button', { name: 'Weiterblättern' }).click(); await p.waitForTimeout(1000); await t.shot('buch');
  ok(await p.locator('.ho-seitenzahl').first().isVisible(), 'Buch blättert um');
  await from('Runentext'); await t.shot('runen');
  ok(await p.locator('.hd-unterlage .ho-schrift svg').count() > 5, 'Geheimschrift steht auf dem Blatt');

  await p.goto(`${p.url().split('#')[0]}#/m/handouts?art=dialoge`);
  await p.getByRole('button', { name: 'Gespräch anlegen' }).click(); await p.waitForSelector('.hd-knoten');
  await p.getByLabel('Bedingung').first().selectOption('probe'); await p.waitForTimeout(400);
  await p.getByLabel('Misslingt').first().selectOption('+'); await p.waitForTimeout(500);
  ok(await p.locator('.hd-knoten').count() === 3, 'Misslungene Probe bekommt einen eigenen Zweig');
  await t.shot('dialog');
  await p.getByRole('link', { name: 'Am Tisch spielen' }).click(); await p.waitForSelector('.hd-waehlen button');
  await p.locator('.hd-waehlen > button').first().click(); await p.waitForTimeout(700);
  ok(await p.locator('.hd-protokoll .probe').count() === 1, 'Probe wird gewürfelt und steht im Verlauf'); await t.shot('spiel');
  await p.setViewportSize({ width: 400, height: 800 }); await p.waitForTimeout(300); await t.shot('spiel-klein');
  await p.goto(`${p.url().split('#')[0]}#/m/handouts/${brief}`); await p.waitForTimeout(900); await t.shot('brief-klein');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 401), 'Passt auf 400 Pixel Breite');
};
