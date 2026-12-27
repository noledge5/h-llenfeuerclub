import type { GenSpec, Tables } from '../engine';
import { abenteuer } from './abenteuer';
import { dinge } from './dinge';
import { leute } from './leute';
import { magie } from './magie';
import { natur } from './natur';
import { orte } from './orte';
import type { Pack } from './util';

export const PACKS: Pack[] = [leute, orte, abenteuer, dinge, magie, natur];
export const TABLES: Tables = Object.assign({}, ...PACKS.map((p) => p.tables));
export const SPECS: Record<string, GenSpec> = Object.assign({}, ...PACKS.map((p) => p.specs));
