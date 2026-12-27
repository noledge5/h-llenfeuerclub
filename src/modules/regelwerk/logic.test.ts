import { describe, expect, it } from 'vitest';
import type { CombatState, Entity } from '@/core/types';
import { buildBook } from './book';
import { RULES } from './data';
import { ruleHints } from './hints';
import { createMatcher } from './matcher';
import { createSearch, highlight } from './search';
import { toEntity } from './seeds';
import { type Rule, slugOf } from './types';

const rules = RULES.map(toEntity);
const found = (text: string, m = createMatcher([{ text: 'Rettungswurf', id: 'rw' }, { text: 'Kurze Rast', id: 'kr' }, { text: 'Gift', id: 'gift' }, { text: 'taub', id: 'taub' }, { text: 'gepackt', id: 'gepackt' }, { text: 'Deckung', id: 'd' }, { text: 'Halbe Deckung', id: 'hd' }, { text: 'SG', id: 'sg' }, { text: 'Zauber', id: 'z' }])) => m(text).filter((s) => s.id).map((s) => `${s.id}:${s.text}`);

describe('matcher', () => {
  it('finds inflected forms', () => {
    expect(found('Zwei Rettungswürfe nach der kurzen Rast.')).toEqual(['rw:Rettungswürfe', 'kr:kurzen Rast']);
    expect(found('die gepackte Kreatur, einem Gepackten')).toEqual(['gepackt:gepackte']);
  });
  it('takes the longest match first', () => expect(found('mit halber Deckung oder ohne Deckung')).toEqual(['hd:halber Deckung', 'd:Deckung']));
  it('never matches inside words', () => expect(found('Giftzahn, Vergiftung, giftig, Zauberer, Zauberbuch')).toEqual([]));
  it('tells nouns, adjectives and abbreviations apart', () => {
    expect(found('Eine Taube ist nicht taub. Taub sein.')).toEqual(['taub:taub', 'taub:Taub']);
    expect(found('SG 15, sg, Sgt')).toEqual(['sg:SG']);
    expect(found('sie zauber und zaubern')).toEqual([]);
  });
  it('gives the whole text back', () => { const t = 'Gift! Kurze  Rast,\nRettungswurf (SG 12)?'; expect(createMatcher([{ text: 'Gift', id: 'a' }, { text: 'SG', id: 'b' }])(t).map((s) => s.text).join('')).toBe(t); });
  it('links real rule texts', () => {
    const book = buildBook(rules, null);
    const ids = book.match('Das Ziel muss einen KON-Rettungswurf gegen SG 13 schaffen oder ist vergiftet und liegend. Angriffe haben Vorteil.').filter((s) => s.id).map((s) => slugOf(s.id!));
    expect(ids).toEqual(['schwierigkeitsgrad', 'vergiftet', 'liegend', 'vorteil']);
    expect(book.find('Halbe Deckung')?.id).toBe('regel-deckung');
    expect(book.find('liegend')?.id).toBe('regel-liegend');
    expect(book.find('Quatsch')).toBeUndefined();
  });
});

describe('search', () => {
  const s = createSearch(rules);
  const top = (q: string, n = 1) => s.find(q).slice(0, n).map((h) => slugOf(h.rule.id));
  it.each([['Flanke', 'flankieren'], ['ohnmächtig', 'bewusstlos'], ['Liegend', 'liegend'], ['prone', 'liegend'], ['cover', 'deckung'], ['AC', 'ruestungsklasse'], ['ertrinken', 'ersticken'], ['Opportunity Attack', 'gelegenheitsangriff'], ['vorteil', 'vorteil'], ['schleichen', 'heimlichkeit'], ['Fackel', 'lichtquellen']])('%s -> %s', (q, slug) => expect(top(q, 2)).toContain(slug));
  it('Greifen leads to grappling', () => expect(top('Greifen', 3)).toEqual(expect.arrayContaining(['packen', 'gepackt'])));
  it('forgives typos and missing umlauts', () => {
    expect(top('Konzentrazion', 2)).toContain('konzentration');
    expect(top('Gelegenheitsangrif', 2)).toContain('gelegenheitsangriff');
    expect(top('ueberraschung')).toEqual(['ueberraschung']);
    expect(top('erschopfung', 2)).toContain('erschoepft');
  });
  it('finds the end of compounds and highlights', () => {
    expect(s.find('angriff').map((h) => slugOf(h.rule.id))).toContain('gelegenheitsangriff');
    expect(highlight('Halbe Deckung hilft', ['deckung']).filter((x) => x.hit).map((x) => x.text)).toEqual(['Deckung']);
    expect(s.find('   ')).toEqual([]);
  });
});

