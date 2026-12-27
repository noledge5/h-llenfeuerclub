import { useEntities, useLog } from '@/core/hooks';
import type { LogEntry } from '@/core/types';
import type { RollEvent } from './types';

export type Span = 'sitzung' | 'alle';
export type RollLog = Omit<LogEntry, 'payload'> & { payload: RollEvent };
/** Start of the running session; without one the last twelve hours count as tonight. */
export function useRolls(span: Span, limit: number): RollLog[] | undefined {
  const running = useEntities('session', { scope: 'kampagne', filter: (s) => s.data.status === 'laeuft' });
  const log = useLog({ type: 'dice.rolled', limit }) as RollLog[] | undefined;
  const from = running?.[0]?.data.startedAt ?? Date.now() - 12 * 3600_000;
  return span === 'alle' ? log : log?.filter((e) => e.at >= from);
}
