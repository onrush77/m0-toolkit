import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildExport } from '../../src/modules/exporter/exporter';
import { toRichText } from '../../src/modules/exporter/rich-text';
import { findComposer, insertIntoComposer, trackComposerFocus } from '../../src/services/macchinazero/composer';
import { onNativeBookmark, readMarkedStories } from '../../src/services/macchinazero/native-bookmarks';
import { markNewComments } from '../../src/services/macchinazero/new-comments';
import { extractThread, parseCount, parseSiteDate, readThread, readUsername } from '../../src/services/macchinazero/page';
import { resolveSelectors } from '../../src/services/macchinazero/selectors';
import { isM0Url, parseThreadUrl } from '../../src/services/macchinazero/urls';
import { parsePage, THREAD_URL, threadHtml } from '../fixtures/thread';

const sel = resolveSelectors();
const now = new Date('2026-12-23T10:00:00Z');
const thread = () => extractThread(parsePage(threadHtml()), THREAD_URL, sel)!;

describe('lettura della pagina', () => {
  it('riconosce solo URL di discussioni del sito', () => {
    expect(parseThreadUrl(`${THREAD_URL}?show=new#c1`)).toEqual({ id: '42', url: THREAD_URL });
    expect(parseThreadUrl('https://macchinazero.com/item/42/rss/x')).toBeNull();
    expect(parseThreadUrl('https://evil.com/item/42/x')).toBeNull();
    expect(isM0Url('https://macchinazero.com.evil.com/')).toBe(false);
  });
  it('legge i metadati', () => {
    expect(readThread(parsePage(threadHtml()), `${THREAD_URL}#c100`, sel)).toEqual({
      id: '42', title: 'Ciao <mondo>', url: THREAD_URL, category: '/ai', externalUrl: 'https://example.com/x',
      author: 'ada', publishedAt: '2026-12-22T14:54:00.000Z', commentCount: 3,
    });
    expect(parseSiteDate('ieri')).toBeUndefined();
  });
  it('ricostruisce la gerarchia dei commenti', () => {
    const { comments, partial } = thread();
    expect(comments.map((c) => [c.id, c.parentId, c.depth, c.author])).toEqual([
      ['100', null, 0, 'bob'], ['101', '100', 1, 'eve'], ['102', null, 0, 'ada'],
    ]);
    expect(partial).toBe(false);
    expect(extractThread(parsePage(threadHtml()), `${THREAD_URL}?show=new`, sel)!.partial).toBe(true);
  });
  it('accetta selettori personalizzati e ignora quelli non validi', () => {
    expect(resolveSelectors({ title: 'h1', body: '>>>' })).toMatchObject({ title: 'h1', body: '.body' });
  });
});

describe('export', () => {
  it('produce Markdown con citazioni, elenchi, codice e risposte annidate', () => {
    const { filename, content } = buildExport(thread(), { format: 'markdown', comments: true }, now);
    expect(filename).toBe('m0-42-ciao_mondo.md');
    expect(content).toContain('# Ciao \\<mondo>');
    expect(content).toContain('Prima riga  \nseconda **forte** e [@ada](https://macchinazero.com/u/ada)');
    expect(content).toContain('> citazione\n> su due righe');
    expect(content).toContain('- uno\n  - annidato\n- due');
    expect(content).toContain('````\nconst a = "```";\n````');
    expect(content).toMatch(/> \*\*eve\*\*.*\n>\n> Risposta x/);
    expect(content).not.toContain('alert');
  });
  it('produce HTML valido e senza codice eseguibile', () => {
    const { content } = buildExport(thread(), { format: 'html', comments: true }, now);
    const doc = parsePage(content);
    expect(doc.querySelector('h1')!.textContent).toBe('Ciao <mondo>');
    expect(doc.querySelector('#c100 #c101')).not.toBeNull();
    expect(doc.querySelector('#c100 #c102')).toBeNull();
    expect(doc.querySelectorAll('script, [href^="javascript"], svg')).toHaveLength(0);
  });
  it('produce JSON e può omettere i commenti', () => {
    const { content } = buildExport(thread(), { format: 'json', comments: false }, now);
    expect(JSON.parse(content)).toMatchObject({ format: 'm0-toolkit/thread', thread: { id: '42', author: 'ada', comments: [] } });
  });
  it('protegge i caratteri speciali del testo', () => {
    const el = document.createElement('div');
    el.textContent = '# no\n1. no\nsnake_case *x* <b>';
    expect(toRichText(el, 'https://macchinazero.com').markdown).toBe('\\# no  \n1\\. no  \nsnake_case \\*x\\* \\<b>');
  });
});

