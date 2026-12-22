import { Download, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useToast } from '../../components/toast';
import { Button, ConfirmButton, Notice, Section } from '../../components/ui';
import type { Library } from '../../services/storage/repository';
import { downloadText } from '../../utils/files';
import { formatDate } from '../../utils/text';
import { createBackup, deleteAllData, parseBackup, restoreBackup, type ParsedBackup } from './backup';

export function DataSettings({ library }: { library: Library }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<ParsedBackup | null>(null);
  const restore = (mode: 'merge' | 'replace') => {
    if (!backup) return;
    void toast.run(() => restoreBackup(backup, mode), 'Backup ripristinato').then((ok) => ok && setBackup(null));
  };
  return (
    <Section title="Dati">
      <p className="text-sm text-muted">
        {library.bookmarks.length} salvate e {library.visits.length} in cronologia, solo in questo browser.
      </p>
      {library.invalid > 0 && (
        <Notice tone="error">{library.invalid} elementi non sono leggibili e vengono ignorati.</Notice>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          icon={Download}
          onClick={() =>
            void toast.run(async () => {
              const data = await createBackup();
              downloadText(`m0-toolkit-backup-${data.exportedAt.slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
            }, 'Backup creato')
          }
        >
          Crea backup
        </Button>
        <Button icon={Upload} onClick={() => input.current?.click()}>Ripristina…</Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          aria-label="File di backup"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void toast.run(async () => setBackup(parseBackup(await file.text())));
          }}
        />
      </div>
      {backup && (
        <Notice>
          <p>
            Backup{Number.isNaN(Date.parse(backup.exportedAt)) ? '' : ` del ${formatDate(backup.exportedAt)}`}: {backup.bookmarks} salvate e{' '}
            {backup.visits} in cronologia.
            {backup.skipped > 0 && ` ${backup.skipped} elementi non validi saranno ignorati.`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => restore('merge')}>Unisci ai dati attuali</Button>
            <ConfirmButton confirm="Confermi la sostituzione?" onConfirm={() => restore('replace')}>Sostituisci tutto</ConfirmButton>
            <Button onClick={() => setBackup(null)}>Annulla</Button>
          </div>
        </Notice>
      )}
      <ConfirmButton
        icon={Trash2}
        confirm="Confermi? Non si può annullare"
        onConfirm={() => void toast.run(deleteAllData, 'Tutti i dati sono stati cancellati')}
      >
        Cancella tutti i dati
      </ConfirmButton>
    </Section>
  );
}
