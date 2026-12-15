import React, { useRef, useState } from 'react';
import {
  Backpack,
  Download,
  Plus,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { BagConfigEntry, Character, ItemCatalogEntry } from '../types/inventory';
import { AVATAR_COLORS, createCharacter } from '../utils/storage';

interface CharacterListScreenProps {
  characters: Character[];
  bagsConfig: BagConfigEntry[];
  catalogMap: Map<string, ItemCatalogEntry>;
  onSelectCharacter: (characterId: string) => void;
  onCreateCharacter: (character: Character) => void;
  onDeleteCharacter: (characterId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

export function CharacterListScreen({
  characters,
  bagsConfig,
  onSelectCharacter,
  onCreateCharacter,
  onDeleteCharacter,
  onExportBackup,
  onImportBackup,
}: CharacterListScreenProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [race, setRace] = useState('');
  const [level, setLevel] = useState(1);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = createCharacter(
      { name, className, race, level, avatarColor },
      bagsConfig
    );
    onCreateCharacter(created);
    setName('');
    setClassName('');
    setRace('');
    setLevel(1);
    setShowCreateModal(false);
    onSelectCharacter(created.id);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportBackup(text);
    e.target.value = '';
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-title">
          <div
            className="container-icon-box"
            style={{ background: 'rgba(216, 164, 73, 0.16)', color: '#d8a449' }}
          >
            <Backpack size={20} />
          </div>
          <div>
            <h1>Zaino D&amp;D</h1>
            <div className="top-bar-subtitle">
              Inventari a griglia locali ({characters.length} personaggi)
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          <UserPlus size={17} />
          <span>Nuovo</span>
        </button>
      </header>

      <main className="page-content">
        {characters.length === 0 ? (
          <div className="empty-state">
            <Shield size={40} color="#d8a449" />
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>
                Nessun personaggio ancora
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.86rem',
                  color: 'var(--text-secondary)',
                  maxWidth: 320,
                }}
              >
                Crea il tuo primo personaggio per gestire lo zaino a caselle in modo
                tattico, aggiungere borse conservanti e annotare i tuoi oggetti.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus size={18} />
              <span>Crea Personaggio</span>
            </button>
          </div>
        ) : (
          <div className="character-grid">
            {characters.map((ch) => {
              const totalSlots = ch.containers.reduce(
                (acc, c) => acc + c.width * c.height,
                0
              );
              return (
                <div key={ch.id} className="character-card">
                  <div
                    className="character-card-head"
                    onClick={() => onSelectCharacter(ch.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div
                      className="avatar-badge"
                      style={{ backgroundColor: ch.avatarColor }}
                    >
                      {ch.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '1.04rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {ch.name}
                      </div>
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {[ch.race, ch.className].filter(Boolean).join(' • ') ||
                          'Avventuriero'}{' '}
                        • Liv. {ch.level}
                      </div>
                    </div>
                  </div>

                  <div
                    className="character-stats-row"
                    onClick={() => onSelectCharacter(ch.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <span className="stat-pill">
                      {ch.containers.length}{' '}
                      {ch.containers.length === 1 ? 'contenitore' : 'contenitori'}
                    </span>
                    <span className="stat-pill">{totalSlots} caselle totali</span>
                    <span className="stat-pill">{ch.items.length} oggetti</span>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => onSelectCharacter(ch.id)}
                    >
                      Apri Zaino
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      aria-label={`Elimina ${ch.name}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Vuoi eliminare definitivamente "${ch.name}" e il suo inventario?`
                          )
                        ) {
                          onDeleteCharacter(ch.id);
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <section
          style={{
            marginTop: 'auto',
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Dati salvati in locale sul dispositivo (nessun login richiesto).
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="mini-btn"
              onClick={onExportBackup}
              disabled={characters.length === 0}
            >
              <Download size={14} />
              <span>Esporta JSON</span>
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>Importa JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        </section>
      </main>

      {showCreateModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="modal-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2>Nuovo Personaggio</h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSubmit}>
              <div className="field-group">
                <label className="field-label" htmlFor="char-name">
                  Nome Personaggio *
                </label>
                <input
                  id="char-name"
                  className="input"
                  placeholder="Es. Thorin Scudodiquercia"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="divider-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="char-race">
                    Razza
                  </label>
                  <input
                    id="char-race"
                    className="input"
                    placeholder="Es. Nano, Elfo..."
                    value={race}
                    onChange={(e) => setRace(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="char-class">
                    Classe
                  </label>
                  <input
                    id="char-class"
                    className="input"
                    placeholder="Es. Guerriero, Mago..."
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                  />
                </div>
              </div>

              <div className="divider-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="char-level">
                    Livello
                  </label>
                  <input
                    id="char-level"
                    type="number"
                    min={1}
                    max={20}
                    className="input"
                    value={level}
                    onChange={(e) => setLevel(Number(e.target.value) || 1)}
                  />
                </div>
                <div className="field-group">
                  <span className="field-label">Colore Stemmino</span>
                  <div style={{ display: 'flex', gap: 6, paddingTop: 4 }}>
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          backgroundColor: c,
                          border:
                            avatarColor === c
                              ? '2px solid #fff'
                              : '1px solid rgba(255,255,255,0.2)',
                        }}
                        aria-label={`Colore ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ marginTop: 4 }}>
                <Plus size={18} />
                <span>Crea e Apri Inventario</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
