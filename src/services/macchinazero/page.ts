import type { ThreadComment, ThreadExport, ThreadMeta } from '../../types/models';
import { toRichText } from '../../modules/exporter/rich-text';
import type { SelectorKey, Selectors } from './selectors';
import { SELECTOR_KEYS } from './selectors';
import { M0_ORIGIN, parseThreadUrl } from './urls';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Converte le date del sito ("22 Dec 2026, 14:54 UTC") in ISO 8601. */
export function parseSiteDate(text: string | null | undefined): string | undefined {
  const m = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}), (\d{2}):(\d{2}) UTC$/.exec(text?.trim() ?? '');
  const month = m ? MONTHS.indexOf(m[2]!.toLowerCase()) : -1;
  if (!m || month < 0) return undefined;
  return new Date(Date.UTC(+m[3]!, month, +m[1]!, +m[4]!, +m[5]!)).toISOString();
}

const textOf = (el: Element | null | undefined): string | undefined => el?.textContent?.trim() || undefined;

/** "107 comments", "1,204" → numero; undefined se non c'è. */
export function parseCount(text: string | null | undefined): number | undefined {
  const digits = /^\s*(\d[\d.,]*)/.exec(text ?? '')?.[1]?.replace(/\D/g, '');
  return digits ? Number(digits) : undefined;
}

const slugOf = (el: Element | null): string | undefined => el?.getAttribute('href')?.match(/^\/s\/([^/?#]+)/)?.[1];
const categoryOf = (slug: string | undefined): string => (slug ? `/${slug}`.slice(0, 40) : 'Home');

/** Nome dell'utente collegato, se c'è. Serve solo per il confronto con l'autore. */
export const readUsername = (doc: Document, sel: Selectors): string | undefined => textOf(doc.querySelector(sel.username));

/** Legge una storia da qualsiasi elenco, oppure quella in testa alla discussione. */
export function readStory(story: Element, doc: Document, sel: Selectors): ThreadMeta | null {
  const time = story.querySelector(sel.storyTime);
  // Il titolo può portare a un articolo esterno: l'URL giusto è quello della data.
  const link = parseThreadUrl(new URL(time?.getAttribute('href') ?? '', M0_ORIGIN).href);
  const title = textOf(story.querySelector(sel.headline));
  if (!link || !title) return null;
  return {
    ...link,
    title: title.slice(0, 500),
    category: categoryOf(slugOf(story.querySelector(sel.storyTag)) ?? slugOf(doc.querySelector(sel.community))),
    author: textOf(story.querySelector(sel.author)),
    publishedAt: parseSiteDate(time?.getAttribute('title')),
    commentCount: parseCount(story.querySelector(sel.discussion)?.textContent),
  };
}

export function readThread(doc: Document, pageUrl: string, sel: Selectors): ThreadMeta | null {
  const fromUrl = parseThreadUrl(pageUrl);
  if (!fromUrl) return null;
  const title = textOf(doc.querySelector(sel.title)) ?? doc.title.replace(/ · Macchina Zero$/, '').trim();
  if (!title) return null;
  const canonical = parseThreadUrl(doc.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href ?? '');
  const meta = doc.querySelector(sel.storyMeta);
  const source = doc.querySelector(sel.source)?.getAttribute('href');
  return {
    id: fromUrl.id,
    title: title.slice(0, 500),
    url: canonical?.id === fromUrl.id ? canonical.url : fromUrl.url,
    category: categoryOf(slugOf(doc.querySelector(sel.community))),
    externalUrl: source && /^https?:\/\//.test(source) ? source : undefined,
    author: textOf(meta?.querySelector(sel.author)),
    publishedAt: parseSiteDate(meta?.querySelector(sel.storyTime)?.getAttribute('title')),
    commentCount: parseCount(doc.querySelector(sel.commentCount)?.textContent),
  };
}

const commentId = (el: Element): string => el.id.replace(/^c/, '');

/** Legge solo ciò che è già nella pagina: nessuna richiesta di rete. */
export function extractThread(doc: Document, pageUrl: string, sel: Selectors): ThreadExport | null {
  const thread = readThread(doc, pageUrl, sel);
  if (!thread) return null;
  const nodes = [...doc.querySelectorAll(sel.comments)];
  const known = new Map<Element, ThreadComment>();
  const comments = nodes.map((node): ThreadComment => {
    const row = node.querySelector(sel.commentRow) ?? node;
    const parentNode = node.parentElement?.closest('.comment');
    const parent = parentNode ? known.get(parentNode) : undefined;
    // Nella vista "Newest" l'elenco è piatto: resta il link al padre.
    const linked = row.querySelector(sel.parentLink)?.getAttribute('href')?.match(/#c(\d+)$/)?.[1];
    const comment: ThreadComment = {
      id: commentId(node),
      parentId: parent?.id ?? linked ?? null,
      depth: parent ? parent.depth + 1 : 0,
      author: textOf(row.querySelector(sel.author)),
      publishedAt: parseSiteDate(row.querySelector(sel.commentTime)?.getAttribute('title')),
      url: `${thread.url}#${node.id}`,
      ...toRichText(row.querySelector(sel.body), M0_ORIGIN),
    };
    known.set(node, comment);
    return comment;
  });
  const params = new URL(pageUrl).searchParams;
  return {
    ...thread,
    body: toRichText(doc.querySelector(sel.storyBody), M0_ORIGIN),
    comments,
    partial: params.has('show') || params.has('since') || !!doc.querySelector(`main :is(${sel.moreReplies})`),
  };
}

export type SelectorReport = { key: SelectorKey; count: number }[];

export function checkSelectors(doc: Document, sel: Selectors): SelectorReport {
  const row = doc.querySelector(sel.comments);
  return SELECTOR_KEYS.map((key) => ({
    key,
    count: key === 'commentRow' ? (row?.querySelector(sel.commentRow) ? 1 : 0) : doc.querySelectorAll(sel[key]).length,
  }));
}
