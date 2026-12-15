import { useEffect, useState } from 'react';
import { Move, RotateCw, Scissors, Trash2, X } from 'lucide-react';
import type {
  CharacterContainer,
  ItemCatalogEntry,
  PlacedItem,
} from '../types/inventory';
import { getEffectiveDimensions } from '../utils/gridEngine';
import { ItemIcon } from '../utils/icons';
import { CATEGORY_LABELS } from '../utils/storage';

interface ItemDetailModalProps {
  item: PlacedItem;
  definition: ItemCatalogEntry;
  container?: CharacterContainer;
  onClose: () => void;
  onUpdateNotes: (instanceId: string, notes: string) => void;
  onChangeQuantity: (instanceId: string, delta: number) => void;
  onSplitStack: (instanceId: string) => void;
  onRotate: (instanceId: string) => void;
  onStartMoveMode: (instanceId: string) => void;
  onDelete: (instanceId: string) => void;
}

export function ItemDetailModal({
  item,
  definition,
  container,
  onClose,
  onUpdateNotes,
  onChangeQuantity,
  onSplitStack,
  onRotate,
  onStartMoveMode,
  onDelete,
}: ItemDetailModalProps) {
  const [notes, setNotes] = useState(item.notes);
  const { w, h } = getEffectiveDimensions(definition, item.rotated);
  const accent = definition.color ?? '#8b6239';
  const maxStack = definition.stackable ? definition.maxStack ?? 99 : 1;

  useEffect(() => {
    setNotes(item.notes);
  }, [item.instanceId, item.notes]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              className="container-icon-box"
              style={{
                backgroundColor: `${accent}30`,
                color: accent,
                borderColor: `${accent}77`,
              }}
            >
              <ItemIcon name={definition.icon} size={20} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {definition.name}
              </h2>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                {CATEGORY_LABELS[definition.category] ?? definition.category} •{' '}
                {w}×{h} slot {item.rotated ? '(ruotato)' : ''}
                {definition.value ? ` • ${definition.value}` : ''}
              </div>
            </div>
          </div>

          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {container && (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Posizione: <strong style={{ color: 'var(--text-secondary)' }}>{container.name}</strong>{' '}
              (colonna {item.x + 1}, riga {item.y + 1})
            </div>
          )}

          <div
            style={{
              background: 'var(--bg-grid)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 12,
              padding: 12,
              fontSize: '0.88rem',
              lineHeight: 1.5,
              color: 'var(--text-primary)',
            }}
          >
            {definition.description}
          </div>

          {definition.stackable && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                background: 'var(--bg-elevated)',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                  Quantità nella pila
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                  Massimo {maxStack} per questo slot
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(item.instanceId, -1)}
                    aria-label="Diminuisci quantità"
                  >
                    −
                  </button>
                  <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 700 }}>
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeQuantity(item.instanceId, 1)}
                    disabled={item.quantity >= maxStack}
                    aria-label="Aumenta quantità"
                  >
                    +
                  </button>
                </div>

                {item.quantity > 1 && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onSplitStack(item.instanceId)}
                    title="Dividi a metà in uno slot libero"
                  >
                    <Scissors size={14} />
                    <span>Dividi</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="item-notes-input">
              Note personali sull&apos;oggetto
            </label>
            <textarea
              id="item-notes-input"
              className="textarea"
              placeholder="Es. Cariche rimaste: 4/7 • Trovata nella cripta di Phandalin..."
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                onUpdateNotes(item.instanceId, e.target.value);
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={() => onRotate(item.instanceId)}
            >
              <RotateCw size={16} />
              <span>Ruota 90°</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => {
                onStartMoveMode(item.instanceId);
                onClose();
              }}
            >
              <Move size={16} />
              <span>Sposta</span>
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                onDelete(item.instanceId);
                onClose();
              }}
              aria-label="Elimina oggetto"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
