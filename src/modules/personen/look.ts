import type { Entity } from '@/core/types';
import { chance, pick, rng } from './seed';

/** Appearance of the generated portrait. Everything not set by hand comes from the seed. Holds no secrets, players may see it. */
export interface Look { seed?: string; face?: string; skin?: string; hair?: string; hairColor?: string; beard?: string; hat?: string; cloth?: string; extra?: string; eyes?: string; color?: string }
export const LOOK_OPTIONS: Record<'face' | 'hair' | 'beard' | 'hat' | 'cloth' | 'extra', { value: string; label: string }[]> = {
  face: [['schmal', 'Schmal'], ['oval', 'Oval'], ['kantig', 'Kantig'], ['rund', 'Rund'], ['breit', 'Breit'], ['spitz', 'Spitz']],
  hair: [['glatze', 'Glatze'], ['kranz', 'Haarkranz'], ['kurz', 'Kurz'], ['seite', 'Seitenscheitel'], ['lang', 'Lang'], ['zopf', 'Zöpfe'], ['knoten', 'Knoten'], ['locken', 'Locken'], ['wild', 'Wild'], ['irokese', 'Hahnenkamm'], ['welle', 'Welle']],
  beard: [['kein', 'Keiner'], ['stoppel', 'Stoppeln'], ['schnurr', 'Schnurrbart'], ['kinn', 'Kinnbart'], ['voll', 'Vollbart'], ['lang', 'Lang'], ['zoepfe', 'Geflochten']],
  hat: [['kein', 'Nichts'], ['kapuze', 'Kapuze'], ['kappe', 'Kappe'], ['hut', 'Breiter Hut'], ['helm', 'Helm'], ['krone', 'Krone'], ['tuch', 'Kopftuch'], ['turban', 'Turban'], ['haube', 'Haube'], ['spitz', 'Spitzhut'], ['blumen', 'Blätterkranz']],
  cloth: [['robe', 'Robe'], ['ruestung', 'Rüstung'], ['leder', 'Leder'], ['schuerze', 'Schürze'], ['edel', 'Edel'], ['mantel', 'Mantel'], ['fell', 'Fell'], ['wams', 'Wams']],
  extra: [['kein', 'Nichts'], ['narbe', 'Narbe'], ['klappe', 'Augenklappe'], ['brille', 'Brille'], ['ohrring', 'Ohrring'], ['bemalung', 'Bemalung'], ['kette', 'Halskette'], ['sommersprossen', 'Sommersprossen']],
} as any;
for (const k of Object.keys(LOOK_OPTIONS) as (keyof typeof LOOK_OPTIONS)[]) LOOK_OPTIONS[k] = (LOOK_OPTIONS[k] as any[]).map(([value, label]) => ({ value, label }));

export const SKINS: Record<string, string[]> = {
  mensch: ['#efc7a0', '#e2b083', '#cf9565', '#b0754a', '#8a5636', '#613a25'], elf: ['#f1d6bd', '#e3b994', '#c08e63', '#a9aecb', '#7f5a45'], zwerg: ['#e8b48c', '#d79a70', '#b87a52', '#8d5a3c'], halbling: ['#f0c9a4', '#dba679', '#b67c52', '#7d4f35'],
  gnom: ['#efc3a2', '#dca07c', '#c08a63', '#8f6248'], ork: ['#93a26e', '#768a5c', '#a3a88f', '#6d7a70'], goblin: ['#9db14f', '#b9a54c', '#7f9a55'], tiefling: ['#c8655a', '#a4629c', '#8067b4', '#d6907c', '#8d4a5a'], drache: ['#b87a3f', '#98a0a8', '#a8453a', '#5b8b68', '#c7a24c', '#5f7fa6'],
};
export const HAIRS: Record<string, string[]> = {
  mensch: ['#2b1c16', '#4a2d1c', '#7a4a26', '#a8702f', '#d3a552', '#8d3a1c', '#1c181f'], elf: ['#e8dcb8', '#c9ccd8', '#2b2430', '#b57a35', '#7f8f6a'], zwerg: ['#8d3a1c', '#b5622a', '#4a2d1c', '#d0a050', '#2b1c16'], halbling: ['#6b4023', '#a8702f', '#4a2d1c', '#8d3a1c'],
  gnom: ['#e8e2d6', '#c9568a', '#4f9a9a', '#d98a3a', '#8b62b8'], ork: ['#1c181f', '#3a2a26', '#5a3626'], goblin: ['#1c181f', '#4a3a20', '#7a3626'], tiefling: ['#1c181f', '#4b2a52', '#7d2434', '#d8d0dc'], drache: ['#2b2430'],
};
export const EYES = ['#7fb7d8', '#8fbf6a', '#a9743a', '#c9a04a', '#7d8fa6', '#6a4a34'];
export const ACCENTS = ['#c9503f', '#d98a35', '#c9a545', '#5f9a5a', '#3f8f8a', '#4d6fb0', '#7a58b0', '#a8487f', '#8a8f9a', '#9a6a3c'];

