import type { CampaignData, CombatState, Entity, MapData, Token } from '@/core/types';

/** A rule that fits what is happening right now, with the reason. */
export interface RuleHint { slug: string; reason: string }
export interface HintContext { combat?: CombatState | null; map?: Pick<MapData, 'tokens' | 'ambient' | 'type' | 'zones'> | null; party?: Entity<'character'>[]; travelling?: boolean; weather?: CampaignData['weather'] }

/** Conditions of the standard rules are entries with the same slug. */
const STANDARD = new Set(['betaeubt', 'bewusstlos', 'bezaubert', 'blind', 'erschoepft', 'festgesetzt', 'gelaehmt', 'gepackt', 'kampfunfaehig', 'liegend', 'taub', 'unsichtbar', 'veraengstigt', 'vergiftet', 'versteinert']);
const names = (l: string[]) => { const u = [...new Set(l)]; return u.length > 3 ? `${u.slice(0, 2).join(', ')} und ${u.length - 2} weitere` : u.length > 1 ? `${u.slice(0, -1).join(', ')} und ${u[u.length - 1]}` : u[0]; };
const foes = (a: string, b: string) => (a === 'gegner') !== (b === 'gegner') && a !== 'neutral' && b !== 'neutral';
/** gap between the edges in cells, diagonals count as one */
const gap = (a: Token, b: Token) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) - (Math.max(1, a.size) + Math.max(1, b.size)) / 2;
export const inside = (x: number, y: number, pts: [number, number][]) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on; } return on; };

export function ruleHints({ combat, map, party = [], travelling, weather }: HintContext): RuleHint[] {
  const out: RuleHint[] = [];
  const add = (slug: string, reason: string) => { if (!out.some((h) => h.slug === slug)) out.push({ slug, reason }); };
  const running = combat && combat.status === 'laeuft' ? combat : null;
  if (running) {
    const list = running.combatants.filter((c) => !c.dead), now = running.combatants[running.turn];
    const down = list.filter((c) => c.kind === 'character' && c.hp <= 0);
    if (down.length) add('todesrettungswurf', `${names(down.map((c) => c.name))} bei 0 Trefferpunkten`);
    // the creature whose turn it is comes first
    const order = now && !now.dead ? [now, ...list.filter((c) => c !== now)] : list;
    const by = new Map<string, string[]>();
    for (const c of order) for (const x of c.conditions ?? []) if (STANDARD.has(x.id)) by.set(x.id, [...(by.get(x.id) ?? []), c.name]);
    for (const [id, who] of by) add(id, names(who));
    const conc = order.filter((c) => c.concentration);
    if (conc.length) add('konzentration', conc.map((c) => `${c.name}: ${c.concentration}`).slice(0, 2).join(', '));
    const me = now && map?.tokens.find((t) => (now.tokenId ? t.id === now.tokenId : !!now.entityId && t.entityId === now.entityId));
    if (me && !me.dead) {
      const near = map!.tokens.filter((t) => t.id !== me.id && !t.dead && foes(me.side, t.side) && gap(me, t) < 0.75);
      if (near.length) { add('fernkampf-im-nahkampf', `${me.name} steht neben ${names(near.map((t) => t.name))}`); add('gelegenheitsangriff', `Wenn ${me.name} weggeht`); }
      if (map!.zones?.some((z) => z.type === 'wasser' && inside(me.x, me.y, z.points))) add('unterwasserkampf', `${me.name} ist im Wasser`);
      if (map!.zones?.some((z) => z.type === 'schwierig' && inside(me.x, me.y, z.points))) add('schwieriges-gelaende', `${me.name} steht darin`);
      if (me.elevation) add('sturz', `${me.name} ist ${me.elevation} m hoch`);
    }
    if (running.round <= 1) add('ueberraschung', 'Erste Runde');
  }
  if (map && map.ambient < 0.35) add('licht-und-sicht', 'Die gezeigte Karte ist dunkel');
  else if (map && map.ambient < 0.7) add('licht-und-sicht', 'Dämmerlicht auf der gezeigten Karte');
  const tired = party.filter((p) => p.data.exhaustion > 0);
  if (tired.length) add('erschoepft', tired.map((p) => `${p.name} Stufe ${p.data.exhaustion}`).join(', '));
  if (!running) {
    const conc = party.filter((p) => p.data.concentration);
    if (conc.length) add('konzentration', conc.map((p) => `${p.name}: ${p.data.concentration}`).slice(0, 2).join(', '));
    const down = party.filter((p) => p.data.maxHp > 0 && p.data.hp <= 0);
    if (down.length) add('todesrettungswurf', `${names(down.map((p) => p.name))} bei 0 Trefferpunkten`);
    if (travelling || map?.type === 'region' || map?.type === 'welt' || map?.type === 'hex') { add('reisetempo', travelling ? 'Die Gruppe ist unterwegs' : 'Eine Landkarte ist aufgeschlagen'); add('nahrung-und-wasser', 'Vorräte für den Reisetag'); }
  }
  if (weather && (weather.kind === 'sturm' || (weather.wind ?? 0) >= 50)) add('starker-wind', 'Es stürmt');
  if (weather && weather.temperature <= -18) add('extreme-kaelte', `${weather.temperature} Grad`);
  if (weather && weather.temperature >= 38) add('extreme-hitze', `${weather.temperature} Grad`);
  return out.slice(0, 10);
}
