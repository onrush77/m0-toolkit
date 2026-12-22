import { AppError } from '../../utils/errors';

export interface ComposerInfo {
  /** Descrizione dell'editor per la richiesta di conferma. */
  label: string;
  hasText: boolean;
}

let lastFocused: HTMLTextAreaElement | null = null;

/** Ricorda l'ultimo editor usato: il clic nella sidebar toglie il focus alla pagina. */
export function trackComposerFocus(doc: Document, selector: () => string): void {
  doc.addEventListener('focusin', (event) => {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement && target.matches(selector())) lastFocused = target;
  });
}

function isUsable(el: HTMLTextAreaElement): boolean {
  if (!el.isConnected || el.disabled || el.readOnly) return false;
  const disclosure = el.closest('details');
  return !el.closest('[hidden]') && (!disclosure || disclosure.open);
}

export function findComposer(doc: Document, selector: string): HTMLTextAreaElement | null {
  if (lastFocused?.matches(selector) && isUsable(lastFocused)) return lastFocused;
  const all = [...doc.querySelectorAll<HTMLTextAreaElement>(selector)];
  return all.find((el) => el instanceof HTMLTextAreaElement && isUsable(el)) ?? null;
}

export function describeComposer(el: HTMLTextAreaElement): ComposerInfo {
  const replyTo = el.closest('.comment')?.querySelector('a.author > span')?.textContent?.trim();
  const isStory = el.closest('.story-form') !== null;
  return {
    label: replyTo ? `la risposta a ${replyTo}` : isStory ? 'la storia' : 'l’editor della pagina',
    hasText: el.value.trim().length > 0,
  };
}

/** Aggiunge il testo al cursore. Il contenuto esistente non viene mai rimosso. */
export function insertIntoComposer(doc: Document, selector: string, text: string): ComposerInfo {
  const el = findComposer(doc, selector);
  if (!el) {
    throw new AppError('no-composer', 'Nessun editor aperto in questa pagina. Accedi e apri un commento o una storia.');
  }
  const info = describeComposer(el);
  // Senza un focus precedente il cursore è a 0: meglio aggiungere in fondo.
  const at = el === lastFocused ? el.selectionEnd : el.value.length;
  const before = el.value.slice(0, at);
  const after = el.value.slice(at);
  const lead = before && !before.endsWith('\n') ? '\n\n' : '';
  const trail = after && !after.startsWith('\n') ? '\n\n' : '';
  el.setRangeText(lead + text + trail, at, at, 'end');
  // Il sito ricalcola prezzo e bozza sull'evento input.
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
  return info;
}
