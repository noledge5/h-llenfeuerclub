import { lazy } from 'react';
import { openEntity } from '@/core/router';
import { toast } from '@/core/store';
import type { ModuleManifest } from '@/core/registry';
import Board from '~icons/game-icons/wooden-sign';
import Flag from '~icons/game-icons/flag-objective';
import { watchDeadlines } from './logic';

export default {
  id: 'quests', area: 'planen', order: 20, phase: 2, status: 'bereit',
  title: 'Quests & Journal', tagline: 'Ziele, Belohnungen, Hinweise', icon: Board,
  view: () => import('./QuestsView'),
  kinds: ['quest'], counts: ['quest'],
  create: [{ kind: 'quest', label: 'Quest' }, { kind: 'note', label: 'Hinweis für Spielende', init: { tags: ['hinweis'] } }],
  commands: [{ id: 'spielerjournal', label: 'Spielerjournal öffnen', hint: 'Was die Gruppe weiß', icon: Flag, run: () => { location.hash = '#/m/quests?ansicht=journal'; } }],
  widgets: [{ id: 'quests', title: 'Aktive Quests', icon: Flag, w: 4, h: 4, component: lazy(() => import('./QuestWidget')) }],
  boot: () => { watchDeadlines((q) => toast(`Frist abgelaufen: ${q.name}`, { tone: 'warnung', action: { label: 'Ansehen', run: () => void openEntity(q.id) } })); },
} satisfies ModuleManifest;
