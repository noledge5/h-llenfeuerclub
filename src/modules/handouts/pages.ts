/** Splits a text into book pages. A line with only --- starts a new page. */
export interface PageSize { /** characters per line */ chars: number; /** lines per page */ lines: number }
export const BOOK_PAGE: PageSize = { chars: 40, lines: 19 };

export const linesOf = (text: string, chars: number) => text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / chars)), 0);

/** Cuts a long paragraph after a sentence, else after a word. */
function cut(par: string, max: number): [string, string] {
  if (par.length <= max) return [par, ''];
  const head = par.slice(0, max + 1);
  const sentence = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '), head.lastIndexOf('.“ '));
  let at = sentence > max * 0.45 ? sentence + (head.startsWith('.“', sentence) ? 2 : 1) : head.lastIndexOf(' ');
  if (at <= 0) at = max;
  return [par.slice(0, at).trimEnd(), par.slice(at).trimStart()];
}
export function splitPages(text: string, size: PageSize = BOOK_PAGE): string[] {
  const pages: string[] = [];
  for (const part of text.replace(/\r/g, '').split(/^\s*-{3,}\s*$/m)) {
    let page: string[] = [], used = 0;
    const close = () => { if (page.some((p) => p.trim())) pages.push(page.join('\n').replace(/^\n+|\n+$/g, '')); page = []; used = 0; };
    for (let par of part.split('\n')) {
      for (;;) {
        const need = linesOf(par, size.chars), free = size.lines - used;
        if (need <= free) { if (par || page.length) { page.push(par); used += need; } break; }
        if (free < 3 && page.length) { close(); continue; }
        const [head, tail] = cut(par, Math.max(size.chars, free * size.chars - Math.floor(size.chars / 2)));
        if (head) page.push(head);
        close();
        if (!tail) break;
        par = tail;
      }
    }
    close();
  }
  return pages.length ? pages : [''];
}
