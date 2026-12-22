import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ThreadRow } from '../../components/ThreadRow';
import { useToast } from '../../components/toast';
import { ConfirmButton, EmptyState, IconButton, Notice, Segmented } from '../../components/ui';
import type { Library } from '../../services/storage/repository';
import { timeAgo } from '../../utils/text';
import { clearHistory, freshCount, removeVisit, setRead } from './tracker';

type Filter = 'all' | 'unread' | 'read' | 'mine';
const PAGE = 50;

export function TrackerView({ library }: { library: Library }) {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const { visits, settings } = library;
  const paused = !settings.trackHistory && (
    <div className="px-4 pt-3"><Notice>La cronologia è in pausa: riattivala dalle impostazioni.</Notice></div>
  );
  if (!visits.length) {
    return (
      <>
        {paused}
        <EmptyState title="Nessuna visita registrata">
          Le discussioni che apri compariranno qui. Restano solo in questo browser.
        </EmptyState>
      </>
    );
  }
  const shown = visits.filter((v) => {
    if (filter === 'mine') return v.mine === true;
    return filter === 'all' || v.read === (filter === 'read');
  });
  return (
    <>
      {paused}
      <div className="m0t-row flex flex-col gap-2.5 px-4 py-3">
        <Segmented
          label="Filtro"
          value={filter}
          options={[
            { value: 'all', label: 'Tutte' },
            { value: 'unread', label: 'Non lette' },
            { value: 'read', label: 'Lette' },
            { value: 'mine', label: 'I miei thread' },
          ]}
          onChange={setFilter}
        />
        <ConfirmButton
          icon={Trash2}
          confirm={`Confermi? Cancello ${visits.length} voci`}
          onConfirm={() => void toast.run(clearHistory, 'Cronologia cancellata')}
        >
          Cancella cronologia
        </ConfirmButton>
      </div>
      {shown.length ? (
        <ul>
          {shown.slice(0, limit).map((v) => (
            <ThreadRow
              key={v.id}
              title={v.title}
              url={v.url}
              category={v.category}
              unread={!v.read}
              fresh={settings.showNew ? freshCount(v) : 0}
              detail={`${timeAgo(v.lastVisitAt)} · ${v.visits === 1 ? '1 visita' : `${v.visits} visite`}`}
              actions={
                <>
                  <IconButton
                    icon={v.read ? Mail : MailOpen}
                    label={v.read ? 'Segna come non letta' : 'Segna come letta'}
                    onClick={() => void toast.run(() => setRead(v.id, !v.read))}
                  />
                  <IconButton icon={Trash2} label="Togli dalla cronologia" onClick={() => void toast.run(() => removeVisit(v.id))} />
                </>
              }
            />
          ))}
        </ul>
      ) : (
        filter === 'mine' ? (
          <EmptyState title="Nessun tuo thread">
            Apri un tuo thread mentre sei collegato a Macchina Zero e comparirà qui. Quelli anonimi non vengono riconosciuti.
          </EmptyState>
        ) : <EmptyState title="Niente da mostrare">Nessuna discussione con questo stato.</EmptyState>
      )}
      {shown.length > limit && (
        <button type="button" className="w-full py-3 font-mono text-sm text-active hover:underline" onClick={() => setLimit(limit + PAGE)}>
          Mostra altre ↓
        </button>
      )}
    </>
  );
}
