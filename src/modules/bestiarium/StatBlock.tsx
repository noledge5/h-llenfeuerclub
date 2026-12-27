import { Fragment, type ReactNode, useState } from 'react';
import { roll } from '@/core/dice';
import { useSetting } from '@/core/hooks';
import { ABILITIES, conditionName, crLabel, damageName, mod, signed, SKILLS } from '@/core/rules';
import type { Action, Entity, Feature, MonsterData } from '@/core/types';
import { Segmented, Toggle } from '@/ui';
import { num, typeLine } from './lib';
import { metres, normDice, showDice } from './parse';
import './bestiarium.css';

type Mode = 'normal' | 'vorteil' | 'nachteil';
type Roll = (expr: string, label: string, o?: { d20?: boolean; crit?: string }) => void;
const plus = (n: number) => (n < 0 ? String(n) : `+${n}`);
const double = (dice: string) => dice.replace(/(\d+)d/g, (_, n) => `${Number(n) * 2}d`);
const INLINE = /(\*[^*]+\*|\d+[WwDd]\d+(?:\s*[+\-−]\s*\d+)?)/g;

/** Rule text: *italic*, lists, paragraphs, and dice that roll on a click. */
export function RuleText({ text, onDice }: { text: string; onDice?: (dice: string) => void }) {
  const line = (s: string): ReactNode => s.split(INLINE).map((p, i) => (i % 2 === 0 ? <Fragment key={i}>{p}</Fragment> : p.startsWith('*') ? <em key={i}>{p.slice(1, -1)}</em> : onDice ? <button type="button" key={i} className="best-wurf" onClick={() => onDice(normDice(p))}>{showDice(normDice(p))}</button> : <Fragment key={i}>{p}</Fragment>));
  const blocks = text.split(/\n\n+/);
  return <>{blocks.map((b, i) => { const rows = b.split('\n'); return rows.every((r) => r.startsWith('- ')) ? <ul key={i}>{rows.map((r, k) => <li key={k}>{line(r.slice(2))}</li>)}</ul> : <p key={i}>{rows.map((r, k) => <Fragment key={k}>{k > 0 && <br />}{line(r)}</Fragment>)}</p>; })}</>;
}
export const reachText = (a: NonNullable<Action['attack']>) => [a.reach !== undefined && `${metres(a.reach)} m`, a.range && `${metres(a.range[0])}/${metres(a.range[1])} m`].filter(Boolean).join(' oder ');
const SHAPES = { kegel: 'Kegel', kreis: 'Radius', linie: 'Linie', wuerfel: 'Würfel', aura: 'Umkreis' };

