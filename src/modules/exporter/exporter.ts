import type { ExportFormat, ThreadComment, ThreadExport } from '../../types/models';
import { downloadText } from '../../utils/files';
import { escapeHtml, formatDate } from '../../utils/text';

export interface ExportOptions {
  format: ExportFormat;
  comments: boolean;
}
export interface ExportFile {
  filename: string;
  mime: string;
  content: string;
}

export const FORMAT_LABELS: Record<ExportFormat, string> = { markdown: 'Markdown', json: 'JSON', html: 'HTML' };
const PARTIAL = 'La pagina mostrava solo una parte dei commenti: questa esportazione è incompleta.';

const byline = (author: string | undefined, date: string | undefined): string =>
  [author ?? 'autore non disponibile', date && formatDate(date)].filter(Boolean).join(' · ');
const commentsTitle = (n: number): string => (n === 1 ? '1 commento' : `${n} commenti`);
/** I titoli sono testo semplice: niente Markdown accidentale né a capo. */
const plain = (text: string): string => text.replace(/\s+/g, ' ').replace(/[\\`*_[\]<]/g, '\\$&');

export function toMarkdown(thread: ThreadExport, now: Date): string {
  const facts = [
    `- Discussione: <${thread.url}>`,
    thread.externalUrl && `- Link: <${thread.externalUrl}>`,
    `- Autore: ${plain(thread.author ?? 'non disponibile')}`,
    thread.publishedAt && `- Data: ${formatDate(thread.publishedAt)}`,
    `- Community: ${plain(thread.category)}`,
    `- Esportato: ${formatDate(now.toISOString())}`,
  ].filter(Boolean);
  const parts = [`# ${plain(thread.title)}`, facts.join('\n')];
  if (thread.partial && thread.comments.length) parts.push(`> ${PARTIAL}`);
  if (thread.body.markdown) parts.push(thread.body.markdown);
  if (thread.comments.length) {
    parts.push('---', `## ${commentsTitle(thread.comments.length)}`);
    for (const c of thread.comments) {
      const text = `**${plain(c.author ?? 'autore non disponibile')}**${
        c.publishedAt ? ` · ${formatDate(c.publishedAt)}` : ''
      } · [link](${c.url})\n\n${c.markdown}`;
      const quote = '> '.repeat(c.depth);
      // Il commento HTML separa citazioni adiacenti, che altrimenti si fondono.
      parts.push(c.depth ? text.split('\n').map((l) => (quote + l).trimEnd()).join('\n') : text, '<!-- -->');
    }
    parts.pop();
  }
  return `${parts.join('\n\n')}\n`;
}

export function toJson(thread: ThreadExport, now: Date): string {
  return `${JSON.stringify({ format: 'm0-toolkit/thread', version: 1, exportedAt: now.toISOString(), thread }, null, 2)}\n`;
}

const STYLE = `
:root{color-scheme:light dark;--bg:#e7e6f0;--paper:#fffefa;--ink:#24243e;--muted:#63647a;--line:#e4e3e8;--active:#5245a8}
@media(prefers-color-scheme:dark){:root{--bg:#14151d;--paper:#20212c;--ink:#f1f0eb;--muted:#b9bace;--line:#414253;--active:#c2b6ff}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
main{max-width:820px;margin:24px auto;padding:28px;background:var(--paper)}
a{color:var(--active)}h1{font-size:24px;line-height:1.3;margin:0 0 8px}
.meta{color:var(--muted);font:13px ui-monospace,monospace;overflow-wrap:anywhere}
.body{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0}
.body ul,.body ol{margin:0;white-space:normal}.body q{display:block;border-left:3px solid var(--line);padding-left:10px;color:var(--muted);quotes:none}
.body pre{overflow-x:auto}.comment{border-top:1px solid var(--line);padding:12px 0 0 0;margin-top:12px}
.comment .comment{border-top:0;border-left:2px solid var(--line);padding-left:16px}`;

function commentsToHtml(comments: ThreadComment[]): string {
  let html = '';
  let open: number[] = [];
  for (const c of comments) {
    while (open.length && open[open.length - 1]! >= c.depth) {
      html += '</article>';
      open = open.slice(0, -1);
    }
    html += `<article class="comment" id="c${escapeHtml(c.id)}"><div class="meta"><strong>${escapeHtml(
      c.author ?? 'autore non disponibile',
    )}</strong>${c.publishedAt ? ` · ${escapeHtml(formatDate(c.publishedAt))}` : ''} · <a href="${escapeHtml(
      c.url,
    )}">link</a></div><div class="body">${c.html}</div>`;
    open.push(c.depth);
  }
  return html + '</article>'.repeat(open.length);
}

export function toHtml(thread: ThreadExport, now: Date): string {
  const link = (url: string) => `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${escapeHtml(url)}</a>`;
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(thread.title)} · Macchina Zero</title>
<style>${STYLE}
</style>
</head>
<body><main>
<h1>${escapeHtml(thread.title)}</h1>
<div class="meta">${escapeHtml(byline(thread.author, thread.publishedAt))} · ${escapeHtml(thread.category)}<br>${link(thread.url)}${
    thread.externalUrl ? `<br>${link(thread.externalUrl)}` : ''
  }<br>Esportato: ${escapeHtml(formatDate(now.toISOString()))}</div>
${thread.partial && thread.comments.length ? `<p><strong>${PARTIAL}</strong></p>` : ''}
<div class="body">${thread.body.html}</div>
${thread.comments.length ? `<h2>${commentsTitle(thread.comments.length)}</h2>\n${commentsToHtml(thread.comments)}` : ''}
</main></body>
</html>
`;
}

const FORMATS = {
  markdown: { extension: 'md', mime: 'text/markdown', render: toMarkdown },
  json: { extension: 'json', mime: 'application/json', render: toJson },
  html: { extension: 'html', mime: 'text/html', render: toHtml },
};

export function buildExport(thread: ThreadExport, options: ExportOptions, now = new Date()): ExportFile {
  const data = options.comments ? thread : { ...thread, comments: [] };
  const { extension, mime, render } = FORMATS[options.format];
  const slug = /\/item\/\d+\/([a-z0-9_]+)/.exec(thread.url)?.[1]?.slice(0, 60);
  return { filename: `m0-${thread.id}${slug ? `-${slug}` : ''}.${extension}`, mime, content: render(data, now) };
}

export function downloadExport(thread: ThreadExport, options: ExportOptions): string {
  const file = buildExport(thread, options);
  downloadText(file.filename, file.content, file.mime);
  return file.filename;
}
