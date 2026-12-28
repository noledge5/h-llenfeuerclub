/** Can this device draw in space? Asked once, the test context is given back at once. */
let webgl: boolean | undefined;
export function hasWebgl(): boolean {
  if (webgl === undefined) try { const c = document.createElement('canvas').getContext('webgl2'); webgl = !!c; c?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { webgl = false; }
  return webgl;
}
