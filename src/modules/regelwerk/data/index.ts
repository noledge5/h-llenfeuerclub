import type { RuleDef } from './def';

const files = import.meta.glob<RuleDef[]>('./[0-9]*.ts', { eager: true, import: 'default' });
/** All built-in rules in reading order. */
export const RULES: RuleDef[] = Object.keys(files).sort().flatMap((k) => files[k]);

export const ATTRIBUTION = [
  'Dieses Regelwerk enthält Material aus dem System Reference Document 5.2.1 („SRD 5.2.1“) von Wizards of the Coast LLC, verfügbar unter https://www.dndbeyond.com/srd. Das SRD 5.2.1 ist lizenziert unter der Creative Commons Attribution 4.0 International License, abrufbar unter https://creativecommons.org/licenses/by/4.0/legalcode.',
  'Die Fassung 2014 beruht auf dem System Reference Document 5.1 („SRD 5.1“) von Wizards of the Coast LLC, verfügbar unter https://dnd.wizards.com/resources/systems-reference-document, unter derselben Lizenz.',
  'Die Texte sind neu formuliert, gekürzt, in Meter umgerechnet und um eigene Beispiele ergänzt. Einträge mit der Quelle „eigen“ stammen nicht aus dem SRD.',
];
