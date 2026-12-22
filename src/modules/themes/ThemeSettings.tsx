import { useToast } from '../../components/toast';
import { Section, Segmented, Toggle } from '../../components/ui';
import { updateSettings } from '../../services/storage/repository';
import type { Settings } from '../../types/models';
import { ACCENT_PRESETS } from './accent';

export function ThemeSettings({ settings }: { settings: Settings }) {
  const toast = useToast();
  const change = (patch: Partial<Settings>) => void toast.run(() => updateSettings(patch));
  return (
    <Section title="Aspetto">
      <Segmented
        label="Tema"
        value={settings.theme}
        options={[
          { value: 'site', label: 'Come il sito' },
          { value: 'light', label: 'Chiaro' },
          { value: 'dark', label: 'Scuro' },
        ]}
        onChange={(theme) => change({ theme })}
      />
      <div role="group" aria-label="Colore di accento" className="flex flex-wrap items-center gap-2">
        <span className="mr-1">Accento</span>
        {[{ name: 'Originale', value: null }, ...ACCENT_PRESETS].map(({ name, value }) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={settings.accent === value}
            className="size-7"
            style={{
              background: value ?? '#5245a8',
              boxShadow: settings.accent === value ? '0 0 0 2px var(--paper), 0 0 0 4px var(--ink)' : undefined,
            }}
            onClick={() => change({ accent: value })}
          />
        ))}
        <label className="flex items-center gap-1.5 text-sm text-muted">
          Altro
          <input
            type="color"
            className="h-7 w-9"
            value={settings.accent ?? '#5245a8'}
            onChange={(e) => change({ accent: e.target.value })}
          />
        </label>
      </div>
      <label className="flex items-center gap-3">
        Testo
        <input
          type="range"
          className="min-w-0 flex-1 accent-active"
          min={0.85}
          max={1.5}
          step={0.05}
          value={settings.textScale}
          onChange={(e) => change({ textScale: Number(e.target.value) })}
        />
        <output className="w-11 text-right font-mono text-sm">{Math.round(settings.textScale * 100)}%</output>
      </label>
      <Toggle
        label="Riduci gli elementi secondari"
        hint="Nasconde avatar, reazioni, RSS, gioco e decorazioni."
        checked={settings.reduce}
        onChange={(reduce) => change({ reduce })}
      />
      <Toggle
        label="Focus Mode"
        hint="Nelle discussioni lascia solo testo e commenti."
        checked={settings.focus}
        onChange={(focus) => change({ focus })}
      />
    </Section>
  );
}
