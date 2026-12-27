import type { CSSProperties } from 'react';

/** Flat picture of a die: outline, facets, number. Used wherever no 3D runs. */
const S: Record<number, { outline: string; facets: string; y: number; f: number }> = {
  4: { outline: '50,7 95,86 5,86', facets: 'M50 7L50 58M5 86L50 58M95 86L50 58', y: 67, f: 34 },
  6: { outline: '14,14 86,14 86,86 14,86', facets: 'M14 14L24 24M86 14L76 24M86 86L76 76M14 86L24 76M24 24H76V76H24Z', y: 51, f: 40 },
  8: { outline: '50,3 91,27 91,73 50,97 9,73 9,27', facets: 'M50 3L9 73H91Z', y: 54, f: 32 },
  10: { outline: '50,4 95,42 95,58 50,96 5,58 5,42', facets: 'M50 4L22 56L50 70L78 56ZM22 56L5 50M78 56L95 50M50 70V96', y: 46, f: 30 },
  12: { outline: '50,3 79,12 97,37 97,63 79,88 50,97 21,88 3,63 3,37 21,12', facets: 'M50 20L78 41L68 74H32L22 41ZM50 20V3M78 41L97 37M68 74L79 88M32 74L21 88M22 41L3 37', y: 52, f: 32 },
  20: { outline: '50,3 91,26 91,74 50,97 9,74 9,26', facets: 'M50 20L77 66H23ZM50 20V3M50 20L9 26M50 20L91 26M77 66L91 26M77 66L91 74M77 66L50 97M23 66L9 26M23 66L9 74M23 66L50 97', y: 53, f: 27 },
};
const shape = (sides: number) => S[sides] ?? (sides === 100 ? S[10] : sides < 6 ? S[6] : S[20]);

export function DieShape({ sides, value, dropped, size = 44, tone, className, style }: { sides: number; value?: number | string; dropped?: boolean; size?: number; /** hoch = highest face, tief = 1 */ tone?: 'hoch' | 'tief'; className?: string; style?: CSSProperties }) {
  const s = shape(sides), text = value === undefined ? '' : String(value);
  return <svg className={`wu-figur${dropped ? ' weg' : ''}${tone ? ` ${tone}` : ''}${className ? ` ${className}` : ''}`} style={style} viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={text ? `W${sides}: ${text}${dropped ? ', zählt nicht' : ''}` : `W${sides}`}>
    <polygon points={s.outline} className="wu-figur-rand" />
    <path d={s.facets} className="wu-figur-kante" />
    {text && <text x="50" y={s.y} fontSize={text.length > 2 ? s.f * 0.74 : s.f} textAnchor="middle" dominantBaseline="central">{text}</text>}
    {dropped && <path d="M14 86L86 14" className="wu-figur-strich" />}
  </svg>;
}
export const dieTone = (d: { sides: number; value: number; dropped?: boolean }) => (d.dropped || d.sides < 4 ? undefined : d.value === d.sides ? 'hoch' as const : d.value === 1 ? 'tief' as const : undefined);
