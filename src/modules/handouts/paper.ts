/** Paper, ink and tears as SVG pictures. They are rasterised once by the browser and then cached, no canvas needed. */
export const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' '))}")`;
export const seedOf = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 997; };

export interface PaperOptions { w: number; h: number; seed: number; /** 0 … 100 */ age: number; damage: number; color: string; /** burnt instead of torn */ burnt?: boolean; fibre?: number }
export function paper({ w, h, seed, age, damage, color, burnt, fibre = 0.8 }: PaperOptions): string {
  const a = age / 100, d = damage / 100, inset = 5 + d * 14, warp = 3 + d * 46;
  // holes and bitten corners grow with the damage
  const r = (n: number) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  const bites = d < 0.45 ? '' : Array.from({ length: Math.round((d - 0.35) * 7) }, (_, i) => { const side = Math.floor(r(i) * 4), t = 0.12 + r(i + 20) * 0.76, size = 12 + r(i + 40) * 34 * d; const [cx, cy] = side === 0 ? [t * w, 2] : side === 1 ? [w - 2, t * h] : side === 2 ? [t * w, h - 2] : [2, t * h]; return `<ellipse cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" rx="${(size * 1.3).toFixed(0)}" ry="${size.toFixed(0)}" fill="#000"/>`; }).join('');
  const edge = burnt ? `<feGaussianBlur in="hole" stdDeviation="${(16 + 22 * d).toFixed(0)}" result="b1"/><feFlood flood-color="#4a2408" flood-opacity="${(0.55 + 0.45 * d).toFixed(2)}"/><feComposite in2="b1" operator="in"/><feComposite in2="shape" operator="in" result="brown"/><feGaussianBlur in="hole" stdDeviation="${(3 + 5 * d).toFixed(1)}" result="b2"/><feFlood flood-color="#120703"/><feComposite in2="b2" operator="in"/><feComponentTransfer><feFuncA type="linear" slope="1.9"/></feComponentTransfer><feComposite in2="shape" operator="in" result="black"/><feMerge><feMergeNode in="sheet"/><feMergeNode in="brown"/><feMergeNode in="brown"/><feMergeNode in="black"/></feMerge>`
    : `<feGaussianBlur in="hole" stdDeviation="${(5 + 16 * a).toFixed(0)}" result="b1"/><feFlood flood-color="#5b3712" flood-opacity="${(0.25 + 0.5 * a).toFixed(2)}"/><feComposite in2="b1" operator="in"/><feComposite in2="shape" operator="in" result="brown"/><feGaussianBlur in="hole" stdDeviation="1.1" result="b2"/><feFlood flood-color="#fff6df" flood-opacity=".75"/><feComposite in2="b2" operator="in"/><feComposite in2="shape" operator="in" result="rim"/><feMerge><feMergeNode in="sheet"/><feMergeNode in="brown"/><feMergeNode in="rim"/></feMerge>`;
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <defs><filter id="p" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="${seed}" result="n0"/>
      <feDisplacementMap in="SourceGraphic" in2="n0" scale="${warp.toFixed(0)}" xChannelSelector="R" yChannelSelector="G" result="shape"/>
      <feTurbulence type="fractalNoise" baseFrequency=".0065 .009" numOctaves="4" seed="${seed + 3}" result="n1"/>
      <feColorMatrix in="n1" type="matrix" values="0 0 0 0 .42  0 0 0 0 .25  0 0 0 0 .08  ${(2.4 * a + 0.3).toFixed(2)} 0 0 0 ${(-0.72 - 0.12 * a).toFixed(2)}" result="stain"/>
      <feComposite in="stain" in2="shape" operator="in" result="stain"/>
      <feTurbulence type="fractalNoise" baseFrequency=".09 .16" numOctaves="5" seed="${seed + 9}" result="n2"/>
      <feDiffuseLighting in="n2" surfaceScale="${(fibre * 0.8).toFixed(2)}" lighting-color="#fff" result="light"><feDistantLight azimuth="52" elevation="58"/></feDiffuseLighting>
      <feBlend in="light" in2="shape" mode="multiply" result="lit"/>
      <feComposite in="lit" in2="shape" operator="in" result="lit"/>
      <feColorMatrix in="lit" type="matrix" values="1.17 0 0 0 0 0 1.17 0 0 0 0 0 1.17 0 0 0 0 0 1 0" result="lit"/>
      <feMerge result="sheet"><feMergeNode in="lit"/><feMergeNode in="stain"/></feMerge>
      <feColorMatrix in="shape" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 1" result="hole"/>
      ${edge}
    </filter><mask id="m"><rect width="${w}" height="${h}" fill="#fff"/>${bites}</mask></defs>
    <g filter="url(#p)"><rect x="${inset}" y="${inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" fill="${color}" mask="url(#m)"/></g></svg>`);
}
/** Same torn outline as a mask, for pictures. */
export const tornMask = (w: number, h: number, seed: number, damage: number) => svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><filter id="t" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="${3 + damage * 0.46}" xChannelSelector="R" yChannelSelector="G"/></filter><rect x="${12 + damage * 0.14}" y="${12 + damage * 0.14}" width="${w - 24 - damage * 0.28}" height="${h - 24 - damage * 0.28}" filter="url(#t)"/></svg>`);

/** Ink blots and rings of a mug. */
export const blots = (seed: number, amount: number) => { const r = (n: number) => { const x = Math.sin(seed * 3.77 + n * 41.3) * 9631.7; return x - Math.floor(x); }; const n = Math.round(amount / 22);
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="520" height="720" viewBox="0 0 520 720" preserveAspectRatio="none"><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="16"/></filter><g filter="url(#b)">${amount > 15 ? `<circle cx="${(330 + r(1) * 120).toFixed(0)}" cy="${(480 + r(2) * 120).toFixed(0)}" r="54" fill="none" stroke="#6b3f14" stroke-opacity=".34" stroke-width="7"/><circle cx="${(334 + r(1) * 120).toFixed(0)}" cy="${(484 + r(2) * 120).toFixed(0)}" r="49" fill="#6b3f14" fill-opacity=".07"/>` : ''}${Array.from({ length: n }, (_, i) => { const x = 40 + r(i + 5) * 440, y = 60 + r(i + 15) * 600, s = 4 + r(i + 25) * 13; return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(0)}" fill="#1c1410" fill-opacity=".8"/><circle cx="${(x + s * 1.9).toFixed(0)}" cy="${(y + s).toFixed(0)}" r="${(s / 3.4).toFixed(1)}" fill="#1c1410" fill-opacity=".75"/><circle cx="${(x - s * 1.4).toFixed(0)}" cy="${(y + s * 1.7).toFixed(0)}" r="${(s / 4.5).toFixed(1)}" fill="#1c1410" fill-opacity=".7"/>`; }).join('')}</g></svg>`); };
