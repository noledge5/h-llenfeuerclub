import type { LogEntry } from '@/core/types';
import { conditionName, damageName } from '@/core/rules';
import { formatDuration } from '@/core/clock';

/** One readable German sentence per event of the bus. null = nothing to say. */
export const WEATHER: Record<string, string> = { klar: 'Der Himmel klart auf', wolkig: 'Wolken ziehen auf', regen: 'Es beginnt zu regnen', gewitter: 'Ein Gewitter bricht los', schnee: 'Es schneit', nebel: 'Nebel steigt auf', sturm: 'Ein Sturm kommt auf', asche: 'Asche fällt vom Himmel' };
const QUEST: Record<string, string> = { geruecht: 'ist jetzt ein Gerücht', offen: 'steht jetzt offen', aktiv: 'ist jetzt aktiv', erledigt: 'ist erledigt', gescheitert: 'ist gescheitert' };
const n = (x: any) => Number(x ?? 0).toLocaleString('de-DE');
const dice = (e: string) => String(e ?? '').replace(/(\d*)d(\d+|%)/gi, '$1W$2');
const signed = (x: number) => (x > 0 ? `+${x}` : `−${Math.abs(x)}`);
export type Names = Map<string, string> | undefined;

const S: Record<string, (p: any, names: Names) => string | null> = {
  'entity.created': (p) => `Neu angelegt: ${p.name}.`,
  'entity.deleted': (p) => `Gelöscht: ${p.name}.`,
  'dice.rolled': (p, m) => `${p.by ?? m?.get(p.characterId) ?? 'Es wird gewürfelt'}: ${p.label ? `${p.label}, ` : ''}${dice(p.expr)} ergibt ${p.total}${p.crit === 'treffer' ? ', eine natürliche 20!' : p.crit === 'patzer' ? ', eine natürliche 1.' : '.'}`,
  'scene.started': (p) => `Die Szene „${p.name}“ beginnt.`,
  'scene.completed': (p) => `Die Szene „${p.name}“ ist abgeschlossen.`,
  'combat.started': (p) => (p.boss ? 'Der Bosskampf beginnt!' : 'Ein Kampf beginnt.'),
  'combat.round': (p) => `Runde ${p.round} beginnt.`,
  'combat.turn': (p) => `${p.name} ist am Zug.`,
  'combat.ended': (p) => `Der Kampf endet nach ${p.rounds} ${p.rounds === 1 ? 'Runde' : 'Runden'}${p.victory === undefined ? '' : p.victory ? ' mit einem Sieg' : ' ohne Sieg'}.`,
  'creature.damaged': (p) => `${p.name} erleidet ${n(p.amount)} ${p.type ? `Schaden (${damageName(p.type)})` : 'Schaden'}${p.by ? ` durch ${p.by}` : ''}${p.crit ? ', ein kritischer Treffer!' : '.'}`,
  'creature.healed': (p) => `${p.name} erhält ${n(p.amount)} TP zurück.`,
  'creature.defeated': (p) => (p.side === 'held' ? `${p.name} geht zu Boden.` : `${p.name} ist besiegt.`),
  'creature.condition': (p) => `${p.name} ist ${p.on ? 'jetzt' : 'nicht mehr'} ${conditionName(p.condition).toLowerCase()}.`,
  'spell.cast': (p, m) => (m?.get(p.casterId) ? `${m.get(p.casterId)} wirkt ${p.name}.` : `Der Zauber ${p.name} wird gewirkt.`),
  'fx.play': () => null, 'sfx.play': () => null, 'map.ping': () => null,
  // the timeline logs a jump in time by its two ends
  'time.advanced': (p) => { const m = Math.round(p.minutes ?? p.time - p.oldTime); return !Number.isFinite(m) || !m ? null : m < 0 ? 'Die Zeit wird zurückgestellt.' : `Es ${m === 1 || m === 60 || (m >= 1440 && m < 1500) ? 'vergeht' : 'vergehen'} ${formatDuration(m)}.`; },
  automatik: (p) => (p.ergebnis === 'nichts' || !p.name ? null : p.ergebnis === 'brief' ? `Die Automatik „${p.name}“ macht einen Vorschlag.` : `Die Automatik „${p.name}“ läuft.`),
  'time.day': () => 'Ein neuer Tag bricht an.',
  'weather.changed': (p) => `${WEATHER[p.kind] ?? 'Das Wetter ändert sich'}, ${n(p.temperature).replace('-', '−')} °C.`,
  'party.moved': (p) => `Die Gruppe erreicht ${p.name}.`,
  'rest.short': () => 'Die Gruppe macht eine kurze Rast.',
  'rest.long': () => 'Die Gruppe macht eine lange Rast.',
  'character.levelup': (p) => `${p.name} steigt auf Stufe ${p.level} auf.`,
  'quest.updated': (p) => `Die Quest „${p.name}“ ${QUEST[p.status] ?? 'hat sich geändert'}.`,
  'quest.completed': (p) => { const r = [p.xp && `${n(p.xp)} EP`, p.gold && `${n(p.gold)} GM`].filter(Boolean).join(' und '); return `Die Quest „${p.name}“ ist geschafft${r ? `. Belohnung: ${r}` : ''}.`; },
  'tracker.changed': (p) => `${p.name} steht bei ${p.value} von ${p.max}.`,
  'tracker.reached': (p) => `${p.name} erreicht ${p.at}: ${p.text}`,
  'npc.status': (p) => (p.status === 'tot' ? `${p.name} ist tot.` : p.status === 'vermisst' ? `${p.name} wird vermisst.` : `${p.name} lebt.`),
  'npc.attitude': (p) => `${p.name} denkt jetzt ${p.delta > 0 ? 'besser' : 'schlechter'} über die Gruppe (${signed(p.delta)}).`,
  'faction.reputation': (p) => `Der Ruf bei „${p.name}“ ${p.delta > 0 ? 'steigt' : 'sinkt'} (${signed(p.delta)}).`,
  'map.door': (p) => `Eine Tür wird ${p.open ? 'geöffnet' : 'geschlossen'}.`,
  'map.object': (p) => `${p.name}: ${p.state}.`,
  'map.entered': (p) => `${p.name} betritt einen besonderen Bereich.`,
  'item.gained': (p, m) => `${m?.get(p.characterId) ?? 'Die Gruppe'} erhält ${p.name}.`,
  'gold.changed': (p) => `${p.amount < 0 ? 'Die Gruppe gibt' : 'Die Gruppe erhält'} ${n(Math.abs(p.amount))} GM${p.amount < 0 ? ' aus' : ''}${p.reason ? ` (${p.reason})` : ''}.`,
  'session.started': (p) => `Sitzung ${p.number} beginnt.`,
  'session.ended': (p) => `Sitzung ${p.number} endet nach ${formatDuration(p.minutes)}.`,
  'stage.changed': (p) => (p.mode === 'pause' ? 'Der Spielerbildschirm zeigt die Pause.' : null),
  'note.logged': (p) => p.text,
};
export const SENTENCE_TYPES = Object.keys(S);
export function sentence(e: Pick<LogEntry, 'type' | 'payload' | 'text'>, names?: Names): string | null {
  const f = S[e.type];
  try { return f ? (f(e.payload ?? { text: e.text, name: e.text }, names)?.replace(/\.\.$/, '.') ?? null) : (e.text ?? null); } catch { return e.text ?? null; }
}
export type LogGroup = 'notiz' | 'geschichte' | 'kampf' | 'beute' | 'wurf';
export const groupOf = (type: string): LogGroup => (type === 'note.logged' ? 'notiz' : type === 'dice.rolled' ? 'wurf' : /^(combat|creature|spell)/.test(type) ? 'kampf' : /^(item|gold)/.test(type) || type === 'character.levelup' ? 'beute' : 'geschichte');
