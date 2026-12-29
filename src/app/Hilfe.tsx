import { useEffect, useState } from 'react';
import { HILFE, istKern, type Wort, WOERTER, wortFuer } from '@/core/hilfe';
import { AREAS, MODULES, moduleById } from '@/core/registry';
import { moduleHref } from '@/core/router';
import { Drawer } from '@/ui';
import Ask from '~icons/lucide/circle-help';
import './hilfe.css';

const Liste = ({ list }: { list: Wort[] }) => <dl className="hilfe-woerter">{list.map((w) => <div key={w.wort}><dt>{w.wort}{w.kurz && <span>{w.kurz}</span>}</dt><dd>{w.text}</dd></div>)}</dl>;

/** The game itself, for somebody who has never seen it. */
export function Grundlagen({ offen }: { offen?: boolean }) {
  return <details className="hilfe-grund" open={offen}><summary>Rollenspiel in fünf Minuten</summary>
    <h3>Was ist das?</h3><p>Ihr erzählt zusammen eine Geschichte. Jede Person am Tisch spielt eine Figur. Du erzählst, was diese Figuren sehen und hören, und spielst alle anderen: die Wirtin, die Wache, das Monster. Kann etwas schiefgehen, entscheiden die Würfel. Gewinnen oder verlieren kann hier niemand.</p>
    <h3>Was braucht ihr?</h3><p>Zwei bis fünf Freunde, etwa drei Stunden Zeit, Papier und Stifte. Würfel sind schön, die App hat aber auch welche.</p>
    <h3>So läuft ein Abend</h3><ol><li><b>Spielen.</b> Der große Knopf auf der Startseite öffnet die Szene, die gerade dran ist.</li><li><b>Vorlesen.</b> Lies den Text auf dem hellen Papier laut vor.</li><li><b>Fragen: „Was tut ihr?“</b> Alle erzählen, was ihre Figur macht. Du sagst, was dann passiert.</li><li><b>Würfeln, wenn es spannend ist.</b> Ein Würfel mit 20 Seiten, dazu der passende Wert vom Bogen. Ab 10 klappt Leichtes, ab 15 Mittleres, ab 20 Schweres.</li><li><b>Weiter.</b> Unten auf der Seite steht, wie es weitergehen kann. Klick auf das, was die Gruppe tut.</li></ol>
    <h3>Drei Sätze, die immer helfen</h3><ul><li>Du kennst eine Regel nicht? Entscheide selbst und spielt weiter.</li><li>Die Gruppe hat eine verrückte Idee? Sag ja und lass würfeln.</li><li>Du bist unsicher? Mach fünf Minuten Pause und lies die nächste Szene.</li></ul>
    <h3>Und der Computer?</h3><p>Alles speichert sich von selbst, und Gelöschtes liegt erst einmal im Papierkorb. Klick dich also ruhig durch.</p>
  </details>;
}
/** What this page is for, the first steps, and the words on it. */
export function HilfeTafel({ id, area, onClose }: { id?: string; area?: string; onClose: () => void }) {
  const m = id ? moduleById(id) : undefined, h = id ? HILFE[id] : undefined, a = AREAS.find((x) => x.id === area);
  const words = (h?.woerter ?? []).map(wortFuer).filter((w): w is Wort => !!w), here = MODULES.filter((x) => x.area === area && istKern(x.id));
  return <Drawer title={id === 'szene' ? 'Eine Szene leiten' : m?.title ?? a?.title ?? 'So geht es'} width={500} onClose={onClose}><div className="hilfe">
    {id === 'szene' ? <><p className="hilfe-wozu">Das ist deine Seite am Spieltisch. Alles für diesen Moment der Geschichte steht hier von oben nach unten.</p><ol><li>Klick auf „Szene starten“.</li><li>Lies den Text auf dem hellen Papier laut vor.</li><li>Frag: „Was tut ihr?“ Darunter steht, was es zu entdecken gibt und was du dabei beachtest.</li><li>Rechts stehen die Personen, die du spielst, und Geheimnisse. Die liest du nicht vor.</li><li>Ganz unten wählst du, wie es weitergeht.</li></ol><Liste list={['Vorlesetext', 'Probe', 'SG', 'NSC'].map((w) => wortFuer(w)!)} /></>
      : h ? <><p className="hilfe-wozu">{h.wozu}</p><h3>Die ersten Schritte</h3><ol>{h.so.map((s) => <li key={s}>{s}</li>)}</ol>{!!words.length && <><h3>Wörter auf dieser Seite</h3><Liste list={words} /></>}</>
        : a ? <><p className="hilfe-wozu">Das sind die Werkzeuge für den Anfang:</p><ul className="hilfe-wege">{here.map((x) => <li key={x.id}><a href={moduleHref(x.id)} onClick={onClose}><x.icon aria-hidden /><span><b>{x.title}</b>{HILFE[x.id].wozu}</span></a></li>)}</ul></> : null}
    <Grundlagen offen={!id && !a} />
    <details className="hilfe-grund"><summary>Alle Wörter von A bis Z</summary><Liste list={[...WOERTER].sort((x, y) => x.wort.localeCompare(y.wort, 'de'))} /></details>
  </div></Drawer>;
}
export function HilfeKnopf({ id, area }: { id?: string; area?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [id, area]);
  return <><button type="button" className="kopf-hilfe" aria-expanded={open} title="Hilfe zu dieser Seite" onClick={() => setOpen(!open)}><Ask aria-hidden /><span>Hilfe</span></button>{open && <HilfeTafel id={id} area={area} onClose={() => setOpen(false)} />}</>;
}
