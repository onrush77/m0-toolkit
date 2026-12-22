import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Builder } from 'selenium-webdriver';
import firefox from 'selenium-webdriver/firefox.js';
import { ARTIFACTS, assert, check, finish, ROOT, sleep, startDisplay, tempDir, THREAD, waitFor, waitForFile } from './helpers.mjs';

const ID = 'm0-toolkit@extensions.local';
const UUID = '7d1f0a52-3c0e-4f6b-9b0e-0123456789ab';
const PAGE = `moz-extension://${UUID}`;
const screen = await startDisplay(98);
const profile = tempDir('firefox');
const downloads = tempDir('downloads');
const xpi = join(tempDir('xpi'), 'm0.xpi');
execFileSync('zip', ['-qr', xpi, '.'], { cwd: join(ROOT, '.output/firefox-mv3') });

const env = { ...process.env, DISPLAY: screen.display, MOZ_ENABLE_WAYLAND: '0', GDK_BACKEND: 'x11' };
delete env.WAYLAND_DISPLAY;
delete env.MOZ_HEADLESS;

async function launch() {
  const options = new firefox.Options()
    .addArguments('-remote-allow-system-access', '-profile', profile, '--width=1500', '--height=1000')
    // Solo ESR/Developer: consente un'installazione permanente non firmata.
    .setPreference('xpinstall.signatures.required', false)
    .setPreference('extensions.webextensions.uuids', JSON.stringify({ [ID]: UUID }))
    .setPreference('browser.download.folderList', 2)
    .setPreference('browser.download.dir', downloads)
    .setPreference('browser.aboutwelcome.enabled', false)
    .setPreference('datareporting.policy.dataSubmissionEnabled', false);
  if (process.env.FIREFOX) options.setBinary(process.env.FIREFOX);
  const service = new firefox.ServiceBuilder('/usr/bin/geckodriver')
    .setEnvironment(env);
  return new Builder().forBrowser('firefox').setFirefoxOptions(options).setFirefoxService(service).build();
}

let driver = await launch();
const run = (code, ...args) => driver.executeScript(code, ...args);
const inPage = (code) => run(`const root = document.querySelector('m0-toolkit')?.shadowRoot; ${code}`);
const status = () => inPage(`return root?.querySelector('[role=status]')?.textContent ?? ''`);
const chromeContext = async (code) => {
  await driver.setContext('chrome');
  try { return await run(code); } finally { await driver.setContext('content'); }
};
const shot = async (name) => writeFileSync(join(ARTIFACTS, `firefox-${name}.png`), await driver.takeScreenshot(), 'base64');
const text = (needle) => waitFor(`"${needle}"`, () => run('return document.body.innerText.includes(arguments[0])', needle));
const click = (label) =>
  waitFor(`pulsante ${label}`, () =>
    run(`const b = [...document.querySelectorAll('button')].find((e) => (e.getAttribute('aria-label') ?? e.textContent).trim() === arguments[0] && !e.disabled); b?.click(); return !!b;`, label));
const fill = (selector, value) =>
  run(`const e = document.querySelector(arguments[0]);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, arguments[1]);
    e.dispatchEvent(new Event('input', { bubbles: true }));`, selector, value);
async function openThread() {
  await driver.get(THREAD);
  await waitFor('pulsante in pagina', () => inPage(`return !!root?.querySelector('.m0t-fab')`));
}

