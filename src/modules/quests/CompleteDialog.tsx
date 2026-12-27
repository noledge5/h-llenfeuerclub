import { useEffect, useState } from 'react';
import Chest from '~icons/game-icons/locked-chest';
import Coins from '~icons/game-icons/two-coins';
import Star from '~icons/game-icons/star-swirl';
import Trail from '~icons/game-icons/trail';
import Cycle from '~icons/game-icons/cycle';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, Modal, NumberInput, Select, Toggle } from '@/ui';
import { type CompletionPlan, completeQuest, levelForXp, planCompletion } from './logic';

/** Asks once, then does everything: status, reward, next quests. The toast takes it all back. */
export function CompleteDialog({ id, onClose }: { id: Id; onClose: () => void }) {
  const [p, setP] = useState<CompletionPlan>();
  useEffect(() => { void planCompletion(id).then(setP); }, [id]);
  if (!p) return null;
  const run = async () => {
    onClose();
    const undo = await completeQuest(p);
    sound.sfx('erfolg');
    const up = p.heroes.filter((h) => h.xp && levelForXp(h.before + h.xp) > levelForXp(h.before)).map((h) => h.name);
    toast(`„${p.name}“ ist geschafft.${up.length ? ` ${up.join(' und ')} ${up.length === 1 ? 'kann' : 'können'} aufsteigen!` : ''}`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void undo() } });
  };
  return <Modal title={`„${p.name}“ abschließen`} onClose={onClose} width={640} footer={<><Button onClick={onClose}>Noch nicht</Button><Button variant="haupt" onClick={() => void run()}>Abschließen</Button></>}>
    <div className="quests-plan">
      <p>Das passiert jetzt auf einmal. Ändere, was nicht passt.</p>
      {!!p.heroes.length && <section><h4><Star aria-hidden />Erfahrung{p.xpTotal ? ` (${p.xpTotal} EP geteilt durch ${p.heroes.length})` : ''}</h4>{p.heroes.map((h, i) => <div className="zeile" key={h.id}><b>{h.name}</b>{levelForXp(h.before + h.xp) > levelForXp(h.before) && <span style={{ color: 'var(--gut)', fontWeight: 700 }}>steigt auf Stufe {levelForXp(h.before + h.xp)}</span>}<NumberInput label={`EP für ${h.name}`} value={h.xp} min={0} step={25} onChange={(xp) => setP({ ...p, heroes: p.heroes.map((x, j) => (i === j ? { ...x, xp } : x)) })} /></div>)}</section>}
      {!p.heroes.length && p.xpTotal > 0 && <p className="leise">Diese Kampagne hat noch keine Charaktere, die {p.xpTotal} EP werden nur im Protokoll vermerkt.</p>}
      <section><h4><Coins aria-hidden />Gruppenkasse</h4><div className="zeile"><b>Goldmünzen</b><NumberInput label="Gold" value={p.gold} min={0} step={5} onChange={(gold) => setP({ ...p, gold })} /></div></section>
      {!!p.items.length && <section><h4><Chest aria-hidden />Gegenstände</h4>{p.items.map((it, i) => <div className="zeile" key={it.id}><b>{it.name}</b><Select label={`Wer bekommt ${it.name}?`} value={it.to} empty="Noch nicht verteilt" options={p.heroes.map((h) => ({ value: h.id, label: h.name }))} onChange={(to) => setP({ ...p, items: p.items.map((x, j) => (i === j ? { ...x, to: to || null } : x)) })} /></div>)}</section>}
      {!!p.unlocks.length && <section><h4><Trail aria-hidden />Schaltet frei</h4>{p.unlocks.map((u, i) => <div className="zeile" key={u.id}><Toggle checked={u.on} onChange={(on) => setP({ ...p, unlocks: p.unlocks.map((x, j) => (i === j ? { ...x, on } : x)) })}>{u.name}</Toggle></div>)}<Toggle checked={p.reveal} onChange={(reveal) => setP({ ...p, reveal })}>Spielende sehen sie sofort im Journal</Toggle></section>}
      {p.repeatDays !== null && <section><h4><Cycle aria-hidden />Wiederkehrend</h4><div className="zeile"><b>Hängt danach wieder am Brett, Frist in Tagen (0 = nicht mehr)</b><NumberInput label="Tage" value={p.repeatDays} min={0} onChange={(repeatDays) => setP({ ...p, repeatDays })} /></div></section>}
    </div>
  </Modal>;
}
