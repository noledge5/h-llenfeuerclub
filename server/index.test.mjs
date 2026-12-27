import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ALPHABET, makeCode, startServer } from './index.mjs';

let server;
const open = [];
const token = (n) => `geheimes-token-${n}-0123456789`;
/** A client that collects what it hears. `next(t)` waits for a message of that type. */
async function client() {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
  const heard = [], waiting = [];
  let closed = null;
  ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); const i = waiting.findIndex((w) => w.t === m.t); if (i >= 0) waiting.splice(i, 1)[0].ok(m); else heard.push(m); });
  const ended = new Promise((ok) => ws.on('close', (code) => { closed = code; ok(code); }));
  ws.on('error', () => {});
  await new Promise((ok) => ws.on('open', ok));
  open.push(ws);
  return {
    ws, heard, ended, isClosed: () => closed,
    send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    next: (t) => { const i = heard.findIndex((m) => m.t === t); if (i >= 0) return Promise.resolve(heard.splice(i, 1)[0]); return new Promise((ok, no) => { const w = { t, ok }; waiting.push(w); setTimeout(() => no(new Error(`nichts vom Typ ${t} gehört, nur ${JSON.stringify(heard)}`)), 1500); }); },
  };
}
async function room() {
  const dm = await client();
  dm.send({ t: 'raum' });
  const r = await dm.next('raum');
  return { dm, ...r };
}
async function join1(code, n = 1, name = `Spieler ${n}`) {
  const p = await client();
  p.send({ t: 'beitreten', code, name, token: token(n) });
  return { p, ...(await p.next('drin')) };
}
beforeEach(async () => { server = await startServer({ port: 0, host: '127.0.0.1', root: join(tmpdir(), 'gibt-es-nicht') }); });
afterEach(async () => { open.splice(0).forEach((w) => w.terminate()); await server.close(); });

describe('Räume', () => {
  it('gibt einen Code aus 6 eindeutigen Buchstaben und ein Geheimnis', async () => {
    const { code, secret } = await room();
    expect(code).toMatch(/^[A-Z]{6}$/);
    expect([...code].every((c) => ALPHABET.includes(c))).toBe(true);
    expect(secret.length).toBeGreaterThan(20);
    for (const c of 'IJLOQUV') expect(ALPHABET).not.toContain(c);
    expect(new Set(Array.from({ length: 200 }, makeCode)).size).toBeGreaterThan(195);
  });
  it('lässt mit falschem Geheimnis niemanden an die Leitung', async () => {
    const { code } = await room();
    const thief = await client();
    thief.send({ t: 'raum', code, secret: 'x'.repeat(32) });
    expect((await thief.next('fehler')).grund).toBe('falsches-geheimnis');
    expect(await thief.ended).toBe(4003);
    const noSecret = await client();
    noSecret.send({ t: 'raum', code });
    expect((await noSecret.next('fehler')).grund).toBe('falsches-geheimnis');
  });
  it('weist unbekannte Codes ab', async () => {
    const p = await client();
    p.send({ t: 'beitreten', code: 'ZZZZZZ', name: 'Mira', token: token(1) });
    expect((await p.next('fehler')).grund).toBe('kein-raum');
  });
  it('bringt den Raum nach einem Neustart des Servers zurück', async () => {
    const { code, secret } = await room();
    await server.close();
    server = await startServer({ port: 0, host: '127.0.0.1' });
    const dm = await client();
    dm.send({ t: 'raum', code, secret });
    expect(await dm.next('raum')).toMatchObject({ code, secret });
  });
});