try {
  await driver.installAddon(xpi, false);
  await openThread();
  await check('pulsante in pagina con stili attivi nonostante la CSP', async () => {
    const width = await inPage(`return root.querySelector('.m0t-fab').getBoundingClientRect().width`);
    assert(width === 42, `larghezza ${width}`);
  });
  await check('salvataggio dal menu in pagina', async () => {
    await inPage(`root.querySelector('.m0t-fab').click()`);
    await waitFor('menu', () => inPage(`return !!root.querySelector('.m0t-menu button')`));
    await shot('menu');
    await inPage(`root.querySelector('.m0t-menu button').click()`);
    await waitFor('notifica', async () => (await status()).includes('salvata'));
  });
  await check('Alt+Shift+L apre la ricerca rapida', async () => {
    screen.press('alt', 'shift', 'l');
    await waitFor('dialog', () => inPage(`return !!root.querySelector('dialog[open]')`));
    await inPage(`root.querySelector('dialog').close()`);
  });
  await check('Alt+Shift+X esporta', async () => {
    screen.press('alt', 'shift', 'x');
    const content = readFileSync(await waitForFile(downloads, /^m0-\d+.*\.md$/), 'utf8');
    assert(/## \d+ commenti/.test(content), content.slice(0, 200));
  });
  await check('Alt+Shift+D rimuove e risalva', async () => {
    screen.press('alt', 'shift', 'd');
    await waitFor('rimossa', async () => (await status()).includes('Rimossa'));
    screen.press('alt', 'shift', 'd');
    await waitFor('salvata', async () => (await status()).includes('Discussione salvata'));
  });
  await check('Alt+Shift+K apre la sidebar vera', async () => {
    const open = `const s = Services.wm.getMostRecentWindow('navigator:browser').SidebarController; return s.isOpen && s.currentID`;
    assert(!(await chromeContext(open)), 'già aperta');
    screen.press('alt', 'shift', 'k');
    return waitFor('sidebar', () => chromeContext(open));
  });
  // La sidebar vive in un processo a parte: qui resta solo l'immagine da controllare a occhio.
  await sleep(1200);
  await driver.setContext('chrome');
  await shot('sidebar');
  await driver.setContext('content');

  const site = await driver.getWindowHandle();
  await driver.switchTo().newWindow('tab');
  await driver.get(`${PAGE}/sidepanel.html`);
  await check('la sidebar sta in 240 px, la larghezza iniziale di Firefox', async () => {
    const wide = await driver.executeAsyncScript(`const done = arguments[0]; const f = document.createElement('iframe');
      f.style.cssText = 'width:240px;height:800px'; f.src = location.href; document.body.append(f);
      setTimeout(async () => { const out = []; const d = f.contentDocument;
        for (let i = 0; i < 7; i++) { d.querySelectorAll('nav button')[i].click(); await new Promise((r) => setTimeout(r, 250));
          if (d.documentElement.scrollWidth > 240) out.push(d.querySelector('h1').textContent + ' ' + d.documentElement.scrollWidth); }
        f.remove(); done(out); }, 1000);`);
    assert(!wide.length, wide.join(', '));
  });
  await check('Saved, ricerca e cronologia', async () => {
    await click('Saved Threads');
    await click('Nota e categoria');
    await waitFor('campo nota', () => run(`return !!document.querySelector('textarea')`));
    await fill('textarea', 'nota di collaudo');
    await click('Salva');
    await text('nota di collaudo');
    await click('Smart Search');
    await waitFor('campo', () => run(`return !!document.querySelector('input[type=search]')`));
    await fill('input[type=search]', 'collaudo');
    await text('1 risultato');
    await click('Thread Tracker');
    await text('1 visita');
  });
  await check('Markdown e Code Formatter', async () => {
    await click('Markdown Tools');
    await waitFor('editor', () => run(`return !!document.querySelector('textarea')`));
    await fill('textarea', '**ciao**');
    await waitFor('anteprima', () => run(`return document.querySelector('.m0t-prose strong')?.textContent === 'ciao'`));
    await click('Code Formatter');
    await waitFor('codice', () => run(`return document.querySelector('textarea')?.getAttribute('aria-label') === 'Codice'`));
    await fill('textarea', 'interface A{b:string}');
    await click('Formatta');
    await waitFor('formattato', () => run(`return document.querySelector('textarea').value === 'interface A {\\n  b: string;\\n}\\n'`));
  });
  await check('scorciatoie modificabili dalle impostazioni', async () => {
    await click('Settings');
    await click('Modifica la scorciatoia: Esporta la discussione');
    await run(`const b = document.querySelector('[aria-label="Modifica la scorciatoia: Esporta la discussione"]');
      b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ', key: 'Z', altKey: true, shiftKey: true, bubbles: true }));`);
    await waitFor('nuova scorciatoia', () => run(`return browser.commands.getAll().then((all) => all.some((c) => c.shortcut === 'Alt+Shift+Z'))`));
    await click('Ripristina le predefinite');
    await waitFor('predefinita', () => run(`return browser.commands.getAll().then((all) => all.some((c) => c.shortcut === 'Alt+Shift+X'))`));
  });
  await check('tema applicato alla pagina', async () => {
    await click('Scuro');
    await waitFor('impostazione', () => run(`return browser.storage.local.get('m0t:settings').then((r) => r['m0t:settings']?.theme === 'dark')`));
    await driver.switchTo().window(site);
    await waitFor('tema scuro', () => run(`return document.documentElement.dataset.theme === 'dark'`));
  });
  await check('backup', async () => {
    await driver.switchTo().newWindow('tab');
    await driver.get(`${PAGE}/sidepanel.html`);
    await click('Settings');
    await click('Crea backup');
    const data = JSON.parse(readFileSync(await waitForFile(downloads, /^m0-toolkit-backup-.*\.json$/), 'utf8'));
    assert(Object.keys(data.records).some((k) => k.startsWith('m0t:bookmark:')), 'backup vuoto');
  });
  await check('popup', async () => {
    await driver.get(`${PAGE}/popup.html`);
    await text('Apri la sidebar');
    await shot('popup');
  });

  await driver.quit();
  driver = await launch();
  await check('i dati restano dopo il riavvio', async () => {
    await openThread();
    await waitFor('discussione salvata', () => inPage(`return /salvata/.test(root.querySelector('.m0t-fab').getAttribute('aria-label'))`));
  });
} finally {
  await driver.quit().catch(() => {});
  screen.stop();
  finish();
}
