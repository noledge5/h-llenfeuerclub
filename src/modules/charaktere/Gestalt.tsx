import { faceOf } from '@/core/portrait';
import { useMemo, useState } from 'react';
import Paw from '~icons/game-icons/paw-print';
import Back from '~icons/lucide/undo-2';
import Star from '~icons/lucide/star';
import { useAssetUrl } from '@/core/assets';
import { useCampaign, useEntities, useSetting } from '@/core/hooks';
import { crLabel } from '@/core/rules';
import type { Entity, Gestalt, Id } from '@/core/types';
import { Button, Chip, EmptyState, Modal, SearchInput, Segmented, Select, Toggle } from '@/ui';
import { lightOf, pictureOf } from '@/modules/bestiarium/lib';
import { StatBlock } from '@/modules/bestiarium/StatBlock';
import { wegText, wildFrei, wildGrenzen, wildNein, zauberNein } from './gestaltRegeln';
import { GESTALT_OPTIONEN, type GestaltOptionen, type Wahl, werdeWieder, werdeZu } from './gestaltTaten';
import { edition, totalLevel } from './regeln';
import { change, type Hero } from './teile';
import './gestalt.css';

type Monster = Entity<'monster'>;
export function Wesenbild({ m, size = 64 }: { m: Pick<Monster, 'id' | 'name' | 'data' | 'image'>; size?: number }) {
  const url = useAssetUrl(faceOf(m)), I = pictureOf(m as Monster);
  return <span className="gw-bild" style={{ '--licht': lightOf(m.data), width: size, height: size } as any}>{url ? <img src={url} alt="" /> : <I aria-hidden />}</span>;
}
/** Search and pick one creature. `nein` greys out what the rules forbid and says why. */
export function Wesenwahl({ list, nein, gewaehlt, onWahl, stern, fuss }: { list: Monster[]; nein: (m: Monster) => string | null; gewaehlt?: Id; onWahl: (m: Monster) => void; stern?: { ids: Id[]; um: (id: Id) => void }; fuss?: React.ReactNode }) {
  const [q, setQ] = useState(''), [alle, setAlle] = useState(false);
  const zeige = useMemo(() => {
    const s = q.trim().toLowerCase(), fav = new Set(stern?.ids);
    return list.map((m) => ({ m, no: nein(m), f: fav.has(m.id) })).filter((x) => (alle || !x.no) && (!s || x.m.name.toLowerCase().includes(s))).sort((a, b) => Number(b.f) - Number(a.f) || Number(!!a.no) - Number(!!b.no) || b.m.data.cr - a.m.data.cr || a.m.name.localeCompare(b.m.name, 'de'));
  }, [list, q, alle, stern?.ids, nein]);
  return <div className="gw-wahl">
    <div className="gw-suche"><SearchInput value={q} onChange={setQ} placeholder="Wolf, Adler, Bär …" /><Toggle checked={alle} onChange={setAlle}>Auch gegen die Regeln</Toggle></div>
    <div className="gw-raster" role="listbox" aria-label="Wesen">{zeige.slice(0, 120).map(({ m, no, f }) => <div key={m.id} className={`gw-karte${gewaehlt === m.id ? ' an' : ''}${no ? ' nein' : ''}`}>
      <button type="button" role="option" aria-selected={gewaehlt === m.id} onClick={() => onWahl(m)} title={no ?? undefined}><Wesenbild m={m} /><b>{m.name}</b><small>{no ?? `HG ${crLabel(m.data.cr)}, ${m.data.hp} TP`}</small></button>
      {stern && <button type="button" className="gw-stern" aria-pressed={f} aria-label={f ? `${m.name} aus den bekannten Gestalten nehmen` : `${m.name} als bekannte Gestalt merken`} onClick={() => stern.um(m.id)}><Star aria-hidden /></button>}
    </div>)}</div>
    {!zeige.length && <EmptyState title="Nichts gefunden">{alle ? 'Kein Wesen heißt so.' : 'Mit „Auch gegen die Regeln“ siehst du alle Wesen.'}</EmptyState>}
    {fuss}
  </div>;
}

