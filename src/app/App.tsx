import { Component, type ComponentType, lazy, type ReactNode, Suspense, useEffect } from 'react';
import { useSetting } from '@/core/hooks';
import { AREAS, MODULES, moduleById, type ModuleViewProps } from '@/core/registry';
import { useRoute } from '@/core/router';
import { Button, EmptyState, LinkButton, Page, Toasts } from '@/ui';
import Seal from '~icons/game-icons/wax-seal';
import Skull from '~icons/game-icons/skull-crossed-bones';
import { AreaPage } from './AreaPage';
import { Home } from './home/Home';
import { QuickLook } from './QuickLook';
import { SearchPalette } from './SearchPalette';
import { Shell } from './Shell';
import { Worterklaerung } from './Worterklaerung';
import './app.css';

const views = new Map<string, ComponentType<ModuleViewProps>>(MODULES.map((m) => [m.id, lazy(m.view)]));
const playerScreen = import.meta.glob<{ default: ComponentType }>('../modules/spieler/PlayerScreen.tsx');
const PlayerScreen = lazy(() => (Object.values(playerScreen)[0] ?? (async () => ({ default: () => <EmptyState icon={Seal} title="Der Spielerbildschirm wird noch gebaut" /> })))());

/** A broken module must never take the rest of the app down in the middle of a game. */
export class Guard extends Component<{ name: string; children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(`Modul ${this.props.name}`, error); }
  render() {
    if (!this.state.error) return this.props.children;
    return <EmptyState icon={Skull} title={`${this.props.name} ist gestolpert`} action={<Button variant="haupt" onClick={() => this.setState({ error: undefined })}>Nochmal versuchen</Button>}>{this.state.error.message} Deine Daten sind sicher, der Rest der App läuft weiter.</EmptyState>;
  }
}
const Loading = () => <div className="laden" role="status"><span className="sr">Lädt</span></div>;

export function App() {
  const { path, query } = useRoute();
  const [theme] = useSetting('theme', 'nacht');
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  if (path[0] === 'spieler') return <Guard name="Spielerbildschirm"><Suspense fallback={<Loading />}><PlayerScreen /></Suspense><Toasts /></Guard>;

  let body: ReactNode, area = 'zentrale', fullscreen = false, title = 'Start';
  if (path[0] === 'm' && path[1]) {
    const m = moduleById(path[1]), View = views.get(path[1]);
    // a scene at the table is playing, not planning: the way back from fight and map stays in sight
    area = path[1] === 'abenteuer' && path[3] === 'spielen' ? 'spielen' : m?.area ?? 'zentrale';
    title = m?.title ?? 'Unbekannt';
    fullscreen = !!m?.fullscreen;
    body = m && View ? <Guard key={m.id} name={m.title}><Suspense fallback={<Loading />}><View id={path[2]} sub={path.slice(3)} query={query} /></Suspense></Guard>
      : <Page><EmptyState icon={Seal} title="Diese Seite gibt es nicht" action={<LinkButton href="#/">Zur Startseite</LinkButton>}>Vielleicht ist der Link alt. Von der Startseite aus findest du alles wieder.</EmptyState></Page>;
  } else if (path[0] === 'bereich' && AREAS.some((a) => a.id === path[1])) { area = path[1]; title = AREAS.find((a) => a.id === area)!.title; body = <AreaPage area={area as any} />; }
  else body = null;

  return <>
    {body === null ? <Guard name="Startseite"><Home /></Guard> : <Shell area={area} title={title} moduleId={path[0] === 'm' ? path[1] : undefined} scene={area === 'spielen' && path[1] === 'abenteuer'} fullscreen={fullscreen}>{body}</Shell>}
    <QuickLook />
    <SearchPalette />
    <Worterklaerung />
    {MODULES.map((m) => m.global && <Guard key={m.id} name={m.title}><Suspense fallback={null}><m.global /></Suspense></Guard>)}
    <Toasts />
  </>;
}
