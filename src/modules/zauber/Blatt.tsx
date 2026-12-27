import { type CSSProperties, type ReactNode, useState } from 'react';
import { ABILITIES, damageName } from '@/core/rules';
import { useAssetUrl } from '@/core/assets';
import type { Entity, RuleProfile } from '@/core/types';
import { Markdown } from '@/ui';
import { areaText, className, componentText, forEdition, german, levelLine, schoolOf } from './logic';
import { AreaSketch, Sigil } from './Sigil';

export const inkOf = (e: Pick<Entity<'spell'>, 'data'>) => ({ '--tusche': schoolOf(e.data.school).ink, '--schein': schoolOf(e.data.school).light }) as CSSProperties;
/** The first letter of the text sits in a painted frame. Lists and headings stay as they are. */
const splitInitial = (body: string) => (/^[A-ZÄÖÜ]/.test(body) ? { letter: body[0], rest: body.slice(1) } : { letter: '', rest: body });

/** A spell as a page of an illuminated manuscript. */
export function Blatt({ spell, rules = '2024', small, children }: { spell: Pick<Entity<'spell'>, 'name' | 'body' | 'data' | 'image' | 'source'>; rules?: RuleProfile; small?: boolean; children?: ReactNode }) {
  const [edition, setEdition] = useState<RuleProfile | null>(null), shown = edition ?? (rules === '2014' ? '2014' : '2024'), { data: d, body, changed } = forEdition(spell, shown), url = useAssetUrl(spell.image), { letter, rest } = splitInitial(body);
  const facts: [string, ReactNode][] = [['Zeitaufwand', <>{d.castingTime}{d.ritual && ' oder Ritual'}</>], ['Reichweite', d.range], ['Komponenten', componentText(d.components ?? {})], ['Dauer', d.duration]];
  const save = d.save && ABILITIES.find((a) => a.id === d.save);
  return <article className={`zb-blatt${small ? ' klein' : ''}`} style={inkOf(spell)}>
    <Sigil school={d.school} className="zb-wasser" size="100%" />
    <header><div><p className="zb-art">{levelLine(d)}</p><h1>{spell.name}</h1></div><Sigil school={d.school} size={small ? 74 : 124} title={schoolOf(d.school).name} className="zb-sigill" /></header>
    <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {(d.damage?.length || d.heal || save || d.attack || d.area) && <div className="zb-kraft">
      <div className="zb-werte">
        {d.damage?.map((x, i) => <div key={i}><b>{d.missiles && i === 0 ? `${d.missiles} × ` : ''}{german(x.dice)}</b><span>{damageName(x.type)}{d.addMod && ' + Modifikator'}</span></div>)}
        {d.heal && <div><b>{german(d.heal)}</b><span>Heilung{d.addMod && ' + Modifikator'}</span></div>}
        {save && <div><b>{save.short}</b><span>Rettungswurf{d.halfOnSave && ', Erfolg halbiert'}</span></div>}
        {d.attack && <div><b>W20</b><span>Zauberangriff, {d.attack === 'nah' ? 'Nahkampf' : 'Fernkampf'}</span></div>}
        {d.area && <div><b>{areaText(d.area).split(' ').slice(1).join(' ')}</b><span>{areaText(d.area).split(' ')[0]}{', '}{Math.round(d.area.size / 1.5)} Felder</span></div>}
      </div>
      {d.area && !small && <AreaSketch area={d.area} />}
    </div>}
    {url && !small && <img className="zb-bild" src={url} alt="" />}
    <div className="zb-text">{letter ? <><span className="sr">{letter}</span><span className="zb-initiale" aria-hidden>{letter}</span><Markdown text={rest} /></> : <Markdown text={rest || '*Noch kein Text.*'} />}</div>
    {d.higher && <div className="zb-hoeher"><h2>{d.level ? 'Auf höheren Graden' : 'Mit der Stufe'}</h2><Markdown text={d.higher} /></div>}
    <footer>
      <span>{d.classes.length ? d.classes.map(className).join(', ') : 'Keiner Klasse zugeordnet'}</span>
      {changed && <span className="zb-fassung" role="group" aria-label="Regelfassung">{(['2024', '2014'] as const).map((r) => <button key={r} type="button" aria-pressed={r === shown} onClick={() => setEdition(r)}>{r}</button>)}</span>}
      <span>{spell.source?.startsWith('srd') ? `${d.en ? `${d.en}, ` : ''}SRD ${shown === '2014' ? '5.1' : '5.2'}, CC BY 4.0` : 'Eigene Schöpfung'}</span>
    </footer>
    {children}
  </article>;
}
