// node tests/e2e/run.mjs [module …]  runs tests/e2e/<module>.e2e.mjs (default: all) one after the other.
import { readdirSync } from 'node:fs';
import { open } from './lib.mjs';

const wanted = process.argv.slice(2);
const files = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.e2e.mjs') && (!wanted.length || wanted.some((w) => f.startsWith(`${w}.`))));
let bad = 0, good = 0;
for (const f of files) {
  const { default: run } = await import(new URL(f, import.meta.url));
  const sessions = [];
  const ok = (cond, text) => { if (cond) good++; else bad++; console.log(`${cond ? '  ok  ' : '  FEHLT'} ${text}`); };
  console.log(f);
  try { await run({ open: async (...a) => { const s = await open(...a); sessions.push(s); return s; }, ok }); } catch (e) { bad++; console.log(`  ABBRUCH ${e.stack ?? e}`); }
  for (const s of sessions) { if (s.errors.length) { bad++; console.log(`  KONSOLE ${[...new Set(s.errors)].slice(0, 5).join('\n          ')}`); } await s.close(); }
}
console.log(`${good} ok, ${bad} Fehler`);
process.exit(bad ? 1 : 0);
