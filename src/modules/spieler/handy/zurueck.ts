import { useEffect, useRef } from 'react';

/** The back button of a phone closes what is open instead of leaving the round. Every open thing is one step in the history. */
const stapel: (() => void)[] = [];
let still = 0;
if (typeof window !== 'undefined') addEventListener('popstate', () => { if (still) still--; else stapel.pop()?.(); });
export function useZurueck(offen: boolean, zu: () => void) {
  const ref = useRef(zu); ref.current = zu;
  useEffect(() => {
    if (!offen) return;
    const f = () => ref.current();
    stapel.push(f); history.pushState(null, '', location.hash);
    // closed on the page itself: take the step back out
    return () => { const i = stapel.indexOf(f); if (i < 0) return; stapel.splice(i, 1); still++; history.back(); };
  }, [offen]);
}
