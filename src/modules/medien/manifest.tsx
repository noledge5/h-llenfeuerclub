import Camera from '~icons/game-icons/photo-camera';
import Copyright from '~icons/lucide/copyright';
import type { ModuleManifest } from '@/core/registry';

export default {
  id: 'medien', area: 'bibliothek', order: 30, title: 'Medien', tagline: 'Bilder, Karten, Klänge, Lizenzen', icon: Camera, phase: 7, status: 'bereit',
  view: () => import('./MedienView'),
  commands: [{ id: 'medien-credits', label: 'Quellen und Lizenzen', hint: 'Wer steckt dahinter?', icon: Copyright, run: () => { location.hash = '#/m/medien/quellen'; } }],
} satisfies ModuleManifest;
// opens the library; #/m/medien/quellen is the credits page
