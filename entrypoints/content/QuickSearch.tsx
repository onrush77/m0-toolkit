import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { buildIndex, searchItems } from '../../src/modules/search/search';
import type { Library } from '../../src/services/storage/repository';
import { timeAgo } from '../../src/utils/text';

const MAX = 8;

export function QuickSearch({ library, close }: { library: Library; close: () => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const index = useMemo(() => buildIndex(library.bookmarks, library.visits), [library.bookmarks, library.visits]);
  const results = useMemo(() => searchItems(index, { query }).slice(0, MAX), [index, query]);
  // Il dialog nativo gestisce focus, Esc e livello sopra la pagina.
  useEffect(() => dialog.current?.showModal(), []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length) setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      location.assign(results[active].url);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Ricerca rapida"
      className="m0t-card mx-auto mt-[12vh] w-[min(560px,calc(100vw-32px))] p-0 text-ink backdrop:bg-night/60"
      onClose={close}
      onClick={(event) => event.target === dialog.current && close()}
    >
      <div className="p-3">
        <input
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls="m0t-results"
          aria-activedescendant={results[active] ? `m0t-result-${results[active].id}` : undefined}
          aria-label="Cerca tra salvati e cronologia"
          placeholder="Cerca tra salvati e cronologia…"
          className="m0t-input"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <ul id="m0t-results" role="listbox" aria-label="Risultati">
        {results.map((item, i) => (
          <li key={item.id} id={`m0t-result-${item.id}`} role="option" aria-selected={i === active} className={i === active ? 'bg-tint' : ''}>
            <a href={item.url} tabIndex={-1} className="block px-4 py-2" onMouseMove={() => setActive(i)}>
              <span className="font-semibold wrap-anywhere">{item.title}</span>
              <span className="block text-xs text-muted">
                <span className="m0t-tag">{item.category}</span> · {item.bookmark ? 'Salvata' : 'Visitata'} · {timeAgo(item.at)}
              </span>
            </a>
          </li>
        ))}
      </ul>
      {!results.length && (
        <p className="px-4 pb-4 text-sm text-muted">
          {index.length ? 'Nessun risultato nei dati locali.' : 'Salva o visita qualche discussione per ritrovarla qui.'}
        </p>
      )}
    </dialog>
  );
}
