import { useState } from 'react';
import { emit } from '@/core/bus';
import { db } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { navigate, openEntity } from '@/core/router';
import { crLabel } from '@/core/rules';
import type { Entity, Id, Kind } from '@/core/types';
import { Button, EntityImage, IconButton, kindInfo, SearchInput } from '@/ui';
import CloseIcon from '~icons/lucide/panel-left-close';
import PlusIcon from '~icons/lucide/plus';
import OpenIcon from '~icons/lucide/external-link';
import TorchIcon from '~icons/game-icons/torch';
import { newMap, openExample, PictureButton } from './Spieltisch';

const TABS: { kind: Kind; name: string }[] = [{ kind: 'map', name: 'Karten' }, { kind: 'character', name: 'Helden' }, { kind: 'monster', name: 'Monster' }, { kind: 'npc', name: 'Personen' }, { kind: 'scene', name: 'Szenen' }];
const MAX = 80;

/** Library beside the table: drag a row onto the map or tap the plus. */
export function LeftBar({ map, campaign, onPut, onClose }: { map: Entity<'map'>; campaign: Id | null; onPut: (e: Entity<any>) => void; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>(map.data.tokens.length ? 'monster' : 'character'), [q, setQ] = useState('');
  const all = useEntities<Kind>(kind, { scope: kind === 'monster' ? 'alle' : 'kampagne', deps: [kind] });
  const words = q.trim().toLowerCase(), hits = (all ?? []).filter((e) => !words || e.name.toLowerCase().includes(words) || e.tags.some((t) => t.toLowerCase().includes(words))).sort((a, b) => (kind === 'monster' ? Number(b.campaignId !== null) - Number(a.campaignId !== null) : 0));
  const here = new Set(map.data.tokens.map((t) => t.entityId));
  const start = async (s: Entity<any>) => { emit('scene.started', { sceneId: s.id, name: s.name }); if (s.data.mapId && (await db.entities.get(s.data.mapId))) navigate(`m/spieltisch/${s.data.mapId}`); };
  const sub = (e: Entity<any>) => (e.kind === 'monster' ? `HG ${crLabel(e.data.cr ?? 0)}, ${e.data.hp} TP, RK ${e.data.ac}` : e.kind === 'character' ? `${(e.data.classes ?? []).map((c: any) => `${c.name} ${c.level}`).join(', ') || 'Held'}${here.has(e.id) ? ', auf dem Tisch' : ''}` : e.kind === 'map' ? `${e.data.w} × ${e.data.h} Felder${e.id === map.id ? ', offen' : ''}` : e.kind === 'npc' ? e.data.job || e.summary || 'Person' : e.data.mapId ? 'Öffnet ihre Karte' : e.summary || 'Szene');
  const one = kindInfo(kind);
  return <aside className="st-seite" aria-label="Bibliothek am Tisch">
    <header><h2>Bibliothek</h2><IconButton icon={CloseIcon} label="Bibliothek einklappen" onClick={onClose} /></header>
    <div className="st-reiter" role="tablist">{TABS.map((t) => { const I = kindInfo(t.kind).icon; return <button key={t.kind} type="button" role="tab" aria-selected={kind === t.kind} onClick={() => { setKind(t.kind); setQ(''); }}><I aria-hidden />{t.name}</button>; })}</div>
    <SearchInput value={q} onChange={setQ} placeholder={`${one.many} suchen`} />
    <div className="st-liste">
      {hits.slice(0, MAX).map((e) => <div key={e.id} className="st-zeile" draggable={kind !== 'scene'} aria-current={e.id === map.id || undefined} onDragStart={(d) => { d.dataTransfer.setData('text/hfc-entity', e.id); d.dataTransfer.effectAllowed = 'copy'; }}>
        <button type="button" className="eintrag" onClick={() => (kind === 'scene' ? void start(e) : onPut(e))} title={kind === 'map' ? 'Karte öffnen' : kind === 'scene' ? 'Szene starten' : 'Auf den Tisch stellen'}><EntityImage entity={e} size={42} /><div><b>{e.name}</b><small>{sub(e)}</small></div>{kind !== 'map' && kind !== 'scene' && <PlusIcon aria-hidden className="st-plus" />}</button>
        {kind !== 'map' && <IconButton size="klein" icon={OpenIcon} label={`${e.name} öffnen`} onClick={() => void openEntity(e.id)} />}
      </div>)}
      {hits.length > MAX && <p className="leise">Noch {hits.length - MAX} weitere. Suche nach einem Namen.</p>}
      {all && !hits.length && <div className="st-nichts"><p>{words ? `Nichts gefunden für „${q}“.` : kind === 'monster' ? 'Noch keine Monster in der Bibliothek.' : `Noch keine ${one.many} in dieser Kampagne.`}</p>{!words && kind !== 'map' && <Button size="klein" onClick={() => navigate(({ character: 'm/charaktere', monster: 'm/bestiarium', npc: 'm/personen', scene: 'm/abenteuer' } as any)[kind])}>{one.one} anlegen</Button>}</div>}
    </div>
    {kind === 'map' && <footer><Button size="klein" icon={PlusIcon} onClick={() => void newMap(campaign)}>Leere Karte</Button><PictureButton small campaign={campaign} /><Button size="klein" icon={TorchIcon} onClick={() => void openExample(campaign)}>Beispielkarte</Button></footer>}
  </aside>;
}
