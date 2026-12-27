import { createEntity, linkEntities, newId } from '@/core/db';
import { openEntity } from '@/core/router';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id, Kind, PlaceType } from '@/core/types';
import { kindInfo } from '@/ui/kinds';
import type { GenResult } from './engine';
import { metaOf } from './meta';

const PLACE: Record<string, PlaceType> = { taverne: 'gebaeude', dorf: 'dorf', stadt: 'stadt', koenigreich: 'reich', dungeon: 'dungeon', schiff: 'gebaeude', haendler: 'gebaeude' };
const part = (r: GenResult, k: string) => r.parts.find((p) => p.k === k)?.text ?? '';
const gold = (s: string) => Number((/([\d.]+)\s*(?:Goldmünzen|Goldstücke|GM)/.exec(s)?.[1] ?? '0').replace(/\./g, '')) || undefined;

/** Kinds offered for a result, the fitting one first. */
export const saveKinds = (gen: string): Kind[] => { const k = metaOf(gen)?.save ?? 'note'; return k === 'note' ? ['note', 'handout'] : k === 'handout' ? ['handout', 'note'] : [k, 'note', 'handout']; };
export const saveLabel = (k: Kind) => kindInfo(k).one;

/** Turns a result into entities of the campaign, linked with each other. Returns the main one. */
export async function saveResult(r: GenResult, kind: Kind, campaignId: Id | null): Promise<Entity<any>> {
  const base = { name: r.name, summary: r.summary, body: r.text, secret: r.secret || undefined, campaignId, source: 'eigen', tags: [metaOf(r.gen)?.title ?? 'Zufall'] };
  const make = (k: Kind, over: any = {}) => createEntity(k as any, { ...base, ...over }) as Promise<Entity<any>>;
  const person = (text: string, place?: Entity<any>, job?: string) => {
    const [name, ...rest] = text.split(/, (?=\S)/);
    return createEntity('npc', { name, campaignId, source: 'eigen', summary: rest.join(', '), body: rest.join(', '), tags: base.tags, data: { job, personality: rest.join(', '), placeId: place?.id ?? null } });
  };
  let main: Entity<any>;
  switch (kind) {
    case 'npc': main = await make('npc', { data: r.gen === 'npc' ? { species: String(r.vars.volk ?? ''), job: String(r.vars.beruf ?? ''), gender: r.vars.g === 'w' ? 'weiblich' : 'männlich', age: part(r, 'rolle').split(', ')[1], voice: part(r, 'stimme'), personality: part(r, 'wesen'), motivation: part(r, 'will'), fears: part(r, 'angst') } : r.gen === 'boss' ? { species: part(r, 'art'), motivation: part(r, 'ziel'), personality: part(r, 'auftritt'), attitude: -60 } : {} }); break;
    case 'place': {
      main = await make('place', { data: { type: PLACE[r.gen] ?? 'gebaeude', population: Number(part(r, 'einwohner').replace(/\D/g, '')) || undefined, government: part(r, 'herrschaft') || undefined } });
      const host = part(r, 'wirt') || part(r, 'person') || part(r, 'kapitaen');
      if (host) await linkEntities(main.id, (await person(host, main, r.gen === 'taverne' ? 'Gastwirtschaft' : r.gen === 'haendler' ? 'Handel' : undefined)).id, 'gehört zu');
      const rumour = part(r, 'geruecht');
      if (rumour) await linkEntities(main.id, (await createEntity('note', { name: `Gerücht: ${r.name}`, summary: rumour, body: rumour, campaignId, tags: ['Gerücht'], source: 'eigen' })).id, 'Gerücht');
      break;
    }
    case 'quest': {
      const goals = ['ziel', 'schritt', 'haken'].map((k) => part(r, k)).filter(Boolean).slice(0, 2);
      main = await make('quest', { data: { status: 'offen', goals: goals.map((text) => ({ id: newId(), text, done: false })), reward: { gold: gold(part(r, 'lohn')), text: part(r, 'lohn') }, consequence: part(r, 'folge') || undefined } });
      if (part(r, 'geber')) { const p = await person(part(r, 'geber')); const { updateEntity } = await import('@/core/db'); await updateEntity(main.id, { data: { giverId: p.id } }); }
      break;
    }
    case 'adventure': main = await make('adventure', { data: { level: 'abenteuer', status: 'entwurf' } }); break;
    case 'faction': main = await make('faction', { data: { type: part(r, 'art') || 'Bund', goals: part(r, 'ziel'), influence: 40 } }); break;
    case 'lore': main = await make('lore', { data: { type: r.gen === 'religion' ? 'religion' : 'legende' } }); break;
    case 'item': main = await make('item', { data: r.gen === 'gegenstand' ? { category: 'magisch', rarity: r.vars.selten || 'ungewoehnlich', attunement: r.vars.selten !== 'ungewoehnlich', effect: part(r, 'wirkung') } : { category: 'ausruestung', weight: 1, price: 5 } }); break;
    case 'trap': main = await make('trap', { data: { custom: true, trigger: part(r, 'ausloeser'), effectText: part(r, 'wirkung') } }); break;
    case 'handout': main = await make('handout', { visibility: 'dm', data: { style: r.gen === 'brief' ? 'brief' : 'pergament', text: handoutText(r) } }); break;
    default: main = await make(kind);
  }
  toast(`${kindInfo(kind).one} „${main.name}“ gespeichert`, { tone: 'gut', action: { label: 'Öffnen', run: () => void openEntity(main.id) } });
  return main;
}
/** A letter is only its text, everything else keeps its headings. Secret parts never appear here. */
export const handoutText = (r: GenResult) => (r.gen === 'brief' ? ['anrede', 'text', 'schluss'].map((k) => part(r, k)).filter(Boolean).join('\n\n') : r.text);

export async function showResult(r: GenResult, campaignId: Id | null) {
  const h = await createEntity('handout', { name: r.name, campaignId, visibility: 'players', source: 'eigen', tags: ['Zufall'], data: { style: r.gen === 'brief' ? 'brief' : 'pergament', text: handoutText(r) } });
  await setStage({ mode: 'handout', entityId: h.id, title: r.name, text: handoutText(r) });
  toast('Steht auf dem Spielerschirm', { tone: 'gut' });
}
