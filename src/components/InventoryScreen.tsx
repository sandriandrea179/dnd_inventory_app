import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Check,
  Hand,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import type {
  BagConfigEntry,
  Character,
  ItemCatalogEntry,
  PlacedItem,
} from '../types/inventory';
import {
  addBagToCharacter,
  addItemToCharacter,
  autoPackContainer,
  checkPlacement,
  findFirstAvailableSpot,
  getEffectiveDimensions,
  getItemsForContainer,
  moveOrRotateItem,
  removeBagFromCharacter,
  resolveItemDefinition,
  rotateItemSmart,
} from '../utils/gridEngine';
import { ItemIcon } from '../utils/icons';
import { AddBagModal } from './AddBagModal';
import { AddItemModal } from './AddItemModal';
import { type GridPreviewOverlay, InventoryGrid } from './InventoryGrid';
import { ItemDetailModal } from './ItemDetailModal';

interface InventoryScreenProps {
  character: Character;
  catalog: ItemCatalogEntry[];
  catalogMap: Map<string, ItemCatalogEntry>;
  bagsConfig: BagConfigEntry[];
  onBack: () => void;
  onUpdateCharacter: (updated: Character) => void;
}

interface ActiveDragState {
  pointerId: number;
  itemId: string;
  rotated: boolean;
  clientX: number;
  clientY: number;
  originX: number;
  originY: number;
  originContainerId: string;
  hasMovedCell: boolean;
  cellWidthPx: number;
}

interface StickyMoveState {
  itemId: string;
  rotated: boolean;
}

