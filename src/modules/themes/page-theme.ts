import type { Settings } from '../../types/models';
import { parseThreadUrl } from '../../services/macchinazero/urls';
import { accentVariants } from './accent';

/** Tema scelto con il selettore del sito (stessa logica del suo script). */
function siteTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Archivio del sito bloccato: vale la preferenza di sistema.
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Applica le preferenze come attributi e variabili su <html>. Le regole stanno
 * in page.css; tolti gli attributi, la pagina torna identica all'originale.
 */
export function applyPageTheme(settings: Settings, root = document.documentElement): void {
  const flag = (name: string, on: boolean) => root.toggleAttribute(`data-m0t-${name}`, on);
  const variable = (name: string, value: string | null) =>
    value === null ? root.style.removeProperty(name) : root.style.setProperty(name, value);

  const theme = settings.theme === 'site' ? siteTheme() : settings.theme;
  if (settings.theme !== 'site' || root.hasAttribute('data-m0t-theme')) {
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
  }
  flag('theme', settings.theme !== 'site');

  const accent = settings.accent ? accentVariants(settings.accent) : null;
  flag('accent', accent !== null);
  variable('--m0t-accent-light', accent?.light ?? null);
  variable('--m0t-accent-dark', accent?.dark ?? null);

  flag('scale', settings.textScale !== 1);
  variable('--m0t-scale', settings.textScale !== 1 ? String(settings.textScale) : null);

  flag('reduce', settings.reduce);
  // Il focus nasconde la navigazione: ha senso solo dentro una discussione.
  flag('focus', settings.focus && parseThreadUrl(location.href) !== null);
}
