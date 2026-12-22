# M0 Toolkit

Estensione per Chrome e Firefox che aggiunge a [Macchina Zero](https://macchinazero.com) salvataggi, cronologia, ricerca locale, strumenti di scrittura, temi ed esportazione. Tutti i dati restano nel browser: nessun backend, database o account.

Progetto indipendente, non affiliato a Macchina Zero.

## Funzionalità

| Modulo | Cosa fa |
| --- | --- |
| **Quick Save** | L'icona segnalibro del sito salva anche qui, pure dagli elenchi; dalla pagina `/saved` il pulsante M0 importa i preferiti esistenti. Salva titolo, URL e data. Note, categoria (di base la community), stato aperta/completata, rimozione con annullamento. |
| **Thread Tracker** | Registra le discussioni che apri (massimo 1000), con ultima visita e stato letto/non letto. Negli elenchi del sito segnala i commenti arrivati da allora ("+3 nuovi") e li riporta nella sidebar, anche in Saved Threads. Il filtro "I miei thread" raccoglie quelli pubblicati da te. Mai nelle finestre private. |
| **Smart Search** | Cerca per titolo, URL e note tra salvati e cronologia, con filtri. **Non** cerca in tutto il sito. |
| **Markdown Tools** | Editor con anteprima secondo la [sintassi del sito](https://macchinazero.com/about#formatting), limiti di caratteri, copia e inserimento nella pagina previa conferma. |
| **Code Formatter** | Prettier per JavaScript, TypeScript, HTML, CSS e JSON. Evidenziazione e riconoscimento anche per Python e Bash, per i quali ripulisce solo gli spazi. |
| **Quick Navigation** | Scorciatoie configurabili e ricerca rapida in pagina. |
| **Theme Customizer** | Tema, accento (corretto per il contrasto), dimensione del testo, elementi ridotti, Focus Mode. |
| **Export Tools** | Markdown, JSON e HTML con autore, date e commenti presenti nella pagina. |

### Scorciatoie predefinite

| Azione | Chrome | Firefox |
| --- | --- | --- |
| Salva o rimuovi la discussione | Alt+Shift+S | Alt+Shift+D |
| Apri Toolkit | Alt+Shift+K | Alt+Shift+K |
| Ricerca rapida | Alt+Shift+F | Alt+Shift+L |
| Esporta | Alt+Shift+E | Alt+Shift+X |

Sono diverse perché alcuni tasti sono occupati: Chrome usa Alt+Shift+T per la barra degli strumenti, e Firefox apre i propri menu con Alt+Shift+S, T, F ed E. Si cambiano in **Settings → Scorciatoie** (Firefox) o in `chrome://extensions/shortcuts` (Chrome).

## Screenshot

Da aggiungere prima della pubblicazione. `npm run test:e2e:chrome` ne genera di aggiornati in `tests/e2e/artifacts/`.

## Requisiti

- Chrome o Chromium 116+, oppure Firefox 140+
- Per compilare: Node.js 22+ e npm

## Installazione manuale

Scarica ed estrai lo zip del tuo browser dalla pagina [Releases](https://github.com/onrush77/m0-toolkit/releases), oppure compila l'estensione con `npm install` e `npm run build`.

**Chrome:** apri `chrome://extensions`, attiva **Modalità sviluppatore**, scegli **Carica estensione non pacchettizzata** e seleziona la cartella estratta (o `.output/chrome-mv3`).

**Firefox (temporanea):** apri `about:debugging#/runtime/this-firefox`, scegli **Carica componente aggiuntivo temporaneo** e seleziona `manifest.json` nella cartella estratta (o in `.output/firefox-mv3`). Firefox la rimuove alla chiusura.

**Firefox (permanente):** le versioni normali richiedono la firma di Mozilla: carica lo zip su [addons.mozilla.org](https://addons.mozilla.org/developers/).

Ricarica le schede di Macchina Zero già aperte.

## Configurazione

Tutto si regola in **Settings** nella sidebar. In **Avanzate** puoi verificare e sostituire i selettori CSS usati per leggere la pagina, se il sito cambia struttura.

Prima di pubblicare su AMO, scegli il tuo ID in `wxt.config.ts` (`gecko.id`): dopo la prima pubblicazione non si può più cambiare.

## Sviluppo

```bash
npm install
npm run dev            # Chrome con ricarica automatica
npm run dev:firefox
npm run build:chrome   # .output/chrome-mv3
npm run build:firefox  # .output/firefox-mv3
npm run zip            # pacchetti in .output/
```

Struttura: `entrypoints/` contiene background, popup, sidebar e content script; `src/modules/` le funzionalità; `src/services/` storage, adapter del browser e lettura del sito. I selettori del sito stanno solo in `src/services/macchinazero/selectors.ts`.

Per cambiare il formato dei dati, aggiungi una funzione in `src/services/storage/migrations.ts` e incrementa `SCHEMA_VERSION`: vale sia per l'archivio sia per i vecchi backup.

## Test

```bash
npm run typecheck
npm test
npm run test:e2e:chrome
npm run test:e2e:firefox
npm run lint:firefox
```

I test e2e girano solo su Linux e aprono il sito reale, in sola lettura e senza accesso. Richiedono la build aggiornata, Xvfb, Python 3, `zip`, Chromium e, per Firefox, geckodriver e una versione ESR. Percorsi e discussione si cambiano con `CHROMIUM`, `FIREFOX` e `M0_THREAD`.

## Differenze tra browser

| | Chrome | Firefox |
| --- | --- | --- |
| Background | service worker | event page |
| Sidebar | `sidePanel` | `sidebarAction` |
| "Apri Toolkit" dal pulsante in pagina | apre la sidebar | apre una scheda: Firefox non consente la sidebar da lì. Popup e scorciatoia la aprono. |
| Accesso al sito | concesso all'installazione | revocabile: il popup lo richiede se manca |

## Verifiche sul sito reale

Il 22 dicembre 2026, con un account e senza pubblicare nulla, sono stati controllati:

- il selettore dell'editor in commenti, risposte, storie ed editor esteso;
- lo stesso metodo di inserimento usato dall'estensione, in un commento e in una storia: il sito aggiorna contatore e prezzo;
- Focus Mode ed elementi ridotti.

Restano da provare:

- il passaggio completo **sidebar → "Inserisci nella pagina"** con l'accesso effettuato: i test automatici lo coprono su un modulo simulato;
- i **commenti eliminati o nascosti** nell'esportazione: nessuna pagina analizzata ne conteneva.

L'anteprima Markdown è una reimplementazione delle regole documentate: nei casi limite può differire dal sito.

### Nuovi commenti e thread propri

L'estensione non controlla il sito in background: nella sidebar il conteggio si aggiorna quando la discussione compare in un elenco che apri. Serve almeno una visita registrata. I tuoi thread vengono riconosciuti quando li apri con l'accesso effettuato, o quando ricompaiono in un elenco dopo una visita; quelli anonimi no.

### Preferiti del sito

M0 Toolkit segue i clic sull'icona segnalibro, ma non modifica mai i preferiti dell'account: rimuovere da Saved Threads non tocca il sito. Togliendo il segnalibro sul sito, la discussione resta in Saved Threads se ha una nota. I segnalibri dei commenti non vengono seguiti. Si disattiva in **Settings → In pagina**.

## Privacy

Testo completo in [PRIVACY.md](PRIVACY.md).

- Nessuna richiesta di rete da parte dell'estensione, nessuna telemetria.
- Permessi: `storage`, `sidePanel` (solo Chrome) e accesso a `https://macchinazero.com/*`.
- L'esportazione legge solo ciò che è già nella pagina.
- I dati sono in `storage.local`, non cifrati: chi usa il tuo profilo del browser può leggerli. Anche i backup sono in chiaro.
- **Cancella tutti i dati** svuota l'archivio, impostazioni comprese.

## Roadmap

- Screenshot e pubblicazione sugli store
- Interfaccia in inglese

## Contributi

Apri una issue prima di modifiche ampie. Ogni modifica deve superare `npm run typecheck` e `npm test`. Non aggiungere richieste di rete, endpoint non documentati o selettori fuori da `selectors.ts`.

## Licenza

[MIT](LICENSE)
