import { defineContentScript } from 'wxt/utils/define-content-script';
import { applyPageTheme } from '../src/modules/themes/page-theme';
import { storage } from '../src/services/storage/adapter';
import { KEYS } from '../src/services/storage/keys';
import { getSettings, updateSettings } from '../src/services/storage/repository';
import '../src/styles/page.css';
import type { Settings } from '../src/types/models';
import { reportError } from '../src/utils/errors';

/** Leggero e a document_start, per ridurre il lampo del tema originale. */
export default defineContentScript({
  matches: ['https://macchinazero.com/*'],
  runAt: 'document_start',
  main() {
    let settings: Settings | null = null;
    const load = () =>
      getSettings().then((next) => {
        settings = next;
        applyPageTheme(next);
      }, reportError);
    void load();
    storage.subscribe((keys) => {
      if (keys.includes(KEYS.settings)) void load();
    });
    // Lo script del sito può riscrivere il tema (cambio di sistema, bfcache).
    new MutationObserver(() => {
      if (settings && settings.theme !== 'site') applyPageTheme(settings);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // Il selettore del sito ha l'ultima parola: sceglierlo toglie la forzatura.
    document.addEventListener(
      'click',
      (event) => {
        const picked = event.target instanceof Element && event.target.closest('.theme-picker button[value]');
        if (!picked || !settings || settings.theme === 'site') return;
        settings = { ...settings, theme: 'site' };
        document.documentElement.removeAttribute('data-m0t-theme');
        updateSettings({ theme: 'site' }).catch(reportError);
      },
      true,
    );
  },
});
