import { renderToStaticMarkup } from 'react-dom/server';
import { assetUrl, saveAsset } from '@/core/assets';
import { db, newId, updateEntity } from '@/core/db';
import type { Entity, Id, Token } from '@/core/types';
import { complete, designFromEquipment, type Design, randomDesign } from './design';
import { Figure, type View } from './Figure';
import { dark, light } from './geo';

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild lässt sich nicht lesen')); i.src = src; });
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild lässt sich nicht speichern'))), 'image/webp', 0.92));
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }

/** Design to a finished picture. */
export async function renderFigure(design: Record<string, any>, view: View, w: number, h: number): Promise<Blob> {
  const d = complete(design), [c, g] = canvas(w, h);
  if (d.bild && (view === 'token' || view === 'portraet')) {
    const src = await assetUrl(d.bild), img = src ? await picture(src) : undefined;
    if (img) {
      const round = view === 'token', ring = round ? w * 0.05 : 0, side = Math.min(img.width, img.height) / (d.bildZoom ?? 1), sh = round ? side : Math.min(img.height, (side * 4) / 3), sw = round ? side : (sh * 3) / 4;
      const x = Math.max(0, Math.min(img.width - sw, (d.bildX ?? 0.5) * img.width - sw / 2)), y = Math.max(0, Math.min(img.height - sh, (d.bildY ?? 0.5) * img.height - sh / 2));
      if (round) { g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2 - ring, 0, 7); g.clip(); }
      g.drawImage(img, x, y, sw, sh, 0, 0, w, h);
      if (round) { g.restore(); const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, light(d.ring, 0.6)); l.addColorStop(0.5, d.ring); l.addColorStop(1, dark(d.ring, 0.5)); for (const [col, lw] of [['#0d0716', ring * 1.3], [l, ring * 0.8]] as const) { g.beginPath(); g.arc(w / 2, h / 2, w / 2 - ring * 0.7, 0, 7); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); } }
      return toBlob(c);
    }
  }
  const svg = renderToStaticMarkup(<Figure design={d} view={view} size={w} />).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" height="${h}" `);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { g.drawImage(await picture(url), 0, 0, w, h); } finally { URL.revokeObjectURL(url); }
  return toBlob(c);
}

