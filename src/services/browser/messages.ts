import { browser } from 'wxt/browser';
import type { CommandName } from '../../modules/navigation/commands';
import type { View } from '../../modules/navigation/view';
import type { ThreadExport, ThreadMeta } from '../../types/models';
import { AppError, reportError, type ErrorCode } from '../../utils/errors';
import type { ComposerInfo } from '../macchinazero/composer';
import type { SelectorReport } from '../macchinazero/page';
import { isM0Url } from '../macchinazero/urls';
import { getActiveTab } from './api';

export interface PageInfo {
  thread: ThreadMeta | null;
  composer: ComposerInfo | null;
}

/** Messaggi verso il content script. */
export interface PageApi {
  'page/info': { payload: undefined; result: PageInfo };
  'page/extract': { payload: undefined; result: ThreadExport };
  'page/insert': { payload: { text: string }; result: ComposerInfo };
  'page/command': { payload: { command: CommandName }; result: undefined };
  'page/selectors': { payload: undefined; result: SelectorReport };
}
/** Messaggi verso il background. */
export interface BackgroundApi {
  'toolkit/open': { payload: { view: View }; result: undefined };
}

type Api = PageApi & BackgroundApi;
type Envelope = { ok: true; data: unknown } | { ok: false; code: ErrorCode; message: string };
interface Message {
  m0t: string;
  payload: unknown;
}

type Handlers<T extends keyof Api> = {
  [K in T]: (payload: Api[K]['payload'], sender: { windowId?: number }) => Api[K]['result'] | Promise<Api[K]['result']>;
};

export function handleMessages<T extends keyof Api>(handlers: Handlers<T>): () => void {
  const listener = (raw: unknown, sender: { tab?: { windowId?: number } }, respond: (e: Envelope) => void) => {
    const message = raw as Partial<Message> | null;
    const handler = message?.m0t ? handlers[message.m0t as T] : undefined;
    if (!handler) return;
    const fail = (error: unknown) => {
      const { code, message: text } = reportError(error);
      respond({ ok: false, code, message: text });
    };
    try {
      // La chiamata è sincrona per conservare il gesto dell'utente.
      Promise.resolve(handler(message!.payload as never, { windowId: sender.tab?.windowId })).then(
        (data) => respond({ ok: true, data }),
        fail,
      );
    } catch (error) {
      fail(error);
    }
    return true as const;
  };
  browser.runtime.onMessage.addListener(listener);
  return () => browser.runtime.onMessage.removeListener(listener);
}

function unwrap<T>(envelope: Envelope | undefined): T {
  if (!envelope) throw new AppError('no-page', 'La pagina non risponde: ricaricala e riprova.');
  if (!envelope.ok) throw new AppError(envelope.code, envelope.message);
  return envelope.data as T;
}

export async function sendToBackground<K extends keyof BackgroundApi>(
  type: K,
  payload: BackgroundApi[K]['payload'],
): Promise<BackgroundApi[K]['result']> {
  return unwrap(await browser.runtime.sendMessage({ m0t: type, payload }));
}

export async function sendToTab<K extends keyof PageApi>(
  tabId: number,
  type: K,
  payload: PageApi[K]['payload'],
): Promise<PageApi[K]['result']> {
  let envelope: Envelope | undefined;
  try {
    envelope = await browser.tabs.sendMessage(tabId, { m0t: type, payload });
  } catch (error) {
    throw new AppError('no-page', 'M0 Toolkit non è attivo in questa scheda: ricarica la pagina.', error);
  }
  return unwrap(envelope);
}

export async function sendToActivePage<K extends keyof PageApi>(
  type: K,
  payload: PageApi[K]['payload'],
): Promise<PageApi[K]['result']> {
  const tab = await getActiveTab();
  if (tab?.id === undefined || !isM0Url(tab.url)) {
    throw new AppError('no-page', 'Apri Macchina Zero nella scheda attiva per usare questa funzione.');
  }
  return sendToTab(tab.id, type, payload);
}