describe('preferiti del sito', () => {
  const story = (id: number, marked = false, tag = '') =>
    `<article class="story" id="i${id}"><a class="headline" href="https://altrove.it">T${id}</a><div class="meta"><a class="author"><span>ada</span></a>
    <a href="/item/${id}/t" title="22 Dec 2026, 14:54 UTC">ora</a>${tag && `<a class="tag" href="/s/${tag}">/${tag}</a>`}</div>
    <div class="save-share"><form><button type="button" class="bookmark${marked ? ' marked' : ''}"></button></form></div></article>`;
  const toggle = (id: number, on: boolean) => {
    const old = document.querySelector(`#i${id} .bookmark`)!;
    const next = old.cloneNode() as Element;
    next.classList.toggle('marked', on);
    old.replaceWith(next);
  };
  it('legge i segnalibri con URL della discussione e community', () => {
    document.body.innerHTML = story(1, true, 'linux') + story(2) + story(3, true);
    expect(readMarkedStories(document, sel).map((s) => [s.id, s.url, s.category])).toEqual([
      ['1', 'https://macchinazero.com/item/1/t', '/linux'], ['3', 'https://macchinazero.com/item/3/t', 'Home'],
    ]);
  });
  it('avvisa solo dopo la conferma del sito, una volta per cambio', async () => {
    document.body.innerHTML = story(1);
    const seen: [string, boolean][] = [];
    const stop = onNativeBookmark(document, sel, (t, marked) => seen.push([t.id, marked]));
    const click = () => document.querySelector<HTMLElement>('.bookmark')!.click();
    const settle = () => new Promise((done) => setTimeout(done));
    click();
    toggle(1, false);
    await settle();
    expect(seen).toEqual([]);
    toggle(1, true);
    await settle();
    click();
    toggle(1, false);
    await settle();
    expect(seen).toEqual([['1', true], ['1', false]]);
    stop();
    click();
    toggle(1, true);
    await settle();
    expect(seen).toHaveLength(2);
  });
});

describe('utente collegato', () => {
  it('si legge solo con l’accesso effettuato', () => {
    const header = (href: string, inner: string) => parsePage(`<header><a class="login" href="${href}">${inner}</a></header>`);
    expect(readUsername(header('/account', '<svg></svg><span>ada</span><b class="balance">9</b>'), sel)).toBe('ada');
    expect(readUsername(header('/login', 'Log in'), sel)).toBeUndefined();
  });
});

describe('nuovi commenti', () => {
  it('confronta il contatore con l’ultima visita e torna pulito', () => {
    const row = (id: number, n: string) =>
      `<article class="story"><a class="discussion" href="https://macchinazero.com/item/${id}/x" aria-label="${n} comments"><span>${n}</span></a></article>`;
    document.body.innerHTML = row(1, '1,010') + row(2, '5') + row(3, '7');
    const before = document.body.innerHTML;
    const visit = (id: string, commentCount?: number) => ({
      id, title: 't', url: `https://macchinazero.com/item/${id}/x`, category: '', firstVisitAt: 1, lastVisitAt: 1, visits: 1, read: true, commentCount,
    });
    markNewComments(document, sel, [visit('1', 1000), visit('2', 6), visit('3')]);
    const links = [...document.querySelectorAll('.discussion')];
    expect(links.map((l) => l.getAttribute('data-m0t-new'))).toEqual(['10', null, null]);
    expect(links[0]!.getAttribute('aria-label')).toBe('1,010 comments, 10 nuovi');
    markNewComments(document, sel, []);
    expect(document.body.innerHTML).toBe(before);
    expect(parseCount('No comments')).toBeUndefined();
  });
});

describe('editor della pagina', () => {
  const form = '<form data-composer class="stack composer"><textarea name="text"></textarea></form>';
  beforeEach(() => { document.body.innerHTML = form; });
  it('non trova l’editor di chi non ha fatto l’accesso', () => {
    document.body.innerHTML = '<div class="composer"><textarea disabled></textarea></div>';
    expect(findComposer(document, sel.composer)).toBeNull();
    expect(() => insertIntoComposer(document, sel.composer, 'x')).toThrow(/Nessun editor/);
  });
  it('inserisce al cursore senza togliere nulla e avvisa il sito', () => {
    const area = document.querySelector('textarea')!;
    const onInput = vi.fn();
    area.addEventListener('input', onInput);
    area.value = 'prima dopo';
    trackComposerFocus(document, () => sel.composer);
    area.focus();
    area.setSelectionRange(0, 5);
    insertIntoComposer(document, sel.composer, 'NUOVO');
    expect(area.value).toBe('prima\n\nNUOVO\n\n dopo');
    expect(onInput).toHaveBeenCalledOnce();
  });
  it('senza un focus precedente aggiunge in fondo', () => {
    const area = document.querySelector('textarea')!;
    area.value = 'bozza';
    area.setSelectionRange(0, 0);
    insertIntoComposer(document, sel.composer, 'NUOVO');
    expect(area.value).toBe('bozza\n\nNUOVO');
  });
  it('ignora le risposte chiuse', () => {
    document.body.innerHTML = `<details>${form}</details>`;
    expect(findComposer(document, sel.composer)).toBeNull();
  });
});