export const speciesKey = (s?: string) => { const t = (s ?? '').toLowerCase(); return ['elf', 'zwerg', 'halbling', 'gnom', 'goblin', 'ork', 'tiefling', 'drache'].find((k) => t.includes(k)) ?? 'mensch'; };
export const isOld = (age?: string) => /alt|greis|(^|\D)([6-9]\d|\d{3,})/i.test(age ?? '') && !/jung/i.test(age ?? '');

export type FullLook = Required<Omit<Look, 'color'>> & { color?: string; species: string; old: boolean; bg: number; nose: number; tone: number; female: boolean };
export function lookOf(e: Pick<Entity<any>, 'id' | 'data'>): FullLook {
  const d = e.data ?? {}, own: Look = d.look ?? {}, seed = own.seed || e.id, r = rng(`portrait:${seed}`);
  const species = speciesKey(d.species), g = (d.gender ?? '').toLowerCase();
  const female = g.startsWith('w') || (!g.startsWith('m') && r() < 0.5), old = isOld(d.age);
  const face = pick(species === 'zwerg' || species === 'ork' ? ['breit', 'kantig', 'breit'] : species === 'elf' ? ['schmal', 'spitz', 'oval'] : species === 'halbling' || species === 'gnom' ? ['rund', 'oval', 'rund'] : species === 'goblin' ? ['spitz', 'breit'] : ['schmal', 'oval', 'kantig', 'rund', 'breit', 'spitz'], r);
  const hair = pick(female ? ['lang', 'zopf', 'knoten', 'locken', 'welle', 'lang', 'kurz', 'seite', 'wild'] : old ? ['kranz', 'glatze', 'kranz', 'lang', 'kurz'] : ['kurz', 'seite', 'wild', 'glatze', 'locken', 'lang', 'irokese', 'welle', 'knoten'], r);
  const beard = pick(species === 'elf' || species === 'goblin' || species === 'drache' ? ['kein'] : species === 'zwerg' ? (female ? ['kein', 'kein', 'zoepfe'] : ['lang', 'zoepfe', 'voll', 'lang']) : female ? ['kein'] : ['kein', 'stoppel', 'schnurr', 'kinn', 'voll', 'voll', 'lang', 'kein'], r);
  const cloth = d.clothes ?? pick(['robe', 'leder', 'edel', 'mantel', 'fell', 'wams', 'ruestung', 'schuerze'], r);
  const hats: Record<string, string[]> = { robe: ['kein', 'kapuze', 'haube', 'spitz', 'turban', 'kein'], ruestung: ['kein', 'helm', 'helm', 'kein'], leder: ['kein', 'tuch', 'kappe', 'hut', 'kein'], schuerze: ['kein', 'tuch', 'kappe', 'haube', 'kein'], edel: ['kein', 'krone', 'hut', 'kappe', 'kein'], mantel: ['kapuze', 'hut', 'kein', 'tuch', 'kapuze'], fell: ['kein', 'kapuze', 'blumen', 'kein', 'tuch'], wams: ['kein', 'kappe', 'hut', 'kein', 'kein'] };
  const hat = pick(hats[cloth] ?? ['kein'], r);
  const extra = pick(['kein', 'kein', 'kein', 'narbe', 'ohrring', 'kette', 'sommersprossen', 'klappe', 'brille', 'bemalung'], r);
  const skin = pick(SKINS[species], r), hc = pick(HAIRS[species], r), eyes = pick(EYES, r);
  const base: FullLook = { seed, face, hair, beard, hat, cloth, extra, skin, hairColor: old && species !== 'gnom' ? pick(['#d9d4cc', '#b9b3ae', '#8f8a88'], r) : hc, eyes, species, old, female, bg: Math.floor(r() * 4), nose: r(), tone: r() };
  if (chance(0.5, r) && base.hat === 'kapuze') base.extra = 'kein';
  for (const [k, v] of Object.entries(own)) if (v) (base as any)[k] = v;
  return base;
}
