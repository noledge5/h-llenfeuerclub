import { type ReactNode, useMemo, useState } from 'react';
import Bin from '~icons/lucide/trash-2';
import Down from '~icons/lucide/chevron-down';
import Plus from '~icons/lucide/plus';
import Try from '~icons/lucide/user-plus';
import X from '~icons/lucide/x';
import Branch from '~icons/game-icons/divided-spiral';
import Class from '~icons/game-icons/crossed-swords';
import Feat from '~icons/game-icons/star-medal';
import Past from '~icons/game-icons/backpack';
import Folk from '~icons/game-icons/three-friends';
import { createEntity, deleteEntity, newId, updateEntity } from '@/core/db';
import { isDice } from '@/core/dice';
import { useCampaign, useCampaignId, useEntities } from '@/core/hooks';
import type { IconType } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { ABILITIES, abilityName, SKILLS, signed } from '@/core/rules';
import { campaignId as activeCampaign, toast } from '@/core/store';
import type { Ability, Entity } from '@/core/types';
import { BONUSES, bonusText } from '@/modules/gegenstaende/logic';
import { Button, Chip, ConfirmButton, EntityChip, Field, IconButton, LinkButton, MarkdownEditor, NumberInput, Page, PageHead, Panel, Segmented, Select, TextArea, TextInput, Toggle } from '@/ui';
import { backgroundData, classData, type Count, countAt, emptyBackground, emptyClass, emptySpecies, type OwnBackground, type OwnClass, type OwnFeat, type OwnFeature, type OwnSpecies, type OwnSubclass, speciesData } from './daten/eigene';
import { CLASSES, classRule } from './daten/klassen';
import { BACKGROUNDS, FEATS, SPECIES } from './daten/spezies';
import { useOwnRules } from './eigen';
import { classesFor, edition, featsFor, spellSlots } from './regeln';
import { classColor, classIcon, COLORS, speciesIcon, SYMBOLS } from './symbole';
import './werkstatt.css';

type Work = 'klasse' | 'unterklasse' | 'spezies' | 'hintergrund' | 'talent';
export const workOf = (e: Entity<any>): Work => (e.kind === 'class' ? (e.data.parent ? 'unterklasse' : 'klasse') : e.kind === 'species' ? 'spezies' : e.kind === 'background' ? 'hintergrund' : 'talent');
const WORKS: { id: Work; one: string; icon: IconType; line: string; fresh: string }[] = [
  { id: 'klasse', one: 'Klasse', icon: Class, line: 'Trefferwürfel, Merkmale bis Stufe 20, eigene Kräfte und Zauber', fresh: 'Neue Klasse' },
  { id: 'unterklasse', one: 'Unterklasse', icon: Branch, line: 'Ein neuer Weg für eine Klasse, die es schon gibt', fresh: 'Neue Unterklasse' },
  { id: 'spezies', one: 'Spezies', icon: Folk, line: 'Ein Volk deiner Welt mit seinen Gaben', fresh: 'Neue Spezies' },
  { id: 'hintergrund', one: 'Hintergrund', icon: Past, line: 'Was jemand vor dem ersten Abenteuer gemacht hat', fresh: 'Neuer Hintergrund' },
  { id: 'talent', one: 'Talent', icon: Feat, line: 'Eine Begabung, die der Bogen mitrechnet', fresh: 'Neues Talent' },
];
const info = (w: Work) => WORKS.find((x) => x.id === w)!;
const opts = <T extends string>(l: readonly { id: T; name: string }[]) => l.map((x) => ({ value: x.id, label: x.name }));
const flip = <T,>(l: T[], x: T, max = 99) => (l.includes(x) ? l.filter((y) => y !== x) : l.length < max ? [...l, x] : [...l.slice(1), x]);

