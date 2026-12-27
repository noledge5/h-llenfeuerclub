import { useEffect, useRef } from 'react';
import { useLog } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { Button, Page, Panel, Tabs } from '@/ui';
import { isDice } from '@/core/dice';
import Repeat from '~icons/lucide/rotate-ccw';
import { GroupRoll } from './GroupRoll';
import { History } from './History';
import { Macros } from './Macros';
import { Manual } from './Manual';
import { MassRoll } from './MassRoll';
import { DiceLine, Plate } from './Plate';
import { Sets } from './Sets';
import { listen, useDice } from './state';
import { Stats } from './Stats';
import { german, OPENNESS_TEXT, PoolBuilder, rollAgain, rollForm, RollModes, useForm } from './Tray';
import type { RollEvent } from './types';
import { useShow } from './useShow';
import './wuerfel.css';

listen();
const TABS = [{ value: 'makros', label: 'Makros' }, { value: 'gruppe', label: 'Gruppenwurf' }, { value: 'masse', label: 'Massenwurf' }, { value: 'echt', label: 'Echte Würfel' }, { value: 'saetze', label: 'Würfelsätze' }, { value: 'statistik', label: 'Statistik' }] as const;
type Tab = (typeof TABS)[number]['value'];

export default function View({ id, query }: ModuleViewProps) {
  const host = useRef<HTMLDivElement>(null), { shown, shownAt } = useDice(), f = useForm();
  const want = query.get('t') as Tab | null, tab: Tab = id ? 'makros' : TABS.some((t) => t.value === want) ? want! : 'makros';
  const log = useLog({ type: 'dice.rolled', limit: 1 }), latest = log?.[0]?.payload as RollEvent | undefined;
  const { phase, skip, flat } = useShow(host, shown, shownAt, { stay: true, surface: true });
  // rolls of before stay where they were: this table starts empty
  useEffect(() => { useDice.setState({ table: host.current, shown: null }); return () => useDice.setState({ table: null, shown: null }); }, []);
  // on a phone the button sits below the table
  useEffect(() => { if (shown && host.current && host.current.getBoundingClientRect().top < 0) host.current.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [shownAt]);
  const [formOk, text] = [!f.formula.trim() || isDice(f.formula), f.formula.trim()];
  return <Page>
    <h1 className="sr">Würfel</h1>
    <div className="wu-buehne">
      <div ref={host} className="wu-tisch" onPointerDown={() => phase === 'rollt' && skip()}>
        {flat && shown && <div className="taumelt-feld"><DiceLine dice={shown.flatMap((r) => r.dice)} size={92} max={12} tumble={phase === 'rollt'} /></div>}
        {!shown && <p>Der Tisch ist frei. Sammle Würfel und wirf sie.</p>}
      </div>
      <Panel className="wu-seitentafel"><div className="wu-seite">
        <div className="wu-ergebnis">{shown ? <Plate rolls={shown} rolling={phase === 'rollt'} still /> : latest ? <><span>Zuletzt gewürfelt</span><Plate rolls={[latest]} still /></> : <span>Hier steht gleich dein Ergebnis.</span>}</div>
        <PoolBuilder />
        <RollModes />
        <p className="wu-info">{OPENNESS_TEXT[f.open]}</p>
        <div className="wu-los"><Button variant="haupt" size="gross" className="wu-wurf" disabled={!formOk} onClick={rollForm}>{text && formOk ? `${german(text)} würfeln` : 'W20 würfeln'}</Button><Button size="gross" icon={Repeat} aria-label="Letzten Wurf wiederholen" title="Nochmal" disabled={!latest} onClick={() => latest && rollAgain(latest)} /></div>
      </div></Panel>
    </div>
    <div className="wu-unten">
      <div className="stapel">
        <Tabs value={tab} onChange={(t) => navigate(`m/wuerfel?t=${t}`, true)} tabs={[...TABS]} />
        {tab === 'makros' && <Macros id={id} />}{tab === 'gruppe' && <GroupRoll />}{tab === 'masse' && <MassRoll />}{tab === 'echt' && <Manual />}{tab === 'saetze' && <Sets />}{tab === 'statistik' && <Stats />}
      </div>
      <History />
    </div>
  </Page>;
}
