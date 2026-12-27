import type { Id } from '@/core/types';
import type { Ansage, ChatMsg, Teile } from './typen';

/** Transport to the relay: one WebSocket that comes back by itself, and the pure state of a player's device. */
export type Leitungszustand = 'verbindet' | 'offen' | 'getrennt';
export interface Leitung { send: (m: unknown) => boolean; close: () => void; retry: () => void; backlog: () => number }
/** 0.5 s, 1 s, 2 s … up to 15 s, with some chance so that a class does not knock all at once. */
export const wartezeit = (n: number, zufall = Math.random()) => Math.min(15_000, 500 * 2 ** Math.min(n, 6)) * (0.75 + zufall * 0.5);
/** '' = the server this page came from. Accepts '192.168.0.5:8787', 'http://…' and 'wss://…'. */
export function wsAddress(server: string, here: { protocol: string; host: string } = location): string {
  const s = server.trim().replace(/\/+$/, '');
  if (!s) return here.protocol === 'https:' ? `wss://${here.host}/ws` : `ws://${here.host || 'localhost:8787'}/ws`;
  const m = s.match(/^(?:(https?|wss?):\/\/)?([^/]+)(\/.*)?$/i);
  const safe = m?.[1] ? /^(https|wss)$/i.test(m[1]) : false;
  return `${safe ? 'wss' : 'ws'}://${m?.[2] ?? s}${m?.[3] ?? ''}/ws`;
}
export const httpAddress = (server: string, here?: { protocol: string; host: string }) => wsAddress(server, here).replace(/^ws/, 'http').replace(/\/ws$/, '');
/** After these closings the server does not want us back. */
const ENDE = new Set([4003, 4004, 4005, 4006, 4007, 4009, 4010]);

export function verbinde(o: { url: string; hello: () => unknown; onMessage: (m: any) => void; onState: (s: Leitungszustand, ende?: boolean) => void }): Leitung {
  let ws: WebSocket | null = null, tries = 0, over = false, timer: any = 0, heard = 0;
  const open = () => {
    clearTimeout(timer);
    if (over) return;
    o.onState('verbindet');
    let mine: WebSocket;
    try { mine = ws = new WebSocket(o.url); } catch { o.onState('getrennt'); timer = setTimeout(open, wartezeit(tries++)); return; }
    heard = Date.now();
    mine.onopen = () => { heard = Date.now(); mine.send(JSON.stringify(o.hello())); };
    mine.onmessage = (e) => { heard = Date.now(); let m: any; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'pong') return; if (m.t === 'drin' || m.t === 'raum') { tries = 0; o.onState('offen'); } o.onMessage(m); };
    mine.onclose = (e) => { if (ws !== mine) return; ws = null; if (over) return; const end = ENDE.has(e.code); o.onState('getrennt', end); if (!end) timer = setTimeout(open, wartezeit(tries++)); };
  };
  const beat = setInterval(() => {
    if (ws?.readyState === 1) { if (Date.now() - heard > 35_000) ws.close(); else ws.send('{"t":"ping"}'); }
  }, 12_000);
  // a phone that wakes up should not wait for the backoff
  const wake = () => { if (document.visibilityState === 'visible' && !ws && !over) { tries = 0; open(); } };
  if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', wake); addEventListener('online', wake); }
  open();
  return {
    send: (m) => { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; },
    backlog: () => ws?.bufferedAmount ?? 0,
    retry: () => { tries = 0; if (!ws) open(); },
    close: () => { over = true; clearTimeout(timer); clearInterval(beat); if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); } ws?.close(); ws = null; },
  };
}

// ------------------------------------------------------------------ player's device: pure reducer
export const GRUND: Record<string, string> = {
  'kein-raum': 'Diese Runde gibt es nicht. Prüfe den Code oder frag deine Spielleitung, ob die Runde schon offen ist.',
  gesperrt: 'Die Spielleitung hat dich aus der Runde genommen.', voll: 'Die Runde ist voll.', geschlossen: 'Die Spielleitung hat die Runde beendet.',
  abgeloest: 'Du spielst gerade in einem anderen Fenster weiter.', unvollstaendig: 'Bitte gib deinen Namen ein.', 'zu-schnell': 'Zu viele Versuche. Warte kurz und versuch es noch einmal.', 'zu-gross': 'Die Nachricht war zu lang.',
};
export interface SpielerState { phase: 'start' | 'verbindet' | 'drin' | 'getrennt' | 'ende'; grund?: string; id?: string; /** the game master's browser is connected */ leitung: boolean; teile: Partial<Teile>; ruf: { id: string; text: string } | null; nein: { at: number; text: string } | null }
export const SPIELER_START: SpielerState = { phase: 'start', leitung: false, teile: {}, ruf: null, nein: null };
export function reduceSpieler(s: SpielerState, m: any, now = Date.now()): SpielerState {
  switch (m?.t) {
    case 'zustand': return m.s === 'offen' ? s : { ...s, phase: m.ende ? 'ende' : m.s === 'verbindet' && s.phase === 'start' ? 'verbindet' : s.phase === 'ende' ? 'ende' : m.s === 'getrennt' || s.phase === 'getrennt' ? 'getrennt' : s.phase };
    case 'drin': return { ...s, phase: 'drin', id: m.id, leitung: !!m.leitung, grund: undefined };
    case 'leitung': return { ...s, leitung: !!m.da };
    case 'fehler': return { ...s, grund: m.grund, phase: m.grund === 'zu-schnell' || m.grund === 'zu-gross' ? s.phase : 'ende' };
    case 'abgeloest': return { ...s, phase: 'ende', grund: 'abgeloest' };
    case 'dm': {
      const d = m.d as Ansage;
      if (d?.a === 'teil') return { ...s, teile: { ...s.teile, [d.key]: d.v } };
      if (d?.a === 'ruf') return { ...s, ruf: { id: d.id, text: d.text } };
      if (d?.a === 'nein') return { ...s, nein: { at: now, text: d.text } };
      return s;
    }
    default: return s;
  }
}
/** Chat messages somebody may read: everything for all, and private ones they wrote or got. */
export const lesbar = (m: ChatMsg, id: string) => !m.an || m.an === id || m.von === id;

/** Puts the pieces of a picture together. */
export class Sammler {
  private parts = new Map<Id, string[]>();
  add(d: Extract<Ansage, { a: 'asset' }>): Blob | null {
    const p = d.i === 0 ? [] : this.parts.get(d.id);
    if (!p || p.length !== d.i) return null;
    p.push(d.b); this.parts.set(d.id, p);
    if (p.length < d.n) return null;
    this.parts.delete(d.id);
    const raw = atob(p.join('')), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: d.type });
  }
}
/** Cuts a file into base64 pieces (length divisible by 4, so that they join). */
export async function stuecke(blob: Blob, size = 240_000): Promise<string[]> {
  const bytes = new Uint8Array(await blob.arrayBuffer()), out: string[] = [], step = size - (size % 3);
  for (let i = 0; i < bytes.length; i += step) { let raw = ''; for (let k = i; k < Math.min(bytes.length, i + step); k += 8192) raw += String.fromCharCode(...bytes.subarray(k, Math.min(bytes.length, i + step, k + 8192))); out.push(btoa(raw)); }
  return out;
}
