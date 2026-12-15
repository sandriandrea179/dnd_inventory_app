# Zaino D&D — Inventario a Griglia

Applicazione web mobile-first (**PWA**) per gestire l'inventario a griglia dei personaggi di **Dungeons & Dragons**, installabile su **Android** e **iPhone**, completamente offline e senza registrazione o login.

---

## Funzionalità Principali

- **Multi-personaggio locale**: crea più personaggi (nome, razza, classe, livello, colore) e gestisci per ciascuno un inventario dedicato, salvato sul dispositivo (`localStorage`).
- **Griglia tattica a slot**: gli oggetti occupano dimensioni `L×A` configurabili e possono essere spostati liberamente e ruotati di **90°** per ottimizzare lo spazio.
- **Interazione pensata per smartphone**:
  - **Tap rapido** su un oggetto: apre la scheda dettagliata con descrizione, quantità/divisione pila (per consumabili impilabili) e **note personali**.
  - **Pressione prolungata**: trascinamento fluido tra contenitori con anteprima delle caselle libere/occupate e **tasto dedicato `Ruota 90°`** (utilizzabile sia durante il trascinamento a due mani sia in modalità sposta a una mano).
  - **Ordina**: compattazione automatica degli oggetti all'interno di un contenitore.
- **Zaino base + Borse aggiuntive**: ogni personaggio parte con lo zaino standard e può aggiungere altre borse (es. *Borsa Conservante*, *Bandoliera per Pozioni*, *Bisaccia da Cintura*) tramite il tasto dedicato **Aggiungi borse**, con limite di **1 esemplare per tipo per personaggio**.
- **Catalogo e Borse configurabili da JSON**: l'elenco preconfigurato degli oggetti e delle borse vive in file JSON locali modificabili senza toccare il codice, con supporto aggiuntivo per creare **oggetti personalizzati** direttamente in app.
- **Backup portatile**: esportazione e importazione completa dei personaggi in formato JSON.

---

## Stack Tecnologico

- **React 19** + **TypeScript**
- **Vite 6**
- **Lucide React** (icone)
- **Vitest** (test unitari sul motore della griglia)
- **PWA** (`manifest.webmanifest` + `sw.js` + icone PNG per Android e iOS)

---

## Struttura Principale

- `public/data/items.json` — Catalogo locale degli oggetti D&D
- `public/data/bags.json` — Elenco delle borse e dei contenitori selezionabili
- `src/utils/gridEngine.ts` — Motore di posizionamento, collisioni, rotazione, stack e limiti borse
- `src/components/` — Schermate lista personaggi, griglie impilate, scheda oggetto, modali aggiunta oggetti/borse
- `docs/MANUALE_SVILUPPO.md` — Manuale tecnico completo per personalizzazione, architettura e deploy

---

## Avvio Rapido

```bash
# 1. Installa le dipendenze
npm install

# 2. Avvia il server di sviluppo (accessibile anche da telefono sulla stessa Wi-Fi)
npm run dev

# 3. Esegui i test unitari
npm test

# 4. Genera la build di produzione in dist/
npm run build
```

Per approfondire la personalizzazione dei file JSON, il funzionamento interno e l'installazione su **Android** e **iPhone**, consulta il [Manuale di Sviluppo](docs/MANUALE_SVILUPPO.md).
