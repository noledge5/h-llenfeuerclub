import type { Id } from '@/core/types';

/** Whom does a picture show? The name of the file says it, sometimes the name of its folder. Pure, no pictures here. */
export interface Wer { id: Id; kind: string; name: string; /** entry of the library, not of this campaign */ bibliothek?: boolean; nickname?: string }
export interface Treffer { /** best first */ ids: Id[]; /** same name under another kind (a person who also has a stat block) */ auch: Id[]; /** sicher: taken over without a question */ art: 'sicher' | 'pruefen' | 'niemand' }

const NOISE = new Set('comfyui comfy ui img image images bild bilder portrait portrat portraits foto photo picture pic avatar token character char npc nsc pc monster final finale fertig neu new version ver copy kopie upscale upscaled upscayl hires highres seed sd sdxl flux png jpg jpeg webp temp tmp output out raw untitled unbenannt screenshot download'.split(' '));
const SMALL = new Set('der die das den dem des von vom zu zum zur und mit im in of the and with a an on at'.split(' '));
/** A title alone names nobody for sure. */
const TITLES = new Set('konig konigin prinz prinzessin graf grafin baron baronin lord lady herr frau meister meisterin bruder schwester hauptmann hauptfrau ritter ritterin novize novizin priester priesterin doktor kapitan alter alte junger junge grosser grosse kleiner kleine vater mutter'.split(' '));

/** Umlauts, accents, spelling with ae and camelCase become the same. */
export function words(text: string): string[] {
  const s = text.normalize('NFC').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '').replace(/([aou])e/g, '$1');
  const all = s.split(/[^a-z0-9]+/).flatMap((w) => w.split(/(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/)).filter((w) => w.length > 1 && !/^\d+$/.test(w)), big = all.filter((w) => !SMALL.has(w));
  return big.length ? big : all;
}
export const baseName = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '');
const clean = (l: string[]) => l.filter((w) => !NOISE.has(w) && !/^v\d*$/.test(w));

/** One slip of the pen in a word of five letters, two in a long one. */
export function near(a: string, b: string): boolean {
  const max = Math.min(a.length, b.length) >= 9 ? 2 : Math.min(a.length, b.length) >= 5 ? 1 : 0; if (!max || Math.abs(a.length - b.length) > max || a[0] !== b[0]) return false;
  let p2: number[] = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
  return p[b.length] <= max;
}
const FOLDERS: [string, RegExp][] = [['character', /^(held|charakter|character|hero|spieler|player|pcs?$)/], ['npc', /^(npc|nsc|person|leute)/], ['monster', /^(monster|besti|gegner|kreatur|creature|enem|tier)/]];
/** Folder "Monster" or "Helden": which kind is meant? */
export const kindOf = (folder?: string) => { for (const p of (folder ?? '').split('/').reverse()) { const w = p.toLowerCase().trim(), hit = FOLDERS.find(([, r]) => r.test(w)); if (hit) return hit[0]; } };

const ORDER = ['character', 'npc', 'monster'];
interface Group { all: Wer[]; names: string[][]; kinds: Set<string>; lib: boolean }
/** Prepares the names once, then answers for every file. */
export function matcher(people: Wer[]): (file: string, folder?: string) => Treffer {
  const groups = new Map<string, Group>();
  for (const p of people) { const w = words(p.name); if (!w.length) continue; const key = `${p.bibliothek ? 'b' : 'k'}:${w.join('')}`, g = groups.get(key) ?? { all: [], names: [w], kinds: new Set<string>(), lib: !!p.bibliothek }; g.all.push(p); g.kinds.add(p.kind); const n = p.nickname ? words(p.nickname) : []; if (n.length) g.names.push(n); groups.set(key, g); }
  const list = [...groups.values()];
  const rate = (f: string[], n: string[]) => {
    if (f.join('') === n.join('')) return { score: 1, sure: true };
    const used = new Set<number>(); let hit = 0, sharp = false, slip = false;
    for (const t of n) { let i = f.indexOf(t); if (i < 0) { i = f.findIndex((x) => near(x, t)); if (i >= 0) slip = true; } else if (!TITLES.has(t)) sharp = true; if (i >= 0) { hit += slip ? 0.8 : 1; used.add(i); } }
    if (!hit) return { score: 0, sure: false };
    const cover = hit / n.length, use = used.size / f.length;
    return { score: 0.6 * cover + 0.4 * use, sure: sharp && !slip && use >= 0.5 && (cover >= 1 / 3 || n.length <= 2) };
  };
  return (file, folder) => {
    let f = clean(words(baseName(file))); const last = folder?.split('/').pop();
    if (!f.length && last && !kindOf(last)) f = clean(words(last)); // Hedda/ComfyUI_00001_.png
    if (!f.length) return { ids: [], auch: [], art: 'niemand' };
    const kind = kindOf(folder);
    const hits = list.map((g) => { const r = g.names.map((n) => rate(f, n)).reduce((a, b) => (b.score > a.score ? b : a)); return { g, ...r, score: r.score && r.score + (g.lib ? 0 : 0.1) + (kind && g.kinds.has(kind) ? 0.1 : 0) }; }).filter((x) => x.score > 0.3).sort((a, b) => b.score - a.score || a.g.all[0].name.length - b.g.all[0].name.length).slice(0, 5);
    if (!hits.length) return { ids: [], auch: [], art: 'niemand' };
    const rank = (w: Wer) => (w.kind === kind ? -1 : ORDER.indexOf(w.kind)), inGroup = (g: Group) => [...g.all].sort((a, b) => rank(a) - rank(b)), best = inGroup(hits[0].g), twins = best.length !== hits[0].g.kinds.size;
    return { ids: hits.flatMap((h) => inGroup(h.g).map((w) => w.id)).slice(0, 5), auch: twins ? [] : best.slice(1).map((w) => w.id), art: hits[0].sure && !twins && (!hits[1] || hits[0].score - hits[1].score > 0.07) ? 'sicher' : 'pruefen' };
  };
}
/** Name for somebody new: "meister_holger_00001_.png" becomes "Meister Holger". */
export function nameFrom(file: string): string {
  return baseName(file).normalize('NFC').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').split(/[^\p{L}\d'’]+/u).filter((w) => w && !/^\d+$/.test(w) && !/^v\d+$/i.test(w) && !NOISE.has(w.toLowerCase().replace(/ä/g, 'a'))).map((w) => (SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1))).join(' ');
}
/** A file name every program can write and that finds its way back. */
export const fileNameFor = (name: string) => name.normalize('NFC').replace(/[äöüÄÖÜß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' })[c]!).normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
