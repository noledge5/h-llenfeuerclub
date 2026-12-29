/** What stays on this phone. In private mode it lives until the page closes. */
export const read = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
export const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
