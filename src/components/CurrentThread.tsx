import { BookmarkCheck, BookmarkPlus, Download } from 'lucide-react';
import { useState } from 'react';
import type { ActivePage } from '../hooks/useActivePage';
import { removeBookmark, restoreBookmark, saveBookmark } from '../modules/bookmarks/bookmarks';
import { downloadExport, FORMAT_LABELS } from '../modules/exporter/exporter';
import { requestSiteAccess } from '../services/browser/api';
import { sendToActivePage } from '../services/browser/messages';
import type { Library } from '../services/storage/repository';
import { EXPORT_FORMATS, type ThreadMeta } from '../types/models';
import { useToast } from './toast';
import { Button, Notice, Segmented, Toggle } from './ui';

interface Props {
  page: ActivePage;
  refresh: () => void;
  library: Library;
  /** Con le opzioni di esportazione (sidebar) o solo salvataggio (popup). */
  withExport?: boolean;
}

export function CurrentThread({ page, refresh, library, withExport = false }: Props) {
  const toast = useToast();
  switch (page.status) {
    case 'loading':
      return <p className="text-sm text-muted">Controllo la scheda attiva…</p>;
    case 'no-access':
      return (
        <div className="flex flex-col items-start gap-2.5">
          <Notice tone="error">M0 Toolkit non ha il permesso di leggere macchinazero.com.</Notice>
          <Button
            variant="primary"
            onClick={() => {
              // La richiesta deve partire subito, dentro il clic.
              const request = requestSiteAccess();
              void toast.run(() => request).then(refresh);
            }}
          >
            Consenti l’accesso
          </Button>
        </div>
      );
    case 'elsewhere':
      return <p className="text-sm text-muted">Apri una discussione su Macchina Zero per salvarla o esportarla.</p>;
    case 'reload-needed':
      return <Notice>Questa scheda era già aperta: ricaricala per attivare M0 Toolkit.</Notice>;
    case 'ready':
      return page.info.thread ? (
        <ThreadCard thread={page.info.thread} library={library} withExport={withExport} />
      ) : (
        <p className="text-sm text-muted">Sei su Macchina Zero. Entra in una discussione per salvarla o esportarla.</p>
      );
  }
}

function ThreadCard({ thread, library, withExport }: { thread: ThreadMeta; library: Library; withExport: boolean }) {
  const toast = useToast();
  const saved = library.bookmarks.find((b) => b.id === thread.id);
  return (
    <div className="flex flex-col gap-2.5">
      <p className="font-semibold leading-snug wrap-anywhere">{thread.title}</p>
      <p className="text-xs text-muted">
        <span className="m0t-tag">{thread.category}</span>
        {thread.author && ` · ${thread.author}`}
      </p>
      {saved ? (
        <Button
          icon={BookmarkCheck}
          aria-pressed="true"
          onClick={() =>
            void toast.run(() => removeBookmark(saved.id), 'Rimossa dai salvati', {
              label: 'Annulla',
              run: () => restoreBookmark(saved),
            })
          }
        >
          Salvata · Rimuovi
        </Button>
      ) : (
        <Button variant="primary" icon={BookmarkPlus} onClick={() => void toast.run(() => saveBookmark(thread), 'Discussione salvata')}>
          Salva discussione
        </Button>
      )}
      {withExport && <ExportPanel library={library} />}
    </div>
  );
}

function ExportPanel({ library }: { library: Library }) {
  const toast = useToast();
  const [format, setFormat] = useState(library.settings.exportFormat);
  const [comments, setComments] = useState(library.settings.exportComments);
  const [busy, setBusy] = useState(false);
  const exportNow = async () => {
    setBusy(true);
    await toast.run(async () => {
      const thread = await sendToActivePage('page/extract', undefined);
      const filename = downloadExport(thread, { format, comments });
      toast.show(
        thread.partial && comments
          ? 'Esportata solo la parte di commenti visibile: apri la vista “Thread” per averli tutti.'
          : `Esportata in ${filename}`,
      );
    });
    setBusy(false);
  };
  return (
    <div className="mt-1 flex flex-col gap-2">
      <Segmented
        label="Formato di esportazione"
        value={format}
        options={EXPORT_FORMATS.map((value) => ({ value, label: FORMAT_LABELS[value] }))}
        onChange={setFormat}
      />
      <Toggle label="Includi i commenti visibili" checked={comments} onChange={setComments} />
      <Button icon={Download} disabled={busy} onClick={() => void exportNow()}>
        {busy ? 'Esportazione…' : `Esporta in ${FORMAT_LABELS[format]}`}
      </Button>
    </div>
  );
}
