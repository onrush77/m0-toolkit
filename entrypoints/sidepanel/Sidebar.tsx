import { useCallback, useEffect, useState } from 'react';
import { AppFrame } from '../../src/components/AppFrame';
import { Dashboard } from '../../src/components/Dashboard';
import { Logo } from '../../src/components/Logo';
import { MODULES } from '../../src/components/modules';
import { SettingsView } from '../../src/components/SettingsView';
import { Loading } from '../../src/components/ui';
import { SavedView } from '../../src/modules/bookmarks/SavedView';
import { CodeView } from '../../src/modules/formatter/CodeView';
import { MarkdownView } from '../../src/modules/markdown/MarkdownView';
import { readView, requestView, type View } from '../../src/modules/navigation/view';
import { SearchView } from '../../src/modules/search/SearchView';
import { TrackerView } from '../../src/modules/tracker/TrackerView';
import { storage } from '../../src/services/storage/adapter';
import { KEYS } from '../../src/services/storage/keys';
import type { Library } from '../../src/services/storage/repository';
import { reportError } from '../../src/utils/errors';

function useView(): [View | null, (view: View) => void] {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    const load = () => {
      readView().then(setView, (error: unknown) => {
        reportError(error);
        setView('dashboard');
      });
    };
    load();
    return storage.subscribe((keys) => {
      if (keys.includes(KEYS.view)) load();
    });
  }, []);
  const navigate = useCallback((next: View) => {
    setView(next);
    requestView(next).catch(reportError);
  }, []);
  return [view, navigate];
}

function Content({ view, library, navigate }: { view: View; library: Library; navigate: (view: View) => void }) {
  switch (view) {
    case 'dashboard': return <Dashboard library={library} navigate={navigate} />;
    case 'saved': return <SavedView library={library} />;
    case 'tracker': return <TrackerView library={library} />;
    case 'search': return <SearchView library={library} />;
    case 'markdown': return <MarkdownView library={library} />;
    case 'code': return <CodeView library={library} openMarkdown={() => navigate('markdown')} />;
    case 'settings': return <SettingsView library={library} />;
  }
}

export function Sidebar() {
  const [view, navigate] = useView();
  return (
    <AppFrame className="min-h-screen">
      {(library) => (
        <>
          <header className="sticky top-0 z-10 bg-night">
            <div className="flex items-center gap-2.5 px-4 pt-3 pb-1.5 font-mono font-bold text-white">
              <Logo />
              <h1 className="text-lg">{MODULES.find((m) => m.view === view)?.label ?? 'M0 Toolkit'}</h1>
            </div>
            <nav aria-label="Moduli" className="flex px-1">
              {MODULES.map(({ view: id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className="m0t-tab"
                  aria-label={label}
                  title={label}
                  aria-current={id === view ? 'page' : undefined}
                  onClick={() => navigate(id)}
                >
                  <Icon size={19} aria-hidden="true" />
                </button>
              ))}
            </nav>
          </header>
          <main className="mx-auto max-w-[720px] pb-16">
            {view ? <Content key={view} view={view} library={library} navigate={navigate} /> : <Loading />}
          </main>
        </>
      )}
    </AppFrame>
  );
}
