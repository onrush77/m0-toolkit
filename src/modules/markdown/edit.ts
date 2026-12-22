export type MarkdownAction = 'bold' | 'italic' | 'heading' | 'subheading' | 'bullets' | 'numbers' | 'quote' | 'code' | 'codeblock' | 'link';

export interface Selection {
  text: string;
  start: number;
  end: number;
}

function wrapSelection({ text, start, end }: Selection, mark: string, placeholder: string): Selection {
  const selected = text.slice(start, end);
  const outside = text.slice(start - mark.length, start) === mark && text.slice(end, end + mark.length) === mark;
  // Con * bisogna distinguere il corsivo dal grassetto già presente.
  const partOfLonger = mark === '*' && text[start - 2] === '*' && text[start - 3] !== '*';
  if (outside && selected && !partOfLonger) {
    return {
      text: text.slice(0, start - mark.length) + selected + text.slice(end + mark.length),
      start: start - mark.length,
      end: end - mark.length,
    };
  }
  const content = selected || placeholder;
  return {
    text: text.slice(0, start) + mark + content + mark + text.slice(end),
    start: start + mark.length,
    end: start + mark.length + content.length,
  };
}

function prefixLines({ text, start, end }: Selection, prefix: (index: number) => string, pattern: RegExp): Selection {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const next = text.indexOf('\n', Math.max(from, end > start && text[end - 1] === '\n' ? end - 1 : end));
  const to = next < 0 ? text.length : next;
  const lines = text.slice(from, to).split('\n');
  const active = lines.every((l) => pattern.test(l));
  const block = lines.map((l, i) => (active ? l.replace(pattern, '') : prefix(i) + l.replace(pattern, ''))).join('\n');
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}

/** Applica (o toglie) una formattazione alla selezione. */
export function applyMarkdown(selection: Selection, action: MarkdownAction): Selection {
  const { text, start, end } = selection;
  switch (action) {
    case 'bold': return wrapSelection(selection, '**', 'grassetto');
    case 'italic': return wrapSelection(selection, '*', 'corsivo');
    case 'code': return wrapSelection(selection, '`', 'codice');
    case 'heading': return prefixLines(selection, () => '## ', /^## /);
    case 'subheading': return prefixLines(selection, () => '### ', /^### /);
    case 'bullets': return prefixLines(selection, () => '- ', /^[-*+] /);
    case 'numbers': return prefixLines(selection, (i) => `${i + 1}. `, /^\d+\. /);
    case 'quote': return prefixLines(selection, () => '> ', /^> ?/);
    case 'codeblock': {
      const content = text.slice(start, end) || 'codice';
      const before = start > 0 && text[start - 1] !== '\n' ? '\n' : '';
      const after = end < text.length && text[end] !== '\n' ? '\n' : '';
      const open = `${before}\`\`\`\n`;
      return {
        text: `${text.slice(0, start)}${open}${content}\n\`\`\`${after}${text.slice(end)}`,
        start: start + open.length,
        end: start + open.length + content.length,
      };
    }
    case 'link': {
      const selected = text.slice(start, end);
      const isUrl = /^https?:\/\/\S+$/.test(selected);
      const label = isUrl ? 'testo' : selected || 'testo';
      const url = isUrl ? selected : 'https://';
      const at = isUrl ? start + 1 : start + label.length + 3;
      return {
        text: `${text.slice(0, start)}[${label}](${url})${text.slice(end)}`,
        start: at,
        end: at + (isUrl ? label.length : url.length),
      };
    }
  }
}
