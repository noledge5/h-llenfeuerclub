import { parseNoun, phrase, plainNoun, upper, type Article, type Case } from './grammar';

/**
 * Table engine, no DOM, no database.
 *   [[2d6+1]]              dice in the text, also [[2W6*10]]
 *   {{Name}}               one row of another table
 *   {{rot|blau|{{Name}}}}  one of several pieces
 *   {{ein:akk:Adj+Ding}}   noun phrase, declined: "einen alten Turm"
 *   {{x=Name}} / {{$x}}    remember a result and use it again; {{#x=Name}} remembers silently
 *   {{^…}}                 capital first letter
 */
export interface Row { text: string; weight?: number; condition?: string }
export type RowIn = string | Row;
export type Tables = Record<string, RowIn[]>;
export type Vars = Record<string, string | number>;
export type Rng = () => number;
export interface Ctx { rng: Rng; lookup: (name: string) => RowIn[] | undefined; vars: Vars; depth?: number; /** names that do not exist */ missing?: Set<string>; used?: Map<string, Set<number>> }

export function seedRng(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();
export const int = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
export const oneOf = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
export function shuffled<T>(rng: Rng, list: readonly T[]): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** 2d6+3, 1W20*10, 3d4-1. Returns null when the text is no formula. */
export function rollFormula(expr: string, rng: Rng): number | null {
  const s = expr.replace(/\s+/g, '').replace(/−/g, '-').toLowerCase();
  if (!/^[+-]?(\d*[dw]\d+|\d+)([+\-*x](\d*[dw]\d+|\d+))*$/.test(s)) return null;
  let total = 0;
  for (const term of s.match(/[+-]?[^+-]+/g) ?? []) {
    let v = term[0] === '-' ? -1 : 1;
    for (const f of term.replace(/^[+-]/, '').split(/[*x]/)) {
      const m = /^(\d*)[dw](\d+)$/.exec(f);
      if (!m) { v *= Number(f); continue; }
      let sum = 0;
      for (let i = 0; i < Math.min(200, Number(m[1] || 1)); i++) sum += int(rng, 1, Math.max(1, Number(m[2])));
      v *= sum;
    }
    total += v;
  }
  return total;
}

const OPS: Record<string, (a: any, b: any) => boolean> = { '=': (a, b) => a === b, '!=': (a, b) => a !== b, '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b };
/** "stufe >= 5 und gelände = wald oder nacht = ja". Empty or not understood = true. */
export function matches(condition: string | undefined, vars: Vars): boolean {
  if (!condition?.trim()) return true;
  return condition.toLowerCase().split(/\s+oder\s+/).some((part) => part.split(/\s+und\s+|,/).every((c) => {
    const m = /^\s*([^\s!<>=]+)\s*(>=|<=|!=|=|>|<)\s*(.+?)\s*$/.exec(c);
    if (!m) return true;
    const key = Object.keys(vars).find((k) => k.toLowerCase() === m[1]);
    if (key === undefined) return m[2] === '!=';
    const a = String(vars[key]).toLowerCase(), n = Number(a), k = Number(m[3].replace(',', '.'));
    return Number.isFinite(n) && Number.isFinite(k) ? OPS[m[2]](n, k) : OPS[m[2]](a, m[3]);
  }));
}
export const asRow = (r: RowIn): Row => (typeof r === 'string' ? { text: r } : r);
export const weightOf = (r: RowIn) => (typeof r === 'string' ? 1 : Math.max(0, r.weight ?? 1));

/** Index of the drawn row, -1 when nothing fits. Rows already drawn in this run are avoided as long as others are left. */
export function drawIndex(rows: RowIn[], ctx: Ctx, key = ''): number {
  const used = ctx.used?.get(key);
  let pool = rows.map((r, i) => i).filter((i) => weightOf(rows[i]) > 0 && matches(asRow(rows[i]).condition, ctx.vars));
  if ((ctx.depth ?? 0) > 9) { const flat = pool.filter((i) => !asRow(rows[i]).text.includes('{{')); if (flat.length) pool = flat; }
  if (used) { const fresh = pool.filter((i) => !used.has(i)); if (fresh.length) pool = fresh; }
  if (!pool.length) return -1;
  let r = ctx.rng() * pool.reduce((s, i) => s + weightOf(rows[i]), 0), hit = pool[pool.length - 1];
  for (const i of pool) { r -= weightOf(rows[i]); if (r < 0) { hit = i; break; } }
  if (ctx.used) { if (!used) ctx.used.set(key, new Set([hit])); else used.add(hit); }
  return hit;
}
const pickRaw = (name: string, ctx: Ctx): string | null => {
  const rows = ctx.lookup(name);
  if (!rows) return null;
  const i = drawIndex(rows, ctx, name.toLowerCase());
  return i < 0 ? '' : asRow(rows[i]).text;
};

/** Ends of the {{…}} that starts at `from`, nested braces allowed. */
function closing(s: string, from: number): number {
  let depth = 0;
  for (let i = from; i < s.length - 1; i++) {
    if (s[i] === '{' && s[i + 1] === '{') { depth++; i++; } else if (s[i] === '}' && s[i + 1] === '}') { depth--; i++; if (!depth) return i + 1; }
  }
  return -1;
}
function splitTop(s: string, sep: string): string[] {
  const out: string[] = []; let depth = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith('{{', i)) { depth++; cur += '{{'; i++; } else if (s.startsWith('}}', i)) { depth--; cur += '}}'; i++; } else if (s[i] === sep && !depth) { out.push(cur); cur = ''; } else cur += s[i];
  }
  return [...out, cur];
}

