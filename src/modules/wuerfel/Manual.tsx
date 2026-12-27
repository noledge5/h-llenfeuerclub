import { useEffect, useState } from 'react';
import { isDice, parseDice, showDice } from '@/core/dice';
import { Button, Panel } from '@/ui';
import Hand from '~icons/lucide/hand';
import { quickRoll } from './state';
import { useForm } from './Tray';

/** Real dice on the real table: type what they show, the app adds and remembers. */
export function Manual() {
  const f = useForm(), expr = f.formula.trim() && isDice(f.formula) ? f.formula.trim() : '1d20';
  const fields = (parseDice(expr) ?? []).flatMap((t) => (t.flat !== undefined ? [] : Array.from({ length: t.sides === 20 && t.count === 1 && !t.keep && f.mode !== 'normal' ? 2 : t.count }, () => t.sides))).slice(0, 40);
  const key = fields.join(), [vals, setVals] = useState<string[]>([]);
  useEffect(() => setVals([]), [key]);
  const nums = fields.map((_, i) => Number(vals[i])), ok = fields.length > 0 && fields.every((s, i) => vals[i]?.trim() && Number.isInteger(nums[i]) && nums[i] >= 1 && nums[i] <= s);
  const enter = () => { if (!ok) return; quickRoll(expr, { manual: nums, mode: f.mode, openness: f.open, label: 'Echter Wurf' }); setVals([]); };
  return <Panel title="Echte Würfel eintragen" icon={Hand}><div className="stapel">
    <p>Oben stellst du ein, was auf dem Tisch liegt ({showDice(expr)}). Hier tippst du die Augen ein, die App rechnet und merkt sich den Wurf.</p>
    <div className="wu-echt" onKeyDown={(e) => e.key === 'Enter' && enter()}>{fields.map((s, i) => <label key={`${key}${i}`}>W{s}<input className="eingabe" inputMode="numeric" aria-invalid={!!vals[i] && !(nums[i] >= 1 && nums[i] <= s)} style={vals[i] && !(nums[i] >= 1 && nums[i] <= s) ? { borderColor: 'var(--blut)' } : undefined} value={vals[i] ?? ''} onChange={(e) => setVals((v) => { const n = [...v]; n[i] = e.target.value.replace(/\D/g, ''); return n; })} /></label>)}</div>
    <div className="reihe"><Button variant="haupt" disabled={!ok} onClick={enter}>Eintragen</Button>{!ok && <span className="leise">Jedes Feld braucht eine Zahl, die auf dem Würfel steht.</span>}</div>
  </div></Panel>;
}
