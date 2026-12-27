import type { AutomationData } from '@/core/types';

/** Pure core of the automation engine: comparing, placeholders, loop guard, undo. No database, no bus. */
export type Op = AutomationData['conditions'][number]['op'];
export const OPS: { value: Op; label: string; satz: string }[] = [
  { value: '=', label: 'ist', satz: 'ist' }, { value: '!=', label: 'ist nicht', satz: 'nicht' }, { value: '>', label: 'größer als', satz: 'über' }, { value: '<', label: 'kleiner als', satz: 'unter' },
  { value: '>=', label: 'mindestens', satz: 'mindestens' }, { value: '<=', label: 'höchstens', satz: 'höchstens' }, { value: 'enthaelt', label: 'enthält', satz: 'enthält' },
];

const zahl = (v: any): number => (typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : typeof v === 'string' && v.trim() ? Number(v.trim().replace(',', '.').replace('−', '-')) : NaN);
const text = (v: any) => String(v ?? '').trim().toLowerCase();
export function gleich(a: any, b: any): boolean {
  if (typeof a === 'boolean' || typeof b === 'boolean') return (a === true || a === 'true') === (b === true || b === 'true');
  const x = zahl(a), y = zahl(b);
  if (!Number.isNaN(x) && !Number.isNaN(y)) return x === y;
  return text(a) === text(b);
}
export function vergleiche(left: any, op: Op, right: any): boolean {
  if (op === '=') return gleich(left, right);
  if (op === '!=') return !gleich(left, right);
  if (op === 'enthaelt') return Array.isArray(left) ? left.some((x) => gleich(x, right)) : !!text(right) && text(left).includes(text(right));
  const a = zahl(left), b = zahl(right);
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : a <= b;
}
/** True only in the moment a value passes a mark, not on every change behind it. */
export const faelltUnter = (vorher: number, jetzt: number, marke: number) => vorher > marke && jetzt <= marke;
export const steigtAuf = (vorher: number, jetzt: number, marke: number) => vorher < marke && jetzt >= marke;

/** 'Phase 2 von {name}' with values from the event. Unknown names stay readable. */
export function fuelle(s: string, werte: Record<string, any>): string {
  return s.replace(/\{([a-zäöüß_]+)\}/gi, (all, key: string) => { const v = werte[key.toLowerCase()]; return v === undefined || v === null || typeof v === 'object' ? all : String(v); });
}

// ---------------------------------------------------------------- guard against loops
export const MAX_TIEFE = 5;
export const MAX_LAEUFE = 25;
const FENSTER = 10_000, RUHE = 60_000;
/** An automation never runs inside its own consequences, a chain ends after five links, and 25 runs in ten seconds are a storm. */
export class Waechter {
  private laeufe = new Map<string, number[]>();
  private ruht = new Map<string, number>();
  /** `pfad` = automations whose consequences led to this event */
  pruefe(id: string, pfad: string[], now: number): 'ok' | 'kreis' | 'tiefe' | 'takt' | 'ruht' {
    if (pfad.includes(id)) return 'kreis';
    if (pfad.length >= MAX_TIEFE) return 'tiefe';
    if ((this.ruht.get(id) ?? 0) > now) return 'ruht';
    const alt = (this.laeufe.get(id) ?? []).filter((t) => t > now - FENSTER);
    if (alt.length >= MAX_LAEUFE) { this.ruht.set(id, now + RUHE); this.laeufe.delete(id); return 'takt'; }
    alt.push(now); this.laeufe.set(id, alt);
    return 'ok';
  }
}

// ---------------------------------------------------------------- undo
const istObjekt = (v: any): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const selbe = (a: any, b: any): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
const mitId = (a: any): a is { id: string }[] => Array.isArray(a) && a.length > 0 && a.every((x) => istObjekt(x) && typeof x.id === 'string');
/**
 * Takes back what changed between `vorher` and `nachher`, but keeps everything that happened since:
 * numbers go back by the difference (gold, XP), lists with ids lose only what was added, other fields only if nobody touched them.
 */
export function zurueck(jetzt: any, vorher: any, nachher: any): any {
  if (selbe(vorher, nachher)) return jetzt;
  if (selbe(jetzt, nachher)) return vorher;
  if (typeof jetzt === 'number' && typeof vorher === 'number' && typeof nachher === 'number') return jetzt - (nachher - vorher);
  if (istObjekt(jetzt) && istObjekt(nachher)) {
    const alt = istObjekt(vorher) ? vorher : {}, out: Record<string, any> = { ...jetzt };
    for (const k of new Set([...Object.keys(alt), ...Object.keys(nachher)])) {
      const v = zurueck(jetzt[k], alt[k], nachher[k]);
      if (v === undefined) delete out[k]; else out[k] = v;
    }
    return out;
  }
  if (Array.isArray(jetzt) && (mitId(nachher) || mitId(vorher))) {
    const alt = new Map<string, any>((vorher ?? []).map((x: any) => [x.id, x])), neu = new Map<string, any>((nachher ?? []).map((x: any) => [x.id, x]));
    const out = jetzt.filter((x: any) => !(neu.has(x.id) && !alt.has(x.id))).map((x: any) => (neu.has(x.id) && alt.has(x.id) ? zurueck(x, alt.get(x.id), neu.get(x.id)) : x));
    for (const [id, x] of alt) if (!neu.has(id) && !out.some((y: any) => y.id === id)) out.push(x);
    return out;
  }
  if (Array.isArray(jetzt) && Array.isArray(nachher)) {
    const added = nachher.filter((x: any) => !(vorher ?? []).some((y: any) => selbe(x, y))), gone = (vorher ?? []).filter((x: any) => !nachher.some((y: any) => selbe(x, y)));
    return [...jetzt.filter((x: any) => !added.some((y: any) => selbe(x, y))), ...gone];
  }
  return jetzt;
}
