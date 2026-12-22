import type * as z from 'zod/mini';
import {
  BookmarkSchema,
  DEFAULT_SETTINGS,
  DraftsSchema,
  EMPTY_DRAFTS,
  SettingsSchema,
  VisitSchema,
  type Bookmark,
  type Drafts,
  type Settings,
  type Visit,
} from '../../types/models';
import { storage, type Records } from './adapter';
import { KEYS } from './keys';
import { ensureReady } from './migrations';

export interface Library {
  bookmarks: Bookmark[];
  visits: Visit[];
  settings: Settings;
  drafts: Drafts;
  /** Record illeggibili: ignorati, mai cancellati di nascosto. */
  invalid: number;
}

type Schema<T> = z.ZodMiniType<T>;

function parseOr<T>(schema: Schema<T>, value: unknown, fallback: T): T {
  const result = schema.safeParse(value);
  return result.success ? result.data : fallback;
}

export function parseLibrary(records: Records): Library {
  let invalid = 0;
  function collect<T>(prefix: string, schema: Schema<T>): T[] {
    return Object.entries(records).flatMap(([key, value]) => {
      if (!key.startsWith(prefix)) return [];
      const result = schema.safeParse(value);
      if (result.success) return [result.data];
      invalid++;
      return [];
    });
  }
  return {
    bookmarks: collect(KEYS.bookmark, BookmarkSchema).sort((a, b) => b.savedAt - a.savedAt),
    visits: collect(KEYS.visit, VisitSchema).sort((a, b) => b.lastVisitAt - a.lastVisitAt),
    settings: parseOr(SettingsSchema, records[KEYS.settings], DEFAULT_SETTINGS),
    drafts: parseOr(DraftsSchema, records[KEYS.drafts], EMPTY_DRAFTS),
    invalid,
  };
}

export async function loadLibrary(): Promise<Library> {
  await ensureReady();
  return parseLibrary(await storage.get(null));
}

/**
 * Un record per chiave: schede diverse che salvano discussioni diverse non si
 * sovrascrivono. La coda ordina le modifiche nate nello stesso contesto.
 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export function updateRecord<T>(
  key: string,
  schema: Schema<T>,
  update: (current: T | null) => T | null,
): Promise<T | null> {
  return enqueue(async () => {
    await ensureReady();
    const parsed = schema.safeParse((await storage.get(key))[key]);
    const next = update(parsed.success ? parsed.data : null);
    if (next === null) await storage.remove(key);
    else await storage.set({ [key]: schema.parse(next) });
    return next;
  });
}

export async function getSettings(): Promise<Settings> {
  await ensureReady();
  return parseOr(SettingsSchema, (await storage.get(KEYS.settings))[KEYS.settings], DEFAULT_SETTINGS);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await updateRecord(KEYS.settings, SettingsSchema, (s) => ({ ...(s ?? DEFAULT_SETTINGS), ...patch }));
}

export async function updateDrafts(patch: Partial<Drafts>): Promise<void> {
  await updateRecord(KEYS.drafts, DraftsSchema, (d) => ({ ...(d ?? EMPTY_DRAFTS), ...patch }));
}
