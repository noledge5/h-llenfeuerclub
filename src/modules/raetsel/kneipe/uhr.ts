import { liveQuery, type Subscription } from 'dexie';
import { useApp } from '@/core/store';
import { due, goOn, loadTable } from './tisch';

/** Plays for the house and ends the pauses, wherever the game master is in the app. Windows of the players never do. */
export function bootKneipe() {
  if (typeof location === 'undefined' || location.hash.startsWith('#/spieler')) return;
  let sub: Subscription | null = null, uhr: ReturnType<typeof setTimeout> | undefined;
  const follow = (campaignId: string | null) => {
    sub?.unsubscribe(); clearTimeout(uhr);
    sub = liveQuery(() => loadTable(campaignId)).subscribe({
      next: (t) => { clearTimeout(uhr); const d = t?.auto ? due(t) : null; if (t && d) uhr = setTimeout(() => void goOn(campaignId, t.id, t.n), d.ms); },
      error: (e) => console.error('Kneipenspiel', e),
    });
  };
  let now = useApp.getState().campaignId; follow(now);
  useApp.subscribe((s) => { if (s.campaignId !== now) { now = s.campaignId; follow(now); } });
}
