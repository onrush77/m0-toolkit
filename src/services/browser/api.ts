import { browser } from 'wxt/browser';
import { AppError } from '../../utils/errors';
import { M0_MATCH, isM0Url } from '../macchinazero/urls';

/**
 * Adapter Chrome/Firefox. `browser` di WXT risolve già chrome.* o browser.*;
 * qui restano solo le differenze vere, scelte per capacità e non per nome.
 */
interface SidebarAction {
  open(): Promise<void>;
}
interface FirefoxCommands {
  update(detail: { name: string; shortcut: string }): Promise<void>;
  reset(name: string): Promise<void>;
}

const sidebarAction = (): SidebarAction | undefined =>
  (browser as unknown as { sidebarAction?: SidebarAction }).sidebarAction;
const editableCommands = (): FirefoxCommands | undefined => {
  const commands = browser.commands as unknown as Partial<FirefoxCommands> | undefined;
  return commands?.update && commands.reset ? (commands as FirefoxCommands) : undefined;
};

export const canEditShortcuts = (): boolean => editableCommands() !== undefined;

/**
 * Apre la sidebar. Va chiamata in modo sincrono dentro un gesto dell'utente:
 * un await prima di questa riga fa rifiutare l'apertura a entrambi i browser.
 */
export function openSidebar(windowId: number | undefined): Promise<void> {
  const firefox = sidebarAction();
  if (firefox) return firefox.open();
  if (browser.sidePanel?.open && windowId !== undefined) return browser.sidePanel.open({ windowId });
  return Promise.reject(new AppError('unsupported', 'Questo browser non supporta la sidebar.'));
}

/** Ripiego quando manca il gesto (pulsante in pagina su Firefox). */
export async function openToolkitTab(): Promise<void> {
  await browser.tabs.create({ url: browser.runtime.getURL('/sidepanel.html') });
}

export async function getActiveTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export async function openUrl(url: string): Promise<void> {
  await browser.tabs.create({ url });
}

export async function openThread(url: string): Promise<void> {
  const tab = await getActiveTab();
  if (tab?.id !== undefined && isM0Url(tab.url)) await browser.tabs.update(tab.id, { url });
  else await openUrl(url);
}

export const hasSiteAccess = (): Promise<boolean> => browser.permissions.contains({ origins: [M0_MATCH] });
/** Su Firefox l'accesso al sito è revocabile: va richiesto da un clic. */
export const requestSiteAccess = (): Promise<boolean> => browser.permissions.request({ origins: [M0_MATCH] });

export interface Shortcut {
  name: string;
  shortcut: string;
}
export async function getShortcuts(): Promise<Shortcut[]> {
  const all = await browser.commands.getAll();
  return all.map((c) => ({ name: c.name ?? '', shortcut: c.shortcut ?? '' }));
}
export async function setShortcut(name: string, shortcut: string): Promise<void> {
  const commands = editableCommands();
  if (!commands) throw new AppError('unsupported', 'Le scorciatoie si modificano dalle impostazioni del browser.');
  await commands.update({ name, shortcut });
}
export async function resetShortcut(name: string): Promise<void> {
  await editableCommands()?.reset(name);
}
export const openShortcutSettings = (): Promise<void> => openUrl('chrome://extensions/shortcuts');

/** Notifica quando cambia la scheda attiva o finisce un caricamento. */
export function onActiveTabChange(callback: () => void): () => void {
  const updated = (_id: number, change: { status?: string }) => {
    if (change.status === 'complete') callback();
  };
  browser.tabs.onActivated.addListener(callback);
  browser.tabs.onUpdated.addListener(updated);
  return () => {
    browser.tabs.onActivated.removeListener(callback);
    browser.tabs.onUpdated.removeListener(updated);
  };
}

export const isIncognito = (): boolean => browser.extension?.inIncognitoContext ?? false;
export const extensionVersion = (): string => browser.runtime.getManifest().version;
