import { draftEntity } from '@/core/db';
import { abilityName } from '@/core/rules';
import type { Entity } from '@/core/types';
import { CLASSES } from './daten/klassen';
import { BACKGROUNDS, FEATS, SPECIES } from './daten/spezies';

const src = (ed: string) => (ed === '2014' ? 'srd-5.1' : 'srd-5.2');
/** Classes, species, backgrounds and feats as library entries, for search and links. */
export async function rulesSeed(): Promise<Entity<any>[]> {
  const base = { campaignId: null, visibility: 'players' as const, createdAt: 0, updatedAt: 0 };
  return [
    ...CLASSES.map((c) => draftEntity('class', { ...base, id: `srd-klasse-${c.id}`, name: c.name, summary: c.motto, source: 'srd-5.2', tags: [`W${c.hitDie}`], data: { hitDie: c.hitDie, saves: c.saves },
      body: `${c.play}\n\n**Trefferwürfel:** W${c.hitDie}  \n**Rettungswürfe:** ${c.saves.map(abilityName).join(', ')}\n\n${c.features[2024].map((f) => `**Stufe ${f.level}, ${f.name}.** ${f.text}`).join('\n\n')}\n\n### ${c.subclass[2024].name}\n\n${c.subclass[2024].features.map((f) => `**Stufe ${f.level}, ${f.name}.** ${f.text}`).join('\n\n')}` })),
    ...SPECIES.map((s) => draftEntity('species', { ...base, id: `srd-spezies-${s.id}`, name: s.name, summary: s.motto, source: src(s.edition), tags: [s.edition], data: { speed: s.speed, size: s.size, darkvision: s.darkvision }, body: [...s.traits, ...(s.options?.list ?? [])].map((t) => `**${t.name}.** ${t.text}`).join('\n\n') })),
    ...BACKGROUNDS.map((b) => draftEntity('background', { ...base, id: `srd-hintergrund-${b.id}`, name: b.name, summary: b.motto, source: src(b.edition), tags: [b.edition], data: { skills: b.skills, abilities: b.abilities }, body: b.feature ? `**${b.feature.name}.** ${b.feature.text}` : undefined })),
    ...FEATS.map((f) => draftEntity('feat', { ...base, id: `srd-talent-${f.id}`, name: f.name, summary: f.text, source: src(f.edition), tags: [f.edition === 'beide' ? '2014 und 2024' : f.edition, { herkunft: 'Herkunftstalent', allgemein: 'Allgemein', kampfstil: 'Kampfstil', episch: 'Epische Gabe' }[f.group]], data: { group: f.group, minLevel: f.minLevel }, body: [f.condition && `Voraussetzung: ${f.condition}`, f.text].filter(Boolean).join('\n\n') })),
  ];
}
