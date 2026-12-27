import { liveQuery } from 'dexie';
import { db } from '@/core/db';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';
import Gears from '~icons/game-icons/gears';
import Vault from '~icons/game-icons/locked-chest';
import { watchFolder } from './ordner';
import './themen.css';

/** Appearance hangs on the root element, so it also reaches dialogs and the players' window. */
function watchAppearance() {
  const root = document.documentElement;
  liveQuery(() => db.kv.bulkGet(['schriftgroesse', 'farben', 'bewegung', 'leistung'])).subscribe(([size, colors, motion, power]) => {
    const f = Number(size?.value ?? 1);
    if (f !== 1) { root.dataset.schrift = 'eigen'; root.style.setProperty('--schrift-faktor', String(f)); } else { delete root.dataset.schrift; root.style.removeProperty('--schrift-faktor'); }
    root.dataset.farben = colors?.value ?? 'normal';
    root.dataset.bewegung = motion?.value ?? 'system';
    root.dataset.leistung = power?.value ?? 'hoch';
  }, (e) => console.warn('Aussehen', e));
}

export default {
  id: 'einstellungen', area: 'zentrale', order: 90, phase: 1, status: 'bereit',
  title: 'Einstellungen', tagline: 'Sichern, Übertragen, Aussehen', icon: Gears,
  view: () => import('./View'),
  commands: [
    { id: 'sichern', label: 'Daten sichern', hint: 'Als ZIP speichern oder einspielen', icon: Vault, run: () => navigate('m/einstellungen/sichern') },
    { id: 'papierkorb', label: 'Papierkorb', hint: 'Gelöschtes zurückholen', icon: Vault, run: () => navigate('m/einstellungen/papierkorb') },
    { id: 'aussehen', label: 'Aussehen ändern', hint: 'Farben, Schriftgröße, Bewegung', icon: Gears, run: () => navigate('m/einstellungen/aussehen') },
  ],
  boot: () => { watchAppearance(); watchFolder(); },
} satisfies ModuleManifest;
