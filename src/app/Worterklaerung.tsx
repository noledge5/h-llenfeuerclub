import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { erklaere, type Wort } from '@/core/hilfe';
import { useSetting } from '@/core/hooks';

/** One listener for the whole app: rest the mouse on "RK" or "Initiative" and a small card says what it means. */
export function Worterklaerung() {
  const [on] = useSetting('woerter', true), [card, setCard] = useState<{ words: Wort[]; at: DOMRect } | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) { setCard(null); return; }
    let timer = 0, current: Element | null = null;
    const hide = () => { clearTimeout(timer); current = null; setCard(null); };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      let el = e.target as Element | null, words: Wort[] = [];
      // links of the frame say what they are themselves; rule words and titles bring their own card
      if (!el?.closest || el.closest('input, textarea, select, [contenteditable=true], .leiste, .kopf, .regel-hof, .hilfe, .tore, .atlas, [title]')) { if (current) hide(); return; }
      for (let i = 0; i < 3 && el && !words.length; i++, el = el.parentElement) { const t = el.textContent ?? ''; if (t.length > 60) break; words = erklaere(t); if (words.length) break; }
      if (!words.length || !el) { hide(); return; }
      if (el === current) return;
      hide(); current = el; const target = el;
      timer = window.setTimeout(() => { if (target.isConnected) setCard({ words: words.slice(0, 3), at: target.getBoundingClientRect() }); }, 450);
    };
    const opts = { capture: true, passive: true };
    addEventListener('pointerover', over, opts); addEventListener('pointerdown', hide, opts); addEventListener('scroll', hide, opts); addEventListener('keydown', hide, opts); addEventListener('hashchange', hide);
    return () => { clearTimeout(timer); removeEventListener('pointerover', over, opts); removeEventListener('pointerdown', hide, opts); removeEventListener('scroll', hide, opts); removeEventListener('keydown', hide, opts); removeEventListener('hashchange', hide); };
  }, [on]);
  useLayoutEffect(() => {
    const c = box.current; if (!c || !card) return;
    try { c.showPopover?.(); } catch { /* already open */ }
    const b = c.getBoundingClientRect(), a = card.at, below = a.bottom + 8 + b.height < innerHeight - 8;
    c.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, a.left + a.width / 2 - b.width / 2))}px`; c.style.top = `${below ? a.bottom + 8 : Math.max(8, a.top - 8 - b.height)}px`;
  }, [card]);
  if (!card) return null;
  return <div ref={box} className="wort-karte" role="tooltip" popover="manual">{card.words.map((w) => [<b key={w.wort}>{w.wort}{w.kurz ? ` (${w.kurz})` : ''}</b>, <p key={`${w.wort}-t`}>{w.text}</p>])}</div>;
}
