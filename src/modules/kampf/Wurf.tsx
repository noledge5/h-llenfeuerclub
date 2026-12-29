import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { emit } from '@/core/bus';
import { db } from '@/core/db';
import { isDice, roll, type RollResult } from '@/core/dice';
import { ABILITIES, damageName, signed } from '@/core/rules';
import type { Combatant, CombatState, Id } from '@/core/types';
import { Button, IconButton, Markdown, NumberInput, Segmented } from '@/ui';
import Close from '~icons/lucide/x';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Again from '~icons/lucide/rotate-ccw';
import { type Optionen, type Tat, tu } from './aktionen';
import { nachRettung, rettung, type Rettungsstand, type Zeile } from './aktionswerte';
import { kritisch, vorteil } from './klug';
import * as L from './logik';
import { Medaillon, nummer } from './Medaillon';

type Modus = 'normal' | 'vorteil' | 'nachteil';
type Teile = { dice: string; typ: L.Teil['typ']; wert: number }[];
const wuerfle = (z: Zeile, wer: Combatant, krit: boolean, liste = z.a.damage): Teile => (liste ?? []).map((d) => { const f = krit ? kritisch(d.dice) : d.dice; return { dice: f, typ: d.type, wert: isDice(f) ? Math.max(0, roll(f, { label: `${wer.name}: ${z.a.name}, Schaden${krit ? ' (kritisch)' : ''}`, by: wer.name, secret: wer.hidden }).total) : 0 }; });

