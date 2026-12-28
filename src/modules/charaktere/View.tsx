import { useState } from 'react';
import Plus from '~icons/lucide/user-plus';
import Copy from '~icons/lucide/copy-plus';
import Craft from '~icons/game-icons/divided-spiral';
import Bolt from '~icons/game-icons/lightning-trio';
import Helm from '~icons/game-icons/visored-helm';
import type { ModuleViewProps } from '@/core/registry';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, RuleProfile } from '@/core/types';
import Pen from '~icons/lucide/pencil';
import Faces from '~icons/lucide/scan-face';
import { Button, Chip, EmptyState, LinkButton, Markdown, Page, PageHead, Panel, kindInfo } from '@/ui';
import { updateEntity } from '@/core/db';
import { quickStart, summaryOf } from './bauen';
import { Bogen } from './Bogen';
import { CLASSES } from './daten/klassen';
import { OWN } from './daten/eigene';
import { useOwnRules } from './eigen';
import { startWork, WorkEditor, workOf, Workshop } from './Werkstatt';
import { levelForXp, totalLevel } from './regeln';
import { Namen } from './Namen';
import { Schmiede } from './Schmiede';
import { classColor, classIcon } from './symbole';
import { type Hero, Portrait } from './teile';
import './charaktere.css';

export default function View({ id, query }: ModuleViewProps) {
  const e = useEntity(id), campaign = useCampaign();
  if (query.get('neu')) return <Start query={query} rules={campaign?.data.rules ?? '2024'} />;
  if (query.get('ansicht') === 'eigen') return <Workshop />;
  if (id) {
    if (!e) return null;
    if (e.deletedAt) return <Page><EmptyState icon={Helm} title={`${e.name} liegt im Papierkorb`} action={<Button variant="haupt" onClick={() => void updateEntity(e.id, { deletedAt: null })}>Zurückholen</Button>} /></Page>;
    return e.kind === 'character' ? <Page className="cb-seite"><Bogen key={e.id} hero={e as Hero} /></Page> : e.data.own ? <WorkEditor key={e.id} e={e} /> : <RuleEntry e={e} />;
  }
  return <Hall rules={campaign?.data.rules ?? '2024'} party={campaign?.data.party ?? []} />;
}
/** The wizard, perhaps with an own class or species chosen already. Waits until own rules are known. */
function Start({ query, rules }: { query: URLSearchParams; rules: RuleProfile }) {
  useOwnRules(); const c = query.get('klasse'), s = query.get('spezies'), b = query.get('hintergrund');
  if ((c && !OWN.classes.some((x) => x.id === c)) || (s && !OWN.species.some((x) => x.id === s)) || (b && !OWN.backgrounds.some((x) => x.id === b))) return null;
  return <Schmiede key={`${c}${s}${b}`} start={rules} preset={{ ...(c ? { classId: c } : {}), ...(s ? { species: s } : {}), ...(b ? { background: b } : {}) }} />;
}
function RuleEntry({ e }: { e: Entity }) {
  const k = kindInfo(e.kind), cid = useCampaignId(), copy = e.id.replace(/^srd-(klasse|spezies|hintergrund|talent)-/, '');
  return <Page><PageHead title={e.name} icon={k.icon} lead={e.summary} actions={<><Button icon={Copy} onClick={() => void startWork(workOf(e), cid, e.source === 'srd-5.1' ? '2014' : '2024', copy)}>Eigene Fassung bauen</Button><LinkButton href="#/m/charaktere">Zu den Charakteren</LinkButton></>} /><div className="reihe"><Chip>{k.one}</Chip>{e.tags.map((t) => <Chip key={t}>{t}</Chip>)}{e.source && <Chip>{e.source === 'srd-5.1' ? 'SRD 5.1, CC BY 4.0' : 'SRD 5.2, CC BY 4.0'}</Chip>}</div><Panel><Markdown text={e.body} /></Panel></Page>;
}
/** The order stays while typing, otherwise the rows would jump with every new name. */
function NamenFest({ heroes, onClose }: { heroes: Entity<'character'>[]; onClose: () => void }) {
  const [ids] = useState(() => heroes.map((h) => h.id));
  return <Namen heroes={ids.flatMap((id) => heroes.find((h) => h.id === id) ?? [])} onClose={onClose} />;
}
function Hall({ rules, party }: { rules: RuleProfile; party: string[] }) {
  const list = useEntities('character', { scope: 'kampagne' }), campaign = useCampaign(), [busy, setBusy] = useState(''), [naming, setNaming] = useState(false);
  const quick = async (id: string) => { setBusy(id); try { const e = await quickStart(id, rules); toast(`${e.name} ist bereit.`, { tone: 'gut' }); navigate(`m/charaktere/${e.id}`); } finally { setBusy(''); } };
  const member = (id: string) => party.includes(id);
  const toggle = (id: string) => campaign && updateEntity<'campaign'>(campaign.id, (c) => { const p = c.data.party ?? []; c.data.party = p.includes(id) ? p.filter((x) => x !== id) : [...p, id]; });
  const order = [...(list ?? [])].sort((a, b) => Number(member(b.id)) - Number(member(a.id)) || a.name.localeCompare(b.name, 'de'));
  return <Page>
    <PageHead title="Charakterbögen" icon={Helm} lead="Eure Heldinnen und Helden, fertig ausgerechnet." actions={<>{!!list?.length && <Button icon={Pen} onClick={() => setNaming(true)}>Namen eintragen</Button>}<LinkButton href="#/m/medien/portraits" icon={Faces}>Porträts zuordnen</LinkButton><LinkButton href="#/m/charaktere?ansicht=eigen" icon={Craft}>Eigene Regeln</LinkButton><LinkButton href="#/m/charaktere?neu=1" variant="haupt" icon={Plus}>Charakter erschaffen</LinkButton></>} />
    {!!list?.length && <div className="cb-halle">{order.map((h) => { const d = h.data, I = classIcon(d.classes?.[0]?.id); return <article key={h.id} style={{ '--klasse': classColor(d.classes?.[0]?.id) } as any}>
      <a href={moduleHref('charaktere', h.id)}><Portrait hero={h as Hero} /><h2>{h.name}</h2><p>{summaryOf(d)}</p><div className="cb-hallewerte"><span><b>{d.hp}/{d.maxHp}</b> TP</span><span><b>{d.derived?.ac ?? 10}</b> RK</span><span><b>{d.derived?.passive ?? 10}</b> Wahrn.</span></div>{levelForXp(d.xp) > totalLevel(d) && <em>Bereit für Stufe {totalLevel(d) + 1}</em>}</a>
      {campaign && <button type="button" className="cb-dabei" aria-pressed={member(h.id)} onClick={() => void toggle(h.id)}><I aria-hidden />{member(h.id) ? 'In der Gruppe' : 'Nicht dabei'}</button>}
    </article>; })}</div>}
    {naming && <NamenFest heroes={order} onClose={() => setNaming(false)} />}
    <section className="cb-schnell"><header><Bolt aria-hidden /><div><h2>Schnellstart</h2><p>Tipp auf eine Klasse und du bekommst sofort eine spielfertige Figur der Stufe 1. Alles lässt sich danach ändern.</p></div></header>
      <div>{CLASSES.map((c) => { const I = classIcon(c.id); return <button key={c.id} type="button" disabled={!!busy} title={c.motto} style={{ '--klasse': classColor(c.id) } as any} onClick={() => void quick(c.id)}><I aria-hidden /><b>{c.name}</b></button>; })}</div></section>
  </Page>;
}
