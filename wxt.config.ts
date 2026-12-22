import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';
import { COMMANDS } from './src/modules/navigation/commands';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()], build: { chunkSizeWarningLimit: 4000 } }),
  zip: { artifactTemplate: '{{name}}-{{version}}-{{browser}}.zip', excludeSources: ['tests/e2e/artifacts/**'] },
  manifest: ({ browser }) => ({
    name: 'M0 Toolkit',
    description: 'Salva, ritrova, scrivi ed esporta le discussioni di Macchina Zero. Tutto resta nel tuo browser.',
    permissions: browser === 'firefox' ? ['storage'] : ['storage', 'sidePanel'],
    host_permissions: ['https://macchinazero.com/*'],
    action: { default_title: 'M0 Toolkit' },
    commands: Object.fromEntries(
      COMMANDS.map((c) => [
        c.name,
        {
          description: c.description,
          suggested_key: { default: browser === 'firefox' ? c.suggestedFirefox : c.suggested },
        },
      ]),
    ),
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'm0-toolkit@extensions.local',
              strict_min_version: '140.0',
              data_collection_permissions: { required: ['none'] },
            },
          },
        }
      : { minimum_chrome_version: '116' }),
  }),
});
