import { useCallback, useEffect, useRef, useState } from 'react';
import { updateDrafts } from '../services/storage/repository';
import type { Drafts } from '../types/models';
import { reportError } from '../utils/errors';

/** Testo locale con salvataggio differito, completato anche alla chiusura. */
export function useDraft(key: keyof Drafts, initial: string): [string, (text: string) => void] {
  const [text, setText] = useState(initial);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (pending.current === null) return;
    const value = pending.current;
    pending.current = null;
    updateDrafts({ [key]: value }).catch(reportError);
  }, [key]);
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);
  const update = useCallback(
    (value: string) => {
      setText(value);
      pending.current = value;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 400);
    },
    [flush],
  );
  return [text, update];
}
