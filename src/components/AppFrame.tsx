import type { CSSProperties, ReactNode } from 'react';
import { useLibrary } from '../hooks/useLibrary';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { accentVariants } from '../modules/themes/accent';
import type { Library } from '../services/storage/repository';
import { DEFAULT_SETTINGS, type Settings } from '../types/models';
import { ToastProvider } from './toast';
import { Button, Loading, Notice } from './ui';

export function accentStyle(settings: Settings, dark: boolean): CSSProperties | undefined {
  if (!settings.accent) return undefined;
  return { '--active': accentVariants(settings.accent)[dark ? 'dark' : 'light'] } as CSSProperties;
}

/** Cornice di popup e sidebar: tema, notifiche, caricamento ed errori. */
export function AppFrame({ className = '', children }: { className?: string; children: (library: Library) => ReactNode }) {
  const state = useLibrary();
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const settings = state.status === 'ready' ? state.library.settings : DEFAULT_SETTINGS;
  const dark = settings.theme === 'site' ? systemDark : settings.theme === 'dark';
  return (
    <div className={`m0t ${className}`} data-theme={dark ? 'dark' : 'light'} style={accentStyle(settings, dark)}>
      <ToastProvider>
        {state.status === 'loading' && <Loading />}
        {state.status === 'error' && (
          <div className="flex flex-col items-start gap-3 p-4">
            <Notice tone="error">{state.message}</Notice>
            <Button onClick={state.retry}>Riprova</Button>
          </div>
        )}
        {state.status === 'ready' && children(state.library)}
      </ToastProvider>
    </div>
  );
}
