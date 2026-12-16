# Manuale di Sviluppo — Zaino D&D (Inventario a Griglia)

Questo documento descrive l'architettura, le configurazioni JSON, i flussi di interazione e le procedure di sviluppo, test e rilascio dell'applicazione **Zaino D&D**, una Progressive Web App (PWA) mobile-first per gestire inventari a griglia per Dungeons & Dragons senza registrazione né server.

---

## 1. Panoramica e Stack Tecnologico

L'app funziona interamente lato client ed è installabile su smartphone Android e iOS tramite browser:

- **Framework UI**: React 19 + TypeScript (`~5.7`)
- **Build tool & Dev server**: Vite 6 (`vite.config.ts`)
- **Icone**: `lucide-react` (`^0.475.0`)
- **Test unitari**: Vitest (`^3.0.5`)
- **Offline / Installabilità**: `public/manifest.webmanifest` + Service Worker manuale `public/sw.js`
- **Persistenza dati**: `localStorage` del browser + esportazione/importazione manuale in JSON

---

## 2. Struttura del Progetto

```text
DnD Inventory App/
├── docs/
│   └── MANUALE_SVILUPPO.md          # Questo manuale
├── public/
│   ├── data/
│   │   ├── bags.json                # Configurazione borse e zaino base
│   │   └── items.json               # Catalogo preconfigurato degli oggetti D&D
│   ├── icons/
│   │   └── icon.svg                 # Icona dell'app (PWA / favicon)
│   ├── manifest.webmanifest         # Metadati PWA per installazione su telefono
│   └── sw.js                        # Service Worker per uso offline
├── src/
│   ├── components/
│   │   ├── AddBagModal.tsx          # Modale "Aggiungi borse" con <select>
│   │   ├── AddItemModal.tsx         # Catalogo ricercabile + creazione oggetto custom
│   │   ├── CharacterListScreen.tsx  # Home multi-personaggio + backup JSON
│   │   ├── InventoryGrid.tsx        # Singola griglia contenitore e rendering oggetti
│   │   ├── InventoryScreen.tsx      # Pagina inventario, drag touch, rotazione e dock
│   │   ├── ItemDetailModal.tsx      # Card oggetto: descrizione, pila, note, azioni
│   │   └── NumberInput.tsx          # Input numerico mobile-friendly senza reset su campo vuoto
│   ├── types/
│   │   └── inventory.ts             # Interfacce TypeScript del dominio
│   ├── utils/
│   │   ├── gridEngine.ts            # Motore di collisione, rotazione, stack e packing
│   │   ├── gridEngine.test.ts       # Test unitari Vitest sul motore griglia
│   │   ├── icons.tsx                # Mappa delle icone disponibili per i JSON
│   │   └── storage.ts               # Gestione localStorage, creazione PG e backup JSON
│   ├── App.tsx                      # Root dell'app e caricamento configurazioni
│   ├── index.css                    # Tema dark-fantasy, layout responsive e griglia
│   ├── main.tsx                     # Entry point e registrazione Service Worker
│   └── vite-env.d.ts                # Tipi client Vite
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 3. Configurazione dei Cataloghi JSON Locali

I file JSON in `public/data/` vengono caricati a runtime tramite `fetchLocalConfig()` (`src/utils/storage.ts`). Possono essere modificati direttamente per aggiungere nuovi oggetti o nuove borse senza dover riscrivere la logica dell'app (in produzione sono serviti dalla cartella `dist/data/`).

### 3.1 Catalogo Oggetti (`public/data/items.json`)

Ogni voce rispetta l'interfaccia `ItemCatalogEntry` (`src/types/inventory.ts`):

| Campo | Tipo | Obbligatorio | Descrizione |
| --- | --- | --- | --- |
| `id` | `string` | Sì | Identificativo univoco (usato anche nei salvataggi dei personaggi). **Non rinominare** un `id` già usato in salvataggi esistenti. |
| `name` | `string` | Sì | Nome visualizzato nella griglia, nel catalogo e nella scheda. |
| `category` | `string` | Sì | Categoria (es. `armi`, `armature`, `pozioni`, `equipaggiamento`, `strumenti`, `magici`, `tesori`). |
| `width` | `number` | Sì | Larghezza in caselle della griglia (orientamento 0°). |
| `height` | `number` | Sì | Altezza in caselle della griglia (orientamento 0°). |
| `description` | `string` | Sì | Descrizione mostrata nella card di dettaglio e nel catalogo. |
| `stackable` | `boolean` | No | Se `true`, più unità identiche si impilano nello stesso spazio. Default: `false`. |
| `maxStack` | `number` | No | Quantità massima per singola pila (usato se `stackable: true`). Default: `99`. |
| `icon` | `string` | Sì | Chiave dell'icona definita in `ICON_MAP` (`src/utils/icons.tsx`). |
| `color` | `string` | No | Colore esadecimale (es. `"#d1384b"`) per bordo e sfondo dell'oggetto. |
| `value` | `string` | No | Valore o rarità indicativa (es. `"50 mo"`, `"Raro"`). |

**Esempio di nuovo oggetto da aggiungere a `items.json`:**
```json
{
  "id": "pozione_invisibilita",
  "name": "Pozione di Invisibilità",
  "category": "pozioni",
  "width": 1,
  "height": 1,
  "description": "Rende invisibile per 1 ora chi la beve.",
  "stackable": true,
  "maxStack": 3,
  "icon": "flask",
  "color": "#6aa8ff",
  "value": "Molto Raro"
}
```

### 3.2 Configurazione Borse e Contenitori (`public/data/bags.json`)

Ogni voce rispetta l'interfaccia `BagConfigEntry` (`src/types/inventory.ts`):

| Campo | Tipo | Obbligatorio | Descrizione |
| --- | --- | --- | --- |
| `id` | `string` | Sì | Tipo univoco del contenitore. Ogni personaggio può possedere **al massimo 1 contenitore per ciascun `id`**. |
| `name` | `string` | Sì | Nome mostrato nella `<select>` di `Aggiungi borse` e nell'intestazione della griglia. |
| `description` | `string` | Sì | Descrizione mostrata nell'anteprima della modale `AddBagModal`. |
| `width` | `number` | Sì | Numero di colonne della griglia (su mobile valori `<= 6` evitano lo scroll orizzontale; oltre `7` attiva lo scroll interno). |
| `height` | `number` | Sì | Numero di righe della griglia. |
| `isDefault` | `boolean` | No | Se `true`, identifica lo zaino iniziale assegnato automaticamente alla creazione di ogni personaggio (non apparirà nella `<select>` di aggiunta e non è eliminabile). |
| `icon` | `string` | Sì | Chiave icona da `src/utils/icons.tsx`. |
| `color` | `string` | No | Colore accento dell'intestazione contenitore. |
| `allowedCategories` | `string[]` | No | Se valorizzato (es. `["pozioni"]`), limita il contenitore alle sole categorie elencate. Se omesso o vuoto, accetta qualsiasi oggetto. |

### 3.3 Chiavi Icone Disponibili (`src/utils/icons.tsx`)

Valori supportati per il campo `icon`:
`sword`, `swords`, `axe`, `bow`, `target`, `wand`, `shield`, `shield-alert`, `shirt`, `crown`, `flask`, `droplets`, `flame`, `utensils`, `link`, `anchor`, `lamp`, `tent`, `wrench`, `key`, `heart-pulse`, `book`, `sparkles`, `scroll`, `gem`, `coins`, `backpack`, `briefcase`, `package`.

Per aggiungere una nuova icona: importarla da `lucide-react` dentro `src/utils/icons.tsx` e registrarla in `ICON_MAP`.

---

## 4. Motore di Griglia e Regole di Business (`src/utils/gridEngine.ts`)

Tutte le regole dell'inventario sono implementate come funzioni pure in `src/utils/gridEngine.ts`:

- **Dimensioni effettive e rotazione**: `getEffectiveDimensions(def, rotated)` scambia `width` e `height` quando `rotated === true`.
- **Validazione posizionamento (`checkPlacement`)**:
  1. Verifica la compatibilità di categoria (`isCategoryAllowed`).
  2. Verifica i limiti della griglia (`0 <= x`, `x + w <= container.width`, ecc.).
  3. Verifica le sovrapposizioni rettangolari (`doRectsOverlap`) con gli altri oggetti nello stesso contenitore, escludendo `ignoreInstanceId` durante gli spostamenti.
- **Inserimento automatico (`addItemToCharacter`)**:
  1. Se l'oggetto è `stackable` (e non custom), cerca prima pile esistenti dello stesso `catalogId` con spazio sotto `maxStack`.
  2. Per le unità rimanenti cerca il primo spazio libero tramite `findFirstAvailableSpot` provando prima 0° e poi 90° sui contenitori del personaggio (dando priorità a `preferredContainerId` se scelto dall'utente).
- **Spostamento e fusione pile (`moveOrRotateItem`)**:
  - Sposta un oggetto anche da un contenitore all'altro (es. da *Zaino* a *Borsa Conservante*).
  - Se l'oggetto impilabile viene rilasciato sopra un'altra pila identica non ancora piena, fonde le quantità fino a `maxStack`.
- **Rotazione intelligente (`rotateItemSmart`)**:
  - Quando si preme **Ruota 90°** dalla card o in modalità sposta, prova prima nella coordinata attuale; se sborda o tocca un vicino, cerca automaticamente lo spostamento minimo (clamping ai bordi o celle adiacenti in distanza Manhattan) nello stesso contenitore.
- **Riordino automatico (`autoPackContainer`)**:
  - Ordina gli oggetti del contenitore per area decrescente e li riposiziona provando entrambe le orientazioni (First-Fit Decreasing).
- **Limite borse (`addBagToCharacter` / `removeBagFromCharacter`)**:
  - Impedisce di aggiungere una seconda borsa con lo stesso `bagTypeId` sullo stesso personaggio.
  - Impedisce la rimozione del contenitore con `isDefault: true`.

---

## 5. Interazione Touch e Desktop (`src/components/InventoryScreen.tsx`)

Per funzionare in modo affidabile sia su smartphone (iOS/Android) sia su desktop, il drag & drop usa **Pointer Events** al posto del Drag & Drop HTML5 nativo:

1. **Tap rapido (< 220 ms su touch, < 160 ms su mouse)**:
   Apre `ItemDetailModal` con descrizione, categoria, posizione, gestione quantità/divisione pila (se impilabile), **campo note personali** (salvato in tempo reale), **Ruota 90°**, **Sposta** ed **Elimina**.
2. **Pressione prolungata (≥ 220 ms su touch, ≥ 160 ms su mouse)**:
   - Attiva il feedback aptico (`navigator.vibrate(25)` dove supportato) e avvia la modalità di trascinamento.
   - Blocca temporaneamente lo scroll della pagina mentre il dito è in movimento e applica **auto-scroll** verticale vicino ai bordi superiore e inferiore dello schermo per spostare facilmente gli oggetti tra Zaino e Borse sottostanti.
   - Mostra in tempo reale le celle di destinazione evidenziate in **verde** (valido), **rosso** (occupato/non valido) o **oro** (fusione pila).
   - **Tasto dedicato `Ruota 90°`** nella barra inferiore (`.move-dock`):
     - **Uso a due mani**: mentre un dito trascina l'oggetto, l'altro può toccare `Ruota 90°` (`onPointerDown` con `stopPropagation` e `preventDefault`) ruotando subito la sagoma senza interrompere il trascinamento.
     - **Uso a una mano (Sticky Move Mode)**: se si tiene premuto sull'oggetto e si solleva il dito senza spostarlo (oppure si preme *Sposta* dalla card), l'oggetto resta selezionato nella barra inferiore: da lì si può toccare `Ruota 90°` e poi fare tap sulla casella di destinazione.
   - **Desktop**: durante il trascinamento o lo spostamento attivo è supportato anche il tasto `R` da tastiera per ruotare e `Esc` per annullare.

---

## 6. Persistenza Locale, Backup e PWA Offline

- **Salvataggio automatico**: ogni modifica ai personaggi, alle borse, agli oggetti o alle note viene salvata in `localStorage` sotto la chiave `dnd_re_inventory_characters_v1` (`src/utils/storage.ts`).
- **Backup JSON**: dalla schermata iniziale (`CharacterListScreen`) è possibile esportare un file `dnd-zaino-backup-YYYY-MM-DD.json` e reimportarlo in seguito su un altro dispositivo.
- **Service Worker (`public/sw.js`)**:
  - Registrato in build di produzione (`src/main.tsx`).
  - Usa strategia **network-first** per `/data/*.json` (così eventuali aggiornamenti ai file JSON si riflettono subito quando si è online, restando disponibili offline dalla cache) e **stale-while-revalidate** per l'app shell e gli asset statici.

---

## 7. Comandi di Sviluppo, Test e Utilizzo su Telefono

Tutti i comandi vanno eseguiti nella directory radice del progetto:

```powershell
# Installare le dipendenze
npm install

# Avviare il server di sviluppo (accessibile anche dal telefono sulla stessa Wi-Fi)
npm run dev

# Eseguire i test unitari (Vitest)
npm test

# Verificare i tipi TypeScript e generare la build di produzione in dist/
npm run build

# Avviare l'anteprima della build di produzione
npm run preview
```

### Come testare e installare sul telefono

1. **In sviluppo locale (stessa rete Wi-Fi)**:
   - Avvia `npm run dev` (in `vite.config.ts` `server.host` è già impostato a `true`).
   - Vite mostrerà l'indirizzo di rete locale (es. `http://192.168.1.X:5173`). Apri quell'URL dal browser del telefono.
2. **Installazione come App (PWA) in produzione**:
   - Pubblica la cartella `dist/` su un hosting HTTPS statico qualsiasi (es. GitHub Pages, Netlify, Cloudflare Pages, Vercel). Nota: i Service Worker per l'installazione PWA richiedono **HTTPS** (oppure `localhost`).
   - **Android (Chrome)**: apri il sito → menu `⋮` → *Installa app* / *Aggiungi a schermata Home*.
   - **iPhone / iPad (Safari)**: apri il sito → icona *Condividi* → *Aggiungi alla schermata Home*.

---

## 8. Spunti per Estensioni Future

- **Calcolo del peso**: aggiungere un campo numerico opzionale `weight?: number` a `ItemCatalogEntry` in `src/types/inventory.ts` e `public/data/items.json`, sommando i pesi in `InventoryScreen`.
- **Modifica personaggio**: aggiungere in `CharacterListScreen.tsx` una modale per modificare nome, livello o colore di un personaggio già creato.
- **Packaging nativo (APK/IPA)**: se in futuro servisse un file APK installabile direttamente senza hosting HTTPS, il progetto Vite può essere incapsulato con **Capacitor** mantenendo invariato tutto il codice React.