describe('Weiterleiten', () => {
  it('schickt eine Nachricht nur an die gemeinte Person', async () => {
    const { dm, code } = await room();
    const a = await join1(code, 1, 'Mira'), b = await join1(code, 2, 'Tarek');
    dm.send({ t: 'an', an: a.id, d: { a: 'privat', text: 'nur für Mira' } });
    dm.send({ t: 'an', an: '*', d: { a: 'alle' } });
    expect((await a.p.next('dm')).d.text).toBe('nur für Mira');
    expect((await b.p.next('dm')).d).toEqual({ a: 'alle' });
    expect(JSON.stringify(b.p.heard)).not.toContain('nur für Mira');
  });
  it('gibt Wünsche der Spielenden nur der Leitung, mit echter Absenderin', async () => {
    const { dm, code } = await room();
    const a = await join1(code, 1), b = await join1(code, 2);
    a.p.send({ t: 'an', d: { a: 'hand', an: true }, von: b.id });
    expect(await dm.next('von')).toEqual({ t: 'von', von: a.id, d: { a: 'hand', an: true } });
    await new Promise((r) => setTimeout(r, 60));
    expect(b.p.heard.filter((m) => m.t === 'von' || m.t === 'dm')).toEqual([]);
  });
  it('lässt Spielende keine Befehle der Leitung geben', async () => {
    const { code } = await room();
    const a = await join1(code, 1), b = await join1(code, 2);
    a.p.send({ t: 'raus', id: b.id });
    a.p.send({ t: 'schliessen' });
    a.p.send({ t: 'raum', code });
    await new Promise((r) => setTimeout(r, 80));
    expect(b.p.isClosed()).toBe(null);
    expect(server.rooms.has(code)).toBe(true);
  });
  it('merkt sich den letzten Stand für die Rückkehr, auch ohne Leitung', async () => {
    const { dm, code } = await room();
    const a = await join1(code, 1);
    dm.send({ t: 'an', an: a.id, merken: 'bogen', d: { a: 'teil', key: 'bogen', v: 1 } });
    dm.send({ t: 'an', an: a.id, merken: 'bogen', d: { a: 'teil', key: 'bogen', v: 2 } });
    await a.p.next('dm'); await a.p.next('dm');
    a.p.ws.terminate(); dm.ws.close();
    await new Promise((r) => setTimeout(r, 60));
    const again = await join1(code, 1);
    expect(again.id).toBe(a.id);
    expect(again.leitung).toBe(false);
    expect((await again.p.next('dm')).d.v).toBe(2);
  });
  it('wirft raus und lässt nicht wieder herein', async () => {
    const { dm, code } = await room();
    const a = await join1(code, 1);
    dm.send({ t: 'raus', id: a.id });
    expect((await a.p.next('fehler')).grund).toBe('gesperrt');
    const again = await client();
    again.send({ t: 'beitreten', code, name: 'Mira', token: token(1) });
    expect((await again.next('fehler')).grund).toBe('gesperrt');
  });
});

describe('Grenzen', () => {
  it('trennt bei zu großen Nachrichten von Spielenden', async () => {
    const { code, dm } = await room();
    const a = await join1(code, 1);
    a.p.send({ t: 'an', d: { a: 'chat', text: 'x'.repeat(20_000) } });
    expect((await a.p.next('fehler')).grund).toBe('zu-gross');
    expect(await a.p.ended).toBe(1009);
    expect(dm.heard.some((m) => m.t === 'von')).toBe(false);
  });
  it('bremst Dauerfeuer', async () => {
    const { code } = await room();
    const a = await join1(code, 1);
    for (let i = 0; i < 300; i++) a.p.send({ t: 'an', d: { a: 'hand', an: true } });
    expect((await a.p.next('fehler')).grund).toBe('zu-schnell');
  });
  it('trennt bei Unsinn', async () => {
    const a = await client();
    a.send('kein json');
    expect((await a.next('fehler')).grund).toBe('unverstanden');
  });
});

describe('Dateien', () => {
  it('liefert dist aus und nichts darüber hinaus', async () => {
    await server.close();
    const dir = mkdtempSync(join(tmpdir(), 'hfc-'));
    writeFileSync(join(dir, 'index.html'), '<h1>da</h1>');
    server = await startServer({ port: 0, host: '127.0.0.1', root: dir });
    const url = `http://127.0.0.1:${server.port}`;
    expect(await (await fetch(url)).text()).toContain('da');
    for (const bad of ['/%2e%2e/%2e%2e/etc/passwd', '/..%2f..%2fetc%2fpasswd', '/../package.json']) expect((await fetch(url + bad)).status).toBeGreaterThanOrEqual(400);
    expect((await (await fetch(`${url}/api/status`)).json()).app).toBe('hoellenfeuerclub-runde');
  });
});
