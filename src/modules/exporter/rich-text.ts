import type { RichText } from '../../types/models';
import { escapeHtml } from '../../utils/text';

/** Tag ammessi nell'HTML esportato. Gli altri vengono sostituiti dal contenuto. */
const ALLOWED = new Set([
  'a', 'b', 'blockquote', 'br', 'code', 'del', 'em', 'h2', 'h3', 'h4', 'hr', 'i', 'li', 'ol', 'p', 'pre', 'q', 's', 'strong', 'ul',
]);
const DROPPED = new Set(['script', 'style', 'svg', 'button', 'form', 'template', 'iframe']);

function safeHref(el: Element, origin: string): string | null {
  try {
    const url = new URL(el.getAttribute('href') ?? '', origin);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function serializeHtml(node: Node, origin: string): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? '');
  if (!(node instanceof Element)) return '';
  const tag = node.localName;
  if (DROPPED.has(tag)) return '';
  const inner = [...node.childNodes].map((n) => serializeHtml(n, origin)).join('');
  if (!ALLOWED.has(tag)) return inner;
  if (tag === 'br' || tag === 'hr') return `<${tag}>`;
  if (tag === 'a') {
    const href = safeHref(node, origin);
    return href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${inner}</a>` : inner;
  }
  return `<${tag}>${inner}</${tag}>`;
}

function escapeMarkdown(text: string): string {
  return text
    .replace(/[\\`*[\]<]/g, '\\$&')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/^(\s*)([#>+-]|\d+\.)(?=\s|$|>)/gm, (_m, space: string, mark: string) =>
      mark.length > 1 ? `${space}${mark.slice(0, -1)}\\.` : `${space}\\${mark}`,
    );
}

const longestRun = (text: string): number => Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
function inlineCode(text: string): string {
  const fence = '`'.repeat(longestRun(text) + 1);
  const pad = /^`|`$/.test(text) ? ' ' : '';
  return fence + pad + text + pad + fence;
}
export function fencedCode(text: string, language = ''): string {
  const fence = '`'.repeat(Math.max(3, longestRun(text) + 1));
  return `${fence}${language}\n${text.replace(/\n$/, '')}\n${fence}`;
}
const prefixLines = (text: string, prefix: string): string =>
  text.split('\n').map((line) => (prefix + line).trimEnd()).join('\n');

/** Gli spazi restano fuori dai delimitatori, altrimenti il Markdown non è valido. */
function wrap(inner: string, mark: string): string {
  const [, before = '', core = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner) ?? [];
  return core ? before + mark + core + mark + after : inner;
}

function listToMarkdown(list: Element, origin: string): string {
  const ordered = list.localName === 'ol';
  const start = Number(list.getAttribute('start') ?? 1) || 1;
  return [...list.children]
    .filter((li) => li.localName === 'li')
    .map((li, i) => {
      const mark = ordered ? `${start + i}. ` : '- ';
      const nested = [...li.children].filter((c) => c.localName === 'ul' || c.localName === 'ol');
      const own = [...li.childNodes].filter((n) => !nested.includes(n as Element));
      const pad = ' '.repeat(mark.length);
      const text = own.map((n) => serializeMarkdown(n, origin)).join('').trim().replace(/\n/g, `\n${pad}`);
      return [mark + text, ...nested.map((n) => prefixLines(listToMarkdown(n, origin), pad))].join('\n');
    })
    .join('\n');
}

function serializeMarkdown(node: Node, origin: string): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeMarkdown(node.textContent ?? '');
  if (!(node instanceof Element) || DROPPED.has(node.localName)) return '';
  const inner = () => [...node.childNodes].map((n) => serializeMarkdown(n, origin)).join('');
  const block = (text: string) => `\n\n${text}\n\n`;
  switch (node.localName) {
    case 'br': return '\n';
    case 'hr': return block('---');
    case 'strong':
    case 'b': return wrap(inner(), '**');
    case 'em':
    case 'i': return wrap(inner(), '*');
    case 'del':
    case 's': return wrap(inner(), '~~');
    case 'code': return inlineCode(node.textContent ?? '');
    case 'pre': return block(fencedCode(node.textContent ?? ''));
    case 'q':
    case 'blockquote': return block(prefixLines(inner().trim(), '> '));
    case 'ul':
    case 'ol': return block(listToMarkdown(node, origin));
    case 'h2': return block(`## ${inner().trim()}`);
    case 'h3':
    case 'h4': return block(`### ${inner().trim()}`);
    case 'p': return block(inner().trim());
    case 'a': {
      const href = safeHref(node, origin);
      const label = node.textContent ?? '';
      if (!href) return inner();
      return label === href ? `<${href}>` : `[${inner()}](${href.replace(/[()]/g, encodeURIComponent)})`;
    }
    default: return inner();
  }
}

/** Fuori dai blocchi di codice, un a capo semplice diventa un'interruzione di riga. */
function keepLineBreaks(markdown: string): string {
  let fence = '';
  const lines = markdown.replace(/\n{3,}/g, '\n\n').trim().split('\n');
  return lines
    .map((line, i) => {
      const mark = /^(?:> ?)*(`{3,})/.exec(line)?.[1];
      if (mark && (!fence || mark.length >= fence.length)) {
        fence = fence ? '' : mark;
        return line;
      }
      const next = lines[i + 1];
      const isBlock = (s: string) => /^\s*([-#>]|\d+\. |`{3})/.test(s);
      return fence || !line.trim() || !next?.trim() || isBlock(line) || isBlock(next) ? line : `${line}  `;
    })
    .join('\n');
}

export function toRichText(el: Element | null, origin: string): RichText {
  if (!el) return { markdown: '', html: '' };
  const nodes = [...el.childNodes];
  return {
    markdown: keepLineBreaks(nodes.map((n) => serializeMarkdown(n, origin)).join('')),
    html: nodes.map((n) => serializeHtml(n, origin)).join('').trim(),
  };
}
