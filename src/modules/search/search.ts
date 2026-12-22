import type { Bookmark, Visit } from '../../types/models';
import { normalize } from '../../utils/text';

export interface SearchItem {
  id: string;
  title: string;
  url: string;
  category: string;
  note: string;
  bookmark?: Bookmark;
  visit?: Visit;
  /** Data più recente tra salvataggio e visita. */
  at: number;
}

export type StatusFilter = 'all' | 'open' | 'done' | 'read' | 'unread';
export type FieldFilter = 'all' | 'title' | 'url' | 'note';

export interface SearchFilters {
  query: string;
  field?: FieldFilter;
  status?: StatusFilter;
  category?: string;
}

/** Unisce salvati e cronologia: una riga per discussione. */
export function buildIndex(bookmarks: Bookmark[], visits: Visit[]): SearchItem[] {
  const items = new Map<string, SearchItem>();
  for (const b of bookmarks) {
    items.set(b.id, {
      id: b.id, title: b.title, url: b.url, category: b.category, note: b.note, bookmark: b, at: b.savedAt,
    });
  }
  for (const v of visits) {
    const saved = items.get(v.id);
    if (saved) Object.assign(saved, { visit: v, at: Math.max(saved.at, v.lastVisitAt) });
    else items.set(v.id, { id: v.id, title: v.title, url: v.url, category: v.category, note: '', visit: v, at: v.lastVisitAt });
  }
  return [...items.values()].sort((a, b) => b.at - a.at);
}

function matchesStatus(item: SearchItem, status: StatusFilter): boolean {
  switch (status) {
    case 'all': return true;
    case 'open':
    case 'done': return item.bookmark?.status === status;
    case 'read': return item.visit?.read === true;
    case 'unread': return item.visit?.read === false;
  }
}

const WEIGHTS = { title: 4, note: 2, url: 1 } as const;

/** Tutte le parole devono comparire; a pari punteggio vince il più recente. */
export function searchItems(items: SearchItem[], filters: SearchFilters): SearchItem[] {
  const { query, field = 'all', status = 'all', category = '' } = filters;
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const fields = field === 'all' ? (['title', 'note', 'url'] as const) : ([field] as const);
  return items
    .filter((item) => matchesStatus(item, status) && (!category || item.category === category))
    .map((item) => {
      const texts = fields.map((name) => ({ text: normalize(item[name]), weight: WEIGHTS[name] }));
      let score = 0;
      for (const word of words) {
        const best = Math.max(...texts.map(({ text, weight }) => (text.includes(word) ? weight : 0)));
        if (!best) return { item, score: -1 };
        score += best;
      }
      return { item, score };
    })
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score || b.item.at - a.item.at)
    .map(({ item }) => item);
}

export const categoriesOf = (items: { category: string }[]): string[] =>
  [...new Set(items.map((i) => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it'));
