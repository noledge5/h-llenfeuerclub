/** Calendar file (RFC 5545) for one session. */
export interface IcsEvent { uid: string; start: number; minutes: number; title: string; description?: string; location?: string; now?: number }
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** Lines may have at most 75 octets; umlauts count twice. */
export function fold(line: string): string {
  const enc = new TextEncoder(), out: string[] = [];
  let cur = '', size = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (size + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0; } cur += ch; size += b; }
  out.push(cur);
  return out.join('\r\n ');
}
export function toIcs(e: IcsEvent): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hoellenfeuerclub//Sitzungen//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${e.uid}@hoellenfeuerclub`, `DTSTAMP:${stamp(e.now ?? Date.now())}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.start + e.minutes * 60_000)}`, `SUMMARY:${esc(e.title)}`,
    e.location ? `LOCATION:${esc(e.location)}` : '', e.description ? `DESCRIPTION:${esc(e.description)}` : '',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).map(fold).join('\r\n') + '\r\n';
}
export function download(name: string, text: string, type = 'text/calendar;charset=utf-8') {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type }));
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
