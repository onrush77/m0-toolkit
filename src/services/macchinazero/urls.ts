export const M0_ORIGIN = 'https://macchinazero.com';
export const M0_MATCH = `${M0_ORIGIN}/*`;
/** Forma canonica verificata: /item/<id>/<slug>. */
export const THREAD_URL = /^https:\/\/macchinazero\.com\/item\/(\d{1,19})(?:\/([a-z0-9_]*))?$/;

export function isM0Url(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return new URL(url).origin === M0_ORIGIN;
  } catch {
    return false;
  }
}

/** Riconosce l'URL di una discussione ignorando query e frammento. */
export function parseThreadUrl(url: string): { id: string; url: string } | null {
  try {
    const { origin, pathname } = new URL(url);
    const clean = origin + pathname.replace(/\/$/, '');
    const match = THREAD_URL.exec(clean);
    return match ? { id: match[1]!, url: clean } : null;
  } catch {
    return null;
  }
}
