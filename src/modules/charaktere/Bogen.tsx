import { useState } from 'react';
import Bed from '~icons/lucide/tent';
import Up from '~icons/lucide/circle-arrow-up';
import Print from '~icons/lucide/printer';
import Paw from '~icons/game-icons/paw-print';
import Trash from '~icons/lucide/trash-2';
import Back from '~icons/lucide/chevron-left';
import Heart from '~icons/game-icons/health-normal';
import Inspiration from '~icons/game-icons/star-formation';
import Swords from '~icons/game-icons/crossed-swords';
import Gem from '~icons/game-icons/crystal-growth';
import Eye from '~icons/game-icons/eye-target';
import Skull from '~icons/game-icons/skull-crossed-bones';
import ShieldShape from '~icons/game-icons/checked-shield';
import { emit } from '@/core/bus';
import { deleteEntity, restoreEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { navigate } from '@/core/router';
import { ABILITIES, CONDITIONS, SKILLS, XP_BY_LEVEL, conditionName, damageName, signed } from '@/core/rules';
import { toast } from '@/core/store';
import { Button, Chip, ConfirmButton, IconButton, Panel, PortraitButton, Tabs } from '@/ui';
import { Aufstieg } from './Aufstieg';
import { Druck } from './Druck';
import { BegleiterTafel } from './Begleiter';
import { GestaltBand, GestaltWahl } from './Gestalt';
import { speedText, WILD } from './gestaltRegeln';
import { Inventar } from './Inventar';
import { edition, levelForXp, PROP_NAMES, resourceDie, totalLevel } from './regeln';
import { Rast } from './Rast';
import { change, d20, german, type Hero, hurt, mend, Pips, Portrait, RollButton, useDerived } from './teile';
import { Merkmale, Notizen, Ueber } from './Tafeln';
import { Zauber } from './Zauber';

type Tab = 'merkmale' | 'inventar' | 'zauber' | 'notizen' | 'ueber';

export function Bogen({ hero }: { hero: Hero }) {
  const d = hero.data, { x, items } = useDerived(hero), ed = edition(d);
  const caster = x.casting.length > 0 || (d.spells ?? []).length > 0;
  const [tab, setTab] = useState<Tab>(caster ? 'zauber' : 'merkmale'), [dialog, setDialog] = useState<'rast' | 'aufstieg' | 'gestalt' | null>(null), [amount, setAmount] = useState('');
  const n = Math.max(0, Math.floor(Number(amount.replace(',', '.')) || 0)), ratio = d.maxHp ? Math.max(0, Math.min(1, d.hp / d.maxHp)) : 0;
  const next = XP_BY_LEVEL[x.level] ?? null, from = XP_BY_LEVEL[x.level - 1] ?? 0, ready = levelForXp(d.xp) > x.level;
  const act = (f: () => Promise<any>) => { if (!n) { toast('Trag zuerst eine Zahl ein.'); return; } void f(); setAmount(''); };
  const deathSave = () => {
    const r = roll(d20(0, x.d20), { label: 'Todesrettungswurf', characterId: hero.id, by: hero.name });
    void change(hero.id, (c) => {
      if (r.crit === 'treffer') { c.hp = 1; c.deathSaves = { success: 0, fail: 0 }; toast(`${hero.name} kommt mit 1 TP zu sich!`, { tone: 'gut' }); return; }
      if (r.crit === 'patzer') c.deathSaves.fail = Math.min(3, c.deathSaves.fail + 2); else if (r.total >= 10) c.deathSaves.success = Math.min(3, c.deathSaves.success + 1); else c.deathSaves.fail = Math.min(3, c.deathSaves.fail + 1);
      if (c.deathSaves.fail >= 3) toast(`${hero.name} ist gestorben.`, { tone: 'gefahr' }); else if (c.deathSaves.success >= 3) toast(`${hero.name} ist stabil.`, { tone: 'gut' });
    });
  };
  const setCondition = (id: string, on: boolean) => { void change(hero.id, (c) => { c.conditions = on ? [...c.conditions.filter((y) => y.id !== id), { id }] : c.conditions.filter((y) => y.id !== id); }); emit('creature.condition', { entityId: hero.id, name: hero.name, condition: id, on }); };
  const init = <RollButton hero={hero} expr={d20(x.initiative, x.d20)} label="Initiative" what="probe" adv={x.initiativeAdv} className="cb-wert"><b>{signed(x.initiative)}</b><span>Initiative</span></RollButton>;

  return <div className="cb-bogen">
    <header className="cb-kopf">
      <div className="cb-bildplatz"><Portrait hero={hero} className="gross" /><PortraitButton entity={hero} /></div>
      <div className="cb-name">
        <a href="#/m/charaktere" className="cb-zurueck"><Back aria-hidden />Alle Charaktere</a>
        <h1>{hero.name}</h1>
        <p>{[d.speciesOption && d.speciesOption !== d.species ? `${d.species} (${d.speciesOption})` : d.species, d.classes.map((c) => `${c.name} ${c.level}${c.subclass ? ` (${c.subclass})` : ''}`).join(', '), d.background].filter(Boolean).join(' · ')}</p>
        {d.player && <p className="leise">gespielt von {d.player}</p>}
        <div className="cb-ep"><div className="balken" role="meter" aria-label="Erfahrung" aria-valuenow={d.xp} aria-valuemin={from} aria-valuemax={next ?? from}><i style={{ width: `${next ? Math.min(100, Math.max(0, ((d.xp - from) / (next - from)) * 100)) : 100}%` }} /></div><span>{d.xp.toLocaleString('de-DE')}{next ? ` von ${next.toLocaleString('de-DE')} EP` : ' EP'}</span></div>
        <div className="reihe">
          <Button icon={Bed} onClick={() => setDialog('rast')}>Rasten</Button>
          {x.level < 20 && <Button icon={Up} variant={ready ? 'haupt' : 'normal'} onClick={() => setDialog('aufstieg')}>Aufsteigen</Button>}
          <Button icon={Inspiration} pressed={d.inspiration} onClick={() => void change(hero.id, (c) => { c.inspiration = !c.inspiration; })} title={ed === '2024' ? 'Heroische Inspiration: einen Würfel neu würfeln' : 'Inspiration: Vorteil auf einen Wurf'}>Inspiration</Button>
          {d.resources?.some((r) => r.id === WILD) && <Button icon={Paw} onClick={() => setDialog('gestalt')}>Wilde Gestalt</Button>}
          <IconButton icon={Print} label="Bogen drucken" onClick={() => window.print()} />
        </div>
      </div>
      <section className={`cb-leben${d.hp === 0 ? ' null' : ratio <= 0.5 ? ' halb' : ''}`} aria-label="Trefferpunkte">
        <div className="cb-phiole" style={{ '--voll': `${ratio * 100}%` } as any}><i /><b>{d.hp}</b><span>von {d.maxHp} TP</span>{!!d.tempHp && <em>+{d.tempHp} temporär</em>}</div>
        <div className="cb-lebenwerk">
          <div className="reihe"><button type="button" className="cb-rund minus" aria-label="1 TP verlieren" onClick={() => void hurt(hero, 1)}>−</button><input className="eingabe" inputMode="numeric" aria-label="Betrag" placeholder="Zahl" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') act(() => hurt(hero, n)); }} /><button type="button" className="cb-rund plus" aria-label="1 TP heilen" onClick={() => void mend(hero, 1)}>+</button></div>
          <div className="reihe zwei"><Button className="cb-schaden" onClick={() => act(() => hurt(hero, n))}>Schaden</Button><Button className="cb-heilung" onClick={() => act(() => mend(hero, n))}>Heilung</Button></div>
          <div className="reihe klein"><Button size="klein" variant="geist" onClick={() => act(() => change(hero.id, (c) => { c.tempHp = Math.max(c.tempHp ?? 0, n); }))}>Temporäre TP</Button><Button size="klein" variant="geist" onClick={() => setDialog('rast')} title="Trefferwürfel gibst du bei einer kurzen Rast aus">Trefferwürfel {totalLevel(d) - (d.hitDiceUsed ?? 0)}/{totalLevel(d)}</Button></div>
        </div>
      </section>
    </header>

    <GestaltBand hero={hero} />
    {d.hp === 0 && d.gestalt?.ueber === undefined && <section className="cb-tod" aria-label="Todesrettungswürfe"><Skull aria-hidden /><b>{d.deathSaves.fail >= 3 ? 'Gestorben' : d.deathSaves.success >= 3 ? 'Stabil, aber bewusstlos' : 'Im Sterben'}</b>
      <span>Erfolge <Pips max={3} used={3 - d.deathSaves.success} label="Erfolg" onChange={(u) => void change(hero.id, (c) => { c.deathSaves.success = 3 - u; })} /></span><span className="rot">Fehlschläge <Pips max={3} used={3 - d.deathSaves.fail} label="Fehlschlag" onChange={(u) => void change(hero.id, (c) => { c.deathSaves.fail = 3 - u; })} /></span>
      {d.deathSaves.fail < 3 && d.deathSaves.success < 3 && <Button variant="gefahr" onClick={deathSave}>Todesrettungswurf</Button>}</section>}

    <div className="cb-werte">
      <div className="cb-rk" title={x.acParts.join(', ')}><ShieldShape aria-hidden /><b>{x.ac}</b><span>Rüstungsklasse</span></div>
      {init}
      <div className="cb-wert"><b>{String(x.speed).replace('.', ',')} m</b><span>{speedText(x) || 'Bewegung'}</span></div>
      <div className="cb-wert"><b>{x.passive}</b><span>Passive Wahrnehmung</span></div>
      <div className="cb-wert"><b>{signed(x.pb)}</b><span>Übungsbonus</span></div>
      {x.casting[0] && <div className="cb-wert"><b>{x.casting[0].dc}</b><span>Zauber-SG</span></div>}
      {!!x.darkvision && <div className="cb-wert"><b>{x.darkvision} m</b><span>Dunkelsicht</span></div>}
    </div>

    <div className="cb-medaillons">{ABILITIES.map((a) => <div key={a.id} className="cb-medaillon">
      <RollButton hero={hero} expr={d20(x.mods[a.id], x.d20)} label={`${a.name}-Probe`} what="probe" className="cb-muenze"><small>{a.name}</small><b>{signed(x.mods[a.id])}</b><i>{x.scores[a.id]}</i></RollButton>
      <RollButton hero={hero} expr={d20(x.saves[a.id].value, x.d20)} label={`${a.name}-Rettungswurf`} what="rettung" skill={a.id} className={`cb-rettung${x.saves[a.id].prof ? ' geuebt' : ''}`}>Rettung {signed(x.saves[a.id].value)}</RollButton>
    </div>)}</div>

    {!!x.warnings.length && <div className="cb-warnung">{x.warnings.map((w) => <span key={w}>{w}</span>)}</div>}

    <div className="cb-spalten">
      <Panel title="Fertigkeiten" icon={Eye} className="cb-fertigkeiten">
        {SKILLS.map((s) => { const v = x.skills[s.id], own = d.skills?.[s.id] ?? 0; return <div key={s.id} className="cb-fertigkeit"><button type="button" className={`cb-uebung s${String(v.prof).replace('.', '')}`} aria-label={`${s.name}: Übung ändern, jetzt ${own === 2 ? 'Expertise' : own === 1 ? 'geübt' : own ? 'halb' : 'ungeübt'}`} title="Übung ändern: ungeübt, geübt, Expertise" onClick={() => void change(hero.id, (c) => { c.skills = { ...c.skills, [s.id]: own === 0 ? 1 : own === 1 ? 2 : 0 }; })} /><RollButton hero={hero} expr={d20(v.value, x.d20)} label={s.name} what="probe" skill={s.id}><span>{s.name}</span><small>{ABILITIES.find((a) => a.id === s.ability)!.short}</small><b>{signed(v.value)}</b></RollButton></div>; })}
        <p className="cb-fuss">Passiv: Motiv erkennen {x.passiveInsight}, Nachforschungen {x.passiveInvestigation}</p>
      </Panel>

      <div className="stapel" style={{ '--s': '16px' } as any}>
        <Panel title="Angriffe" icon={Swords}>
          <div className="cb-angriffe">{x.attacks.map((a) => <div key={a.id} className="cb-angriff">
            <div><b>{a.name}{a.qty ? ` ×${a.qty}` : ''}</b><small>{[a.range, ...a.props.map((p) => PROP_NAMES[p] ?? p), a.mastery && `Meisterschaft: ${a.mastery}`, !a.proficient && 'ungeübt', a.note].filter(Boolean).join(', ') || 'Nahkampf'}</small></div>
            <RollButton hero={hero} expr={d20(a.bonus, x.d20)} label={`${a.name}, Angriff`} what="angriff" className="cb-treffer">{signed(a.bonus)}</RollButton>
            {/d/.test(a.damage) ? <DamageButton hero={hero} name={a.name} dice={a.damage} two={a.versatile} type={a.type ? damageName(a.type) : ''} /> : <span className="cb-schadenfest">{a.damage} {a.type && damageName(a.type)}</span>}
          </div>)}
            {x.sneak && <div className="cb-angriff"><div><b>Hinterhältiger Angriff</b><small>Einmal je Zug, mit Vorteil oder Hilfe neben dem Ziel</small></div><span /><DamageButton hero={hero} name="Hinterhältiger Angriff" dice={x.sneak} type="" /></div>}
            {!!x.rage && <p className="cb-fuss">Im Kampfrausch: +{x.rage} Schaden mit Stärke</p>}</div>
          {x.attacks.length < 2 && !d.gestalt && <p className="leise">Rüste im Inventar eine Waffe aus, dann steht sie hier fertig ausgerechnet.</p>}
        </Panel>
        {(x.slots.some(Boolean) || x.pact) && <Panel title="Zauberplätze" icon={Gem}><div className="cb-plaetze">
          {x.slots.map((max, i) => max > 0 && <div key={i}><span>Grad {i + 1}</span><Pips gem max={max} used={Math.min(max, d.slotsUsed?.[i + 1] ?? 0)} label={`Platz Grad ${i + 1}`} onChange={(u) => void change(hero.id, (c) => { c.slotsUsed = { ...c.slotsUsed, [i + 1]: u }; })} /></div>)}
          {x.pact && <div className="pakt"><span>Pakt, Grad {x.pact.level}</span><Pips gem max={x.pact.count} used={Math.min(x.pact.count, d.pactUsed ?? 0)} label="Paktplatz" onChange={(u) => void change(hero.id, (c) => { c.pactUsed = u; })} /></div>}
        </div></Panel>}
        {!!(d.resources ?? []).length && <Panel title="Kräfte" icon={Heart}><div className="cb-kraefte">{d.resources.map((r) => { const die = resourceDie(d, r.id); return <div key={r.id}><div><b>{r.name}</b><small>{r.per === 'kurz' ? 'nach kurzer Rast' : 'nach langer Rast'}</small></div>{die && <RollButton hero={hero} plain expr={die} label={r.name} className="cb-klein">{german(die)}</RollButton>}<Pips max={r.max} used={r.used} label={r.name} onChange={(u) => void change(hero.id, (c) => { c.resources = c.resources.map((y) => (y.id === r.id ? { ...y, used: Math.max(0, Math.min(y.max, u)) } : y)); })} /></div>; })}</div></Panel>}
        <BegleiterTafel hero={hero} />
        <Panel title="Zustände" icon={Skull}>
          <div className="reihe">{(d.conditions ?? []).map((c) => <Chip key={c.id} color={CONDITIONS.find((k) => k.id === c.id)?.color} title={CONDITIONS.find((k) => k.id === c.id)?.short} onRemove={() => setCondition(c.id, false)}>{conditionName(c.id)}{c.rounds ? ` (${c.rounds} R.)` : ''}</Chip>)}
            <select className="eingabe cb-zustand" aria-label="Zustand hinzufügen" value="" onChange={(e) => e.target.value && setCondition(e.target.value, true)}><option value="">Zustand hinzufügen</option>{CONDITIONS.filter((c) => c.id !== 'erschoepft' && !d.conditions?.some((y) => y.id === c.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          {(d.conditions ?? []).map((c) => { const k = CONDITIONS.find((y) => y.id === c.id); return k && <p key={c.id} className="cb-zustandtext"><b>{k.name}:</b> {k.short}</p>; })}
          {d.concentration && <p className="cb-zustandtext"><b>Konzentration:</b> {d.concentration} <Button size="klein" variant="geist" onClick={() => void change(hero.id, (c) => { c.concentration = null; })}>Beenden</Button></p>}
          <div className="cb-erschoepft"><span>Erschöpfung</span><span className="cb-stufen" role="group" aria-label={`Erschöpfung Stufe ${d.exhaustion ?? 0}`}>{[1, 2, 3, 4, 5, 6].map((i) => <button key={i} type="button" className={i <= (d.exhaustion ?? 0) ? 'voll' : ''} aria-label={`Erschöpfung ${i}`} onClick={() => void change(hero.id, (c) => { c.exhaustion = c.exhaustion === i ? i - 1 : i; })}>{i}</button>)}</span></div>
          {!!d.exhaustion && <p className="cb-zustandtext">{exhaustionText(ed, d.exhaustion)}</p>}
          {!d.gestalt && <Button size="klein" variant="geist" icon={Paw} onClick={() => setDialog('gestalt')}>In etwas verwandeln</Button>}
        </Panel>
      </div>

      <section className="tafel cb-reiter">
        <Tabs<Tab> value={tab} onChange={setTab} tabs={[...(caster ? [{ value: 'zauber' as const, label: 'Zauber' }] : []), { value: 'merkmale', label: 'Merkmale' }, { value: 'inventar', label: 'Inventar' }, { value: 'notizen', label: 'Notizen' }, { value: 'ueber', label: 'Über' }, ...(!caster ? [{ value: 'zauber' as const, label: 'Zauber' }] : [])]} />
        <div className="inhalt">
          {tab === 'zauber' && <Zauber hero={hero} x={x} />}
          {tab === 'merkmale' && <Merkmale hero={hero} />}
          {tab === 'inventar' && <Inventar hero={hero} x={x} items={items} />}
          {tab === 'notizen' && <Notizen hero={hero} />}
          {tab === 'ueber' && <><Ueber hero={hero} x={x} /><hr /><ConfirmButton icon={Trash} ask={`${hero.name} wirklich löschen?`} onConfirm={async () => { await deleteEntity(hero.id); navigate('m/charaktere'); toast(`${hero.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(hero.id) } }); }}>Charakter löschen</ConfirmButton></>}
        </div>
      </section>
    </div>
    {dialog === 'rast' && <Rast hero={hero} onClose={() => setDialog(null)} />}
    {dialog === 'gestalt' && <GestaltWahl name={hero.name} hero={hero} stufe={x.level} onClose={() => setDialog(null)} />}
    {dialog === 'aufstieg' && <Aufstieg hero={hero} x={x} onClose={() => setDialog(null)} />}
    <Druck hero={hero} x={x} />
  </div>;
}
function DamageButton({ hero, name, dice, two, type }: { hero: Hero; name: string; dice: string; two?: string; type: string }) {
  // a critical hit doubles the dice, not the bonus
  const crit = (s: string) => s.replace(/(\d+)d/g, (_, n) => `${Number(n) * 2}d`);
  return <span className="cb-schaeden"><RollButton hero={hero} plain expr={dice} label={`${name}, Schaden`} className="cb-klein">{german(dice)} {type}</RollButton>{two && <RollButton hero={hero} plain expr={two} label={`${name} zweihändig, Schaden`} className="cb-klein zart" title="Zweihändig geführt">{german(two)}</RollButton>}<RollButton hero={hero} plain expr={crit(dice)} label={`${name}, kritischer Schaden`} className="cb-klein zart" title={`Kritischer Treffer: ${german(crit(dice))}`}>krit.</RollButton></span>;
}
export const exhaustionText = (ed: string, n: number) => (ed === '2024' ? (n >= 6 ? 'Stufe 6: Tod.' : `−${n * 2} auf jeden W20-Wurf (schon eingerechnet), ${String(n * 1.5).replace('.', ',')} m weniger Bewegung.`) : ['Nachteil auf Attributsproben.', 'Bewegung halbiert.', 'Nachteil auf Angriffe und Rettungswürfe.', 'Höchst-TP halbiert.', 'Bewegung 0.', 'Tod.'].slice(0, n).join(' '));

