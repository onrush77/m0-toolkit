import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { createBackup, deleteAllData, parseBackup, restoreBackup } from '../../src/modules/backup/backup';
import { saveBookmark } from '../../src/modules/bookmarks/bookmarks';
import { recordVisit } from '../../src/modules/tracker/tracker';
import { storage } from '../../src/services/storage/adapter';
import { KEYS } from '../../src/services/storage/keys';
import { migrateRecords, migrateStorage } from '../../src/services/storage/migrations';
import { loadLibrary, updateRecord, updateSettings } from '../../src/services/storage/repository';
import { BookmarkSchema, DEFAULT_SETTINGS } from '../../src/types/models';

const thread = { id: '1', title: 'Uno', url: 'https://macchinazero.com/item/1/uno', category: 'Home' };
beforeEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
});

describe('migrazioni', () => {
  it('applica i passaggi in ordine', () => {
    const steps = { 1: (r: object) => ({ ...r, a: 1 }), 2: (r: object) => ({ ...r, b: 2 }) };
    expect(migrateRecords({}, 1, 3, steps)).toEqual({ a: 1, b: 2 });
  });
  it('rifiuta dati di una versione futura', () => {
    expect(() => migrateRecords({}, 9, 1)).toThrow(/più recente/);
  });
  it('migra l’archivio, toglie le chiavi superate e non tocca quelle altrui', async () => {
    await storage.set({ [KEYS.version]: 1, 'm0t:old': 'x', altro: 1 });
    await migrateStorage(2, { 1: ({ 'm0t:old': old, ...rest }) => ({ ...rest, 'm0t:new': old }) });
    expect(await storage.get(null)).toEqual({ [KEYS.version]: 2, 'm0t:new': 'x', altro: 1 });
  });
});

describe('repository', () => {
  it('usa i valori predefiniti e segnala i record non validi senza cancellarli', async () => {
    await storage.set({ [KEYS.bookmark + '9']: { rotto: true }, [KEYS.settings]: { theme: 'boh', textScale: 1.2 } });
    const library = await loadLibrary();
    expect(library.invalid).toBe(1);
    expect(library.settings).toEqual({ ...DEFAULT_SETTINGS, textScale: 1.2 });
    expect(await storage.get(KEYS.bookmark + '9')).not.toEqual({});
  });
  it('non perde modifiche concorrenti', async () => {
    await Promise.all([updateSettings({ theme: 'dark' }), updateSettings({ focus: true }), updateSettings({ reduce: true })]);
    expect((await loadLibrary()).settings).toMatchObject({ theme: 'dark', focus: true, reduce: true });
  });
  it('rifiuta URL esterni a Macchina Zero', async () => {
    const bad = { ...thread, url: 'javascript:alert(1)' };
    await expect(saveBookmark(bad)).rejects.toThrow();
    expect((await loadLibrary()).bookmarks).toHaveLength(0);
  });
  it('traduce gli errori di quota e la coda prosegue', async () => {
    vi.spyOn(fakeBrowser.storage.local, 'set').mockRejectedValueOnce(new Error('QUOTA_BYTES quota exceeded'));
    const item = { ...thread, note: '', status: 'open' as const, savedAt: 1, updatedAt: 1 };
    await expect(updateRecord('m0t:bookmark:1', BookmarkSchema, () => item)).rejects.toMatchObject({ code: 'quota' });
    await saveBookmark(thread);
    expect((await loadLibrary()).bookmarks).toHaveLength(1);
  });
});

describe('backup', () => {
  it('esporta e ripristina tutti i dati', async () => {
    await saveBookmark(thread, 5);
    await recordVisit(thread, 6);
    await updateSettings({ accent: '#137053' });
    const before = await loadLibrary();
    const text = JSON.stringify(await createBackup());
    await deleteAllData();
    expect((await loadLibrary()).bookmarks).toHaveLength(0);
    await restoreBackup(parseBackup(text), 'replace');
    expect(await loadLibrary()).toEqual(before);
  });
  it('unisce o sostituisce', async () => {
    await saveBookmark(thread);
    const backup = parseBackup(JSON.stringify(await createBackup()));
    await deleteAllData();
    await saveBookmark({ ...thread, id: '2', url: 'https://macchinazero.com/item/2/due' });
    await restoreBackup(backup, 'merge');
    expect((await loadLibrary()).bookmarks).toHaveLength(2);
    await restoreBackup(backup, 'replace');
    expect((await loadLibrary()).bookmarks.map((b) => b.id)).toEqual(['1']);
  });
  it('scarta file estranei e record non validi', async () => {
    expect(() => parseBackup('non json')).toThrow(/JSON/);
    expect(() => parseBackup('{"a":1}')).toThrow(/backup/);
    const backup = await createBackup();
    backup.records = { 'm0t:bookmark:1': { id: '1', url: 'https://evil.example' }, intruso: 1 };
    expect(parseBackup(JSON.stringify(backup))).toMatchObject({ records: {}, skipped: 1 });
  });
});
