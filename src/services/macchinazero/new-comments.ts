import type { Visit } from '../../types/models';
import { newLabel } from '../../utils/text';
import { parseCount } from './page';
import type { Selectors } from './selectors';
import { parseThreadUrl } from './urls';

const ATTRIBUTE = 'data-m0t-new';
const labels = new WeakMap<Element, string>();

/**
 * Segna negli elenchi i commenti arrivati dopo l'ultima visita. Confronta solo
 * numeri già nella pagina; il testo lo disegna page.css a partire dall'attributo.
 */
export function markNewComments(doc: Document, sel: Selectors, visits: Visit[]): void {
  const seen = new Map(visits.map((v) => [v.id, v.commentCount]));
  for (const link of doc.querySelectorAll<HTMLAnchorElement>(`${sel.story} ${sel.discussion}`)) {
    const before = seen.get(parseThreadUrl(link.href)?.id ?? '');
    const now = parseCount(link.textContent);
    const fresh = before !== undefined && now !== undefined ? now - before : 0;
    const label = labels.get(link) ?? link.getAttribute('aria-label') ?? '';
    labels.set(link, label);
    if (fresh > 0) {
      link.setAttribute(ATTRIBUTE, String(fresh));
      link.setAttribute('aria-label', `${label}, ${newLabel(fresh)}`);
    } else if (link.hasAttribute(ATTRIBUTE)) {
      link.removeAttribute(ATTRIBUTE);
      link.setAttribute('aria-label', label);
    }
  }
}
