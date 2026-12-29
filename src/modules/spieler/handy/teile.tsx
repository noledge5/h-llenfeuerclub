import type { ComponentProps, ReactNode } from 'react';
import { signed } from '@/core/rules';
import { Modal } from '@/ui';
import type { Wunsch } from '../typen';
import { useZurueck } from './zurueck';

/** False when it could not be sent. */
export type Bitte = (w: Wunsch) => boolean;
export type Modus = 'normal' | 'vorteil' | 'nachteil';
/** Asks for a roll. `danach`: the damage that belongs to an attack, offered on the result. */
export type Wurfbitte = (expr: string, label: string, mode?: Modus, danach?: { expr: string; label: string }) => void;
export const W = (dice: string) => dice.replace(/d(?=\d)/gi, 'W').replace(/-/g, '−');
export const d20 = (bonus: number) => `1d20${bonus ? signed(bonus).replace('−', '-') : ''}`;
export const wuerfelbar = (expr: string) => /d\d/i.test(expr);
export const meter = (n: number) => `${n.toLocaleString('de-DE')} m`;
/** A sheet from the bottom edge, where the thumb is. The back button closes it. */
export function Blende(p: ComponentProps<typeof Modal>): ReactNode { useZurueck(true, p.onClose); return <Modal {...p} />; }
