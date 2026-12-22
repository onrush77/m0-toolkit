import { useMemo, useState } from 'react';
import { ThreadRow } from '../../components/ThreadRow';
import { EmptyState, Select } from '../../components/ui';
import type { Library } from '../../services/storage/repository';
import { timeAgo } from '../../utils/text';
import { buildIndex, categoriesOf, searchItems, type FieldFilter, type StatusFilter } from './search';

const MAX_RESULTS = 100;

export function SearchView({ library }: { library: Library }) {
  const [query, setQuery] = useState('');
  const [field, setField] = useState<FieldFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState('');
  const index = useMemo(() => buildIndex(library.bookmarks, library.visits), [library.bookmarks, library.visits]);
  const results = useMemo(
    () => searchItems(index, { query, field, status, category }),
    [index, query, field, status, category],
  );
  return (
    <>
      <div className="m0t-row flex flex-col gap-2.5 px-4 py-3">
        <input
          type="search"
          className="m0t-input"
          aria-label="Cerca nei dati locali"
          placeholder="Titolo, URL o nota…"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex gap-2">
          <Select
            label="Dove"
            value={field}
            options={[
              { value: 'all', label: 'Ovunque' },
              { value: 'title', label: 'Titolo' },
              { value: 'url', label: 'URL' },
              { value: 'note', label: 'Note' },
            ]}
            onChange={setField}
          />
          <Select
            label="Stato"
            value={status}
            options={[
              { value: 'all', label: 'Tutti' },
              { value: 'open', label: 'Salvate, aperte' },
              { value: 'done', label: 'Salvate, fatte' },
              { value: 'unread', label: 'Non lette' },
              { value: 'read', label: 'Lette' },
            ]}
            onChange={setStatus}
          />
          <Select
            label="Categoria"
            value={category}
            options={[{ value: '', label: 'Tutte' }, ...categoriesOf(index).map((c) => ({ value: c, label: c }))]}
            onChange={setCategory}
          />
        </div>
        <p className="text-xs text-muted">
          Cerca solo tra salvati e cronologia di questo browser, non in tutto Macchina Zero.
        </p>
      </div>
      {results.length ? (
        <>
          <p role="status" className="px-4 pt-2.5 font-mono text-xs text-muted">
            {results.length === 1 ? '1 risultato' : `${results.length} risultati`}
            {results.length > MAX_RESULTS && `, primi ${MAX_RESULTS}`}
          </p>
          <ul>
            {results.slice(0, MAX_RESULTS).map((item) => (
              <ThreadRow
                key={item.id}
                title={item.title}
                url={item.url}
                category={item.category}
                done={item.bookmark?.status === 'done'}
                unread={item.visit?.read === false}
                detail={`${item.bookmark ? 'Salvata' : 'Visitata'} · ${timeAgo(item.at)}`}
              >
                {item.note && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.note}</p>}
              </ThreadRow>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState title={index.length ? 'Nessun risultato' : 'Ancora niente da cercare'}>
          {index.length ? 'Prova con altre parole o togli un filtro.' : 'Salva o visita qualche discussione.'}
        </EmptyState>
      )}
    </>
  );
}
