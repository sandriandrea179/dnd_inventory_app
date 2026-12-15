import React from 'react';
import { RotateCw, Sparkles, Trash2 } from 'lucide-react';
import type {
  CharacterContainer,
  ItemCatalogEntry,
  PlacedItem,
} from '../types/inventory';
import {
  countUsedSlots,
  getEffectiveDimensions,
  resolveItemDefinition,
} from '../utils/gridEngine';
import { ItemIcon } from '../utils/icons';

export interface GridPreviewOverlay {
  containerId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'valid' | 'invalid' | 'merge';
}

interface InventoryGridProps {
  container: CharacterContainer;
  items: PlacedItem[];
  catalogMap: Map<string, ItemCatalogEntry>;
  activeDragItemId: string | null;
  stickyMoveItemId: string | null;
  preview: GridPreviewOverlay | null;
  registerGridRef: (containerId: string, el: HTMLDivElement | null) => void;
  onItemPointerDown: (e: React.PointerEvent, item: PlacedItem) => void;
  onCellTap: (containerId: string, x: number, y: number) => void;
  onAutoSort: (containerId: string) => void;
  onRemoveBag: (containerId: string) => void;
}

export function InventoryGrid({
  container,
  items,
  catalogMap,
  activeDragItemId,
  stickyMoveItemId,
  preview,
  registerGridRef,
  onItemPointerDown,
  onCellTap,
  onAutoSort,
  onRemoveBag,
}: InventoryGridProps) {
  const totalSlots = container.width * container.height;
  const usedSlots = countUsedSlots(container, items, catalogMap);
  const accentColor = container.color ?? '#8b6239';

  const cellPreviewStatus = (cx: number, cy: number): string => {
    if (!preview || preview.containerId !== container.id) return '';
    if (
      cx >= preview.x &&
      cx < preview.x + preview.w &&
      cy >= preview.y &&
      cy < preview.y + preview.h
    ) {
      if (preview.status === 'valid') return 'preview-valid';
      if (preview.status === 'merge') return 'preview-merge';
      return 'preview-invalid';
    }
    return '';
  };

  return (
    <section className="container-card">
      <div className="container-header">
        <div className="container-title-group">
          <div
            className="container-icon-box"
            style={{
              backgroundColor: `${accentColor}2e`,
              color: accentColor,
              borderColor: `${accentColor}66`,
            }}
          >
            <ItemIcon name={container.icon} size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="container-name">{container.name}</div>
            <div className="container-meta">
              {container.width}×{container.height} • {usedSlots}/{totalSlots} slot occupati
              {container.allowedCategories && container.allowedCategories.length > 0
                ? ` • Solo: ${container.allowedCategories.join(', ')}`
                : ''}
            </div>
          </div>
        </div>

        <div className="container-controls">
          {items.length > 1 && (
            <button
              type="button"
              className="mini-btn"
              onClick={() => onAutoSort(container.id)}
              title="Ottimizza automaticamente lo spazio"
            >
              <Sparkles size={13} />
              <span>Ordina</span>
            </button>
          )}
          {!container.isDefault && (
            <button
              type="button"
              className="mini-btn"
              style={{ color: '#ff9c9c' }}
              onClick={() => onRemoveBag(container.id)}
              title="Rimuovi borsa"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="grid-scroll-wrap">
        <div
          ref={(el) => registerGridRef(container.id, el)}
          className="re-grid"
          style={{
            gridTemplateColumns: `repeat(${container.width}, minmax(44px, 1fr))`,
            minWidth: container.width > 7 ? `${container.width * 48}px` : undefined,
          }}
        >
          {Array.from({ length: container.height }).map((_, y) =>
            Array.from({ length: container.width }).map((__, x) => (
              <div
                key={`${x}-${y}`}
                className={`re-cell ${cellPreviewStatus(x, y)}`}
                onClick={() => onCellTap(container.id, x, y)}
              />
            ))
          )}

          {items.map((item) => {
            const def = resolveItemDefinition(item, catalogMap);
            const { w, h } = getEffectiveDimensions(def, item.rotated);
            const isDraggingSource = activeDragItemId === item.instanceId;
            const isStickySelected = stickyMoveItemId === item.instanceId;
            const itemColor = def.color ?? '#8c7250';
            const leftPct = (item.x / container.width) * 100;
            const topPct = (item.y / container.height) * 100;
            const widthPct = (w / container.width) * 100;
            const heightPct = (h / container.height) * 100;

            return (
              <div
                key={item.instanceId}
                className={`re-item ${isDraggingSource ? 'is-dragging-source' : ''} ${
                  isStickySelected ? 'is-sticky-selected' : ''
                }`}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                }}
                onPointerDown={(e) => onItemPointerDown(e, item)}
              >
                <div
                  className="re-item-inner"
                  style={{
                    background: `linear-gradient(145deg, ${itemColor}38 0%, rgba(28, 24, 20, 0.96) 80%)`,
                    borderColor: `${itemColor}99`,
                  }}
                >
                  {item.rotated && (
                    <span className="re-item-rotated-badge" title="Ruotato 90°">
                      <RotateCw size={10} />
                    </span>
                  )}
                  {item.notes.trim().length > 0 && (
                    <span className="re-item-note-dot" title="Contiene note" />
                  )}
                  <ItemIcon
                    name={def.icon}
                    size={w === 1 && h === 1 ? 18 : 22}
                    className="re-item-icon"
                  />
                  <span className="re-item-label">{def.name}</span>
                  {def.stackable && item.quantity > 1 && (
                    <span className="re-item-qty">×{item.quantity}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
