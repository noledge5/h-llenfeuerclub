import type { RuleDef } from './def';

const files = import.meta.glob<RuleDef[]>('./[0-9]*.ts', { eager: true, import: 'default' });
/** All built-in rules in reading order. */
export const RULES: RuleDef[] = Object.keys(files).sort().flatMap((k) => files[k]);
