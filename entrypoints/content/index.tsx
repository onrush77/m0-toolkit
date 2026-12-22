import { createRoot } from 'react-dom/client';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { getSettings } from '../../src/services/storage/repository';
import { trackComposerFocus } from '../../src/services/macchinazero/composer';
import { resolveSelectors } from '../../src/services/macchinazero/selectors';
import css from '../../src/styles/ui.css?inline';
import { DEFAULT_SETTINGS } from '../../src/types/models';
import { reportError } from '../../src/utils/errors';
import { InPageApp } from './InPage';
import { noteListedStories } from './note-stories';
import { trackCurrentThread } from './track-visit';

// Dentro uno shadow root @property non vale: serve il valore iniziale esplicito.
const SHADOW_FIXES = '*,::before,::after{--tw-border-style:solid;--tw-translate-x:0;--tw-translate-y:0}';

function mountShadow(): HTMLElement {
  const host = document.createElement('m0-toolkit');
  const shadow = host.attachShadow({ mode: 'open' });
  // La CSP del sito vieta gli stili inline: i fogli costruiti non ne sono soggetti.
  const styles = SHADOW_FIXES + css;
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(styles);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    // Firefox non li accetta dai content script, ma esenta il loro <style>.
    const style = document.createElement('style');
    style.textContent = styles;
    shadow.append(style);
  }
  const root = document.createElement('div');
  shadow.append(root);
  document.documentElement.append(host);
  return root;
}

export default defineContentScript({
  matches: ['https://macchinazero.com/*'],
  runAt: 'document_idle',
  async main() {
    const settings = await getSettings().catch((error: unknown) => {
      reportError(error);
      return DEFAULT_SETTINGS;
    });
    const selectors = resolveSelectors(settings.selectors);
    trackComposerFocus(document, () => selectors.composer);
    trackCurrentThread(selectors, settings);
    noteListedStories(document, selectors).catch(reportError);
    createRoot(mountShadow()).render(<InPageApp selectors={selectors} />);
  },
});
