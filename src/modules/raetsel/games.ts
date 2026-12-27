/** Rules of the tavern games, no DOM. */
export interface Eye { you: number; foe: number; pot: number; turn: 'you' | 'foe'; dice: [number, number]; note: string; over: boolean }
export const EYE_GOAL = 50;
export const eyeStart = (): Eye => ({ you: 0, foe: 0, pot: 0, turn: 'you', dice: [6, 6], note: 'Du beginnst. Wirf die Würfel.', over: false });
/** One 1 loses the pot, two ones (dragon eyes) lose everything. */
export function eyeRoll(s: Eye, a: number, b: number): Eye {
  if (s.over) return s;
  const other = s.turn === 'you' ? 'foe' : 'you', who = s.turn === 'you' ? 'Du verlierst' : 'Der Wirt verliert';
  if (a === 1 && b === 1) return { ...s, dice: [a, b], [s.turn]: 0, pot: 0, turn: other, note: `Drachenaugen! ${who} alles.` };
  if (a === 1 || b === 1) return { ...s, dice: [a, b], pot: 0, turn: other, note: `Der Drache blinzelt. ${who} den Topf.` };
  return { ...s, dice: [a, b], pot: s.pot + a + b, note: `${a} und ${b}: Im Topf liegen ${s.pot + a + b}.` };
}
export function eyeHold(s: Eye): Eye {
  if (s.over || !s.pot) return s;
  const total = s[s.turn] + s.pot, over = total >= EYE_GOAL, name = s.turn === 'you' ? 'Du sicherst' : 'Der Wirt sichert';
  return { ...s, [s.turn]: total, pot: 0, over, turn: over ? s.turn : s.turn === 'you' ? 'foe' : 'you', note: over ? (s.turn === 'you' ? 'Du gewinnst die Runde!' : 'Der Wirt gewinnt und grinst.') : `${name} ${s.pot}.` };
}
/** The host keeps rolling up to a limit that depends on temper and score. */
export const eyeWants = (s: Eye, greedy: boolean) => s.foe + s.pot < EYE_GOAL && s.pot < (greedy ? 24 : 16) + (s.you > 40 ? 8 : 0);

/** Lock picking: the pin swings, a tap must meet the window. DC and bonus set width and speed. */
export const pinCount = (dc: number) => Math.max(3, Math.min(7, Math.round(dc / 4) + 1));
export const windowSize = (dc: number, bonus: number) => Math.max(.07, Math.min(.42, .24 + (bonus - (dc - 10)) * .018));
export const pinSpeed = (dc: number, pin: number) => .45 + dc * .018 + pin * .08;
/** Triangle wave 0…1 */
export const swing = (t: number, speed: number) => { const x = (t * speed) % 2; return x < 1 ? x : 2 - x; };
