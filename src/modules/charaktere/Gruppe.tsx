import Plus from '~icons/lucide/plus';
import Shield from '~icons/game-icons/checked-shield';
import Eye from '~icons/game-icons/eye-target';
import Helm from '~icons/game-icons/visored-helm';
import { useCampaign, useEntities } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { CONDITIONS, conditionName } from '@/core/rules';
import { Chip, EmptyState, LinkButton } from '@/ui';
import './charaktere.css';
import { type Hero, hurt, mend, Portrait } from './teile';

/** Party overview for the front page and the DM screen. */
export default function Gruppe({ campaignId }: WidgetProps) {
  const campaign = useCampaign(), all = useEntities('character', { scope: 'kampagne', deps: [campaignId] });
  if (!all) return null;
  const party = campaign?.data.party ?? [], list = (party.length ? party.map((id) => all.find((e) => e.id === id)).filter(Boolean) : all) as Hero[];
  if (!list.length) return <EmptyState icon={Helm} title="Noch keine Gruppe" action={<LinkButton href="#/m/charaktere?neu=1" variant="haupt" icon={Plus}>Charakter erschaffen</LinkButton>}>Leg die Figuren deiner Spielenden an, dann siehst du hier ihre Werte.</EmptyState>;
  return <div className="cb-gruppe">{list.map((h) => { const d = h.data, r = d.maxHp ? d.hp / d.maxHp : 0; return <div key={h.id} className={`cb-mitglied${d.hp <= 0 ? ' null' : ''}`}>
    <a href={moduleHref('charaktere', h.id)} aria-label={`Bogen von ${h.name}`}><Portrait hero={h} size={46} /></a>
    <div className="cb-mitte"><div className="cb-zeile"><a href={moduleHref('charaktere', h.id)}>{h.name}</a><small>{d.classes?.map((c) => `${c.name} ${c.level}`).join(', ')}</small></div>
      <div className="cb-tpzeile"><button type="button" aria-label={`${h.name}: 1 TP verlieren`} onClick={() => void hurt(h, 1)}>−</button><div className="cb-tpbalken" role="meter" aria-label={`TP von ${h.name}`} aria-valuenow={d.hp} aria-valuemin={0} aria-valuemax={d.maxHp}><i style={{ width: `${Math.max(0, Math.min(1, r)) * 100}%`, background: r <= 0.25 ? 'var(--blut)' : r <= 0.5 ? 'var(--gold)' : 'var(--gut)' }} /><b>{d.hp} / {d.maxHp}{d.tempHp ? ` +${d.tempHp}` : ''}</b></div><button type="button" aria-label={`${h.name}: 1 TP heilen`} onClick={() => void mend(h, 1)}>+</button></div>
      {(!!d.conditions?.length || !!d.exhaustion || d.concentration) && <div className="reihe cb-zust">{d.conditions?.map((c) => <Chip key={c.id} color={CONDITIONS.find((k) => k.id === c.id)?.color} title={CONDITIONS.find((k) => k.id === c.id)?.short}>{conditionName(c.id)}</Chip>)}{!!d.exhaustion && <Chip color="#b98a5a">Erschöpft {d.exhaustion}</Chip>}{d.concentration && <Chip color="var(--arkan)">{d.concentration}</Chip>}</div>}</div>
    <div className="cb-zahlen"><span title="Rüstungsklasse"><Shield aria-hidden /><b>{d.derived?.ac ?? 10}</b></span><span title="Passive Wahrnehmung"><Eye aria-hidden /><b>{d.derived?.passive ?? 10}</b></span></div>
  </div>; })}</div>;
}
