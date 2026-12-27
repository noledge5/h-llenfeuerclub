import { moduleForKind } from '@/core/registry';
import { entityHref } from '@/core/router';
import { useBacklinks, useEntity } from '@/core/hooks';
import { useApp } from '@/core/store';
import { Chip, Drawer, EntityChip, EntityImage, kindInfo, LinkButton, Markdown } from '@/ui';
import Open from '~icons/lucide/arrow-up-right';

/** Small drawer for any linked entity, without leaving the current screen. */
export function QuickLook() {
  const { peekId, peek } = useApp();
  const e = useEntity(peekId), back = useBacklinks(peekId);
  if (!peekId || !e) return null;
  const info = kindInfo(e.kind), I = info.icon;
  return <Drawer title={e.name} onClose={() => peek(null)}>
    <div className="stapel" style={{ '--s': '16px' } as any}>
      <div className="reihe"><Chip icon={I}>{info.one}</Chip>{e.tags.slice(0, 5).map((t: string) => <Chip key={t}>{t}</Chip>)}{moduleForKind(e.kind) && <span className="rechts" onClick={() => peek(null)}><LinkButton href={entityHref(e)} variant="haupt" icon={Open}>Öffnen</LinkButton></span>}</div>
      {e.image && <EntityImage entity={e} size="100%" style={{ height: 220 }} />}
      {e.summary && <p>{e.summary}</p>}
      <Markdown text={e.body} />
      {e.secret && <div className="geheim"><h4>Nur für dich</h4><Markdown text={e.secret} /></div>}
      {!!e.links.length && <div><h4>Verknüpft mit</h4>{e.links.map((l: any) => <div key={l.to + l.rel}><EntityChip id={l.to} /> <span className="leise">{l.rel}</span></div>)}</div>}
      {!!back?.length && <div><h4>Wird erwähnt in</h4>{back.slice(0, 20).map((b) => <div key={b.id}><EntityChip id={b.id} /></div>)}</div>}
    </div>
  </Drawer>;
}
