import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { buildGraph, familyLayout, kinship, neighbours, nodeRadius, settle, step } from './graph';

const npc = (id: string, data: any = {}, rest: any = {}) => draftEntity('npc', { id, name: `N${id}`, data, ...rest }) as Entity<any>;
const place = (id: string, rest: any = {}) => draftEntity('place', { id, name: `P${id}`, ...rest }) as Entity<any>;

describe('graph', () => {
  const all = [place('a'), npc('b', { placeId: 'a', relations: [{ to: 'c', type: 'feind', value: -50 }] }), npc('c', {}, { body: '[[Pa]]' }), npc('d')];
  it('reads ids, relations and mentions, one edge per pair', () => {
    const g = buildGraph(all);
    expect(g.edges.map((e) => [e.a, e.b, e.rel]).sort()).toEqual([['b', 'a', 'ist in'], ['b', 'c', 'verfeindet'], ['c', 'a', 'erwähnt']]);
  });
  it('walks to a depth', () => {
    const g = { nodes: [], edges: [{ a: '1', b: '2', rel: '' }, { a: '2', b: '3', rel: '' }, { a: '3', b: '4', rel: '' }] };
    expect([...neighbours(g, '1', 2)]).toEqual(['1', '2', '3']);
  });
});
describe('force layout', () => {
  const many = Array.from({ length: 120 }, (_, i) => npc(`n${i}`, i ? { bossId: `n${Math.floor((i - 1) / 4)}` } : {}));
  it('is the same every time', () => {
    const a = settle(buildGraph(many)), b = settle(buildGraph(many));
    expect(a.nodes.map((n) => [n.x, n.y])).toEqual(b.nodes.map((n) => [n.x, n.y]));
  });
  it('comes to rest, stays finite and compact, nodes do not cover each other', () => {
    const g = settle(buildGraph(many));
    expect(step(g, 0.04)).toBeLessThan(2);
    for (const n of g.nodes) { expect(Number.isFinite(n.x + n.y)).toBe(true); expect(Math.hypot(n.x, n.y)).toBeLessThan(3000); }
    let hits = 0; g.nodes.forEach((a, i) => g.nodes.slice(i + 1).forEach((b) => { if (Math.hypot(a.x - b.x, a.y - b.y) < nodeRadius(a) + nodeRadius(b) - 2) hits++; }));
    expect(hits).toBe(0);
  });
  it('survives nodes on the same spot', () => {
    const g = buildGraph(many.slice(0, 5)); g.nodes.forEach((n) => { n.x = 0; n.y = 0; }); settle(g, 60);
    expect(new Set(g.nodes.map((n) => Math.round(n.x))).size).toBeGreaterThan(2);
  });
});
describe('family', () => {
  const people = [npc('oma', { relations: [{ to: 'opa', type: 'Ehe' }] }), npc('opa'), npc('mama', { relations: [{ to: 'oma', type: 'Elternteil' }, { to: 'opa', type: 'Elternteil' }] }), npc('papa', { relations: [{ to: 'mama', type: 'Ehe' }, { to: 'kind', type: 'Kind' }] }), npc('kind', { relations: [{ to: 'mama', type: 'Elternteil' }] }), npc('tante', { relations: [{ to: 'oma', type: 'Elternteil' }] })];
  it('puts generations in rows without overlap', () => {
    const l = familyLayout(kinship(people), 'mama'), gen = Object.fromEntries(l.boxes.map((b) => [b.id, b.gen]));
    expect(gen).toEqual({ oma: 0, opa: 0, mama: 1, papa: 1, tante: 1, kind: 2 });
    for (let g = 0; g < l.gens; g++) { const xs = l.boxes.filter((b) => b.gen === g).map((b) => b.x).sort((a, b) => a - b); xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeGreaterThanOrEqual(0.999)); }
  });
});
