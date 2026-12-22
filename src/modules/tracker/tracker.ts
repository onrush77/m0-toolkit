import { storage } from '../../services/storage/adapter';
import { KEYS } from '../../services/storage/keys';
import { parseLibrary, updateRecord } from '../../services/storage/repository';
import { VisitSchema, type ThreadMeta, type Visit } from '../../types/models';

export const MAX_VISITS = 1000;
const key = (id: string) => KEYS.visit + id;

/** Commenti arrivati dopo l'ultima visita, per quanto visto finora negli elenchi. */
export const freshCount = ({ commentCount, latestCount }: Visit): number =>
  commentCount === undefined || latestCount === undefined ? 0 : Math.max(0, latestCount - commentCount);

/** Registra la visita della sola pagina aperta dall'utente. */
export async function recordVisit(thread: ThreadMeta & { mine?: boolean }, now = Date.now(), max = MAX_VISITS): Promise<void> {
  const base = { id: thread.id, title: thread.title, url: thread.url, category: thread.category, lastVisitAt: now };
  // Se il numero non si legge, resta quello della visita precedente.
  const count = {
    ...(thread.commentCount === undefined ? {} : { commentCount: thread.commentCount, latestCount: undefined }),
    // Da ospiti non si sa: un "mia" già registrato resta.
    ...(thread.mine ? { mine: true } : {}),
  };
  let isNew = false;
  await updateRecord(key(thread.id), VisitSchema, (current) => {
    isNew = !current;
    return current
      ? { ...current, ...base, ...count, visits: current.visits + 1 }
      : { ...base, ...count, firstVisitAt: now, visits: 1, read: false };
  });
  if (isNew) await prune(max);
}

/** Aggiorna una discussione già visitata; se non c'è, non la crea. */
export async function noteStory(id: string, seen: { commentCount?: number; mine: boolean }): Promise<void> {
  await updateRecord(key(id), VisitSchema, (current) => current && {
    ...current,
    ...(seen.commentCount === undefined ? {} : { latestCount: seen.commentCount }),
    ...(seen.mine ? { mine: true } : {}),
  });
}

async function prune(max: number): Promise<void> {
  const { visits } = parseLibrary(await storage.get(null));
  if (visits.length > max) await storage.remove(visits.slice(max).map((v) => key(v.id)));
}

export async function setRead(id: string, read: boolean): Promise<void> {
  await updateRecord(key(id), VisitSchema, (current) => (current ? { ...current, read } : null));
}

export async function removeVisit(id: string): Promise<void> {
  await updateRecord(key(id), VisitSchema, () => null);
}

export async function clearHistory(): Promise<void> {
  const keys = Object.keys(await storage.get(null)).filter((k) => k.startsWith(KEYS.visit));
  if (keys.length) await storage.remove(keys);
}
