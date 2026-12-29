import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, updateEntity } from '@/core/db';
import { randomInt, roll } from '@/core/dice';
import { useEntities, useEntity } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { toast } from '@/core/store';
import { ABILITIES, conditionName, CONDITIONS, crLabel, DAMAGE_TYPES, damageName, mod, signed } from '@/core/rules';
import type { Combatant, CombatState, DamageType, Entity, Id } from '@/core/types';
import { Einstieg, Button, Chip, ConfirmButton, Drawer, Field, IconButton, Markdown, Modal, NumberInput, Segmented, Select, TextInput, Toggle } from '@/ui';
import Film from '~icons/game-icons/film-spool';
import Undo from '~icons/lucide/undo-2'; import Back from '~icons/lucide/skip-back'; import Next from '~icons/game-icons/fluffy-flame'; import Pause from '~icons/lucide/pause'; import Play from '~icons/lucide/play'; import Gear from '~icons/lucide/settings-2'; import Plus from '~icons/lucide/plus'; import Flag from '~icons/lucide/flag'; import MapI from '~icons/lucide/map';
import Shield from '~icons/game-icons/checked-shield'; import Left from '~icons/lucide/chevron-left'; import Right from '~icons/lucide/chevron-right'; import Eye from '~icons/lucide/eye'; import EyeOff from '~icons/lucide/eye-off'; import Close from '~icons/lucide/x'; import Bksp from '~icons/lucide/delete'; import Brain from '~icons/game-icons/brain'; import Target from '~icons/lucide/crosshair';
import { type Optionen, rueckgaengig, tu, type Tat, useAbgleich, useOptionen, useUndoZahl } from './aktionen';
import { GestaltWahl } from '@/modules/charaktere/Gestalt';
import { gestaltAus, wildGrenzen, WILD } from '@/modules/charaktere/gestaltRegeln';
import { creaturePicture } from '@/modules/bestiarium/muenze';
import { ausBogen, ausWerten, type Quelle, rettung, type Zeile } from './aktionswerte';
import { Ende } from './Ende';
import { useHatFilm } from './filmTaten';
import { GegnerWahl } from './GegnerWahl';
import { rat } from './klug';
import * as L from './logik';
import { Medaillon, nummer, ZustandPunkte } from './Medaillon';
import { Wurf } from './Wurf';

const uhr = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export function useTakt(on: boolean) { const [, set] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(t); }, [on]); return Date.now(); }

/** The order of the fight as a line of medallions. */
export function Reihe({ s, ziel, onPick, size = 66 }: { s: CombatState; ziel?: Id | null; onPick: (id: Id) => void; size?: number }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => { const el = box.current, li = el?.children[s.turn] as HTMLElement | undefined; if (el && li) el.scrollTo({ left: li.offsetLeft - el.clientWidth / 2 + li.clientWidth / 2, behavior: 'smooth' }); }, [s.turn, s.round, s.combatants.length]);
  return <ol className="kampf-reihe" ref={box}>{s.combatants.map((c, i) => <li key={c.id} className={i === s.turn && s.status !== 'vorbereitung' ? 'dran' : ''} aria-current={i === s.turn ? 'step' : undefined}>
    <button type="button" aria-pressed={ziel === c.id} onClick={() => onPick(c.id)} aria-label={`${c.name}, Initiative ${c.initiative ?? 'offen'}, ${c.hp} von ${c.maxHp} TP${c.dead ? ', besiegt' : c.fled ? ', geflohen' : ''}`}>
      <em>{c.initiative ?? '?'}</em><Medaillon entityId={c.entityId} zustaende={c.conditions} bild={c.gestalt?.image} art={c.gestalt?.name} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} dead={c.dead} hidden={c.hidden} boss={c.boss} nr={nummer(c.name)} size={i === s.turn ? size * 1.36 : size} /><ZustandPunkte c={c} />
      <b>{c.name}</b><small>{c.fled ? 'geflohen' : c.dead ? 'besiegt' : `${c.hp} TP${c.tempHp ? ` +${c.tempHp}` : ''}`}</small></button></li>)}</ol>;
}

