// Relay for the players' devices. No database, no accounts: rooms live in memory.
// The game master's browser is the only authority. This server never reads the content, it only passes it on
// and keeps the last message of each kind per player, so that a phone that dropped out is back in a second.
//   npm run build && npm run server      then players open http://<ip>:8787
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';

export const APP = 'hoellenfeuerclub-runde';
export const VERSION = 1;
/** 6 letters, without the ones that look or sound alike (I, J, L, O, Q, U, V). */
export const ALPHABET = 'ABCDEFGHKMNPRSTWXYZ';
export const LIMITS = {
  masterBytes: 2 * 1024 * 1024, playerBytes: 16 * 1024, masterRate: 400, playerRate: 25,
  rooms: 200, players: 12, keptBytes: 6 * 1024 * 1024, joinsPerMinute: 60, roomHours: 12,
};
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.opus': 'audio/ogg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

export const makeCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const validCode = (c) => typeof c === 'string' && c.length === 6 && [...c].every((x) => ALPHABET.includes(x));
const same = (a, b) => { const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };
/** The public id of a player. It comes from their own token, so it survives a restart of the server. */
export const playerId = (code, token) => createHash('sha256').update(`${code}:${token}`).digest('base64url').slice(0, 12);

export function lanAddresses(port) {
  return Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${port}`);
}

export function startServer({ port = 8787, host = '0.0.0.0', root = fileURLToPath(new URL('../dist', import.meta.url)), limits = {}, log = () => {} } = {}) {
  const L = { ...LIMITS, ...limits };
  /** @type {Map<string, { code: string, secret: string, master: any, players: Map<string, any>, banned: Set<string>, seen: number }>} */
  const rooms = new Map();
  const joins = new Map();
  const base = resolve(root);
  let realPort = port;

  // ---------------------------------------------------------------- static files
  const http = createServer((req, res) => {
    const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, head).end(); return; }
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400, head).end(); return; }
    if (path === '/api/status') {
      res.writeHead(200, { ...head, 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ app: APP, version: VERSION, adressen: lanAddresses(realPort), bereit: existsSync(join(base, 'index.html')) }));
      return;
    }
    const file = path === '/' ? join(base, 'index.html') : normalize(join(base, path));
    if (file !== base && !file.startsWith(base + sep)) { res.writeHead(403, head).end(); return; }
    let info;
    try { info = statSync(file); } catch { info = null; }
    if (!info?.isFile()) {
      if (path === '/') { res.writeHead(503, { ...head, 'Content-Type': MIME['.html'] }).end('<!doctype html><meta charset="utf-8"><title>Höllenfeuerclub</title><body style="font:20px/1.5 sans-serif;background:#130f1e;color:#f3eada;padding:40px"><h1>Fast fertig</h1><p>Die App ist noch nicht gebaut. Führe im Projektordner <code>npm run build</code> aus und lade diese Seite neu.</p>'); return; }
      res.writeHead(404, head).end('Nicht gefunden'); return;
    }
    res.writeHead(200, { ...head, 'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  });

  // ---------------------------------------------------------------- rooms
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: L.masterBytes });
  const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); };
  const fail = (ws, grund, close = 4000) => { send(ws, { t: 'fehler', grund }); if (close) ws.close(close, grund); };
  const roster = (room) => send(room.master, { t: 'spieler', liste: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, online: !!p.ws })) });
  const toPlayers = (room, msg) => { const text = JSON.stringify(msg); for (const p of room.players.values()) send(p.ws, text); };

  function openRoom(ws, m) {
    let room = validCode(m.code) ? rooms.get(m.code) : undefined;
    if (room && !(typeof m.secret === 'string' && same(m.secret, room.secret))) return fail(ws, 'falsches-geheimnis', 4003);
    if (!room) {
      if (rooms.size >= L.rooms) return fail(ws, 'voll', 4005);
      // the server was restarted: the game master's browser brings its room back
      const back = validCode(m.code) && typeof m.secret === 'string' && m.secret.length >= 20 && m.secret.length <= 100;
      let code = back ? m.code : makeCode();
      while (rooms.has(code)) code = makeCode();
      room = { code, secret: back ? m.secret : randomBytes(24).toString('base64url'), master: null, players: new Map(), banned: new Set(), seen: Date.now() };
      rooms.set(code, room);
      log(`Runde ${code} geöffnet`);
    }
    if (room.master && room.master !== ws) { send(room.master, { t: 'abgeloest' }); room.master.close(4006, 'abgeloest'); }
    room.master = ws; room.seen = Date.now();
    ws.room = room; ws.role = 'leitung';
    send(ws, { t: 'raum', code: room.code, secret: room.secret });
    roster(room);
    toPlayers(room, { t: 'leitung', da: true });
  }
  function joinRoom(ws, m) {
    const now = Date.now(), list = (joins.get(ws.ip) ?? []).filter((t) => now - t < 60_000);
    list.push(now); joins.set(ws.ip, list);
    if (list.length > L.joinsPerMinute) return fail(ws, 'zu-schnell', 4008);
    const room = rooms.get(String(m.code ?? '').toUpperCase());
    if (!room) return fail(ws, 'kein-raum', 4004);
    const name = String(m.name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30);
    if (!name || typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 100) return fail(ws, 'unvollstaendig', 4007);
    const id = playerId(room.code, m.token);
    if (room.banned.has(id)) return fail(ws, 'gesperrt', 4009);
    let p = room.players.get(id);
    if (!p) {
      if (room.players.size >= L.players) return fail(ws, 'voll', 4005);
      p = { id, name, ws: null, kept: new Map(), bytes: 0 };
      room.players.set(id, p);
    }
    if (p.ws && p.ws !== ws) { const old = p.ws; p.ws = null; fail(old, 'abgeloest', 4006); }
    p.ws = ws; p.name = name;
    ws.room = room; ws.role = 'spieler'; ws.player = p;
    send(ws, { t: 'drin', id, name, leitung: !!room.master });
    for (const text of p.kept.values()) send(ws, text);
    roster(room);
  }
  function relayMaster(room, m) {
    if (m.t === 'an') {
      const text = JSON.stringify({ t: 'dm', d: m.d }), key = typeof m.merken === 'string' ? m.merken.slice(0, 60) : null;
      const ids = m.an === '*' ? [...room.players.keys()] : Array.isArray(m.an) ? m.an : [m.an];
      for (const id of ids) {
        const p = room.players.get(id);
        if (!p) continue;
        if (key) { const old = p.kept.get(key)?.length ?? 0; if (p.bytes - old + text.length <= L.keptBytes) { p.kept.set(key, text); p.bytes += text.length - old; } }
        send(p.ws, text);
      }
    } else if (m.t === 'raus') {
      const p = room.players.get(m.id);
      if (p) { room.banned.add(p.id); room.players.delete(p.id); if (p.ws) fail(p.ws, 'gesperrt', 4009); roster(room); }
    } else if (m.t === 'schliessen') closeRoom(room);
  }
  function closeRoom(room) {
    rooms.delete(room.code);
    for (const p of room.players.values()) if (p.ws) fail(p.ws, 'geschlossen', 4010);
    room.master?.close(1000, 'geschlossen');
    log(`Runde ${room.code} geschlossen`);
  }

  wss.on('connection', (ws, req) => {
    ws.ip = req.socket.remoteAddress ?? '';
    ws.alive = true; ws.bucket = 60; ws.last = Date.now();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    const greet = setTimeout(() => { if (!ws.role) ws.close(4001, 'stumm'); }, 10_000);
    ws.on('message', (raw, binary) => {
      ws.alive = true;
      const master = ws.role === 'leitung', rate = master ? L.masterRate : L.playerRate, now = Date.now();
      ws.bucket = Math.min(rate * 3, ws.bucket + ((now - ws.last) / 1000) * rate); ws.last = now;
      if (ws.bucket < 1) return fail(ws, 'zu-schnell', 4008);
      ws.bucket -= 1;
      if (binary) return fail(ws, 'unverstanden', 4002);
      if (!master && raw.length > L.playerBytes) return fail(ws, 'zu-gross', 1009);
      let m;
      try { m = JSON.parse(raw.toString()); } catch { return fail(ws, 'unverstanden', 4002); }
      if (!m || typeof m !== 'object') return fail(ws, 'unverstanden', 4002);
      if (m.t === 'ping') return send(ws, { t: 'pong' });
      if (!ws.role) { if (m.t === 'raum') openRoom(ws, m); else if (m.t === 'beitreten') joinRoom(ws, m); else fail(ws, 'unverstanden', 4002); return; }
      const room = ws.room;
      if (master) { if (room.master === ws) { room.seen = now; relayMaster(room, m); } } else if (m.t === 'an') send(room.master, { t: 'von', von: ws.player.id, d: m.d });
    });
    ws.on('close', () => {
      clearTimeout(greet);
      const room = ws.room;
      if (!room) return;
      if (ws.role === 'leitung') { if (room.master === ws) { room.master = null; room.seen = Date.now(); toPlayers(room, { t: 'leitung', da: false }); } } else if (ws.player.ws === ws) { ws.player.ws = null; roster(room); }
    });
  });
  const beat = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
    const now = Date.now();
    for (const room of rooms.values()) if (!room.master && now - room.seen > L.roomHours * 3_600_000) closeRoom(room);
    for (const [ip, list] of joins) if (!list.some((t) => now - t < 60_000)) joins.delete(ip);
  }, 20_000);
  beat.unref();

  return new Promise((done, bad) => {
    http.once('error', bad);
    http.listen(port, host, () => {
      realPort = http.address().port;
      done({ port: realPort, rooms, close: () => new Promise((r) => { clearInterval(beat); for (const ws of wss.clients) ws.terminate(); wss.close(() => http.close(() => r())); }) });
    });
  });
}

// ---------------------------------------------------------------- command line
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? process.argv[2] ?? 8787);
  startServer({ port, log: (t) => console.log(`${new Date().toLocaleTimeString('de-DE')}  ${t}`) }).then((s) => {
    const all = lanAddresses(s.port);
    console.log(`\n  Höllenfeuerclub läuft.\n\n  Du (Spielleitung):  http://localhost:${s.port}\n${all.length ? all.map((a) => `  Spielende:          ${a}`).join('\n') : '  Kein Netzwerk gefunden, nur dieser Rechner erreicht den Server.'}\n\n  Beenden mit Strg+C\n`);
  }).catch((e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} ist schon belegt. Läuft der Server bereits? Sonst: PORT=8788 npm run server` : e); process.exit(1); });
}
