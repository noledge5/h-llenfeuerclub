import { on } from '@/core/bus';
import { db } from '@/core/db';
import type { ModuleManifest } from '@/core/registry';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import Icon from '~icons/game-icons/sands-of-time';
import { passed } from './scale';

export default {
  id: 'zeitleiste', area: 'welt', order: 40, title: 'Zeitleiste', tagline: 'Was war, was ist, was kommt', icon: Icon, phase: 2, status: 'bereit',
  view: () => import('./View'),
  kinds: ['event'], counts: ['event'],
  create: [{ kind: 'event', label: 'Ereignis' }],
  boot: () => {
    on('time.advanced', async ({ time, oldTime }, msg) => {
      // the log knows real time only, these marks tell which ingame time it was
      await db.log.add({ at: msg.at, campaignId: msg.campaignId, type: 'time.advanced', payload: { time, oldTime } });
      if (time <= oldTime) return;
      const events = (await db.entities.where('[campaignId+kind]').equals([msg.campaignId ?? '', 'event']).toArray()).filter((e) => !e.deletedAt) as Entity<'event'>[];
      for (const e of passed(events, oldTime, time).sort((a, b) => a.data.time - b.data.time).slice(0, 3)) toast(`Jetzt fällig: ${e.name}`, { tone: 'warnung', action: { label: 'Ansehen', run: () => { location.hash = `#/m/zeitleiste/${e.id}`; } } });
    });
  },
} satisfies ModuleManifest;
