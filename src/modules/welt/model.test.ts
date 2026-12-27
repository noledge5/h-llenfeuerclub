import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { ancestors, buildTree, canMove, descendants, findGaps, mentions, missingLinks, playerText, wordList } from './model';

const place = (id: string, parentId: string | null, type = 'region', extra: any = {}) => draftEntity('place', { id, name: id, data: { type: type as any, parentId }, ...extra }) as Entity<any>;
const P = [place('welt', null, 'universum'), place('nord', 'welt', 'kontinent'), place('dorf', 'nord', 'dorf'), place('schenke', 'dorf', 'gebaeude'), place('see', 'nord', 'gewaesser')];

describe('tree of places', () => {
  it('nests by parent and sorts by rank, then name', () => {
    const [root, ...rest] = buildTree(P);
    expect(rest).toHaveLength(0);
    expect(root.place.id).toBe('welt');
    expect(root.children[0].children.map((n) => n.place.id)).toEqual(['see', 'dorf']);
    expect(root.children[0].children[1].children[0].depth).toBe(3);
  });
  it('never loses a place, not even with a loop or a missing parent', () => {
    const broken = [place('a', 'b'), place('b', 'a'), place('c', 'b'), place('d', 'weg')];
    const ids: string[] = []; const walk = (n: any[]) => n.forEach((x) => { ids.push(x.place.id); walk(x.children); }); walk(buildTree(broken));
    expect(ids.sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('knows ancestors and descendants', () => {
    expect(ancestors(P, 'schenke').map((p) => p.id)).toEqual(['welt', 'nord', 'dorf']);
    expect([...descendants(P, 'nord')].sort()).toEqual(['dorf', 'schenke', 'see']);
  });
  it('refuses to move a place into itself or its own children', () => {
    expect(canMove(P, 'nord', 'schenke')).toBe(false);
    expect(canMove(P, 'nord', 'nord')).toBe(false);
    expect(canMove(P, 'schenke', 'see')).toBe(true);
    expect(canMove(P, 'dorf', null)).toBe(true);
  });
});
describe('links in texts', () => {
  it('finds names with and without shown text, once each', () => expect(mentions('Im [[Tal]] wohnt [[Berta|die Alte]], im [[Tal]].')).toEqual(['Tal', 'Berta']));
  it('lists red links, most wanted first', () => {
    const all = [place('x', null, 'dorf', { body: '[[Mine]] und [[Y]]' }), place('y', null, 'dorf', { body: '[[Turm]]', secret: '[[mine]]' })];
    expect(missingLinks(all, new Set(['x', 'y'])).map((m) => [m.name, m.from.length])).toEqual([['Mine', 2], ['Turm', 1]]);
  });
  it('gives players no link to unknown entries', () => expect(playerText('[[Tal]] und [[Berta|die Alte]]', new Set(['tal']))).toBe('**Tal** und die Alte'));
  it('reads word lists', () => expect(wordList('ur = Feuer\n\nna: Wasser\nhm')).toEqual([['ur', 'Feuer'], ['na', 'Wasser'], ['hm', '']]));
  it('counts gaps', () => expect(findGaps(P).find((g) => g.id === 'orte-text')!.rows).toHaveLength(5));
});
