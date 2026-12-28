import inhalt from './inhalt.json';

/** The words of the adventure, taken over unchanged from `eulenbach/`. A test compares them with the source. */
export interface SceneText { name: string; session: number; minutes: number; md: string; clueTitle?: string; clues?: { id: string; text: string }[] }
export const SCENES = inhalt.scenes as SceneText[];
export const KNOWLEDGE = inhalt.wissen as Record<string, string>;
export const VOICES = inhalt.npcs;
export const TABLE_RULES = inhalt.tischregeln;

/** The only words that differ: they point at buttons of the old helper. */
export const ADAPTED: [string, string][] = [
  ['(Bereich **Heldinnen**)', '(Modul **Charaktere**, dort kannst du sie drucken)'],
  ['(Bereich **Vorbereiten**)', '(stehen auf der Seite der Kampagne)'],
  ['Starte die Sitzungszeit oben rechts. Sie färbt sich nach 60 Minuten orange.', 'Starte die Sitzung im Modul **Sitzungen**, dann läuft die Zeit mit.'],
  ['(Karte „Halle“ und „Keller & Turmstube“)', '(Karten „Halle“, „Keller“ und „Turmstube“)'],
  ['Der Spieltisch fragt dich danach.', 'Die Automatik fragt dich danach.'],
];
export const adapt = (t: string) => ADAPTED.reduce((s, [a, b]) => s.replace(a, b), t);

const CALLOUT = /^> \[!(\w+)\] ?([^\n]*)\n((?:>[^\n]*(?:\n|$))*)/gm;
const inner = (t: string) => t.replace(/^> ?/gm, '').trim();
export interface Parts { readAloud?: string; body: string; handouts: { title: string; text: string }[]; cliffhanger?: string }
/** First text to read aloud, handouts and cliffhanger get their own place, the rest stays in order. */
export function parts(md: string): Parts {
  const out: Parts = { body: '', handouts: [] };
  out.body = adapt(md).replace(CALLOUT, (all, kind: string, title: string, text: string) => {
    if (kind === 'quote' && !out.readAloud) { out.readAloud = inner(text); return ''; }
    if (kind === 'example') { const name = title.replace(/^Handout · /, ''); out.handouts.push({ title: name, text: inner(text) }); return `Handout: [[${name}]]\n`; }
    if (kind === 'tip') { out.cliffhanger = `**${title}:** ${inner(text)}`; return ''; }
    return all;
  }).replace(/\n{3,}/g, '\n\n').trim();
  return out;
}
/** Everything from one heading up to the next one of the same level. */
export function section(md: string, start: string): [section: string, rest: string] {
  const from = md.indexOf(start); if (from < 0) return ['', md];
  const next = md.indexOf('\n## ', from + 3), end = next < 0 ? md.length : next + 1;
  return [md.slice(from, end).trim(), `${md.slice(0, from)}${md.slice(end)}`.replace(/\n{3,}/g, '\n\n').trim()];
}
