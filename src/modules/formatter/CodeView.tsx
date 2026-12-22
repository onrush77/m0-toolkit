import { ClipboardCopy, FileCode, NotebookPen, WandSparkles } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { useToast } from '../../components/toast';
import { Button, Select } from '../../components/ui';
import { useDraft } from '../../hooks/useDraft';
import { updateDrafts, type Library } from '../../services/storage/repository';
import { copyText } from '../../utils/files';
import { fencedCode } from '../exporter/rich-text';
import { detectLanguage, formatCode, highlight, LANGUAGE_KEYS, LANGUAGES, type Language } from './formatter';

export function CodeView({ library, openMarkdown }: { library: Library; openMarkdown: () => void }) {
  const toast = useToast();
  const [code, setCode] = useDraft('code', library.drafts.code);
  const [choice, setChoice] = useState<Language | 'auto'>('auto');
  const [busy, setBusy] = useState(false);
  const shown = useDeferredValue(code);
  const detected = useMemo(() => detectLanguage(shown), [shown]);
  const language = choice === 'auto' ? detected : choice;
  const html = useMemo(() => (language ? highlight(shown, language) : null), [shown, language]);
  const block = () => fencedCode(code, language ? LANGUAGES[language].fence : '');

  const format = async () => {
    if (!language) return;
    setBusy(true);
    const success = LANGUAGES[language].prettier ? 'Codice formattato' : 'Spazi ripuliti';
    await toast.run(async () => setCode(await formatCode(code, language)), success);
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <Select
        label="Linguaggio"
        value={choice}
        options={[
          { value: 'auto', label: `Automatico${choice === 'auto' && detected ? ` (${LANGUAGES[detected].label})` : ''}` },
          ...LANGUAGE_KEYS.map((value) => ({ value, label: LANGUAGES[value].label })),
        ]}
        onChange={setChoice}
      />
      <textarea
        className="m0t-input font-mono!"
        rows={10}
        spellCheck={false}
        aria-label="Codice"
        placeholder="Incolla il codice…"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      {code.trim() && !language && <p className="text-sm text-muted">Linguaggio non riconosciuto: sceglilo dall’elenco.</p>}
      {language && !LANGUAGES[language].prettier && (
        <p className="text-sm text-muted">
          Per {LANGUAGES[language].label} non c’è un formattatore: tolgo solo gli spazi a fine riga e le righe vuote ai bordi.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" icon={WandSparkles} disabled={!code.trim() || !language || busy} onClick={() => void format()}>
          {busy ? 'Formatto…' : language && !LANGUAGES[language].prettier ? 'Ripulisci' : 'Formatta'}
        </Button>
        <Button icon={ClipboardCopy} disabled={!code} onClick={() => void toast.run(() => copyText(code), 'Codice copiato')}>Copia</Button>
        <Button icon={FileCode} disabled={!code} onClick={() => void toast.run(() => copyText(block()), 'Blocco Markdown copiato')}>
          Copia come Markdown
        </Button>
        <Button
          icon={NotebookPen}
          disabled={!code}
          onClick={() =>
            void toast
              .run(() => updateDrafts({ markdown: [library.drafts.markdown.trimEnd(), block()].filter(Boolean).join('\n\n') }), 'Blocco aggiunto alla bozza')
              .then((ok) => ok && openMarkdown())
          }
        >
          Aggiungi alla bozza
        </Button>
      </div>
      {code.trim() && (
        <section aria-label="Anteprima">
          <h2 className="mb-1.5 font-mono text-sm font-bold text-muted">Anteprima</h2>
          {html !== null ? (
            // highlight.js fa l'escape del codice prima di aggiungere le classi.
            <pre className="m0t-code"><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
          ) : (
            <pre className="m0t-code"><code>{shown}</code></pre>
          )}
        </section>
      )}
    </div>
  );
}
