export const size = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1).replace('.', ',')} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.ceil(b / 1000)} KB`);
export const when = (ms: number) => new Date(ms).toLocaleString('de-DE', { dateStyle: 'long', timeStyle: 'short' });