/** One action from the tap on the button to the damage on the target. Each number can be overridden. */
export function Wurf({ id, s, von, z, zielId, opt, tue = (t) => tu(id, t), vorwahl, tipp, weite, onZiel, onDone, onHints }: { id: Id; /** carries out a step, into the fight if nothing else is said */ tue?: (t: Tat) => Promise<L.Schritt | undefined>; /** who stands in the area already */ vorwahl?: Id[]; /** somebody was tapped outside of this list */ tipp?: { id: Id; n: number }; /** metres to the attacker */ weite?: (c: Combatant) => number | undefined; s: CombatState; von: Combatant; z: Zeile; zielId: Id | null; opt: Optionen; onZiel: (id: Id) => void; onDone: () => void; onHints: (h: L.Hinweis[]) => void }) {
  const a = z.a, ziel = L.finde(s, zielId);
  const ziele = useMemo(() => [...s.combatants].filter((c) => !c.dead && !c.fled && c.id !== von.id).sort((x, y) => Number(L.verfeindet(von, y)) - Number(L.verfeindet(von, x)) || (weite?.(x) ?? 0) - (weite?.(y) ?? 0)), [s.combatants, von]);
  const flaeche = !!a.save && !a.attack;
  // how far the attack goes: five feet for a blow, both numbers for a shot
  const weit = a.attack ? a.attack.kind === 'nah' || !a.attack.range ? a.attack.reach ?? (a.attack.kind === 'nah' ? 1.5 : undefined) : a.attack.range[1] || a.attack.range[0] : undefined;
  const zuWeit = (c: Combatant) => { const m = weite?.(c); return m !== undefined && weit !== undefined && m > weit + 0.1; };
  const rat = ziel && opt.vorteil ? vorteil(von, ziel, a.attack?.kind === 'fern') : { mode: 'normal' as Modus, gruende: [] };
  const [modus, setModus] = useState<Modus | null>(null);
  const [w, setW] = useState<RollResult | null>(null);
  const [treffer, setTreffer] = useState<boolean | null>(null);
  const [teile, setTeile] = useState<Teile | null>(null);
  const [hand, setHand] = useState<number | null>(null);
  // damage that hangs on a save after the hit, like poison. A critical hit does not double it.
  const [gift, setGift] = useState<Teile | null>(null);
  const [stand, setStand] = useState<Rettungsstand>('offen');
  const [wahl, setWahl] = useState<Record<Id, Rettungsstand>>({});
  const ents = useLiveQuery(async () => new Map((await db.entities.bulkGet([...new Set(s.combatants.map((c) => c.entityId).filter(Boolean) as Id[])])).filter(Boolean).map((e) => [e!.id, e!])), [s.combatants.length]);

  // spending the action is part of the same step as its result, so one undo takes back both
  const zahle = (x: CombatState) => (z.quelle === 'legendaer' ? L.legendaer(x, von.id, (L.finde(x, von.id)?.used?.legendaer ?? 0) + (z.cost ?? 1)) : L.verbrauche(x, von.id, z.quelle as L.Vorrat, true)).state;
  const triff = (k: boolean) => { setTeile(wuerfle(z, von, k)); setStand('offen'); setGift(a.attack && a.save && a.saveDamage?.length ? wuerfle(z, von, false, a.saveDamage) : null); };
  const rette = (c: Combatant) => {
    const b = rettung(ents?.get(c.entityId ?? ''), c, a.save!.ability);
    return roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${c.name}: Rettungswurf ${ABILITIES.find((q) => q.id === a.save!.ability)?.short}`, by: c.name, secret: true }).total >= a.save!.dc ? 'geschafft' as const : 'misslungen' as const;
  };
  const angriff = (m: Modus, t: Combatant) => {
    const r = roll(`1d20${a.attack!.bonus < 0 ? a.attack!.bonus : `+${a.attack!.bonus}`}`, { label: `${von.name}: ${a.name} gegen ${t.name}`, mode: m, by: von.name, secret: von.hidden });
    const hit = r.crit === 'treffer' ? true : r.crit === 'patzer' ? false : r.total >= t.ac;
    setW(r); setHand(null); setTeile(null); setGift(null);
    setTreffer(opt.treffer ? hit : null);
    if (opt.treffer && hit && opt.schadenDirekt) triff(r.crit === 'treffer');
  };
  // tap on the action with a chosen target rolls at once
  useEffect(() => { if (a.attack && ziel && !w) angriff(modus ?? rat.mode, ziel); }, [ziel?.id]);
  useEffect(() => { if (flaeche && a.damage?.length && !teile) setTeile(wuerfle(z, von, false)); }, []);

  // foes save by themselves, for heroes the table rolls
  useEffect(() => { if (gift && ents && ziel && ziel.kind !== 'character' && stand === 'offen') setStand(rette(ziel)); }, [gift, ents]);

  const krit = w?.crit === 'treffer', wartet = !!gift && stand === 'offen' && hand == null;
  const roh: L.Teil[] = hand != null ? [{ betrag: hand, typ: a.damage?.[0]?.type }] : [...(teile ?? []).map((t) => ({ betrag: t.wert, typ: t.typ })), ...(gift ?? []).map((t) => ({ betrag: nachRettung(t.wert, stand, a.save?.half), typ: t.typ })).filter((t) => t.betrag > 0)];
  const summe = roh.reduce((n, t) => n + t.betrag, 0);
  const spielen = (t: Combatant) => {
    if (z.spellId) emit('spell.cast', { spellId: z.spellId, name: a.name, casterId: von.entityId ?? undefined, mapId: s.mapId ?? undefined, effect: a.effect });
    if (!a.effect || !s.mapId || !von.tokenId || !t.tokenId) return;
    void db.entities.get(s.mapId).then((m) => { const p = (tid: Id) => { const k = m?.data.tokens?.find((x: any) => x.id === tid); return k ? ([k.x, k.y] as [number, number]) : undefined; }; emit('fx.play', { effect: a.effect!, mapId: s.mapId!, from: p(von.tokenId!), to: p(t.tokenId!), size: a.area ? a.area.size / 1.5 : undefined }); });
  };
  const anwenden = async (faktor: 'ganz' | 'halb' | 'doppelt') => {
    if (!ziel) return;
    spielen(ziel);
    const r = await tue((x) => L.schaden(zahle(x), ziel.id, roh.map((t) => ({ ...t, betrag: faktor === 'doppelt' ? t.betrag * 2 : t.betrag })), { von: von.name, vonId: von.id, krit, halb: faktor === 'halb' }));
    onHints(r?.hints ?? []); onDone();
  };
  const alleAnwenden = async () => {
    const treffen = Object.entries(wahl).filter(([tid, st]) => st !== 'offen' && (st === 'misslungen' || a.save?.half) && L.finde(s, tid));
    if (treffen[0]) spielen(L.finde(s, treffen[0][0])!);
    // all targets in one step, so that one undo takes back the whole blast
    const r = await tue((x) => treffen.reduce<L.Schritt>((acc, [tid, st]) => { const q = L.schaden(acc.state, tid, roh, { von: von.name, vonId: von.id, halb: st === 'geschafft' }); return { state: q.state, events: [...acc.events, ...q.events], hints: [...acc.hints, ...q.hints] }; }, { state: L.notiere(zahle(x), `${von.name}: ${a.name}.`, 'aktion'), events: [], hints: [] }));
    onHints(r?.hints ?? []); onDone();
  };
  const waehle = (c: Combatant) => {
    if (!flaeche) { onZiel(c.id); return; }
    setWahl((x) => {
      if (x[c.id]) { const { [c.id]: _, ...rest } = x; return rest; }
      if (c.kind === 'character') return { ...x, [c.id]: 'offen' };
      return { ...x, [c.id]: rette(c) };
    });
  };
  useEffect(() => { if (flaeche && ents) for (const v of vorwahl ?? []) { const c = L.finde(s, v); if (c && !wahl[c.id]) waehle(c); } }, [!!ents]);
  useEffect(() => { const c = L.finde(s, tipp?.id); if (c && c.id !== von.id) waehle(c); }, [tipp?.n]);
  const offen = Object.values(wahl).some((x) => x === 'offen');
  const waehlen = flaeche || !ziel;

  return <section className="kampf-wurf" aria-label={`${a.name} ausführen`}>
    <header><h3>{a.name}</h3><span>{a.attack && `${signed(a.attack.bonus)} auf Treffer`}{a.save && ` SG ${a.save.dc} ${ABILITIES.find((q) => q.id === a.save!.ability)?.name}${a.save.half ? ', bei Erfolg die Hälfte' : ''}`}</span><IconButton icon={Close} label="Verwerfen" onClick={onDone} /></header>
    {waehlen && <><p className="leise">{flaeche ? 'Wer ist im Bereich? Gegner würfeln selbst, bei den Heldinnen und Helden tippst du das Ergebnis an.' : 'Wen trifft es?'}</p>
      <div className="kampf-ziele">{ziele.map((c) => <button type="button" key={c.id} aria-pressed={!!wahl[c.id]} onClick={() => waehle(c)}><Medaillon entityId={c.entityId} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} size={46} nr={nummer(c.name)} /><span><b>{c.name}</b>{(!flaeche || weite) && <small className={zuWeit(c) ? 'fern' : undefined}>{[!flaeche && `RK ${c.ac}, ${c.hp} TP`, weite?.(c) !== undefined && `${weite(c)!.toLocaleString('de-DE')} m${zuWeit(c) ? ', zu weit weg' : ''}`].filter(Boolean).join(', ')}</small>}</span></button>)}</div></>}
    {flaeche && Object.keys(wahl).length > 0 && <div className="kampf-rettung">{Object.entries(wahl).map(([tid, st]) => { const t = L.finde(s, tid); if (!t) return null; const v = L.vorschau(t, roh, { halb: st === 'geschafft' }).betrag; return <div key={tid}><b>{t.name}</b><Segmented label={`Rettungswurf ${t.name}`} value={st} onChange={(x) => setWahl((o) => ({ ...o, [tid]: x }))} options={[{ value: 'misslungen', label: 'Misslungen' }, { value: 'geschafft', label: 'Geschafft' }]} /><span>{st === 'offen' ? 'wartet auf den Wurf' : st === 'geschafft' && !a.save?.half ? 'kein Schaden' : roh.length ? `${v} Schaden` : ''}</span></div>; })}</div>}
    {w && ziel && !flaeche && <div className={`kampf-ergebnis ${treffer === true ? 'ja' : treffer === false ? 'nein' : ''}`}>
      <div className="kampf-w20"><Dice aria-hidden /><b>{w.total}</b></div>
      <div><strong>{krit ? 'Kritischer Treffer' : w.crit === 'patzer' ? 'Patzer' : treffer === true ? 'Treffer' : treffer === false ? 'Daneben' : 'Gewürfelt'}</strong><span>gegen {ziel.name}, RK {ziel.ac}{w.dice.length > 1 ? `, Würfel ${w.dice.map((d) => d.value).join(' und ')}` : `, Würfel ${w.dice[0]?.value}`}</span>{!!rat.gruende.length && <small>{rat.gruende.join(', ')}</small>}</div>
      <div className="kampf-modus"><Segmented label="Vorteil" value={modus ?? rat.mode} onChange={(m) => { setModus(m); angriff(m, ziel); }} options={[{ value: 'nachteil', label: 'Nachteil' }, { value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }]} /><IconButton icon={Again} label="Angriff neu würfeln" onClick={() => angriff(modus ?? rat.mode, ziel)} /></div>
    </div>}
    {w && ziel && !flaeche && (treffer !== true || !teile) && <div className="reihe"><Button variant={treffer === null ? 'haupt' : 'normal'} onClick={() => { setTreffer(true); triff(krit); }}>Trifft doch, Schaden würfeln</Button><Button variant="geist" onClick={() => { void tue((x) => L.notiere(zahle(x), `${von.name} verfehlt ${ziel.name} mit ${a.name}.`, 'fehl')); onDone(); }}>Daneben, weiter</Button><Button variant="geist" onClick={() => { setW(null); onZiel(''); }}>Anderes Ziel</Button></div>}
    {!a.attack && !flaeche && ziel && !!a.damage?.length && !teile && <Button variant="haupt" icon={Dice} onClick={() => setTeile(wuerfle(z, von, false))}>Schaden würfeln</Button>}
    {gift && ziel && teile && treffer !== false && <div className="kampf-rettung"><div><b>{ziel.name}</b><Segmented label={`Rettungswurf ${ziel.name}`} value={stand} onChange={setStand} options={[{ value: 'misslungen', label: 'Misslungen' }, { value: 'geschafft', label: 'Geschafft' }]} /><span>SG {a.save!.dc} {ABILITIES.find((q) => q.id === a.save!.ability)?.name}: {gift.map((t) => `${t.wert} ${damageName(t.typ!)}`).join(' + ')}, bei Erfolg {a.save!.half ? 'die Hälfte' : 'nichts'}</span></div></div>}
    {teile && (flaeche || (ziel && treffer !== false)) && !!(roh.length || gift) && <div className="kampf-schaden">
      <div className="kampf-summe"><NumberInput label="Schaden" value={hand ?? summe} onChange={setHand} min={0} /><span>{[...teile, ...(gift ?? []).map((t) => ({ ...t, wert: nachRettung(t.wert, stand, a.save?.half) })).filter((t) => t.wert > 0)].map((t) => `${t.wert} ${t.typ ? damageName(t.typ) : ''} (${t.dice.replace(/d/gi, 'W')})`).join(' + ')}</span></div>
      {!flaeche && ziel && <div className="reihe"><Button variant="gefahr" size="gross" className="kampf-anwenden" disabled={wartet} onClick={() => anwenden('ganz')}>{wartet ? 'Erst den Rettungswurf eintragen' : `${L.vorschau(ziel, roh).betrag} Schaden anwenden`}</Button><Button disabled={wartet} onClick={() => anwenden('halb')}>Halb ({L.vorschau(ziel, roh, { halb: true }).betrag})</Button><Button disabled={wartet} onClick={() => anwenden('doppelt')}>Doppelt</Button>{!!L.vorschau(ziel, roh).notiz.length && <span className="leise">{ziel.name} ist {L.vorschau(ziel, roh).notiz.join(', ')}</span>}</div>}
    </div>}
    {flaeche && <div className="reihe"><Button variant="gefahr" size="gross" disabled={!Object.keys(wahl).length || offen} onClick={alleAnwenden}>{offen ? 'Erst alle Rettungswürfe eintragen' : roh.length ? 'Auf alle anwenden' : 'Fertig'}</Button></div>}
    {a.text && <details className="kampf-text" open={!a.damage?.length}><summary>Wortlaut</summary><Markdown text={a.text} /></details>}
  </section>;
}
