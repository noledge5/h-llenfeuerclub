/** Rules of picking a lock, no DOM. */
/** The pin swings, a tap must meet the window. DC and bonus set width and speed. */
export const pinCount = (dc: number) => Math.max(3, Math.min(7, Math.round(dc / 4) + 1));
export const windowSize = (dc: number, bonus: number) => Math.max(.07, Math.min(.42, .24 + (bonus - (dc - 10)) * .018));
export const pinSpeed = (dc: number, pin: number) => .45 + dc * .018 + pin * .08;
/** Triangle wave 0…1 */
export const swing = (t: number, speed: number) => { const x = (t * speed) % 2; return x < 1 ? x : 2 - x; };
