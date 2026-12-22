const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ENTITIES[c]!);
}

/** Minuscole e senza accenti, per confronti tolleranti. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

const dateTime = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (time: number | string): string => dateTime.format(new Date(time));

const relative = new Intl.RelativeTimeFormat('it-IT', { numeric: 'auto', style: 'short' });
export function timeAgo(time: number, now = Date.now()): string {
  const minutes = Math.round((time - now) / 60_000);
  if (minutes > -1) return 'adesso';
  if (minutes > -60) return relative.format(minutes, 'minute');
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), 'hour');
  if (minutes > -60 * 24 * 30) return relative.format(Math.round(minutes / 1440), 'day');
  return formatDate(time);
}

/** Lunghezza in caratteri Unicode, come la conta il sito. */
export const charCount = (text: string): number => Array.from(text).length;

export const newLabel = (count: number): string => (count === 1 ? '1 nuovo' : `${count} nuovi`);
