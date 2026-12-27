import type { Entity } from '@/core/types';

/** XP budget per character, rules of 2024: low, moderate, high (SRD 5.2, CC BY 4.0). */
export const BUDGET_2024: [number, number, number][] = [[50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]];
/** XP thresholds per character, rules of 2014: easy, medium, hard, deadly. */
export const SCHWELLEN_2014: [number, number, number, number][] = [[25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
const FAKTOREN = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];
/** Multiplier of 2014 for the number of foes, shifted for small and large groups. */
export function faktor2014(gegner: number, helden: number): number {
  if (!gegner) return 1;
  const i = gegner === 1 ? 1 : gegner === 2 ? 2 : gegner <= 6 ? 3 : gegner <= 10 ? 4 : gegner <= 14 ? 5 : 6;
  return FAKTOREN[i + (helden > 0 && helden < 3 ? 1 : helden >= 6 ? -1 : 0)];
}
export interface Urteil { regeln: '2024' | '2014'; xp: number; /** 2014: with multiplier */ gewertet: number; faktor: number; marken: { name: string; xp: number }[]; stufe: string; grad: 0 | 1 | 2 | 3 | 4; warnungen: string[] }
export interface Zeile { cr: number; xp: number; count: number; name: string }

export function beurteile(stufen: number[], gegner: Zeile[], regeln: '2024' | '2014'): Urteil {
  const xp = gegner.reduce((n, g) => n + g.xp * g.count, 0), zahl = gegner.reduce((n, g) => n + g.count, 0), warnungen: string[] = [];
  const zeile = (l: number) => Math.max(0, Math.min(19, Math.round(l) - 1));
  const summe = (t: readonly (readonly number[])[], i: number) => stufen.reduce((n, l) => n + t[zeile(l)][i], 0);
  const hoch = stufen.length ? Math.max(...stufen) : 0;
  for (const g of gegner) if (stufen.length && g.cr > hoch) warnungen.push(`${g.name} hat einen höheren HG als die Stufe der Gruppe. Ein Treffer kann jemanden sofort umwerfen.`);
  if (stufen.length && zahl > stufen.length * 2) warnungen.push('Mehr als zwei Gegner je Held: Die Runden werden lang.');
  if (regeln === '2024') {
    const m = [summe(BUDGET_2024, 0), summe(BUDGET_2024, 1), summe(BUDGET_2024, 2)];
    const grad = !xp ? 0 : xp <= m[0] ? 1 : xp <= m[1] ? 2 : xp <= m[2] ? 3 : 4;
    return { regeln, xp, gewertet: xp, faktor: 1, marken: [{ name: 'Leicht', xp: m[0] }, { name: 'Mittel', xp: m[1] }, { name: 'Schwer', xp: m[2] }], grad, stufe: ['Noch keine Gegner', 'Leicht', 'Mittel', 'Schwer', 'Über dem Budget'][grad], warnungen };
  }
  const f = faktor2014(zahl, stufen.length), g = Math.round(xp * f), m = [0, 1, 2, 3].map((i) => summe(SCHWELLEN_2014, i));
  const grad = !xp ? 0 : g >= m[3] ? 4 : g >= m[2] ? 3 : g >= m[1] ? 2 : 1;
  return { regeln, xp, gewertet: g, faktor: f, marken: ['Leicht', 'Mittel', 'Schwer', 'Tödlich'].map((name, i) => ({ name, xp: m[i] })), grad, stufe: ['Noch keine Gegner', g < m[0] ? 'Sehr leicht' : 'Leicht', 'Mittel', 'Schwer', 'Tödlich'][grad], warnungen };
}
export const stufeVon = (c: Entity<'character'>) => c.data.derived?.level ?? (c.data.classes?.reduce((n, k) => n + (k.level || 0), 0) || 1);
