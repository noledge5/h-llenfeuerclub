import { Button, EmptyState, LinkButton } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Print from '~icons/lucide/printer';
import { useCampaignId } from '@/core/hooks';
import { CONDITIONS } from '@/core/rules';
import { useBook } from './book';
import { BookIcon, CONDITION_ICONS } from './icons';
import { type Edition, type Rule, ruleId, textFor } from './types';
import { Markdown } from '@/ui';

const ACTIONS = ['aktion-angriff', 'aktion-magie', 'spurt', 'rueckzug', 'ausweichen', 'helfen', 'verstecken', 'bereithalten', 'suchen', 'studieren', 'beeinflussen', 'nutzen'];
const EXTRA = ['zug', 'bonusaktion', 'reaktion', 'gelegenheitsangriff', 'packen', 'umstossen', 'deckung', 'kritischer-treffer', 'konzentration', 'todesrettungswurf', 'liegend', 'schwierigkeitsgrad'];
/** One A4 page for the table. The print rules hide everything else. */
export function Sheet({ which, edition }: { which: 'zustaende' | 'kampf'; edition: Edition }) {
  const book = useBook(); useCampaignId();
  if (!book) return <div className="laden" />;
  const get = (s: string) => book.byId.get(ruleId(s)) as Rule | undefined;
  const short = (r: Rule) => (edition === '2014' && r.data.short2014) || r.data.short;
  const house = (r: Rule) => book.changes.get(r.id)?.map((h) => <em key={h.id}>Hausregel: {h.data.short || h.name}</em>);
  if (!book.library.length) return <EmptyState icon={BookIcon} title="Das Regelwerk ist noch leer" action={<LinkButton href="#/m/regelwerk">Zum Regelwerk</LinkButton>}>Lade die Seite neu, dann werden die Regeln eingerichtet.</EmptyState>;
  return <div className="rw-druck">
    <div className="rw-druckleiste"><LinkButton href="#/m/regelwerk" icon={Back}>Zum Regelwerk</LinkButton><div className="segment" role="group" aria-label="Spickzettel"><a href="#/m/regelwerk/blatt-zustaende" aria-current={which === 'zustaende' ? 'page' : undefined}>Zustände</a><a href="#/m/regelwerk/blatt-kampf" aria-current={which === 'kampf' ? 'page' : undefined}>Kampf</a></div><Button variant="haupt" icon={Print} onClick={() => print()}>Drucken</Button></div>
    <article className={`regel-blatt ${which}`}>
      <h1>{which === 'zustaende' ? 'Zustände' : 'Im Kampf'}<small>Fassung {edition}</small></h1>
      {which === 'zustaende' ? <div className="spalten">{CONDITIONS.map((c) => { const r = get(c.id), I = CONDITION_ICONS[c.id]; return r && <section key={c.id}><h2><I aria-hidden />{r.name}</h2><Markdown text={textFor(r.data, edition)} />{house(r)}</section>; })}</div>
        : <><h3>Aktionen: eine in deinem Zug</h3><div className="spalten">{ACTIONS.map(get).map((r) => r && <section key={r.id}><h2>{r.name}</h2><p>{short(r)}</p>{house(r)}</section>)}</div><h3>Gut zu wissen</h3><div className="spalten">{EXTRA.map(get).map((r) => r && <section key={r.id}><h2>{r.name}</h2><p>{short(r)}</p>{house(r)}</section>)}</div></>}
      <footer>Nach SRD 5.1 und SRD 5.2.1 (Wizards of the Coast LLC), CC BY 4.0, neu formuliert.</footer>
    </article>
  </div>;
}
