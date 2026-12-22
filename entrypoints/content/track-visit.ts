import { recordVisit, setRead } from '../../src/modules/tracker/tracker';
import { isIncognito } from '../../src/services/browser/api';
import { readThread, readUsername } from '../../src/services/macchinazero/page';
import type { Selectors } from '../../src/services/macchinazero/selectors';
import { storage } from '../../src/services/storage/adapter';
import { KEYS } from '../../src/services/storage/keys';
import type { Settings } from '../../src/types/models';
import { reportError } from '../../src/utils/errors';

const READ_AFTER = 10;

/** Registra la visita quando la pagina è davvero in vista, mai in privato. */
export function trackCurrentThread(selectors: Selectors, settings: Settings): void {
  const thread = readThread(document, location.href, selectors);
  if (!thread || !settings.trackHistory || isIncognito()) return;

  const username = readUsername(document, selectors);
  const mine = !!username && thread.author === username;
  let seconds = 0;
  let recorded = false;
  const tick = async () => {
    if (document.hidden) return;
    if (!recorded) {
      recorded = true;
      await recordVisit({ ...thread, mine });
      if (!settings.autoRead) stop();
      return;
    }
    if (++seconds < READ_AFTER) return;
    stop();
    await setRead(thread.id, true);
  };
  const run = () => void tick().catch((error: unknown) => {
    stop();
    reportError(error);
  });
  const timer = setInterval(run, 1000);
  // Una scelta manuale (o la cancellazione) durante la visita ha la precedenza.
  const unsubscribe = storage.subscribe((keys) => {
    if (seconds > 0 && keys.includes(KEYS.visit + thread.id)) stop();
  });
  function stop() {
    clearInterval(timer);
    unsubscribe();
  }
  run();
}
