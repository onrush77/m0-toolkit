import { useCallback, useEffect, useState } from 'react';
import { storage } from '../services/storage/adapter';
import { KEYS } from '../services/storage/keys';
import { loadLibrary, type Library } from '../services/storage/repository';
import { reportError } from '../utils/errors';

export type LibraryState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; library: Library };

/** Dati locali sempre aggiornati, anche se li modifica un'altra scheda. */
export function useLibrary(): LibraryState {
  const [state, setState] = useState<LibraryState>({ status: 'loading' });
  const load = useCallback(() => {
    loadLibrary().then(
      (library) => setState({ status: 'ready', library }),
      (error: unknown) => setState({ status: 'error', message: reportError(error).message, retry: load }),
    );
  }, []);
  useEffect(() => {
    load();
    const unsubscribe = storage.subscribe((keys) => {
      if (keys.some((k) => k.startsWith(KEYS.prefix) && k !== KEYS.view)) load();
    });
    // Tornando indietro la pagina può essere ripresa dalla cache con dati vecchi.
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) load(); };
    window.addEventListener('pageshow', onShow);
    return () => {
      unsubscribe();
      window.removeEventListener('pageshow', onShow);
    };
  }, [load]);
  return state;
}
