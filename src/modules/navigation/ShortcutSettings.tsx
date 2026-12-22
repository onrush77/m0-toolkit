import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../components/toast';
import { Button, Notice, Section } from '../../components/ui';
import { canEditShortcuts, getShortcuts, openShortcutSettings, resetShortcut, setShortcut, type Shortcut } from '../../services/browser/api';
import { AppError } from '../../utils/errors';
import { COMMANDS, shortcutFromEvent, type CommandName } from './commands';

export function ShortcutSettings() {
  const toast = useToast();
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  const [recording, setRecording] = useState<CommandName | null>(null);
  const editable = canEditShortcuts();
  const load = useCallback(() => void toast.run(async () => setShortcuts(await getShortcuts())), [toast]);
  useEffect(() => {
    load();
    // Al ritorno dalla pagina delle scorciatoie di Chrome i valori possono essere cambiati.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [load]);
  const current = (name: string) => shortcuts.find((s) => s.name === name)?.shortcut ?? '';

  const save = (name: CommandName, shortcut: string) =>
    toast.run(async () => {
      const taken = shortcuts.find((s) => s.shortcut === shortcut && s.name !== name);
      if (taken) throw new AppError('unsupported', `${shortcut} è già assegnata a un’altra azione.`);
      await setShortcut(name, shortcut);
      setRecording(null);
      load();
    }, 'Scorciatoia aggiornata');

  return (
    <Section title="Scorciatoie">
      <ul className="flex flex-col gap-2">
        {COMMANDS.map((c) => (
          <li key={c.name} className="flex items-center justify-between gap-2">
            <span>{c.description}</span>
            {editable ? (
              <Button
                aria-pressed={recording === c.name}
                aria-label={`Modifica la scorciatoia: ${c.description}`}
                onClick={() => setRecording(recording === c.name ? null : c.name)}
                onBlur={() => setRecording(null)}
                onKeyDown={(event) => {
                  if (recording !== c.name || event.key === 'Tab') return;
                  if (event.key === 'Escape') return setRecording(null);
                  event.preventDefault();
                  const shortcut = shortcutFromEvent(event.nativeEvent);
                  if (shortcut) void save(c.name, shortcut);
                }}
              >
                {recording === c.name ? 'Premi i tasti…' : current(c.name) || 'Assegna'}
              </Button>
            ) : (
              <kbd className="font-mono text-sm text-muted">{current(c.name) || 'non assegnata'}</kbd>
            )}
          </li>
        ))}
      </ul>
      {editable ? (
        <>
          <p className="text-xs text-muted">Usa Alt o Ctrl più Maiusc e una lettera o un numero.</p>
          <Button onClick={() => void toast.run(() => Promise.all(COMMANDS.map((c) => resetShortcut(c.name))), 'Scorciatoie ripristinate').then(load)}>
            Ripristina le predefinite
          </Button>
        </>
      ) : (
        <>
          {shortcuts.length > 0 && COMMANDS.some((c) => !current(c.name)) && (
            <Notice>Una scorciatoia non è assegnata: era già in uso nel browser. Puoi sceglierne un’altra.</Notice>
          )}
          <Button onClick={() => void toast.run(openShortcutSettings)}>Modifica nelle impostazioni del browser</Button>
        </>
      )}
    </Section>
  );
}
