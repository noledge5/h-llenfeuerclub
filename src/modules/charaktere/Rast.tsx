import { useState } from 'react';
import Fire from '~icons/game-icons/campfire';
import Moon from '~icons/game-icons/night-sleep';
import { emit } from '@/core/bus';
import { roll } from '@/core/dice';
import { mod, signed } from '@/core/rules';
import { toast } from '@/core/store';
import { Button, Modal } from '@/ui';
import { edition, longRest, shortRest, totalLevel } from './regeln';
import { change, type Hero } from './teile';

export function Rast({ hero, onClose }: { hero: Hero; onClose: () => void }) {
  const d = hero.data, con = mod(d.abilities.con), free = totalLevel(d) - (d.hitDiceUsed ?? 0), dice = [...new Set(d.classes.map((c) => c.hitDie))].sort((a, b) => b - a);
  const [rolls, setRolls] = useState<number[]>([]), left = free - rolls.length, sum = rolls.reduce((s, r) => s + r, 0);
  const spend = (die: number) => { const r = roll(`1d${die}${con ? signed(con).replace('−', '-') : ''}`, { label: 'Trefferwürfel', characterId: hero.id, by: hero.name }); setRolls([...rolls, Math.max(edition(d) === '2024' ? 1 : 0, r.total)]); };
  const short = async () => { await change(hero.id, (c) => shortRest(c, rolls.length, sum)); emit('rest.short', { characterIds: [hero.id] }); if (sum) emit('creature.healed', { entityId: hero.id, name: hero.name, amount: sum, hp: Math.min(d.maxHp, d.hp + sum), maxHp: d.maxHp }); toast(sum ? `Kurze Rast: ${sum} TP geheilt.` : 'Kurze Rast beendet.', { tone: 'gut' }); onClose(); };
  const long = async () => { await change(hero.id, longRest); emit('rest.long', { characterIds: [hero.id] }); toast(`${hero.name} ist ausgeruht.`, { tone: 'gut' }); onClose(); };
  return <Modal title="Rast einlegen" width={760} onClose={onClose}><div className="cb-rasten">
    <section><Fire aria-hidden /><h3>Kurze Rast</h3><p>Eine Stunde verschnaufen. Gib Trefferwürfel aus und heile. Kräfte mit kurzer Rast kommen zurück.</p>
      <p className="cb-rastwert"><b>{Math.min(d.maxHp, d.hp + sum)}</b> von {d.maxHp} TP{!!rolls.length && <span> ({rolls.join(' + ')})</span>}</p>
      <div className="reihe">{dice.map((die) => <Button key={die} disabled={left <= 0 || d.hp + sum >= d.maxHp} onClick={() => spend(die)}>W{die} {con ? signed(con) : ''} würfeln</Button>)}</div><p className="leise">{left} von {totalLevel(d)} Trefferwürfeln übrig</p>
      <Button variant="haupt" onClick={() => void short()}>Kurze Rast abschließen</Button></section>
    <section><Moon aria-hidden /><h3>Lange Rast</h3><p>Acht Stunden Schlaf. Alle TP, Zauberplätze und Kräfte kommen zurück, {edition(d) === '2024' ? 'dazu alle Trefferwürfel' : 'dazu die Hälfte der Trefferwürfel'}. Erschöpfung sinkt um eine Stufe.</p><Button variant="haupt" disabled={d.hp <= 0} onClick={() => void long()}>Lange Rast abschließen</Button>{d.hp <= 0 && <p className="leise">Bei 0 TP bringt eine lange Rast nichts. Heile zuerst mindestens 1 TP.</p>}</section>
  </div></Modal>;
}
