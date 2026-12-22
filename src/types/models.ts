import * as z from 'zod/mini';
import { THREAD_URL } from '../services/macchinazero/urls';

// Le pagine dell'estensione vietano eval: niente validatori compilati a runtime.
z.config({ jitless: true });

const id = z.string().check(z.regex(/^\d{1,19}$/));
const threadUrl = z.string().check(z.regex(THREAD_URL));
const title = z.string().check(z.minLength(1), z.maxLength(500));
const time = z.number().check(z.nonnegative());
const category = z.string().check(z.maxLength(40));

export const BookmarkSchema = z.object({
  id,
  title,
  url: threadUrl,
  author: z.optional(z.string()),
  category,
  note: z.string().check(z.maxLength(5000)),
  status: z.enum(['open', 'done']),
  savedAt: time,
  updatedAt: time,
});
export type Bookmark = z.infer<typeof BookmarkSchema>;

export const VisitSchema = z.object({
  id,
  title,
  url: threadUrl,
  category,
  firstVisitAt: time,
  lastVisitAt: time,
  visits: z.number().check(z.positive()),
  read: z.boolean(),
  /** Commenti presenti all'ultima visita. */
  commentCount: z.optional(z.number().check(z.nonnegative())),
  /** Commenti visti dopo, in un elenco del sito. */
  latestCount: z.optional(z.number().check(z.nonnegative())),
  /** Pubblicata dall'utente: si salva solo questo, mai il nome. */
  mine: z.optional(z.boolean()),
});
export type Visit = z.infer<typeof VisitSchema>;

export const EXPORT_FORMATS = ['markdown', 'json', 'html'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

// Ogni campo ha un fallback: un valore corrotto non deve azzerare gli altri.
export const SettingsSchema = z.object({
  theme: z.catch(z.enum(['site', 'light', 'dark']), 'site'),
  accent: z.catch(z.nullable(z.string().check(z.regex(/^#[0-9a-f]{6}$/i))), null),
  textScale: z.catch(z.number().check(z.minimum(0.85), z.maximum(1.5)), 1),
  reduce: z.catch(z.boolean(), false),
  focus: z.catch(z.boolean(), false),
  trackHistory: z.catch(z.boolean(), true),
  autoRead: z.catch(z.boolean(), true),
  showButton: z.catch(z.boolean(), true),
  showNew: z.catch(z.boolean(), true),
  syncBookmarks: z.catch(z.boolean(), true),
  buttonSide: z.catch(z.enum(['right', 'left']), 'right'),
  exportFormat: z.catch(z.enum(EXPORT_FORMATS), 'markdown'),
  exportComments: z.catch(z.boolean(), true),
  selectors: z.catch(z.record(z.string(), z.string()), {}),
});
export type Settings = z.infer<typeof SettingsSchema>;
export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

export const DraftsSchema = z.object({
  markdown: z.catch(z.string(), ''),
  code: z.catch(z.string(), ''),
});
export type Drafts = z.infer<typeof DraftsSchema>;
export const EMPTY_DRAFTS: Drafts = { markdown: '', code: '' };

export const BackupSchema = z.object({
  app: z.literal('m0-toolkit'),
  kind: z.literal('backup'),
  schemaVersion: z.number().check(z.positive()),
  exportedAt: z.string(),
  records: z.record(z.string(), z.unknown()),
});
export type Backup = z.infer<typeof BackupSchema>;

/** Dati della discussione aperta, letti dal DOM. */
export interface ThreadMeta {
  id: string;
  title: string;
  url: string;
  category: string;
  externalUrl?: string;
  author?: string;
  publishedAt?: string;
  commentCount?: number;
}

export interface RichText {
  markdown: string;
  html: string;
}

export interface ThreadComment extends RichText {
  id: string;
  parentId: string | null;
  depth: number;
  author?: string;
  publishedAt?: string;
  url: string;
}

export interface ThreadExport extends ThreadMeta {
  body: RichText;
  comments: ThreadComment[];
  /** Vero quando la pagina mostra solo una parte dei commenti. */
  partial: boolean;
}
