import { browser } from 'wxt/browser';
import { AppError, toAppError } from '../../utils/errors';

export type Records = Record<string, unknown>;

async function guard<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const known = toAppError(error);
    throw known.code === 'unknown' ? new AppError('storage', 'Archivio locale non disponibile.', error) : known;
  }
}

/** Unico accesso a storage.local (chrome.* o browser.* secondo il browser). */
export const storage = {
  get: (keys: string | string[] | null): Promise<Records> =>
    guard(() => browser.storage.local.get(keys) as Promise<Records>),
  set: (records: Records): Promise<void> => guard(() => browser.storage.local.set(records)),
  remove: (keys: string | string[]): Promise<void> => guard(() => browser.storage.local.remove(keys)),
  subscribe(callback: (changedKeys: string[]) => void): () => void {
    const listener = (changes: Records, area: string) => {
      if (area === 'local') callback(Object.keys(changes));
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  },
};
