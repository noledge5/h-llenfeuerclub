import { useEffect, useMemo, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { openPlayerWindow, setStage, useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { canDrei } from '@/modules/spieltisch/MapView';
import { Button, ConfirmButton, EmptyState, IconButton, LinkButton, Segmented, Tabs, Toggle } from '@/ui';
import Film from '~icons/game-icons/film-spool'; import Skull from '~icons/game-icons/death-skull'; import Crown from '~icons/game-icons/queen-crown'; import Heart from '~icons/game-icons/heart-beats'; import Sword from '~icons/game-icons/sword-clash'; import Star from '~icons/game-icons/star-swirl'; import Drop from '~icons/game-icons/bleeding-heart'; import Zerbrochen from '~icons/game-icons/shattered-sword'; import Flag from '~icons/game-icons/flying-flag';
import Play from '~icons/lucide/play'; import Pause from '~icons/lucide/pause'; import Back from '~icons/lucide/skip-back'; import Next from '~icons/lucide/skip-forward'; import Beamer from '~icons/lucide/monitor-up'; import BeamerAus from '~icons/lucide/monitor-off'; import Left from '~icons/lucide/chevron-left';
import * as F from './film';
import { loescheFilm } from './filmTaten';
import { Leinwand, useFilmFest } from './Leinwand';
import { Medaillon, nummer } from './Medaillon';
import { Reihe } from './Platz';
import './kampf.css';

const BILD: Record<F.Moment['art'], typeof Play> = { krit: Star, schlag: Sword, fall: Skull, boss: Crown, auf: Heart, knapp: Drop, patzer: Zerbrochen, ende: Flag };
interface Vorlieben { tempo: number; folgen: boolean; raum: boolean; ton: boolean; arena: boolean }
const uhr = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** `runde`: begin with this round, for a look back in the middle of a fight. */
export default function Replay({ kampf, runde }: { kampf: Entity<'combat'>; runde?: number }) {
  const f = useFilmFest(kampf.id), zurueck = moduleHref('kampf', kampf.id);
  if (f === undefined) return null;
  if (!f) return <EmptyState icon={Film} title="Von diesem Kampf gibt es keine Aufzeichnung" action={<LinkButton href={zurueck} variant="haupt">Zum Kampf</LinkButton>}>Aufgezeichnet wird ab dem Moment, in dem ein Kampf beginnt. In „Vorschläge einstellen“ kannst du das ausschalten.</EmptyState>;
  return <Vorfuehrung kampf={kampf} f={f} runde={runde} zurueck={zurueck} />;
}
function Vorfuehrung({ kampf, f, runde, zurueck }: { kampf: Entity<'combat'>; f: NonNullable<ReturnType<typeof useFilmFest>>; runde?: number; zurueck: string }) {
  const [w, setW] = useSetting<Partial<Vorlieben>>('kampf-film-ansicht', {}), v: Vorlieben = { tempo: 1, folgen: true, raum: false, ton: true, arena: false, ...w }, hatKarte = !!f.kulisse && f.bilder.some((b) => b.figuren.length > 0);
  const kurzform = useMemo(() => F.kurzfassung(f.film, f.momente), [f]), lang = useMemo(() => F.plane(f.film, f.bilder), [f]), kurz = useMemo(() => F.plane(f.film, f.bilder, kurzform), [f, kurzform]);
  const anfang = () => { const i = runde ? f.bilder.findIndex((b) => b.runde >= runde) : 0; return i > 0 ? lang.zeit[i - 1] : 0; };
  const [st, setSt] = useState<F.Steuer>(() => ({ ms: anfang(), at: Date.now(), an: true, tempo: v.tempo })), plan = st.kurz ? kurz : lang, [n, setN] = useState(0), [tab, setTab] = useState<'momente' | 'leistung' | 'verlauf'>('momente');
  const zeit = useRef<HTMLElement>(null), stab = useRef<HTMLDivElement>(null), regler = useRef<HTMLInputElement>(null), b = f.bilder[Math.min(n, f.bilder.length - 1)], stage = useStage(), live = stage.mode === 'replay' && stage.replay?.id === kampf.id;
  const jetzt = () => F.ortBei(st, Date.now(), plan.ende);
  const steuere = (p: Partial<F.Steuer>) => setSt((s) => ({ ...s, ms: F.ortBei(s, Date.now(), (s.kurz ? kurz : lang).ende), at: Date.now(), ...p }));
  // the exact start of a step: its picture is there, nothing has flown by yet
  const zuSchritt = (i: number, an = st.an) => steuere({ ms: i <= 0 ? 0 : plan.zeit[Math.min(i, plan.zeit.length - 1) - 1], an });
  const schritt = (r: 1 | -1) => { let i = n + r; while (i > 0 && i < f.film.schritte.length && plan.zeit[i] === plan.zeit[i - 1]) i += r; zuSchritt(Math.max(0, Math.min(f.film.schritte.length, i)), false); };
  const spiele = () => (st.an ? steuere({ an: false }) : steuere({ an: true, ...(jetzt() >= plan.ende - 30 ? { ms: 0 } : {}) }));
  const momentAb = (m: F.Moment) => { const i = Math.max(0, m.i - 2); steuere({ ms: i <= 0 ? 0 : lang.zeit[i] - 1, an: true, kurz: false }); };
  const setKurz = (k: boolean) => { const p = k ? kurz : lang; steuere({ kurz: k, ms: n <= 0 ? 0 : p.zeit[n - 1] }); };

  // the beamer follows every touch of the controls
  const senden = (s: F.Steuer) => void setStage({ mode: 'replay', entityId: null, assetId: null, mapId: null, title: undefined, text: undefined, replay: { id: kampf.id, steuer: s, raum: v.raum, folgen: v.folgen, arena: v.arena } });
  const erste = useRef(true); useEffect(() => { if (erste.current) { erste.current = false; return; } if (live) senden(st); }, [st, v.raum, v.folgen, v.arena]);
  const beamer = () => { if (live) { void setStage({ mode: 'titel' }); toast('Der Beamer zeigt wieder den Titel.'); } else { const s = { ...st, ms: jetzt(), at: Date.now() }; setSt(s); senden(s); toast('Das Replay läuft jetzt auf dem Spielerbildschirm. Verstecktes bleibt versteckt.', { tone: 'gut', action: { label: 'Fenster öffnen', run: () => void openPlayerWindow() } }); } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input:not([type=range]), textarea, select, [role=dialog]')) return; const knopf = (e.target as HTMLElement).closest('button, a, [role=tab]');
      if (e.key === ' ' && !knopf) { e.preventDefault(); spiele(); } if (e.key === 'ArrowRight') { e.preventDefault(); schritt(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); schritt(-1); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const onZeit = (ms: number) => { if (zeit.current) zeit.current.textContent = `${uhr(ms)} von ${uhr(plan.ende)}`; if (stab.current) stab.current.style.left = `${(ms / plan.ende) * 100}%`; if (regler.current && document.activeElement !== regler.current) regler.current.value = String(Math.round(ms)); };
  const texte = useMemo(() => f.film.schritte.map((s, i) => ({ i, t: F.satz(s, f.bilder[i + 1]), r: s.d?.runde ? f.bilder[i + 1].runde : 0 })).filter((x) => x.t), [f]), liste = useRef<HTMLOListElement>(null), hier = texte.filter((x) => x.i < n).at(-1)?.i;
  useEffect(() => { if (tab === 'verlauf') { const el = liste.current, li = el?.querySelector<HTMLElement>('[aria-current]'); if (el && li) el.scrollTo({ top: li.offsetTop - el.clientHeight / 2, behavior: 'smooth' }); } }, [hier, tab]);

  return <div className="film">
    <header className="film-kopfzeile"><LinkButton href={zurueck} variant="geist" size="klein" icon={Left}>Zum Kampf</LinkButton><h1>{kampf.name}</h1><Reihe s={F.standZu(b)} onPick={(id) => { const i = f.film.schritte.findIndex((s, k) => k >= n && s.d?.dran === id); if (i >= 0) zuSchritt(i + 1); }} size={44} /><span className="film-taten"><Button icon={live ? BeamerAus : Beamer} variant={live ? 'haupt' : 'normal'} onClick={beamer}>{live ? 'Vom Beamer nehmen' : 'Auf Beamer zeigen'}</Button>
        {kampf.data.status === 'fertig' && <ConfirmButton size="klein" variant="geist" ask="Aufzeichnung löschen?" onConfirm={() => { if (live) void setStage({ mode: 'titel' }); void loescheFilm(kampf).then(() => { location.hash = zurueck; toast('Die Aufzeichnung ist gelöscht. Der Kampf selbst bleibt erhalten.'); }); }}>Löschen</ConfirmButton>}</span></header>
    <div className="film-raum">
      <section className="film-rahmen" aria-label="Aufzeichnung"><Leinwand key={plan === kurz ? 'k' : 'l'} f={f} plan={plan} steuer={st} raum={v.raum} folgen={v.folgen} arena={v.arena} ton={v.ton} onZeit={onZeit} onEnde={() => setSt((s) => ({ ...s, ms: plan.ende, at: Date.now(), an: false }))} onStand={setN} />
        {live && <span className="film-live">auf dem Beamer</span>}</section>
      <aside className="film-seite"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'momente', label: 'Höhepunkte' }, { value: 'leistung', label: 'Wer tat was' }, { value: 'verlauf', label: 'Verlauf' }]} />
        {tab === 'momente' && (f.momente.length ? <ol className="film-momente">{f.momente.map((m) => { const I = BILD[m.art]; return <li key={m.i}><button type="button" data-art={m.art} className={n > m.i ? 'war' : ''} onClick={() => momentAb(m)}><I aria-hidden /><span><b>{m.titel}</b><small>{m.text}</small></span><em>{uhr(lang.zeit[m.i])}</em></button></li>; })}</ol> : <p className="leise">Noch ist nichts passiert, was man zweimal sehen müsste.</p>)}
        {tab === 'leistung' && <Wertung list={f.leistung} />}
        {tab === 'verlauf' && <ol className="film-verlauf" ref={liste}>{texte.map((x) => <li key={x.i} className={x.r ? 'runde' : ''}><button type="button" aria-current={x.i === hier ? 'step' : undefined} onClick={() => zuSchritt(x.i + 1)}>{x.t}</button></li>)}</ol>}
      </aside>
    </div>
    <footer className="film-pult">
      <Zeitleiste f={f} plan={plan} n={n} stab={stab} regler={regler} onZeit={(ms) => steuere({ ms })} onMoment={(m) => momentAb(m)} />
      <div className="film-tasten">
        <span className="film-lauf"><IconButton icon={Back} label="Ein Schritt zurück" onClick={() => schritt(-1)} /><button type="button" className="film-play" aria-label={st.an ? 'Anhalten' : 'Abspielen'} onClick={spiele}>{st.an ? <Pause aria-hidden /> : <Play aria-hidden />}</button><IconButton icon={Next} label="Ein Schritt vor" onClick={() => schritt(1)} /><small ref={zeit as any} className="film-uhr" /></span>
        <Segmented label="Tempo" value={String(st.tempo)} onChange={(t) => { steuere({ tempo: Number(t) }); setW({ ...w, tempo: Number(t) }); }} options={[{ value: '0.5', label: 'Zeitlupe' }, { value: '1', label: 'Normal' }, { value: '2', label: '2×' }, { value: '4', label: '4×' }]} />
        <Toggle checked={!!st.kurz} onChange={setKurz}>Nur Höhepunkte</Toggle>
        {hatKarte && <Segmented label="Ansicht" value={v.arena ? 'arena' : v.raum && canDrei() ? 'raum' : 'karte'} onChange={(x) => setW({ ...w, arena: x === 'arena', raum: x === 'raum' })} options={[{ value: 'karte', label: 'Karte' }, ...(canDrei() ? [{ value: 'raum', label: '3D' }] : []), { value: 'arena', label: 'Arena' }]} />}
        {hatKarte && !v.arena && <Toggle checked={v.folgen} onChange={(x) => setW({ ...w, folgen: x })}>Kamera folgt</Toggle>}
        <Toggle checked={v.ton} onChange={(x) => setW({ ...w, ton: x })}>Ton</Toggle>
      </div>
    </footer>
  </div>;
}

/** Both sides as curves, rounds as lines, highlights as marks. The slider on top is the control for hand and keyboard. */
function Zeitleiste({ f, plan, n, stab, regler, onZeit, onMoment }: { f: { film: F.Film; bilder: F.Bild[]; momente: F.Moment[] }; plan: F.Plan; n: number; stab: React.RefObject<HTMLDivElement | null>; regler: React.RefObject<HTMLInputElement | null>; onZeit: (ms: number) => void; onMoment: (m: F.Moment) => void }) {
  const { held, gegner, runden } = useMemo(() => {
    const k = F.kraefte(f.bilder), x = (i: number) => (i === 0 ? 0 : (plan.zeit[i - 1] / plan.ende) * 1000), weg = (s: 'held' | 'gegner') => { let d = `M0 ${100 - k[0][s] * 92}`; for (let i = 1; i < k.length; i++) d += `H${x(i).toFixed(1)}V${(100 - k[i][s] * 92).toFixed(1)}`; return `${d}H1000`; };
    return { held: weg('held'), gegner: weg('gegner'), runden: f.film.schritte.flatMap((s, i) => (s.d?.runde ? [{ r: s.d.runde, x: (plan.zeit[i] / plan.ende) * 100 }] : [])) };
  }, [f, plan]);
  return <div className="film-leiste">
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden><path d={`${gegner}V100H0Z`} className="flaeche gegner" /><path d={`${held}V100H0Z`} className="flaeche held" /><path d={gegner} className="linie gegner" /><path d={held} className="linie held" /></svg>
    {runden.map((r) => <i key={r.r + r.x} className="film-runde" style={{ left: `${r.x}%` }}><b>{r.r}</b></i>)}
    <div className="film-stab" ref={stab} aria-hidden />
    <input ref={regler} type="range" aria-label="Stelle im Kampf" aria-valuetext={`Schritt ${n} von ${f.film.schritte.length}, Runde ${f.bilder[Math.min(n, f.bilder.length - 1)].runde}`} min={0} max={Math.round(plan.ende)} step={50} defaultValue={0} onInput={(e) => onZeit(Number(e.currentTarget.value))} onPointerUp={(e) => e.currentTarget.blur()} />
    {f.momente.map((m) => { const I = BILD[m.art]; return <button key={m.i} type="button" tabIndex={-1} className="film-marke" data-art={m.art} style={{ left: `${(plan.zeit[m.i] / plan.ende) * 100}%` }} title={`${m.titel}${m.text ? `: ${m.text}` : ''}`} aria-label={`${m.titel}${m.text ? `: ${m.text}` : ''}`} onClick={() => onMoment(m)}><I aria-hidden /></button>; })}
    <div className="film-legende" aria-hidden><span className="held">Gruppe</span><span className="gegner">Gegner</span></div>
  </div>;
}
function Wertung({ list }: { list: F.Leistung[] }) {
  const max = Math.max(1, ...list.map((l) => Math.max(l.aus, l.ein))), Z = (l: F.Leistung) => [l.siege && `${l.siege} besiegt`, l.krits && `${l.krits} kritisch`, l.heil && `${l.heil} TP geheilt`].filter(Boolean).join(', ');
  const seiten: [string, F.Leistung[]][] = [['Die Gruppe', list.filter((l) => l.side !== 'gegner')], ['Die Gegner', list.filter((l) => l.side === 'gegner')]];
  return <div className="film-wertung">{seiten.map(([t, l]) => !!l.length && <section key={t}><h3>{t}</h3>{[...l].sort((a, b) => b.aus - a.aus || b.ein - a.ein).map((x) => <div key={x.id}><Medaillon entityId={x.entityId as Id} name={x.name} side={x.side as any} nr={nummer(x.name)} size={46} /><span><b>{x.name}</b>{Z(x) && <small>{Z(x)}</small>}</span>
    <span className="film-balken"><i className="aus" style={{ width: `${(x.aus / max) * 100}%` }} /><em>{x.aus} ausgeteilt</em><i className="ein" style={{ width: `${(x.ein / max) * 100}%` }} /><em>{x.ein} eingesteckt</em></span></div>)}</section>)}</div>;
}