function Entry({ a, who, onRoll, crit }: { a: Action | Feature; who: string; onRoll: Roll; crit?: boolean }) {
  const x = a as Action, label = `${who}: ${a.name}`;
  const note = [x.recharge && `Aufladung ${x.recharge.replace('-', '–')}`, a.uses && `${a.uses.max}-mal je ${{ tag: 'Tag', kurz: 'kurze Rast', lang: 'lange Rast', runde: 'Runde' }[a.uses.per]}`].filter(Boolean).join(', ');
  const roller = !!(x.attack || x.damage?.length || x.save);
  return <div className="best-eintrag">
    <h4>{a.name}{note && <small> ({note})</small>}</h4>
    {roller && <div className="best-wuerfe">
      {x.attack && <button type="button" className="angriff" title={`Angriff würfeln, Reichweite ${reachText(x.attack)}`} onClick={() => onRoll(`1d20${plus(x.attack!.bonus)}`, label, { d20: true, crit: a.name })}><b>{signed(x.attack.bonus)}</b> Angriff</button>}
      {x.damage?.map((d, i) => <button type="button" key={i} className={crit ? 'kritisch' : undefined} title="Schaden würfeln" onClick={() => onRoll(crit ? double(d.dice) : d.dice, `${label}, ${damageName(d.type)}${crit ? ' (kritisch)' : ''}`)}><b>{showDice(crit ? double(d.dice) : d.dice)}</b> {damageName(d.type)}</button>)}
      {x.save && <button type="button" title="Rettungswurf eines Ziels würfeln, ohne dessen Bonus" onClick={() => onRoll('1d20', `Rettungswurf ${ABILITIES.find((q) => q.id === x.save!.ability)?.name} gegen SG ${x.save!.dc}`)}><b>SG {x.save.dc}</b> {ABILITIES.find((q) => q.id === x.save!.ability)?.short}{x.save.half ? ', halb' : ''}</button>}
      {x.saveDamage?.map((d, i) => <button type="button" key={`s${i}`} title="Schaden bei misslungenem Rettungswurf" onClick={() => onRoll(d.dice, `${label}, ${damageName(d.type)}`)}><b>{showDice(d.dice)}</b> {damageName(d.type)}</button>)}
      {x.area && <span>{SHAPES[x.area.shape]} {metres(x.area.size)} m</span>}
    </div>}
    <div className="best-text"><RuleText text={a.text} onDice={(d) => onRoll(d, label)} /></div>
  </div>;
}
function Group({ title, items, intro, ...p }: { title: string; items?: (Action | Feature)[]; intro?: string; who: string; onRoll: Roll; crits: Set<string> }) {
  if (!items?.length) return null;
  return <section><h3>{title}</h3>{intro && <p className="best-text">{intro}</p>}{items.map((a, i) => <Entry key={i} a={a} who={p.who} onRoll={p.onRoll} crit={p.crits.has(a.name)} />)}</section>;
}
const Row = ({ k, children }: { k: string; children: ReactNode }) => <div><dt>{k}</dt><dd>{children}</dd></div>;

