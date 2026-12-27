// Shared helpers of the SRD converters. Pure functions, tested in src/modules/zauber/srd.test.ts.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const slug = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[’']/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\+/g, 'plus-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const de = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
/** 5 ft = 1.5 m (one cell), 1 mile = 1.5 km, like the German SRD. */
export const metres = (ft) => Math.round(ft * 0.3 * 100) / 100;
export const rangeText = (ft) => (ft >= 5280 ? `${de((ft / 5280) * 1.5)} km` : `${de(metres(ft))} m`);
export const kg = (lb) => Math.round(lb * 0.5 * 1000) / 1000;
/** 2d6 + 3 -> 2d6+3 */
export const dice = (s) => String(s).replace(/\s+/g, '');
export const germanText = (t) => t.replace(/gleißend/g, 'strahlend').replace(/Gleißend/g, 'Strahlend').replace(/ /g, ' ').trim();

/** Front matter (flat) and body of a Markdown page. */
export function page(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text.trim() };
  const meta = {};
  for (const l of m[1].split('\n')) { const k = l.match(/^([\w-]+):\s*(.*)$/); if (k) meta[k[1]] = k[2].replace(/^"(.*)"$/, '$1'); }
  return { meta, body: m[2].trim() };
}
export const norm = (s) => s.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9+' ]/g, ' ').replace(/\s+/g, ' ').trim();
/** All pages of a folder, found by title and alias: { en, meta, body, deName, deBody } */
export function pages(rpg, folder) {
  const out = new Map(), en = join(rpg, 'world', folder), ger = join(rpg, 'translations/de/world', folder);
  for (const f of readdirSync(en)) {
    const name = f.replace(/\.md$/, ''), p = page(readFileSync(join(en, f), 'utf8'));
    const d = existsSync(join(ger, f)) ? page(readFileSync(join(ger, f), 'utf8')) : null;
    const entry = { en: name, meta: p.meta, body: p.body, deName: d?.meta.name, deBody: d ? germanText(d.body) : '' };
    out.set(norm(name), entry);
    for (const a of p.meta.aliases?.match(/"[^"]+"|[^,[\]]+/g) ?? []) if (!out.has(norm(a))) out.set(norm(a), entry);
  }
  return out;
}
export function pack(dir) {
  const release = JSON.parse(readFileSync(join(dir, 'dist/release.json'), 'utf8')), text = JSON.parse(readFileSync(join(dir, 'dist/i18n/en.json'), 'utf8'));
  return { content: release.content, text };
}
export const DAMAGE = { acid: 'saeure', force: 'energie', psychic: 'psychisch', bludgeoning: 'wucht', necrotic: 'nekrotisch', fire: 'feuer', lightning: 'blitz', poison: 'gift', cold: 'kaelte', radiant: 'strahlend', piercing: 'stich', thunder: 'donner', slashing: 'hieb' };
export const CLASS = { barbarian: 'barbar', bard: 'barde', druid: 'druide', warlock: 'hexenmeister', fighter: 'kaempfer', cleric: 'kleriker', wizard: 'magier', monk: 'moench', paladin: 'paladin', rogue: 'schurke', ranger: 'waldlaeufer', sorcerer: 'zauberer' };
/** First sentence for cards and search, at most ~150 characters. */
export function firstSentence(t) {
  const flat = t.replace(/\*+/g, '').replace(/[-#|]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
  const s = flat.match(/^.{20,}?[.!?:](?=\s|$)/)?.[0] ?? flat;
  return s.length > 150 ? `${s.slice(0, s.lastIndexOf(' ', 147))} …` : s;
}
/** folders of the unpacked npm packages: node zauber.mjs <5e-srd-5.2> <5e-srd-5.1> <system-5e> */
export function folders() { const [a, b, c] = process.argv.slice(2); if (!c) { console.error('Aufruf: node tools/srd/<skript>.mjs <5e-srd-5.2> <5e-srd-5.1> <system-5e>   (entpackte npm-Pakete)'); process.exit(1); } return [a, b, c]; }