export interface GestaltWahlProps {
  name: string; onClose: () => void;
  /** with a sheet: wild shape, known forms, uses */
  hero?: Hero;
  /** highest challenge rating for the spell */
  stufe: number;
  /** in a fight: who may hold the spell */
  halter?: { id: Id; name: string }[];
  /** without it the sheet is changed directly */
  onWahl?: (m: Monster, w: Wahl & { vonId?: Id }) => void | Promise<void>;
}
export function GestaltWahl({ name, hero, stufe, halter, onWahl, onClose }: GestaltWahlProps) {
  const grenzen = hero ? wildGrenzen(hero.data) : null, neu = hero ? edition(hero.data) === '2024' : false, frei = hero ? wildFrei(hero.data) : 0;
  const [art, setArt] = useState<Gestalt['art']>(grenzen ? 'wild' : 'verwandlung'), [m, setM] = useState<Monster | null>(null), [von, setVon] = useState<Id | ''>('');
  const [o, setO] = useSetting<Partial<GestaltOptionen>>('gestalt-optionen', {}), opt = { ...GESTALT_OPTIONEN, ...o };
  const list = useEntities('monster', {}) ?? [], formen = hero?.data.formen ?? [], wild = art === 'wild' && grenzen;
  const nein = useMemo(() => (x: Monster) => (wild ? wildNein(x, wild) : zauberNein(x, stufe)), [art, stufe, hero?.data.classes]);
  const um = (id: Id) => { if (hero) void change(hero.id, (d) => { const l = d.formen ?? []; d.formen = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; }); };
  const los = async () => {
    if (!m) return;
    const w: Wahl & { vonId?: Id } = { art, auto: opt.auto, stunden: wild ? wild.stunden : 1, kostet: !!wild, vonId: von || undefined };
    onClose(); if (onWahl) await onWahl(m, w); else if (hero) await werdeZu(hero.id, m, w);
  };
  const tp = !m ? '' : wild ? (neu ? `${name} behält die eigenen TP und bekommt ${wild.temp} temporäre dazu.` : `${m.data.hp} TP des Tiers zählen zuerst. Was darüber hinausgeht, trifft ${name}.`)
    : neu ? `${m.data.hp} temporäre TP. Sind sie weg, endet die Verwandlung.` : `${m.data.hp} TP des Wesens zählen zuerst. Was darüber hinausgeht, trifft ${name}.`;
  return <Modal title={`${name} verwandeln`} width={1080} onClose={onClose} footer={<>
    <Toggle checked={opt.auto} onChange={(v) => setO({ ...o, auto: v })}>Endet die Gestalt, wechselt die App von selbst zurück</Toggle>
    {hero && <Toggle checked={opt.dauer} onChange={(v) => setO({ ...o, dauer: v })}>Erinnern, wenn die Zeit um ist</Toggle>}
    <Button variant="haupt" size="gross" icon={Paw} disabled={!m} onClick={() => void los()}>{m ? `Zu ${m.name} werden` : 'Wähle eine Gestalt'}</Button></>}>
    <div className="gw-kopf">
      {grenzen && <Segmented label="Art" value={art} onChange={setArt} options={[{ value: 'wild', label: 'Wilde Gestalt' }, { value: 'verwandlung', label: 'Zauber oder Fluch' }]} />}
      <p>{wild ? `Bis HG ${crLabel(wild.cr)}${wild.fliegen ? '' : ', ohne Fliegen'}${wild.schwimmen ? '' : ', ohne Schwimmen'}, ${wild.stunden} ${wild.stunden === 1 ? 'Stunde' : 'Stunden'} lang. ${frei > 0 ? `Kostet eine von ${frei} Anwendungen.` : 'Keine Anwendung mehr übrig, du kannst es trotzdem erlauben.'}${wild.bekannt ? ` Bekannte Gestalten: ${formen.length} von ${wild.bekannt}.` : ''}` : `Der Zauber Verwandlung macht aus jemandem ein Tier bis HG ${crLabel(stufe)}, eine Stunde lang. Ein Fluch darf mehr.`}</p>
    </div>
    <div className={`gw-zwei${m ? '' : ' leer1'}`}>
      <Wesenwahl list={list} nein={nein} gewaehlt={m?.id} onWahl={setM} stern={hero && grenzen ? { ids: formen, um } : undefined} />
      {m && <aside className="gw-blatt" aria-label={m.name}><p className="gw-tp">{tp}</p>{!wild && !!halter?.length && <Select label="Wer hält den Zauber?" value={von} onChange={(v) => setVon(v)} empty="Niemand muss sich konzentrieren" options={halter.map((h) => ({ value: h.id, label: `${h.name} konzentriert sich` }))} />}<StatBlock monster={m} compact /></aside>}
    </div>
  </Modal>;
}

/** Strip on the sheet while the hero wears another body. */
export function GestaltBand({ hero }: { hero: Hero }) {
  const g = hero.data.gestalt, url = useAssetUrl(g?.image), eigen = useAssetUrl(faceOf(hero)), campaign = useCampaign();
  if (!g) return null;
  const min = g.bis != null && campaign?.data.time != null ? g.bis - campaign.data.time : null, aus = g.ueber !== undefined;
  return <section className={`gw-band${aus ? ' aus' : ''}`} aria-label="Gestalt">
    <span className="gw-paar"><i>{url ? <img src={url} alt="" /> : <Paw aria-hidden />}</i>{eigen && <em><img src={eigen} alt="" /></em>}</span>
    <div><small>{g.art === 'wild' ? 'Wilde Gestalt' : 'Verwandelt'}</small><h2>{g.name}</h2>
      <p>{aus ? `Die Gestalt ist aufgebraucht${g.ueber ? `, ${g.ueber} Schaden gehen auf ${hero.name} über` : ''}.` : g.tp === 'tausch' ? `Darunter warten ${g.eigen.hp} von ${g.eigen.maxHp} eigenen TP.` : g.tp === 'puffer' ? 'Endet mit dem letzten temporären TP.' : 'Die eigenen TP zählen weiter.'}{min !== null && <> {min > 0 ? `Noch ${min >= 60 ? `${Math.round(min / 60)} Std.` : `${min} Min.`} Spielzeit.` : 'Die Zeit ist um.'}</>}</p></div>
    <div className="gw-tun"><Button variant={aus || (min !== null && min <= 0) ? 'haupt' : 'normal'} icon={Back} onClick={() => void werdeWieder(hero.id)}>Zurückverwandeln</Button>
      <Toggle checked={g.auto} onChange={(v) => void change(hero.id, (d) => { if (d.gestalt) d.gestalt = { ...d.gestalt, auto: v }; })}>Endet von selbst</Toggle></div>
    {!!(g.block.traits?.length || wegText(g.block.speed).includes(',')) && <div className="gw-wesen"><Chip>{wegText(g.block.speed)}</Chip>{(g.block.traits ?? []).map((t) => <details key={t.name}><summary>{t.name}</summary><p>{t.text}</p></details>)}</div>}
  </section>;
}
export const gestaltStufe = (h: Hero) => totalLevel(h.data);
