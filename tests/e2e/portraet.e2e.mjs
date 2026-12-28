// A picture of one's own for a hero, a person and a beast of the library: upload, cut, token, fight, undo, remove, seeds.
export default async ({ open, ok }) => {
  const t = await open('#/m/kampagnen'), p = t.page, go = async (h, w = 900) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(w); };
  await p.evaluate(async () => { const { createEulenbach } = await import('/src/eulenbach/index.ts'), { useApp } = await import('/src/core/store.ts'); useApp.getState().setCampaign(await createEulenbach()); });
  // like ComfyUI: upright PNG with the prompt inside
  const png = Buffer.from(await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 832; c.height = 1216; const g = c.getContext('2d'); g.fillStyle = '#2255cc'; g.fillRect(0, 0, 832, 1216); g.fillStyle = '#ff2020'; g.beginPath(); g.arc(416, 365, 190, 0, 7); g.fill();
    const b = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer()), text = new TextEncoder().encode('prompt\0GEHEIMER PROMPT'), chunk = new Uint8Array(12 + text.length), v = new DataView(chunk.buffer);
    v.setUint32(0, text.length); chunk.set(new TextEncoder().encode('tEXt'), 4); chunk.set(text, 8); let k = 0xffffffff; for (const x of chunk.subarray(4, 8 + text.length)) { k ^= x; for (let i = 0; i < 8; i++) k = (k >>> 1) ^ (k & 1 ? 0xedb88320 : 0); } v.setUint32(8 + text.length, (k ^ 0xffffffff) >>> 0);
    return [...b.subarray(0, 33), ...chunk, ...b.subarray(33)];
  }));
  const file = { name: 'ComfyUI_00001_.png', mimeType: 'image/png', buffer: png };
  const see = (id) => p.evaluate(async (id) => {
    const { db } = await import('/src/core/db.ts'), e = await db.entities.get(id), maps = await db.entities.where('kind').equals('map').toArray(), a = e.image && await db.assets.get(e.image), f = e.data.face && await db.assets.get(e.data.face);
    const mid = async (x) => { if (!x) return null; const b = await createImageBitmap(x.blob), c = new OffscreenCanvas(1, 1), g = c.getContext('2d'); g.drawImage(b, b.width / 2, b.height / 2, 1, 1, 0, 0, 1, 1); return { w: b.width, h: b.height, red: g.getImageData(0, 0, 1, 1).data[0] > 180, text: (await x.blob.text()).includes('GEHEIMER') }; };
    return { image: e.image, face: e.data.face, whole: await mid(a), cut: await mid(f), tokens: maps.flatMap((m) => m.data.tokens ?? []).filter((k) => k.entityId === id).map((k) => k.image) };
  }, id);
  const give = async (name) => { await p.getByRole('button', { name: `Eigenes Bild für ${name}` }).first().click(); await p.getByRole('dialog').getByLabel('Bild wählen').setInputFiles(file); await p.locator('.zuschnitt img').waitFor(); await p.waitForTimeout(300); };
  const take = async () => { await p.getByRole('button', { name: 'Bild übernehmen' }).click(); await p.getByRole('dialog').waitFor({ state: 'detached' }); await p.waitForTimeout(500); };

  // person with a painted figure who stands on a map
  const painted = await see('eul-npc-snirk'); await go('#/m/personen/eul-npc-snirk'); await p.getByRole('button', { name: 'Eigenes Bild für Snirk' }).click(); ok(await p.getByRole('dialog').getByText('Strg+V').isVisible(), 'Ohne eigenes Bild wartet eine Ablage'); await t.shot('ablage'); await p.keyboard.press('Escape');
  await give('Snirk'); await t.shot('ausschnitt'); await take(); let s = await see('eul-npc-snirk');
  ok(s.whole?.w === 832 && s.whole.h === 1216, 'Das ganze Bild steht auf der Karteikarte'); ok(s.cut?.w === 512 && s.cut.h === 512 && s.cut.red, 'Der Ausschnitt trifft das Gesicht'); ok(!s.whole.text && !s.cut.text, 'Der Prompt aus der Datei ist weg');
  await t.shot('person');
  await p.locator('.toast, [class*=meldung]').filter({ hasText: 'Snirk hat ein neues Bild' }).getByRole('button', { name: 'Rückgängig' }).last().click(); await p.waitForTimeout(700); s = await see('eul-npc-snirk'); ok(s.image === painted.image && !s.face, 'Rückgängig holt das alte Bild');

  // heroine: sheet, new token, fight
  await go('#/m/charaktere/eul-held-kaempferin'); await give('Kämpferin'); await take(); await t.shot('heldin'); s = await see('eul-held-kaempferin'); ok(s.cut?.red, 'Heldin hat ihr Bild');
  // beast of the adventure: tokens that are placed by the fight
  const zweigling = await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('kind').equals('monster').toArray()).find((e) => e.name === 'Zweigling' && e.campaignId).id);
  await go(`#/m/bestiarium/${zweigling}`); ok(await p.evaluate(() => { const b = document.querySelector('.best-auftritt .portraet-knopf button'), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) && r.bottom < document.querySelector('.best-leiste').getBoundingClientRect().top; }), 'Der Knopf liegt frei neben der Werkzeugleiste'); await give('Zweigling'); await take(); await t.shot('bestie');
  await go('#/m/begegnungen/eul-kampf-finale'); await p.getByRole('button', { name: 'Kampf starten' }).click(); await p.getByRole('button', { name: 'Initiative würfeln' }).click(); await p.waitForTimeout(1500); await t.shot('kampf');
  const z = await see(zweigling), h = await see('eul-held-kaempferin'); ok(z.tokens.length >= 4 && z.tokens.every((x) => x === z.face), 'Neue Marken der Bestie tragen das Gesicht'); ok(h.tokens.length === 1 && h.tokens[0] === h.face, 'Die Marke der Heldin auch');
  // tokens on the map follow a removal
  await go(`#/m/bestiarium/${zweigling}`); await p.getByRole('button', { name: 'Eigenes Bild für Zweigling' }).click(); await p.getByRole('button', { name: 'Eigenes Bild entfernen' }).click(); await p.waitForTimeout(800); s = await see(zweigling); ok(!s.face && !!s.image && s.tokens.every((x) => x && x !== z.face), 'Entfernen bringt die gemalte Figur zurück, auch auf der Karte');

  // library beast: the picture outlives an update of the library and goes with a campaign file
  await go('#/m/bestiarium'); const wolf = await p.evaluate(async () => (await (await import('/src/core/db.ts')).db.entities.where('kind').equals('monster').toArray()).find((e) => e.name === 'Wolf' && e.source?.startsWith('srd'))?.id); await go(`#/m/bestiarium/${wolf}`); await give('Wolf'); await take(); const w1 = await see(wolf); ok(w1.cut?.red, 'Auch ein Tier aus dem Bestiarium bekommt ein Bild');
  await p.evaluate(async () => { const { db } = await import('/src/core/db.ts'); const k = (await db.kv.toArray()).find((x) => x.key.includes('seed:bestiarium')); await db.kv.put({ ...k, value: 0 }); });
  await p.reload(); await p.waitForTimeout(3500); const w2 = await see(wolf); ok(w2.face === w1.face && w2.image === w1.image, 'Es übersteht eine neue Fassung des Bestiariums');
  // drop on the frame
  await go('#/m/personen/eul-npc-snirk'); await p.evaluate((d) => { const f = new File([new Uint8Array(d)], 'x.png', { type: 'image/png' }), dt = new DataTransfer(); dt.items.add(f); document.querySelector('.personen-bogen').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, [...png]); ok(await p.locator('.zuschnitt img').waitFor({ timeout: 5000 }).then(() => true, () => false), 'Ein Bild aufs Porträt ziehen geht auch');
  await p.setViewportSize({ width: 400, height: 860 }); await p.waitForTimeout(300); await t.shot('schmal'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= 400), 'Passt auf 400 Pixel');
};
