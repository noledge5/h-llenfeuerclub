import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/treasure-map';

export default {
  id: 'karteneditor', area: 'erstellen', order: 60, title: 'Karteneditor', tagline: 'Dungeons, Städte, ganze Welten', icon: Icon, phase: 8, status: 'bereit', fullscreen: true,
  view: () => import('./View'),
  commands: [{ id: 'karte-erzeugen', label: 'Karte erzeugen', hint: 'Dungeon, Höhle, Schiff, Stadt oder Welt', icon: Icon, run: () => { location.hash = '#/m/karteneditor'; } }],
} satisfies ModuleManifest;
