import { createPortal } from 'react-dom';
import Halt from '~icons/game-icons/halt';
import Curtain from '~icons/game-icons/theater-curtains';
import Pact from '~icons/game-icons/round-table';
import Print from '~icons/lucide/printer';
import { updateEntity } from '@/core/db';
import { useCampaign } from '@/core/hooks';
import { Button, Field, Panel, TextArea } from '@/ui';
import { type Check, checks } from './logic';
import { CheckList, XCard } from './parts';

export interface Safety { lines: Check[]; veils: Check[]; rules: Check[]; note?: string }
const LINES = ['Gewalt gegen Kinder', 'Sexuelle Gewalt', 'Folter', 'Tod von Tieren im Detail', 'Mobbing am Tisch'], VEILS = ['Schwere Verletzungen', 'Liebesszenen', 'Hinrichtungen'];
const RULES = ['Wer spricht, wird nicht unterbrochen.', 'Handys bleiben weg, außer für den Charakterbogen.', 'Wir entscheiden gemeinsam, die Spielleitung hat das letzte Wort bei Regeln.', 'Niemand spielt gegen die eigene Gruppe, ohne dass alle einverstanden sind.', 'Wer die X-Karte nutzt, muss nichts erklären.'];
export function SafetyView() {
  const c = useCampaign(); if (!c) return null;
  const s: Safety = { lines: [], veils: [], rules: [], ...(c.data.sicherheit ?? {}) }, set = (p: Partial<Safety>) => void updateEntity<'campaign'>(c.id, { data: { sicherheit: { ...s, ...p } } });
  const ideas = (key: 'lines' | 'veils' | 'rules', all: string[]) => { const rest = all.filter((t) => !s[key].some((x) => x.text === t)); return !!rest.length && <div className="reihe" style={{ marginTop: 10 }}>{rest.map((t) => <Button key={t} size="klein" variant="geist" className="sitz-idee" onClick={() => set({ [key]: [...s[key], ...checks([t])] })}>+ {t}</Button>)}</div>; };
  const strip = (l: Check[]) => l.map((x) => ({ ...x, done: false }));
  return <>
    <section className="sitz-xbuehne"><div className="sitz-xkarte" aria-hidden>X</div><div><h2>Die X-Karte</h2><p>Wird es jemandem zu viel, hebt die Person die Karte. Dann hält das Spiel sofort an, ohne Fragen und ohne Erklärung. Der Knopf stoppt auch den Spielerbildschirm und die Uhr.</p><div className="reihe"><XCard /><Button icon={Print} variant="haupt" onClick={() => window.print()}>Tischregeln drucken</Button></div></div></section>
    <div className="sitz-spalten">
      <Panel title="Linien: kommt nicht vor" icon={Halt}><CheckList items={s.lines} add="Linie" placeholder="Was wollen wir nie im Spiel?" onChange={(l) => set({ lines: strip(l) })} />{ideas('lines', LINES)}</Panel>
      <Panel title="Schleier: nur angedeutet" icon={Curtain}><CheckList items={s.veils} add="Schleier" placeholder="Wo blenden wir ab?" onChange={(l) => set({ veils: strip(l) })} />{ideas('veils', VEILS)}</Panel>
      <Panel title="Regeln am Tisch" icon={Pact} className="sitz-breit"><CheckList items={s.rules} add="Regel" placeholder="Was gilt bei uns?" onChange={(l) => set({ rules: strip(l) })} />{ideas('rules', RULES)}<Field label="Erwartungen an die Kampagne" className="sitz-erwartung"><TextArea rows={3} placeholder="Ton, Schwierigkeit, Länge, was sich alle wünschen" value={s.note} onChange={(note) => set({ note })} /></Field></Panel>
    </div>
    {createPortal(<article className="sitz-druck"><h1>{c.name}</h1><p>So spielen wir zusammen.</p><div><section><h2>Linien</h2><p>Das kommt bei uns nicht vor.</p><ul>{s.lines.map((x) => <li key={x.id}>{x.text}</li>)}</ul></section><section><h2>Schleier</h2><p>Das deuten wir nur an und blenden ab.</p><ul>{s.veils.map((x) => <li key={x.id}>{x.text}</li>)}</ul></section></div><h2>Regeln am Tisch</h2><ol>{s.rules.map((x) => <li key={x.id}>{x.text}</li>)}</ol>{s.note && <><h2>Unsere Erwartungen</h2><p style={{ whiteSpace: 'pre-wrap' }}>{s.note}</p></>}<aside><b>X</b><p>Zum Ausschneiden: Wer diese Karte hebt, hält das Spiel an. Niemand muss erklären, warum.</p></aside></article>, document.body)}
  </>;
}
