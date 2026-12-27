import { kindInfo } from '@/ui/kinds';
import type { Entity, Id } from '@/core/types';

/** What changed between two states. Pure. */
export interface FieldChange { path: string; label: string; before: string; after: string }
export interface Comparison { added: Entity<any>[]; removed: Entity<any>[]; changed: { before: Entity<any>; after: Entity<any>; fields: FieldChange[] }[] }

const SKIP = new Set(['updatedAt', 'createdAt', 'id', 'campaignId', 'kind']);
const LABELS: Record<string, string> = {
  name: 'Name', summary: 'Kurztext', body: 'Text', secret: 'Geheimnis', tags: 'Schlagwörter', links: 'Verknüpfungen', image: 'Bild', visibility: 'Sichtbarkeit', knownBy: 'Bekannt bei', favorite: 'Favorit', deletedAt: 'Papierkorb', source: 'Quelle',
  hp: 'Trefferpunkte', maxHp: 'Trefferpunkte (Maximum)', tempHp: 'Temporäre TP', xp: 'Erfahrung', status: 'Status', goals: 'Ziele', value: 'Wert', max: 'Maximum', time: 'Zeit im Spiel', weather: 'Wetter', party: 'Gruppe', progress: 'Fortschritt', locationId: 'Aufenthaltsort', attitude: 'Haltung', reputation: 'Ruf', coins: 'Münzen', inventory: 'Ausrüstung', spells: 'Zauber', checklist: 'Checkliste', readAloud: 'Vorlesetext', done: 'Erledigt', recap: 'Zusammenfassung', next: 'Wege', x: 'Lage', y: 'Lage', placeId: 'Ort', type: 'Art', relations: 'Beziehungen', memories: 'Erinnerungen', tokens: 'Figuren', fog: 'Nebel', gold: 'Gold', level: 'Stufe', classes: 'Klassen', slotsUsed: 'Zauberplätze', conditions: 'Zustände', scenery: 'Landschaft', rules: 'Regeln', tableRules: 'Tischregeln', subtitle: 'Untertitel', archived: 'Archiviert', thresholds: 'Schwellen', reward: 'Belohnung', text: 'Text',
};
export const fieldLabel = (key: string) => LABELS[key] ?? key;

const isRow = (v: any): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
export function show(v: any): string {
  if (v === undefined || v === null || v === '') return 'leer';
  if (typeof v === 'boolean') return v ? 'ja' : 'nein';
  if (Array.isArray(v)) return v.length ? v.map((x) => (isRow(x) ? `${'done' in x ? (x.done ? '✓ ' : '○ ') : ''}${x.name ?? x.text ?? x.label ?? x.rel ?? x.what ?? 'Eintrag'}` : show(x))).join(', ') : 'leer';
  if (isRow(v)) return Object.entries(v).filter(([, x]) => x !== undefined && x !== null).map(([k, x]) => `${fieldLabel(k)}: ${show(x)}`).join(', ') || 'leer';
  return String(v);
}
const same = (a: any, b: any): boolean => {
  if (a === b || ((a ?? null) === null && (b ?? null) === null)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
};
export function diffEntity(before: Entity<any>, after: Entity<any>): FieldChange[] {
  const out: FieldChange[] = [];
  const walk = (a: Record<string, any>, b: Record<string, any>, prefix: string) => {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if ((!prefix && (SKIP.has(k) || k === 'data')) || same(a[k], b[k])) continue;
      out.push({ path: prefix + k, label: fieldLabel(k), before: show(a[k]), after: show(b[k]) });
    }
  };
  walk(before as any, after as any, '');
  walk(before.data ?? {}, after.data ?? {}, 'data.');
  return out;
}
export function compare(before: Entity<any>[], after: Entity<any>[]): Comparison {
  const live = (r: Entity<any>[]) => new Map<Id, Entity<any>>(r.filter((e) => !e.deletedAt).map((e) => [e.id, e]));
  const a = live(before), b = live(after);
  const by = (x: Entity<any>, y: Entity<any>) => kindInfo(x.kind).one.localeCompare(kindInfo(y.kind).one, 'de') || x.name.localeCompare(y.name, 'de');
  return {
    added: [...b.values()].filter((e) => !a.has(e.id)).sort(by),
    removed: [...a.values()].filter((e) => !b.has(e.id)).sort(by),
    changed: [...b.values()].filter((e) => a.has(e.id)).map((e) => ({ before: a.get(e.id)!, after: e, fields: diffEntity(a.get(e.id)!, e) })).filter((c) => c.fields.length).sort((x, y) => by(x.after, y.after)),
  };
}
