import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';
import { sound } from '@/core/sound';
import type { DiceArena } from './arena';
import { shownDice } from './logic';
import type { RollEvent } from './types';

export type Phase = 'leer' | 'rollt' | 'fertig' | 'geht';
let webgl: boolean | undefined;
export function hasWebgl(): boolean {
  if (webgl === undefined) try { const c = document.createElement('canvas').getContext('webgl2'); webgl = !!c; c?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { webgl = false; }
  return webgl;
}
export const wantsCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useDiceSkin = () => useSetting<string>('wuerfel-satz', 'obsidian');
export const useDice3d = () => useSetting<boolean>('wuerfel-3d', true);

/**
 * Runs one roll: 3D dice in `host` when the device can and wants it, otherwise a short 2D tumble.
 * `stay` keeps dice and result on the table until the next roll.
 */
export function useShow(host: RefObject<HTMLElement | null>, rolls: RollEvent[] | null, at: number, o: { stay?: boolean; surface?: boolean; skin?: string; onDone?: () => void; /** false = players see a blind roll without numbers */ open?: boolean }) {
  // The phase belongs to one roll. A new roll counts as rolling from its first frame, otherwise its result flashes up before the dice move.
  const [state, setState] = useState<{ phase: Phase; rolls: RollEvent[] | null; at: number }>({ phase: 'leer', rolls: null, at: -1 }), current = useRef({ rolls, at });
  const setPhase = (p: Phase) => setState({ phase: p, ...current.current });
  const phase: Phase = state.rolls === rolls && state.at === at ? state.phase : rolls?.length ? 'rollt' : 'leer';
  const [on3d] = useDice3d(), [chosen] = useDiceSkin(), skin = o.skin ?? chosen;
  const arena = useRef<DiceArena | null>(null), timers = useRef<ReturnType<typeof setTimeout>[]>([]), run = useRef(0);
  const opt = useRef(o); opt.current = o;
  const later = (ms: number, f: () => void) => { timers.current.push(setTimeout(f, ms)); };
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const flat = !on3d || !hasWebgl() || wantsCalm();

  const settle = useCallback(() => {
    setPhase('fertig');
    if (opt.current.stay) return;
    const n = rolls?.length ?? 1;
    later(2600 + Math.min(2600, (n - 1) * 500), () => { setPhase('geht'); arena.current?.fade(); later(420, () => { setPhase('leer'); opt.current.onDone?.(); }); });
  }, [rolls]);

  useEffect(() => {
    clear(); current.current = { rolls, at };
    const id = ++run.current;
    if (!rolls?.length) { setPhase('leer'); arena.current?.clear(); return; }
    setPhase('rollt');
    const dice = shownDice(rolls), hidden = opt.current.open === false && rolls.every((r) => r.blind);
    if (flat || hidden || !dice.length) { sound.sfx('wuerfel', { volume: 0.8 }); arena.current?.clear(); later(wantsCalm() ? 60 : 650, settle); return; }
    void (async () => {
      try {
        const { DiceArena: Arena } = await import('./arena');
        if (id !== run.current || !host.current) return;
        if (!arena.current || arena.current.gone) arena.current = new Arena(host.current, { surface: opt.current.surface });
        await arena.current.throw(dice, skin, { crit: rolls.length === 1 ? rolls[0].crit : undefined, onHit: (v) => sound.sfx('wuerfel', { volume: v }) });
        if (id === run.current) settle();
      } catch (e) { console.warn('Würfel ohne 3D', e); webgl = false; if (id === run.current) settle(); }
    })();
    return clear;
  }, [at, rolls]);
  // the big table lies there before the first roll
  useEffect(() => {
    if (!o.surface || flat) return;
    void import('./arena').then(({ DiceArena: Arena }) => { if (host.current && !arena.current) arena.current = new Arena(host.current, { surface: true }); }).catch(() => undefined);
  }, [flat]);
  useEffect(() => () => { run.current++; clear(); arena.current?.dispose(); arena.current = null; }, []);

  /** first tap: straight to the result, second tap: away */
  const skip = useCallback(() => {
    if (phase === 'rollt') { if (arena.current && !flat) arena.current.finish(); else { clear(); settle(); } }
    else if (phase === 'fertig' && !opt.current.stay) { clear(); setPhase('geht'); arena.current?.fade(); later(260, () => { setPhase('leer'); opt.current.onDone?.(); }); }
  }, [phase, flat, settle]);
  return { phase, skip, flat };
}

