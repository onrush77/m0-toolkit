import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dirname, '../..');
export const THREAD = process.env.M0_THREAD ?? 'https://macchinazero.com/item/8763/nuovo_thread_per_i_feedback';
export const ARTIFACTS = join(ROOT, 'tests/e2e/artifacts');
mkdirSync(ARTIFACTS, { recursive: true });
export const tempDir = (name) => mkdtempSync(join(tmpdir(), `m0t-${name}-`));
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Schermo virtuale privato: i tasti di prova non toccano la sessione dell'utente. */
export async function startDisplay(number) {
  const display = `:${number}`;
  const server = spawn('Xvfb', [display, '-screen', '0', '1500x1000x24', '-nolisten', 'tcp'], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !existsSync(`/tmp/.X11-unix/X${number}`); i++) await sleep(100);
  return {
    display,
    press: (...keys) =>
      execFileSync('python3', [join(ROOT, 'tests/e2e/keys.py'), ...keys], {
        env: { ...process.env, DISPLAY: display },
        encoding: 'utf8',
      }),
    stop: () => server.kill(),
  };
}

export async function waitFor(what, test, timeout = 10_000) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try {
      const value = await test();
      if (value) return value;
    } catch (error) {
      last = error;
    }
    await sleep(100);
  }
  throw new Error(`Tempo scaduto: ${what}${last ? ` (${last.message})` : ''}`);
}

export const waitForFile = (dir, pattern) =>
  waitFor(`file ${pattern}`, () => {
    const name = readdirSync(dir).find((f) => pattern.test(f));
    return name && join(dir, name);
  });

let failed = 0;
export async function check(name, test) {
  try {
    const detail = await test();
    console.log(`ok    ${name}${typeof detail === 'string' ? ` — ${detail}` : ''}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${name} — ${error.message}`);
  }
}
export const finish = () => {
  console.log(failed ? `${failed} verifiche fallite` : 'Tutte le verifiche superate');
  process.exitCode = failed ? 1 : 0;
};
export function assert(value, message) {
  if (!value) throw new Error(message);
}
