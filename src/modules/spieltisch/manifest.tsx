import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/checkered-diamond';

export default {
  id: 'spieltisch', area: 'spielen', order: 10, title: 'Spieltisch', tagline: 'Karte, Figuren, Licht und Nebel', icon: Icon, phase: 4, status: 'bereit', fullscreen: true,
  view: () => import('./Spieltisch'),
  kinds: ['map'], counts: ['map'],
  create: [{ kind: 'map', label: 'Karte' }],
  commands: [{ id: 'spieltisch-oeffnen', label: 'Spieltisch öffnen', hint: 'Zuletzt benutzte Karte', icon: Icon, run: () => { location.hash = '#/m/spieltisch'; } }],
} satisfies ModuleManifest;
