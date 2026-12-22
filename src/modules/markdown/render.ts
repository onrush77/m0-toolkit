import { escapeHtml } from '../../utils/text';

/**
 * Anteprima del dialetto Markdown di Macchina Zero, secondo le regole in
 * https://macchinazero.com/about#formatting. Gli a capo restano a capo;
 * titoli, elenchi numerati e divisori valgono solo nelle storie.
 */
export type PostKind = 'comment' | 'story';
export const LIMITS: Record<PostKind, number> = { comment: 4000, story: 100_000 };

const PUNCTUATION = /[!-/:-@[-`{-~]/;
const WORD = /[\p{L}\p{N}]/u;
const LINK = /^\[((?:\\.|[^\]\\\n])+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/;
const AUTOLINK = /^https?:\/\/[^\s<>"]+/;

const anchor = (href: string, label: string) =>
  `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;

function findClosing(text: string, from: number, mark: string): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if (text[i] === '`') {
      const run = /^`+/.exec(text.slice(i))![0];
      const end = text.indexOf(run, i + run.length);
      if (end > 0) i = end + run.length - 1;
      continue;
    }
    if (!text.startsWith(mark, i) || /\s/.test(text[i - 1] ?? ' ') || i === from) continue;
    // Un singolo * non chiude dentro **, e _ non chiude in mezzo a una parola.
    if (mark.length === 1 && (text[i + 1] === mark || text[i - 1] === mark)) {
      while (text[i + 1] === mark) i++;
      continue;
    }
    if (mark === '_' && WORD.test(text[i + 1] ?? '')) continue;
    return i;
  }
  return -1;
}

export function renderInline(text: string, links = true): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const char = text[i]!;
    const rest = text.slice(i);
    if (char === '\\' && PUNCTUATION.test(text[i + 1] ?? '')) {
      out += escapeHtml(text[i + 1]!);
      i += 2;
      continue;
    }
    if (char === '`') {
      const run = /^`+/.exec(rest)![0];
      const end = text.indexOf(run, i + run.length);
      if (end > 0) {
        out += `<code>${escapeHtml(text.slice(i + run.length, end))}</code>`;
        i = end + run.length;
      } else {
        out += run;
        i += run.length;
      }
      continue;
    }
    if (links && char === '[') {
      const match = LINK.exec(rest);
      if (match) {
        out += anchor(match[2]!, renderInline(match[1]!, false));
        i += match[0].length;
        continue;
      }
    }
    if (links && char === 'h' && !WORD.test(text[i - 1] ?? '')) {
      const url = AUTOLINK.exec(rest)?.[0].replace(/[.,;:!?)\]'*_]+$/, '');
      if (url && url.length > 8) {
        out += anchor(url, escapeHtml(url));
        i += url.length;
        continue;
      }
    }
    if ((char === '*' || char === '_') && !(char === '_' && WORD.test(text[i - 1] ?? ''))) {
      const marks = char === '*' ? ['***', '**', '*'] : ['_'];
      const mark = marks.find((m) => rest.startsWith(m) && /\S/.test(text[i + m.length] ?? ' '));
      const end = mark ? findClosing(text, i + mark.length, mark) : -1;
      if (mark && end > 0) {
        const inner = renderInline(text.slice(i + mark.length, end), links);
        out +=
          mark === '***' ? `<strong><em>${inner}</em></strong>` : mark === '**' ? `<strong>${inner}</strong>` : `<em>${inner}</em>`;
        i = end + mark.length;
        continue;
      }
      const run = /^(\*+|_+)/.exec(rest)![0];
      out += run;
      i += run.length;
      continue;
    }
    out += escapeHtml(char);
    i++;
  }
  return out;
}

const FENCE = /^```\s*([\w+#.-]*)\s*$/;
const BULLET = /^( {0,3})[*+-] +(.*)$/;
const NUMBERED = /^\d{1,9}\. +(.*)$/;
const HEADING = /^(#{2,3}) +(.+)$/;

function renderBullets(lines: string[]): string {
  let html = '';
  let nested = false;
  lines.forEach((line, i) => {
    const [, indent = '', text = ''] = BULLET.exec(line)!;
    const deeper = indent.length > 0 && i > 0;
    if (deeper && !nested) html += '<ul>';
    else if (!deeper && nested) html += '</li></ul></li>';
    else if (i > 0) html += '</li>';
    nested = deeper;
    html += `<li>${renderInline(text)}`;
  });
  return `<ul>${html}${nested ? '</li></ul>' : ''}</li></ul>`;
}

export function renderMarkdown(source: string, kind: PostKind): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const story = kind === 'story';
  const out: string[] = [];
  let text: string[] = [];
  let i = 0;

  const flush = () => {
    const joined = text.join('\n').replace(/^\n+|\n+$/g, '');
    if (joined) out.push(`<p>${renderInline(joined)}</p>`);
    text = [];
  };
  const takeWhile = (test: (line: string) => boolean): string[] => {
    const from = i;
    while (i < lines.length && test(lines[i]!)) i++;
    return lines.slice(from, i);
  };
  const push = (html: string) => {
    flush();
    out.push(html);
  };

  while (i < lines.length) {
    const line = lines[i]!;
    if (FENCE.test(line)) {
      i++;
      const code = takeWhile((l) => !/^```\s*$/.test(l));
      i++;
      push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
    } else if (/^( {4}|\t)\s*\S/.test(line)) {
      const code = takeWhile((l) => /^( {4}|\t)/.test(l));
      push(`<pre><code>${escapeHtml(code.map((l) => l.replace(/^( {4}|\t)/, '')).join('\n'))}</code></pre>`);
    } else if (line.startsWith('>')) {
      const quote = takeWhile((l) => l.startsWith('>'));
      push(`<q>${renderInline(quote.map((l) => l.replace(/^> ?/, '')).join('\n'))}</q>`);
    } else if (BULLET.test(line)) {
      push(renderBullets(takeWhile((l) => BULLET.test(l))));
    } else if (story && NUMBERED.test(line)) {
      const items = takeWhile((l) => NUMBERED.test(l));
      const start = parseInt(line, 10);
      push(`<ol start="${start}">${items.map((l) => `<li>${renderInline(NUMBERED.exec(l)![1]!)}</li>`).join('')}</ol>`);
    } else if (story && /^---\s*$/.test(line)) {
      i++;
      push('<hr>');
    } else if (story && HEADING.test(line)) {
      const [, marks = '##', title = ''] = HEADING.exec(line)!;
      i++;
      push(`<h${marks.length}>${renderInline(title)}</h${marks.length}>`);
    } else {
      text.push(line);
      i++;
    }
  }
  flush();
  return out.join('');
}

/** Sintassi presente nel testo che i commenti del sito non interpretano. */
export const usesStoryOnlySyntax = (source: string): boolean =>
  source.replace(/^```[\s\S]*?^```/gm, '').split('\n').some((l) => NUMBERED.test(l) || HEADING.test(l) || /^---\s*$/.test(l));
