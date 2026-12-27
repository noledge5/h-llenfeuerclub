import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '@/core/db';
import { moduleById } from '@/core/registry';
import { toast } from '@/core/store';
import type { Asset } from '@/core/types';
import { Button, ConfirmButton, LinkButton, Panel } from '@/ui';
import Flame from '~icons/game-icons/fluffy-flame';
import { version } from '../../../package.json';
import { size } from './format';
import { unusedAssets } from './sicherung';

export function Storage() {
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null), [safe, setSafe] = useState<boolean | null>(null), [unused, setUnused] = useState<Asset[] | null>(null), [busy, setBusy] = useState(false);
  const parts = useLiveQuery(async () => {
    const p = { bilder: 0, klang: 0, zeitpunkte: 0, anderes: 0, dateien: 0, eintraege: await db.entities.count() };
    await db.assets.each((a) => { p.dateien++; p[a.type.startsWith('image/') ? 'bilder' : a.type.startsWith('audio/') ? 'klang' : 'anderes'] += a.size; });
    await db.kv.where('key').startsWith('zeitpunkt:').each((r) => { p.zeitpunkte += r.value.size ?? 0; });
    return p;
  }, []);
  useEffect(() => { void navigator.storage?.estimate?.().then((e) => setQuota({ usage: e.usage ?? 0, quota: e.quota ?? 0 })); void navigator.storage?.persisted?.().then(setSafe); }, [parts]);
  if (!parts) return null;
  const known = parts.bilder + parts.klang + parts.anderes + parts.zeitpunkte, rest = Math.max(0, (quota?.usage ?? 0) - known), total = known + rest || 1;
  const rows = [['Bilder und Karten', parts.bilder, 'var(--glut)'], ['Klänge', parts.klang, 'var(--arkan)'], ['Zeitpunkte', parts.zeitpunkte, 'var(--gold)'], ['Andere Dateien', parts.anderes, 'var(--amethyst)'], ['Texte, Regeln und App', rest, 'var(--gruenspan)']] as const;
  return <>
    <Panel title="Belegt auf diesem Gerät"><div className="stapel" style={{ '--s': '16px' } as any}><p>{quota ? <><b>{size(quota.usage)}</b> von etwa {size(quota.quota)}, die der Browser erlaubt.</> : 'Dein Browser verrät nicht, wie viel Platz frei ist.'} {parts.eintraege} Einträge, {parts.dateien} Dateien.</p>
      <div className="einstellungen-speicher" aria-hidden>{rows.filter(([, v]) => v > 0).map(([n, v, c]) => <i key={n} style={{ width: `${(v / total) * 100}%`, background: c }} />)}</div>
      <div className="einstellungen-legende">{rows.filter(([, v]) => v > 0).map(([n, v, c]) => <span key={n}><i style={{ background: c }} />{n}: {size(v)}</span>)}</div></div></Panel>
    <div className="einstellungen-zwei">
      <Panel title="Dauerhaft behalten"><div className="stapel">{safe ? <p>Der Browser hat zugesagt, deine Daten nicht von selbst zu löschen. Sichern bleibt trotzdem wichtig.</p> : <><p>Wird der Platz auf dem Gerät knapp, darf der Browser Daten löschen. Bitte ihn, das hier nicht zu tun.</p><Button style={{ alignSelf: 'flex-start' }} disabled={!navigator.storage?.persist} onClick={() => void navigator.storage.persist().then((ok) => { setSafe(ok); toast(ok ? 'Deine Daten bleiben dauerhaft' : 'Der Browser hat abgelehnt. Installiere die App oder setze ein Lesezeichen, dann klappt es meist.', { tone: ok ? 'gut' : 'warnung' }); })}>Dauerhaften Speicher anfragen</Button></>}</div></Panel>
      <Panel title="Aufräumen"><div className="stapel">{!unused ? <><p>Findet Dateien, die kein Eintrag, keine Fassung und kein Zeitpunkt mehr benutzt.</p><Button style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => { setBusy(true); void unusedAssets().then(setUnused).finally(() => setBusy(false)); }}>Unbenutzte Dateien suchen</Button></> : !unused.length ? <p>Alles wird gebraucht. Es gibt nichts aufzuräumen.</p>
        : <><p><b>{unused.length} {unused.length === 1 ? 'Datei' : 'Dateien'}</b> ohne Verwendung, zusammen {size(unused.reduce((s, a) => s + a.size, 0))}: {unused.slice(0, 5).map((a) => a.name).join(', ')}{unused.length > 5 && ' …'}</p><p className="leise">Favoriten und Dateien in Ordnern bleiben immer erhalten.</p><ConfirmButton style={{ alignSelf: 'flex-start' }} ask="Endgültig löschen?" onConfirm={() => void db.assets.bulkDelete(unused.map((a) => a.id)).then(() => { setUnused(null); toast('Aufgeräumt', { tone: 'gut' }); })}>Löschen</ConfirmButton></>}</div></Panel>
    </div></>;
}

