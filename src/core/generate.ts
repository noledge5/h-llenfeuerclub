/** Generators register here (module `generatoren`), everybody may call them: await generate('npc', { species: 'Zwerg' }). */
export interface GeneratorDef { id: string; title: string; group?: string; run: (opts?: any) => any | Promise<any> }
const all = new Map<string, GeneratorDef>();
export const registerGenerator = (g: GeneratorDef) => { all.set(g.id, g); };
export const generators = () => [...all.values()];
export const hasGenerator = (id: string) => all.has(id);
export async function generate<T = any>(id: string, opts?: any): Promise<T | undefined> { return all.get(id)?.run(opts); }
