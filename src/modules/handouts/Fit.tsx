import { type ReactNode, useEffect, useRef, useState } from 'react';
/** Gives the scale at which a prop of `width` px fits the space, at most `max`. */
export function Fit({ width, max = 1, children, className }: { width: number; max?: number; children: (scale: number) => ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [k, setK] = useState(0);
  useEffect(() => { const el = ref.current!; const o = new ResizeObserver(() => setK(Math.min(max, el.clientWidth / width))); o.observe(el); return () => o.disconnect(); }, [width, max]);
  return <div ref={ref} className={className} style={{ width: '100%', display: 'grid', justifyItems: 'center' }}>{k > 0 && children(k)}</div>;
}
