import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { ARTIFACTS, assert, check, finish, ROOT, sleep, startDisplay, tempDir, THREAD, waitFor, waitForFile } from './helpers.mjs';

const screen = await startDisplay(97);
const profile = tempDir('chrome');
const downloads = tempDir('downloads');
const launch = () =>
  puppeteer.launch({
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
    headless: false,
    pipe: true,
    userDataDir: profile,
    enableExtensions: [join(ROOT, '.output/chrome-mv3')],
    env: { ...process.env, DISPLAY: screen.display },
    args: ['--ozone-platform=x11', '--window-size=1500,1000', '--window-position=0,0', '--no-first-run'],
    defaultViewport: null,
  });

const problems = [];
let browser = await launch();
async function openThread() {
  const page = (await browser.pages())[0] ?? (await browser.newPage());
  page.on('console', (m) => { if (/M0 Toolkit|Content Security|chrome-extension/i.test(m.text())) problems.push(m.text()); });
  const client = await page.createCDPSession();
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
  await page.goto(THREAD, { waitUntil: 'load' });
  await page.bringToFront();
  await page.waitForSelector('m0-toolkit >>> .m0t-fab');
  return page;
}
const extensionId = async () => {
  const worker = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().includes('background.js'));
  return new URL(worker.url()).host;
};
const shadow = (page, selector) => page.evaluate((s) => document.querySelector('m0-toolkit').shadowRoot.querySelector(s)?.textContent, selector);
const clickText = (page, text) => page.locator(`::-p-text(${text})`).click();
const tab = (panel, label) => panel.locator(`nav button[aria-label="${label}"]`).click();
const bodyHas = (panel, text) => waitFor(`"${text}"`, () => panel.evaluate((t) => document.body.innerText.includes(t), text));

