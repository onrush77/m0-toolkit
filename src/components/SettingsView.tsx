import { DataSettings } from '../modules/backup/DataSettings';
import { FORMAT_LABELS } from '../modules/exporter/exporter';
import { ShortcutSettings } from '../modules/navigation/ShortcutSettings';
import { ThemeSettings } from '../modules/themes/ThemeSettings';
import { extensionVersion } from '../services/browser/api';
import { updateSettings, type Library } from '../services/storage/repository';
import { EXPORT_FORMATS, type Settings } from '../types/models';
import { SelectorSettings } from './SelectorSettings';
import { useToast } from './toast';
import { Section, Segmented, Select, Toggle } from './ui';

export function SettingsView({ library }: { library: Library }) {
  const toast = useToast();
  const { settings } = library;
  const change = (patch: Partial<Settings>) => void toast.run(() => updateSettings(patch));
  return (
    <>
      <ThemeSettings settings={settings} />
      <Section title="In pagina">
        <Toggle label="Mostra il pulsante M0" checked={settings.showButton} onChange={(showButton) => change({ showButton })} />
        {settings.showButton && (
          <Segmented
            label="Posizione del pulsante"
            value={settings.buttonSide}
            options={[{ value: 'left', label: 'A sinistra' }, { value: 'right', label: 'A destra' }]}
            onChange={(buttonSide) => change({ buttonSide })}
          />
        )}
        <Toggle
          label="Mostra i nuovi commenti"
          hint="Negli elenchi del sito e nella sidebar, dalla tua ultima visita registrata."
          checked={settings.showNew}
          onChange={(showNew) => change({ showNew })}
        />
        <Toggle
          label="Segui i preferiti di Macchina Zero"
          hint="L’icona segnalibro del sito salva e rimuove anche in Saved Threads."
          checked={settings.syncBookmarks}
          onChange={(syncBookmarks) => change({ syncBookmarks })}
        />
      </Section>
      <Section title="Cronologia">
        <Toggle
          label="Registra le discussioni visitate"
          hint="Mai nelle finestre private."
          checked={settings.trackHistory}
          onChange={(trackHistory) => change({ trackHistory })}
        />
        <Toggle
          label="Segna come letta dopo 10 secondi"
          hint="Conta solo il tempo con la pagina in primo piano."
          checked={settings.autoRead}
          onChange={(autoRead) => change({ autoRead })}
        />
      </Section>
      <Section title="Esportazione rapida">
        <Select
          label="Formato usato da scorciatoia e pulsante M0"
          value={settings.exportFormat}
          options={EXPORT_FORMATS.map((value) => ({ value, label: FORMAT_LABELS[value] }))}
          onChange={(exportFormat) => change({ exportFormat })}
        />
        <Toggle label="Includi i commenti visibili" checked={settings.exportComments} onChange={(exportComments) => change({ exportComments })} />
      </Section>
      <ShortcutSettings />
      <DataSettings library={library} />
      <SelectorSettings settings={settings} />
      <p className="px-4 py-4 text-xs text-muted">M0 Toolkit {extensionVersion()} · progetto indipendente, non affiliato a Macchina Zero.</p>
    </>
  );
}
