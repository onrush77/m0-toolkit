export type CommandName = 'save-thread' | 'open-toolkit' | 'quick-search' | 'export-thread';

export interface Command {
  name: CommandName;
  description: string;
  suggested: string;
  suggestedFirefox: string;
}

/**
 * Usate sia nel manifest sia nelle impostazioni. Le predefinite evitano tasti occupati:
 * - Chrome riserva Alt+Shift+T (focus sulla barra degli strumenti) e non la assegna;
 * - su Firefox Alt+Shift+lettera apre i menu (File, Edit, hiStory, Tools…) prima delle estensioni.
 */
export const COMMANDS: Command[] = [
  { name: 'save-thread', description: 'Salva o rimuovi la discussione', suggested: 'Alt+Shift+S', suggestedFirefox: 'Alt+Shift+D' },
  { name: 'open-toolkit', description: 'Apri Toolkit', suggested: 'Alt+Shift+K', suggestedFirefox: 'Alt+Shift+K' },
  { name: 'quick-search', description: 'Ricerca rapida nei salvati', suggested: 'Alt+Shift+F', suggestedFirefox: 'Alt+Shift+L' },
  { name: 'export-thread', description: 'Esporta la discussione', suggested: 'Alt+Shift+E', suggestedFirefox: 'Alt+Shift+X' },
];

export const isCommand = (name: string): name is CommandName => COMMANDS.some((c) => c.name === name);

interface KeyPress {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

/** Traduce una pressione in una scorciatoia WebExtensions, o null se non valida. */
export function shortcutFromEvent(event: KeyPress): string | null {
  if (event.metaKey || (!event.altKey && !event.ctrlKey)) return null;
  // event.code: con Alt+Shift il carattere cambia secondo il layout.
  const key = /^Key([A-Z])$/.exec(event.code)?.[1] ?? /^Digit(\d)$/.exec(event.code)?.[1];
  if (!key) return null;
  const parts = [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift'].filter(Boolean);
  // Al massimo due modificatori, e niente Ctrl+lettera: è terreno del browser.
  if (parts.length !== 2) return null;
  return [...parts, key].join('+');
}