const KEYS: [string, string[], string][] = [
  ['Überall', ['Strg', 'K'], 'Suche öffnen (am Mac: ⌘ K)'], ['Überall', ['Esc'], 'Dialog, Schublade oder Suche schließen'], ['Überall', ['Tab'], 'Zum nächsten Bedienelement, mit Umschalt zurück'],
  ['Felder', ['Enter'], 'Eingabe sofort übernehmen'], ['Felder', ['↑', '↓'], 'Zahl um eins ändern'], ['Texte', ['[', '['], 'Eintrag verknüpfen, danach den Namen tippen'],
  ...(moduleById('regelwerk') ? [['Regelwerk', ['/'], 'Ins Suchfeld springen'] as [string, string[], string]] : []),
];
export function Shortcuts() {
  return <Panel title="Tastenkürzel"><div className="stapel" style={{ '--s': '20px' } as any}>{[...new Set(KEYS.map((k) => k[0]))].map((g) => <section key={g}><h3 style={{ marginBottom: 10 }}>{g}</h3><dl className="einstellungen-tasten">{KEYS.filter((k) => k[0] === g).map(([, keys, text]) => <div key={text} style={{ display: 'contents' }}><dt>{keys.map((k, i) => <span key={i}>{!!i && ' '}<kbd>{k}</kbd></span>)}</dt><dd>{text}</dd></div>)}</dl></section>)}</div></Panel>;
}

export function About() {
  return <>
    <section className="einstellungen-tresor"><Flame aria-hidden /><div className="stapel"><h2>Höllenfeuerclub {version}</h2><p>Vom ersten Gedanken bis zum letzten Würfelwurf: ein Werkzeugkasten für Spielleitungen, gebaut für eine Spielrunde in der Schule und alle, die gern erzählen.</p></div></section>
    <Panel title="Datenschutz, in einfachen Worten"><div className="text"><ul><li>Alles, was du schreibst, bleibt in diesem Browser auf diesem Gerät. Es gibt kein Konto und keine Werbung.</li><li>Die App schickt nichts ins Netz. Nur wenn du selbst Spielgeräte einlädst oder den KI-Assistenten einrichtest, verlassen Daten das Gerät, und zwar genau die, die dafür nötig sind.</li><li>Löschst du die Browserdaten, sind auch die Kampagnen weg. Deshalb gibt es die Sicherung.</li><li>In der Schule: Trage für Spielende lieber Vornamen oder Spitznamen ein, keine vollen Namen.</li></ul><p><a href="#/m/einstellungen/sichern">Zur Sicherung</a></p></div></Panel>
    <Panel title="Lizenzen"><div className="stapel"><p>Regelinhalte stammen aus dem System Reference Document 5.1 und 5.2 von Wizards of the Coast LLC (<a href="https://creativecommons.org/licenses/by/4.0/legalcode.de" target="_blank" rel="noreferrer">CC BY 4.0</a>), übersetzt und angepasst. Die App ist kein offizielles Produkt.</p><p>Symbole: Game-icons.net (CC BY 3.0) und Lucide (ISC). Schriften: Alegreya, Alegreya Sans und Grenze Gotisch (SIL Open Font License).</p>{moduleById('medien') && <LinkButton href="#/m/medien">Alle Quellen für Bilder und Klänge</LinkButton>}</div></Panel>
  </>;
}
