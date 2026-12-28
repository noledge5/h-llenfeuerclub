import { db } from '@/core/db';
import { isDice, roll } from '@/core/dice';
import { setStage } from '@/core/stage';
import type { Id } from '@/core/types';
import { optionen, rueckgaengig, tu } from '@/modules/kampf/aktionen';
import * as L from '@/modules/kampf/logik';
import { AMBIENCE, MOODS } from '@/modules/klang/catalog';
import { playMusic, setLayer, setLevel, setMuted, useKlang } from '@/modules/klang/engine';
import { spieleAuftrittMit } from './auftritt';
import { CONDITION_IDS, type FernWunsch, type TeilFern } from './fern';
import { laufenderKampf } from './lokal';

export const klangTeil = (): TeilFern['klang'] => { const k = useKlang.getState(); return { musik: k.music?.id ?? null, titel: k.music?.title ?? null, umgebung: k.layers.map((l) => l.id), stumm: k.muted, laut: Math.round(k.levels.master * 100) }; };
const zahl = (n: unknown, max: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0);

/** Applies a wish of the remote control. Every value is checked, although it comes from the game master's own phone. */
export async function fernTat(campaignId: Id | null, w: FernWunsch, zeigeWurf: (w: NonNullable<TeilFern['wurf']>) => void): Promise<string | undefined> {
  const kampf = async () => laufenderKampf(campaignId);
  switch (w?.k) {
    case 'naechster': { const k = await kampf(), o = await optionen(); if (!k) return 'Gerade läuft kein Kampf.'; await tu(k.id, (s) => L.naechster(s, Date.now(), { dauern: o.dauern, wellen: o.wellen })); return; }
    case 'voriger': { const k = await kampf(); if (k) await tu(k.id, (s) => L.voriger(s)); return; }
    case 'zurueck': { const k = await kampf(); if (k && !(await rueckgaengig(k.id))) return 'Es gibt nichts zurückzunehmen.'; return; }
    case 'schaden': case 'heilung': { const k = await kampf(), n = zahl(w.n, 999); if (k && n && k.data.combatants.some((c) => c.id === w.id)) await tu(k.id, (s) => (w.k === 'schaden' ? L.schaden(s, w.id, n) : L.heile(s, w.id, n))); return; }
    case 'zustand': { const k = await kampf(); if (k && CONDITION_IDS.includes(w.z) && k.data.combatants.some((c) => c.id === w.id)) await tu(k.id, (s) => (w.an ? L.setzeZustand(s, w.id, w.z) : L.entferneZustand(s, w.id, w.z))); return; }
    case 'buehne': if (['titel', 'pause', 'schwarz'].includes(w.m)) await setStage({ mode: w.m, entityId: null, assetId: null, title: undefined, text: undefined, camera: null }); return;
    case 'karte': { const m = await db.entities.get(String(w.id)); if (m?.kind === 'map' && !m.deletedAt && m.campaignId === campaignId) await setStage({ mode: 'karte', mapId: m.id, entityId: null, assetId: null, title: undefined, text: undefined, camera: null }); return; }
    case 'auftritt': if (campaignId && !(await spieleAuftrittMit(campaignId, String(w.id)))) return 'Diese Szenenkarte gibt es nicht mehr.'; return;
    case 'musik': if (w.id === null || MOODS.some((m) => m.id === w.id)) await playMusic(w.id); return;
    case 'umgebung': if (AMBIENCE.some((a) => a.id === w.id)) setLayer(w.id, w.an ? 0.7 : 0); return;
    case 'stumm': setMuted(!!w.an); return;
    case 'laut': setLevel('master', zahl(w.n, 100) / 100); return;
    case 'wurf': {
      const expr = String(w.expr ?? ''); if (expr.length > 60 || !isDice(expr) || (expr.match(/\d+(?=[dw])/gi) ?? []).some((n) => Number(n) > 60)) return 'Diese Würfel kenne ich nicht.';
      const label = String(w.label ?? '').slice(0, 60), r = roll(expr, { label: label || undefined, secret: true, by: 'Spielleitung' });
      zeigeWurf({ id: r.id, label: label || expr.replace(/d(?=\d)/g, 'W'), total: r.total, augen: r.dice.map((d) => d.value).join(', ') }); return;
    }
  }
  return;
}
