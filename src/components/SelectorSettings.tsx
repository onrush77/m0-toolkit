import { useState } from 'react';
import { sendToActivePage } from '../services/browser/messages';
import { isValidSelector, SELECTOR_KEYS, SELECTORS, type SelectorKey } from '../services/macchinazero/selectors';
import { updateSettings } from '../services/storage/repository';
import type { Settings } from '../types/models';
import { useToast } from './toast';
import { Button, Section } from './ui';

export function SelectorSettings({ settings }: { settings: Settings }) {
  const toast = useToast();
  const [values, setValues] = useState(settings.selectors);
  const [counts, setCounts] = useState<Partial<Record<SelectorKey, number>>>({});
  const invalid = SELECTOR_KEYS.filter((key) => values[key]?.trim() && !isValidSelector(values[key]));
  const save = (next: Record<string, string>) => {
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v.trim()));
    setValues(clean);
    void toast.run(() => updateSettings({ selectors: clean }), 'Selettori salvati: ricarica la pagina per applicarli');
  };
  return (
    <Section title="Avanzate">
      <details>
        <summary className="text-active">Selettori della pagina</summary>
        <p className="my-2 text-sm text-muted">
          Servono solo se Macchina Zero cambia struttura. Lascia vuoto un campo per usare il valore predefinito.
        </p>
        <Button
          onClick={() =>
            void toast.run(async () => {
              const report = await sendToActivePage('page/selectors', undefined);
              setCounts(Object.fromEntries(report.map(({ key, count }) => [key, count])));
            })
          }
        >
          Verifica nella scheda attiva
        </Button>
        <div className="mt-3 flex flex-col gap-2.5">
          {SELECTOR_KEYS.map((key) => (
            <label key={key} className="text-xs text-muted">
              {SELECTORS[key].label}
              {!SELECTORS[key].verified && ' · da verificare'}
              {counts[key] !== undefined && (
                <strong className={counts[key] ? 'text-active' : 'text-voted'}> · {counts[key]} trovati</strong>
              )}
              <input
                className="m0t-input mt-1 font-mono!"
                spellCheck={false}
                aria-invalid={invalid.includes(key)}
                placeholder={SELECTORS[key].selector}
                value={values[key] ?? ''}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
              {invalid.includes(key) && <span className="text-voted">Selettore CSS non valido</span>}
            </label>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Button variant="primary" disabled={invalid.length > 0} onClick={() => save(values)}>Salva</Button>
          <Button onClick={() => save({})}>Ripristina</Button>
        </div>
      </details>
    </Section>
  );
}
