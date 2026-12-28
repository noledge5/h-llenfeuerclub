import { tokenImageOf } from '@/core/portrait';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { db } from '@/core/db';
import type { Entity, Id, Token } from '@/core/types';
import { pictureOf, TYPE_LIGHT } from '@/modules/bestiarium/lib';
import { type Design, findOption, preset, randomDesign, TIERE, TYPEN } from '@/modules/figuren/design';
import { tokenPicture } from '@/modules/spieltisch/bild';
import type { Look } from '@/modules/spieltisch/zeichnen';
import type { MiniSpec } from './mini';

/** Which miniature stands for a figure. Own models first, then the drawn figure, then own pictures, then what fits the name. */
export const seedOf = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1e6; };
const type = (id: string) => TYPEN.find((t) => t.id === id)!.w, beast = (id: string) => TIERE.find((t) => t.id === id)!.w;
const SCALES: [RegExp, string][] = [[/blau|blue/, '#2f4488'], [/grün|green/, '#2c5a45'], [/schwarz|black|schatten/, '#3a3440'], [/wei(ß|ss)|white|silber|silver|eis/, '#dfe6ea'], [/gold|messing|brass/, '#c9a13f'], [/kupfer|bronze|copper/, '#a8713f']];
const LOOKS: [RegExp, (name: string, seed: number) => Partial<Design>][] = [
  [/skelet/, () => type('skelett')], [/zombie|ghoul|ghul|ghast|wight/, (_, s) => ({ ...type('kultist'), kleidung: 'lumpen', kopf: 'nichts', haut: '#8fa07a', augen: '#e8f0c0', rechts: 'nichts', effekt: 'keiner', pose: 'zaubern', haar: '#3a2519', frisur: s % 2 ? 'wild' : 'kranz', stoff: '#5a4c3c', zubehoer: [] })],
  [/ghost|geist|specter|wraith|gespenst/, () => type('geist')], [/goblin/, () => type('goblin')], [/kult|cult/, () => type('kultist')], [/bandit|räuber|thug|schläger|spion|spy|assassin|dieb/, () => type('bandit')],
  [/wache|guard$|ritter|knight|veteran|soldat|gladiator/, () => type('wache')], [/wirt\b|wirtin/, () => type('wirt')], [/noble|adlig|gräfin|\bgraf\b/, () => type('adlige')],
  [/magier|mage$|zauberer|hexenmeister|\blich/, (n, s) => randomDesign({ klasse: /hexen/.test(n) ? 'Hexenmeister' : 'Magier', spezies: 'Mensch', seed: s })], [/priest|akolyth|acolyte/, (_, s) => randomDesign({ klasse: 'Kleriker', spezies: 'Mensch', seed: s })], [/druid/, (_, s) => randomDesign({ klasse: 'Druide', seed: s })], [/berserk|barbar/, (_, s) => randomDesign({ klasse: 'Barbar', spezies: 'Mensch', seed: s })], [/scout|späher|jäger/, (_, s) => randomDesign({ klasse: 'Waldläufer', seed: s })],
  [/\borc|\bork\b|\borks\b|half-orc/, (_, s) => randomDesign({ klasse: s % 2 ? 'Barbar' : 'Kämpfer', spezies: 'Ork', seed: s })],
  [/wolf|worg|hund\b|mastiff|jackal|schakal|hyena|hyäne|hell-hound/, (n) => ({ ...beast('wolf'), haut: /hell|höllen/.test(n) ? '#5a1f1a' : /winter|eis/.test(n) ? '#e9e4dc' : '#7d7686' })], [/spider|spinne/, () => beast('spinne')],
  [/(?<!pseudo)drach|(?<!pseudo)dragon(?!-turtle|born)|wyrm/, (n) => ({ ...beast('drache'), haut: SCALES.find(([r]) => r.test(n))?.[1] ?? '#a8323a' })],
];
/** A fitting figure for a name, or nothing. Works for German names and for the ids of the bestiary. Pure. */
export function designByName(name: string, seed = seedOf(name)): Design | null { const n = name.toLowerCase(), hit = /werwolf|werewolf/.test(n) ? undefined : LOOKS.find(([r]) => r.test(n)); return hit ? preset(hit[1](n, seed)) : null; }
/** The name on the table may hide who stands there. Then the miniature must not give it away. Pure. */
export const saysWho = (token: string, entity: string) => token.trim().toLowerCase().startsWith(entity.trim().toLowerCase());

