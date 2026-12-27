import { type ReactNode } from 'react';
import type { ModuleViewProps } from '@/core/registry';
import { Page, PageHead } from '@/ui';
import Gears from '~icons/game-icons/gears';
import Shield from '~icons/lucide/shield-check';
import Trash from '~icons/lucide/trash-2';
import History from '~icons/lucide/history';
import Palette from '~icons/lucide/palette';
import Drive from '~icons/lucide/hard-drive';
import Keys from '~icons/lucide/keyboard';
import Info from '~icons/lucide/info';
import { Appearance } from './Aussehen';
import { Backup } from './Sichern';
import { About, Shortcuts, Storage } from './Geraet';
import { Trash as TrashList, Versions } from './Verlauf';
import './einstellungen.css';

const PARTS: { id: string; title: string; icon: typeof Gears; view: (sub: string[]) => ReactNode }[] = [
  { id: 'sichern', title: 'Sichern & Übertragen', icon: Shield, view: () => <Backup /> },
  { id: 'papierkorb', title: 'Papierkorb', icon: Trash, view: () => <TrashList /> },
  { id: 'verlauf', title: 'Versionsverlauf', icon: History, view: (sub) => <Versions id={sub[0]} /> },
  { id: 'aussehen', title: 'Aussehen', icon: Palette, view: () => <Appearance /> },
  { id: 'speicher', title: 'Speicher', icon: Drive, view: () => <Storage /> },
  { id: 'tasten', title: 'Tastenkürzel', icon: Keys, view: () => <Shortcuts /> },
  { id: 'ueber', title: 'Über die App', icon: Info, view: () => <About /> },
];
export default function SettingsView({ id, sub }: ModuleViewProps) {
  const part = PARTS.find((p) => p.id === id) ?? PARTS[0];
  return <Page><PageHead icon={Gears} title="Einstellungen" lead="Deine Daten, dein Aussehen, dein Tempo." />
    <div className="einstellungen-rahmen"><nav className="einstellungen-nav" aria-label="Einstellungen">{PARTS.map((p) => <a key={p.id} href={`#/m/einstellungen/${p.id}`} aria-current={p === part ? 'page' : undefined}><p.icon aria-hidden />{p.title}</a>)}</nav>
      <div className="einstellungen-haupt">{part.view(sub)}</div></div></Page>;
}
