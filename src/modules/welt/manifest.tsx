import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import { bootWandel } from './wandel/taten';
import Book from '~icons/game-icons/world';
import Marker from '~icons/game-icons/position-marker';
import Quill from '~icons/game-icons/quill-ink';
import Net from '~icons/game-icons/spider-web';
import Eye from '~icons/game-icons/third-eye';
import MapIcon from '~icons/game-icons/treasure-map';

const go = (view: string) => () => { location.hash = `#/m/welt?ansicht=${view}`; };
export default {
  id: 'welt', area: 'welt', order: 10, title: 'Weltenbuch', tagline: 'Orte, Götter, Reiche, Legenden', icon: Book, phase: 2, status: 'bereit',
  view: () => import('./View'),
  boot: bootWandel,
  kinds: ['place', 'lore', 'note'], counts: ['place', 'lore'],
  widgets: [
    { id: 'ort', title: 'Wo die Gruppe ist', icon: Marker, w: 4, h: 3, component: lazy(() => import('./WidgetOrt')) },
    { id: 'zuletzt', title: 'Zuletzt bearbeitet', icon: Quill, w: 4, h: 4, where: ['zentrale'], component: lazy(() => import('./WidgetZuletzt')) },
  ],
  create: [
    { kind: 'place', label: 'Ort', init: { data: { type: 'dorf' } } as any }, { kind: 'lore', label: 'Wissen', init: { data: { type: 'legende' } } as any },
    { kind: 'lore', label: 'Gottheit', init: { data: { type: 'gott' } } as any }, { kind: 'note', label: 'Notiz' },
  ],
  commands: [
    { id: 'welt-karte', label: 'Weltkarte öffnen', icon: MapIcon, run: go('karte') }, { id: 'welt-netz', label: 'Beziehungsnetz öffnen', icon: Net, run: go('netz') },
    { id: 'welt-kodex', label: 'Was die Gruppe weiß', icon: Eye, run: go('kodex') },
  ],
} satisfies ModuleManifest;
