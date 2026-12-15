import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, X } from 'lucide-react';
import type { BagConfigEntry, Character } from '../types/inventory';
import { ItemIcon } from '../utils/icons';

interface AddBagModalProps {
  character: Character;
  bagsConfig: BagConfigEntry[];
  onClose: () => void;
  onAddBag: (bag: BagConfigEntry) => void;
}

export function AddBagModal({
  character,
  bagsConfig,
  onClose,
  onAddBag,
}: AddBagModalProps) {
  const availableOptions = useMemo(
    () => bagsConfig.filter((b) => !b.isDefault),
    [bagsConfig]
  );

  const ownedBagIds = useMemo(
    () => new Set(character.containers.map((c) => c.bagTypeId)),
    [character.containers]
  );

  const firstUnowned = availableOptions.find((b) => !ownedBagIds.has(b.id));
  const [selectedId, setSelectedId] = useState<string>(
    firstUnowned?.id ?? availableOptions[0]?.id ?? ''
  );

  const selectedBag = availableOptions.find((b) => b.id === selectedId);
  const alreadyOwned = selectedBag ? ownedBagIds.has(selectedBag.id) : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBag || alreadyOwned) return;
    onAddBag(selectedBag);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Aggiungi Borse / Contenitori</h2>
          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Scegli un contenitore aggiuntivo da equipaggiare su{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{character.name}</strong>.
            Ogni personaggio può avere al massimo <strong>1 esemplare per tipo</strong>.
          </p>

          {availableOptions.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              <span>Nessuna borsa configurata in bags.json.</span>
            </div>
          ) : (
            <>
              <div className="field-group">
                <label className="field-label" htmlFor="bag-select">
                  Tipo di borsa o contenitore
                </label>
                <select
                  id="bag-select"
                  className="select"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {availableOptions.map((bag) => {
                    const owned = ownedBagIds.has(bag.id);
                    return (
                      <option key={bag.id} value={bag.id}>
                        {bag.name} ({bag.width}×{bag.height} = {bag.width * bag.height}{' '}
                        slot){owned ? ' — Già aggiunta' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedBag && (
                <div
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 12,
                    padding: 12,
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                  }}
                >
                  <div
                    className="container-icon-box"
                    style={{
                      width: 42,
                      height: 42,
                      backgroundColor: `${selectedBag.color ?? '#6d4aff'}2e`,
                      color: selectedBag.color ?? '#6d4aff',
                      borderColor: `${selectedBag.color ?? '#6d4aff'}77`,
                    }}
                  >
                    <ItemIcon name={selectedBag.icon} size={22} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: '0.96rem' }}>
                        {selectedBag.name}
                      </strong>
                      <span className="size-badge">
                        {selectedBag.width}×{selectedBag.height} (+
                        {selectedBag.width * selectedBag.height} slot)
                      </span>
                    </div>
                    <p
                      style={{
                        margin: '6px 0 0',
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.4,
                      }}
                    >
                      {selectedBag.description}
                    </p>
                    {selectedBag.allowedCategories &&
                      selectedBag.allowedCategories.length > 0 && (
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: '0.75rem',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          Categorie ammesse: {selectedBag.allowedCategories.join(', ')}
                        </div>
                      )}
                    {alreadyOwned && (
                      <div
                        style={{
                          marginTop: 8,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: '0.78rem',
                          color: 'var(--accent-emerald)',
                          fontWeight: 600,
                        }}
                      >
                        <CheckCircle2 size={14} />
                        <span>Già presente nell&apos;inventario di questo personaggio</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                disabled={!selectedBag || alreadyOwned}
              >
                <Plus size={18} />
                <span>
                  {alreadyOwned
                    ? 'Contenitore già aggiunto'
                    : `Aggiungi ${selectedBag?.name ?? 'borsa'}`}
                </span>
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