describe('house rules', () => {
  const house = (id: string, data: any, campaignId = 'c1') => ({ ...toEntity(RULES[0]), id, name: id, campaignId, data: { house: true, category: 'kampf', short: '', text2024: '', related: [], keywords: [], ...data } }) as Rule;
  it('marks the rule it changes, only in its campaign and only while active', () => {
    const all = [...rules, house('a', { mode: 'ersetzt', target: 'regel-heiltrank' }), house('b', { mode: 'ergaenzt', target: 'regel-deckung', inactive: true }), house('x', { mode: 'ersetzt', target: 'regel-packen' }, 'c2')];
    expect([...buildBook(all, 'c1').changes.keys()]).toEqual(['regel-heiltrank']);
    expect(buildBook(all, 'c1').house.map((h) => h.id)).toEqual(['a', 'b']);
    expect(buildBook(all, null).house).toEqual([]);
  });
});

describe('hints', () => {
  const c = (id: string, side: string, more = {}) => ({ id, name: id, kind: side === 'held' ? 'character' : 'monster', side, initiative: 1, hp: 5, maxHp: 9, tempHp: 0, ac: 12, conditions: [], tokenId: id, ...more });
  const combat = (list: any[], turn = 0, round = 2) => ({ status: 'laeuft', round, turn, combatants: list, log: [] }) as CombatState;
  const slugs = (x: Parameters<typeof ruleHints>[0]) => ruleHints(x).map((h) => h.slug);
  it('names conditions, concentration and the dying', () => {
    const h = ruleHints({ combat: combat([c('Mira', 'held', { concentration: 'Segnen' }), c('Goblin', 'gegner', { conditions: [{ id: 'liegend' }] }), c('Tarek', 'held', { hp: 0 })]) });
    expect(h).toEqual([{ slug: 'todesrettungswurf', reason: 'Tarek bei 0 Trefferpunkten' }, { slug: 'liegend', reason: 'Goblin' }, { slug: 'konzentration', reason: 'Mira: Segnen' }]);
  });
  it('sees an enemy next to the acting creature and the dark', () => {
    const token = (id: string, side: string, x: number) => ({ id, name: id, side, x, y: 1.5, size: 1 }) as any;
    const fight = combat([c('Mira', 'held'), c('Goblin', 'gegner')]);
    expect(slugs({ combat: fight, map: { ambient: 0.1, tokens: [token('Mira', 'held', 1.5), token('Goblin', 'gegner', 2.5)] } })).toEqual(['fernkampf-im-nahkampf', 'gelegenheitsangriff', 'licht-und-sicht']);
    expect(slugs({ combat: fight, map: { ambient: 1, tokens: [token('Mira', 'held', 1.5), token('Goblin', 'gegner', 5.5)] } })).toEqual([]);
  });
  it('helps on a journey and with exhaustion, and is quiet otherwise', () => {
    const tired = { name: 'Mira', data: { exhaustion: 2, hp: 5, maxHp: 9 } } as Entity<'character'>;
    expect(slugs({ party: [tired], travelling: true })).toEqual(['erschoepft', 'reisetempo', 'nahrung-und-wasser']);
    expect(slugs({ weather: { kind: 'klar', temperature: 14 } })).toEqual([]);
  });
});
