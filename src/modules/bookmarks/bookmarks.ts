import { KEYS } from '../../services/storage/keys';
import { updateRecord } from '../../services/storage/repository';
import { BookmarkSchema, type Bookmark, type ThreadMeta } from '../../types/models';

const key = (id: string) => KEYS.bookmark + id;

function create(thread: ThreadMeta, now: number): Bookmark {
  return {
    id: thread.id,
    title: thread.title,
    url: thread.url,
    ...(thread.author ? { author: thread.author } : {}),
    category: thread.category,
    note: '',
    status: 'open',
    savedAt: now,
    updatedAt: now,
  };
}

/** Salva la discussione. Se esiste già, conserva note, categoria e stato. */
export async function saveBookmark(thread: ThreadMeta, now = Date.now()): Promise<void> {
  await updateRecord(key(thread.id), BookmarkSchema, (current) =>
    current ? { ...current, title: thread.title, url: thread.url, updatedAt: now } : create(thread, now),
  );
}

export type BookmarkPatch = Partial<Pick<Bookmark, 'note' | 'category' | 'status'>>;

export async function updateBookmark(id: string, patch: BookmarkPatch, now = Date.now()): Promise<void> {
  await updateRecord(key(id), BookmarkSchema, (current) => (current ? { ...current, ...patch, updatedAt: now } : null));
}

export async function removeBookmark(id: string): Promise<void> {
  await updateRecord(key(id), BookmarkSchema, () => null);
}

/** Rimette un salvataggio appena rimosso, con note e date originali. */
export async function restoreBookmark(bookmark: Bookmark): Promise<void> {
  await updateRecord(key(bookmark.id), BookmarkSchema, () => bookmark);
}