const metal = (m: Entity<'monster'>): MiniSpec => ({ k: 'zeichen', svg: renderToStaticMarkup(createElement(pictureOf(m), { width: 288, height: 288, xmlns: 'http://www.w3.org/2000/svg' } as any)), color: TYPE_LIGHT[m.data.type] ?? '#c9a25f' });
const drawn = (design: Record<string, any>, t: Token): MiniSpec => ({ k: 'figur', design: { ...design, pose: design.pose === 'gefallen' ? 'stand' : design.pose, unsichtbar: false, bewusstlos: false, vergroessert: false, groesse: design.groesse, ...(t.side === 'gegner' && !design.pose ? { pose: 'angriff' } : {}) } });
export const MODELS = 'tisch3d:modelle';
/** Models of your own, by entity. Kept outside the entity, so nothing of it travels to a player's phone. */
export const modelsOf = async (): Promise<Record<Id, Id>> => (await db.kv.get(MODELS))?.value ?? {};

/** The creature whose body stands there: the shape worn, or the beast behind a companion that shows only its generated coin. */
async function wesenOf(k: Token): Promise<Entity<any> | undefined> {
  if (k.gestalt) return k.gestalt.monsterId ? db.entities.get(k.gestalt.monsterId) : undefined;
  if (!k.begleiterVon || !k.entityId || k.figureId) return undefined;
  const e = (await db.entities.get(k.entityId)) as Entity<any> | undefined, m = e?.kind === 'npc' && e.data.statblockId ? await db.entities.get(e.data.statblockId) : e, pic = k.image ?? e?.image;
  return m?.kind === 'monster' && (!pic || (await db.assets.get(pic))?.tags?.includes('wesen')) && !(await modelsOf())[k.entityId] ? m : undefined;
}

export async function miniFor(k: Token, load: (id: Id) => Promise<string | undefined>, look: Look = { wound: 0 }): Promise<MiniSpec> {
  // somebody in another shape stands there as that creature, not as a coin with its picture
  const form = await wesenOf(k), t: Token = form ? { ...k, entityId: form.id, name: form.name, figureId: null, image: tokenImageOf(form) } : k;
  const e = t.entityId ? ((await db.entities.get(t.entityId)) as Entity<any> | undefined) : undefined, open = !!e && saysWho(t.name, e.name), who = open ? e : undefined;
  const all = await modelsOf(), own = (who && all[who.id]) ?? (t.figureId ? all[t.figureId] : undefined), model = own ? await db.assets.get(own) : undefined;
  if (model) return { k: 'modell', id: model.id, blob: model.blob, name: model.name };
  const fid = t.figureId ?? who?.data?.figureId, fig = fid ? ((await db.entities.get(fid)) as Entity<'figure'> | undefined) : undefined;
  if (fig && !fig.data.design?.bild && Object.keys(fig.data.design ?? {}).length) return drawn(fig.data.design, t);
  // an own picture beats everything invented
  const pic = await tokenPicture(open || t.image || t.figureId ? t : { ...t, entityId: null }), url = pic ? await load(pic) : undefined;
  if (url) return { k: 'muenze', token: t, url, look };
  const seed = seedOf(who?.id ?? t.id);
  if (who?.kind === 'character') return drawn(randomDesign({ spezies: who.data.species, klasse: who.data.classes?.[0]?.name ?? who.data.class, seed }), t);
  if (who?.kind === 'monster') { const key = who.id.startsWith('srd-monster-') ? who.id.slice(12) : who.name, d = designByName(key, seed); return d ? drawn(d, t) : metal(who as Entity<'monster'>); }
  const byName = designByName(t.name, seed); if (byName) return drawn(byName, t);
  if (who?.kind === 'npc') { const d = designByName(`${who.data.job ?? ''}`, seed); return drawn(d ? { ...d, spezies: findOption('spezies', who.data.species) ?? d.spezies } : { ...randomDesign({ spezies: who.data.species, seed }), rechts: 'nichts', links: 'nichts' }, t); }
  if (t.side === 'held') return drawn(randomDesign({ klasse: t.name, seed }), t);
  return { k: 'muenze', token: t, look };
}
