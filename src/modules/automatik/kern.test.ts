import { describe, expect, it } from 'vitest';
import { faelltUnter, fuelle, MAX_LAEUFE, vergleiche, Waechter, zurueck } from './kern';

describe('comparing', () => {
  it('knows numbers, German decimals, words and yes/no', () => {
    expect(vergleiche('3,5', '>', 3)).toBe(true); expect(vergleiche(5, '<=', '5')).toBe(true); expect(vergleiche('Regen', '=', 'regen')).toBe(true);
    expect(vergleiche(undefined, '=', false)).toBe(true); expect(vergleiche(undefined, '>', 1)).toBe(false);
    expect(vergleiche(['Kult', 'Boss'], 'enthaelt', 'boss')).toBe(true); expect(vergleiche('Drachin', 'enthaelt', '')).toBe(false);
  });
  it('fires only while passing the mark', () => { expect(faelltUnter(55, 50, 50)).toBe(true); expect(faelltUnter(50, 40, 50)).toBe(false); });
  it('fills texts and keeps unknown words', () => expect(fuelle('{name} in {ort}, {foo}', { name: 'Vex', ort: 'Hohl' })).toBe('Vex in Hohl, {foo}'));
});
describe('loop guard', () => {
  it('no rule runs inside its own consequences, chains end, storms rest', () => {
    const w = new Waechter();
    expect(w.pruefe('a', ['a'], 0)).toBe('kreis'); expect(w.pruefe('a', ['b'], 0)).toBe('ok'); expect(w.pruefe('a', ['1', '2', '3', '4', '5'], 0)).toBe('tiefe');
    for (let i = 0; i < MAX_LAEUFE - 1; i++) expect(w.pruefe('a', [], i)).toBe('ok');
    expect(w.pruefe('a', [], 100)).toBe('takt'); expect(w.pruefe('a', [], 200)).toBe('ruht'); expect(w.pruefe('b', [], 200)).toBe('ok'); expect(w.pruefe('a', [], 70_000)).toBe('ok');
  });
});
describe('undo keeps what happened since', () => {
  it('numbers by difference, lists by id, untouched fields completely', () => {
    const vorher = { gold: 100, status: 'aktiv', inv: [{ id: 'a', q: 1 }], tags: ['x'] }, nachher = { gold: 150, status: 'erledigt', inv: [{ id: 'a', q: 1 }, { id: 'b', q: 1 }], tags: ['x', 'y'], neu: 1 };
    expect(zurueck({ gold: 130, status: 'erledigt', inv: [{ id: 'a', q: 1 }, { id: 'b', q: 1 }, { id: 'c', q: 2 }], tags: ['x', 'y', 'z'], neu: 1, hp: 3 }, vorher, nachher)).toEqual({ gold: 80, status: 'aktiv', inv: [{ id: 'a', q: 1 }, { id: 'c', q: 2 }], tags: ['x', 'z'], hp: 3 });
    expect(zurueck({ status: 'gescheitert' }, { status: 'aktiv' }, { status: 'erledigt' })).toEqual({ status: 'gescheitert' });
  });
});