/** The parchment statblock. Every number rolls. `compact` for cards on the DM screen. */
export function StatBlock({ monster, compact, head = true }: { monster: Pick<Entity<'monster'>, 'name' | 'data'>; compact?: boolean; head?: boolean }) {
  const d: MonsterData = monster.data, name = monster.name;
  const [mode, setMode] = useState<Mode>('normal');
  const [secret, setSecret] = useSetting('bestiarium.verdeckt', false);
  const [crits, setCrits] = useState<Set<string>>(new Set());
  const onRoll: Roll = (expr, label, o = {}) => {
    const r = roll(expr, { label, by: name, secret, mode: o.d20 ? mode : 'normal' });
    if (o.crit) setCrits(r.crit === 'treffer' ? new Set([o.crit]) : new Set());
  };
  const g = { who: name, onRoll, crits };
  const speed = [d.speed.gehen !== undefined && `${metres(d.speed.gehen)} m`, ...(['fliegen', 'klettern', 'schwimmen', 'graben'] as const).map((k) => d.speed[k] && `${{ fliegen: 'Fliegen', klettern: 'Klettern', schwimmen: 'Schwimmen', graben: 'Graben' }[k]} ${metres(d.speed[k]!)} m${k === 'fliegen' && d.hover ? ' (schwebt)' : ''}`)].filter(Boolean).join(', ');
  const s = d.senses, senses = [s?.dunkelsicht && `Dunkelsicht ${metres(s.dunkelsicht)} m`, s?.blindsicht && `Blindsicht ${metres(s.blindsicht)} m`, s?.wahrsicht && `Wahrsicht ${metres(s.wahrsicht)} m`, s?.erschuetterungssinn && `Erschütterungssinn ${metres(s.erschuetterungssinn)} m`, `passive Wahrnehmung ${s?.passiv ?? 10 + mod(d.abilities.wis)}`].filter(Boolean).join(', ');
  const dmg = (l?: MonsterData['resistances']) => l?.map(damageName).join(', ');
  const check = (label: string, bonus: number) => onRoll(`1d20${plus(bonus)}`, `${name}: ${label}`, { d20: true });
  // at the table the attacks come first
  const facts = <dl>
        <Row k="Bewegung">{speed}</Row>
        {!!Object.keys(d.skills ?? {}).length && <Row k="Fertigkeiten">{Object.entries(d.skills!).map(([k, v], i) => { const n = SKILLS.find((x) => x.id === k)?.name ?? k; return <Fragment key={k}>{i > 0 && ', '}<button type="button" className="best-wurf" onClick={() => check(n, v)}>{n} {signed(v)}</button></Fragment>; })}</Row>}
        {d.vulnerabilities?.length ? <Row k="Anfällig">{dmg(d.vulnerabilities)}</Row> : null}
        {d.resistances?.length ? <Row k="Resistent">{dmg(d.resistances)}</Row> : null}
        {d.immunities?.length ? <Row k="Immun">{dmg(d.immunities)}</Row> : null}
        {d.damageNote && <Row k="Beachte">{d.damageNote}</Row>}
        {d.conditionImmunities?.length ? <Row k="Zustände">immun gegen {d.conditionImmunities.map(conditionName).join(', ')}</Row> : null}
        <Row k="Sinne">{senses}</Row>
        <Row k="Sprachen">{d.languages || 'keine'}</Row>
        <Row k="Herausforderung">{crLabel(d.cr)} ({num(d.xp)} EP, Übungsbonus {signed(d.pb)})</Row>
      </dl>;
  const traits = <Group title="Merkmale" items={d.traits} {...g} />;
  return <article className={`best-block${compact ? ' knapp' : ''}`} aria-label={`Statblock ${name}`}>
    {head && <header><h2>{name}</h2><p>{typeLine(d)}{d.alignment && `, ${d.alignment}`}</p></header>}
    <div className="best-modus"><Segmented label="Art des Wurfs" value={mode} onChange={setMode} options={[{ value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }, { value: 'nachteil', label: 'Nachteil' }]} /><Toggle checked={secret} onChange={setSecret}>Verdeckt würfeln</Toggle></div>
    <div className="best-kern">
      <div><b>{d.ac}</b><span>Rüstungsklasse</span>{d.acNote && !compact && <small>{d.acNote}</small>}</div>
      <button type="button" disabled={!d.hitDice} title="Trefferpunkte auswürfeln" onClick={() => onRoll(d.hitDice!, `${name}: Trefferpunkte`)}><b>{num(d.hp)}</b><span>Trefferpunkte</span>{d.hitDice && <small>{showDice(d.hitDice)}</small>}</button>
      <button type="button" title="Initiative würfeln" onClick={() => check('Initiative', mod(d.abilities.dex))}><b>{signed(mod(d.abilities.dex))}</b><span>Initiative</span></button>
    </div>
    <div className="best-attribute">{ABILITIES.map((a) => { const save = d.saves?.[a.id]; return <div key={a.id}><button type="button" title={`${a.name} würfeln`} onClick={() => check(a.name, mod(d.abilities[a.id]))}><span>{a.short}</span><b>{signed(mod(d.abilities[a.id]))}</b><small>{d.abilities[a.id]}</small></button><button type="button" className={save !== undefined ? 'rw geuebt' : 'rw'} title={`Rettungswurf ${a.name}`} onClick={() => check(`Rettungswurf ${a.name}`, save ?? mod(d.abilities[a.id]))}>RW {signed(save ?? mod(d.abilities[a.id]))}</button></div>; })}</div>
    <div className="best-spalten">
      {!compact && facts}
      {!compact && traits}
      <Group title="Aktionen" items={d.actions} {...g} />
      <Group title="Bonusaktionen" items={d.bonusActions} {...g} />
      <Group title="Reaktionen" items={d.reactions} {...g} />
      <Group title={`Legendäre Aktionen (${d.legendary?.count ?? 3} je Runde)`} items={d.legendary?.actions} intro={d.legendary?.text} {...g} />
      <Group title="Hortaktionen" items={d.lair} {...g} />
      {!!d.phases?.length && <section><h3>Phasen</h3>{d.phases.map((p, i) => <div className="best-eintrag" key={i}><h4>{p.name} <small>(ab {p.atHpPercent} % Trefferpunkten)</small></h4><div className="best-text"><RuleText text={p.text} /></div></div>)}</section>}
      {compact && <>{traits}<h3>Werte</h3>{facts}</>}
    </div>
  </article>;
}
