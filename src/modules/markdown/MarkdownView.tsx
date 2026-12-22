import {
  Bold, ClipboardCopy, Code, CornerDownLeft, Heading2, Heading3, Italic, Link, List, ListOrdered, Quote, SquareCode, Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useToast } from '../../components/toast';
import { Button, ConfirmButton, IconButton, Notice, Segmented } from '../../components/ui';
import { useDraft } from '../../hooks/useDraft';
import { sendToActivePage } from '../../services/browser/messages';
import type { ComposerInfo } from '../../services/macchinazero/composer';
import type { Library } from '../../services/storage/repository';
import { AppError } from '../../utils/errors';
import { copyText } from '../../utils/files';
import { charCount } from '../../utils/text';
import { applyMarkdown, type MarkdownAction } from './edit';
import { LIMITS, renderMarkdown, usesStoryOnlySyntax, type PostKind } from './render';

const TOOLS: { action: MarkdownAction; icon: LucideIcon; label: string; key?: string; storyOnly?: true }[] = [
  { action: 'bold', icon: Bold, label: 'Grassetto (Ctrl+B)', key: 'b' },
  { action: 'italic', icon: Italic, label: 'Corsivo (Ctrl+I)', key: 'i' },
  { action: 'heading', icon: Heading2, label: 'Titolo', storyOnly: true },
  { action: 'subheading', icon: Heading3, label: 'Sottotitolo', storyOnly: true },
  { action: 'bullets', icon: List, label: 'Elenco puntato' },
  { action: 'numbers', icon: ListOrdered, label: 'Elenco numerato', storyOnly: true },
  { action: 'link', icon: Link, label: 'Link' },
  { action: 'quote', icon: Quote, label: 'Citazione' },
  { action: 'code', icon: Code, label: 'Codice in linea' },
  { action: 'codeblock', icon: SquareCode, label: 'Blocco di codice' },
];

export function MarkdownView({ library }: { library: Library }) {
  const toast = useToast();
  const [text, setText] = useDraft('markdown', library.drafts.markdown);
  const [kind, setKind] = useState<PostKind>('comment');
  const [target, setTarget] = useState<ComposerInfo | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const selection = useRef<[number, number] | null>(null);
  const preview = useMemo(() => renderMarkdown(text, kind), [text, kind]);
  const length = charCount(text);
  const over = length > LIMITS[kind];

  // React sposta il cursore in fondo quando cambia il valore: va rimesso a posto.
  useLayoutEffect(() => {
    if (!selection.current || !editor.current) return;
    editor.current.focus();
    editor.current.setSelectionRange(...selection.current);
    selection.current = null;
  });

  const apply = (action: MarkdownAction) => {
    const el = editor.current;
    if (!el) return;
    const next = applyMarkdown({ text, start: el.selectionStart, end: el.selectionEnd }, action);
    selection.current = [next.start, next.end];
    setText(next.text);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const tool = TOOLS.find((t) => t.key === event.key.toLowerCase());
    if (!tool) return;
    event.preventDefault();
    apply(tool.action);
  };
  const findTarget = () =>
    toast.run(async () => {
      const { composer } = await sendToActivePage('page/info', undefined);
      if (!composer) {
        throw new AppError('no-composer', 'Nessun editor aperto nella pagina. Accedi e apri un commento, una risposta o una storia.');
      }
      setTarget(composer);
    });

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <Segmented
        label="Tipo di testo"
        value={kind}
        options={[{ value: 'comment', label: 'Commento' }, { value: 'story', label: 'Storia' }]}
        onChange={setKind}
      />
      <div>
        <div role="toolbar" aria-label="Formattazione" className="flex flex-wrap">
          {TOOLS.map((t) => {
            const off = t.storyOnly && kind === 'comment';
            return (
              <IconButton
                key={t.action}
                icon={t.icon}
                label={off ? `${t.label}: solo nelle storie` : t.label}
                disabled={off}
                onClick={() => apply(t.action)}
              />
            );
          })}
        </div>
        <textarea
          ref={editor}
          className="m0t-input font-mono!"
          rows={10}
          aria-label="Testo Markdown"
          placeholder="Scrivi in Markdown…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <p className={`mt-1 font-mono text-xs ${over ? 'text-voted' : 'text-muted'}`}>
          {length.toLocaleString('it-IT')} / {LIMITS[kind].toLocaleString('it-IT')} caratteri{over && ' · troppo lungo per il sito'}
        </p>
      </div>
      {kind === 'comment' && usesStoryOnlySyntax(text) && (
        <Notice>Titoli, elenchi numerati e divisori funzionano solo nelle storie: nei commenti restano testo.</Notice>
      )}
      {target ? (
        <Notice>
          <p>
            Destinazione: {target.label}. Il testo va dove hai lasciato il cursore, oppure in fondo.{' '}
            {target.hasText ? 'Ciò che hai già scritto resta al suo posto.' : 'L’editor è vuoto.'}
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setTarget(null);
                void toast.run(() => sendToActivePage('page/insert', { text }), 'Testo inserito: rileggilo prima di pubblicare');
              }}
            >
              Inserisci
            </Button>
            <Button onClick={() => setTarget(null)}>Annulla</Button>
          </div>
        </Notice>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={ClipboardCopy} disabled={!text} onClick={() => void toast.run(() => copyText(text), 'Markdown copiato')}>
            Copia
          </Button>
          <Button icon={CornerDownLeft} disabled={!text} onClick={() => void findTarget()}>Inserisci nella pagina</Button>
          <ConfirmButton icon={Trash2} confirm="Confermi?" disabled={!text} onConfirm={() => setText('')}>Svuota</ConfirmButton>
        </div>
      )}
      <section aria-label="Anteprima">
        <h2 className="mb-1.5 font-mono text-sm font-bold text-muted">Anteprima</h2>
        {text.trim() ? (
          // renderMarkdown fa l'escape di tutto il testo e genera solo tag noti.
          <div className="m0t-prose" dangerouslySetInnerHTML={{ __html: preview }} />
        ) : (
          <p className="text-sm text-muted">L’anteprima compare mentre scrivi.</p>
        )}
      </section>
    </div>
  );
}
