/** JSON that also keeps binary fields (typed arrays), which some modules store inside `data`. */
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const TYPES: Record<string, any> = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
export const toJson = (v: unknown) => JSON.stringify(v, (_, x) => (ArrayBuffer.isView(x) ? { $bin: x.constructor.name, d: b64(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)) } : x));
export const fromJson = (s: string) => JSON.parse(s, (_, x) => {
  if (!x || typeof x !== 'object' || typeof x.$bin !== 'string' || !Object.hasOwn(TYPES, x.$bin)) return x;
  return new TYPES[x.$bin](Uint8Array.from(atob(x.d), (c) => c.charCodeAt(0)).buffer);
});
