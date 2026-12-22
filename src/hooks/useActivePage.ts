import { useCallback, useEffect, useState } from 'react';
import { getActiveTab, hasSiteAccess, onActiveTabChange } from '../services/browser/api';
import { sendToTab, type PageInfo } from '../services/browser/messages';
import { isM0Url } from '../services/macchinazero/urls';
import { reportError } from '../utils/errors';

export type ActivePage =
  | { status: 'loading' }
  | { status: 'no-access' }
  | { status: 'elsewhere' }
  | { status: 'reload-needed' }
  | { status: 'ready'; info: PageInfo };

async function inspect(): Promise<ActivePage> {
  if (!(await hasSiteAccess())) return { status: 'no-access' };
  const tab = await getActiveTab();
  if (tab?.id === undefined || !isM0Url(tab.url)) return { status: 'elsewhere' };
  try {
    return { status: 'ready', info: await sendToTab(tab.id, 'page/info', undefined) };
  } catch {
    // Scheda aperta prima dell'installazione: il content script non c'è.
    return { status: 'reload-needed' };
  }
}

export function useActivePage(): { page: ActivePage; refresh: () => void } {
  const [page, setPage] = useState<ActivePage>({ status: 'loading' });
  const refresh = useCallback(() => {
    inspect().then(setPage, (error: unknown) => {
      reportError(error);
      setPage({ status: 'elsewhere' });
    });
  }, []);
  useEffect(() => {
    refresh();
    return onActiveTabChange(refresh);
  }, [refresh]);
  return { page, refresh };
}
