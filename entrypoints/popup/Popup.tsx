import { PanelRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppFrame } from '../../src/components/AppFrame';
import { CurrentThread } from '../../src/components/CurrentThread';
import { Logo } from '../../src/components/Logo';
import { MODULES } from '../../src/components/modules';
import { ThreadRow } from '../../src/components/ThreadRow';
import { useToast } from '../../src/components/toast';
import { Button } from '../../src/components/ui';
import { useActivePage, type ActivePage } from '../../src/hooks/useActivePage';
import { requestView, type View } from '../../src/modules/navigation/view';
import { getActiveTab, openSidebar } from '../../src/services/browser/api';
import type { Library } from '../../src/services/storage/repository';
import { reportError } from '../../src/utils/errors';
import { timeAgo } from '../../src/utils/text';

const STATUS: Record<ActivePage['status'], { text: string; on: boolean }> = {
  loading: { text: 'Verifica…', on: false },
  ready: { text: 'Attivo su questa pagina', on: true },
  elsewhere: { text: 'In attesa di Macchina Zero', on: false },
  'reload-needed': { text: 'Ricarica la pagina', on: false },
  'no-access': { text: 'Permesso mancante', on: false },
};

export function Popup() {
  return <AppFrame className="w-[380px]">{(library) => <PopupContent library={library} />}</AppFrame>;
}

function PopupContent({ library }: { library: Library }) {
  const toast = useToast();
  const { page, refresh } = useActivePage();
  const [windowId, setWindowId] = useState<number>();
  // Letto in anticipo: nel clic non c'è tempo per un await.
  useEffect(() => void getActiveTab().then((tab) => setWindowId(tab?.windowId), reportError), []);
  const { bookmarks, visits } = library;
  const status = STATUS[page.status];

  const open = (view: View) => {
    const opened = openSidebar(windowId);
    void toast.run(async () => {
      await requestView(view);
      await opened;
    }).then((ok) => ok && window.close());
  };

  return (
    <>
      <header className="flex items-center gap-3 bg-night px-4 py-3 text-white">
        <Logo size={34} />
        <div className="min-w-0 flex-1">
          <h1 className="font-mono text-lg font-bold leading-tight">M0 Toolkit</h1>
          <p role="status" className="flex items-center gap-1.5 text-xs">
            <span className={`size-2 ${status.on ? 'bg-mint' : 'bg-sun'}`} />
            {status.text}
          </p>
        </div>
        <button type="button" className="text-right font-mono hover:text-sun" onClick={() => open('saved')}>
          <strong className="block text-lg leading-tight">{bookmarks.length}</strong>
          <span className="text-xs">{bookmarks.length === 1 ? 'salvata' : 'salvate'}</span>
        </button>
      </header>
      <section aria-label="Discussione aperta" className="m0t-row px-4 py-3">
        <CurrentThread page={page} refresh={refresh} library={library} />
      </section>
      <h2 className="px-4 pt-3 font-mono text-sm font-bold text-muted">Ultime discussioni</h2>
      {visits.length ? (
        <ul>
          {visits.slice(0, 3).map((v) => (
            <ThreadRow key={v.id} title={v.title} url={v.url} category={v.category} unread={!v.read} detail={timeAgo(v.lastVisitAt)} />
          ))}
        </ul>
      ) : (
        <p className="m0t-row px-4 py-3 text-sm text-muted">Le discussioni che apri compariranno qui.</p>
      )}
      <nav aria-label="Moduli" className="m0t-menu grid grid-cols-2 py-1">
        {MODULES.filter((m) => m.view !== 'dashboard').map(({ view, label, icon: Icon }) => (
          <button key={view} type="button" onClick={() => open(view)}>
            <Icon size={16} aria-hidden="true" className="text-active" />
            {label}
          </button>
        ))}
      </nav>
      <div className="bg-tint px-4 py-3">
        <Button variant="primary" icon={PanelRight} className="w-full" onClick={() => open('dashboard')}>Apri la sidebar</Button>
      </div>
    </>
  );
}