export function InventoryScreen({
  character,
  catalog,
  catalogMap,
  bagsConfig,
  onBack,
  onUpdateCharacter,
}: InventoryScreenProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showAddItem, setShowAddItem] = useState(false);
  const [showAddBag, setShowAddBag] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [stickyMove, setStickyMove] = useState<StickyMoveState | null>(null);

  const gridRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const pendingPressRef = useRef<{
    pointerId: number;
    item: PlacedItem;
    startX: number;
    startY: number;
    timerId: number;
    pointerType: string;
  } | null>(null);

  const dragStateRef = useRef<ActiveDragState | null>(null);
  dragStateRef.current = dragState;

  const characterRef = useRef(character);
  characterRef.current = character;

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const registerGridRef = useCallback(
    (containerId: string, el: HTMLDivElement | null) => {
      if (el) {
        gridRefs.current.set(containerId, el);
      } else {
        gridRefs.current.delete(containerId);
      }
    },
    []
  );

  // Compute grid cell under pointer coordinates
  const getDropTargetAtPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      def: Pick<ItemCatalogEntry, 'width' | 'height'>,
      rotated: boolean
    ): { containerId: string; x: number; y: number } | null => {
      const { w, h } = getEffectiveDimensions(def, rotated);

      for (const container of characterRef.current.containers) {
        const el = gridRefs.current.get(container.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          const cellW = rect.width / container.width;
          const cellH = rect.height / container.height;
          const relX = clientX - rect.left;
          const relY = clientY - rect.top;

          const x = Math.round(relX / cellW - w / 2);
          const y = Math.round(relY / cellH - h / 2);
          return { containerId: container.id, x, y };
        }
      }
      return null;
    },
    []
  );

  // Evaluate placement preview for current dragState
  const preview: GridPreviewOverlay | null = useMemo(() => {
    if (!dragState) return null;
    const draggedItem = character.items.find((i) => i.instanceId === dragState.itemId);
    if (!draggedItem) return null;
    const def = resolveItemDefinition(draggedItem, catalogMap);
    const { w, h } = getEffectiveDimensions(def, dragState.rotated);

    const hit = getDropTargetAtPoint(
      dragState.clientX,
      dragState.clientY,
      def,
      dragState.rotated
    );
    if (!hit) return null;

    const targetContainer = character.containers.find(
      (c) => c.id === hit.containerId
    );
    if (!targetContainer) return null;

    const itemsInTarget = getItemsForContainer(character.items, targetContainer.id);
    const check = checkPlacement(
      targetContainer,
      itemsInTarget,
      def,
      hit.x,
      hit.y,
      dragState.rotated,
      catalogMap,
      draggedItem.instanceId
    );

    let status: GridPreviewOverlay['status'] = check.valid ? 'valid' : 'invalid';
    if (
      !check.valid &&
      check.reason === 'collision' &&
      check.collidingItemIds.length === 1 &&
      def.stackable &&
      !draggedItem.customItem
    ) {
      const other = character.items.find(
        (i) => i.instanceId === check.collidingItemIds[0]
      );
      if (
        other &&
        other.catalogId === draggedItem.catalogId &&
        !other.customItem &&
        other.quantity < (def.maxStack ?? 99)
      ) {
        status = 'merge';
      }
    }

    return {
      containerId: hit.containerId,
      x: hit.x,
      y: hit.y,
      w,
      h,
      status,
    };
  }, [dragState, character.items, character.containers, catalogMap, getDropTargetAtPoint]);

  // Prevent touch scroll while actively dragging & handle auto-scroll near viewport edges
  useEffect(() => {
    if (!dragState) return;

    const preventTouchScroll = (e: TouchEvent) => {
      e.preventDefault();
    };
    window.addEventListener('touchmove', preventTouchScroll, { passive: false });

    let rafId = 0;
    const tickAutoScroll = () => {
      const current = dragStateRef.current;
      if (current) {
        const y = current.clientY;
        if (y < 90) {
          window.scrollBy(0, -7);
        } else if (y > window.innerHeight - 125) {
          window.scrollBy(0, 7);
        }
      }
      rafId = window.requestAnimationFrame(tickAutoScroll);
    };
    rafId = window.requestAnimationFrame(tickAutoScroll);

    return () => {
      window.removeEventListener('touchmove', preventTouchScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [dragState !== null]);

  // Global pointer listeners for pending long-press and active drag
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingPressRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist > 10) {
          window.clearTimeout(pending.timerId);
          pendingPressRef.current = null;
        }
      }

      const active = dragStateRef.current;
      if (active && active.pointerId === e.pointerId) {
        const draggedItem = characterRef.current.items.find(
          (i) => i.instanceId === active.itemId
        );
        const def = draggedItem
          ? resolveItemDefinition(draggedItem, catalogMap)
          : { width: 1, height: 1 };
        const hit = getDropTargetAtPoint(
          e.clientX,
          e.clientY,
          def,
          active.rotated
        );
        const movedCell =
          active.hasMovedCell ||
          Boolean(
            hit &&
              (hit.containerId !== active.originContainerId ||
                hit.x !== active.originX ||
                hit.y !== active.originY)
          );

        setDragState((prev) =>
          prev && prev.pointerId === e.pointerId
            ? {
                ...prev,
                clientX: e.clientX,
                clientY: e.clientY,
                hasMovedCell: movedCell,
              }
            : prev
        );
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      const pending = pendingPressRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        window.clearTimeout(pending.timerId);
        pendingPressRef.current = null;
        // Quick tap: either merge/interact in sticky move mode, or open detail card
        if (e.type === 'pointerup') {
          if (stickyMove) {
            if (stickyMove.itemId === pending.item.instanceId) {
              setStickyMove(null);
              setSelectedItemId(pending.item.instanceId);
            } else {
              // Attempt merge if tapping another stack of the same item
              const res = moveOrRotateItem(
                characterRef.current,
                stickyMove.itemId,
                pending.item.containerInstanceId,
                pending.item.x,
                pending.item.y,
                stickyMove.rotated,
                catalogMap
              );
              if (res.success) {
                onUpdateCharacter(res.character);
                setStickyMove(null);
                showToast(res.merged ? 'Oggetti impilati insieme!' : 'Oggetto spostato');
              } else {
                setStickyMove(null);
                setSelectedItemId(pending.item.instanceId);
              }
            }
          } else {
            setSelectedItemId(pending.item.instanceId);
          }
        }
        return;
      }

      const active = dragStateRef.current;
      if (active && active.pointerId === e.pointerId) {
        setDragState(null);
        if (e.type === 'pointercancel') return;

        const draggedItem = characterRef.current.items.find(
          (i) => i.instanceId === active.itemId
        );
        if (!draggedItem) return;
        const def = resolveItemDefinition(draggedItem, catalogMap);
        const hit = getDropTargetAtPoint(
          e.clientX,
          e.clientY,
          def,
          active.rotated
        );

        // If held and released in the exact same origin spot without moving or rotating,
        // keep it in Sticky Move Mode so single-hand users can tap Rotate 90° or tap a cell!
        if (
          !active.hasMovedCell &&
          active.rotated === draggedItem.rotated &&
          (!hit ||
            (hit.containerId === active.originContainerId &&
              hit.x === active.originX &&
              hit.y === active.originY))
        ) {
          setStickyMove({ itemId: draggedItem.instanceId, rotated: draggedItem.rotated });
          return;
        }

        if (!hit) {
          showToast('Rilascia dentro una griglia per spostare.', true);
          return;
        }

        const res = moveOrRotateItem(
          characterRef.current,
          active.itemId,
          hit.containerId,
          hit.x,
          hit.y,
          active.rotated,
          catalogMap
        );
        if (res.success) {
          onUpdateCharacter(res.character);
          if (res.merged) {
            showToast('Pile unite!');
          }
        } else {
          showToast('Spazio occupato o non compatibile.', true);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [catalogMap, getDropTargetAtPoint, onUpdateCharacter, showToast, stickyMove]);

  // Keyboard shortcut 'R' for desktop convenience during drag or sticky move
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') {
        if (dragStateRef.current) {
          setDragState((prev) => (prev ? { ...prev, rotated: !prev.rotated } : prev));
        } else if (stickyMove) {
          handleRotateSticky();
        }
      } else if (e.key === 'Escape') {
        setDragState(null);
        setStickyMove(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleItemPointerDown = (e: React.PointerEvent, item: PlacedItem) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();

    const containerEl = gridRefs.current.get(item.containerInstanceId);
    const container = character.containers.find(
      (c) => c.id === item.containerInstanceId
    );
    const cellWidthPx =
      containerEl && container
        ? containerEl.getBoundingClientRect().width / container.width
        : 52;

    if (pendingPressRef.current) {
      window.clearTimeout(pendingPressRef.current.timerId);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const holdDelay = e.pointerType === 'mouse' ? 160 : 220;

    const timerId = window.setTimeout(() => {
      pendingPressRef.current = null;
      setStickyMove(null);
      setSelectedItemId(null);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
      setDragState({
        pointerId,
        itemId: item.instanceId,
        rotated: item.rotated,
        clientX: startX,
        clientY: startY,
        originX: item.x,
        originY: item.y,
        originContainerId: item.containerInstanceId,
        hasMovedCell: false,
        cellWidthPx,
      });
    }, holdDelay);

    pendingPressRef.current = {
      pointerId,
      item,
      startX,
      startY,
      timerId,
      pointerType: e.pointerType,
    };
  };

  const handleRotateDragLive = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setDragState((prev) => (prev ? { ...prev, rotated: !prev.rotated } : prev));
  };

  const handleRotateSticky = () => {
    if (!stickyMove) return;
    const res = rotateItemSmart(character, stickyMove.itemId, catalogMap);
    if (res.success) {
      onUpdateCharacter(res.character);
      setStickyMove({ itemId: stickyMove.itemId, rotated: res.rotated });
      showToast('Oggetto ruotato di 90°');
    } else {
      // Even if it doesn't fit in place, toggle desired orientation in sticky state
      // so the user can tap an empty space where the rotated shape fits!
      setStickyMove((prev) => (prev ? { ...prev, rotated: !prev.rotated } : prev));
      showToast('Tocca una casella libera dove entra ruotato');
    }
  };

  const handleCellTap = (containerId: string, x: number, y: number) => {
    if (!stickyMove) return;
    const item = character.items.find((i) => i.instanceId === stickyMove.itemId);
    const container = character.containers.find((c) => c.id === containerId);
    let targetX = x;
    let targetY = y;

    if (item && container) {
      const def = resolveItemDefinition(item, catalogMap);
      const { w, h } = getEffectiveDimensions(def, stickyMove.rotated);
      const exactRes = moveOrRotateItem(
        character,
        stickyMove.itemId,
        containerId,
        x,
        y,
        stickyMove.rotated,
        catalogMap
      );
      if (exactRes.success) {
        onUpdateCharacter(exactRes.character);
        setStickyMove(null);
        showToast(exactRes.merged ? 'Pile unite!' : 'Oggetto spostato');
        return;
      }
      targetX = Math.min(x, Math.max(0, container.width - w));
      targetY = Math.min(y, Math.max(0, container.height - h));
    }

    const res = moveOrRotateItem(
      character,
      stickyMove.itemId,
      containerId,
      targetX,
      targetY,
      stickyMove.rotated,
      catalogMap
    );
    if (res.success) {
      onUpdateCharacter(res.character);
      setStickyMove(null);
      showToast(res.merged ? 'Pile unite!' : 'Oggetto spostato');
    } else {
      showToast('Non entra in queste caselle.', true);
    }
  };

  const handleAddCatalogItem = (
    entry: ItemCatalogEntry,
    preferredContainerId?: string,
    isCustom = false
  ) => {
    const res = addItemToCharacter(character, entry, catalogMap, {
      preferredContainerId,
      quantity: 1,
      isCustom,
    });
    if (res.addedCount > 0) {
      onUpdateCharacter(res.character);
      showToast(`Aggiunto "${entry.name}"`);
      setShowAddItem(false);
    } else {
      showToast(res.error ?? 'Spazio insufficiente!', true);
    }
  };

  const handleAddBag = (bag: BagConfigEntry) => {
    const res = addBagToCharacter(character, bag);
    if (res.added) {
      onUpdateCharacter(res.character);
      showToast(`"${bag.name}" aggiunta all'inventario!`);
    } else {
      showToast(res.error ?? 'Borsa già presente.', true);
    }
  };

  const handleRemoveBag = (containerId: string) => {
    const container = character.containers.find((c) => c.id === containerId);
    if (!container) return;
    const count = getItemsForContainer(character.items, containerId).length;
    const msg =
      count > 0
        ? `Rimuovere "${container.name}"? Contiene ${count} oggetti che verranno eliminati.`
        : `Rimuovere "${container.name}"?`;
    if (!window.confirm(msg)) return;

    const res = removeBagFromCharacter(character, containerId);
    if (res.removed) {
      onUpdateCharacter(res.character);
      showToast(`"${container.name}" rimossa.`);
    }
  };

  const handleAutoSort = (containerId: string) => {
    const res = autoPackContainer(character, containerId, catalogMap);
    if (res.success) {
      onUpdateCharacter(res.character);
      showToast('Contenitore riordinato automaticamente!');
    } else {
      showToast('Impossibile riordinare automaticamente.', true);
    }
  };

  const handleUpdateNotes = (instanceId: string, notes: string) => {
    const updatedItems = character.items.map((i) =>
      i.instanceId === instanceId ? { ...i, notes } : i
    );
    onUpdateCharacter({
      ...character,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleChangeQuantity = (instanceId: string, delta: number) => {
    const target = character.items.find((i) => i.instanceId === instanceId);
    if (!target) return;
    const def = resolveItemDefinition(target, catalogMap);
    const maxStack = def.stackable ? def.maxStack ?? 99 : 1;
    const nextQty = target.quantity + delta;

    if (nextQty <= 0) {
      handleDeleteItem(instanceId);
      setSelectedItemId(null);
      return;
    }

    const updatedItems = character.items.map((i) =>
      i.instanceId === instanceId
        ? { ...i, quantity: Math.min(maxStack, nextQty) }
        : i
    );
    onUpdateCharacter({
      ...character,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSplitStack = (instanceId: string) => {
    const target = character.items.find((i) => i.instanceId === instanceId);
    if (!target || target.quantity <= 1) return;
    const def = resolveItemDefinition(target, catalogMap);
    const half = Math.floor(target.quantity / 2);

    const container = character.containers.find(
      (c) => c.id === target.containerInstanceId
    );
    const ordered = container
      ? [container, ...character.containers.filter((c) => c.id !== container.id)]
      : character.containers;

    let placedSpot: { containerId: string; x: number; y: number; rotated: boolean } | null =
      null;
    for (const c of ordered) {
      const spot = findFirstAvailableSpot(
        c,
        getItemsForContainer(character.items, c.id),
        def,
        catalogMap
      );
      if (spot) {
        placedSpot = { containerId: c.id, ...spot };
        break;
      }
    }

    if (!placedSpot) {
      showToast('Nessuno slot libero per dividere la pila.', true);
      return;
    }

    const newItem: PlacedItem = {
      ...target,
      instanceId: `item_${Math.random().toString(36).slice(2, 10)}`,
      containerInstanceId: placedSpot.containerId,
      x: placedSpot.x,
      y: placedSpot.y,
      rotated: placedSpot.rotated,
      quantity: half,
    };

    const updatedItems = character.items
      .map((i) =>
        i.instanceId === instanceId ? { ...i, quantity: i.quantity - half } : i
      )
      .concat(newItem);

    onUpdateCharacter({
      ...character,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Pila divisa (${target.quantity - half} e ${half})`);
  };

  const handleRotateFromCard = (instanceId: string) => {
    const res = rotateItemSmart(character, instanceId, catalogMap);
    if (res.success) {
      onUpdateCharacter(res.character);
      showToast('Oggetto ruotato di 90°');
    } else {
      showToast(
        'Spazio insufficiente intorno all’oggetto: usa "Sposta" per riposizionarlo.',
        true
      );
    }
  };

  const handleDeleteItem = (instanceId: string) => {
    onUpdateCharacter({
      ...character,
      items: character.items.filter((i) => i.instanceId !== instanceId),
      updatedAt: new Date().toISOString(),
    });
    showToast('Oggetto rimosso dall’inventario.');
  };

  const selectedItem = selectedItemId
    ? character.items.find((i) => i.instanceId === selectedItemId) ?? null
    : null;
  const selectedItemDef = selectedItem
    ? resolveItemDefinition(selectedItem, catalogMap)
    : null;

  const draggedItem = dragState
    ? character.items.find((i) => i.instanceId === dragState.itemId) ?? null
    : null;
  const draggedDef = draggedItem
    ? resolveItemDefinition(draggedItem, catalogMap)
    : null;

  const stickyItem = stickyMove
    ? character.items.find((i) => i.instanceId === stickyMove.itemId) ?? null
    : null;
  const stickyDef = stickyItem
    ? resolveItemDefinition(stickyItem, catalogMap)
    : null;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-title">
          <button
            type="button"
            className="btn-icon"
            onClick={onBack}
            aria-label="Torna ai personaggi"
          >
            <ArrowLeft size={18} />
          </button>
          <div
            className="avatar-badge"
            style={{
              width: 36,
              height: 36,
              fontSize: '0.88rem',
              backgroundColor: character.avatarColor,
            }}
          >
            {character.name.slice(0, 2).toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1>{character.name}</h1>
            <div className="top-bar-subtitle">
              {[character.race, character.className].filter(Boolean).join(' • ') ||
                'Avventuriero'}{' '}
              • Liv. {character.level}
            </div>
          </div>
        </div>
      </header>

      <div className="inventory-actions-bar">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowAddItem(true)}
        >
          <Plus size={18} />
          <span>Aggiungi Oggetto</span>
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setShowAddBag(true)}
        >
          <Briefcase size={17} />
          <span>Aggiungi borse</span>
        </button>
      </div>

      <div className="tip-banner">
        <Hand size={15} color="#d8a449" style={{ flexShrink: 0 }} />
        <span>
          <strong>Tocca</strong> un oggetto per scheda e note •{' '}
          <strong>Tieni premuto</strong> per spostarlo o ruotarlo col tasto dedicato.
        </span>
      </div>

      <main className="containers-stack">
        {character.containers.map((container) => (
          <InventoryGrid
            key={container.id}
            container={container}
            items={getItemsForContainer(character.items, container.id)}
            catalogMap={catalogMap}
            activeDragItemId={dragState?.itemId ?? null}
            stickyMoveItemId={stickyMove?.itemId ?? null}
            preview={preview}
            registerGridRef={registerGridRef}
            onItemPointerDown={handleItemPointerDown}
            onCellTap={handleCellTap}
            onAutoSort={handleAutoSort}
            onRemoveBag={handleRemoveBag}
          />
        ))}
      </main>

      {/* Floating drag ghost */}
      {dragState && draggedItem && draggedDef && (
        <div
          className="drag-ghost"
          style={{
            left: dragState.clientX,
            top: dragState.clientY,
            width:
              getEffectiveDimensions(draggedDef, dragState.rotated).w *
              dragState.cellWidthPx,
            height:
              getEffectiveDimensions(draggedDef, dragState.rotated).h *
              dragState.cellWidthPx,
          }}
        >
          <div
            className="re-item-inner"
            style={{
              background: `linear-gradient(145deg, ${
                draggedDef.color ?? '#8b6239'
              }55 0%, rgba(28, 24, 20, 0.96) 80%)`,
              borderColor: '#f5c96b',
            }}
          >
            <ItemIcon name={draggedDef.icon} size={22} />
            <span className="re-item-label">{draggedDef.name}</span>
          </div>
        </div>
      )}

      {/* Dedicated Rotate & Move Dock during drag or sticky move mode */}
      {(dragState || stickyMove) && (
        <div className="move-dock">
          <div className="move-dock-info">
            <div className="move-dock-title">
              {(draggedDef ?? stickyDef)?.name ?? 'Oggetto'}{' '}
              {(() => {
                const def = draggedDef ?? stickyDef;
                const rot = dragState?.rotated ?? stickyMove?.rotated ?? false;
                if (!def) return '';
                const d = getEffectiveDimensions(def, rot);
                return `(${d.w}×${d.h})`;
              })()}
            </div>
            <div className="move-dock-hint">
              {dragState
                ? 'Trascina su una griglia o tocca Ruota'
                : 'Tocca una casella per posizionare o Ruota 90°'}
            </div>
          </div>

          <div className="move-dock-actions">
            {dragState ? (
              <button
                type="button"
                className="rotate-hero-btn"
                onPointerDown={handleRotateDragLive}
              >
                <RotateCw size={17} />
                <span>Ruota 90°</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="rotate-hero-btn"
                  onClick={handleRotateSticky}
                >
                  <RotateCw size={17} />
                  <span>Ruota 90°</span>
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setStickyMove(null)}
                  title="Fatto / Annulla spostamento"
                  aria-label="Annulla spostamento"
                >
                  {stickyMove?.rotated !== stickyItem?.rotated ? (
                    <Check size={17} />
                  ) : (
                    <X size={17} />
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {showAddItem && (
        <AddItemModal
          catalog={catalog}
          containers={character.containers}
          onClose={() => setShowAddItem(false)}
          onAddCatalogItem={handleAddCatalogItem}
        />
      )}

      {showAddBag && (
        <AddBagModal
          character={character}
          bagsConfig={bagsConfig}
          onClose={() => setShowAddBag(false)}
          onAddBag={handleAddBag}
        />
      )}

      {selectedItem && selectedItemDef && (
        <ItemDetailModal
          item={selectedItem}
          definition={selectedItemDef}
          container={character.containers.find(
            (c) => c.id === selectedItem.containerInstanceId
          )}
          onClose={() => setSelectedItemId(null)}
          onUpdateNotes={handleUpdateNotes}
          onChangeQuantity={handleChangeQuantity}
          onSplitStack={handleSplitStack}
          onRotate={handleRotateFromCard}
          onStartMoveMode={(id) => {
            const it = character.items.find((x) => x.instanceId === id);
            if (it) {
              setStickyMove({ itemId: it.instanceId, rotated: it.rotated });
            }
          }}
          onDelete={handleDeleteItem}
        />
      )}

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`}>{toast.text}</div>
      )}
    </div>
  );
}
