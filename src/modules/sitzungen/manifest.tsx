import { lazy } from 'react';
import Candle from '~icons/game-icons/candle-light';
import Todo from '~icons/game-icons/checklist';
import Quill from '~icons/game-icons/quill-ink';
import Halt from '~icons/game-icons/halt';
import type { ModuleManifest } from '@/core/registry';
import { toast } from '@/core/store';
import { xCard } from './logic';

export default {
  id: 'sitzungen', area: 'zentrale', order: 20, phase: 5, status: 'bereit',
  title: 'Sitzungen', tagline: 'Vorbereiten, mitschreiben, zusammenfassen', icon: Candle,
  view: () => import('./SitzungenView'),
  kinds: ['session', 'todo'], counts: ['session'],
  create: [{ kind: 'todo', label: 'Aufgabe' }],
  commands: [
    { id: 'sitzung.aufgaben', label: 'Aufgabenliste öffnen', icon: Todo, run: () => { location.hash = '#/m/sitzungen?ansicht=aufgaben'; } },
    { id: 'sitzung.xkarte', label: 'X-Karte: Spielerbildschirm sofort pausieren', icon: Halt, run: () => void xCard().then((back) => toast('X-Karte: Der Spielerbildschirm zeigt die Pause.', { tone: 'warnung', action: { label: 'Weiter', run: () => void back() } })) },
  ],
  widgets: [
    { id: 'naechste-sitzung', title: 'Nächste Sitzung', icon: Candle, w: 4, h: 3, where: ['zentrale'], component: lazy(() => import('./NextWidget')) },
    { id: 'aufgaben', title: 'Aufgaben', icon: Todo, w: 3, h: 4, where: ['zentrale'], component: lazy(() => import('./TodoWidget')) },
    { id: 'sitzung-notizen', title: 'Sitzung und Notizen', icon: Quill, w: 4, h: 4, where: ['schirm'], component: lazy(() => import('./NotesWidget')) },
  ],
} satisfies ModuleManifest;
