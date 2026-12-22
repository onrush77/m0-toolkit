import { noteStory } from '../../src/modules/tracker/tracker';
import { isIncognito } from '../../src/services/browser/api';
import { readStory, readUsername } from '../../src/services/macchinazero/page';
import type { Selectors } from '../../src/services/macchinazero/selectors';
import { loadLibrary } from '../../src/services/storage/repository';

/**
 * Aggiorna le discussioni già in cronologia con ciò che mostra l'elenco aperto:
 * numero di commenti e se sono dell'utente. Una volta per pagina, così due
 * schede con conteggi diversi non si rincorrono. Non aggiunge mai voci nuove.
 */
export async function noteListedStories(doc: Document, sel: Selectors): Promise<void> {
  const { settings, visits } = await loadLibrary();
  if (!settings.trackHistory || isIncognito()) return;
  const known = new Map(visits.map((v) => [v.id, v]));
  const username = readUsername(doc, sel);
  for (const element of doc.querySelectorAll(sel.story)) {
    const story = readStory(element, doc, sel);
    const visit = story && known.get(story.id);
    if (!visit) continue;
    const mine = !!username && story.author === username;
    const counted = story.commentCount !== undefined && story.commentCount !== (visit.latestCount ?? visit.commentCount);
    if (counted || (mine && !visit.mine)) await noteStory(story.id, { commentCount: story.commentCount, mine });
  }
}
