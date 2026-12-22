export type ErrorCode =
  | 'storage'
  | 'quota'
  | 'schema-too-new'
  | 'invalid-backup'
  | 'no-page'
  | 'no-thread'
  | 'no-composer'
  | 'context-lost'
  | 'format'
  | 'unsupported'
  | 'unknown';

/** Errore con un messaggio già pronto per l'utente. */
export class AppError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'AppError';
    this.code = code;
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const text = error instanceof Error ? error.message : String(error);
  if (/context invalidated|dead object/i.test(text)) {
    return new AppError('context-lost', 'L’estensione è stata aggiornata: ricarica la pagina.', error);
  }
  if (/quota/i.test(text)) {
    return new AppError('quota', 'Spazio locale esaurito: cancella la cronologia o qualche salvataggio.', error);
  }
  return new AppError('unknown', `Qualcosa è andato storto: ${text}`, error);
}

/** Punto unico di log: solo console, nessuna telemetria. */
export function reportError(error: unknown): AppError {
  const appError = toAppError(error);
  console.error('[M0 Toolkit]', appError.code, appError.message, appError.cause ?? '');
  return appError;
}