/** Creates an entry, empty or as a copy of an SRD entry, and opens it. */
export async function startWork(w: Work, campaignId: string | null, ed: '2014' | '2024', from?: string) {
  const c = CLASSES.find((x) => x.id === from), s = SPECIES.find((x) => x.id === from), b = BACKGROUNDS.find((x) => x.id === from), f = FEATS.find((x) => x.id === from), copy = (n: string) => `${n}, eigene Fassung`;
  const base = { campaignId, source: 'eigen', visibility: 'players' as const };
  const e = w === 'klasse' ? await createEntity('class', { ...base, name: c ? copy(c.name) : 'Neue Klasse', summary: c?.motto ?? '', data: c ? classData(c, ed) : emptyClass() })
    : w === 'unterklasse' ? await createEntity('class', { ...base, name: c ? copy(c.subclass[ed].name) : 'Neue Unterklasse', summary: c?.subclass[ed].text ?? '', data: { own: true, parent: c?.id ?? 'kaempfer', features: c ? classData({ ...c, features: { 2024: c.subclass[2024].features, 2014: c.subclass[2014].features } }, ed).features : [] } })
    : w === 'spezies' ? await createEntity('species', { ...base, name: s ? copy(s.name) : 'Neue Spezies', summary: s?.motto ?? '', data: s ? speciesData(s) : emptySpecies() })
    : w === 'hintergrund' ? await createEntity('background', { ...base, name: b ? copy(b.name) : 'Neuer Hintergrund', summary: b?.motto ?? '', data: b ? backgroundData(b) : emptyBackground() })
    : await createEntity('feat', { ...base, name: f ? copy(f.name) : 'Neues Talent', summary: f?.text ?? '', data: { own: true, group: f?.group ?? 'allgemein', condition: f?.condition, minLevel: f?.minLevel } });
  navigate(moduleHref('charaktere', e.id).replace(/^#\//, ''));
}

// ---------------------------------------------------------------- overview
export function Workshop() {
  const cid = useCampaignId(), campaign = useCampaign(), ed = edition({ rules: campaign?.data.rules ?? '2024' }), all = [...(useEntities('class') ?? []), ...(useEntities('species') ?? []), ...(useEntities('background') ?? []), ...(useEntities('feat') ?? [])].filter((e) => e.data.own), heroes = useEntities('character', { scope: 'kampagne' }) ?? [];
  const source: Record<Work, { id: string; name: string }[]> = { klasse: CLASSES, unterklasse: CLASSES.map((c) => ({ id: c.id, name: `${c.subclass[ed].name} (${c.name})` })), spezies: SPECIES.filter((s) => s.edition === ed), hintergrund: BACKGROUNDS.filter((s) => s.edition === ed), talent: FEATS.filter((s) => s.edition === ed || s.edition === 'beide') };
  return <Page>
    <PageHead title="Eigene Regeln" icon={Branch} lead="Bau Klassen, Völker und Talente, die es nur an eurem Tisch gibt. Schmiede, Aufstieg und Charakterbogen rechnen sofort damit." actions={<LinkButton href="#/m/charaktere">Zu den Charakteren</LinkButton>} />
    <div className="cw-plaetze">{WORKS.map((w) => <section key={w.id}><w.icon aria-hidden /><h2>{w.one}</h2><p>{w.line}</p><Button variant="haupt" icon={Plus} onClick={() => void startWork(w.id, cid, ed)}>{w.fresh}</Button><Select label={`${w.one} nach Vorlage`} value="" empty="Nach Vorlage …" options={opts(source[w.id])} onChange={(id) => id && void startWork(w.id, cid, ed, id)} /></section>)}</div>
    {all.length > 0 && <section className="stapel"><h2>Eure Werke</h2><div className="cw-werke">{all.sort((a, b) => a.name.localeCompare(b.name, 'de')).map((e) => { const w = workOf(e), n = players(e, heroes).length; return <a key={e.id} href={moduleHref('charaktere', e.id)} style={{ '--klasse': colorOf(e) } as any}><Symbol e={e} /><div><b>{e.name}</b><span>{info(w).one}{w === 'unterklasse' && `, ${classRule(e.data.parent)?.name ?? 'ohne Klasse'}`}{n ? `, ${n === 1 ? 'eine Figur' : `${n} Figuren`}` : ''}</span></div></a>; })}</div></section>}
  </Page>;
}
const colorOf = (e: Entity<any>) => (e.kind === 'class' ? classColor(e.data.parent ?? e.id) : 'var(--gold)');
function Symbol({ e }: { e: Entity<any> }) { const w = workOf(e), I = w === 'klasse' ? classIcon(e.id) : w === 'unterklasse' ? classIcon(e.data.parent) : w === 'spezies' ? speciesIcon(e.id, e.data.icon) : info(w).icon; return <I aria-hidden />; }
const players = (e: Entity<any>, heroes: Entity<'character'>[]) => heroes.filter(({ data: d }) => d.speciesId === e.id || d.backgroundId === e.id || d.classes?.some((c) => c.id === e.id || c.subclassId === e.id) || d.feats?.some((f) => f.id === e.id));

// ---------------------------------------------------------------- editor
export function WorkEditor({ e }: { e: Entity<any> }) {
  useOwnRules();
  const w = workOf(e), d = e.data, heroes = players(e, useEntities('character', { scope: 'alle' }) ?? []), put: Put = (p) => void updateEntity(e.id, (x) => { Object.assign(x.data, typeof p === 'function' ? p(x.data) : p); }), head = { name: { klasse: 'Schattentänzer', unterklasse: 'Pfad der Glut', spezies: 'Moorvolk', hintergrund: 'Leuchtturmwärter', talent: 'Sturmfest' }[w], line: { klasse: 'Du verschwindest, wo Licht auf Dunkel trifft.', unterklasse: 'Deine Wut brennt, wirklich.', spezies: 'Leise, geduldig und nie ganz trocken.', hintergrund: 'Du hast Schiffe nach Hause gebracht und Stürme gezählt.', talent: 'Was bringt das Talent am Tisch?' }[w] };
  return <Page className="cw-seite">
    <PageHead title={e.name} icon={info(w).icon} lead={`Eigene ${w === 'hintergrund' ? 'Regel: Hintergrund' : w === 'talent' ? 'Regel: Talent' : info(w).one}. Alles speichert sich selbst.`} actions={<><LinkButton href="#/m/charaktere?ansicht=eigen">Alle eigenen Regeln</LinkButton><ConfirmButton icon={Bin} variant="geist" ask="In den Papierkorb?" onConfirm={() => { void deleteEntity(e.id); toast(`${e.name} liegt im Papierkorb. Figuren behalten, was sie haben.`, { action: { label: 'Rückgängig', run: () => void updateEntity(e.id, { deletedAt: null }) } }); navigate('m/charaktere?ansicht=eigen'); }}>Löschen</ConfirmButton></>} />
    <div className="cw-platz"><div className="stapel">
      <Panel title="Wesen"><div className="stapel">
        <Field label="Name"><TextInput value={e.name} placeholder={head.name} onChange={(name) => name.trim() && void updateEntity(e.id, { name: name.trim() })} /></Field>
        <Field label={w === 'talent' ? 'Wirkung' : 'In einem Satz'}><TextArea rows={2} value={e.summary} placeholder={head.line} onChange={(summary) => void updateEntity(e.id, { summary })} /></Field>
        {w === 'unterklasse' && <Field label="Gehört zu"><Select label="Klasse" value={d.parent} options={opts(classesFor(e.campaignId))} onChange={(parent) => put({ parent })} /></Field>}
        {(w === 'klasse' || w === 'spezies') && <Symbols value={d.icon} onChange={(icon) => put({ icon })} />}
        {w === 'klasse' && <div className="feld"><span>Farbe</span><div className="cw-farben">{COLORS.map((c) => <button key={c} type="button" aria-label={`Farbe ${c}`} aria-pressed={classColor(e.id) === c} style={{ background: c }} onClick={() => put({ color: c })} />)}</div></div>}
        <Toggle checked={!e.campaignId} onChange={(v) => void updateEntity(e.id, { campaignId: v ? null : activeCampaign() })}>In allen Kampagnen anbieten</Toggle></div></Panel>
      {w === 'klasse' ? <ClassForm e={e} d={d} put={put} /> : w === 'spezies' ? <SpeciesForm d={d} put={put} /> : w === 'hintergrund' ? <BackgroundForm e={e} d={d} put={put} /> : w === 'talent' ? <FeatForm d={d} put={put} /> : null}
      {(w === 'klasse' || w === 'unterklasse' || w === 'spezies') && <Panel title={w === 'spezies' ? 'Gaben' : 'Merkmale'}><Features list={(d as OwnSubclass).features ?? []} start={w === 'unterklasse' ? classRule(d.parent)?.subclassLevel[2024] ?? 3 : 1} edit={(f) => put((x) => ({ features: f(x.features ?? []) }))} /></Panel>}
      <Panel title="Aus eurer Welt"><MarkdownEditor label="Beschreibung" value={e.body} onChange={(body) => void updateEntity(e.id, { body })} placeholder="Woher kommt das? Wer lebt so, wer lehrt es, was erzählt man sich darüber?" /></Panel>
    </div>
      <aside className="cw-schau" style={{ '--klasse': colorOf(e) } as any}><Symbol e={e} /><h2>{e.name}</h2><p>{e.summary || 'Noch ohne einen Satz.'}</p><Sheet e={e} />
        {w !== 'talent' && w !== 'unterklasse' && <Button icon={Try} variant="haupt" onClick={() => navigate(`m/charaktere?neu=1&${w}=${e.id}`)}>Figur damit erschaffen</Button>}
        {heroes.length > 0 && <div className="stapel" style={{ '--s': '6px' } as any}><b>Spielen das schon</b><div className="reihe">{heroes.map((h) => <EntityChip key={h.id} id={h.id} />)}</div><small>Ihre Bögen ändern sich mit.</small></div>}</aside>
    </div></Page>;
}

/** A function gets the stored state: texts are saved with a delay, a list from the last drawing would undo what was typed meanwhile. */
type Put = (p: Record<string, any> | ((d: any) => Record<string, any>)) => void;
type EditList<T> = (f: (l: T[]) => T[]) => void;
const ARMOR = [['leicht', 'Leichte Rüstung'], ['mittel', 'Mittelschwere'], ['schwer', 'Schwere'], ['schild', 'Schilde']] as const;
function Symbols({ value, onChange }: { value?: string; onChange: (v: string) => void }) { return <div className="feld"><span>Zeichen</span><div className="cw-zeichen">{SYMBOLS.map(([k, I]) => <button key={k} type="button" aria-label={`Zeichen ${k}`} aria-pressed={(value ?? 'eigen') === k} onClick={() => onChange(k)}><I aria-hidden /></button>)}</div></div>; }
function Pick<T extends string>({ label, hint, list, value, onChange, max }: { label: string; hint?: string; list: readonly (readonly [T, string])[]; value: T[]; onChange: (v: T[]) => void; max?: number }) {
  return <div className="feld"><span>{label}</span><div className="reihe">{list.map(([id, name]) => <Button key={id} size="klein" pressed={value.includes(id)} onClick={() => onChange(flip(value, id, max))}>{name}</Button>)}</div>{hint && <small>{hint}</small>}</div>;
}
const AB = ABILITIES.map((a) => [a.id, a.name] as const), SK = SKILLS.map((s) => [s.id, s.name] as const);

function ClassForm({ e, d, put }: { e: Entity<any>; d: OwnClass; put: Put }) {
  const c = d.caster;
  return <>
    <Panel title="Grundlagen"><div className="stapel">
      <div className="cw-felder"><Field label="Trefferwürfel"><Segmented label="Trefferwürfel" value={String(d.hitDie)} onChange={(v) => put({ hitDie: Number(v) })} options={[6, 8, 10, 12].map((n) => ({ value: String(n), label: `W${n}` }))} /></Field>
        <Field label="Für wen?"><Segmented label="Schwierigkeit" value={String(d.difficulty)} onChange={(v) => put({ difficulty: Number(v) })} options={[{ value: '1', label: 'Leicht' }, { value: '2', label: 'Mittel' }, { value: '3', label: 'Fortgeschritten' }]} /></Field>
        <Field label="Unterklasse ab Stufe"><NumberInput label="Unterklasse ab Stufe" min={1} max={20} value={d.subclassLevel} onChange={(subclassLevel) => put({ subclassLevel })} /></Field></div>
      <Pick label="Wichtigste Attribute" hint="Danach verteilt die Schmiede die Werte, höchstens zwei." list={AB} value={d.primary} max={2} onChange={(v) => v.length && put({ primary: v })} />
      <Pick label="Geübte Rettungswürfe" hint="Genau zwei. Ein dritter ersetzt den ersten." list={AB} value={d.saves} max={2} onChange={(v) => v.length === 2 && put({ saves: v })} />
      <Pick label="Rüstung" list={ARMOR} value={d.armor} onChange={(armor) => put({ armor })} />
      <Field label="Waffen"><Segmented label="Waffen" value={d.weapons || 'keine'} onChange={(v) => put({ weapons: v === 'keine' ? '' : v })} options={[{ value: 'keine', label: 'Keine' }, { value: 'einfach', label: 'Einfache' }, { value: 'einfach krieg', label: 'Alle' }]} /></Field>
      <Field label="Rechnet zusätzlich wie" hint="Übernimmt eingebaute Rechnungen einer SRD-Klasse, etwa hinterhältige Angriffe, ungerüstete Verteidigung oder Kampfstil."><Select label="Rechnet wie" value={d.like ?? ''} empty="Keine andere Klasse" options={opts(CLASSES)} onChange={(like) => put({ like: like || undefined })} /></Field></div></Panel>
    <Panel title="Fertigkeiten und Ausrüstung"><div className="stapel">
      <Field label="So viele darf man wählen"><NumberInput label="Zahl der Fertigkeiten" min={0} max={8} value={d.skillCount} onChange={(skillCount) => put({ skillCount })} /></Field>
      <Pick label="Aus diesen Fertigkeiten" list={SK} value={d.skills} onChange={(skills) => put({ skills })} />
      <Field label="Werkzeug"><TextInput value={d.tools} placeholder="zum Beispiel Diebeswerkzeug" onChange={(tools) => put({ tools: tools || undefined })} /></Field>
      <Gear d={d} put={put} /></div></Panel>
    <Panel title="Magie" actions={<Toggle checked={!!c} onChange={(v) => put({ caster: v ? { kind: 'voll', ability: 'int', list: 'magier' } : null })}>Wirkt Zauber</Toggle>}>{c ? <div className="cw-felder">
      <Field label="Wie viel"><Select label="Zauberkraft" value={c.kind} options={[{ value: 'voll', label: 'Voll, wie Magier' }, { value: 'halb', label: 'Halb, wie Paladin' }, { value: 'pakt', label: 'Pakt, kurze Rast' }]} onChange={(kind) => put({ caster: { ...c, kind } })} /></Field>
      <Field label="Attribut"><Select label="Zauberattribut" value={c.ability} options={opts(ABILITIES)} onChange={(ability) => put({ caster: { ...c, ability } })} /></Field>
      <Field label="Zauberliste von"><Select label="Zauberliste" value={c.list} options={opts(CLASSES.filter((x) => x.caster))} onChange={(list) => put({ caster: { ...c, list } })} /></Field></div> : <p className="leise">Diese Klasse kommt ohne Zauber aus.</p>}</Panel>
    <Panel title="Kräfte zum Abhaken"><Resources list={d.resources ?? []} edit={(f) => put((x) => ({ resources: f(x.resources ?? []) }))} /></Panel>
    <Branches e={e} />
  </>;
}
function Gear({ d, put }: { d: { gear: string; gold: number }; put: Put }) { return <div className="cw-felder breit"><Field label="Startausrüstung" hint="Mit Komma getrennt. Ein Stern heißt: von Anfang an angelegt."><TextArea rows={2} value={d.gear} placeholder="*Lederrüstung, *Kurzschwert, 20 Pfeile" onChange={(gear) => put({ gear })} /></Field><Field label="Gold dazu"><NumberInput label="Startgold" min={0} max={500} value={d.gold} onChange={(gold) => put({ gold })} /></Field></div>; }
/** Own subclasses of an own class. */
function Branches({ e }: { e: Entity<any> }) {
  const subs = (useEntities('class') ?? []).filter((x) => x.data.own && x.data.parent === e.id);
  const make = async () => { const s = await createEntity('class', { name: 'Neue Unterklasse', campaignId: e.campaignId, source: 'eigen', visibility: 'players', data: { own: true, parent: e.id, features: [] } }); navigate(`m/charaktere/${s.id}`); };
  return <Panel title="Unterklassen" actions={<Button size="klein" icon={Plus} onClick={() => void make()}>Unterklasse</Button>}>{subs.length ? <div className="reihe">{subs.map((s) => <LinkButton key={s.id} href={moduleHref('charaktere', s.id)}>{s.name}</LinkButton>)}</div> : <p className="leise">Ohne Unterklasse fragt der Aufstieg auch nicht danach.</p>}</Panel>;
}
function SpeciesForm({ d, put }: { d: OwnSpecies; put: Put }) {
  return <Panel title="Körper und Herkunft"><div className="stapel">
    <div className="cw-felder"><Field label="Größe"><Select label="Größe" value={d.size} options={['Klein', 'Mittelgroß', 'Mittelgroß oder klein'].map((x) => ({ value: x, label: x }))} onChange={(size) => put({ size })} /></Field>
      <Field label="Bewegung (m)"><NumberInput label="Bewegung" min={3} max={24} step={1.5} value={d.speed} onChange={(speed) => put({ speed })} /></Field><Field label="Dunkelsicht (m)"><NumberInput label="Dunkelsicht" min={0} max={90} step={3} value={d.darkvision} onChange={(darkvision) => put({ darkvision })} /></Field>
      <Field label="Freie Fertigkeiten"><NumberInput label="Freie Fertigkeiten" min={0} max={4} value={d.freeSkills} onChange={(freeSkills) => put({ freeSkills })} /></Field><Field label="TP mehr je Stufe"><NumberInput label="Trefferpunkte je Stufe" min={0} max={3} value={d.hpPerLevel} onChange={(hpPerLevel) => put({ hpPerLevel })} /></Field></div>
    <div className="feld"><span>Attribute (nur Regeln 2014)</span><div className="cw-felder eng">{ABILITIES.map((a) => <Field key={a.id} label={a.name}><NumberInput label={a.name} min={-2} max={3} value={d.bonus?.[a.id] ?? 0} onChange={(n) => put({ bonus: { ...d.bonus, [a.id]: n } })} /></Field>)}</div><small>Nach den Regeln 2024 kommt der Bonus aus dem Hintergrund.</small></div>
    <div className="cw-felder breit"><Field label="Sprachen"><TextInput value={d.languages} placeholder="Moorsprache" onChange={(languages) => put({ languages })} /></Field><Field label="Typische Namen"><TextInput value={d.names} placeholder="Ulka, Torf, Rinna" onChange={(names) => put({ names })} /></Field></div></div></Panel>;
}
function BackgroundForm({ e, d, put }: { e: Entity<any>; d: OwnBackground; put: Put }) {
  return <Panel title="Was bleibt von früher"><div className="stapel">
    <Pick label="Zwei Fertigkeiten" list={SK} value={d.skills} max={2} onChange={(skills) => put({ skills })} />
    <Pick label="Drei Attribute für den Bonus (Regeln 2024)" list={AB} value={d.abilities} max={3} onChange={(abilities) => put({ abilities })} />
    <div className="cw-felder"><Field label="Talent (Regeln 2024)"><Select label="Talent" value={d.feat ?? ''} empty="Kein Talent" options={opts(featsFor('2024', 'herkunft', e.campaignId))} onChange={(feat) => put({ feat: feat || undefined })} /></Field><Field label="Werkzeug"><TextInput value={d.tool} placeholder="Navigationswerkzeug" onChange={(tool) => put({ tool: tool || undefined })} /></Field><Field label="Sprachen (Regeln 2014)"><NumberInput label="Zahl der Sprachen" min={0} max={3} value={d.languages} onChange={(languages) => put({ languages })} /></Field></div>
    <Field label="Besonderer Vorteil"><TextInput value={d.featureName} placeholder="Freund aller Häfen" onChange={(featureName) => put({ featureName })} /></Field>{d.featureName && <Field label="Was er bringt"><TextArea rows={2} value={d.featureText} onChange={(featureText) => put({ featureText })} /></Field>}
    <Gear d={d} put={put} /></div></Panel>;
}
function FeatForm({ d, put }: { d: OwnFeat; put: Put }) {
  return <Panel title="Regeln"><div className="stapel"><div className="cw-felder"><Field label="Art" hint={{ herkunft: 'Wählbar durch Hintergrund und Spezies.', allgemein: 'Wählbar beim Aufstieg.', kampfstil: 'Wählbar für Klassen mit Kampfstil.', episch: 'Wählbar ab Stufe 19.' }[d.group]}><Select label="Art" value={d.group} options={[{ value: 'herkunft', label: 'Herkunftstalent' }, { value: 'allgemein', label: 'Allgemein' }, { value: 'kampfstil', label: 'Kampfstil' }, { value: 'episch', label: 'Epische Gabe' }]} onChange={(group) => put({ group })} /></Field>
    <Field label="Voraussetzung"><TextInput value={d.condition} placeholder="GES 13" onChange={(condition) => put({ condition: condition || undefined })} /></Field></div><Bonus value={d.bonus} onChange={(bonus) => put({ bonus })} /></div></Panel>;
}

// ---------------------------------------------------------------- features, bonuses, resources
const KEYS: [string, string][] = [...BONUSES, ['initiative', 'Initiative'], ['speed', 'Bewegung in Metern']], keyName = (k: string) => KEYS.find((x) => x[0] === k)?.[1] ?? k;
const bonusLine = (b?: Record<string, number>) => Object.entries(b ?? {}).map(([k, v]) => (k === 'initiative' || k === 'speed' ? `${keyName(k)} ${signed(v)}` : bonusText(k, v))).join(', ');
function Bonus({ value, onChange }: { value?: Record<string, number>; onChange: (v: Record<string, number> | undefined) => void }) {
  const l = Object.entries(value ?? {});
  return <div className="feld"><span>Rechnet der Bogen mit</span>{l.map(([k, v]) => <div key={k} className="cw-bonus"><span>{keyName(k)}</span><NumberInput label={keyName(k)} min={-10} max={60} step={k === 'speed' ? 1.5 : 1} value={v} onChange={(n) => onChange({ ...value, [k]: n })} /><IconButton icon={X} label={`${keyName(k)} entfernen`} onClick={() => { const n = Object.fromEntries(l.filter(([x]) => x !== k)); onChange(Object.keys(n).length ? n : undefined); }} /></div>)}
    <Select label="Bonus hinzufügen" value="" empty="Bonus hinzufügen …" options={KEYS.filter(([k]) => !(k in (value ?? {}))).map(([v, label]) => ({ value: v, label }))} onChange={(k) => k && onChange({ ...value, [k]: k.startsWith('ability:') ? 19 : k === 'darkvision' ? 18 : k === 'speed' ? 1.5 : 1 })} /></div>;
}
function Features({ list, start, edit }: { list: OwnFeature[]; start: number; edit: EditList<OwnFeature> }) {
  const [open, setOpen] = useState(''), sorted = [...list].sort((a, b) => a.level - b.level), put = (id: string, p: Partial<OwnFeature>) => edit((l) => l.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const add = () => { const f: OwnFeature = { id: newId(), level: sorted.length ? sorted[sorted.length - 1].level : start, name: '', text: '' }; edit((l) => [...l, f]); setOpen(f.id); };
  return <div className="stapel" style={{ '--s': '8px' } as any}>{!sorted.length && <p className="leise">Noch nichts. Ein Merkmal je zwei Stufen ist ein guter Anfang.</p>}
    {sorted.map((f) => { const on = open === f.id; return <article key={f.id} className={`cw-merkmal${on ? ' offen' : ''}`}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : f.id)}><i>{f.level}</i><b>{f.name || 'Ohne Namen'}</b><span>{[f.uses && `${f.uses.max === 'pb' ? 'Übungsbonus' : f.uses.max}× je ${f.uses.per === 'kurz' ? 'kurzer' : 'langer'} Rast`, bonusLine(f.bonus)].filter(Boolean).join(', ') || f.text}</span><Down aria-hidden /></button>
      {on && <div className="stapel"><div className="cw-kopf"><Field label="Ab Stufe"><NumberInput label="Ab Stufe" min={1} max={20} value={f.level} onChange={(level) => put(f.id, { level })} /></Field><Field label="Name"><TextInput value={f.name} placeholder="Schattensprung" onChange={(name) => put(f.id, { name })} /></Field></div>
        <Field label="Was es bewirkt"><TextArea rows={3} value={f.text} placeholder="Bonusaktion: Du springst von einem Schatten zum nächsten, bis zu 9 m weit." onChange={(text) => put(f.id, { text })} /></Field>
        <div className="reihe"><Toggle checked={!!f.uses} onChange={(v) => put(f.id, { uses: v ? { max: 1, per: 'lang' } : undefined })}>Nur begrenzt oft</Toggle>{f.uses && <><Segmented label="Wie oft" value={f.uses.max === 'pb' ? 'pb' : 'zahl'} onChange={(v) => put(f.id, { uses: { ...f.uses!, max: v === 'pb' ? 'pb' : 1 } })} options={[{ value: 'zahl', label: 'Zahl' }, { value: 'pb', label: 'Übungsbonus' }]} />{f.uses.max !== 'pb' && <NumberInput label="Anwendungen" min={1} max={20} value={f.uses.max} onChange={(max) => put(f.id, { uses: { ...f.uses!, max } })} />}<Segmented label="Kommt zurück" value={f.uses.per} onChange={(per) => put(f.id, { uses: { ...f.uses!, per } })} options={[{ value: 'kurz', label: 'Kurze Rast' }, { value: 'lang', label: 'Lange Rast' }]} /></>}</div>
        <Bonus value={f.bonus} onChange={(bonus) => put(f.id, { bonus })} /><ConfirmButton size="klein" variant="geist" icon={Bin} style={{ alignSelf: 'flex-start' }} onConfirm={() => edit((l) => l.filter((x) => x.id !== f.id))}>Merkmal entfernen</ConfirmButton></div>}</article>; })}
    <Button icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={add}>Merkmal hinzufügen</Button></div>;
}
const COUNTS: { value: Count['kind']; label: string }[] = [{ value: 'tabelle', label: 'Nach Stufe gestaffelt' }, { value: 'pb', label: 'Übungsbonus' }, { value: 'stufe', label: 'Klassenstufe' }, { value: 'mod', label: 'Attributsmodifikator' }];
function Resources({ list, edit }: { list: OwnClass['resources']; edit: EditList<OwnClass['resources'][number]> }) {
  const put = (id: string, p: Partial<OwnClass['resources'][number]>) => edit((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r))), dice = (v: string) => { const x = v.trim().replace(/[wW](?=\d)/g, 'd').replace(/\s+/g, ''); return !x ? undefined : isDice(x) ? x : null; };
  return <div className="stapel">{!list.length && <p className="leise">Zum Beispiel Schattenpunkte, die nach einer Rast zurückkommen. Sie stehen im Bogen als Perlen zum Antippen.</p>}
    {list.map((r) => { const c = r.count; return <article key={r.id} className="cw-kraft"><div className="cw-felder"><Field label="Name"><TextInput value={r.name} placeholder="Schattenpunkte" onChange={(name) => put(r.id, { name })} /></Field><Field label="Wie viele"><Select label="Anzahl" value={c.kind} options={COUNTS} onChange={(k) => put(r.id, { count: k === 'tabelle' ? { kind: k, steps: [[1, 2]] } : k === 'mod' ? { kind: k, ability: 'cha' } : { kind: k } })} /></Field>
        {c.kind === 'mod' && <Field label="Attribut"><Select label="Attribut" value={c.ability} options={opts(ABILITIES)} onChange={(ability) => put(r.id, { count: { ...c, ability } })} /></Field>}
        {c.kind === 'mod' && <Field label="Und dazu"><NumberInput label="Und dazu" min={0} max={10} value={c.plus ?? 0} onChange={(plus) => put(r.id, { count: { ...c, plus: plus || undefined } })} /></Field>}
        <Field label="Kommt zurück"><Segmented label="Kommt zurück" value={r.per} onChange={(per) => put(r.id, { per })} options={[{ value: 'kurz', label: 'Kurze Rast' }, { value: 'lang', label: 'Lange Rast' }]} /></Field><Field label="Würfel dazu"><TextInput value={(r.dice ?? '').replace(/d(?=\d)/g, 'W')} placeholder="1W6" onChange={(v) => { const x = dice(v); if (x !== null) put(r.id, { dice: x }); }} /></Field></div>
      {c.kind === 'tabelle' && <div className="cw-stufen">{c.steps.map(([l, n], i) => { const set = (s: [number, number]) => put(r.id, { count: { kind: 'tabelle', steps: c.steps.map((x, j) => (j === i ? s : x)) } }); return <span key={i}>ab Stufe<NumberInput plain label="Ab Stufe" min={1} max={20} value={l} onChange={(v) => set([v, n])} />:<NumberInput plain label="Anzahl" min={0} max={99} value={n} onChange={(v) => set([l, v])} />{c.steps.length > 1 && <IconButton icon={X} size="klein" label="Staffel entfernen" onClick={() => put(r.id, { count: { kind: 'tabelle', steps: c.steps.filter((_, j) => j !== i) } })} />}</span>; })}<Button size="klein" icon={Plus} onClick={() => { const [l, n] = c.steps[c.steps.length - 1] ?? [0, 1]; put(r.id, { count: { kind: 'tabelle', steps: [...c.steps, [Math.min(20, l + 4), n + 1]] } }); }}>Staffel</Button></div>}
      <ConfirmButton size="klein" variant="geist" icon={Bin} style={{ alignSelf: 'flex-start' }} onConfirm={() => edit((l) => l.filter((x) => x.id !== r.id))}>Kraft entfernen</ConfirmButton></article>; })}
    <Button icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={() => edit((l) => [...l, { id: newId(), name: '', count: { kind: 'tabelle', steps: [[1, 2]] }, per: 'lang' }])}>Kraft hinzufügen</Button></div>;
}

