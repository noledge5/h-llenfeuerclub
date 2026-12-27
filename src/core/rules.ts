import type { Ability, ConditionId, DamageType, Size } from './types';

/** Shared rule facts (SRD 5.1 / 5.2, CC BY 4.0) with German labels. */
export const ABILITIES: { id: Ability; name: string; short: string }[] = [
  { id: 'str', name: 'Stärke', short: 'STR' }, { id: 'dex', name: 'Geschicklichkeit', short: 'GES' }, { id: 'con', name: 'Konstitution', short: 'KON' },
  { id: 'int', name: 'Intelligenz', short: 'INT' }, { id: 'wis', name: 'Weisheit', short: 'WEI' }, { id: 'cha', name: 'Charisma', short: 'CHA' },
];
export const abilityName = (a: Ability) => ABILITIES.find((x) => x.id === a)!.name;
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const signed = (n: number) => (n < 0 ? `−${Math.abs(n)}` : `+${n}`);

export const SKILLS: { id: string; name: string; ability: Ability }[] = [
  { id: 'akrobatik', name: 'Akrobatik', ability: 'dex' }, { id: 'arkane-kunde', name: 'Arkane Kunde', ability: 'int' }, { id: 'athletik', name: 'Athletik', ability: 'str' },
  { id: 'auftreten', name: 'Auftreten', ability: 'cha' }, { id: 'einschuechtern', name: 'Einschüchtern', ability: 'cha' }, { id: 'fingerfertigkeit', name: 'Fingerfertigkeit', ability: 'dex' },
  { id: 'geschichte', name: 'Geschichte', ability: 'int' }, { id: 'heilkunde', name: 'Heilkunde', ability: 'wis' }, { id: 'heimlichkeit', name: 'Heimlichkeit', ability: 'dex' },
  { id: 'mit-tieren-umgehen', name: 'Mit Tieren umgehen', ability: 'wis' }, { id: 'motiv-erkennen', name: 'Motiv erkennen', ability: 'wis' }, { id: 'nachforschungen', name: 'Nachforschungen', ability: 'int' },
  { id: 'naturkunde', name: 'Naturkunde', ability: 'int' }, { id: 'religion', name: 'Religion', ability: 'int' }, { id: 'taeuschen', name: 'Täuschen', ability: 'cha' },
  { id: 'ueberleben', name: 'Überleben', ability: 'wis' }, { id: 'ueberzeugen', name: 'Überzeugen', ability: 'cha' }, { id: 'wahrnehmung', name: 'Wahrnehmung', ability: 'wis' },
];
export const DAMAGE_TYPES: { id: DamageType; name: string; color: string }[] = [
  { id: 'hieb', name: 'Hieb', color: '#c9c2d6' }, { id: 'stich', name: 'Stich', color: '#c9c2d6' }, { id: 'wucht', name: 'Wucht', color: '#c9c2d6' },
  { id: 'feuer', name: 'Feuer', color: '#ff8a3c' }, { id: 'kaelte', name: 'Kälte', color: '#8fd8ff' }, { id: 'blitz', name: 'Blitz', color: '#9db4ff' }, { id: 'donner', name: 'Schall', color: '#b9a6ff' },
  { id: 'gift', name: 'Gift', color: '#8fd35f' }, { id: 'saeure', name: 'Säure', color: '#c7e04a' }, { id: 'nekrotisch', name: 'Nekrotisch', color: '#8a7ba6' }, { id: 'strahlend', name: 'Strahlend', color: '#ffe08a' },
  { id: 'psychisch', name: 'Psychisch', color: '#ff8ad4' }, { id: 'energie', name: 'Energie', color: '#d18cff' },
];
export const damageName = (d: DamageType) => DAMAGE_TYPES.find((x) => x.id === d)?.name ?? d;
export const SIZES: { id: Size; name: string; cells: number }[] = [
  { id: 'winzig', name: 'Winzig', cells: 0.5 }, { id: 'klein', name: 'Klein', cells: 1 }, { id: 'mittel', name: 'Mittelgroß', cells: 1 },
  { id: 'gross', name: 'Groß', cells: 2 }, { id: 'riesig', name: 'Riesig', cells: 3 }, { id: 'gigantisch', name: 'Gigantisch', cells: 4 },
];
/** `short` is the reminder at the table; the full text lives in the rules module. */
export const CONDITIONS: { id: ConditionId; name: string; short: string; color: string }[] = [
  { id: 'betaeubt', name: 'Betäubt', short: 'Kampfunfähig; STR- und GES-Rettungswürfe misslingen; Angriffe gegen das Ziel mit Vorteil.', color: '#ffd36b' },
  { id: 'bewusstlos', name: 'Bewusstlos', short: 'Kampfunfähig und liegend; Angriffe mit Vorteil, Treffer aus 1,5 m sind kritisch.', color: '#8a7ba6' },
  { id: 'bezaubert', name: 'Bezaubert', short: 'Kann die Quelle nicht angreifen; sie hat Vorteil bei sozialen Proben.', color: '#ff8ad4' },
  { id: 'blind', name: 'Blind', short: 'Eigene Angriffe mit Nachteil, Angriffe gegen das Ziel mit Vorteil.', color: '#9a93a8' },
  { id: 'erschoepft', name: 'Erschöpft', short: '2024: je Stufe −2 auf W20-Würfe und −1,5 m Bewegung; Stufe 6 = Tod.', color: '#b98a5a' },
  { id: 'festgesetzt', name: 'Festgesetzt', short: 'Bewegung 0; Angriffe gegen das Ziel mit Vorteil, eigene und GES-Rettungswürfe mit Nachteil.', color: '#8fb35f' },
  { id: 'gelaehmt', name: 'Gelähmt', short: 'Kampfunfähig; STR- und GES-Rettungswürfe misslingen; Treffer aus 1,5 m sind kritisch.', color: '#d6b3ff' },
  { id: 'gepackt', name: 'Gepackt', short: 'Bewegung 0; 2024: Nachteil gegen alle außer den Packenden.', color: '#d99a6c' },
  { id: 'kampfunfaehig', name: 'Kampfunfähig', short: 'Keine Aktionen, Bonusaktionen oder Reaktionen; Konzentration endet.', color: '#a8a0b8' },
  { id: 'liegend', name: 'Liegend', short: 'Aufstehen kostet halbe Bewegung; Nahangriffe mit Vorteil, Fernangriffe mit Nachteil.', color: '#c8b48a' },
  { id: 'taub', name: 'Taub', short: 'Hört nichts; Proben, die Hören brauchen, misslingen.', color: '#9a93a8' },
  { id: 'unsichtbar', name: 'Unsichtbar', short: 'Eigene Angriffe mit Vorteil, Angriffe gegen das Ziel mit Nachteil.', color: '#8fd8ff' },
  { id: 'veraengstigt', name: 'Verängstigt', short: 'Nachteil, solange die Quelle in Sicht ist; darf sich ihr nicht nähern.', color: '#b9a6ff' },
  { id: 'vergiftet', name: 'Vergiftet', short: 'Nachteil auf Angriffe und Attributsproben.', color: '#8fd35f' },
  { id: 'versteinert', name: 'Versteinert', short: 'Zu Stein; kampfunfähig, resistent gegen allen Schaden.', color: '#b8b3a8' },
];
export const conditionName = (id: ConditionId) => CONDITIONS.find((c) => c.id === id)?.name ?? id;

export const XP_BY_CR: Record<string, number> = { 0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
export const XP_BY_LEVEL = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
export const pbForLevel = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4);
export const pbForCr = (cr: number) => (cr < 5 ? 2 : 2 + Math.floor((cr - 1) / 4));
export const crLabel = (cr: number) => (cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr));
