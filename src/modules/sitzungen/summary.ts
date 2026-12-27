import type { LogEntry } from '@/core/types';

/** Rule-based draft of the session report. Pure function: log in, Markdown out. */
export interface SummaryInput { log: Pick<LogEntry, 'type' | 'payload' | 'marked' | 'text' | 'at'>[]; heroes: string[]; style: 'erzaehlt' | 'stichpunkte'; /** own notes may hold secrets, so they are opt-in */ notes?: boolean; names?: Map<string, string> }

export const list = (a: string[]) => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`);
/** "Goblin 1", "Goblin 2" → "2 × Goblin" */
export function countNames(names: string[]): string[] {
  const m = new Map<string, number>();
  for (const x of names) { const k = x.replace(/\s+(#?\d+|[A-Z])$/, ''); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m].map(([k, n]) => (n > 1 ? `${n} × ${k}` : k));
}
/** A decision without what only the game master knows about its consequence. */
export const publicDecision = (text: string) => (/^Folge aus /.test(text) ? '' : text.replace(/\.? ?Folge: [\s\S]*$/, '').trim());
const dot = (s: string) => (/[.!?…“]$/.test(s) ? s : `${s}.`);
const uniq = (a: string[]) => [...new Set(a)];

export interface Fight { foes: string[]; down: string[]; rounds: number; victory?: boolean; boss?: boolean; open?: boolean }
type Beat = { k: 'szene' | 'ort' | 'rast' | 'quest' | 'stufe' | 'entscheidung' | 'notiz' | 'tod'; text: string } | { k: 'kampf'; fight: Fight };

export function beats({ log }: Pick<SummaryInput, 'log'>) {
  const out: Beat[] = [], items: string[] = [];
  let gold = 0, crits = 0, fumbles = 0, fight: Fight | null = null, lastPlace = '';
  const seen = new Set<string>();
  const loose = () => { const l = out[out.length - 1]; if (l?.k === 'kampf' && l.fight.open) return l.fight; const f: Fight = { foes: [], down: [], rounds: 0, open: true }; out.push({ k: 'kampf', fight: f }); return f; };
  for (const e of [...log].sort((a, b) => a.at - b.at)) {
    const p = e.payload ?? {};
    switch (e.type) {
      case 'combat.started': fight = { foes: [], down: [], rounds: 0, boss: p.boss }; out.push({ k: 'kampf', fight }); break;
      case 'combat.ended': if (fight) { fight.rounds = p.rounds ?? 0; fight.victory = p.victory; } fight = null; break;
      case 'creature.defeated': (p.side === 'held' ? (fight ?? loose()).down : p.side === 'gegner' ? (fight ?? loose()).foes : []).push(p.name); break;
      case 'scene.started': case 'scene.completed': if (!seen.has(p.sceneId ?? p.name)) { seen.add(p.sceneId ?? p.name); out.push({ k: 'szene', text: p.name }); } break;
      case 'party.moved': if (p.name !== lastPlace) out.push({ k: 'ort', text: p.name }); lastPlace = p.name; break;
      case 'rest.long': out.push({ k: 'rast', text: 'lang' }); break;
      case 'rest.short': out.push({ k: 'rast', text: 'kurz' }); break;
      case 'quest.completed': out.push({ k: 'quest', text: p.name }); break;
      case 'character.levelup': out.push({ k: 'stufe', text: `${p.name} erreichte Stufe ${p.level}.` }); break;
      case 'npc.status': if (p.status === 'tot') out.push({ k: 'tod', text: p.name }); break;
      case 'item.gained': items.push(p.name); break;
      case 'gold.changed': gold += p.amount ?? 0; break;
      case 'dice.rolled': if (!p.secret) { if (p.crit === 'treffer') crits++; if (p.crit === 'patzer') fumbles++; } break;
      case 'note.logged': { const t = String(p.text ?? e.text ?? '').trim(); const d = e.marked || p.marked ? publicDecision(t) : t; if (d) out.push({ k: e.marked || p.marked ? 'entscheidung' : 'notiz', text: d }); break; }
    }
  }
  return { beats: out.filter((b) => b.k !== 'kampf' || b.fight.foes.length || b.fight.down.length || !b.fight.open), items: countNames(items), gold, crits, fumbles };
}

function fightText(f: Fight): string {
  const foes = countNames(f.foes), down = uniq(f.down);
  const start = f.boss ? 'Dann stand die Gruppe ihrem größten Gegner gegenüber.' : 'Es kam zum Kampf.';
  const won = foes.length ? ` ${f.victory === false ? 'Zwar fielen' : 'Besiegt wurden'} ${list(foes)}${f.victory === false ? ', doch der Sieg blieb aus' : ''}${f.rounds > 1 ? `, nach ${f.rounds} Runden war alles vorbei` : ''}.` : f.victory === false ? ' Die Gruppe musste weichen.' : f.victory ? ' Die Gruppe behielt die Oberhand.' : '';
  return `${start}${won}${down.length ? ` ${list(down)} ${down.length === 1 ? 'ging' : 'gingen'} dabei zu Boden.` : ''}`;
}

export function summarize(input: SummaryInput): string {
  const { beats: all, items, gold, crits, fumbles } = beats(input);
  const usable = all.filter((b) => b.k !== 'notiz' || input.notes);
  if (!usable.length && !items.length && !gold) return '';
  const goldLine = gold > 0 ? `${gold.toLocaleString('de-DE')} GM wanderten in die Kasse` : gold < 0 ? `${Math.abs(gold).toLocaleString('de-DE')} GM wurden ausgegeben` : '';
  if (input.style === 'stichpunkte') {
    const pick = (k: Beat['k']) => usable.flatMap((b) => (b.k === k && 'text' in b ? [b.text] : []));
    const fights = usable.flatMap((b) => (b.k === 'kampf' ? [b.fight] : []));
    const block = (title: string, rows: string[]) => (rows.length ? `### ${title}\n${uniq(rows).map((r) => `- ${r}`).join('\n')}` : '');
    return [
      block('Szenen und Orte', usable.flatMap((b) => (b.k === 'szene' ? [b.text] : b.k === 'ort' ? [`Ankunft: ${b.text}`] : []))),
      block('Entscheidungen', pick('entscheidung')),
      block('Kämpfe', fights.map((f) => [list(countNames(f.foes)) ? `Besiegt: ${list(countNames(f.foes))}` : 'Kampf ohne besiegte Gegner', f.rounds > 0 ? `${f.rounds} ${f.rounds === 1 ? 'Runde' : 'Runden'}` : '', f.down.length ? `zu Boden: ${list(uniq(f.down))}` : ''].filter(Boolean).join(', '))),
      block('Erreicht', [...pick('quest').map((q) => `Quest geschafft: ${q}`), ...pick('stufe'), ...pick('tod').map((t) => `Gestorben: ${t}`)]),
      block('Beute', [...items, ...(goldLine ? [goldLine] : [])]),
      block('Notizen', pick('notiz')),
    ].filter(Boolean).join('\n\n');
  }
  const paras: string[][] = [[]];
  const say = (s: string) => paras[paras.length - 1].push(s);
  if (input.heroes.length) say(`${list(input.heroes)} ${input.heroes.length === 1 ? 'nahm' : 'nahmen'} den Faden wieder auf.`);
  let scenes = 0;
  const NEXT = ['Danach ging es weiter mit', 'Es folgte', 'Später kam'];
  for (const b of usable) {
    if (b.k === 'szene') { if (scenes && paras[paras.length - 1].length) paras.push([]); say(scenes || paras[0].length > (input.heroes.length ? 1 : 0) ? `${NEXT[Math.max(0, scenes - 1) % NEXT.length]} „${b.text}“.` : `Alles begann mit „${b.text}“.`); scenes++; }
    else if (b.k === 'kampf') say(fightText(b.fight));
    else if (b.k === 'ort') say(`Die Gruppe erreichte ${dot(b.text)}`);
    else if (b.k === 'rast') say(b.text === 'lang' ? 'Eine lange Rast gab allen neue Kraft.' : 'Eine kurze Rast musste reichen.');
    else if (b.k === 'quest') say(`Damit war die Quest „${b.text}“ geschafft.`);
    else if (b.k === 'entscheidung') { const m = b.text.match(/^Entscheidung in „(.+?)“: ([\s\S]+)$/); say(m ? `Bei „${m[1]}“ entschied sich die Gruppe: ${dot(m[2])}` : `Eine wichtige Entscheidung fiel: ${dot(b.text)}`); }
    else if (b.k === 'tod') say(`${b.text} überlebte es nicht.`);
    else say(dot(b.text));
  }
  const end: string[] = [];
  if (items.length) end.push(`Zur Beute ${items.length === 1 && !items[0].includes('×') ? 'gehört' : 'gehören'} ${list(items)}.`);
  if (goldLine) end.push(`${goldLine}.`);
  if (crits + fumbles > 2) end.push(`Die Würfel hatten ihren eigenen Willen: ${crits} × die 20 und ${fumbles} × die 1.`);
  if (end.length) paras.push(end);
  return paras.filter((p) => p.length).map((p) => p.join(' ')).join('\n\n');
}
