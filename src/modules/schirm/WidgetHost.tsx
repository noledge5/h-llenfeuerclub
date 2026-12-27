import { Component, memo, type ReactNode, Suspense, useMemo } from 'react';
import { useCampaignId } from '@/core/hooks';
import { WIDGETS } from '@/core/registry';
import { Button, EmptyState, LinkButton } from '@/ui';
import Seal from '~icons/game-icons/wax-seal';
import { InstanceContext } from './instance';
import './widgets.css';

export const widgetById = (id: string) => WIDGETS.find((w) => w.id === id);
export const widgetsFor = (where: 'zentrale' | 'schirm') => WIDGETS.filter((w) => !w.where || w.where.includes(where));

/** One broken widget must not take the board down. */
class WidgetGuard extends Component<{ name: string; children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`Widget ${this.props.name}`, error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="widget-fehler" role="alert"><b>{this.props.name} ist gestolpert.</b><p>{this.state.error.message}</p><Button size="klein" onClick={() => this.setState({ error: undefined })}>Nochmal versuchen</Button></div>;
  }
}

/** Renders a registered widget with error boundary, loading state and its own instance key. */
export const WidgetHost = memo(function WidgetHost({ widgetId, instanceKey, boardId }: { widgetId: string; instanceKey: string; boardId: string }) {
  const campaignId = useCampaignId();
  const def = widgetById(widgetId);
  const instance = useMemo(() => ({ key: instanceKey, boardId }), [instanceKey, boardId]);
  if (!def) return <div className="widget-fehler"><b>Dieses Fenster gibt es nicht mehr.</b><p>Das zugehörige Modul ist nicht geladen.</p></div>;
  if (!campaignId) return <EmptyState icon={Seal} title="Keine Kampagne offen" action={<LinkButton href="#/m/kampagnen" variant="haupt">Kampagne wählen</LinkButton>} />;
  const Body = def.component;
  return <InstanceContext.Provider value={instance}><WidgetGuard name={def.title}><Suspense fallback={<div className="widget-laedt" role="status"><span className="sr">Lädt</span></div>}><Body campaignId={campaignId} /></Suspense></WidgetGuard></InstanceContext.Provider>;
});
