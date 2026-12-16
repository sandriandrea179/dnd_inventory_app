import React, { useMemo, useState } from 'react';
import { Plus, Search, Sparkles, X } from 'lucide-react';
import type { CharacterContainer, ItemCatalogEntry } from '../types/inventory';
import { AVAILABLE_ICON_KEYS, ICON_LABELS, ItemIcon } from '../utils/icons';
import { CATEGORY_LABELS } from '../utils/storage';
import { createId } from '../utils/gridEngine';
import { NumberInput } from './NumberInput';

interface AddItemModalProps {
  catalog: ItemCatalogEntry[];
  containers: CharacterContainer[];
  onClose: () => void;
  onAddCatalogItem: (
    item: ItemCatalogEntry,
    preferredContainerId?: string,
    isCustom?: boolean
  ) => void;
}

export function AddItemModal({
  catalog,
  containers,
  onClose,
  onAddCatalogItem,
}: AddItemModalProps) {
  const [tab, setTab] = useState<'catalog' | 'custom'>('catalog');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('tutti');
  const [targetContainerId, setTargetContainerId] = useState<string>('');

  // Custom item fields
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('magici');
  const [customWidth, setCustomWidth] = useState(1);
  const [customHeight, setCustomHeight] = useState(1);
  const [customStackable, setCustomStackable] = useState(false);
  const [customMaxStack, setCustomMaxStack] = useState(10);
  const [customDesc, setCustomDesc] = useState('');
  const [customIcon, setCustomIcon] = useState('sparkles');
  const [customValue, setCustomValue] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(['tutti']);
    for (const item of catalog) {
      set.add(item.category);
    }
    return Array.from(set);
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (selectedCategory !== 'tutti' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, search, selectedCategory]);

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const entry: ItemCatalogEntry = {
      id: createId('custom'),
      name: customName.trim(),
      category: customCategory,
      width: Math.max(1, Math.min(6, customWidth)),
      height: Math.max(1, Math.min(6, customHeight)),
      description: customDesc.trim() || 'Oggetto personalizzato.',
      stackable: customStackable,
      maxStack: customStackable ? Math.max(2, customMaxStack) : 1,
      icon: customIcon,
      color: '#9b6bff',
      value: customValue.trim() || undefined,
    };
    onAddCatalogItem(entry, targetContainerId || undefined, true);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Aggiungi Equipaggiamento</h2>
          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`chip ${tab === 'catalog' ? 'active' : ''}`}
              onClick={() => setTab('catalog')}
            >
              Catalogo Locale ({catalog.length})
            </button>
            <button
              type="button"
              className={`chip ${tab === 'custom' ? 'active' : ''}`}
              onClick={() => setTab('custom')}
            >
              <Sparkles size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Oggetto personalizzato
            </button>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="target-container-select">
              Contenitore di destinazione
            </label>
            <select
              id="target-container-select"
              className="select"
              value={targetContainerId}
              onChange={(e) => setTargetContainerId(e.target.value)}
            >
              <option value="">Automatico (primo spazio libero)</option>
              {containers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.width}×{c.height})
                </option>
              ))}
            </select>
          </div>

          {tab === 'catalog' ? (
            <>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Cerca spada, pozione, corda..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="chips-row">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`chip ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {CATEGORY_LABELS[cat] ?? cat}
                  </button>
                ))}
              </div>

              <div className="catalog-list">
                {filteredItems.length === 0 ? (
                  <div
                    style={{
                      padding: 20,
                      textAlign: 'center',
                      color: 'var(--text-secondary)',
                      fontSize: '0.86rem',
                    }}
                  >
                    Nessun oggetto trovato con questi filtri.
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const color = item.color ?? '#8b6239';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="catalog-row"
                        onClick={() =>
                          onAddCatalogItem(item, targetContainerId || undefined, false)
                        }
                      >
                        <div
                          className="catalog-icon"
                          style={{
                            backgroundColor: `${color}2b`,
                            color,
                            borderColor: `${color}66`,
                          }}
                        >
                          <ItemIcon name={item.icon} size={20} />
                        </div>
                        <div className="catalog-info">
                          <div className="catalog-name">{item.name}</div>
                          <div className="catalog-desc">{item.description}</div>
                        </div>
                        <div className="catalog-badges">
                          <span className="size-badge">
                            {item.width}×{item.height}
                          </span>
                          {item.stackable && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                color: 'var(--accent-gold)',
                              }}
                            >
                              Pila max {item.maxStack ?? 99}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <form
              onSubmit={handleCreateCustom}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="custom-name">
                  Nome oggetto *
                </label>
                <input
                  id="custom-name"
                  className="input"
                  placeholder="Es. Amuleto della Tempesta"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                />
              </div>

              <div className="divider-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-cat">
                    Categoria
                  </label>
                  <select
                    id="custom-cat"
                    className="select"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                  >
                    {Object.entries(CATEGORY_LABELS)
                      .filter(([k]) => k !== 'tutti')
                      .map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-value">
                    Valore / Rarità
                  </label>
                  <input
                    id="custom-value"
                    className="input"
                    placeholder="Es. 250 mo / Raro"
                    value={customValue}
                    onChange={(e) => setCustomValue(e.target.value)}
                  />
                </div>
              </div>

              <div className="divider-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-w">
                    Larghezza (slot)
                  </label>
                  <NumberInput
                    id="custom-w"
                    min={1}
                    max={6}
                    fallback={1}
                    value={customWidth}
                    onChange={setCustomWidth}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-h">
                    Altezza (slot)
                  </label>
                  <NumberInput
                    id="custom-h"
                    min={1}
                    max={6}
                    fallback={1}
                    value={customHeight}
                    onChange={setCustomHeight}
                  />
                </div>
              </div>

              <div className="divider-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-icon">
                    Icona
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div
                      className="container-icon-box"
                      style={{
                        backgroundColor: 'rgba(155, 107, 255, 0.2)',
                        color: '#b794ff',
                        borderColor: 'rgba(155, 107, 255, 0.45)',
                      }}
                    >
                      <ItemIcon name={customIcon} size={18} />
                    </div>
                    <select
                      id="custom-icon"
                      className="select"
                      value={customIcon}
                      onChange={(e) => setCustomIcon(e.target.value)}
                    >
                      {AVAILABLE_ICON_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {ICON_LABELS[key] ?? key}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-stack">
                    Impilabile
                  </label>
                  <select
                    id="custom-stack"
                    className="select"
                    value={customStackable ? 'yes' : 'no'}
                    onChange={(e) => setCustomStackable(e.target.value === 'yes')}
                  >
                    <option value="no">No (oggetto singolo)</option>
                    <option value="yes">Sì (impilabile)</option>
                  </select>
                </div>
              </div>

              {customStackable && (
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-max-stack">
                    Quantità massima per pila
                  </label>
                  <NumberInput
                    id="custom-max-stack"
                    min={2}
                    max={999}
                    fallback={10}
                    value={customMaxStack}
                    onChange={setCustomMaxStack}
                  />
                </div>
              )}

              <div className="field-group">
                <label className="field-label" htmlFor="custom-desc">
                  Descrizione
                </label>
                <textarea
                  id="custom-desc"
                  className="textarea"
                  placeholder="Effetti, proprietà, regole..."
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary">
                <Plus size={18} />
                <span>Crea e Aggiungi allo Zaino</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
