import { Check, NotebookPen, RotateCcw, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ThreadRow } from '../../components/ThreadRow';
import { useToast } from '../../components/toast';
import { Button, EmptyState, IconButton, Segmented } from '../../components/ui';
import type { Library } from '../../services/storage/repository';
import type { Bookmark } from '../../types/models';
import { formatDate } from '../../utils/text';
import { freshCount } from '../tracker/tracker';
import { buildIndex, searchItems } from '../search/search';
import { removeBookmark, restoreBookmark, updateBookmark } from './bookmarks';

type Filter = 'all' | 'open' | 'done';

export function SavedView({ library }: { library: Library }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Filter>('all');
  const { bookmarks, visits, settings } = library;
  const shown = useMemo(() => searchItems(buildIndex(bookmarks, []), { query, status }), [bookmarks, query, status]);
  const fresh = useMemo(
    () => new Map(settings.showNew ? visits.map((v) => [v.id, freshCount(v)]) : []),
    [visits, settings.showNew],
  );
  if (!bookmarks.length) {
    return (
      <EmptyState title="Nessuna discussione salvata">
        Usa l’icona segnalibro di Macchina Zero, il pulsante M0, il popup o la scorciatoia. Per importare i preferiti che hai già, apri la pagina Saved del sito e usa il pulsante M0.
      </EmptyState>
    );
  }
  const done = bookmarks.filter((b) => b.status === 'done').length;
  return (
    <>
      <div className="m0t-row flex flex-col gap-2.5 px-4 py-3">
        <input
          type="search"
          className="m0t-input"
          aria-label="Cerca tra i salvati"
          placeholder="Cerca tra i salvati…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Segmented
          label="Stato"
          value={status}
          options={[
            { value: 'all', label: `Tutte ${bookmarks.length}` },
            { value: 'open', label: `Aperte ${bookmarks.length - done}` },
            { value: 'done', label: `Fatte ${done}` },
          ]}
          onChange={setStatus}
        />
      </div>
      {shown.length ? (
        <ul>{shown.map((item) => (
          <SavedRow key={item.id} bookmark={item.bookmark!} fresh={fresh.get(item.id) ?? 0} />
        ))}</ul>
      ) : (
        <EmptyState title="Nessun risultato">Prova con altre parole o cambia il filtro.</EmptyState>
      )}
    </>
  );
}

function SavedRow({ bookmark, fresh }: { bookmark: Bookmark; fresh: number }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const done = bookmark.status === 'done';
  return (
    <ThreadRow
      title={bookmark.title}
      url={bookmark.url}
      category={bookmark.category}
      detail={`Salvata ${formatDate(bookmark.savedAt)}`}
      done={done}
      fresh={fresh}
      actions={
        <>
          <IconButton
            icon={done ? RotateCcw : Check}
            label={done ? 'Riapri' : 'Segna come completata'}
            onClick={() => void toast.run(() => updateBookmark(bookmark.id, { status: done ? 'open' : 'done' }))}
          />
          <IconButton icon={NotebookPen} label="Nota e categoria" aria-expanded={editing} onClick={() => setEditing(!editing)} />
          <IconButton
            icon={Trash2}
            label="Rimuovi dai salvati"
            onClick={() =>
              void toast.run(() => removeBookmark(bookmark.id), 'Rimossa dai salvati', {
                label: 'Annulla',
                run: () => restoreBookmark(bookmark),
              })
            }
          />
        </>
      }
    >
      {editing ? (
        <NoteEditor bookmark={bookmark} close={() => setEditing(false)} />
      ) : (
        bookmark.note && <p className="mt-1.5 bg-tint px-2.5 py-1.5 text-sm whitespace-pre-wrap wrap-anywhere">{bookmark.note}</p>
      )}
    </ThreadRow>
  );
}

function NoteEditor({ bookmark, close }: { bookmark: Bookmark; close: () => void }) {
  const toast = useToast();
  const [note, setNote] = useState(bookmark.note);
  const [category, setCategory] = useState(bookmark.category);
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void toast
          .run(() => updateBookmark(bookmark.id, { note: note.trim(), category: category.trim() }), 'Nota salvata')
          .then((ok) => ok && close());
      }}
    >
      <label className="text-xs text-muted">
        Nota personale
        <textarea className="m0t-input mt-1" rows={3} maxLength={5000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="text-xs text-muted">
        Categoria
        <input className="m0t-input mt-1" maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="primary">Salva</Button>
        <Button onClick={close}>Annulla</Button>
      </div>
    </form>
  );
}
