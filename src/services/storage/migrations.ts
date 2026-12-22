import { AppError } from '../../utils/errors';
import { storage, type Records } from './adapter';
import { KEYS } from './keys';

/** Una migrazione porta i record dalla versione N alla N+1. Deve essere pura. */
export type Migration = (records: Records) => Records;

/**
 * Chiave = versione di partenza. Per cambiare il formato dei dati: aggiungi
 * qui la funzione e incrementa SCHEMA_VERSION. La 1 è la prima pubblicata.
 */
export const MIGRATIONS: Record<number, Migration> = {};
export const SCHEMA_VERSION = 1;

export function migrateRecords(
  records: Records,
  from: number,
  target = SCHEMA_VERSION,
  migrations: Record<number, Migration> = MIGRATIONS,
): Records {
  if (from > target) {
    throw new AppError('schema-too-new', 'Questi dati provengono da una versione più recente di M0 Toolkit: aggiornala.');
  }
  let current = records;
  for (let version = from; version < target; version++) {
    const step = migrations[version];
    if (!step) throw new AppError('storage', `Manca la migrazione dei dati dalla versione ${version}.`);
    current = step(current);
  }
  return current;
}

/** Allinea l'archivio alla versione corrente. Idempotente. */
export async function migrateStorage(
  target = SCHEMA_VERSION,
  migrations: Record<number, Migration> = MIGRATIONS,
): Promise<void> {
  const stored = (await storage.get(KEYS.version))[KEYS.version];
  if (stored === target) return;
  if (typeof stored !== 'number') {
    await storage.set({ [KEYS.version]: target });
    return;
  }
  const before = await storage.get(null);
  const own = Object.fromEntries(Object.entries(before).filter(([key]) => key.startsWith(KEYS.prefix)));
  const after = migrateRecords(own, stored, target, migrations);
  await storage.set({ ...after, [KEYS.version]: target });
  const stale = Object.keys(own).filter((key) => !(key in after) && key !== KEYS.version);
  if (stale.length) await storage.remove(stale);
}

let ready: Promise<void> | undefined;
/** Da attendere prima di leggere o scrivere: un errore non resta in cache. */
export function ensureReady(): Promise<void> {
  ready ??= migrateStorage().catch((error: unknown) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