export function Platz({ kampf }: { kampf: Entity<'combat'> }) {
  const id = kampf.id, s = kampf.data;
  useAbgleich(kampf);
  const [opt, setOpt] = useOptionen();
  const [zielId, setZiel] = useState<Id | null>(null), [blick, setBlick] = useState<Id | null>(null), [zeile, setZeile] = useState<{ z: Zeile; n: number } | null>(null);
  const [hints, setHints] = useState<L.Hinweis[]>([]), [dialog, setDialog] = useState<null | 'optionen' | 'dazu' | 'ende'>(null), [modus, setModus] = useState<'schaden' | 'heilen' | 'temp'>('schaden');
  const film = useHatFilm(kampf), undo = useUndoZahl(id), jetzt = useTakt(s.status === 'laeuft');
  const pad = useRef<HTMLInputElement>(null);
  const akt = L.aktiv(s), da = L.finde(s, blick) ?? akt, ziel = L.finde(s, zielId);
  const naechste = s.combatants.find((c, i) => i > s.turn && L.lebt(c)) ?? s.combatants.find(L.lebt);
  const zeige = (h: L.Hinweis[]) => setHints((x) => [...x.filter((o) => o.art !== 'zustand' && !h.some((n) => n.id === o.id && n.art === o.art)), ...h.filter((n) => (n.art !== 'konzentration' || opt.konzentration) && (n.art !== 'moral' || opt.moral))].slice(-4));
  const mache = async (t: Tat, o?: { undo?: boolean }) => { const r = await tu(id, t, o); if (r?.hints.length) zeige(r.hints); return r; };
  const weiter = () => { setZeile(null); setBlick(null); if (naechste && ziel && !L.verfeindet(naechste, ziel)) setZiel(null); void mache((x) => L.naechster(x, Date.now(), { dauern: opt.dauern, wellen: opt.wellen })); };
  const zurueck = () => void rueckgaengig(id).then((ok) => { setZeile(null); setHints([]); toast(ok ? 'Letzter Schritt zurückgenommen.' : 'Nichts mehr zum Zurücknehmen.'); });
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialog || (e.target as HTMLElement).closest('input, textarea, select, [role=dialog]')) return;
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); weiter(); }
      if (k === 'd' || k === 'h') { e.preventDefault(); setModus(k === 'd' ? 'schaden' : 'heilen'); if (!ziel && akt) setZiel(akt.id); setTimeout(() => pad.current?.focus(), 30); }
      if (k === 'u') { e.preventDefault(); zurueck(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  const stand = L.entschieden(s), zug = L.zugzeit(s, jetzt), knapp = opt.zugzeit > 0 && zug > opt.zugzeit * 1000;
  if (!akt || !da) return <div className="kampf-leer"><Button variant="haupt" icon={Plus} onClick={() => setDialog('dazu')}>Kämpfende hinzufügen</Button>{dialog === 'dazu' && <Dazu kampf={kampf} onClose={() => setDialog(null)} />}</div>;
  return <div className={`kampf${s.status === 'pause' ? ' pausiert' : ''}`}>
    <header className="kampf-band">
      <div className="kampf-runde"><small>Runde</small><b>{s.round}</b>{s.timeLimit ? <span>von {s.timeLimit}</span> : null}<time className={knapp ? 'knapp' : ''}>{uhr(zug)}</time></div>
      <Reihe s={s} ziel={zielId} onPick={(x) => setZiel(x === zielId ? null : x)} />
      <div className="kampf-werkzeug"><IconButton icon={s.status === 'pause' ? Play : Pause} label={s.status === 'pause' ? 'Fortsetzen' : 'Pause'} onClick={() => void mache((x) => (x.status === 'pause' ? L.fortsetze(x) : L.pausiere(x)), { undo: false })} /><IconButton icon={Plus} label="Hinzufügen" onClick={() => setDialog('dazu')} />{film && <IconButton icon={Film} label="Noch einmal ansehen, ab dieser Runde" onClick={() => { location.hash = `#/m/kampf/${id}?film=1&runde=${s.round}`; }} />}<IconButton icon={Gear} label="Vorschläge einstellen" onClick={() => setDialog('optionen')} />{s.mapId && <a className="knopf geist nur-icon" href={moduleHref('spieltisch', s.mapId)} aria-label="Karte öffnen" title="Karte öffnen"><MapI aria-hidden /></a>}</div>
    </header>
    <div className="kampf-feld">
      <Kreatur key={da.id} id={id} s={s} c={da} opt={opt} fremd={da.id !== akt.id} zeile={zeile?.z} onBack={() => setBlick(null)} mache={mache} onZeile={(z) => setZeile({ z, n: Date.now() })} onZiel={setZiel}>
        <Einstieg id="kampf" schritte={['Eine Aktion anklicken, meist einen Angriff', 'Auswählen, wen es treffen soll, und würfeln', 'Unten auf „Weiter“, dann ist die nächste Figur dran']} />
        {stand && <div className="kampf-hinweis gross"><b>{stand === 'sieg' ? 'Kein Gegner steht mehr.' : 'Alle Heldinnen und Helden sind am Boden.'}</b><Button variant="haupt" icon={Flag} onClick={() => setDialog('ende')}>Kampf beenden</Button></div>}
        {L.ohneHalt(s).map((c) => <div key={`halt${c.id}`} className="kampf-hinweis"><b>Niemand konzentriert sich mehr auf die Verwandlung von {c.name}.</b><Button size="klein" onClick={() => void mache((x) => L.verwandleZurueck(x, c.id))}>Zurückverwandeln</Button><Button size="klein" onClick={() => void mache((x) => L.loeseHalt(x, c.id))}>Bleibt so</Button></div>)}
        {hints.map((h) => <Hinweis key={h.art + h.id} h={h} s={s} mache={mache} onClose={() => setHints((x) => x.filter((o) => o !== h))} />)}
        {zeile && <Wurf key={zeile.n} id={id} s={s} von={da} z={zeile.z} zielId={ziel && ziel.id !== da.id ? ziel.id : null} opt={opt} onZiel={(x) => setZiel(x || null)} onDone={() => setZeile(null)} onHints={zeige} />}
      </Kreatur>
      <aside className="kampf-rechts">
        {ziel ? <ZielFeld key={ziel.id} s={s} c={ziel} akt={akt} modus={modus} setModus={setModus} pad={pad} mache={mache} onClose={() => setZiel(null)} onBlick={() => { setZeile(null); setBlick(ziel.id === akt.id ? null : ziel.id); }} /> : <div className="kampf-ohne"><Target aria-hidden /><p>Tippe oben eine Figur an. Dann gibst du ihr Schaden, Heilung oder Zustände.</p></div>}
        <Protokoll s={s} />
      </aside>
    </div>
    <footer className="kampf-fuss">
      <IconButton icon={Undo} label={`Rückgängig (${undo})`} disabled={!undo} onClick={zurueck} /><IconButton icon={Back} label="Einen Zug zurück" onClick={() => void mache((x) => L.voriger(x))} />
      <Button variant="geist" icon={Flag} onClick={() => setDialog('ende')}>Beenden</Button>
      <Button variant="haupt" size="gross" icon={Next} className="kampf-weiter" onClick={weiter}><span>Weiter<small>{naechste ? `Nächster Zug: ${naechste.name}` : ''}</small></span></Button>
    </footer>
    {dialog === 'dazu' && <Dazu kampf={kampf} onClose={() => setDialog(null)} />}
    {dialog === 'ende' && <Ende kampf={kampf} onClose={() => setDialog(null)} />}
    {dialog === 'optionen' && <Vorschlaege opt={opt} set={setOpt} onClose={() => setDialog(null)} />}
  </div>;
}

// ---------------------------------------------------------------- creature in the centre
const GRUPPE: Record<Quelle, string> = { aktion: 'Aktionen', bonus: 'Bonusaktionen', reaktion: 'Reaktionen', legendaer: 'Legendäre Aktionen' };
function Kreatur({ s, c, opt, fremd, zeile, onBack, mache, onZeile, onZiel, children }: { id: Id; s: CombatState; c: Combatant; opt: Optionen; fremd: boolean; zeile?: Zeile; onBack: () => void; mache: (t: Tat, o?: { undo?: boolean }) => Promise<any>; onZeile: (z: Zeile) => void; onZiel: (id: Id) => void; children: React.ReactNode }) {
  const e = useEntity(c.entityId), held = e?.kind === 'character';
  // an npc fights with the values of its statblock
  const block = useEntity(e?.kind === 'npc' ? e.data.statblockId : null);
  const d: any = block?.data ?? e?.data ?? {};
  const bogen = useLiveQuery(async () => { if (!held) return null; const g = async (ids: (Id | null | undefined)[]) => (await db.entities.bulkGet(ids.filter(Boolean) as Id[])).filter(Boolean) as Entity<any>[]; return { items: await g(d.inventory?.map((i: any) => i.itemId) ?? []), spells: await g(d.spells?.map((i: any) => i.spellId) ?? []) }; }, [held, e?.updatedAt]);
  const g = c.gestalt, zeilen = g ? ausWerten(g.block) : held ? (bogen ? ausBogen(e, bogen.items, bogen.spells) : []) : ausWerten(d);
  const tipp = opt.klug && !held && c.side !== 'held' ? rat(s, c, g ? g.block as any : d) : null;
  const u = c.used ?? {}, speed = c.speed ?? 9;
  const merkmale = [...(g?.block.traits ?? []), ...(held ? d.features ?? [] : g ? [] : d.traits ?? [])];
  const los = (z: Zeile) => {
    if (z.a.attack || z.a.damage?.length || z.a.save) onZeile(z);
    else void mache((x) => { const t = L.notiere(x, `${c.name}: ${z.a.name}.`, 'aktion'); return z.quelle === 'legendaer' ? L.legendaer(t, c.id, (c.used?.legendaer ?? 0) + (z.cost ?? 1)) : /mehrfachangriff/i.test(z.a.name) ? t : L.verbrauche(t, c.id, z.quelle, true); });
  };
  return <section className={`kampf-kreatur ks-${c.side}`}>
    {fremd && <div className="kampf-fremd"><span>Du siehst {c.name}. Am Zug ist {L.aktiv(s)?.name}.</span><Button size="klein" onClick={onBack}>Zurück zum Zug</Button></div>}
    <div className="kampf-held">
      <Medaillon entityId={c.entityId} zustaende={c.conditions} bild={c.gestalt?.image} art={c.gestalt?.name} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} dead={c.dead} boss={c.boss} hidden={c.hidden} size={172} />
      <div className="kampf-kopf"><small>{held ? `${(d.classes ?? []).map((k: any) => `${k.name} ${k.level}`).join(', ') || 'Charakter'}${d.player ? `, gespielt von ${d.player}` : ''}` : `${d.type ?? 'Gegner'}${c.cr != null ? `, HG ${crLabel(c.cr)}` : ''}`}</small><h2>{c.name}</h2>
        <div className="kampf-werte"><span className="kampf-tp"><b>{c.hp}</b> von {c.maxHp} TP{c.tempHp ? ` und ${c.tempHp} temporär` : ''}</span><span className="kampf-rk"><Shield aria-hidden /><b>{c.ac}</b></span></div>
        <div className="kampf-vorrat">{(['aktion', 'bonus', 'reaktion'] as const).map((k) => <button type="button" key={k} aria-pressed={!!u[k]} onClick={() => void mache((x) => L.verbrauche(x, c.id, k), { undo: false })}><i aria-hidden />{k === 'aktion' ? 'Aktion' : k === 'bonus' ? 'Bonus' : 'Reaktion'}</button>)}
          <span className="kampf-weg"><button type="button" aria-label="1,5 m weniger gegangen" onClick={() => void mache((x) => L.bewege(x, c.id, (u.bewegung ?? 0) - 1.5), { undo: false })}>−</button><span>{String(Math.max(0, speed - (u.bewegung ?? 0))).replace('.', ',')} m übrig</span><button type="button" aria-label="1,5 m gegangen" onClick={() => void mache((x) => L.bewege(x, c.id, Math.min(speed * 2, (u.bewegung ?? 0) + 1.5)), { undo: false })}>+</button></span>
          {!!c.legendary && <span className="kampf-legende" role="group" aria-label="Legendäre Aktionen">{Array.from({ length: c.legendary }, (_, i) => <button type="button" key={i} aria-pressed={i < (u.legendaer ?? 0)} aria-label={`Legendäre Aktion ${i + 1}`} onClick={() => void mache((x) => L.legendaer(x, c.id, i < (u.legendaer ?? 0) ? i : i + 1), { undo: false })} />)}</span>}</div>
        {g && <div className="kampf-gestalt"><b>Als {g.name}</b><span>{g.ueber !== undefined ? 'Gestalt aufgebraucht' : g.tp === 'tausch' ? `darunter ${g.eigen.hp} von ${g.eigen.maxHp} eigenen TP` : g.tp === 'puffer' ? 'bis die temporären TP weg sind' : 'eigene TP zählen weiter'}</span><Button size="klein" onClick={() => void mache((x) => L.verwandleZurueck(x, c.id))}>Zurück</Button></div>}
        {(!!c.conditions.length || c.concentration) && <div className="reihe">{c.conditions.map((z) => <Chip key={z.id} color={CONDITIONS.find((x) => x.id === z.id)?.color} title={CONDITIONS.find((x) => x.id === z.id)?.short}>{conditionName(z.id)}{z.rounds ? `, ${z.rounds} R` : ''}</Chip>)}{c.concentration && <Chip color="var(--arkan)">Konzentration: {c.concentration}</Chip>}</div>}</div>
    </div>
    {L.amBoden(c) && <Todeskampf c={c} mache={mache} />}
    {tipp && !zeile && <div className="kampf-rat"><Brain aria-hidden /><p><b>{tipp.text}</b> {tipp.grund}</p>{tipp.aktion && <Button size="klein" onClick={() => { if (tipp.zielId) onZiel(tipp.zielId); const z = zeilen.find((x) => x.a.name === tipp.aktion); if (z) onZeile(z); }}>So machen</Button>}</div>}
    {children}
    {(Object.keys(GRUPPE) as Quelle[]).map((g) => { const list = zeilen.filter((z) => z.quelle === g); return !!list.length && <div key={g} className="kampf-gruppe"><h4>{GRUPPE[g]}</h4><div className="kampf-aktionen">{list.map((z, i) => <button type="button" key={z.a.name + i} aria-pressed={zeile === z} onClick={() => los(z)}>
      <b>{z.a.name}</b><span>{[z.a.attack && signed(z.a.attack.bonus), z.a.save && `SG ${z.a.save.dc} ${ABILITIES.find((x) => x.id === z.a.save!.ability)?.short}`, z.a.damage?.map((x) => `${x.dice.replace(/d/g, 'W')} ${damageName(x.type)}`).join(' + '), z.a.recharge && `lädt auf ${z.a.recharge}`].filter(Boolean).join(', ') || z.a.text.replace(/[*_]/g, '').slice(0, 110)}</span></button>)}</div></div>; })}
    {!held && !g && d.abilities && <div className="kampf-attribute">{ABILITIES.map((a) => <button type="button" key={a.id} title={`${a.name}: Rettungswurf`} onClick={() => { const b = rettung(block ?? e, c, a.id); roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${c.name}: Rettungswurf ${a.name}`, by: c.name, secret: c.hidden }); }}><small>{a.short}</small><b>{signed(mod(d.abilities[a.id]))}</b><span>RW {signed(rettung(block ?? e, c, a.id))}</span></button>)}</div>}
    {!!merkmale.length && <div className="kampf-gruppe"><h4>Merkmale</h4>{merkmale.slice(0, 12).map((t: any, i: number) => <details key={i} className="kampf-merkmal"><summary>{t.name}</summary><Markdown text={t.text} /></details>)}</div>}
    {(s.goal || s.flee || !!s.hazards?.length) && <div className="kampf-gruppe kampf-plan">{s.goal && <p><b>Ziel:</b> {s.goal}</p>}{!!s.hazards?.length && <p><b>Gefahren:</b> {s.hazards.join(/[.!?]$/.test(s.hazards[0]) ? ' ' : ', ')}</p>}{s.flee && <p><b>Flucht:</b> {s.flee}</p>}</div>}
  </section>;
}
function Todeskampf({ c, mache }: { c: Combatant; mache: (t: Tat) => Promise<any> }) {
  const d = c.deathSaves ?? { success: 0, fail: 0 };
  return <div className="kampf-tod"><b>{c.stable ? 'Stabil, aber bewusstlos' : 'Rettungswurf gegen den Tod'}</b><span className="kampf-tod-punkte" aria-label={`${d.success} Erfolge, ${d.fail} Fehlschläge`}>{[0, 1, 2].map((i) => <i key={i} className={i < d.success ? 'gut' : ''} />)}<u />{[0, 1, 2].map((i) => <i key={i} className={i < d.fail ? 'schlecht' : ''} />)}</span>
    {!c.stable && <div className="reihe"><Button onClick={() => { const r = roll('1d20', { label: `${c.name}: Rettungswurf gegen den Tod`, by: c.name, characterId: c.entityId ?? undefined }); void mache((x) => L.todeswurf(x, c.id, r.total)); }}>Würfeln</Button><Button onClick={() => void mache((x) => L.todeswurf(x, c.id, 10))}>Erfolg</Button><Button onClick={() => void mache((x) => L.todeswurf(x, c.id, 5))}>Fehlschlag</Button><Button variant="geist" onClick={() => void mache((x) => L.stabilisiere(x, c.id))}>Stabilisieren</Button></div>}</div>;
}
function Hinweis({ h, s, mache, onClose }: { h: L.Hinweis; s: CombatState; mache: (t: Tat) => Promise<any>; onClose: () => void }) {
  const c = L.finde(s, h.id);
  const e = useEntity(c?.entityId);
  useEffect(() => { if (h.art !== 'zustand' && h.art !== 'immun') return; const t = setTimeout(onClose, 7000); return () => clearTimeout(t); }, [h]);
  const m = c ? L.moral(s, c) : null;
  const weg = (t?: Tat) => { if (t) void mache(t); onClose(); };
  return <div className="kampf-hinweis"><b>{h.text}</b>
    {h.art === 'konzentration' && h.sg && c && <><Button size="klein" onClick={() => { const b = rettung(e, c, 'con'), r = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${c.name}: Konzentration, SG ${h.sg}`, by: c.name }); toast(r.total >= h.sg! ? `${r.total}: Konzentration gehalten.` : `${r.total}: Konzentration verloren.`); weg(r.total >= h.sg! ? undefined : (x) => L.setzeKonzentration(x, c.id, null)); }}>Würfeln</Button><Button size="klein" onClick={() => weg()}>Gehalten</Button><Button size="klein" onClick={() => weg((x) => L.setzeKonzentration(x, c.id, null))}>Verloren</Button></>}
    {h.art === 'moral' && c && m && <><span>Moral {m.wert} von 100{m.gruende.length ? ` (${m.gruende.join(', ')})` : ''}</span><Button size="klein" onClick={() => { const w = randomInt(1, 100); toast(w <= m.wert ? `${w}: ${c.name} hält stand.` : `${w}: ${c.name} flieht.`); weg(w <= m.wert ? undefined : (x) => L.fliehe(x, c.id)); }}>Prüfen</Button><Button size="klein" onClick={() => weg((x) => L.fliehe(x, c.id))}>Flieht</Button></>}
    {h.art === 'gestalt' && c?.gestalt && <><Button size="klein" onClick={() => weg((x) => L.verwandleZurueck(x, c.id))}>Zurückverwandeln</Button><Button size="klein" onClick={() => weg()}>Bleibt so</Button></>}
    {h.art === 'welle' && s.reserve?.some((w) => String(w.wave) === h.id) && <Button size="klein" onClick={() => weg((x) => L.welleDazu(x, Number(h.id)))}>Jetzt dazu</Button>}
    <IconButton size="klein" icon={Close} label="Hinweis schließen" onClick={onClose} /></div>;
}

