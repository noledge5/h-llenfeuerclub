import { faceOf } from '@/core/portrait';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import Paw from '~icons/game-icons/paw-print';
import Horn from '~icons/game-icons/magic-swirl';
import Saddle from '~icons/game-icons/horse-head';
import Pin from '~icons/lucide/map-pin';
import Plus from '~icons/lucide/plus';
import Open from '~icons/lucide/book-open';
import { useAssetUrl } from '@/core/assets';
import { useEntities } from '@/core/hooks';
import { openEntity } from '@/core/router';
import type { Begleiter, Entity } from '@/core/types';
import { Button, ConfirmButton, EntityPicker, Field, IconButton, Modal, NumberInput, Panel, Segmented, TextInput, Toggle } from '@/ui';
import { StatBlock } from '@/modules/bestiarium/StatBlock';
import { Wesenwahl } from './Gestalt';
import { BEGLEITER } from './gestaltRegeln';
import { aendereBegleiter, begleiterVon, beschwoere, beschworene, entlasse, loesche, neuerBegleiter, reite, schliesseAn, stelleAuf, trennen } from './gestaltTaten';
import type { Hero } from './teile';

type Monster = Entity<'monster'>;
// one function for good: the picker asks the database again whenever it changes
const ohneHerrin = (e: Entity<any>) => !e.data.begleiter;
export function BegleiterTafel({ hero }: { hero: Hero }) {
  const list = useLiveQuery(() => begleiterVon(hero.id), [hero.id]) ?? [], gerufen = useLiveQuery(() => beschworene(hero.id), [hero.id]) ?? 0, [dialog, setDialog] = useState<'neu' | 'ruf' | null>(null);
  return <Panel title="Begleiter" icon={Paw} className="gw-tafel">
    {list.map((e) => <Zeile key={e.id} hero={hero} e={e} />)}
    {!list.length && !gerufen && <p className="leise">Vertrauter, Reittier, Hund oder Söldner: Wer mit {hero.name} zieht, steht hier und kommt mit in den Kampf.</p>}
    {gerufen > 0 && <div className="gw-gerufen"><Horn aria-hidden /><span><b>{gerufen === 1 ? 'Ein beschworenes Wesen' : `${gerufen} beschworene Wesen`}</b> auf dem Tisch</span><Button size="klein" onClick={() => void entlasse(hero.id)}>Entlassen</Button></div>}
    <div className="reihe"><Button size="klein" icon={Plus} onClick={() => setDialog('neu')}>Begleiter</Button><Button size="klein" icon={Horn} onClick={() => setDialog('ruf')}>Beschwören</Button></div>
    {dialog === 'neu' && <Neu hero={hero} onClose={() => setDialog(null)} />}
    {dialog === 'ruf' && <Ruf hero={hero} onClose={() => setDialog(null)} />}
  </Panel>;
}
function Zeile({ hero, e }: { hero: Hero; e: Entity<'npc'> }) {
  const b = e.data.begleiter!, url = useAssetUrl(faceOf(e)), p = b.maxHp ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 0, art = BEGLEITER[b.art], [mehr, setMehr] = useState(false);
  const tp = (n: number) => void aendereBegleiter(e.id, { hp: Math.max(0, Math.min(b.maxHp, b.hp + n)) });
  return <article className={`gw-begleiter${b.hp <= 0 ? ' weg' : ''}`}>
    <button type="button" className="gw-rund" aria-expanded={mehr} aria-label={`${e.name}: mehr zeigen`} onClick={() => setMehr(!mehr)}>{url ? <img src={url} alt="" /> : <Paw aria-hidden />}</button>
    <div className="gw-wer"><b>{e.name}</b><small>{art?.name ?? 'Begleiter'}, RK {b.ac}</small>
      <span className="gw-leiste" role="meter" aria-label={`TP von ${e.name}`} aria-valuenow={b.hp} aria-valuemin={0} aria-valuemax={b.maxHp}><i style={{ width: `${p * 100}%` }} /><em>{b.hp} von {b.maxHp} TP</em></span></div>
    <span className="gw-tpknopf"><button type="button" aria-label={`${e.name}: 1 TP verlieren`} onClick={() => tp(-1)}>−</button><button type="button" aria-label={`${e.name}: 1 TP heilen`} onClick={() => tp(1)}>+</button></span>
    <span className="gw-knoepfe"><IconButton size="klein" icon={Pin} label={`${e.name} neben ${hero.name} aufstellen`} onClick={() => void stelleAuf(hero.id, e)} />{b.art === 'reittier' && <IconButton size="klein" icon={Saddle} label="Auf- oder absitzen" onClick={() => void reite(hero.id, e)} />}<IconButton size="klein" icon={Open} label={`Eintrag von ${e.name} öffnen`} onClick={() => void openEntity(e.id)} /></span>
    {mehr && <div className="gw-mehr">
      <Toggle checked={b.dabei} onChange={(v) => void aendereBegleiter(e.id, { dabei: v })}>Kommt von selbst mit in den Kampf</Toggle>
      <Toggle checked={b.nach} onChange={(v) => void aendereBegleiter(e.id, { nach: v })}>Handelt direkt nach {hero.name}</Toggle>
      <div className="reihe"><Field label="TP"><NumberInput label="TP" min={0} max={b.maxHp} value={b.hp} onChange={(v) => void aendereBegleiter(e.id, { hp: v })} /></Field><Field label="Höchst-TP"><NumberInput label="Höchst-TP des Begleiters" min={1} value={b.maxHp} onChange={(v) => void aendereBegleiter(e.id, { maxHp: v, hp: Math.min(v, b.hp) })} /></Field><Field label="RK"><NumberInput label="RK des Begleiters" min={1} value={b.ac} onChange={(v) => void aendereBegleiter(e.id, { ac: v })} /></Field></div>
      <div className="reihe"><Button size="klein" onClick={() => void trennen(e, hero.name)}>Geht eigene Wege</Button><ConfirmButton size="klein" ask={`${e.name} löschen?`} onConfirm={() => void loesche(e)}>Löschen</ConfirmButton></div>
    </div>}
  </article>;
}
function Neu({ hero, onClose }: { hero: Hero; onClose: () => void }) {
  const [art, setArt] = useState<Begleiter['art']>('vertrauter'), [m, setM] = useState<Monster | null>(null), [name, setName] = useState(''), list = useEntities('monster', {}) ?? [], A = BEGLEITER[art];
  const [wer, setWer] = useState<Entity<'npc'> | null>(null);
  const los = async () => { onClose(); if (wer) await schliesseAn(hero, wer, art); else if (m) await neuerBegleiter(hero, art, m, name); };
  return <Modal title={`Wer zieht mit ${hero.name}?`} width={1080} onClose={onClose} footer={<Button variant="haupt" size="gross" icon={Paw} disabled={!m && !wer} onClick={() => void los()}>{wer ? `${wer.name} zieht mit` : m ? `${name.trim() || m.name} zieht mit` : 'Wähle ein Wesen'}</Button>}>
    <div className="gw-kopf"><Segmented label="Art" value={art} onChange={(v) => { setArt(v); setM(null); }} options={(Object.keys(BEGLEITER) as Begleiter['art'][]).map((value) => ({ value, label: BEGLEITER[value].name }))} /><p>{A.text}</p></div>
    <div className={`gw-zwei${m && !wer ? '' : ' leer1'}`}>
      <Wesenwahl key={art} list={list} nein={(x) => (A.passt(x) ? null : 'passt nicht zur Art')} gewaehlt={wer ? undefined : m?.id} onWahl={(x) => { setM(x); setWer(null); }} fuss={<Field label="Oder jemand aus deiner Kampagne"><EntityPicker kind="npc" value={wer?.id} allowCreate={false} placeholder="Person suchen" filter={ohneHerrin} onChange={(_, e) => setWer((e as Entity<'npc'>) ?? null)} /></Field>} />
      {m && !wer && <aside className="gw-blatt" aria-label={m.name}><Field label="Rufname"><TextInput value={name} placeholder={m.name} onChange={setName} wait={0} /></Field><StatBlock monster={m} compact /></aside>}
    </div>
  </Modal>;
}
function Ruf({ hero, onClose }: { hero: Hero; onClose: () => void }) {
  const [m, setM] = useState<Monster | null>(null), [n, setN] = useState(1), list = useEntities('monster', {}) ?? [];
  return <Modal title={`${hero.name} beschwört`} width={1080} onClose={onClose} footer={<><Field label="Wie viele?"><NumberInput label="Anzahl" min={1} max={16} value={n} onChange={setN} /></Field><Button variant="haupt" size="gross" icon={Horn} disabled={!m} onClick={() => { onClose(); if (m) void beschwoere(hero, m, n); }}>{m ? `${n > 1 ? `${n} × ` : ''}${m.name} rufen` : 'Wähle ein Wesen'}</Button></>}>
    <div className="gw-kopf"><p>Die Wesen erscheinen neben {hero.name} auf der Karte und im Kampf, handeln gleich danach und verschwinden wieder, wenn du sie entlässt.</p></div>
    <div className={`gw-zwei${m ? '' : ' leer1'}`}><Wesenwahl list={list} nein={(x) => (['Tier', 'Elementar', 'Feenwesen'].includes(x.data.type) && x.data.cr <= 2 ? null : 'kein übliches Wesen für Beschwörungen')} gewaehlt={m?.id} onWahl={setM} />{m && <aside className="gw-blatt" aria-label={m.name}><StatBlock monster={m} compact /></aside>}</div>
  </Modal>;
}
