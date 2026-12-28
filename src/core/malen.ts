/** Small helpers for drawn scenes (ships, town). */
export const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The same number always gives the same "random" value from 0 to 1, so a picture looks alike every time. */
export const scatter = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const mix = (a: string, b: string, t: number) => { const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('')}`; };
export const many = <T,>(n: number, f: (i: number) => T) => Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => f(i));
export const GREY = ['regen', 'gewitter', 'sturm', 'nebel', 'schnee', 'wolkig', 'asche'];
/** Colours of a drawing by night and under a grey sky. */
export const tint = (night: boolean, weather = 'klar') => { const grey = GREY.includes(weather); return (h: string) => { const x = /^#[0-9a-f]{6}$/i.test(h) ? h : '#a83a3a', g = grey ? mix(x, night ? '#1c1f38' : '#8b95a3', night ? 0.2 : 0.26) : x; return night ? mix(g, '#17163a', 0.6) : g; }; };
