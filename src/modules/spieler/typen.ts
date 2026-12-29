import type { StageView } from '@/core/stage';
import type { Entity, Id } from '@/core/types';
import type { PublicCompanion, PublicRoll } from '@/core/visibility';
import type { FaceCut } from '@/core/portrait';
import type { PublicBildwunsch } from './portraet';
import type { PublicTat, PublicZauber } from './tat';
import type { Move } from '@/modules/raetsel/moves';
import type { FernBlock, FernWunsch, TeilFern } from './fern';

/** What a player may do. The game master sets a default for everybody and exceptions per person. */
export interface Rechte { bewegen: boolean; wuerfeln: boolean; notizen: boolean; bogen: boolean; raetseln: boolean; spielen: boolean; handeln: boolean; kaempfen: boolean; portraet: boolean }
export const RECHTE: Rechte = { bewegen: true, wuerfeln: true, notizen: true, bogen: true, raetseln: true, spielen: true, handeln: true, kaempfen: true, portraet: true };
export const RECHTE_TEXT: { id: keyof Rechte; name: string; text: string }[] = [
  { id: 'bewegen', name: 'Figur bewegen', text: 'Eigene Figur auf der Karte ziehen, so weit sie laufen kann' },
  { id: 'wuerfeln', name: 'Würfeln', text: 'Proben und Schaden vom eigenen Bogen aus würfeln' },
  { id: 'kaempfen', name: 'Kämpfen', text: 'Ziele wählen, zaubern und den eigenen Zug beenden. Schaden bestätigst du' },
  { id: 'bogen', name: 'Bogen ändern', text: 'Trefferpunkte, Zauberplätze und Ressourcen selbst abstreichen' },
  { id: 'portraet', name: 'Porträt schicken', text: 'Ein eigenes Bild für Figur und Begleiter vorschlagen. Du siehst es zuerst' },
  { id: 'raetseln', name: 'Rätsel lösen', text: 'Räder, Hebel und Steine auf der Bühne selbst bedienen' },
  { id: 'spielen', name: 'Mitspielen', text: 'Bei Kneipenspielen selbst würfeln, bieten und Karten legen' },
  { id: 'handeln', name: 'Einkaufen', text: 'Im Laden auf der Bühne Waren vormerken und bei Auktionen bieten' },
  { id: 'notizen', name: 'Notizen teilen', text: 'Einträge für die ganze Gruppe schreiben' },
];
export interface Teilnehmer { id: string; name: string; characterId?: Id | null; online: boolean; bereit: boolean; /** time the hand went up */ hand: number | null; rechte?: Partial<Rechte>; seit: number; /** the game master's own phone, see fern.ts */ fern?: boolean }
export interface Umfrage { id: string; frage: string; optionen: string[]; stimmen: Record<string, number>; offen: boolean }
/** The room as the game master's browser remembers it (setting `spieler:runde`). */
export interface Runde {
  aktiv: boolean; start: number; code: string; secret: string;
  /** address of the relay, empty = the server this page came from */
  server: string;
  /** address the players type, found by the server (LAN) */
  adresse?: string;
  campaignId: Id | null; freieWahl: boolean; rechte: Rechte; teilnehmer: Record<string, Teilnehmer>; umfrage?: Umfrage | null;
  /** opens the remote control once */ fernKey?: string | null;
  /** the fight for which the phones may roll initiative */ initiative?: Id | null;
}
export interface ChatMsg { id: string; at: number; /** player id or 'leitung' */ von: string; name: string; /** empty = everybody, 'leitung' or a player id = private */ an?: string | null; text: string }

