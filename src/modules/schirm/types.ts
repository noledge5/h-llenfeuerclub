import type { Id } from '@/core/types';

/** One window on the DM screen. x, w = share of the screen width, y, h = share of its height (y + h may exceed 1: the screen scrolls). */
export interface Win { key: string; widget: string; x: number; y: number; w: number; h: number; z: number; min?: boolean }
export type PresetId = 'erkundung' | 'kampf' | 'gespraech' | 'reise';
export interface LayoutData { windows: Win[]; preset?: PresetId; order?: number; [k: string]: any }
declare module '@/core/types' { interface DataMap { layout: LayoutData } }

/** Settings of the DM screen, per campaign. Shared by all windows through the database. */
export interface ScreenState { active: string; before?: string; autoFight: boolean; autoBack: boolean; snap: boolean }
export const SCREEN: ScreenState = { active: 'erkundung', autoFight: true, autoBack: true, snap: true };
export const screenKey = (campaign: Id | null) => `schirm:${campaign}`;
