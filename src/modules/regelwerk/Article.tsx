import { useState } from 'react';
import { createEntity, deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import { Button, ConfirmButton, EntityPicker, Field, IconButton, Select, TextArea, TextInput, Toggle } from '@/ui';
import Pen from '~icons/lucide/message-square-quote';
import Stamp from '~icons/lucide/stamp';
import Star from '~icons/lucide/star';
import { type Book, hrefOf } from './book';
import { CHAPTER_ICONS, CONDITION_ICONS } from './icons';
import { RuleProse } from './RuleTerm';
import { CHAPTERS, chapterOf, type Edition, type HouseMode, type Rule, ruleId, slugOf, textFor } from './types';

const SOURCES: Record<string, string> = { 'srd-5.2': 'SRD 5.2', 'srd-5.1': 'SRD 5.1', eigen: 'eigener Text' };

export function Article({ rule, book, edition }: { rule: Rule; book: Book; edition: Edition }) {
  const d = rule.data, c = chapterOf(d.category), campaign = useCampaign();
  const I = CONDITION_ICONS[slugOf(rule.id)] ?? CHAPTER_ICONS[c.id];
  const [note, setNote] = useState(!!rule.secret);
  if (d.house) return <HouseArticle rule={rule} book={book} />;
  const changes = book.changes.get(rule.id) ?? [], replaced = changes.some((h) => h.data.mode === 'ersetzt');
  const other: Edition = edition === '2024' ? '2014' : '2024';
  const related = (d.related ?? []).map((s: string) => book.byId.get(ruleId(s))).filter(Boolean) as Rule[];
  const mentioned = book.library.filter((r) => r.id !== rule.id && r.data.related?.includes(slugOf(rule.id)) && !related.includes(r)).slice(0, 10);
  const addHouse = async (mode: HouseMode) => {
    if (!campaign) return;
    const e = await createEntity('rule', { name: mode === 'ersetzt' ? `${rule.name} (Hausregel)` : `${rule.name}: Zusatz`, campaignId: campaign.id, visibility: 'players', source: 'eigen', data: { house: true, mode, target: rule.id, category: d.category, short: '', text2024: mode === 'ersetzt' ? textFor(d, edition) : '', related: [slugOf(rule.id)], keywords: [] } });
    navigate(`m/regelwerk/${e.id}`);
  };
  return <article className="rw-artikel" style={{ '--kapitel': c.color } as any}>
    <header>
      <I className="rw-wappen" aria-hidden />
      <div><p className="rw-rubrik">{c.title}</p><h1>{rule.name}</h1>{d.english && <p className="rw-englisch">englisch <i lang="en">{d.english}</i></p>}</div>
      <div className="rw-knoepfe">
        <IconButton icon={Star} label={rule.favorite ? 'Aus den Favoriten nehmen' : 'Zu den Favoriten'} pressed={!!rule.favorite} className={rule.favorite ? 'rw-stern' : ''} onClick={() => void updateEntity(rule.id, { favorite: !rule.favorite }, { version: false })} />
        <IconButton icon={Pen} label="Eigener Kommentar" pressed={note} onClick={() => setNote(!note)} />
      </div>
    </header>
    <p className="rw-kurz">{(edition === '2014' && d.short2014) || d.short}</p>
    {changes.map((h) => <a key={h.id} className="rw-haus" href={hrefOf(h.id)}><Stamp aria-hidden /><span><b>{h.data.mode === 'ersetzt' ? 'Hausregel weicht ab' : 'Hausregel ergänzt'}: {h.name}</b><RuleProse text={h.data.short || h.data.text2024} skip={rule.id} />{h.visibility !== 'players' && <em>Nur für dich sichtbar</em>}</span></a>)}
    {changes.filter((h) => h.data.mode === 'ersetzt').length > 1 && <p className="rw-warnung">Zwei Hausregeln ersetzen denselben Eintrag. Schalte eine davon aus.</p>}
    {note && <Field label="Dein Kommentar, nur für dich" className="rw-kommentar"><TextArea rows={3} value={rule.secret} placeholder="Wie wir das am Tisch handhaben, Beispiele, Eselsbrücken …" onChange={(v) => void updateEntity(rule.id, { secret: v || undefined }, { version: false })} /></Field>}
    {d.text2014 ? <>
      {d.change && <div className="rw-neu"><b>Was ist neu?</b><RuleProse text={d.change} skip={rule.id} /></div>}
      <div className={`rw-vergleich${replaced ? ' rw-ersetzt' : ''}`}>
        <section className="rw-eigene"><h2>Fassung {edition}</h2><RuleProse className="rw-text rw-initiale" text={textFor(d, edition)} skip={rule.id} /></section>
        <section className="rw-andere"><h2>Fassung {other}</h2><RuleProse className="rw-text" text={textFor(d, other)} skip={rule.id} /></section>
      </div>
    </> : <div className={replaced ? 'rw-ersetzt' : undefined}><RuleProse className="rw-text rw-initiale" text={d.text2024} skip={rule.id} /></div>}
    {d.example && <aside className="rw-beispiel"><b>Beispiel</b><RuleProse text={d.example} skip={rule.id} /></aside>}
    {!!(related.length + mentioned.length) && <footer className="rw-siehe"><b>Siehe auch</b>{[...related, ...mentioned].map((r) => <a key={r.id} href={hrefOf(r.id)}>{r.name}</a>)}</footer>}
    <div className="rw-fuss">
      {campaign && <><Button size="klein" icon={Stamp} onClick={() => void addHouse('ergaenzt')}>Hausregel ergänzen</Button><Button size="klein" icon={Stamp} onClick={() => void addHouse('ersetzt')}>Durch Hausregel ersetzen</Button></>}
      <span className="leise">{d.text2014 ? 'Gilt je nach Fassung' : rule.source === 'eigen' ? 'Empfehlung' : 'In beiden Fassungen gleich'}, Quelle: {SOURCES[rule.source ?? ''] ?? rule.source}</span>
    </div>
  </article>;
}

/** Own rule: read like a rule, changed in place. */
export function HouseArticle({ rule, book }: { rule: Rule; book: Book }) {
  const d = rule.data, target = d.target ? (book.byId.get(d.target) as Rule | undefined) : undefined;
  const set = (data: Partial<Rule['data']>) => void updateEntity<'rule'>(rule.id, { data });
  const rival = target && d.mode === 'ersetzt' && !d.inactive ? (book.changes.get(target.id) ?? []).filter((h) => h.id !== rule.id && h.data.mode === 'ersetzt') : [];
  return <article className="rw-artikel rw-eigen">
    <header><Stamp className="rw-wappen" aria-hidden /><div><p className="rw-rubrik">Hausregel</p><h1>{rule.name}</h1></div></header>
    {target && <p className="rw-bezug">{d.mode === 'ersetzt' ? 'Ersetzt' : d.mode === 'ergaenzt' ? 'Ergänzt' : 'Gehört zu'} <a href={hrefOf(target.id)}>{target.name}</a>: {target.data.short}</p>}
    {!!rival.length && <p className="rw-warnung">Auch „{rival[0].name}“ ersetzt diese Regel. Schalte eine davon aus.</p>}
    <div className="rw-formular">
      <Field label="Name"><TextInput value={rule.name} onChange={(v) => void updateEntity(rule.id, { name: v || 'Hausregel' })} /></Field>
      <Field label="Kapitel"><Select label="Kapitel" value={d.category} onChange={(v) => set({ category: v })} options={CHAPTERS.map((c) => ({ value: c.id, label: c.title }))} /></Field>
      <Field label="Art"><Select<HouseMode> label="Art" value={d.mode ?? 'neu'} onChange={(v) => set({ mode: v })} options={[{ value: 'neu', label: 'Eigene Regel' }, { value: 'ergaenzt', label: 'Ergänzt eine Regel' }, { value: 'ersetzt', label: 'Ersetzt eine Regel' }]} /></Field>
      {d.mode !== 'neu' && <div className="feld"><span>Welche Regel?</span><EntityPicker kind="rule" value={d.target} onChange={(id) => set({ target: id })} allowCreate={false} filter={notHouse} placeholder="Regel suchen" /></div>}
    </div>
    <Field label="In einem Satz" hint="Erscheint auf dem Kärtchen, wenn du ein Regelwort antippst."><TextInput value={d.short} onChange={(v) => { set({ short: v }); void updateEntity(rule.id, { summary: v }); }} placeholder="Ein Heiltrank ist eine Bonusaktion." /></Field>
    <Field label="Die Regel"><TextArea rows={7} value={d.text2024} onChange={(v) => { set({ text2024: v }); void updateEntity(rule.id, { body: v }); }} placeholder="Was genau gilt? Kurze Sätze helfen am Tisch." /></Field>
    <div className="reihe">
      <Toggle checked={!d.inactive} onChange={(v) => set({ inactive: !v })}>Regel gilt</Toggle>
      <Toggle checked={rule.visibility === 'players'} onChange={(v) => void updateEntity(rule.id, { visibility: v ? 'players' : 'dm' })}>Spielende dürfen sie sehen</Toggle>
      <span className="rechts" />
      <ConfirmButton size="klein" onConfirm={async () => { await deleteEntity(rule.id); navigate('m/regelwerk/hausregeln'); toast(`„${rule.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(rule.id) } }); }}>Löschen</ConfirmButton>
    </div>
  </article>;
}
const notHouse = (e: any) => !e.data.house;
