/** Generators return whatever fits them (text, entity draft, list). This makes a title and readable text of it. */
export interface Found { title: string; text: string }
const LABEL: Record<string, string> = { species: 'Volk', job: 'Beruf', personality: 'Wesen', motivation: 'Will', goals: 'Will', fears: 'Fürchtet', voice: 'Stimme', secret: 'Geheimnis', age: 'Alter', price: 'Preis', type: 'Art', origin: 'Herkunft' };
export function readResult(r: any, fallback: string): Found {
  if (r === null || r === undefined || r === '') return { title: fallback, text: 'Diesmal kam nichts dabei heraus.' };
  if (typeof r !== 'object') return { title: fallback, text: String(r) };
  if (Array.isArray(r)) return { title: fallback, text: r.map((x) => { const f = readResult(x, ''); return [f.title, f.text].filter(Boolean).join(': '); }).join('\n') };
  const title = String(r.name ?? r.title ?? fallback), lines: string[] = [];
  for (const k of ['summary', 'text', 'body', 'description']) if (typeof r[k] === 'string' && r[k].trim() && !lines.includes(r[k])) lines.push(r[k]);
  for (const [k, v] of Object.entries({ ...(r.data && typeof r.data === 'object' ? r.data : {}), secret: r.secret })) if (LABEL[k] && (typeof v === 'string' || typeof v === 'number') && String(v).trim()) lines.push(`${LABEL[k]}: ${v}`);
  return { title, text: lines.join('\n') };
}
