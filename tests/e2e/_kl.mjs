import { chromium } from 'playwright'; import { open } from './lib.mjs';
const t = await open('#/m/klang'), p = t.page; const eng = `performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/modules/klang/engine.ts')).at(-1)`;
const probe = () => p.evaluate(`import(${eng}).then((e)=>{const x=e.probe(),s=e.useKlang.getState();return JSON.stringify({...x,st:s.status,m:s.music,l:s.layers.length})})`);
await p.route('**/klang/**/*.opus', (r) => r.abort());
await p.locator('.kl-platte', { hasText: 'Lagerfeuer' }).click(); await p.waitForTimeout(3000); console.log('lager', await probe());
await p.locator('.kl-seg').first().click(); await p.waitForTimeout(4500); console.log('dorf ohne Datei', await probe());
await p.locator('.kl-brett').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await t.shot('unten');
await p.getByRole('button', { name: 'Pause' }).click(); await p.waitForTimeout(500); console.log('pause', await probe()); await p.getByRole('button', { name: 'Weiter spielen' }).click(); await p.waitForTimeout(900); console.log('weiter', await probe());
await p.getByRole('button', { name: 'Tasten belegen' }).click(); await p.locator('.kl-taste').first().click(); await p.waitForTimeout(300); await p.getByLabel('Klang').last().selectOption('herzschlag'); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Fertig' }).click(); console.log('taste 1:', await p.locator('.kl-taste').first().innerText());
await p.goto('http://127.0.0.1:5173/#/m/schirm'); await p.waitForTimeout(1200); await t.shot('schirm');
console.log('fehler', t.errors.filter((e) => !/ERR_FAILED/.test(e))); await t.close();
// real autoplay rule: an event asks for music before anybody tapped
const b = await chromium.launch(), q = await b.newPage(); const errs = []; q.on('pageerror', (e) => errs.push(String(e))); await q.goto('http://127.0.0.1:5173/#/m/wuerfel'); await q.waitForTimeout(2500);
await q.evaluate(`import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/core/sound.ts')).at(-1)).then((s)=>{s.sound.music('ruhe');s.sound.ambience(['regen'])})`); await q.waitForTimeout(500);
console.log('hinweis:', await q.locator('.kl-mini').innerText()); await q.getByRole('button', { name: 'Ton aktivieren' }).click(); await q.waitForTimeout(3000);
console.log('nach tipp', await q.evaluate(`import(${eng}).then((e)=>JSON.stringify(e.probe()))`), await q.locator('.kl-mini').innerText(), errs); await b.close();
