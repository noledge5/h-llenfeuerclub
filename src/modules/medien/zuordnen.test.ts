import { describe, expect, it } from 'vitest';
import { eulenbachEntities } from '@/eulenbach';
import { exampleEntities } from '@/beispiel';
import srd from '../bestiarium/srd.json';
import { fileNameFor, matcher, nameFrom, near, type Wer, words } from './zuordnen';

const people = (l: any[]): Wer[] => l.filter((e) => ['character', 'npc', 'monster'].includes(e.kind)).map((e) => ({ id: e.id, kind: e.kind, name: e.name, nickname: e.data.nickname }));
const lib: Wer[] = (srd as any[]).map((e) => ({ id: e.id, kind: 'monster', name: e.name, bibliothek: true }));
const bsp = people(exampleEntities()), eul = people(eulenbachEntities()), find = matcher([...bsp, ...lib]), name = (id?: string) => [...bsp, ...lib].find((x) => x.id === id)?.name;

describe('Porträts über den Dateinamen zuordnen', () => {
  it('Umlaute, Trennzeichen und Schreibweisen sind gleich', () => { for (const s of ['Hauptfrau Flinkfuß', 'hauptfrau_flinkfuss', 'HauptfrauFlinkfuss']) expect(words(s)).toEqual(['hauptfrau', 'flinkfuss']); expect(words('Kämpferin')).toEqual(words('kaempferin')); expect(words('Ka\u0308mpferin')).toEqual(words('Kämpferin')); });
  it('jeder Name findet über seinen eigenen Dateinamen zurück', () => {
    for (const l of [bsp, eul]) { const m = matcher([...l, ...lib]); for (const p of l) for (const f of [`${fileNameFor(p.name)}_00001_.png`, `${p.name}.webp`]) { const t = m(f); expect([t.ids[0], ...t.auch], f).toContain(p.id); expect(t.art, f).toBe('sicher'); } }
    for (const p of lib) expect(name(matcher(lib)(`${fileNameFor(p.name)}_00012_.png`).ids[0])).toBe(p.name);
  });
  it('Vorname, Nummern und Beiwerk reichen', () => {
    for (const [f, n] of [['valeria.png', 'Valeria von Aschbrück'], ['ComfyUI_Thora_00012_.png', 'Thora Eisenherz'], ['portrait-anselm-final-v2.jpg', 'Bruder Anselm'], ['wolf_03.png', 'Wolf'], ['nebelwolf.png', 'Nebelwolf']]) { const t = find(f); expect(name(t.ids[0]), f).toBe(n); expect(t.art, f).toBe('sicher'); }
  });
  it('bei Zweifeln fragt die App', () => {
    for (const f of ['roter_drache.png', 'valria.png', 'koenig.png', 'valeria holding a wolf in the snow.png']) { const t = find(f); expect(t.art, f).toBe('pruefen'); expect(t.ids.length, f).toBeGreaterThan(0); }
    expect(find('valeria holding a wolf in the snow.png').ids.map(name)).toEqual(expect.arrayContaining(['Wolf', 'Valeria von Aschbrück']));
  });
  it('ohne Namen bleibt das Bild offen', () => { for (const f of ['ComfyUI_00001_.png', '1234567.png', 'zahnarzt.png', 'v2.png']) expect(find(f)).toEqual({ ids: [], auch: [], art: 'niemand' }); });
  it('der Ordner hilft mit', () => {
    expect(name(find('ComfyUI_00001_.png', 'Bilder/Mirella').ids[0])).toBe('Mirella Sand'); expect(find('ComfyUI_00001_.png', 'Monster').art).toBe('niemand');
    const m = matcher([{ id: 'n', kind: 'npc', name: 'Snirk' }, { id: 'm', kind: 'monster', name: 'Snirk' }]); expect(m('snirk.png')).toEqual({ ids: ['n', 'm'], auch: ['m'], art: 'sicher' }); expect(m('snirk.png', 'Monster').ids[0]).toBe('m');
  });
  it('die Kampagne geht vor, Namensvettern derselben Art werden nachgefragt', () => {
    expect(matcher([{ id: 'b', kind: 'monster', name: 'Wolf', bibliothek: true }, { id: 'k', kind: 'monster', name: 'Wolf' }])('wolf.png')).toMatchObject({ ids: ['k', 'b'], art: 'sicher' });
    expect(matcher([{ id: '1', kind: 'npc', name: 'Wache' }, { id: '2', kind: 'npc', name: 'Wache' }])('wache.png')).toEqual({ ids: ['1', '2'], auch: [], art: 'pruefen' });
  });
  it('Tippfehler und neue Namen', () => { expect(near('valria', 'valeria')).toBe(true); expect(near('wolf', 'wold')).toBe(false); expect(near('mirabel', 'mirella')).toBe(false); expect(nameFrom('meister_holger_von_eulenbach_00001_.png')).toBe('Meister Holger von Eulenbach'); expect(nameFrom('ComfyUI_00001_.png')).toBe(''); });
});
