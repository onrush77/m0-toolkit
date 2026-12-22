import { storage } from '../../services/storage/adapter';
import { KEYS } from '../../services/storage/keys';

export const VIEWS = ['dashboard', 'saved', 'tracker', 'search', 'markdown', 'code', 'settings'] as const;
export type View = (typeof VIEWS)[number];

const toView = (value: unknown): View => (VIEWS.includes(value as View) ? (value as View) : 'dashboard');

/** Vista della sidebar: è nell'archivio perché la scelgono anche popup e pagina. */
export const requestView = (view: View): Promise<void> => storage.set({ [KEYS.view]: view });
export const readView = async (): Promise<View> => toView((await storage.get(KEYS.view))[KEYS.view]);
