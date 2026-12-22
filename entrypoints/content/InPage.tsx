import { Bookmark, BookmarkCheck, Download, Import, Focus, Mail, MailOpen, PanelRight, Search, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { accentStyle } from '../../src/components/AppFrame';
import { Logo } from '../../src/components/Logo';
import { ToastProvider, useToast } from '../../src/components/toast';
import { useLibrary } from '../../src/hooks/useLibrary';
import { removeBookmark, restoreBookmark, saveBookmark } from '../../src/modules/bookmarks/bookmarks';
import { downloadExport, FORMAT_LABELS } from '../../src/modules/exporter/exporter';
import type { CommandName } from '../../src/modules/navigation/commands';
import { setRead } from '../../src/modules/tracker/tracker';
import { handleMessages, sendToBackground } from '../../src/services/browser/messages';
import { describeComposer, findComposer, insertIntoComposer } from '../../src/services/macchinazero/composer';
import { onNativeBookmark, readMarkedStories } from '../../src/services/macchinazero/native-bookmarks';
import { markNewComments } from '../../src/services/macchinazero/new-comments';
import { checkSelectors, extractThread, readThread } from '../../src/services/macchinazero/page';
import type { Selectors } from '../../src/services/macchinazero/selectors';
import { updateSettings, type Library } from '../../src/services/storage/repository';
import { DEFAULT_SETTINGS, type Settings, type ThreadMeta } from '../../src/types/models';
import { AppError } from '../../src/utils/errors';
import { QuickSearch } from './QuickSearch';

const readPage = (selectors: Selectors) => readThread(document, location.href, selectors);
function requireThread<T>(thread: T | null): T {
  if (!thread) throw new AppError('no-thread', 'Apri una discussione per usare questa funzione.');
  return thread;
}

/** Osserva <html>: tema e modalità di scrittura cambiano senza ricaricare la pagina. */
function useRootState(read: () => boolean): boolean {
  const [value, setValue] = useState(read);
  useEffect(() => {
    const observer = new MutationObserver(() => setValue(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    return () => observer.disconnect();
  }, [read]);
  return value;
}
const isDark = () => document.documentElement.dataset.theme === 'dark';
/** Editor esteso: occupa tutta la finestra, con i pulsanti dove starebbe il nostro. */
const isWriting = () => document.documentElement.classList.contains('writing');

/** Sugli schermi stretti il pulsante sparisce mentre si legge verso il basso. */
function useHiddenOnScroll(): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const delta = scrollY - last;
      if (Math.abs(delta) < 12) return;
      last = scrollY;
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 80;
      setHidden(innerWidth < 1180 && delta > 0 && !atEnd);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}

/** Il contenitore a tema sta all'esterno, così vale anche per le notifiche. */
export function InPageApp({ selectors }: { selectors: Selectors }) {
  const state = useLibrary();
  const dark = useRootState(isDark);
  const library = state.status === 'ready' ? state.library : null;
  const settings = library?.settings ?? DEFAULT_SETTINGS;
  return (
    <div className="m0t bg-transparent!" data-theme={dark ? 'dark' : 'light'} style={accentStyle(settings, dark)}>
      {/* Più in alto delle notifiche del sito, che compaiono in basso al centro. */}
      <ToastProvider position="bottom-20">
        <InPage selectors={selectors} library={library} settings={settings} />
      </ToastProvider>
    </div>
  );
}

function InPage({ selectors, library, settings }: { selectors: Selectors; library: Library | null; settings: Settings }) {
  const toast = useToast();
  const hidden = useHiddenOnScroll();
  const writing = useRootState(isWriting);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const thread = readPage(selectors);
  const saved = thread && library?.bookmarks.find((b) => b.id === thread.id);
  const visit = thread && library?.visits.find((v) => v.id === thread.id);

  const toggleSaved = () =>
    saved
      ? toast.run(() => removeBookmark(saved.id), 'Rimossa dai salvati', { label: 'Annulla', run: () => restoreBookmark(saved) })
      : toast.run(async () => saveBookmark(requireThread(readPage(selectors))), 'Discussione salvata');
  const followNative = async (item: ThreadMeta, marked: boolean) => {
    if (!settings.syncBookmarks) return;
    const local = library?.bookmarks.find((b) => b.id === item.id);
    if (marked && !local) await toast.run(() => saveBookmark(item), 'Salvata anche in M0 Toolkit');
    if (marked || !local) return;
    if (local.note) toast.show('Resta in Saved Threads perché ha una nota');
    else {
      await toast.run(() => removeBookmark(local.id), 'Rimossa anche da M0 Toolkit', {
        label: 'Annulla',
        run: () => restoreBookmark(local),
      });
    }
  };
  const importable = menu && !thread
    ? readMarkedStories(document, selectors).filter((s) => !library?.bookmarks.some((b) => b.id === s.id))
    : [];
  const importMarked = () =>
    toast.run(async () => {
      const now = Date.now();
      // Un millisecondo di scarto conserva l'ordine della pagina.
      for (const [i, story] of importable.entries()) await saveBookmark(story, now - i);
    }, importable.length === 1 ? '1 preferito importato' : `${importable.length} preferiti importati`);
  const exportThread = () =>
    toast.run(async () => {
      const data = requireThread(extractThread(document, location.href, selectors));
      const filename = downloadExport(data, { format: settings.exportFormat, comments: settings.exportComments });
      toast.show(data.partial && settings.exportComments ? 'Esportata solo la parte di commenti visibile' : `Esportata in ${filename}`);
    });
  const runCommand = (command: CommandName) => {
    setMenu(false);
    if (command === 'save-thread') void toggleSaved();
    else if (command === 'export-thread') void exportThread();
    else if (command === 'quick-search') setSearch((open) => !open);
  };

  // Il listener si registra una volta sola ma usa sempre lo stato corrente.
  const command = useRef(runCommand);
  const native = useRef(followNative);
  useLayoutEffect(() => {
    command.current = runCommand;
    native.current = followNative;
  });
  useEffect(() => onNativeBookmark(document, selectors, (item, marked) => void native.current(item, marked)), [selectors]);
  useEffect(
    () =>
      handleMessages({
        'page/info': () => {
          const composer = findComposer(document, selectors.composer);
          return { thread: readPage(selectors), composer: composer && describeComposer(composer) };
        },
        'page/extract': () => requireThread(extractThread(document, location.href, selectors)),
        'page/insert': ({ text }) => insertIntoComposer(document, selectors.composer, text),
        'page/command': (payload) => void command.current(payload.command),
        'page/selectors': () => checkSelectors(document, selectors),
      }),
    [selectors],
  );

  useEffect(() => {
    document.documentElement.toggleAttribute('data-m0t-button', settings.showButton);
  }, [settings.showButton]);

  useEffect(() => {
    markNewComments(document, selectors, library && settings.showNew ? library.visits : []);
  }, [selectors, library, settings.showNew]);

  useEffect(() => {
    if (!menu) return;
    const outside = (event: Event) => {
      if (container.current && !event.composedPath().includes(container.current)) setMenu(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [menu]);

  const closeSearch = useCallback(() => setSearch(false), []);
  const act = (task: () => unknown) => () => {
    setMenu(false);
    task();
  };
  const inFocus = settings.focus && thread !== null;

  return (
    <>
      {library && settings.showButton && !writing && (
        <div
          ref={container}
          className={`fixed bottom-4 z-40 print:hidden ${settings.buttonSide === 'left' ? 'left-4' : 'right-4'} ${hidden && !menu ? 'invisible' : ''}`}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !menu) return;
            setMenu(false);
            button.current?.focus();
          }}
        >
          {menu && (
            <div className={`m0t-card m0t-menu absolute bottom-[52px] w-max p-1 ${settings.buttonSide === 'left' ? 'left-0' : 'right-0'}`}>
              {thread && (
                <>
                  <button type="button" autoFocus onClick={act(toggleSaved)}>
                    {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                    {saved ? 'Rimuovi dai salvati' : 'Salva discussione'}
                  </button>
                  {visit && (
                    <button type="button" onClick={act(() => toast.run(() => setRead(visit.id, !visit.read)))}>
                      {visit.read ? <Mail size={16} /> : <MailOpen size={16} />}
                      {visit.read ? 'Segna come non letta' : 'Segna come letta'}
                    </button>
                  )}
                  <button type="button" onClick={act(exportThread)}>
                    <Download size={16} /> Esporta in {FORMAT_LABELS[settings.exportFormat]}
                  </button>
                  <button type="button" aria-pressed={settings.focus} onClick={act(() => toast.run(() => updateSettings({ focus: !settings.focus })))}>
                    {inFocus ? <X size={16} /> : <Focus size={16} />}
                    {inFocus ? 'Esci da Focus Mode' : 'Focus Mode'}
                  </button>
                </>
              )}
              {importable.length > 0 && (
                <button type="button" onClick={act(importMarked)}>
                  <Import size={16} />
                  {importable.length === 1 ? 'Importa 1 preferito del sito' : `Importa ${importable.length} preferiti del sito`}
                </button>
              )}
              <button type="button" onClick={act(() => setSearch(true))}><Search size={16} /> Ricerca rapida</button>
              <button type="button" onClick={act(() => toast.run(() => sendToBackground('toolkit/open', { view: 'dashboard' })))}>
                <PanelRight size={16} /> Apri Toolkit
              </button>
            </div>
          )}
          <button
            ref={button}
            type="button"
            className="m0t-fab"
            aria-label={saved ? 'M0 Toolkit, discussione salvata' : 'M0 Toolkit'}
            title="M0 Toolkit"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Logo size={32} />
            {saved && <span className="absolute -top-1 -right-1 size-3 bg-mint" />}
          </button>
        </div>
      )}
      {search && library && <QuickSearch library={library} close={closeSearch} />}
    </>
  );
}
