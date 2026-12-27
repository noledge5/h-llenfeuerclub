import { describe, expect, it } from 'vitest';
import { bitsApart, duplicateGroups, formatSize, mapGrid, swapIds, usageOf } from './usage';

const e = (id: string, x: any) => ({ id, name: id, kind: 'npc', tags: [], links: [], data: {}, ...x }) as any;
describe('usage', () => {
  it('finds a file in image, nested data and texts, but not in the trash', () => {
    const u = usageOf(['bildAAAAAAA1', 'tonBBBBBBBB2', 'freiCCCCCCC3'], [e('a', { image: 'bildAAAAAAA1' }), e('b', { data: { tokens: [{ image: 'bildAAAAAAA1' }, { image: 'bildAAAAAAA1' }], tracks: [{ src: 'tonBBBBBBBB2' }] } }), e('c', { image: 'bildAAAAAAA1', deletedAt: 5 })]);
    expect(u.get('bildAAAAAAA1')!.map((x) => x.id)).toEqual(['a', 'b']);
    expect(u.get('tonBBBBBBBB2')!.length).toBe(1);
    expect(u.has('freiCCCCCCC3')).toBe(false);
  });
  it('swaps ids only where the whole value matches', () => expect(swapIds({ a: 'x1', b: ['x1', 'x12'], c: 4 }, 'x1', 'y')).toEqual({ a: 'y', b: ['y', 'x12'], c: 4 }));
  it('groups equal and similar files', () => {
    expect(bitsApart('0101', '0111')).toBe(1);
    expect(duplicateGroups([{ id: 'a', hash: '1' }, { id: 'b', hash: '2', look: '0'.repeat(64), ratio: 1 }, { id: 'c', hash: '1' }, { id: 'd', hash: '3', look: `11${'0'.repeat(62)}`, ratio: 1 }, { id: 'e', hash: '4', look: '0'.repeat(64), ratio: 2 }])).toEqual([['a', 'c'], ['b', 'd']]);
  });
  it('computes the grid of a map and sizes', () => { expect(mapGrid(2100, 1400, 30)).toEqual({ w: 30, h: 20, cell: 70 }); expect(formatSize(1536 * 1024)).toBe('1,5 MB'); });
});
