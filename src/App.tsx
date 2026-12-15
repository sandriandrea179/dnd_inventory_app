import { useEffect, useMemo, useState } from 'react';
import { CharacterListScreen } from './components/CharacterListScreen';
import { InventoryScreen } from './components/InventoryScreen';
import type {
  BagConfigEntry,
  Character,
  ItemCatalogEntry,
} from './types/inventory';
import {
  exportCharactersJson,
  fetchLocalConfig,
  loadCharactersFromStorage,
  parseImportedCharactersJson,
  saveCharactersToStorage,
} from './utils/storage';

export function App() {
  const [catalog, setCatalog] = useState<ItemCatalogEntry[]>([]);
  const [bagsConfig, setBagsConfig] = useState<BagConfigEntry[]>([]);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const [characters, setCharacters] = useState<Character[]>(() =>
    loadCharactersFromStorage()
  );
  const [activeCharacterId, setActiveCharacterId] = useState<string | null>(
    null
  );
  const [globalBanner, setGlobalBanner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchLocalConfig()
      .then(({ items, bags }) => {
        if (cancelled) return;
        setCatalog(items);
        setBagsConfig(bags);
        setLoadingConfig(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setConfigError(
          err instanceof Error ? err.message : 'Errore nel caricamento JSON.'
        );
        setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveCharactersToStorage(characters);
  }, [characters]);

  const catalogMap = useMemo(
    () => new Map(catalog.map((item) => [item.id, item])),
    [catalog]
  );

  const activeCharacter = useMemo(
    () => characters.find((c) => c.id === activeCharacterId) ?? null,
    [characters, activeCharacterId]
  );

  const handleCreateCharacter = (newChar: Character) => {
    setCharacters((prev) => [newChar, ...prev]);
  };

  const handleDeleteCharacter = (characterId: string) => {
    setCharacters((prev) => prev.filter((c) => c.id !== characterId));
    if (activeCharacterId === characterId) {
      setActiveCharacterId(null);
    }
  };

  const handleUpdateCharacter = (updated: Character) => {
    setCharacters((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c))
    );
  };

  const handleExportBackup = () => {
    const json = exportCharactersJson(characters);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `dnd-zaino-backup-${dateStr}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const imported = parseImportedCharactersJson(jsonText);
      const shouldReplace =
        characters.length === 0 ||
        window.confirm(
          `Trovati ${imported.length} personaggi nel backup. Vuoi sostituire l'elenco attuale? (Annulla per annullare l'importazione)`
        );
      if (!shouldReplace) return;
      setCharacters(imported);
      setActiveCharacterId(null);
      setGlobalBanner(`Importati ${imported.length} personaggi con successo!`);
      window.setTimeout(() => setGlobalBanner(null), 3000);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : 'Errore durante la lettura del file JSON.'
      );
    }
  };

  if (loadingConfig) {
    return (
      <div
        className="app-shell"
        style={{ justifyContent: 'center', alignItems: 'center', padding: 24 }}
      >
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          Caricamento catalogo oggetti e borse...
        </div>
      </div>
    );
  }

  if (configError) {
    return (
      <div
        className="app-shell"
        style={{ justifyContent: 'center', alignItems: 'center', padding: 24 }}
      >
        <div className="empty-state">
          <h2 style={{ margin: 0 }}>Errore di configurazione</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {configError}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {globalBanner && <div className="toast">{globalBanner}</div>}
      {activeCharacter ? (
        <InventoryScreen
          character={activeCharacter}
          catalog={catalog}
          catalogMap={catalogMap}
          bagsConfig={bagsConfig}
          onBack={() => setActiveCharacterId(null)}
          onUpdateCharacter={handleUpdateCharacter}
        />
      ) : (
        <CharacterListScreen
          characters={characters}
          bagsConfig={bagsConfig}
          catalogMap={catalogMap}
          onSelectCharacter={(id) => setActiveCharacterId(id)}
          onCreateCharacter={handleCreateCharacter}
          onDeleteCharacter={handleDeleteCharacter}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />
      )}
    </>
  );
}

export default App;
