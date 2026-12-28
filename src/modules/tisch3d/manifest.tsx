import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/3d-meeple';

export default {
  id: 'tisch3d', area: 'spielen', order: 70, title: '3D-Tisch', tagline: 'Gelände und Miniaturen im Raum', icon: Icon, phase: 13, status: 'bereit',
  view: () => import('./View'),
  commands: [{ id: 'miniatur', label: 'Miniaturen ansehen', hint: 'Drehteller, STL für den 3D-Drucker', icon: Icon, run: () => { location.hash = '#/m/tisch3d'; } }],
} satisfies ModuleManifest;
