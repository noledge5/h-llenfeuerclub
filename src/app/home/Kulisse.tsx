import { useEffect, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';

/** Filmed scenes behind the title. A file that is missing takes its choice out of the menu, the painted castle always works. */
const files = import.meta.glob<string>('./video/*.{webm,webp}', { eager: true, query: '?url', import: 'default' });
const file = (id: string, ext: string) => files[`./video/${id}.${ext}`];
export type Startbild = 'burg' | 'taverne' | 'gemalt';
export const STARTBILDER: { value: Startbild; label: string; hint: string }[] = [
  { value: 'burg' as const, label: 'Burg im Höllenfeuer', hint: 'Gefilmt, immer Nacht' }, { value: 'taverne' as const, label: 'Taverne bei Regen', hint: 'Gefilmt, mit Kaminfeuer' }, { value: 'gemalt' as const, label: 'Gemalte Zitadelle', hint: 'Folgt Uhrzeit, Mond und Wetter deiner Kampagne' },
].filter((s) => s.value === 'gemalt' || (file(s.value, 'webm') && file(s.value, 'webp')));
export function useStartbild(): [Startbild, (v: Startbild) => void] { const [v, set] = useSetting<Startbild>('startbild', 'burg'); return [STARTBILDER.some((s) => s.value === v) ? v : 'gemalt', set]; }

export function Kulisse({ art, still }: { art: Exclude<Startbild, 'gemalt'>; still: boolean }) {
  const ref = useRef<HTMLVideoElement>(null), [da, setDa] = useState(false);
  // no work for a picture nobody sees: scrolled away or in another tab
  useEffect(() => {
    const v = ref.current; if (!v) return;
    let seen = true; const go = () => { if (seen && !document.hidden) void v.play().catch(() => undefined); else v.pause(); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }); io.observe(v); document.addEventListener('visibilitychange', go); go();
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', go); };
  }, [art, still]);
  return <div className={`kulisse ${art}`} aria-hidden><img src={file(art, 'webp')} alt="" />{!still && <video ref={ref} key={art} className={da ? 'da' : ''} src={file(art, 'webm')} muted loop playsInline autoPlay preload="auto" disablePictureInPicture tabIndex={-1} onPlaying={() => setDa(true)} />}</div>;
}
