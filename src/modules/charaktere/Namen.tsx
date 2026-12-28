import { updateEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { Button, EntityImage, Field, Modal, TextInput } from '@/ui';
import { summaryOf } from './bauen';
import { change } from './teile';

/** The names of the whole group in one place. Every field saves itself. */
export function Namen({ heroes, onClose }: { heroes: Entity<'character'>[]; onClose: () => void }) {
  return <Modal title="Namen eintragen" width={680} onClose={onClose} footer={<Button variant="haupt" onClick={onClose}>Fertig</Button>}>
    <ul className="cb-namen">{heroes.map((h) => { const what = summaryOf(h.data); return <li key={h.id}><EntityImage entity={h} size={56} /><p>{what}</p>
      <Field label="Name"><TextInput value={h.name} maxLength={60} aria-label={`Name: ${what}`} onChange={(v) => { const name = v.trim(); if (name) void updateEntity(h.id, { name }); }} /></Field>
      <Field label="Gespielt von"><TextInput value={h.data.player} maxLength={60} aria-label={`Gespielt von: ${what}`} onChange={(v) => void change(h.id, (c) => { c.player = v.trim() || undefined; })} /></Field></li>; })}</ul>
  </Modal>;
}
