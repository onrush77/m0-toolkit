import type { ThreadMeta } from '../../types/models';
import { readStory } from './page';
import type { Selectors } from './selectors';

const CONFIRM_TIMEOUT = 15_000;
const isMarked = (el: Element | null): boolean => el?.classList.contains('marked') ?? false;

/** Discussioni che la pagina mostra come già tra i preferiti del sito. */
export function readMarkedStories(doc: Document, sel: Selectors): ThreadMeta[] {
  return [...doc.querySelectorAll(sel.story)].flatMap((story) => {
    const thread = isMarked(story.querySelector(sel.bookmark)) ? readStory(story, doc, sel) : null;
    return thread ? [thread] : [];
  });
}

/**
 * Segue l'icona segnalibro del sito senza interferire: aspetta che sia il sito
 * a confermare, sostituendo il pulsante, e solo allora avvisa.
 */
export function onNativeBookmark(
  doc: Document,
  sel: Selectors,
  callback: (thread: ThreadMeta, marked: boolean) => void,
): () => void {
  const pending = new Map<Element, () => void>();
  const onClick = (event: Event) => {
    const button = event.target instanceof Element ? event.target.closest(sel.bookmark) : null;
    const story = button?.closest(sel.story);
    // Da ospiti l'icona è un link al login; sui commenti è un altro tipo di preferito.
    if (!button || !story || button.localName !== 'button' || pending.has(story)) return;
    const before = isMarked(button);
    const thread = readStory(story, doc, sel);
    if (!thread) return;
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      pending.delete(story);
    };
    const observer = new MutationObserver(() => {
      const current = story.querySelector(sel.bookmark);
      if (!current || isMarked(current) === before) return;
      stop();
      callback(thread, !before);
    });
    observer.observe(story, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    const timer = setTimeout(stop, CONFIRM_TIMEOUT);
    pending.set(story, stop);
  };
  doc.addEventListener('click', onClick, true);
  return () => {
    doc.removeEventListener('click', onClick, true);
    for (const stop of [...pending.values()]) stop();
  };
}