export function resolve(text: string, ctx: Ctx): string {
  const depth = ctx.depth ?? 0;
  if (depth > 14) return '…';
  const deeper: Ctx = { ...ctx, depth: depth + 1 };
  let out = '', i = 0;
  while (i < text.length) {
    if (text.startsWith('[[', i)) {
      const end = text.indexOf(']]', i);
      const v = end < 0 ? null : rollFormula(text.slice(i + 2, end), ctx.rng);
      if (v !== null) { out += v.toLocaleString('de-DE'); i = end + 2; continue; }
    }
    if (text.startsWith('{{', i)) {
      const end = closing(text, i);
      if (end > 0) { out += token(text.slice(i + 2, end - 2).trim(), deeper); i = end; continue; }
    }
    out += text[i++];
  }
  return out;
}
const NP = /^(der|ein|kein|sein|ihr|-):(nom|akk|dat|gen):(.+)$/;
function token(t: string, ctx: Ctx): string {
  const own = ctx.lookup(t);
  if (own) return resolve(plainNoun(pickRaw(t, ctx)!), ctx);
  if (t[0] === '^') return upper(token(t.slice(1).trim(), ctx));
  if (t[0] === '$') { const v = ctx.vars[t.slice(1)]; return v === undefined ? '' : String(v); }
  const set = /^(#?)([\p{L}_][\p{L}\d_]*)=([^]+)$/u.exec(t);
  if (set) { const v = token(set[3].trim(), ctx); ctx.vars[set[2]] = v; return set[1] ? '' : v; }
  const alt = splitTop(t, '|');
  if (alt.length > 1) return resolve(oneOf(ctx.rng, alt), ctx);
  const np = NP.exec(t);
  if (np) {
    const names = np[3].split('+').map((s) => s.trim());
    const raw = names.map((n) => pickRaw(n, ctx));
    raw.forEach((r, i) => { if (r === null) ctx.missing?.add(names[i]); });
    const noun = parseNoun(raw[raw.length - 1] ?? '');
    if (noun) return resolve(phrase(np[1] as Article, np[2] as Case, raw.slice(0, -1).map((r) => r ?? '').filter(Boolean), noun), ctx);
    return resolve(raw.filter(Boolean).join(' '), ctx);
  }
  if (t.includes('{{') || t.includes('[[')) return resolve(t, ctx);
  ctx.missing?.add(t);
  return `‹${t}›`;
}

/** Every table name a text refers to (for the integrity check and the editor). */
export function references(text: string): string[] {
  const out: string[] = [];
  const walk = (s: string) => {
    let i = 0;
    while ((i = s.indexOf('{{', i)) >= 0) {
      const end = closing(s, i);
      if (end < 0) return;
      let t = s.slice(i + 2, end - 2).trim().replace(/^\^/, '');
      t = t.replace(/^#?[\p{L}_][\p{L}\d_]*=/u, '');
      if (t.includes('|') || t.includes('{{')) splitTop(t, '|').forEach(walk);
      else if (t[0] !== '$') { const np = NP.exec(t); out.push(...(np ? np[3].split('+').map((x) => x.trim()) : [t])); }
      i = end;
    }
  };
  walk(text);
  return out;
}

// ---------------------------------------------------------------- generators made of parts

export interface PartSpec { k: string; l: string; t: string; /** only for the game master */ s?: boolean }
export interface GenSpec { /** template for the headline, may use {{$part}} */ title: string; parts: PartSpec[]; /** silent preparation, runs first */ pre?: string }
export interface Part { k: string; label: string; text: string; secret?: boolean }
export interface GenResult { gen: string; name: string; parts: Part[]; vars: Vars; seed: string; opts: Vars; /** markdown of the open parts */ text: string; /** markdown of the secret parts */ secret: string; summary: string }

const tidy = (s: string) => s.replace(/\b1 (Gold|Silber|Kupfer|Platin)münzen/g, '1 $1münze').replace(/\b1 (Heiltr|Tr)änke/g, '1 $1ank').replace(/\b1 (Mondstein|Granat|Smaragd|Achat)e, je/g, '1 $1, Wert').replace(/ {2,}/g, ' ').replace(/ ([,.;:!?])/g, '$1').replace(/\.\.(?!\.)/g, '.').trim();
export function runSpec(gen: string, spec: GenSpec, lookup: Ctx['lookup'], opts: Vars = {}, o: { seed?: string; prev?: GenResult; keep?: Set<string> } = {}): GenResult {
  const seed = o.seed ?? newSeed();
  const same = !!o.prev && !!o.keep?.size;
  const vars: Vars = { ...(same ? o.prev!.vars : {}), ...opts };
  const used = new Map<string, Set<number>>();
  const run = (t: string, salt: string) => tidy(resolve(t, { rng: seedRng(`${seed}:${gen}:${salt}`), lookup, vars, used }));
  if (spec.pre && !same) run(spec.pre, 'pre');
  // people drawn inside one part must not change gender or culture of the next one
  const { g, kultur } = vars;
  const settle = () => { for (const [k, v] of Object.entries({ g, kultur })) if (v === undefined) delete vars[k]; else vars[k] = v; };
  const parts = spec.parts.map((p): Part => {
    settle();
    const old = o.keep?.has(p.k) ? o.prev?.parts.find((x) => x.k === p.k) : undefined;
    const text = old?.text ?? upper(run(p.t, p.k));
    vars[p.k] = text;
    return { k: p.k, label: p.l, text, secret: p.s };
  }).filter((p) => p.text);
  const md = (list: Part[]) => list.map((p) => `**${p.label}:** ${p.text}`).join('\n\n');
  settle();
  const name = upper(run(spec.title, 'title'));
  settle();
  const open = parts.filter((p) => !p.secret);
  return { gen, name, parts, vars, seed, opts, text: md(open), secret: md(parts.filter((p) => p.secret)), summary: (open.find((p) => p.text !== name) ?? open[0])?.text.slice(0, 160) ?? '' };
}

// ---------------------------------------------------------------- own tables

export interface OwnRow { id: string; weight: number; text: string; condition?: string }
/** Dice ranges per row for one die with as many sides as the weights add up to. */
export function ranges(weights: number[]): { from: number; to: number }[] {
  let at = 0;
  return weights.map((w) => { const n = Math.max(0, Math.round(w)), r = { from: at + 1, to: at + n }; at += n; return r; });
}
export const rangeText = (r: { from: number; to: number }) => (r.to < r.from ? '–' : r.from === r.to ? String(r.from) : `${r.from}–${r.to}`);
/** Whole weights that add up to `sides`, every row keeps at least 1 (as long as there are enough sides). */
export function fitToDie(weights: number[], sides: number): number[] {
  const live = weights.map((w) => Math.max(0, w)), sum = live.reduce((a, b) => a + b, 0) || 1;
  if (weights.length > sides || !weights.length) return weights;
  const exact = live.map((w) => (w / sum) * sides), out = exact.map((x) => Math.max(1, Math.floor(x)));
  let rest = sides - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  for (let i = 0; rest > 0; i++, rest--) out[order[i % order.length]]++;
  while (rest < 0) { const big = out.indexOf(Math.max(...out)); out[big]--; rest++; }
  return out;
}
/** Pasted lines: "1-3 Text", "4: Text", "05–12 | Text", "2x Text", "- Text" or plain text. */
export function parseLines(text: string): { weight: number; text: string }[] {
  const numbered = /^\s*\d+\s*[-–—]\s*\d+/m.test(text); // with ranges around, "4 Nebel" means the 4 on the die
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    let m = /^(\d+)\s*[-–—]\s*(\d+)\s*[.:|)\t ]\s*(.+)$/.exec(l);
    if (m) { const a = Number(m[1]), b = Number(m[2]) || 100; return { weight: Math.max(1, b - a + 1), text: m[3].replace(/^[|:\s]+/, '') }; }
    m = /^(\d+)\s*[x×]\s+(.+)$/i.exec(l);
    if (m) return { weight: Math.max(1, Number(m[1])), text: m[2] };
    m = (numbered ? /^\d+\s*[.:|)\t ]\s*(.+)$/ : /^\d+\s*[.:|)\t]\s*(.+)$/).exec(l);
    if (m) return { weight: 1, text: m[1].replace(/^[|:\s]+/, '') };
    return { weight: 1, text: l.replace(/^[-*•]\s+/, '') };
  }).filter((r) => r.text);
}
/** How often each row comes up in n draws. */
export function distribution(rows: OwnRow[], n: number, rng: Rng, vars: Vars = {}): number[] {
  const out = rows.map(() => 0);
  for (let i = 0; i < n; i++) { const k = drawIndex(rows, { rng, lookup: () => undefined, vars }); if (k >= 0) out[k]++; }
  return out;
}