/** The parts of a player's projection. Each travels on its own and only when it changed. */
export interface TeilRunde {
  kampagne: string; untertitel?: string;
  du: { id: string; name: string; characterId?: Id | null; bereit: boolean; hand: boolean; rechte: Rechte };
  gruppe: { id: string; name: string; figur?: string; image?: Id | null; online: boolean; bereit: boolean; hand: boolean }[];
  /** heroes nobody plays yet */
  frei: { id: Id; name: string; text: string; image?: Id | null }[];
  freieWahl: boolean;
  umfrage?: { id: string; frage: string; optionen: string[]; meine: number | null; offen: boolean; /** votes per option once the poll is closed */ ergebnis: number[] | null } | null;
}
export interface Zugrecht { tokenId: Id; max: number; grund?: string }
/** Shapes this player may choose, companions, and what a shape costs. */
export interface TeilGestalten { formen: { id: Id; name: string; image?: Id | null; text: string }[]; frei: number; begleiter: PublicCompanion[] }
export interface TeilKarte { id: Id; titel?: string; karte: Entity<'map'>; /** picture with the fog baked in, black where nobody has been */ bild: Id | null; zug: Zugrecht | null; /** companions of the own hero */ zuege?: Zugrecht[] }
/** The fight from one hero's chair. Only what their player may know: who acts is empty while somebody hidden does. */
export interface TeilKampf { runde: number; pause: boolean; dran: boolean; /** next in the visible order */ gleich: boolean; wer?: string; used: { aktion: boolean; bonus: boolean; reaktion: boolean }; /** everybody rolls, and this hero has not yet */ initiative?: boolean }
/** What the names on the sheet mean: spells with their numbers, things in the bag. */
export interface TeilBuch { zauber: PublicZauber[]; dinge: Record<Id, { art?: string; text?: string }> }
export interface Teile { kampf: TeilKampf | null; taten: PublicTat[]; buch: TeilBuch | null; /** the own picture that waits for a yes, or the last answer */ portraet: PublicBildwunsch | null; runde: TeilRunde; buehne: StageView; karte: TeilKarte | null; bogen: Entity<'character'> | null; gestalten: TeilGestalten | null; wissen: Entity<any>[]; chat: ChatMsg[]; wuerfe: PublicRoll[]; zettel: { id: string; at: number; blatt: Entity<any> } | null; /** null for everybody but the game master's own phone */ fern: TeilFern | null; fernwerte: Record<Id, FernBlock> | null }
export type TeilKey = keyof Teile;

/** Wishes of a player. The game master's browser checks and applies them. */
export type Wunsch =
  | { a: 'hallo' } | { a: 'bereit'; an: boolean } | { a: 'hand'; an: boolean }
  | { a: 'chat'; text: string; an?: 'leitung' } | { a: 'wurf'; expr: string; label?: string; mode?: 'normal' | 'vorteil' | 'nachteil' }
  | { a: 'zug'; mapId: Id; tokenId: Id; x: number; y: number } | { a: 'ping'; mapId: Id; x: number; y: number }
  | { a: 'bogen'; d: BogenWunsch } | { a: 'figur'; characterId: Id | null } | { a: 'notiz'; titel: string; text: string }
  | { a: 'tat'; id: string; ziele: Id[]; stufe?: number; mode?: 'normal' | 'vorteil' | 'nachteil' } | { a: 'zugende' } | { a: 'vorrat'; was: 'aktion' | 'bonus' | 'reaktion'; an: boolean } | { a: 'initiative' }
  | { a: 'bild'; id: string; fuer: Id; i: number; n: number; type: string; b: string; /** with the last piece */ cut?: FaceCut }
  | { a: 'gestalt'; id: Id | null } | { a: 'begleiter'; id: Id; schaden?: number; heilung?: number }
  | { a: 'raetsel'; id: Id; zug: Move } | { a: 'spiel'; id: string; zug: unknown } | { a: 'kauf'; id: Id; ware: Id; qty?: number } | { a: 'gebot'; id: Id; betrag: number } | { a: 'stimme'; umfrage: string; wahl: number } | { a: 'asset'; ids: Id[] } | { a: 'fern'; key: string } | { a: 'f'; d: FernWunsch };
export interface BogenWunsch { schaden?: number; heilung?: number; tempHp?: number; platz?: { stufe: number; used: number }; ressource?: { id: Id; used: number }; tod?: { success: number; fail: number }; konzentration?: string | null; inspirationWeg?: boolean; zustand?: { id: string; an: boolean } }
/** Messages of the game master's browser to one player. */
export type Ansage =
  | { a: 'teil'; key: TeilKey; v: any } | { a: 'asset'; id: Id; type: string; i: number; n: number; b: string } | { a: 'ruf'; id: string; text: string }
  | { a: 'nein'; text: string } | { a: 'ping'; mapId: Id; x: number; y: number; by?: string };
