import { storage, type Records } from '../../services/storage/adapter';
import { KEYS } from '../../services/storage/keys';
import { ensureReady, migrateRecords, SCHEMA_VERSION } from '../../services/storage/migrations';
import { parseLibrary } from '../../services/storage/repository';
import { BackupSchema, type Backup } from '../../types/models';
import { AppError } from '../../utils/errors';

const isData = (key: string) =>
  key === KEYS.settings || key === KEYS.drafts || key.startsWith(KEYS.bookmark) || key.startsWith(KEYS.visit);
const dataOnly = (records: Records): Records => Object.fromEntries(Object.entries(records).filter(([k]) => isData(k)));

export async function createBackup(now = new Date()): Promise<Backup> {
  await ensureReady();
  return {
    app: 'm0-toolkit',
    kind: 'backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    records: dataOnly(await storage.get(null)),
  };
}

export interface ParsedBackup {
  records: Records;
  bookmarks: number;
  visits: number;
  skipped: number;
  exportedAt: string;
}

/** Valida ogni record: un backup modificato a mano non può inserire dati estranei. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new AppError('invalid-backup', 'Il file non è un JSON valido.', error);
  }
  const parsed = BackupSchema.safeParse(json);
  if (!parsed.success) throw new AppError('invalid-backup', 'Il file non è un backup di M0 Toolkit.', parsed.error);
  const { schemaVersion, exportedAt } = parsed.data;
  const raw = dataOnly(migrateRecords(parsed.data.records, schemaVersion));
  const library = parseLibrary(raw);
  const records: Records = {};
  for (const b of library.bookmarks) records[KEYS.bookmark + b.id] = b;
  for (const v of library.visits) records[KEYS.visit + v.id] = v;
  if (KEYS.settings in raw) records[KEYS.settings] = library.settings;
  if (KEYS.drafts in raw) records[KEYS.drafts] = library.drafts;
  return {
    records,
    bookmarks: library.bookmarks.length,
    visits: library.visits.length,
    skipped: library.invalid,
    exportedAt,
  };
}

/** merge: il backup vince sugli elementi in comune. replace: resta solo il backup. */
export async function restoreBackup(backup: ParsedBackup, mode: 'merge' | 'replace'): Promise<void> {
  await ensureReady();
  const before = dataOnly(await storage.get(null));
  // Prima si scrive, poi si toglie: un errore a metà non perde nulla.
  await storage.set(backup.records);
  if (mode === 'replace') {
    const stale = Object.keys(before).filter((key) => !(key in backup.records));
    if (stale.length) await storage.remove(stale);
  }
}

export async function deleteAllData(): Promise<void> {
  // Restano solo versione dello schema e scheda aperta della sidebar: non sono dati dell'utente.
  const keep: string[] = [KEYS.version, KEYS.view];
  const keys = Object.keys(await storage.get(null)).filter((k) => k.startsWith(KEYS.prefix) && !keep.includes(k));
  if (keys.length) await storage.remove(keys);
}
