interface SelectorSpec {
  selector: string;
  label: string;
  /** Falso se il selettore non è stato ancora controllato sul sito reale. */
  verified: boolean;
}

/**
 * Unica fonte dei selettori del sito. Quelli con verified:true sono stati
 * letti nelle pagine reali del 22 dicembre 2026, da ospite e con l'accesso.
 * Tutti sono sostituibili dalle impostazioni.
 */
export const SELECTORS = {
  story: { selector: 'article.story', label: 'Storia in un elenco', verified: true },
  headline: { selector: '.headline', label: 'Titolo in un elenco', verified: true },
  storyTag: { selector: '.meta a.tag[href^="/s/"]', label: 'Community di una storia in un elenco', verified: true },
  bookmark: { selector: '.bookmark', label: 'Segnalibro del sito', verified: true },
  discussion: { selector: 'a.discussion', label: 'Numero di commenti in un elenco', verified: true },
  commentCount: { selector: '#comments h2', label: 'Numero di commenti nella discussione', verified: true },
  username: { selector: 'header a.login[href="/account"] > span', label: 'Utente collegato', verified: true },
  title: { selector: '.lead .story .headline', label: 'Titolo della discussione', verified: true },
  source: { selector: '.lead .story a.story-source', label: 'Link esterno della storia', verified: true },
  storyMeta: { selector: '.lead .story .meta', label: 'Riga autore e data', verified: true },
  storyBody: { selector: '.lead > .body', label: 'Testo della storia', verified: true },
  community: { selector: 'header .tabs > a[href^="/s/"]', label: 'Community corrente', verified: true },
  comments: { selector: '[data-discussion] .comment', label: 'Commenti', verified: true },
  commentRow: { selector: ':scope > .comment-row', label: 'Riga del commento', verified: true },
  author: { selector: 'a.author > span:not(.mod-badge), .author.deleted', label: 'Autore', verified: true },
  storyTime: { selector: 'a[href^="/item/"][title]', label: 'Data della storia', verified: true },
  commentTime: { selector: 'a.comment-time', label: 'Data del commento', verified: true },
  body: { selector: '.body', label: 'Testo del commento', verified: true },
  parentLink: { selector: 'a.parent-link', label: 'Link al commento padre', verified: true },
  moreReplies: { selector: '.more-replies, .pager a', label: 'Altre risposte non mostrate', verified: true },
  composer: {
    selector: 'form textarea[name="text"]',
    label: 'Editor di storie e commenti (dopo il login)',
    verified: true,
  },
} satisfies Record<string, SelectorSpec>;

export type SelectorKey = keyof typeof SELECTORS;
export type Selectors = Record<SelectorKey, string>;
export const SELECTOR_KEYS = Object.keys(SELECTORS) as SelectorKey[];

export function isValidSelector(selector: string): boolean {
  if (!selector.trim()) return false;
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
}

/** Applica le sostituzioni dell'utente, scartando quelle non valide. */
export function resolveSelectors(overrides: Record<string, string> = {}): Selectors {
  return Object.fromEntries(
    SELECTOR_KEYS.map((key) => {
      const custom = overrides[key];
      return [key, custom && isValidSelector(custom) ? custom : SELECTORS[key].selector];
    }),
  ) as Selectors;
}
