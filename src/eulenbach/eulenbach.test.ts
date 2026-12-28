import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@/core/types';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { STAMP } from '@/modules/karteneditor/render/stamps';
import { hero, plan, TEMPLATES } from './helden';
import { EMPTY, eulenbachEntities } from './index';
import inhalt from './inhalt.json';
import { ADAPTED, SCENES } from './texte';

const rows = eulenbachEntities(), byId = new Map(rows.map((e) => [e.id, e])), names = new Set(rows.map((e) => e.name));
const kind = <T extends Entity<any>>(k: string) => rows.filter((e) => e.kind === k) as T[];
/** words only: markup, quotes of callouts and spaces do not count */
const plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/[*_>#|`]/g, ' ').replace(/\s+/g, '').trim();

describe('Eulenbach', () => {
  it('has unique ids and only references that exist', () => {
    expect(byId.size).toBe(rows.length);
    const lost = new Set<string>();
    for (const e of rows) { for (const m of JSON.stringify(e).matchAll(/"(eul-[\w-]+)"/g)) if (!byId.has(m[1]) && !/^eul-(weg-\d+|snirk|grizzel|mok|pip|bror|mirelle|oma|kind-\d)$/.test(m[1])) lost.add(m[1]); for (const m of JSON.stringify(e).matchAll(/\[\[([^\]|\d-][^\]|]*)/g)) if (!names.has(m[1])) lost.add(`[[${m[1]}]] in ${e.id}`); }
    expect([...lost]).toEqual([]);
  });
  it('uses only stamps the editor knows', () => { for (const m of kind('map')) for (const s of (m.data as any).editor.stamps) expect(STAMP.has?.(s.t) ?? (STAMP as any)[s.t], `${m.name}: ${s.t}`).toBeTruthy(); });
  it('every scene can be reached and leads to the end', () => {
    const seen = new Set(['eul-szene-0']); for (const id of seen) for (const n of byId.get(id)!.data.next) seen.add(n.to);
    expect(seen.size).toBe(kind('scene').length); expect(kind('scene')).toHaveLength(10);
  });
  it('loses no text of a scene', () => {
    const all = plain(rows.map((e) => [e.body, e.secret, e.data?.readAloud, e.data?.text, ...(e.data?.checklist ?? []).map((c: any) => c.text)].join(' ')).join(' '));
    for (const s of SCENES) for (const raw of s.md.split('\n')) {
      let l = raw.replace(/^> \[!\w+\] ?/, ''); for (const [a, b] of ADAPTED) l = l.replace(a, b); l = l.replace(/^Handout · /, '');
      if (plain(l) && !['Vorlesen'].includes(l)) expect(all.includes(plain(l)), `${s.name}: ${l}`).toBe(true);
    }
    for (const [k, t] of Object.entries(inhalt.wissen)) for (const l of t.split('\n')) if (plain(l) && !/^\| ---/.test(l)) { const words = plain(l.replace(/^[-\d.]+ /, '').replace(/^\*\*[^*]+\*\*/, '')); expect(all.includes(words), `${k}: ${l}`).toBe(true); }
  });
  it('keeps what only the game master knows away from the players', () => {
    const open = rows.filter((e) => e.visibility === 'players').map((e) => e.id);
    for (const id of ['eul-npc-snirk', 'eul-npc-pip', 'eul-npc-oma', 'eul-npc-hedda', 'eul-ort-turm', 'eul-ort-damm', 'eul-fraktion-goblins', 'eul-fraktion-wurzelmutter', 'eul-wissen-wahrheit', 'eul-handout-raetsel', 'eul-handout-tagebuch', 'eul-ereignis-diebstahl']) expect(open).not.toContain(id);
    expect(kind('scene').some((e) => e.visibility === 'players')).toBe(false);
    for (const m of kind('map')) for (const t of (m.data as any).tokens) if (!['Bror Eisenfaust', 'Mirelle Tannhain'].includes(t.name)) expect(t.hidden, t.name).toBe(true);
  });
  it('gives the five templates the numbers of the helper', () => {
    for (const t of TEMPLATES) { const h = kind('character').find((e) => e.name === t.n)!, x = deriveCharacter(h as any); expect([t.n, x.ac, h.data.maxHp, x.initiative, x.passive]).toEqual([t.n, t.ac, t.hp, t.ini, t.pp]); }
  });
});

const HELPER = 'eulenbach/src/m9_classes.js', PAGE = 'eulenbach/ref/eulenbach_dm_helfer_v5.html';
/** The folder is still played with. Once it is gone, these comparisons have done their work. */
describe.skipIf(!existsSync(HELPER) || !existsSync(PAGE))('Eulenbach and the old helper agree', () => {
  it('word for word', () => {
    const page = plain(readFileSync(PAGE, 'utf8')), known = page.replace(/„|“/g, '');
    for (const s of SCENES) for (const m of s.md.matchAll(/> \[!quote\] Vorlesen\n((?:>[^\n]*\n?)+)/g)) expect(known.includes(plain(m[1]).replace(/„|“/g, '')), m[1].slice(0, 60)).toBe(true);
  });
  it('for all 240 heroines', () => {
    const box: any = {}; runInNewContext(`${readFileSync(HELPER, 'utf8')};out={C:classData(),S:speciesData(),build:buildHero}`, box);
    const wrong: string[] = []; let n = 0;
    for (const cls of Object.keys(box.out.C)) for (const sp of Object.keys(box.out.S)) for (const pack of ['A', 'B'] as const) {
      const a = box.out.build(cls, sp, pack), h = hero('eul-held-x', 'X', plan(cls, sp, pack)!, {}, EMPTY), x = deriveCharacter(h); n++;
      const is = [x.ac, h.data.maxHp, x.initiative, x.passive, h.data.coins.gm], must = [a.ac, a.hp, a.ini, a.pp, a.gold]; if (String(is) !== String(must)) wrong.push(`${cls} ${sp} ${pack}: ${is} statt ${must}`);
    }
    expect(n).toBe(240); expect(wrong).toEqual([]);
  });
});
