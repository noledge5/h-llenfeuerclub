import type { GenSpec, Tables } from '../engine';
import { leute } from './leute';
import type { Pack } from './util';

export const PACKS: Pack[] = [leute];
export const TABLES: Tables = Object.assign({}, ...PACKS.map((p) => p.tables));
export const SPECS: Record<string, GenSpec> = Object.assign({}, ...PACKS.map((p) => p.specs));
