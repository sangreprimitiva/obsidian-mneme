import type { Note,NoteDate } from './types';
export const NAV = 'mneme-archive';
export const EMPTY = 'mneme-blank';
export const NOTES_FOLDER = 'Pensamientos';
export const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const filename = (d: Date) => `${dayKey(d)}-${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.md`;
/** Legacy root thoughts and thoughts anywhere inside the archive stay readable. */
export function thoughtFilename(path: string): string | null {
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) return null;
  if (parts.length !== 1 && parts[0] !== NOTES_FOLDER) return null;
  return parts[parts.length - 1] ?? null;
}
export function organizedPath(path: string): string | null {
  const date = parseFilename(path), name = thoughtFilename(path);
  return date && name ? `${NOTES_FOLDER}/${date.yearKey}/${date.monthKey.slice(5)}/${name}` : null;
}
export const notePath = (date: Date): string => `${NOTES_FOLDER}/${date.getFullYear()}/${pad(date.getMonth() + 1)}/${filename(date)}`;
export const normalize = (text: string) => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

export function parseFilename(path: string): NoteDate | null {
  const name = thoughtFilename(path);
  const match = name && /^(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})-(\d{2})\.md$/.exec(name);
  if (!match) return null;
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = match.slice(1).map(Number);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return null;
  // Use a UTC civil date for validation: daylight-saving changes must not hide a note.
  const civil = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (civil.getUTCFullYear() !== year || civil.getUTCMonth() !== month - 1 || civil.getUTCDate() !== day) return null;
  return { year, month, day, hour, minute, second, key: name.slice(0, 10), monthKey: name.slice(0, 7), yearKey: name.slice(0, 4), sort: name.slice(0, 19) };
}

export function plainText(text: string): string {
  return String(text || '')
    .replace(/!\[\[[^\]]+\]\]/g, '').replace(/!\[[^\]]*\]\([^\n]*?\)/g, '')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_: string, target: string, label?: string) => label || target)
    .replace(/\[([^\]]+)\]\([^\n]*?\)/g, '$1')
    .replace(/<[^>]*>/g, '').replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+)/gm, '')
    .replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();
}

export function parseNote(path: string, raw: string, metadataTags: readonly string[] = []): Note | null {
  const date = parseFilename(path);
  if (!date) return null;
  const body = String(raw || '').replace(/^\uFEFF/, '').replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  const lines = body.split(/\r?\n/);
  const titleIndex = lines.findIndex(line => plainText(line).length && !/^\s*(?:```|~~~)/.test(line) && (!/^\s*#\S/.test(line) || /^\s{0,3}#{1,6}\s/.test(line)));
  const title = titleIndex >= 0 ? plainText(lines[titleIndex] ?? '').slice(0, 120) : '';
  const snippet = titleIndex >= 0 ? plainText(lines.slice(titleIndex + 1).join('\n')).slice(0, 180) : '';
  const wiki = /!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;
  const markdown = /!\[[^\]]*\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+['"][^\n]*?['"])?\s*\)/g;
  const images: Array<{ index: number; target: string }> = [];
  let match;
  while ((match = wiki.exec(body))) if (/\.(?:avif|gif|jpe?g|png|svg|webp|bmp)$/i.test(match[1] || '')) images.push({ index: match.index, target: match[1] || '' });
  while ((match = markdown.exec(body))) images.push({ index: match.index, target: match[1] || match[2] || '' });
  images.sort((a, b) => a.index - b.index);
  const tagBody = body.replace(/(^|\n) {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n {0,3}\2[^\n]*(?=\n|$)/g, '$1').replace(/(`+)[\s\S]*?\1/g, '');
  const inlineTags = [...tagBody.matchAll(/(?:^|\s)#([\p{L}\p{N}_/-]+)/gu)].map(m => `#${m[1]}`);
  const tags = [...new Set([...metadataTags, ...inlineTags].map(tag => `#${String(tag).replace(/^#/, '')}`))];
  return { path, date, title, snippet, image: images[0]?.target || '', images: images.map(image => image.target), tags, search: normalize(`${raw}\n${tags.join(' ')}`) };
}

export function queryTokens(query: string): string[] {
  return (String(query).match(/"[^"]+"|\S+/g) || []).map(token => token.replace(/^"|"$/g, '')).filter(Boolean);
}

export function matchesNote(note: Note, query: string, filter: string): boolean {
  if (filter && !note.date.key.startsWith(filter)) return false;
  return queryTokens(query).every(token => {
    const term = normalize(token);
    if (term.startsWith('#')) return note.tags.some(tag => normalize(tag) === term || normalize(tag).startsWith(`${term}/`));
    return note.search.includes(term);
  });
}

export function calendarCells(year: number, month: number): Array<number | null> {
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0, 12).getDate();
  return [...Array<null>(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
}

export function longDate(date: NoteDate, locale = 'en-US'): string {
  const civil = new Date(date.year, date.month - 1, date.day, 12);
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(civil);
}