const USERS = ['character', 'npc', 'monster'];
const baking = new Map<Id, Promise<unknown>>();
/** One after the other for each figure: two at once would both start from the old picture and leave the hero with the wrong one. */
export function bakeFigure(id: Id): Promise<Entity<'figure'> | undefined> {
  const next = (baking.get(id) ?? Promise.resolve()).catch(() => {}).then(() => bakeNow(id));
  baking.set(id, next); const done = () => { if (baking.get(id) === next) baking.delete(id); }; next.then(done, done);
  return next;
}
/** Paints token and portrait again and hands them to everybody who uses the figure, also to tokens on maps. */
async function bakeNow(id: Id): Promise<Entity<'figure'> | undefined> {
  const e = (await db.entities.get(id)) as Entity<'figure'> | undefined;
  if (!e) return;
  const key = JSON.stringify(e.data.design ?? {});
  if ((e.data as any).baked === key && e.data.tokenAsset && e.data.portraitAsset) return e;
  const [t, p] = await Promise.all([renderFigure(e.data.design, 'token', 512, 512), renderFigure(e.data.design, 'portraet', 768, 1024)]);
  const token = await saveAsset(t, { name: `${e.name} (Token)`, tags: ['figur'], folder: 'Figuren', license: 'Selbst gestaltet' }), portrait = await saveAsset(p, { name: `${e.name} (Porträt)`, tags: ['figur'], folder: 'Figuren', license: 'Selbst gestaltet' });
  const old = [e.data.tokenAsset, e.data.portraitAsset] as const, swap = new Map<Id, Id>();
  if (old[0]) swap.set(old[0], token.id); if (old[1]) swap.set(old[1], portrait.id);
  const next = await updateEntity<'figure'>(id, { image: token.id, data: { tokenAsset: token.id, portraitAsset: portrait.id, baked: key } as any }, { version: false });
  if (!swap.size) return next;
  for (const u of await db.entities.where('kind').anyOf(USERS).filter((x) => x.data?.figureId === id && !!x.image && swap.has(x.image)).toArray()) await updateEntity(u.id, { image: swap.get(u.image!) }, { version: false });
  await eachToken((k) => k.figureId === id && !!k.image && swap.has(k.image), (k) => { k.image = swap.get(k.image!); });
  // a picture nobody shows any more goes, so that trying things out does not fill the disk
  const gone = old.filter((a): a is string => !!a && a !== token.id && a !== portrait.id);
  if (gone.length) { const rest = (await db.entities.toArray()).map((x) => JSON.stringify(x)); const free = gone.filter((a) => !rest.some((s) => s.includes(a))); for (const a of free) if ((await db.assets.get(a))?.tags.includes('figur')) await db.assets.delete(a); }
  return next;
}
async function eachToken(test: (t: Token) => boolean, change: (t: Token) => void): Promise<number> {
  let n = 0;
  for (const m of await db.entities.where('kind').equals('map').filter((x) => !x.deletedAt && (x.data.tokens ?? []).some(test)).toArray()) await updateEntity<'map'>(m.id, (e) => { for (const t of e.data.tokens) if (test(t)) { change(t); n++; } }, { version: false });
  return n;
}
/** Gives a character, person or monster this figure. Returns how many tokens changed and a function that takes it back. */
export async function useFigureFor(figureId: Id, entityId: Id, replaceImage = true): Promise<{ tokens: number; undo: () => Promise<void> } | undefined> {
  const f = await bakeFigure(figureId), e = await db.entities.get(entityId);
  if (!f || !e) return;
  const before = { image: e.image, figureId: e.data.figureId ?? null, face: e.data.face ?? null }, kept = new Map<string, { image: any; figureId: any }>();
  await updateEntity(entityId, { ...(replaceImage || !e.image ? { image: f.data.portraitAsset! } : {}), data: { figureId, face: null } });
  const tokens = await eachToken((t) => t.entityId === entityId, (t) => { kept.set(t.id, { image: t.image, figureId: t.figureId }); t.figureId = figureId; t.image = f.data.tokenAsset; });
  return { tokens, undo: async () => { await updateEntity(entityId, { image: before.image, data: { figureId: before.figureId, face: before.face } }); await eachToken((t) => kept.has(t.id), (t) => { Object.assign(t, kept.get(t.id)); }); } };
}
export async function releaseFigure(entityId: Id) {
  const e = await db.entities.get(entityId), f = e?.data.figureId ? await db.entities.get(e.data.figureId) : undefined;
  if (!e) return;
  await updateEntity(entityId, { data: { figureId: null }, ...(e.image && e.image === f?.data.portraitAsset ? { image: undefined } : {}) });
  await eachToken((t) => t.entityId === entityId && t.figureId === f?.id, (t) => { t.figureId = null; if (t.image === f?.data.tokenAsset) t.image = null; });
}
/** Puts the figure on a map as a free token, next to the middle on an empty field. */
export async function putOnMap(figureId: Id, mapId: Id): Promise<boolean> {
  const f = await bakeFigure(figureId), users = await db.entities.where('kind').anyOf(USERS).filter((x) => !x.deletedAt && x.data?.figureId === figureId).limit(2).toArray(), user = users.length === 1 ? users[0] : undefined;
  if (!f) return false;
  return !!(await updateEntity<'map'>(mapId, (m) => {
    const cx = Math.floor(m.data.w / 2), cy = Math.floor(m.data.h / 2), size = complete(f.data.design).vergroessert ? 2 : 1;
    let spot: [number, number] = [cx, cy];
    find: for (let r = 0; r < 12; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const p: [number, number] = [cx + x + size / 2, cy + y + size / 2]; if (!m.data.tokens.some((t) => Math.hypot(t.x - p[0], t.y - p[1]) < (t.size + size) / 2 - 0.1)) { spot = p; break find; } }
    m.data.tokens.push({ id: newId(), name: user?.name ?? f.name, x: spot[0], y: spot[1], size, side: user?.kind === 'character' ? 'held' : user?.kind === 'monster' ? 'gegner' : 'neutral', entityId: user?.id ?? null, figureId, image: f.data.tokenAsset, ...(user && (user.data.maxHp ?? user.data.hp) ? { hp: user.data.hp, maxHp: user.data.maxHp ?? user.data.hp } : {}) });
  }));
}
/** A first design for a character, person or monster from its species, class and equipment. */
export async function designForEntity(e: Entity<any>): Promise<Design> {
  const d = randomDesign({ spezies: e.data.species ?? (e.kind === 'monster' ? `${e.name} ${e.data.type}` : 'mensch'), klasse: e.data.classes?.[0]?.id ?? e.data.classes?.[0]?.name });
  return e.kind === 'character' ? equip(d, e) : d;
}
export async function equip(d: Record<string, any>, e: Entity<any>): Promise<Design> {
  const inv: any[] = e.data.inventory ?? [], items = await db.entities.bulkGet(inv.map((i) => i.itemId ?? ''));
  return designFromEquipment(d, inv.map((i, n) => ({ ...i, item: items[n] ?? null })));
}
