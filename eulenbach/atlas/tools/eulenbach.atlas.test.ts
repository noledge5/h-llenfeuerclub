// Builds the Atlas VTT collection bundle of „Die Laterne von Eulenbach“ with Atlas' own code.
// It runs as a vitest file inside a clone of Atlas VTT (tests/eulenbach/), started by
// atlas/tools/build_atlas.sh, which first writes atlas/build/ with extract.cjs.
// Atlas has no headless export, so its in-memory vault (tests/mocks) stands in for Obsidian.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { TFile } from 'obsidian';
import { AssetService, type EncounterTokenRef, type TokenAsset } from '../../src/app/services/AssetService';
import { rulesOfPreset } from '../../src/app/gameSystems/systemRules';
import { syncCollectionSystem } from '../../src/app/services/collectionSystemSync';
import { DND_5E } from '../../src/app/gameSystems/presets/dnd5e';
import { BUILT_IN_SYSTEM_PRESETS } from '../../src/app/gameSystems/builtInPresets';
import { writeAssetImage } from '../../src/app/services/assetImageFiles';
import { statblockNoteText } from '../../src/app/statblocks/notes/createStatblockNote';
import { newSceneFile } from '../../src/app/services/newSceneFile';
import { scenePathFor } from '../../src/app/services/createScene';
import { parseSceneFile } from '../../src/app/services/MapPersistence';
import { exportCollectionBundle, prepareCollectionExport } from '../../src/app/services/collectionBundle/collectionExport';
import { openCollectionImport } from '../../src/app/services/collectionBundle/collectionImport';
import { createInMemoryApp, parseFrontmatter, type InMemoryApp } from '../mocks/inMemoryVault';

// Node has no canvas: the cover is packed as it is.
vi.mock('../../src/app/imageProcessing/imageProcessing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/app/imageProcessing/imageProcessing')>()),
  optimizeImage: vi.fn(async (source: Blob) => ({ image: source, thumbnail: null, preview: null })),
}));

const ROOT = process.env.EULENBACH_ROOT ?? '';
const BUILD = join(ROOT, 'atlas', 'build');
const OUT = join(ROOT, 'atlas');
const NAME = 'Die Laterne von Eulenbach';
const WINE = '#7b1f1f';
const GREEN = '#2d5a3d';
const TEXT_FONT = 'Atlas Fantaisie Artistique';

interface Mark { x: number; y: number; type: string; label: string }
interface GmText { x: number; y: number; text: string; anchor: 'start' | 'end' | 'middle' }
interface MapInfo { name: string; file: string; w: number; h: number; cols: number; rows: number; cell: number; ox: number; oy: number; marks: Mark[]; gmTexts: GmText[] }
interface Act { n: string; hit: number; dmg: string; t: string; reach: string; extra?: string }
interface Mon { name: string; typ: string; ac: number; hp: number; hd: string; speed: string; ini: number; ab: number[]; notes: string[]; acts: Act[]; tac: string }
interface Hero { n: string; s: string; ac: number; hp: number; ini: number; speed: string; ab: number[]; pp: number; sk: string; a: string[]; f: string[] }
interface SceneInfo { title: string; short: string; session: number; time?: string; md: string }
interface TokenInfo { name: string; label: string; color: string; file: string; side: 'hero' | 'foe' | 'npc' }
interface Content {
  scenes: SceneInfo[]; wissen: string; npcs: Array<{ name: string; voice: string; quote: string }>;
  maps: Record<string, MapInfo>; tokens: Record<string, TokenInfo>; mon: Record<string, Mon>;
  enc: Record<string, { name: string; mons: Array<[string, number, string?]>; wave?: { round: number; mons: Array<[string, number, string?]>; text: string }; note?: string; lantern?: boolean }>;
  heroes: Hero[];
}