// ---------------------------------------------------------------- target: damage, healing, conditions
function ZielFeld({ s, c, akt, modus, setModus, pad, mache, onClose, onBlick }: { s: CombatState; c: Combatant; akt: Combatant; modus: 'schaden' | 'heilen' | 'temp'; setModus: (m: 'schaden' | 'heilen' | 'temp') => void; pad: React.RefObject<HTMLInputElement | null>; mache: (t: Tat, o?: { undo?: boolean }) => Promise<any>; onClose: () => void; onBlick: () => void }) {
  const [zahl, setZahl] = useState(''), [typ, setTyp] = useState<DamageType | ''>(''), [tab, setTab] = useState<'pad' | 'zustand' | 'mehr'>('pad'), [dauer, setDauer] = useState(''), [form, setForm] = useState(false), eintrag = useEntity(c.entityId);
  const n = Number(zahl) || 0, i = s.combatants.findIndex((x) => x.id === c.id);
  const von = akt.id !== c.id ? akt : undefined;
  const v = L.vorschau(c, [{ betrag: n, typ: typ || undefined }]);
  const ab = (halb?: boolean) => { if (!n) return; void mache((x) => (modus === 'heilen' ? L.heile(x, c.id, n) : modus === 'temp' ? L.tempTp(x, c.id, n) : L.schaden(x, c.id, [{ betrag: n, typ: typ || undefined }], { von: von && L.verfeindet(von, c) ? von.name : undefined, vonId: von?.id, halb }))); setZahl(''); pad.current?.blur(); };
  return <section className={`kampf-ziel ks-${c.side}`} aria-label={`Ziel ${c.name}`}>
    <header><Medaillon entityId={c.entityId} zustaende={c.conditions} bild={c.gestalt?.image} art={c.gestalt?.name} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} dead={c.dead} size={58} /><div><b>{c.name}</b><small>{c.hp} von {c.maxHp} TP, RK {c.ac}</small></div><IconButton icon={Close} label="Auswahl aufheben" onClick={onClose} /></header>
    <Segmented label="Bereich" value={tab} onChange={setTab} options={[{ value: 'pad', label: 'TP' }, { value: 'zustand', label: 'Zustände' }, { value: 'mehr', label: 'Mehr' }]} />
    {tab === 'pad' && <>
      <div className="kampf-modusleiste">{(['schaden', 'heilen', 'temp'] as const).map((m) => <button type="button" key={m} data-m={m} aria-pressed={modus === m} onClick={() => setModus(m)}>{m === 'schaden' ? 'Schaden' : m === 'heilen' ? 'Heilen' : 'Temporär'}</button>)}</div>
      <input ref={pad} className="eingabe kampf-anzeige" inputMode="none" aria-label="Wert" placeholder="0" value={zahl} onChange={(e) => setZahl(e.target.value.replace(/\D/g, '').slice(0, 4))} onKeyDown={(e) => { if (e.key === 'Enter') ab(); if (e.key === 'Escape') pad.current?.blur(); }} />
      <div className="kampf-tasten">{['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => <button type="button" key={k} onClick={() => setZahl((z) => (z + k).slice(0, 4))}>{k}</button>)}<button type="button" aria-label="Löschen" onClick={() => setZahl((z) => z.slice(0, -1))}><Bksp aria-hidden /></button><button type="button" onClick={() => setZahl((z) => (z ? `${z}0`.slice(0, 4) : ''))}>0</button><button type="button" onClick={() => setZahl(String(n + 5))}>+5</button></div>
      <div className="reihe kampf-ab"><Button variant={modus === 'schaden' ? 'gefahr' : 'haupt'} className={`m-${modus}`} disabled={!n} onClick={() => ab()}>{modus === 'schaden' ? `${n ? v.betrag : ''} Schaden${v.notiz.length ? ` (${v.notiz.join(', ')})` : ''}` : modus === 'heilen' ? `${n || ''} TP heilen` : `${n || ''} temporäre TP`}</Button>{modus === 'schaden' && <Button disabled={!n} onClick={() => ab(true)}>Halb</Button>}</div>
      {modus === 'schaden' && <Select label="Schadensart" empty="Schadensart egal" value={typ} onChange={setTyp} options={DAMAGE_TYPES.map((t) => ({ value: t.id, label: t.name }))} />}</>}
    {tab === 'zustand' && <><Select label="Dauer" value={dauer} onChange={setDauer} options={[{ value: '', label: 'Bis du ihn löschst' }, ...[1, 2, 3, 5, 10].map((x) => ({ value: String(x), label: `${x} ${x === 1 ? 'Runde' : 'Runden'}` }))]} />
      <div className="kampf-zustaende">{CONDITIONS.map((z) => { const an = c.conditions.find((x) => x.id === z.id); return <button type="button" key={z.id} aria-pressed={!!an} style={{ '--m': z.color } as React.CSSProperties} onClick={() => void mache((x) => (an ? L.entferneZustand(x, c.id, z.id) : L.setzeZustand(x, c.id, z.id, dauer ? Number(dauer) : null, akt.name)))}><b>{z.name}{an?.rounds ? `, noch ${an.rounds}` : ''}</b><small>{z.short}</small></button>; })}</div>
      <Field label="Konzentriert sich auf"><TextInput value={c.concentration ?? ''} placeholder="Zauber" onChange={(t) => void mache((x) => L.setzeKonzentration(x, c.id, t.trim() || null))} /></Field></>}
    {tab === 'mehr' && <div className="stapel">
      <div className="kampf-werteformular"><Field label="Initiative"><NumberInput label="Initiative" value={c.initiative} onChange={(x) => void mache((q) => L.setzeInitiative(q, c.id, x))} plain /></Field><Field label="RK"><NumberInput label="RK" value={c.ac} onChange={(x) => void mache((q) => L.setzeWerte(q, c.id, { ac: x, acHand: true }))} plain /></Field><Field label="TP"><NumberInput label="TP" value={c.hp} min={0} onChange={(x) => void mache((q) => L.setzeWerte(q, c.id, { hp: x, dead: x > 0 ? false : c.dead }))} plain /></Field><Field label="Maximum"><NumberInput label="Maximale TP" value={c.maxHp} min={1} onChange={(x) => void mache((q) => L.setzeWerte(q, c.id, { maxHp: x }))} plain /></Field></div>
      <Field label="Name"><TextInput value={c.name} onChange={(x) => void mache((q) => L.setzeWerte(q, c.id, { name: x }))} /></Field>
      <div className="reihe"><Button size="klein" icon={Left} disabled={i <= 0} onClick={() => void mache((x) => L.verschiebe(x, c.id, i - 1))}>Früher</Button><Button size="klein" icon={Right} disabled={i >= s.combatants.length - 1} onClick={() => void mache((x) => L.verschiebe(x, c.id, i + 1))}>Später</Button><Button size="klein" disabled={c.id === akt.id} onClick={() => void mache((x) => L.springeZu(x, c.id))}>Ist jetzt dran</Button></div>
      <div className="reihe"><Button size="klein" onClick={onBlick}>Werte ansehen</Button>{c.side !== 'held' && <Button size="klein" icon={c.hidden ? Eye : EyeOff} onClick={() => void mache((x) => L.setzeWerte(x, c.id, { hidden: !c.hidden }))}>{c.hidden ? 'Aufdecken' : 'Verstecken'}</Button>}{L.lebt(c) ? <Button size="klein" onClick={() => void mache((x) => L.fliehe(x, c.id))}>Flieht</Button> : <Button size="klein" onClick={() => void mache((x) => L.heile(x, c.id, 1))}>Zurückholen</Button>}</div>
      <div className="reihe">{c.gestalt ? <Button size="klein" onClick={() => void mache((x) => L.verwandleZurueck(x, c.id))}>Zurückverwandeln</Button> : !c.dead && <Button size="klein" onClick={() => setForm(true)}>Verwandeln</Button>}</div>
      {form && <GestaltWahl name={c.name} hero={eintrag?.kind === 'character' ? eintrag as Entity<'character'> : undefined} stufe={eintrag?.kind === 'character' ? eintrag.data.derived?.level ?? 1 : Math.max(0.125, c.cr ?? 1)} halter={s.combatants.filter(L.lebt).map((x) => ({ id: x.id, name: x.name }))} onClose={() => setForm(false)} onWahl={async (m, w) => {
        const held = eintrag?.kind === 'character' ? eintrag as Entity<'character'> : null, g = gestaltAus(m, { art: w.art, edition: held?.data.rules === '2014' ? '2014' : '2024', auto: w.auto, bild: await creaturePicture(m), vonId: w.vonId, kostet: w.kostet, temp: held && w.art === 'wild' ? wildGrenzen(held.data)?.temp : undefined });
        if (held && w.kostet) await updateEntity<'character'>(held.id, (e) => { e.data.resources = e.data.resources.map((r) => (r.id === WILD ? { ...r, used: Math.min(r.max, r.used + 1) } : r)); });
        await mache((x) => L.verwandle(x, c.id, g, w.vonId ? { id: w.vonId, zauber: 'Verwandlung' } : undefined));
      }} />}
      <div className="reihe">{!c.dead && <ConfirmButton size="klein" onConfirm={() => void mache((x) => L.besiege(x, c.id))}>Besiegt</ConfirmButton>}<ConfirmButton size="klein" onConfirm={() => { onClose(); void mache((x) => L.entferne(x, c.id)); }}>Aus dem Kampf nehmen</ConfirmButton></div></div>}
    {tab === 'pad' && <Button variant="geist" size="klein" onClick={onBlick}>Werte und Reaktionen ansehen</Button>}
  </section>;
}
function Protokoll({ s }: { s: CombatState }) { return <section className="kampf-log" aria-label="Kampflog"><h4>Verlauf</h4><ol>{s.log.slice(-60).reverse().map((l) => <li key={l.id} data-t={l.type}>{l.text}</li>)}</ol></section>; }

// ---------------------------------------------------------------- dialogs
function Vorschlaege({ opt, set, onClose }: { opt: Optionen; set: (p: Partial<Optionen>) => void; onClose: () => void }) {
  const T: [keyof Optionen, string][] = [['aufnehmen', 'Kämpfe aufzeichnen, damit ihr sie noch einmal ansehen könnt'], ['treffer', 'Treffer oder daneben vorschlagen (Wurf gegen RK)'], ['schadenDirekt', 'Nach einem Treffer gleich Schaden würfeln'], ['vorteil', 'Vorteil und Nachteil aus Zuständen'], ['konzentration', 'An Konzentration erinnern'], ['dauern', 'Zustände laufen nach ihren Runden ab'], ['wellen', 'Wellen kommen von selbst dazu'], ['moral', 'Moral der Gegner prüfen'], ['klug', 'Rat: Was tut der Gegner?'], ['gruppen', 'Gleiche Gegner teilen sich die Initiative']];
  return <Modal title="Vorschläge" onClose={onClose}><div className="stapel"><p>Die App schlägt nur vor. Was dich stört, schaltest du ab.</p>{T.map(([k, t]) => <Toggle key={k} checked={!!opt[k]} onChange={(v) => set({ [k]: v })}>{t}</Toggle>)}
    <Field label="Zeit je Zug in Sekunden" hint="0 heißt ohne Grenze. Danach wird die Uhr rot."><NumberInput label="Zeit je Zug" value={opt.zugzeit} min={0} step={15} onChange={(v) => set({ zugzeit: v })} /></Field><p className="leise">Tasten: N weiter, D Schaden, H heilen, U rückgängig.</p></div></Modal>;
}
export function Dazu({ kampf, onClose }: { kampf: Entity<'combat'>; onClose: () => void }) {
  const s = kampf.data;
  const leute = (useEntities(['character', 'npc'], { deps: [] }) ?? []).filter((e) => !s.combatants.some((c) => c.entityId === e.id));
  const [verbuendet, setV] = useState(false);
  const rein = (list: Combatant[], text: string) => { void tu(kampf.id, (x) => ({ ...L.dazu(x, L.nummeriere(list, x.combatants)) })); toast(`${text} ist dabei.`, { tone: 'gut' }); };
  const ini = (dex: number) => roll(`1d20${dex < 0 ? dex : `+${dex}`}`, { silent: true }).total;
  const person = async (e: Entity<any>) => { if (e.kind === 'character') { const c = L.ausCharakter(e); rein([{ ...c, initiative: ini(c.dex ?? 0) }], e.name); return; } const b = e.data.statblockId ? await db.entities.get(e.data.statblockId) : undefined;
    if (e.data.begleiter) { const held = s.combatants.find((x) => x.entityId === e.data.begleiter.von), k = L.ausBegleiter(e, (b?.data ?? {}) as any, held); rein([{ ...k, initiative: k.initiative ?? ini(k.dex ?? 0) }], e.name); return; }
    const c = L.ausStatblock({ id: e.id, name: e.name, kind: 'npc', data: b?.data ?? {} }, { side: 'verbuendet' }); rein([{ ...c, initiative: ini(c.dex ?? 0) }], e.name); };
  return <Drawer title="In den Kampf holen" onClose={onClose}><div className="stapel">
    {!!s.reserve?.length && s.reserve.map((w) => <Button key={w.wave} variant="haupt" onClick={() => void tu(kampf.id, (x) => L.welleDazu(x, w.wave))}>Welle {w.wave} jetzt: {L.zusammengefasst(w.combatants)}</Button>)}
    {!!leute.length && <><h4>Personen</h4><div className="reihe">{leute.slice(0, 24).map((e) => <Button key={e.id} size="klein" icon={Plus} onClick={() => void person(e)}>{e.name}</Button>)}</div></>}
    <Toggle checked={verbuendet} onChange={setV}>Kämpft auf der Seite der Gruppe</Toggle>
    <GegnerWahl onAdd={(m) => { const c = L.ausStatblock(m, verbuendet ? { side: 'verbuendet' } : {}); rein([{ ...c, initiative: ini(c.dex ?? 0) }], m.name); }} /></div></Drawer>;
}
