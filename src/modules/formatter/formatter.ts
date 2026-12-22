import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import type { Plugin } from 'prettier';
import { AppError } from '../../utils/errors';

export const LANGUAGES = {
  javascript: { label: 'JavaScript', fence: 'js', prettier: 'babel' },
  typescript: { label: 'TypeScript', fence: 'ts', prettier: 'typescript' },
  python: { label: 'Python', fence: 'python', prettier: null },
  html: { label: 'HTML', fence: 'html', prettier: 'html' },
  css: { label: 'CSS', fence: 'css', prettier: 'css' },
  json: { label: 'JSON', fence: 'json', prettier: 'json' },
  bash: { label: 'Bash', fence: 'bash', prettier: null },
} as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_KEYS = Object.keys(LANGUAGES) as Language[];

const definitions = { bash, css, html: xml, javascript, json, python, typescript };
for (const [name, definition] of Object.entries(definitions)) hljs.registerLanguage(name, definition);

/** Prima indizi certi, poi l'euristica di highlight.js. Null se incerto. */
export function detectLanguage(code: string): Language | null {
  const text = code.trim();
  if (!text) return null;
  if (/^[[{]/.test(text)) {
    try {
      JSON.parse(text);
      return 'json';
    } catch {
      // Non è JSON: può essere JavaScript o CSS.
    }
  }
  if (/^#!.*\b(ba|z|da)?sh\b/.test(text)) return 'bash';
  if (/^#!.*\bpython/.test(text)) return 'python';
  if (/^<(!doctype html|html|head|body|div|p|span|section|script|a|ul|table)\b/i.test(text)) return 'html';
  if (/^\s*(interface \w+|type \w+ =|enum \w+|export (interface|type) )/m.test(text)) return 'typescript';
  if (/\b(const|let|var|function)\b[^\n]*:\s*(string|number|boolean|void|unknown|any)\b/.test(text)) return 'typescript';
  if (/^\s*(def \w+\(.*\).*:|from [\w.]+ import |import \w+$|elif .*:|if __name__)/m.test(text)) return 'python';
  const guess = hljs.highlightAuto(text, LANGUAGE_KEYS);
  return guess.relevance >= 3 ? ((guess.language as Language | undefined) ?? null) : null;
}

/** HTML con classi hljs-*; highlight.js fa l'escape del codice. */
export const highlight = (code: string, language: Language): string =>
  hljs.highlight(code, { language, ignoreIllegals: true }).value;

const cleanWhitespace = (code: string): string =>
  `${code.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/^\n+|\s+$/g, '')}\n`;

/** Prettier si carica solo al primo uso, e solo con il parser necessario. */
async function loadPlugins(language: Language): Promise<Plugin[]> {
  const plugin = (module: { default?: unknown }) => (module.default ?? module) as Plugin;
  switch (language) {
    case 'typescript':
      return (await Promise.all([import('prettier/plugins/typescript'), import('prettier/plugins/estree')])).map(plugin);
    case 'css':
      return [plugin(await import('prettier/plugins/postcss'))];
    case 'html':
      return (
        await Promise.all([
          import('prettier/plugins/html'),
          import('prettier/plugins/postcss'),
          import('prettier/plugins/babel'),
          import('prettier/plugins/estree'),
        ])
      ).map(plugin);
    default:
      return (await Promise.all([import('prettier/plugins/babel'), import('prettier/plugins/estree')])).map(plugin);
  }
}

/** Prettier dove esiste un parser; per Python e Bash solo pulizia degli spazi. */
export async function formatCode(code: string, language: Language): Promise<string> {
  const parser = LANGUAGES[language].prettier;
  if (!parser) return cleanWhitespace(code);
  const [{ format }, plugins] = await Promise.all([import('prettier/standalone'), loadPlugins(language)]);
  try {
    return await format(code, { parser, plugins, printWidth: 80 });
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : '';
    throw new AppError('format', `Il codice non è ${LANGUAGES[language].label} valido. ${reason}`, error);
  }
}
