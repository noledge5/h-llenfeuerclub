import type { ConditionId, DamageType, EncounterData, Id, StatBlock } from '@/core/types';

/** Additions of the combat module to the shared shapes. All optional, other modules may ignore them. */
declare module '@/core/types' {
  interface Combatant {
    /** DEX modifier, breaks ties in the initiative order */
    dex?: number;
    /** position among equal initiative after a manual move */
    rank?: number;
    /** line of the encounter this creature comes from */
    foeId?: Id;
    wave?: number;
    stable?: boolean;
    fled?: boolean;
    xp?: number;
    cr?: number;
    boss?: boolean;
    /** legendary actions per round */
    legendary?: number;
    /** AC was changed by hand, the character sheet does not overwrite it */
    acHand?: boolean;
    /** metres per turn */
    speed?: number;
    resist?: DamageType[];
    immune?: DamageType[];
    vulnerable?: DamageType[];
    immuneConditions?: ConditionId[];
    /** combatant id of the last attacker, for the foe hints */
    lastFoe?: Id;
    /** CON saving throw, for concentration checks */
    conSave?: number;
  }
  interface CombatState {
    /** waves that are not on the field yet. Kept apart so that no player view can show them. */
    reserve?: Reserve[];
    turnAt?: number;
    pausedAt?: number | null;
    /** total pause so far, ms */
    pausedMs?: number;
    boss?: boolean;
    goal?: string;
    timeLimit?: number | null;
    flee?: string;
    hazards?: string[];
    loot?: EncounterData['loot'];
    victory?: boolean;
    handedOut?: boolean;
  }
}
export interface Reserve { wave: number; /** joins at the start of this round; null = by hand */ round: number | null; text?: string; combatants: import('@/core/types').Combatant[] }
export type { StatBlock };
