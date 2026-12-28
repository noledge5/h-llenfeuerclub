import { renderToStaticMarkup } from 'react-dom/server';
import { complete } from './design';
import { BODY, Defs, Shapes } from './Figure';
import type { Layer } from './geo';
import { buildFigure } from './koerper';

/** The drawing of a figure taken apart, one picture per layer. The 3D table casts its miniatures from these. */
export interface FigureLayer { name: Layer; svg: string }
export interface FigureLayers { layers: FigureLayer[]; /** window of all pictures in units of the drawing: x, y, width, height; the feet stand at y = 0 */ box: [number, number, number, number]; /** units from the ground to the top of the head */ height: number; lying: boolean; glow: string | null }

export function figureLayers(design: Record<string, any>): FigureLayers {
  const d = complete(design), b = buildFigure(d); let x0 = -60, x1 = 60, y0 = -100, y1 = 20;
  for (const l of BODY) for (const s of b.stack[l]) if (s.k !== 'schein') { const n = s.d.match(/-?[\d.]+/g) ?? []; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, +n[i]); x1 = Math.max(x1, +n[i]); y0 = Math.min(y0, +n[i + 1]); y1 = Math.max(y1, +n[i + 1]); } }
  const pad = 14; if (d.spiegeln) [x0, x1] = [-x1, -x0];
  const box: FigureLayers['box'] = [Math.floor(x0 - pad), Math.floor(y0 - pad), Math.ceil(x1 - x0 + 2 * pad), Math.ceil(y1 - y0 + 2 * pad)];
  const layers = BODY.filter((l) => b.stack[l].length > 0).map((name) => {
    // a soft glow is light and no body
    const list = b.stack[name].filter((s) => s.k !== 'schein');
    return { name, svg: renderToStaticMarkup(<svg xmlns="http://www.w3.org/2000/svg" viewBox={box.join(' ')} width={box[2]} height={box[3]}>{list.some((s) => s.tex) && <Defs id={name} />}<g transform={d.spiegeln ? 'scale(-1 1)' : undefined}><Shapes list={list} id={name} /></g></svg>) };
  });
  return { layers, box, height: b.height, lying: b.lying, glow: d.effekt !== 'keiner' ? d.effektFarbe : null };
}
