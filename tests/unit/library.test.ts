import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { removeBookmark, restoreBookmark, saveBookmark, updateBookmark } from '../../src/modules/bookmarks/bookmarks';
import { buildIndex, categoriesOf, searchItems } from '../../src/modules/search/search';
import { clearHistory, freshCount, noteStory, recordVisit, removeVisit, setRead } from '../../src/modules/tracker/tracker';
import { loadLibrary } from '../../src/services/storage/repository';

const make = (id: number, title = `Titolo ${id}`, category = 'Home') => ({
  id: String(id), title, category, url: `https://macchinazero.com/item/${id}/x`,
});
beforeEach(() => fakeBrowser.reset());

describe('bookmarks', () => {
  it('salva titolo, URL e data', async () => {
    await saveBookmark(make(1), 1000);
    expect((await loadLibrary()).bookmarks).toEqual([{ ...make(1), note: '', status: 'open', savedAt: 1000, updatedAt: 1000 }]);
  });
  it('risalvare conserva nota, stato e data', async () => {
    await saveBookmark(make(1), 1000);
    await updateBookmark('1', { note: 'mia', status: 'done' }, 2000);
    await saveBookmark(make(1, 'Nuovo titolo'), 3000);
    expect((await loadLibrary()).bookmarks[0]).toMatchObject({ title: 'Nuovo titolo', note: 'mia', status: 'done', savedAt: 1000 });
  });
  it('rimuove e annulla la rimozione', async () => {
    await saveBookmark(make(1), 1000);
    const [bookmark] = (await loadLibrary()).bookmarks;
    await removeBookmark('1');
    expect((await loadLibrary()).bookmarks).toEqual([]);
    await restoreBookmark(bookmark!);
    expect((await loadLibrary()).bookmarks).toEqual([bookmark]);
  });
  it('modificare un elemento rimosso non lo ricrea', async () => {
    await updateBookmark('7', { note: 'x' });
    expect((await loadLibrary()).bookmarks).toEqual([]);
  });
});

describe('tracker', () => {
  it('conta le visite e conserva lo stato di lettura', async () => {
    await recordVisit(make(1), 10);
    await setRead('1', true);
    await recordVisit(make(1), 20);
    expect((await loadLibrary()).visits).toEqual([{ ...make(1), firstVisitAt: 10, lastVisitAt: 20, visits: 2, read: true }]);
  });
  it('ricorda il numero di commenti anche se una volta non si legge', async () => {
    await recordVisit({ ...make(1), commentCount: 12 });
    await recordVisit(make(1));
    expect((await loadLibrary()).visits[0]!.commentCount).toBe(12);
  });
  it('conta i nuovi commenti visti negli elenchi e riparte da zero alla visita', async () => {
    const fresh = async () => freshCount((await loadLibrary()).visits[0]!);
    await recordVisit({ ...make(1), commentCount: 12 });
    expect(await fresh()).toBe(0);
    await noteStory('1', { commentCount: 15, mine: true });
    expect(await fresh()).toBe(3);
    await noteStory('1', { commentCount: 11, mine: false });
    expect(await fresh()).toBe(0);
    await noteStory('1', { commentCount: 15, mine: false });
    await recordVisit({ ...make(1), commentCount: 15 });
    expect(await fresh()).toBe(0);
    expect((await loadLibrary()).visits[0]!.mine).toBe(true);
    await noteStory('9', { commentCount: 4, mine: true });
    expect((await loadLibrary()).visits).toHaveLength(1);
  });
  it('oltre il limite scarta le visite più vecchie', async () => {
    for (let i = 1; i <= 4; i++) await recordVisit(make(i), i, 3);
    expect((await loadLibrary()).visits.map((v) => v.id)).toEqual(['4', '3', '2']);
  });
  it('cancellare la cronologia non tocca i salvati', async () => {
    await saveBookmark(make(1));
    await recordVisit(make(1));
    await recordVisit(make(2));
    await removeVisit('2');
    expect((await loadLibrary()).visits).toHaveLength(1);
    await clearHistory();
    const { bookmarks, visits } = await loadLibrary();
    expect([bookmarks.length, visits.length]).toEqual([1, 0]);
  });
});

describe('ricerca', () => {
  const index = async () => {
    await saveBookmark(make(1, 'Perché Rust è veloce', '/dev'), 1);
    await updateBookmark('1', { note: 'compilatore' });
    await saveBookmark(make(2, 'Cucina'), 2);
    await updateBookmark('2', { note: 'parla di rust sulle padelle', status: 'done' });
    await recordVisit(make(3, 'Solo visitata'), 3);
    const { bookmarks, visits } = await loadLibrary();
    return buildIndex(bookmarks, visits);
  };
  const ids = (items: { id: string }[]) => items.map((i) => i.id);
  it('ignora accenti e maiuscole, e il titolo pesa di più', async () => {
    const items = await index();
    expect(ids(searchItems(items, { query: 'RUST' }))).toEqual(['1', '2']);
    expect(ids(searchItems(items, { query: 'perche rust' }))).toEqual(['1']);
  });
  it('filtra per campo, stato e categoria', async () => {
    const items = await index();
    expect(ids(searchItems(items, { query: 'rust', field: 'note' }))).toEqual(['2']);
    expect(ids(searchItems(items, { query: 'item/3', field: 'url' }))).toEqual(['3']);
    expect(ids(searchItems(items, { query: '', status: 'done' }))).toEqual(['2']);
    expect(ids(searchItems(items, { query: '', status: 'unread' }))).toEqual(['3']);
    expect(ids(searchItems(items, { query: '', category: '/dev' }))).toEqual(['1']);
    expect(categoriesOf(items)).toEqual(['/dev', 'Home']);
  });
});
