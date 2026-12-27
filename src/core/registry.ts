import type { ComponentType, SVGProps } from 'react';
import type { AreaId, Entity, Id, Kind } from './types';

export type IconType = ComponentType<SVGProps<SVGSVGElement>>;
export interface ModuleViewProps { /** entity id from the address */ id?: Id; sub: string[]; query: URLSearchParams }
export interface WidgetProps { campaignId: Id }
export interface WidgetDef {
  id: string;
  title: string;
  icon: IconType;
  /** size on a 12-column board, rows are 72 px */
  w: number;
  h: number;
  /** use React.lazy so that the start stays fast */
  component: ComponentType<WidgetProps>;
  /** dashboard, DM screen or both (default both) */
  where?: ('zentrale' | 'schirm')[];
}
export interface ModuleManifest {
  id: string;
  area: AreaId;
  order: number;
  title: string;
  /** one line on the front page: what you do here */
  tagline: string;
  icon: IconType;
  /** phase of docs/FAHRPLAN.md */
  phase: number;
  status: 'bereit' | 'im-bau';
  view: () => Promise<{ default: ComponentType<ModuleViewProps> }>;
  /** kinds this module opens: openEntity() and links lead here */
  kinds?: Kind[];
  /** kinds counted on the front page tile */
  counts?: Kind[];
  widgets?: WidgetDef[];
  /** entries of the "Neu" menu and of the search */
  create?: { kind: Kind; label: string; init?: Partial<Entity> }[];
  commands?: { id: string; label: string; hint?: string; icon?: IconType; run: () => void }[];
  /** library content, written once per version at boot */
  seeds?: { id: string; version: number; load: () => Promise<Entity<any>[]> }[];
  /** mounted once for the whole app (dice tray, sound bar) */
  global?: ComponentType;
  /** runs once at boot (listeners on the bus, registering generators) */
  boot?: () => void;
  /** full height without page padding (table, editors) */
  fullscreen?: boolean;
}

const found = import.meta.glob<ModuleManifest>('../modules/*/manifest.{ts,tsx}', { eager: true, import: 'default' });
export const MODULES: ModuleManifest[] = Object.values(found).filter(Boolean).sort((a, b) => a.order - b.order);
export const moduleById = (id: string) => MODULES.find((m) => m.id === id);
export const moduleForKind = (kind: Kind) => MODULES.find((m) => m.kinds?.includes(kind));
export const WIDGETS = MODULES.flatMap((m) => (m.widgets ?? []).map((w) => ({ ...w, moduleId: m.id })));

export interface Area { id: AreaId; title: string; motto: string }
export const AREAS: Area[] = [
  { id: 'zentrale', title: 'Zentrale', motto: 'Kampagnen, Termine, Überblick' },
  { id: 'planen', title: 'Planen', motto: 'Abenteuer, Quests, Begegnungen' },
  { id: 'welt', title: 'Welt', motto: 'Orte, Personen, Geschichte' },
  { id: 'erstellen', title: 'Erstellen', motto: 'Figuren, Monster, Magie' },
  { id: 'spielen', title: 'Spielen', motto: 'Spieltisch, Kampf, Würfel' },
  { id: 'bibliothek', title: 'Bibliothek', motto: 'Regeln, Medien, Zufall' },
];
