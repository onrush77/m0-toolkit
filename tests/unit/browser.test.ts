import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { detectLanguage, formatCode, highlight } from '../../src/modules/formatter/formatter';
import { COMMANDS, shortcutFromEvent } from '../../src/modules/navigation/commands';
import { accentVariants, contrast } from '../../src/modules/themes/accent';
import { applyPageTheme } from '../../src/modules/themes/page-theme';
import { canEditShortcuts, openSidebar, openThread } from '../../src/services/browser/api';
import { handleMessages, sendToBackground } from '../../src/services/browser/messages';
import { DEFAULT_SETTINGS } from '../../src/types/models';
import { AppError } from '../../src/utils/errors';

const target = browser as unknown as Record<string, unknown>;
const original = { ...target };
function stub(name: string, value: unknown) {
  Object.defineProperty(target, name, { value, configurable: true, writable: true });
}
beforeEach(() => fakeBrowser.reset());
afterEach(() => {
  for (const name of ['sidebarAction', 'sidePanel', 'commands']) stub(name, original[name]);
});

describe('adapter del browser', () => {
  it('usa sidebarAction su Firefox e sidePanel su Chrome, subito', () => {
    const chromeOpen = vi.fn(() => Promise.resolve());
    stub('sidebarAction', undefined);
    stub('sidePanel', { open: chromeOpen });
    void openSidebar(3);
    expect(chromeOpen).toHaveBeenCalledWith({ windowId: 3 });
    const firefoxOpen = vi.fn(() => Promise.resolve());
    stub('sidebarAction', { open: firefoxOpen });
    void openSidebar(undefined);
    expect(firefoxOpen).toHaveBeenCalledOnce();
  });
  it('segnala un browser senza sidebar', async () => {
    stub('sidebarAction', undefined);
    stub('sidePanel', undefined);
    await expect(openSidebar(1)).rejects.toMatchObject({ code: 'unsupported' });
  });
  it('riconosce se le scorciatoie sono modificabili', () => {
    stub('commands', { getAll: vi.fn() });
    expect(canEditShortcuts()).toBe(false);
    stub('commands', { getAll: vi.fn(), update: vi.fn(), reset: vi.fn() });
    expect(canEditShortcuts()).toBe(true);
  });
  it('apre le discussioni nella scheda attiva solo se è già sul sito', async () => {
    const update = vi.spyOn(fakeBrowser.tabs, 'update').mockResolvedValue({} as never);
    const create = vi.spyOn(fakeBrowser.tabs, 'create').mockResolvedValue({} as never);
    const query = vi.spyOn(fakeBrowser.tabs, 'query');
    query.mockResolvedValue([{ id: 1, url: 'https://macchinazero.com/new' }] as never);
    await openThread('https://macchinazero.com/item/1/x');
    query.mockResolvedValue([{ id: 1 }] as never);
    await openThread('https://macchinazero.com/item/1/x');
    expect([update.mock.calls.length, create.mock.calls.length]).toEqual([1, 1]);
  });
  it('trasporta risultati ed errori tra i contesti', async () => {
    const off = handleMessages({
      'toolkit/open': ({ view }) => {
        if (view === 'code') throw new AppError('unsupported', 'No');
        return undefined;
      },
    });
    const listener = vi.spyOn(fakeBrowser.runtime, 'sendMessage');
    listener.mockResolvedValueOnce({ ok: false, code: 'unsupported', message: 'No' } as never);
    await expect(sendToBackground('toolkit/open', { view: 'code' })).rejects.toMatchObject({ code: 'unsupported', message: 'No' });
    listener.mockResolvedValueOnce({ ok: true, data: undefined } as never);
    await expect(sendToBackground('toolkit/open', { view: 'saved' })).resolves.toBeUndefined();
    off();
  });
});

describe('scorciatoie', () => {
  const press = (code: string, mods: string) => ({
    key: '', code, altKey: mods.includes('a'), ctrlKey: mods.includes('c'), shiftKey: mods.includes('s'), metaKey: mods.includes('m'),
  });
  it('accetta solo combinazioni con due modificatori', () => {
    expect(shortcutFromEvent(press('KeyK', 'as'))).toBe('Alt+Shift+K');
    expect(shortcutFromEvent(press('Digit1', 'cs'))).toBe('Ctrl+Shift+1');
    for (const [code, mods] of [['KeyK', 'c'], ['KeyK', 's'], ['F5', 'as'], ['KeyK', 'asm']] as const) {
      expect(shortcutFromEvent(press(code, mods))).toBeNull();
    }
  });
  it('sono quattro (limite di Chrome), distinte e libere nei due browser', () => {
    const letters = (key: 'suggested' | 'suggestedFirefox') => COMMANDS.map((c) => c[key].at(-1)!);
    expect(new Set(letters('suggested')).size).toBe(4);
    expect(new Set(letters('suggestedFirefox')).size).toBe(4);
    expect(letters('suggested')).not.toContain('T');
    // Tasti dei menu di Firefox in inglese.
    expect(letters('suggestedFirefox').filter((l) => 'FEVSBTH'.includes(l))).toEqual([]);
  });
});

describe('code formatter', () => {
  it.each([
    ['{"a": [1, 2]}', 'json'],
    ['#!/bin/bash\necho hi', 'bash'],
    ['<div class="a"><p>x</p></div>', 'html'],
    ['def f(x):\n    return x', 'python'],
    ['interface A { b: string }', 'typescript'],
    ['.a { color: red; margin: 0 auto; }', 'css'],
    ['const a = () => { return 1; };\nconsole.log(a());', 'javascript'],
  ])('riconosce %j', (code, language) => expect(detectLanguage(code)).toBe(language));
  it.each([
    ['const a={b:1}', 'javascript', 'const a = { b: 1 };\n'],
    ['type A={b:string}', 'typescript', 'type A = { b: string };\n'],
    ['{"a":1}', 'json', '{ "a": 1 }\n'],
    ['a{color:red}', 'css', 'a {\n  color: red;\n}\n'],
    ['<p>x</p><script>let a=1</script>', 'html', '<p>x</p>\n<script>\n  let a = 1;\n</script>\n'],
    ['x = 1  \r\n\n', 'python', 'x = 1\n'],
  ] as const)('formatta %j', async (code, language, expected) => {
    expect(await formatCode(code, language)).toBe(expected);
  });
  it('spiega gli errori di sintassi e fa l’escape', async () => {
    await expect(formatCode('const = ;', 'javascript')).rejects.toMatchObject({ code: 'format' });
    expect(highlight('<img onerror=1>', 'html')).not.toContain('<img');
  });
});

describe('tema', () => {
  it('rende leggibile qualunque accento', () => {
    for (const hex of ['#ffffff', '#000000', '#ffdc76', '#5245a8', '#00ff00']) {
      const { light, dark } = accentVariants(hex);
      expect(contrast(light, '#f5f4fa')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark, '#2c2d3e')).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('applica le preferenze e le toglie senza lasciare tracce', () => {
    window.matchMedia = vi.fn(() => ({ matches: false })) as never;
    const root = document.createElement('html');
    root.dataset.theme = 'light';
    const before = root.outerHTML;
    applyPageTheme({ ...DEFAULT_SETTINGS, theme: 'dark', accent: '#137053', textScale: 1.2, reduce: true }, root);
    expect(root.dataset.theme).toBe('dark');
    expect(root.hasAttribute('data-m0t-reduce')).toBe(true);
    applyPageTheme(DEFAULT_SETTINGS, root);
    root.removeAttribute('style');
    expect(root.outerHTML).toBe(before);
  });
});
