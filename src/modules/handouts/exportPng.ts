/** Turns a prop into a PNG: the node goes into an SVG foreignObject with its styles, fonts and pictures inlined. */
const toData = async (url: string) => { const b = await (await fetch(url)).blob(); return new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(b); }); };

async function styles() {
  const out: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (r instanceof CSSFontFaceRule) {
        const range = r.style.getPropertyValue('unicode-range');
        if (!/Alegreya Variable|Grenze Gotisch Variable/.test(r.style.getPropertyValue('font-family')) || (range && !/U\+(0-FF|0000-00FF|20-7E)/i.test(range))) continue;
        const src = r.style.getPropertyValue('src').match(/url\("?([^")]+)"?\)/)?.[1];
        if (src) out.push(r.cssText.replace(/url\("?[^")]+"?\)/, `url("${await toData(new URL(src, sheet.href ?? location.href).href)}")`));
      } else if (r instanceof CSSStyleRule && /\.ho\b|\.ho-|:root|^\*/.test(r.selectorText)) out.push(r.cssText);
    }
  }
  return out.join('\n');
}
export async function handoutPng(node: HTMLElement, factor = 2): Promise<Blob> {
  const w = Math.ceil(node.offsetWidth) + 60, h = Math.ceil(node.offsetHeight) + 70;
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('button').forEach((b) => b.remove());
  copy.style.zoom = '1'; copy.style.margin = '25px 30px';
  for (const img of copy.querySelectorAll('img')) img.setAttribute('src', await toData(img.src));
  for (const el of copy.querySelectorAll<HTMLElement>('[style*="blob:"]')) { const u = el.style.backgroundImage.match(/blob:[^")]+/)?.[0]; if (u) el.style.backgroundImage = `url("${await toData(u)}")`; }
  const html = new XMLSerializer().serializeToString(copy);
  const css = (await styles()).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css}</style>${html}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  // fonts inside an SVG picture arrive a moment after the first paint
  const c = document.createElement('canvas'); c.width = w * factor; c.height = h * factor;
  const g = c.getContext('2d')!; g.scale(factor, factor); g.drawImage(img, 0, 0, w, h);
  await new Promise((r) => setTimeout(r, 250));
  g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Das Bild ließ sich nicht erzeugen.'))), 'image/png'));
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20_000);
}
