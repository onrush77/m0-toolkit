import { describe, expect, it } from 'vitest';
import { applyMarkdown } from '../../src/modules/markdown/edit';
import { renderMarkdown, usesStoryOnlySyntax } from '../../src/modules/markdown/render';

const comment = (s: string) => renderMarkdown(s, 'comment');
const story = (s: string) => renderMarkdown(s, 'story');

describe('anteprima', () => {
  it.each([
    ['*a* _b_ **c** ***d***', '<p><em>a</em> <em>b</em> <strong>c</strong> <strong><em>d</em></strong></p>'],
    ['**a *b* c**', '<p><strong>a <em>b</em> c</strong></p>'],
    ['snake_case_name e 2 * 3 * 4', '<p>snake_case_name e 2 * 3 * 4</p>'],
    ['\\* item', '<p>* item</p>'],
    ['`a *b* <c>`', '<p><code>a *b* &lt;c&gt;</code></p>'],
    ['**aperto', '<p>**aperto</p>'],
    ['uno\ndue', '<p>uno\ndue</p>'],
    ['> a\n> b', '<q>a\nb</q>'],
    ['- a\n  - b\n- c', '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>'],
    ['- a\n - b', '<ul><li>a<ul><li>b</li></ul></li></ul>'],
    ['```js\n**x**\n```\nfine', '<pre><code>**x**</code></pre><p>fine</p>'],
    ['    codice', '<pre><code>codice</code></pre>'],
  ])('%j', (source, html) => expect(comment(source)).toBe(html));

  it('titoli, numeri e divisori solo nelle storie', () => {
    const source = '## T\n1. a\n2. b\n---';
    expect(story(source)).toBe('<h2>T</h2><ol start="1"><li>a</li><li>b</li></ol><hr>');
    expect(comment(source)).toBe('<p>## T\n1. a\n2. b\n---</p>');
    expect(usesStoryOnlySyntax(source)).toBe(true);
    expect(usesStoryOnlySyntax('```\n## x\n```')).toBe(false);
  });
  it('crea link solo http(s) e fa sempre l’escape', () => {
    expect(comment('[x](https://a.it/b_(c))')).toContain('href="https://a.it/b_(c)"');
    expect(comment('vedi https://a.it/x.')).toMatch(/>https:\/\/a\.it\/x<\/a>\.<\/p>$/);
    expect(comment('[x](javascript:alert(1))')).not.toContain('<a');
    expect(comment('<img src=x onerror=1>')).toBe('<p>&lt;img src=x onerror=1&gt;</p>');
    expect(comment('[x](https://a.it/"onclick="b)')).not.toContain('"onclick');
  });
  it('regge input lunghi e patologici', () => {
    const started = performance.now();
    comment('*a '.repeat(1300) + '`'.repeat(100));
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe('barra degli strumenti', () => {
  const sel = (text: string, start = 0, end = text.length) => ({ text, start, end });
  it('aggiunge e toglie il grassetto', () => {
    const on = applyMarkdown(sel('ciao'), 'bold');
    expect(on).toEqual({ text: '**ciao**', start: 2, end: 6 });
    expect(applyMarkdown(on, 'bold')).toEqual({ text: 'ciao', start: 0, end: 4 });
  });
  it('aggiunge il corsivo dentro il grassetto', () => {
    expect(applyMarkdown(sel('**ciao**', 2, 6), 'italic').text).toBe('***ciao***');
  });
  it('lavora sulle righe selezionate', () => {
    expect(applyMarkdown(sel('a\nb'), 'numbers').text).toBe('1. a\n2. b');
    expect(applyMarkdown(sel('- a\n- b'), 'bullets').text).toBe('a\nb');
    expect(applyMarkdown(sel('x\na', 2, 2), 'heading').text).toBe('x\n## a');
    expect(applyMarkdown(sel('a'), 'quote').text).toBe('> a');
  });
  it('crea link e blocchi di codice', () => {
    expect(applyMarkdown(sel('sito'), 'link')).toEqual({ text: '[sito](https://)', start: 7, end: 15 });
    expect(applyMarkdown(sel('https://a.it'), 'link')).toEqual({ text: '[testo](https://a.it)', start: 1, end: 6 });
    expect(applyMarkdown(sel('a x', 2, 3), 'codeblock').text).toBe('a \n```\nx\n```');
  });
});
