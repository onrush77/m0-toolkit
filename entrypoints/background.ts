import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { isCommand } from '../src/modules/navigation/commands';
import { requestView, type View } from '../src/modules/navigation/view';
import { openSidebar, openToolkitTab } from '../src/services/browser/api';
import { handleMessages, sendToTab } from '../src/services/browser/messages';
import { isM0Url } from '../src/services/macchinazero/urls';
import { ensureReady } from '../src/services/storage/migrations';
import { reportError } from '../src/utils/errors';

/** openSidebar per prima e senza await: il gesto dell'utente scade subito. */
function openToolkit(view: View, windowId: number | undefined): Promise<void> {
  const opened = openSidebar(windowId).catch(openToolkitTab);
  return Promise.all([opened, requestView(view)]).then(() => undefined);
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => void ensureReady().catch(reportError));

  browser.commands.onCommand.addListener((name, tab) => {
    if (!isCommand(name)) return;
    const onSite = tab?.id !== undefined && isM0Url(tab.url);
    if (name === 'open-toolkit') void openToolkit('dashboard', tab?.windowId).catch(reportError);
    else if (onSite) void sendToTab(tab.id!, 'page/command', { command: name }).catch(reportError);
    // Fuori dal sito la ricerca resta utile, salva ed esporta no.
    else if (name === 'quick-search') void openToolkit('search', tab?.windowId).catch(reportError);
  });

  handleMessages({
    'toolkit/open': ({ view }, sender) => openToolkit(view, sender.windowId) as Promise<undefined>,
  });
});