// ---------------------------------------------------------------- the result, as players will see it
const MODS = Object.fromEntries(ABILITIES.map((a) => [a.id, 3])) as Record<Ability, number>;
function Sheet({ e }: { e: Entity<any> }): ReactNode {
  const w = workOf(e), d = e.data, list = [...((d.features ?? []) as OwnFeature[])].filter((f) => f.name).sort((a, b) => a.level - b.level);
  const table = useMemo(() => (w !== 'klasse' ? [] : Array.from({ length: 20 }, (_, i) => { const l = i + 1, s = d.caster ? spellSlots([{ id: e.id, name: '', level: l, hitDie: 8 }], '2024') : null; return { l, what: [...list.filter((f) => f.level === l).map((f) => f.name), ...(l === d.subclassLevel ? ['Unterklasse'] : []), ...([4, 8, 12, 16, 19].includes(l) ? ['Attribute oder Talent'] : [])], res: ((d as OwnClass).resources ?? []).filter((r) => r.name).map((r) => countAt(r.count, l, MODS)), slots: s ? (s.pact ? `${s.pact.count}× Grad ${s.pact.level}` : s.slots.filter(Boolean).join(' ')) : '' }; })), [e, w]);
  if (w === 'klasse') return <><div className="cb-vorwerte"><span><b>W{d.hitDie}</b>Treffer</span><span><b>{d.primary.map((a: Ability) => abilityName(a).slice(0, 3).toUpperCase()).join('/')}</b>wichtig</span><span><b>{d.skillCount}</b>Fertigkeiten</span></div>
    <div className="cw-tafel"><table><thead><tr><th>St.</th><th>Neu</th>{(d as OwnClass).resources?.filter((r) => r.name).map((r) => <th key={r.id}>{r.name}</th>)}{d.caster && <th>Plätze</th>}</tr></thead><tbody>{table.map((r) => <tr key={r.l} className={r.what.length ? '' : 'cw-still'}><td>{r.l}</td><td>{r.what.join(', ')}</td>{r.res.map((n, i) => <td key={i}>{n >= 99 ? '∞' : n || ''}</td>)}{d.caster && <td>{r.slots}</td>}</tr>)}</tbody></table></div></>;
  if (w === 'unterklasse' || w === 'spezies') return <>{w === 'spezies' && <div className="reihe"><Chip>{d.size}</Chip><Chip>{String(d.speed).replace('.', ',')} m</Chip>{!!d.darkvision && <Chip>Dunkelsicht {d.darkvision} m</Chip>}</div>}{list.length ? <ul className="cb-neu">{list.map((f) => <li key={f.id}><b>{f.name}{f.level > 1 ? `, ab Stufe ${f.level}` : ''}</b><p>{f.text}</p>{f.bonus && <small>{bonusLine(f.bonus)}</small>}</li>)}</ul> : <p className="leise">Noch ohne {w === 'spezies' ? 'Gaben' : 'Merkmale'}.</p>}</>;
  if (w === 'hintergrund') return <div className="reihe">{d.skills.map((s: string) => <Chip key={s}>{SKILLS.find((x) => x.id === s)?.name}</Chip>)}{d.tool && <Chip>{d.tool}</Chip>}{d.feat && <Chip>{featsFor('2024').find((f) => f.id === d.feat)?.name}</Chip>}</div>;
  return <div className="reihe">{d.condition && <Chip>Braucht {d.condition}</Chip>}{d.bonus && <Chip>{bonusLine(d.bonus)}</Chip>}</div>;
}
