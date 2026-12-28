import { useEffect, useRef, useState } from 'react';
import { createEntity } from '@/core/db';
import { useCampaignId, useEntities } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import { saveAsset } from '@/core/assets';
import { Button, EntityRow } from '@/ui';
import DiceIcon from '~icons/lucide/dices';
import ImageIcon from '~icons/lucide/image';
import BlankIcon from '~icons/lucide/square';
import { GENERATORS, initialOptions, type GenType } from './gen';
import { emptyDoc, storeDoc } from './model';
import { pictureWithGrid } from '@/modules/spieltisch/aktionen';
import { freshSeed } from './rng';
import { fontsReady, renderAll } from './render/compose';

/** First look: six finished maps, drawn on the spot. */
const seeds: Record<string, number> = {};
export function Start() {
  const campaign = useCampaignId(), maps = useEntities('map', { scope: 'kampagne', sort: (a, b) => b.updatedAt - a.updatedAt }), [round, setRound] = useState(0), file = useRef<HTMLInputElement>(null);
  const blank = async () => { const m = await createEntity('map', { name: 'Neue Karte', campaignId: campaign, data: { w: 30, h: 20, cell: 80, editor: storeDoc(emptyDoc('dungeon', 30, 20)), type: 'battlemap' } }); navigate(`m/karteneditor/${m.id}`); };
  const picture = async (f?: File) => {
    if (!f?.type.startsWith('image/')) return;
    const found = await pictureWithGrid(f), a = await saveAsset(found?.image ?? f, { name: f.name, tags: ['Karte'] }), w = found?.w ?? 30, h = found?.h ?? Math.max(4, Math.round((w * (a.h ?? 20)) / (a.w ?? 30))), d = { ...emptyDoc('natur', w, h), backdrop: { assetId: a.id, opacity: 1 } };
    const m = await createEntity('map', { name: f.name.replace(/\.\w+$/, ''), campaignId: campaign, image: a.id, data: { w, h, cell: Math.round((a.w ?? 2100) / w), background: { assetId: a.id }, editor: storeDoc(d) } }); toast(found ? `Bild übernommen, Raster erkannt: ${w} × ${h} Felder.` : 'Bild übernommen. Stelle rechts unter „Karte“ die Größe in Feldern ein.', { tone: 'gut' }); navigate(`m/karteneditor/${m.id}`);
  };
  return <div className="ke-start">
    <header><div><h1>Welche Karte brauchst du?</h1><p>Tippe auf ein Bild. Größe, Art und Einzelheiten stellst du danach ein.</p></div>
      <div className="reihe"><Button icon={DiceIcon} onClick={() => { for (const g of GENERATORS) seeds[g.id] = freshSeed(); setRound(round + 1); }}>Alle neu würfeln</Button><Button icon={BlankIcon} onClick={blank}>Leere Karte</Button><Button icon={ImageIcon} onClick={() => file.current?.click()}>Eigenes Bild</Button><input ref={file} type="file" accept="image/*" className="sr" aria-label="Eigenes Kartenbild" tabIndex={-1} onChange={(e) => void picture(e.target.files?.[0])} /></div></header>
    <div className="ke-tafeln">{GENERATORS.map((g, i) => <Preview key={g.id} g={g} seed={(seeds[g.id] ??= freshSeed())} delay={i} />)}</div>
    {!!maps?.length && <section className="ke-vorhanden"><h2>Deine Karten</h2><div className="gitter">{maps.slice(0, 60).map((m) => <EntityRow key={m.id} entity={m} href={moduleHref('karteneditor', m.id)} sub={`${m.data.w} × ${m.data.h} Felder`} />)}</div></section>}
  </div>;
}
function Preview({ g, seed, delay }: { g: GenType; seed: number; delay: number }) {
  const c = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  useEffect(() => { let on = true; setReady(false); const t = setTimeout(async () => { await fontsReady(); if (!on || !c.current) return; const { doc } = g.run(seed, { ...initialOptions(g) }), k = Math.min(30, Math.ceil(1150 / doc.w)); c.current.width = doc.w * k; c.current.height = doc.h * k; renderAll(c.current.getContext('2d')!, doc, k); setReady(true); }, 30 + delay * 25); return () => { on = false; clearTimeout(t); }; }, [g, seed]);
  return <a className={`ke-tafel ke-${g.id}`} href={moduleHref('karteneditor', 'neu') + `/${g.id}?zahl=${seed}`} data-bereit={ready || undefined}><canvas ref={c} aria-hidden /><span><b>{g.title}</b><small>{g.text}</small></span></a>;
}