const content = (): Content => JSON.parse(readFileSync(join(BUILD, 'content.json'), 'utf8')) as Content;
const bytes = (file: string): ArrayBuffer => { const b = readFileSync(join(BUILD, file)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
/** Atlas rolls dice written with d; the German books write W. */
const dice = (s: string): string => s.replace(/(\d*)W(\d+)/g, '$1d$2');
const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

interface Entry { name: string; desc: string }
interface Parsed { traits: Entry[]; actions: Entry[]; bonus: Entry[]; senses: string[]; skills: Array<Record<string, number>>; vulnerable: string[] }

/**
 * The notes of a creature as statblock entries, sentence by sentence: "Name: text" is a named entry
 * (later sentences of the same note continue it), senses, Heimlichkeit and "Verwundbar gegen"
 * go to their fields, a sentence without a name stays a plain entry. The words are the v5 words.
 */
function parseNotes(notes: readonly string[]): Parsed {
  const out: Parsed = { traits: [], actions: [], bonus: [], senses: [], skills: [], vulnerable: [] };
  for (const note of notes) {
    let open: Entry | null = null;
    for (const raw of dice(note).split(/(?<=\.)\s+(?=[A-ZÄÖÜ+„])/)) {
      const sentence = raw.trim();
      const bare = sentence.replace(/\.$/, '');
      const parts = bare.split(/,\s*/);
      if (parts.every((p) => /^(Blindsicht|Dunkelsicht) \d+ m$/.test(p) || /^Heimlichkeit [+-]\d+$/.test(p))) {
        for (const p of parts) {
          const skill = /^Heimlichkeit ([+-]\d+)$/.exec(p);
          if (skill) out.skills.push({ Heimlichkeit: Number(skill[1]) });
          else out.senses.push(p);
        }
        continue;
      }
      const vulnerable = /^Verwundbar gegen (\S+)$/.exec(bare);
      if (vulnerable) { out.vulnerable.push(vulnerable[1]!); continue; }
      const bonus = /^Bonusaktion\s+([^:]{1,40}):\s*(.*)$/.exec(sentence);
      if (bonus) { open = { name: bonus[1]!.trim(), desc: bonus[2]!.trim() }; out.bonus.push(open); continue; }
      const colon = sentence.indexOf(':');
      if (colon > 0 && colon < 40) {
        open = { name: sentence.slice(0, colon).trim(), desc: sentence.slice(colon + 1).trim() };
        (/^Mehrfachangriff/.test(open.name) ? out.actions : out.traits).push(open);
        continue;
      }
      if (open) { open.desc = `${open.desc} ${sentence}`.trim(); continue; }
      out.traits.push({ name: '', desc: sentence });
    }
  }
  return out;
}

const SIZE: Record<string, string> = { zweigling: 'Small', rankenhirte: 'Medium', goblin: 'Small', snirk: 'Small' };

function monsterValues(id: string, m: Mon, image: string): Record<string, unknown> {
  const head = m.typ.split(' · ')[0] ?? '';
  const type = head.replace(/^(Kleine[sr]?|Mittelgroße[sr]?|Große[sr]?)\s+/, '');
  const parsed = parseNotes(m.notes);
  const actions = [...parsed.actions];
  for (const a of m.acts) {
    const kind = a.reach.includes('/') ? 'Fernkampf-Angriffswurf' : 'Nahkampf-Angriffswurf';
    actions.push({ name: a.n, desc: `${kind}: ${signed(a.hit)}, Reichweite ${a.reach}. Treffer: ${dice(a.dmg)} ${a.t}.${a.extra ? ` ${a.extra}` : ''}` });
  }
  const cr = /HG ([\d/]+)/.exec(m.typ)?.[1];
  return {
    image,
    size: SIZE[id] ?? 'Medium',
    type,
    ac: m.ac,
    initiative: m.ini,
    hp: m.hp,
    hit_dice: dice(m.hd),
    speed: m.speed,
    stats: m.ab,
    ...(parsed.skills.length ? { skillsaves: parsed.skills } : {}),
    ...(parsed.vulnerable.length ? { damage_vulnerabilities: parsed.vulnerable.join(', ') } : {}),
    ...(parsed.senses.length ? { senses: parsed.senses.join(', ') } : {}),
    ...(cr ? { cr } : {}),
    traits: parsed.traits,
    actions,
    ...(parsed.bonus.length ? { bonus_actions: parsed.bonus } : {}),
  };
}

function heroValues(h: Hero, image: string): Record<string, unknown> {
  return {
    image,
    size: 'Medium',
    type: h.s.split(' · ')[0] ?? '',
    ac: h.ac,
    initiative: h.ini,
    hp: h.hp,
    speed: h.speed,
    stats: h.ab,
    senses: `Passive Wahrnehmung ${h.pp}`,
    traits: parseNotes(h.f).traits,
    actions: h.a.map((a) => { const t = dice(a); const c = t.indexOf(','); return c > 0 && c < 40 ? { name: t.slice(0, c).trim(), desc: t.slice(c + 1).trim() } : { name: '', desc: t }; }),
  };
}

/** Scene of the adventure → map, monsters and the encounter names it plays. */
interface ScenePlan { key: string; title: string; map: string; fog?: boolean; foes?: Array<{ mon: string; token?: string; name: string; x: number; y: number }>; people?: Array<{ token: string; x: number; y: number; hidden?: boolean }>; encounters?: string[] }

/** The centre of the grid cell (col, row) of a map. */
const cellCentre = (m: MapInfo, col: number, row: number): { x: number; y: number } => ({ x: m.ox + col * m.cell + m.cell / 2, y: m.oy + row * m.cell + m.cell / 2 });
/** The centre of the cell a picture point lies in. */
const snap = (m: MapInfo, x: number, y: number): { x: number; y: number } => cellCentre(m, Math.floor((x - m.ox) / m.cell), Math.floor((y - m.oy) / m.cell));

function plans(c: Content): ScenePlan[] {
  const v = c.maps['village']!, h = c.maps['hall']!, k = c.maps['cellar']!;
  const marks = (m: MapInfo, label: string): Array<{ x: number; y: number }> => m.marks.filter((mk) => mk.label === label).map((mk) => snap(m, mk.x, mk.y));
  const zw = (pts: Array<{ x: number; y: number }>, from = 1): ScenePlan['foes'] => pts.map((p, i) => ({ mon: 'zweigling', name: `Zweigling ${i + from}`, ...p }));
  const [g1, g2] = marks(h, 'G');
  const [s] = marks(h, 'S');
  const [o] = marks(h, 'O');
  const fs = marks(h, 'F');
  // The cells the DM tool spawns its fights on (SPAWN in src/m5_vtt.js), so both tools agree.
  const cells = (m: MapInfo, list: Array<[number, number]>): Array<{ x: number; y: number }> => list.map(([col, row]) => cellCentre(m, col, row));
  return [
    { key: '0', title: '0 · Die Freundesgruppe', map: 'region' },
    { key: '1', title: '1 · Das Herbstfest', map: 'village', encounters: ['Herbstfest · Welle 1', 'Herbstfest · Welle 2'],
      foes: [...zw(marks(v, '1'))!, ...zw(marks(v, '2'), 4)!],
      people: [{ token: 'bror', ...cellCentre(v, 13, 9) }] },
    { key: '2', title: '2 · Spuren im Dorf', map: 'village', people: [{ token: 'bror', ...cellCentre(v, 13, 9) }, { token: 'mirelle', ...cellCentre(v, 2, 3) }, { token: 'pip', ...cellCentre(v, 5, 10), hidden: true }] },
    { key: '3', title: '3 · Der Weg durch den Wald', map: 'region' },
    { key: '4', title: '4 · Der alte Wachturm', map: 'hall', encounters: ['Tor'],
      // The guards crouch in front of the gate, either side of the opening in the wall.
      foes: [{ mon: 'goblin', token: 'grizzel', name: 'Grizzel', ...cellCentre(h, 3, 9) }, { mon: 'goblin', token: 'mok', name: 'Mok', ...cellCentre(h, 6, 9) }] },
    { key: '4k', title: '4 · Keller', map: 'cellar', fog: true, encounters: ['Keller'], foes: zw(cells(k, [[1, 1], [3, 1], [4, 2]])) },
    { key: '5', title: '5 · Snirk', map: 'hall', encounters: ['Halle'],
      foes: [{ mon: 'snirk', name: 'Snirk', ...s! }, { mon: 'goblin', token: 'grizzel', name: 'Grizzel', ...g1! }, { mon: 'goblin', token: 'mok', name: 'Mok', ...g2! }],
      people: [{ token: 'oma', ...o!, hidden: true }, ...fs.map((p) => ({ token: 'fackelkinder', ...p, hidden: true }))] },
    { key: '6', title: '6 · Die Turmstube', map: 'tower', fog: true },
    { key: '7', title: '7 · Der Rankenhirte', map: 'hall', encounters: ['Finale'],
      foes: [{ mon: 'rankenhirte', name: 'Rankenhirte', ...cellCentre(h, 5, 8) }, ...zw(cells(h, [[3, 8], [6, 8], [3, 9], [6, 9]]))!] },
    { key: '8', title: '8 · Ausklang', map: 'village', people: [{ token: 'bror', ...cellCentre(v, 13, 9) }, { token: 'mirelle', ...cellCentre(v, 6, 8) }, { token: 'kranich', ...cellCentre(v, 7, 8) }] },
  ];
}

/** The markdown of a scene note: the adventure text, then what to open in Atlas. */
function sceneNote(scene: SceneInfo, plan: ScenePlan, next: string | null, monNames: string[]): string {
  const lines = [
    '---', `sitzung: ${scene.session}`, ...(scene.time ? [`dauer: "${scene.time}"`] : []), '---',
    `# ${scene.title}`, '',
    `*Sitzung ${scene.session}${scene.time ? ` · ${scene.time}` : ''}* · Szene in Atlas: **${plan.title}**`, '',
    scene.md.trim(), '',
    '---', '',
    ...(monNames.length ? [`**Werte:** ${monNames.map((n) => `[[${n}]]`).join(' · ')}`, ''] : []),
    `**Hintergrund:** [[Wissen]]${next ? ` · **Weiter:** [[${next}]]` : ''}`, '',
  ];
  return lines.join('\n');
}

function wissenNote(c: Content, sceneNotes: string[]): string {
  return [
    `# Wissen – ${NAME}`, '',
    c.wissen.trim(), '',
    '## Personen', '',
    ...c.npcs.flatMap((p) => [`### ${p.name}`, '', p.voice, '', `> ${p.quote}`, '']),
    '## Szenen', '',
    ...sceneNotes.map((n) => `- [[${n}]]`), '',
  ].join('\n');
}

function textBox(t: GmText, id: string): Record<string, unknown> {
  const fontSize = 34;
  const width = t.text.length * fontSize * 0.5;
  const x = t.anchor === 'start' ? t.x + width / 2 : t.anchor === 'end' ? t.x - width / 2 : t.x;
  return { id, kind: 'text', x: Math.round(x), y: Math.round(t.y - fontSize * 0.35), text: t.text, fontSize, fontFamily: TEXT_FONT, color: WINE, hidden: true, align: 'center', bold: true };
}

/**
 * The DM labels of a map as Atlas texts: the hall's legend goes (its tokens carry names), and its
 * "Falltür" moves onto the trapdoor (cell 3,7), off the cell Mok stands on.
 */
function gmTexts(key: string, m: MapInfo): GmText[] {
  if (key !== 'hall') return m.gmTexts;
  return m.gmTexts.filter((t) => !t.text.startsWith('S Snirk')).map((t) => (t.text === 'Falltür' ? { ...t, ...cellCentre(m, 3, 7), y: cellCentre(m, 3, 7).y + 12, anchor: 'middle' as const } : t));
}

interface Built { vault: InMemoryApp; collectionId: string }

async function emptyVault(): Promise<{ vault: InMemoryApp; assets: AssetService }> {
  const vault = createInMemoryApp();
  vault.app.metadataCache.getFileCache = vi.fn((file: TFile) => {
    const frontmatter = parseFrontmatter(vault.files.get(file.path) ?? '');
    return frontmatter ? { frontmatter } : null;
  });
  AssetService.resetInstance();
  const assets = AssetService.getInstance(vault.app);
  await assets.initialize();
  return { vault, assets };
}

async function build(c: Content): Promise<Built> {
  const { vault, assets } = await emptyVault();
  const app = vault.app;
  // As createCollectionWithSystem, with a description.
  const collection = await assets.createCollection(NAME, 'D&D 2024, Stufe 1, für 3 bis 6 Heldinnen von 13 bis 15 Jahren. Kapitel 1 in drei Sitzungen.');
  const id = collection.id;
  await assets.updateCollectionSettings(id, { ...rulesOfPreset(DND_5E), systemPresetId: DND_5E.id });
  await syncCollectionSystem(app, id, BUILT_IN_SYSTEM_PRESETS);
  const settings = assets.getCollectionSettings(id);
  const german: Record<string, string> = {
    Blinded: 'Blind', Charmed: 'Bezaubert', Deafened: 'Taub', Exhaustion: 'Erschöpfung', Frightened: 'Verängstigt', Grappled: 'Gepackt',
    Incapacitated: 'Kampfunfähig', Invisible: 'Unsichtbar', Paralyzed: 'Gelähmt', Petrified: 'Versteinert', Poisoned: 'Vergiftet',
    Prone: 'Liegend', Restrained: 'Festgesetzt', Stunned: 'Betäubt', Unconscious: 'Bewusstlos',
  };
  await assets.updateCollectionSettings(id, {
    gridDefaults: { ...settings.gridDefaults!, unitType: 'meters', unitDistance: 1.5 },
    movement: { steps: [{ name: 'Bewegen', multiple: 1, color: '#22c55e' }, { name: 'Spurt', multiple: 2, color: '#f59e0b' }], countPerTurn: true, speed: 9 },
    conditions: settings.conditions.map((cond) => ({ ...cond, name: german[cond.name] ?? cond.name })),
  });

  // Pictures: maps and tokens.
  const mapPath: Record<string, string> = {};
  for (const [key, m] of Object.entries(c.maps)) {
    mapPath[key] = await writeAssetImage(app, `Eulenbach ${m.name}`, bytes(`maps/${key}.webp`));
    await assets.addAsset({ type: 'map', name: m.name, collection: id, tags: [], mapFilePath: mapPath[key]! });
  }
  const tag = async (name: string): Promise<string> => (await assets.createTag(id, 'tokens', name)).id;
  const tags = { hero: await tag('Heldinnen'), foe: await tag('Gegner'), npc: await tag('Personen') };
  const tokenPath: Record<string, string> = {};
  for (const [key, t] of Object.entries(c.tokens)) tokenPath[key] = await writeAssetImage(app, t.name, bytes(t.file));

  // Statblocks: the monsters, then the five heroes of the template group.
  const statblock: Record<string, string> = {};
  const writeNote = async (path: string, text: string): Promise<string> => { await app.vault.create(path, text); return path; };
  for (const [key, m] of Object.entries(c.mon)) {
    const body = [`*${m.typ}*`, '', `**Taktik:** ${m.tac}`, ''].join('\n');
    statblock[key] = await writeNote(`Werte/${m.name}.md`,
      statblockNoteText({ name: m.name, templateId: 'builtin:5e-2024-monster', tokenImagePath: tokenPath[key], values: monsterValues(key, m, tokenPath[key]!) as never, body }));
  }
  const heroKey = (n: string): string => Object.keys(c.tokens).find((k) => c.tokens[k]!.name === n) ?? '';
  const heroStatblock: Record<string, string> = {};
  for (const h of c.heroes) {
    const key = heroKey(h.n);
    const body = [`*${h.s}*`, '', `**Fertigkeiten:** ${h.sk}`, ''].join('\n');
    heroStatblock[key] = await writeNote(`Werte/Heldinnen/${h.n}.md`,
      statblockNoteText({ name: h.n, templateId: 'builtin:5e-2024-monster', tokenImagePath: tokenPath[key], values: heroValues(h, tokenPath[key]!) as never, body }));
  }

  // Library tokens.
  const tokenAsset: Record<string, TokenAsset> = {};
  const foeOf: Record<string, string> = { grizzel: 'goblin', mok: 'goblin' };
  for (const [key, t] of Object.entries(c.tokens)) {
    const statblockPath = heroStatblock[key] ?? statblock[key] ?? (foeOf[key] ? statblock[foeOf[key]!] : undefined);
    tokenAsset[key] = await assets.addTokenAsset({
      name: t.name, imagePath: tokenPath[key]!, collection: id, size: 1, showRing: false,
      tags: [t.side === 'hero' ? tags.hero : foeOf[key] || t.side === 'foe' ? tags.foe : tags.npc],
      ...(statblockPath ? { statblockPath } : {}),
    });
  }
  const heroIds = c.heroes.map((h) => tokenAsset[heroKey(h.n)]!.id);
  await assets.setPlayerCharacters(heroIds, true);
  // Bundles carry no player groups (a party belongs to its table): Lu makes one from these after the import.

  // Encounters, laid out in a row of cells.
  const ref = (enc: string, i: number, mon: string, name: string, token = mon): EncounterTokenRef => ({
    id: `${enc}-${i}`, name, imagePath: tokenPath[token]!, statblockPath: statblock[mon]!, size: 1, cell: { q: i % 4, r: Math.floor(i / 4) },
    state: { kind: 'character', name, imagePath: tokenPath[token]!, statblockPath: statblock[mon]!, resources: { hp: { current: c.mon[mon]!.hp, max: c.mon[mon]!.hp } }, side: 'opponents' } as never,
  });
  const scaleNote = 'Für 5 Heldinnen. Bei anderer Gruppengröße die Zweiglinge und Goblins anpassen: Anzahl × Heldinnen ÷ 5, gerundet, mindestens 1. Snirk und der Rankenhirte bleiben.';
  const encounters: Array<{ name: string; refs: EncounterTokenRef[]; text: string }> = [
    { name: 'Herbstfest · Welle 1', refs: [0, 1, 2].map((i) => ref('fest1', i, 'zweigling', `Zweigling ${i + 1}`)), text: 'Vom Waldpfad im Norden. Sie laufen zum Festfeuer.' },
    { name: 'Herbstfest · Welle 2', refs: [0, 1, 2].map((i) => ref('fest2', i, 'zweigling', `Zweigling ${i + 4}`)), text: c.enc['fest']?.wave?.text ?? 'Runde 3, aus der Ostgasse.' },
    { name: 'Tor', refs: [ref('tor', 0, 'goblin', 'Grizzel', 'grizzel'), ref('tor', 1, 'goblin', 'Mok', 'mok')], text: 'Grizzel und Mok. Fliehen, sobald einer fällt.' },
    { name: 'Keller', refs: [0, 1, 2].map((i) => ref('keller', i, 'zweigling', `Zweigling ${i + 1}`)), text: c.enc['keller']?.note ?? '' },
    { name: 'Halle', refs: [ref('halle', 0, 'snirk', 'Snirk'), ref('halle', 1, 'goblin', 'Grizzel', 'grizzel'), ref('halle', 2, 'goblin', 'Mok', 'mok')], text: c.mon['snirk']!.tac },
    { name: 'Finale', refs: [ref('finale', 0, 'rankenhirte', 'Rankenhirte'), ...[1, 2, 3, 4].map((i) => ref('finale', i, 'zweigling', `Zweigling ${i}`))], text: c.mon['rankenhirte']!.tac },
  ];
  for (const e of encounters) {
    const swarm = e.refs.some((r) => /Zweigling|Goblin/.test(r.name) || r.name === 'Grizzel' || r.name === 'Mok');
    await assets.createEncounter({ name: e.name, collection: id, tags: [], tokens: e.refs, formation: { gridType: 'square', pitch: 140 },
      data: { description: [e.text, swarm ? scaleNote : ''].filter(Boolean).join('\n\n') } });
  }

  // Notes of the scenes and the background.
  const ps = plans(c);
  const noteName = (p: ScenePlan): string => `Szene ${p.title}`;
  const byShort = (key: string): SceneInfo => {
    const idx = key === '0' ? 0 : key === '8' ? 8 : Number.parseInt(key, 10);
    return c.scenes[idx]!;
  };
  const scenePlans = ps.filter((p) => p.key !== '4k');
  const notePath: Record<string, string> = {};
  for (const [i, p] of scenePlans.entries()) {
    const scene = byShort(p.key);
    const next = scenePlans[i + 1] ? noteName(scenePlans[i + 1]!) : null;
    const foes = [...new Set([...(p.foes ?? []), ...(p.key === '4' ? ps.find((q) => q.key === '4k')!.foes ?? [] : [])].map((f) => c.mon[f.mon]!.name))];
    notePath[p.key] = await writeNote(`Szenen/${noteName(p)}.md`, sceneNote(scene, p, next, foes));
  }
  notePath['4k'] = notePath['4']!;
  const wissen = await writeNote('Wissen.md', wissenNote(c, scenePlans.map(noteName)));

  // Scenes.
  for (const p of ps) {
    const m = c.maps[p.map]!;
    const file = newSceneFile(assets.getCollectionSettings(id), mapPath[p.map]!, m.cols > 0);
    const grid = m.cols > 0
      ? { ...file.state.grid, visible: true, snapToGrid: true, size: m.cell, offsetX: m.ox, offsetY: m.oy, opacity: 0.35 }
      : { ...file.state.grid, visible: false, snapToGrid: false };
    delete (grid as { autoDetect?: boolean }).autoDetect;
    const tokens: Record<string, unknown> = {};
    for (const [i, f] of (p.foes ?? []).entries()) {
      const t = f.token ?? f.mon;
      const mon = c.mon[f.mon]!;
      tokens[`foe-${p.key}-${i}`] = { id: `foe-${p.key}-${i}`, kind: 'character', name: f.name, x: f.x, y: f.y, imagePath: tokenPath[t]!, statblockPath: statblock[f.mon]!,
        assetId: tokenAsset[t]!.id, isHidden: true, size: 1, showRing: true, ringColor: WINE, side: 'opponents', resources: { hp: { current: mon.hp, max: mon.hp } } };
    }
    for (const [i, person] of (p.people ?? []).entries()) {
      const t = c.tokens[person.token]!;
      tokens[`npc-${p.key}-${i}`] = { id: `npc-${p.key}-${i}`, kind: 'character', name: t.name, x: person.x, y: person.y, imagePath: tokenPath[person.token]!,
        assetId: tokenAsset[person.token]!.id, size: 1, showRing: false, ...(person.hidden ? { isHidden: true } : {}) };
    }
    const corner = m.cols > 0 ? cellCentre(m, 0, 0) : { x: 70, y: 70 };
    const pins = {
      [`pin-${p.key}`]: { id: `pin-${p.key}`, kind: 'pin', x: corner.x, y: corner.y, notePath: notePath[p.key]!, gmOnly: true, name: p.title, showName: true },
      [`pin-${p.key}-w`]: { id: `pin-${p.key}-w`, kind: 'pin', x: corner.x, y: corner.y + (m.cell || 70), notePath: wissen, gmOnly: true, name: 'Wissen', showName: true },
    };
    const texts = Object.fromEntries(gmTexts(p.map, m).map((t, i) => [`gm-${p.key}-${i}`, textBox(t, `gm-${p.key}-${i}`)]));
    const fog = p.fog ? { [`fog-${p.key}`]: { id: `fog-${p.key}`, kind: 'fog', timestamp: 1, isErasing: false, type: 'rectangle', x: 0, y: 0, width: m.w, height: m.h } } : {};
    const scene = { ...file, state: { ...file.state, grid, objects: { ...file.state.objects, tokens, pins, texts, fog } } };
    const path = scenePathFor(id, p.title);
    await app.vault.create(path, JSON.stringify(scene, null, 2));
    await assets.addAsset({ type: 'scene', name: p.title, collection: id, tags: [], data: { mapPath: path } });
  }
  return { vault, collectionId: id };
}

describe('Eulenbach → Atlas', () => {
  it('builds the collection bundle and imports it into an empty vault', async () => {
    expect(ROOT, 'EULENBACH_ROOT must name the h-llenfeuerclub checkout').not.toBe('');
    const c = content();
    const built = await build(c);
    const { vault, collectionId } = built;
    // A fresh service reads the collection back from its record files, as Atlas does after a restart.
    AssetService.resetInstance();
    const fresh = AssetService.getInstance(vault.app);
    await fresh.initialize();
    const preview = await prepareCollectionExport(vault.app, fresh, collectionId);
    expect(preview.missing).toEqual([]);
    const village = (await fresh.getAssets(collectionId, 'map')).find((a) => a.name === c.maps['village']!.name)!;
    const cover = { kind: 'artwork' as const, path: village.mapFilePath };
    const bundle = await exportCollectionBundle(vault.app, fresh, preview, { kind: 'release', version: 1, author: 'Lu', notes: 'Kapitel 1 aus dem Eulenbach DM-Helfer.', cover });
    await bundle.commit();
    const out = join(OUT, bundle.fileName);
    writeFileSync(out, Buffer.from(await bundle.blob.arrayBuffer()));
    console.log(`wrote ${out}: ${bundle.assetCount} assets, ${bundle.fileCount} files`);

    // Import into an empty vault, as Lu's Obsidian will.
    const target = await emptyVault();
    const session = await openCollectionImport(target.vault.app, target.assets, bundle.blob);
    await session.apply({});
    const collections = await target.assets.getCollections();
    expect(collections.map((col) => col.name)).toContain(NAME);
    const imported = collections.find((col) => col.name === NAME)!;
    const all = await target.assets.getAssets(imported.id);
    const count = (type: string): number => all.filter((a) => a.type === type).length;
    expect(count('scene')).toBe(10);
    expect(count('encounter')).toBe(6);
    expect(count('token')).toBe(Object.keys(c.tokens).length);
    expect(count('map')).toBe(5);
    const pcs = all.filter((a) => a.type === 'token' && (a as TokenAsset).playerCharacter).map((a) => a.name);
    expect(pcs.sort()).toEqual(c.heroes.map((h) => h.n).sort());
    for (const scene of all.filter((a) => a.type === 'scene')) {
      const mapPath = (scene as { data?: { mapPath?: string } }).data?.mapPath ?? '';
      const text = target.vault.files.get(mapPath);
      expect(text, scene.name).toBeDefined();
      const parsed = parseSceneFile(text!);
      expect(parsed, scene.name).toBeTruthy();
      const state = JSON.parse(text!).state as { background: string; objects: { pins: Record<string, { notePath: string }>; tokens: Record<string, { imagePath: string; statblockPath?: string }> } };
      expect(target.vault.files.has(state.background), `${scene.name} background`).toBe(true);
      for (const pin of Object.values(state.objects.pins)) expect(target.vault.files.has(pin.notePath), `${scene.name} pin ${pin.notePath}`).toBe(true);
      for (const tok of Object.values(state.objects.tokens)) {
        expect(target.vault.files.has(tok.imagePath), `${scene.name} token art`).toBe(true);
        if (tok.statblockPath) expect(target.vault.files.has(tok.statblockPath), `${scene.name} statblock`).toBe(true);
      }
    }
    const notes = [...target.vault.files.keys()].filter((p) => p.endsWith('.md'));
    console.log(`imported notes:\n${notes.join('\n')}`);
    expect(notes.some((p) => p.endsWith('/Wissen.md'))).toBe(true);
    // The import keeps statblocks in the collection's statblocks folder and other notes under notes/.
    expect(notes.filter((p) => p.includes('/statblocks/')).length).toBe(Object.keys(c.mon).length + c.heroes.length);
  }, 120_000);
});