try {
  let page = await openThread();
  const id = await extensionId();
  await page.screenshot({ path: join(ARTIFACTS, 'chrome-page.png') });

  await check('pulsante in pagina con stili attivi', async () => {
    const style = await page.evaluate(() => {
      const el = document.querySelector('m0-toolkit').shadowRoot.querySelector('.m0t-fab');
      const { width } = el.getBoundingClientRect();
      return { width, bg: getComputedStyle(el).backgroundColor };
    });
    assert(style.width === 42 && style.bg === 'rgb(31, 27, 72)', JSON.stringify(style));
  });
  await check('il pulsante si nasconde nell’editor esteso', async () => {
    const visible = () => page.evaluate(() => !!document.querySelector('m0-toolkit').shadowRoot.querySelector('.m0t-fab'));
    await page.evaluate(() => document.documentElement.classList.add('writing'));
    await waitFor('nascosto', async () => !(await visible()));
    await page.evaluate(() => document.documentElement.classList.remove('writing'));
    await waitFor('visibile', visible);
  });
  await check('salvataggio dal menu in pagina', async () => {
    await page.locator('m0-toolkit >>> .m0t-fab').click();
    await sleep(200);
    await page.screenshot({ path: join(ARTIFACTS, 'chrome-menu.png') });
    await page.locator('m0-toolkit >>> .m0t-menu button').click();
    await waitFor('notifica', async () => (await shadow(page, '[role=status]'))?.includes('salvata'));
  });
  await check('Alt+Shift+F apre la ricerca rapida', async () => {
    screen.press('alt', 'shift', 'f');
    await waitFor('dialog', () => shadow(page, 'dialog[open]'));
    await sleep(200);
    await page.screenshot({ path: join(ARTIFACTS, 'chrome-search.png') });
    await page.keyboard.press('Escape');
    await waitFor('dialog chiuso', async () => (await shadow(page, 'dialog')) === undefined);
  });
  await check('Alt+Shift+E esporta', async () => {
    screen.press('alt', 'shift', 'e');
    const text = readFileSync(await waitForFile(downloads, /^m0-\d+.*\.md$/), 'utf8');
    assert(/^# .+/.test(text) && /## \d+ commenti/.test(text), text.slice(0, 200));
    return text.match(/## \d+ commenti/)[0].slice(3);
  });
  await check('Alt+Shift+S rimuove e risalva', async () => {
    screen.press('alt', 'shift', 's');
    await waitFor('rimossa', async () => (await shadow(page, '[role=status]'))?.includes('Rimossa'));
    screen.press('alt', 'shift', 's');
    await waitFor('salvata', async () => (await shadow(page, '[role=status]'))?.includes('Discussione salvata'));
  });

  await check('segnalibro del sito e importazione (elenco simulato)', async () => {
    const count = () => page.evaluate(() => document.querySelector('m0-toolkit').shadowRoot.querySelector('[role=status]').textContent);
    // Da ospiti il segnalibro porta al login: si aggiunge una storia come in /saved.
    await page.evaluate(() => {
      const story = document.createElement('article');
      story.className = 'story';
      story.innerHTML = '<a class="headline">Prova</a><div class="meta"><a href="/item/999999/prova" title="22 Dec 2026, 14:54 UTC">ora</a></div><div class="save-share"><button type="button" class="bookmark" id="sim"></button></div>';
      story.querySelector('button').onclick = (e) => setTimeout(() => {
        const next = e.target.cloneNode(); next.onclick = e.target.onclick; next.classList.toggle('marked'); e.target.replaceWith(next);
      }, 100);
      document.querySelector('main').append(story);
    });
    await page.evaluate(() => document.querySelector('#sim').click());
    await waitFor('salvata', async () => (await count()).includes('Salvata anche'));
    await page.evaluate(() => document.querySelector('#sim').click());
    await waitFor('rimossa', async () => (await count()).includes('Rimossa anche'));
    await page.evaluate(() => document.querySelector('#sim').closest('article').remove());
  });

  const isPanel = (t) => t.url().startsWith(`chrome-extension://${id}/sidepanel.html`);
  await check('scorciatoie assegnate da Chrome', async () => {
    const probe = await browser.newPage();
    await probe.goto(`chrome-extension://${id}/popup.html`);
    const list = await probe.evaluate(() => chrome.commands.getAll());
    await sleep(300);
    const missing = list.filter((c) => c.name !== '_execute_action' && !c.shortcut).map((c) => c.name);
    await probe.close();
    await page.bringToFront();
    assert(!missing.length, `non assegnate: ${missing}`);
  });
  await check('Alt+Shift+K apre la sidebar vera', async () => {
    screen.press('alt', 'shift', 'k');
    await browser.waitForTarget(isPanel, { timeout: 5000 });
  });
  if (!browser.targets().some(isPanel)) {
    await page.locator('m0-toolkit >>> .m0t-fab').click();
    await page.evaluate(() => 0);
    const items = await page.$$('m0-toolkit >>> .m0t-menu button');
    await items.at(-1).click();
  }
  const panelTarget = await browser.waitForTarget(isPanel, { timeout: 5000 });
  const panel = await panelTarget.asPage();
  panel.on('console', (m) => { if (m.type() === 'error') problems.push(`sidebar: ${m.text()}`); });
  panel.on('pageerror', (e) => problems.push(`sidebar: ${e.message}`));

  await check('dashboard: vede la discussione aperta ed esporta JSON e HTML', async () => {
    await bodyHas(panel, 'Salvata · Rimuovi');
    await panel.screenshot({ path: join(ARTIFACTS, 'chrome-dashboard.png') });
    for (const [label, ext] of [['JSON', 'json'], ['HTML', 'html']]) {
      await panel.locator(`::-p-xpath(//button[text()="${label}"])`).click();
      await clickText(panel, `Esporta in ${label}`);
      const text = readFileSync(await waitForFile(downloads, new RegExp(`^m0-\\d+.*\\.${ext}$`)), 'utf8');
      if (ext === 'json') assert(JSON.parse(text).thread.comments.length > 50, 'pochi commenti');
      else assert(text.startsWith('<!doctype html>'), text.slice(0, 80));
    }
  });
  await check('Saved Threads: nota e completata', async () => {
    await tab(panel, 'Saved Threads');
    await panel.locator('button[aria-label="Nota e categoria"]').click();
    await panel.locator('textarea').fill('nota di collaudo');
    await panel.locator('button[type=submit]').click();
    await bodyHas(panel, 'nota di collaudo');
    await panel.locator('button[aria-label="Segna come completata"]').click();
    await bodyHas(panel, 'Fatte 1');
    await panel.screenshot({ path: join(ARTIFACTS, 'chrome-saved.png') });
  });
  await check('Smart Search trova per nota', async () => {
    await tab(panel, 'Smart Search');
    await panel.locator('input[type=search]').fill('collaudo');
    await bodyHas(panel, '1 risultato');
    await panel.locator('input[type=search]').fill('zzzz');
    await bodyHas(panel, 'Nessun risultato');
  });
  await check('Thread Tracker registra e segna come letta', async () => {
    await tab(panel, 'Thread Tracker');
    await bodyHas(panel, '1 visita');
    await waitFor('letta', () => panel.$('button[aria-label="Segna come non letta"]'), 15_000);
  });
  await check('Markdown: anteprima e inserimento con conferma (editor simulato)', async () => {
    // Da ospiti l'editor è disabilitato: si aggiunge un modulo come quello usato da controls.js.
    await page.evaluate(() => {
      const form = document.createElement('form');
      form.innerHTML = '<textarea name="text">già scritto</textarea>';
      document.querySelector('.thread-compose').append(form);
    });
    await tab(panel, 'Markdown Tools');
    await panel.locator('textarea').fill('**ciao** `x`\n- uno');
    await waitFor('anteprima', () => panel.$('.m0t-prose strong'));
    await panel.screenshot({ path: join(ARTIFACTS, 'chrome-markdown.png') });
    await clickText(panel, 'Inserisci nella pagina');
    await bodyHas(panel, 'resta al suo posto');
    await panel.locator('::-p-xpath(//button[text()="Inserisci"])').click();
    const value = await waitFor('testo inserito', () => page.$eval('form textarea[name=text]', (e) => e.value.includes('ciao') && e.value));
    assert(value.includes('già scritto'), value);
  });
  await check('Code Formatter formatta TypeScript con Prettier', async () => {
    await tab(panel, 'Code Formatter');
    await panel.locator('textarea').fill('interface A{b:string}\nconst x:A={b:"1"}');
    await bodyHas(panel, 'Automatico (TypeScript)');
    await clickText(panel, 'Formatta');
    await waitFor('formattato', () => panel.$eval('textarea', (e) => e.value.includes('const x: A = { b: "1" };')));
    await panel.screenshot({ path: join(ARTIFACTS, 'chrome-code.png') });
  });
  await check('tema, accento e Focus Mode agiscono sulla pagina', async () => {
    await tab(panel, 'Settings');
    await clickText(panel, 'Scuro');
    await panel.locator('button[aria-label="Terminale"]').click();
    await panel.locator('::-p-xpath(//label[text()="Focus Mode"])').click();
    const read = () => page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      return {
        theme: document.documentElement.dataset.theme, active: css.getPropertyValue('--active').trim(),
        header: getComputedStyle(document.querySelector('header')).display, saved: localStorage.getItem('theme'),
      };
    });
    const state = await waitFor('tema', async () => { const s = await read(); return s.theme === 'dark' && s.header === 'none' && s; });
    assert(state.active !== '#c2b6ff' && state.saved === null, JSON.stringify(state));
    const widths = await page.evaluate(() => ['.lead h1', '.comment .body'].map((q) => document.querySelector(q).getBoundingClientRect().width));
    await sleep(200);
    await page.screenshot({ path: join(ARTIFACTS, 'chrome-focus-dark.png') });
    assert(widths.every((w) => w > 400), `testo compresso: ${widths}`);
    await panel.screenshot({ path: join(ARTIFACTS, 'chrome-settings.png'), fullPage: true });
    await panel.locator('::-p-xpath(//label[text()="Focus Mode"])').click();
  });
  await check('backup, cancellazione e ripristino', async () => {
    await clickText(panel, 'Crea backup');
    const file = await waitForFile(downloads, /^m0-toolkit-backup-.*\.json$/);
    await clickText(panel, 'Cancella tutti i dati');
    await clickText(panel, 'Confermi? Non si può annullare');
    await bodyHas(panel, '0 salvate e');
    await (await panel.$('input[type=file]')).uploadFile(file);
    await clickText(panel, 'Unisci ai dati attuali');
    await bodyHas(panel, '1 salvate e');
  });
  await check('popup', async () => {
    const popup = await browser.newPage();
    await popup.setViewport({ width: 380, height: 600 });
    await popup.goto(`chrome-extension://${id}/popup.html`);
    await bodyHas(popup, 'Apri la sidebar');
    await popup.screenshot({ path: join(ARTIFACTS, 'chrome-popup.png'), fullPage: true });
    await popup.close();
  });

  await browser.close();
  browser = await launch();
  await check('i dati restano dopo il riavvio', async () => {
    page = await openThread();
    const label = await waitFor('stato', () => page.$eval('m0-toolkit >>> .m0t-fab', (e) => /salvata/.test(e.ariaLabel) && e.ariaLabel));
    assert(await page.evaluate(() => document.documentElement.dataset.theme === 'dark'), 'tema perso');
    return label;
  });
  await check('nuovi commenti segnalati nella home reale', async () => {
    const ext = await browser.newPage();
    await ext.goto(`chrome-extension://${id}/popup.html`);
    const recorded = await ext.evaluate(async () => Object.entries(await chrome.storage.local.get(null)).find(([k]) => k.startsWith('m0t:visit:'))[1].commentCount);
    assert(recorded > 0, `conteggio non registrato: ${recorded}`);
    await page.goto('https://macchinazero.com/', { waitUntil: 'load' });
    const row = await page.evaluate(() => {
      const link = [...document.querySelectorAll('article.story:not(.pinned) a.discussion')].find((a) => parseInt(a.textContent) > 2);
      return { url: link.href, id: link.href.match(/item\/(\d+)/)[1], n: parseInt(link.textContent) };
    });
    await ext.evaluate((r) => chrome.storage.local.set({ [`m0t:visit:${r.id}`]: {
      id: r.id, title: 'x', url: r.url, category: '', firstVisitAt: 1, lastVisitAt: 1, visits: 1, read: true, commentCount: r.n - 2 } }), row);
    await waitFor('etichetta', () => page.evaluate((url) =>
      getComputedStyle([...document.querySelectorAll('a.discussion')].find((a) => a.href === url), '::after').content.includes('2'), row.url));
    await page.bringToFront();
    await page.screenshot({ path: join(ARTIFACTS, 'chrome-new.png') });
    await ext.close();
  });
  await check('sidebar: nuovi commenti e filtro "I miei thread" (accesso simulato)', async () => {
    const ext = await browser.newPage();
    await ext.setViewport({ width: 360, height: 700 });
    await ext.goto(`chrome-extension://${id}/sidepanel.html`);
    await tab(ext, 'Thread Tracker');
    await clickText(ext, 'I miei thread');
    await bodyHas(ext, 'Nessun tuo thread');
    // Da ospiti manca il nome: si completa l'intestazione prima che parta il content script.
    const seeded = await ext.evaluate(async () => Object.values(await chrome.storage.local.get(null)).find((v) => v?.title === 'x').id);
    await page.evaluateOnNewDocument((storyId) => addEventListener('DOMContentLoaded', () => {
      const story = [...document.querySelectorAll('article.story')].find((s) => s.querySelector(`a.discussion[href^="/item/${storyId}/"]`));
      const login = document.querySelector('header a.login');
      if (!story || !login) return;
      const name = document.createElement('span');
      name.textContent = story.querySelector('a.author > span:not(.mod-badge)').textContent;
      login.setAttribute('href', '/account');
      login.replaceChildren(name);
    }), seeded);
    await page.bringToFront();
    await page.goto('https://macchinazero.com/', { waitUntil: 'load' });
    await ext.bringToFront();
    await bodyHas(ext, '+2 nuovi');
    const rows = await ext.evaluate(() => document.querySelectorAll('li.m0t-row').length);
    await ext.screenshot({ path: join(ARTIFACTS, 'chrome-mine.png') });
    await ext.setViewport({ width: 240, height: 700 });
    assert(await ext.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'la sidebar esce dal bordo a 240px');
    await ext.screenshot({ path: join(ARTIFACTS, 'chrome-mine-240.png') });
    assert(rows === 1, `righe: ${rows}`);
    await ext.close();
  });
  await check('nessun errore in console', () => assert(!problems.length, problems.join(' | ')));
} finally {
  await browser.close().catch(() => {});
  screen.stop();
  finish();
}
