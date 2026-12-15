import type {
  BagConfigEntry,
  Character,
  CharacterContainer,
  ItemCatalogEntry,
  PlacedItem,
} from '../types/inventory';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function resolveItemDefinition(
  item: PlacedItem,
  catalogMap: Map<string, ItemCatalogEntry>
): ItemCatalogEntry {
  if (item.customItem) {
    return {
      id: item.catalogId,
      ...item.customItem,
    };
  }
  const found = catalogMap.get(item.catalogId);
  if (found) return found;

  return {
    id: item.catalogId,
    name: `Oggetto (${item.catalogId})`,
    category: 'varie',
    width: 1,
    height: 1,
    description: 'Oggetto non presente nel catalogo JSON corrente.',
    stackable: false,
    icon: 'package',
    color: '#6e737b',
  };
}

export function getEffectiveDimensions(
  def: Pick<ItemCatalogEntry, 'width' | 'height'>,
  rotated: boolean
): { w: number; h: number } {
  return rotated
    ? { w: Math.max(1, def.height), h: Math.max(1, def.width) }
    : { w: Math.max(1, def.width), h: Math.max(1, def.height) };
}

export function isCategoryAllowed(
  container: Pick<CharacterContainer, 'allowedCategories'>,
  category: string
): boolean {
  if (!container.allowedCategories || container.allowedCategories.length === 0) {
    return true;
  }
  return container.allowedCategories.includes(category);
}

export function doRectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export interface PlacementCheckResult {
  valid: boolean;
  reason?: 'out_of_bounds' | 'category_not_allowed' | 'collision';
  collidingItemIds: string[];
}

export function checkPlacement(
  container: CharacterContainer,
  itemsInContainer: PlacedItem[],
  def: Pick<ItemCatalogEntry, 'width' | 'height' | 'category'>,
  x: number,
  y: number,
  rotated: boolean,
  catalogMap: Map<string, ItemCatalogEntry>,
  ignoreInstanceId?: string
): PlacementCheckResult {
  const { w, h } = getEffectiveDimensions(def, rotated);

  if (!isCategoryAllowed(container, def.category)) {
    return { valid: false, reason: 'category_not_allowed', collidingItemIds: [] };
  }

  if (x < 0 || y < 0 || x + w > container.width || y + h > container.height) {
    return { valid: false, reason: 'out_of_bounds', collidingItemIds: [] };
  }

  const collidingItemIds: string[] = [];
  for (const other of itemsInContainer) {
    if (other.instanceId === ignoreInstanceId) continue;
    const otherDef = resolveItemDefinition(other, catalogMap);
    const otherDim = getEffectiveDimensions(otherDef, other.rotated);
    if (doRectsOverlap(x, y, w, h, other.x, other.y, otherDim.w, otherDim.h)) {
      collidingItemIds.push(other.instanceId);
    }
  }

  if (collidingItemIds.length > 0) {
    return { valid: false, reason: 'collision', collidingItemIds };
  }

  return { valid: true, collidingItemIds: [] };
}

export function findFirstAvailableSpot(
  container: CharacterContainer,
  itemsInContainer: PlacedItem[],
  def: Pick<ItemCatalogEntry, 'width' | 'height' | 'category'>,
  catalogMap: Map<string, ItemCatalogEntry>,
  ignoreInstanceId?: string
): { x: number; y: number; rotated: boolean } | null {
  if (!isCategoryAllowed(container, def.category)) {
    return null;
  }

  const orientations = def.width === def.height ? [false] : [false, true];
  for (const rotated of orientations) {
    const { w, h } = getEffectiveDimensions(def, rotated);
    for (let y = 0; y <= container.height - h; y++) {
      for (let x = 0; x <= container.width - w; x++) {
        const res = checkPlacement(
          container,
          itemsInContainer,
          def,
          x,
          y,
          rotated,
          catalogMap,
          ignoreInstanceId
        );
        if (res.valid) {
          return { x, y, rotated };
        }
      }
    }
  }
  return null;
}

export function getItemsForContainer(
  items: PlacedItem[],
  containerId: string
): PlacedItem[] {
  return items.filter((item) => item.containerInstanceId === containerId);
}

export function orderContainers(
  containers: CharacterContainer[],
  preferredContainerId?: string
): CharacterContainer[] {
  if (!preferredContainerId) return containers;
  const preferred = containers.find((c) => c.id === preferredContainerId);
  if (!preferred) return containers;
  return [preferred, ...containers.filter((c) => c.id !== preferredContainerId)];
}

export interface AddItemResult {
  character: Character;
  addedCount: number;
  placedInstances: PlacedItem[];
  stackedIntoIds: string[];
  error?: string;
}

export function addItemToCharacter(
  character: Character,
  catalogEntry: ItemCatalogEntry,
  catalogMap: Map<string, ItemCatalogEntry>,
  options?: {
    preferredContainerId?: string;
    quantity?: number;
    notes?: string;
    isCustom?: boolean;
  }
): AddItemResult {
  const requestedQty = Math.max(1, options?.quantity ?? 1);
  const maxStack = catalogEntry.stackable ? Math.max(1, catalogEntry.maxStack ?? 99) : 1;
  const orderedContainers = orderContainers(
    character.containers,
    options?.preferredContainerId
  );

  let workingItems = [...character.items];
  let remaining = requestedQty;
  const placedInstances: PlacedItem[] = [];
  const stackedIntoIds: string[] = [];

  // 1. If stackable (and not a bespoke custom item override), fill existing stacks first
  if (catalogEntry.stackable && !options?.isCustom) {
    for (const container of orderedContainers) {
      if (remaining <= 0) break;
      if (!isCategoryAllowed(container, catalogEntry.category)) continue;

      for (let i = 0; i < workingItems.length && remaining > 0; i++) {
        const existing = workingItems[i];
        if (
          existing.containerInstanceId === container.id &&
          existing.catalogId === catalogEntry.id &&
          !existing.customItem &&
          existing.quantity < maxStack
        ) {
          const room = maxStack - existing.quantity;
          const addNow = Math.min(room, remaining);
          workingItems[i] = {
            ...existing,
            quantity: existing.quantity + addNow,
          };
          remaining -= addNow;
          stackedIntoIds.push(existing.instanceId);
        }
      }
    }
  }

  // 2. Place remaining as new grid item(s)
  while (remaining > 0) {
    const qtyForSlot = catalogEntry.stackable ? Math.min(remaining, maxStack) : 1;
    let placed = false;

    for (const container of orderedContainers) {
      const containerItems = getItemsForContainer(workingItems, container.id);
      const spot = findFirstAvailableSpot(
        container,
        containerItems,
        catalogEntry,
        catalogMap
      );
      if (spot) {
        const newItem: PlacedItem = {
          instanceId: createId('item'),
          catalogId: catalogEntry.id,
          containerInstanceId: container.id,
          x: spot.x,
          y: spot.y,
          rotated: spot.rotated,
          quantity: qtyForSlot,
          notes: options?.notes ?? '',
          ...(options?.isCustom
            ? {
                customItem: {
                  name: catalogEntry.name,
                  category: catalogEntry.category,
                  width: catalogEntry.width,
                  height: catalogEntry.height,
                  description: catalogEntry.description,
                  stackable: catalogEntry.stackable,
                  maxStack: catalogEntry.maxStack,
                  icon: catalogEntry.icon,
                  color: catalogEntry.color,
                  value: catalogEntry.value,
                },
              }
            : {}),
        };
        workingItems.push(newItem);
        placedInstances.push(newItem);
        remaining -= qtyForSlot;
        placed = true;
        break;
      }
    }

    if (!placed) {
      break;
    }
  }

  const addedCount = requestedQty - remaining;
  if (addedCount === 0) {
    return {
      character,
      addedCount: 0,
      placedInstances: [],
      stackedIntoIds: [],
      error:
        'Spazio insufficiente in tutti i contenitori! Riordina gli oggetti o aggiungi una nuova borsa.',
    };
  }

  return {
    character: {
      ...character,
      items: workingItems,
      updatedAt: new Date().toISOString(),
    },
    addedCount,
    placedInstances,
    stackedIntoIds,
    ...(remaining > 0
      ? {
          error: `Aggiunti ${addedCount} su ${requestedQty}: spazio esaurito per i restanti ${remaining}.`,
        }
      : {}),
  };
}

export function moveOrRotateItem(
  character: Character,
  instanceId: string,
  targetContainerId: string,
  x: number,
  y: number,
  rotated: boolean,
  catalogMap: Map<string, ItemCatalogEntry>
): { character: Character; success: boolean; merged?: boolean } {
  const item = character.items.find((i) => i.instanceId === instanceId);
  const targetContainer = character.containers.find((c) => c.id === targetContainerId);
  if (!item || !targetContainer) {
    return { character, success: false };
  }

  const def = resolveItemDefinition(item, catalogMap);
  const itemsInTarget = getItemsForContainer(character.items, targetContainerId);

  const placement = checkPlacement(
    targetContainer,
    itemsInTarget,
    def,
    x,
    y,
    rotated,
    catalogMap,
    instanceId
  );

  // If colliding with a single stackable item of the same type, try merging stacks
  if (
    !placement.valid &&
    placement.reason === 'collision' &&
    placement.collidingItemIds.length === 1 &&
    def.stackable &&
    !item.customItem
  ) {
    const targetItem = character.items.find(
      (i) => i.instanceId === placement.collidingItemIds[0]
    );
    if (
      targetItem &&
      targetItem.catalogId === item.catalogId &&
      !targetItem.customItem
    ) {
      const maxStack = Math.max(1, def.maxStack ?? 99);
      const room = maxStack - targetItem.quantity;
      if (room > 0) {
        const transfer = Math.min(room, item.quantity);
        const leftover = item.quantity - transfer;
        const updatedItems = character.items
          .map((i) => {
            if (i.instanceId === targetItem.instanceId) {
              return { ...i, quantity: i.quantity + transfer };
            }
            if (i.instanceId === item.instanceId) {
              return { ...i, quantity: leftover };
            }
            return i;
          })
          .filter((i) => i.quantity > 0);

        return {
          character: {
            ...character,
            items: updatedItems,
            updatedAt: new Date().toISOString(),
          },
          success: true,
          merged: true,
        };
      }
    }
  }

  if (!placement.valid) {
    return { character, success: false };
  }

  const updatedItems = character.items.map((i) =>
    i.instanceId === instanceId
      ? { ...i, containerInstanceId: targetContainerId, x, y, rotated }
      : i
  );

  return {
    character: {
      ...character,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    },
    success: true,
  };
}

export function rotateItemSmart(
  character: Character,
  instanceId: string,
  catalogMap: Map<string, ItemCatalogEntry>
): { character: Character; success: boolean; rotated: boolean } {
  const item = character.items.find((i) => i.instanceId === instanceId);
  if (!item) return { character, success: false, rotated: false };

  const container = character.containers.find((c) => c.id === item.containerInstanceId);
  if (!container) return { character, success: false, rotated: item.rotated };

  const def = resolveItemDefinition(item, catalogMap);
  if (def.width === def.height) {
    // 1x1 or square items look identical when rotated, toggle flag cleanly
    const updatedItems = character.items.map((i) =>
      i.instanceId === instanceId ? { ...i, rotated: !i.rotated } : i
    );
    return {
      character: {
        ...character,
        items: updatedItems,
        updatedAt: new Date().toISOString(),
      },
      success: true,
      rotated: !item.rotated,
    };
  }

  const nextRotated = !item.rotated;
  const { w, h } = getEffectiveDimensions(def, nextRotated);
  const itemsInContainer = getItemsForContainer(character.items, container.id);

  // Try exact same origin first, then clamped origin, then nearby offsets
  const candidateOrigins: Array<{ x: number; y: number }> = [
    { x: item.x, y: item.y },
    {
      x: Math.min(item.x, Math.max(0, container.width - w)),
      y: Math.min(item.y, Math.max(0, container.height - h)),
    },
  ];

  // Expand search in Manhattan distance inside the same container
  for (let dist = 1; dist <= Math.max(container.width, container.height); dist++) {
    for (let dy = -dist; dy <= dist; dy++) {
      for (let dx = -dist; dx <= dist; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== dist) continue;
        candidateOrigins.push({ x: item.x + dx, y: item.y + dy });
      }
    }
  }

  for (const pos of candidateOrigins) {
    const check = checkPlacement(
      container,
      itemsInContainer,
      def,
      pos.x,
      pos.y,
      nextRotated,
      catalogMap,
      instanceId
    );
    if (check.valid) {
      const updatedItems = character.items.map((i) =>
        i.instanceId === instanceId
          ? { ...i, x: pos.x, y: pos.y, rotated: nextRotated }
          : i
      );
      return {
        character: {
          ...character,
          items: updatedItems,
          updatedAt: new Date().toISOString(),
        },
        success: true,
        rotated: nextRotated,
      };
    }
  }

  return { character, success: false, rotated: item.rotated };
}

export function autoPackContainer(
  character: Character,
  containerId: string,
  catalogMap: Map<string, ItemCatalogEntry>
): { character: Character; success: boolean } {
  const container = character.containers.find((c) => c.id === containerId);
  if (!container) return { character, success: false };

  const containerItems = getItemsForContainer(character.items, containerId);
  if (containerItems.length <= 1) return { character, success: true };

  // Largest area first, then longest edge
  const sorted = [...containerItems].sort((a, b) => {
    const defA = resolveItemDefinition(a, catalogMap);
    const defB = resolveItemDefinition(b, catalogMap);
    const areaDiff = defB.width * defB.height - defA.width * defA.height;
    if (areaDiff !== 0) return areaDiff;
    return Math.max(defB.width, defB.height) - Math.max(defA.width, defA.height);
  });

  const packed: PlacedItem[] = [];
  for (const item of sorted) {
    const def = resolveItemDefinition(item, catalogMap);
    const spot = findFirstAvailableSpot(container, packed, def, catalogMap);
    if (!spot) {
      return { character, success: false };
    }
    packed.push({
      ...item,
      x: spot.x,
      y: spot.y,
      rotated: spot.rotated,
    });
  }

  const packedMap = new Map(packed.map((i) => [i.instanceId, i]));
  const updatedItems = character.items.map((i) => packedMap.get(i.instanceId) ?? i);

  return {
    character: {
      ...character,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    },
    success: true,
  };
}

export function addBagToCharacter(
  character: Character,
  bagConfig: BagConfigEntry
): { character: Character; added: boolean; error?: string } {
  const alreadyHasType = character.containers.some(
    (c) => c.bagTypeId === bagConfig.id
  );
  if (alreadyHasType) {
    return {
      character,
      added: false,
      error: `Il personaggio possiede già "${bagConfig.name}". È consentito 1 solo esemplare per tipo.`,
    };
  }

  const newContainer: CharacterContainer = {
    id: createId('bag'),
    bagTypeId: bagConfig.id,
    name: bagConfig.name,
    width: bagConfig.width,
    height: bagConfig.height,
    icon: bagConfig.icon,
    color: bagConfig.color,
    allowedCategories: bagConfig.allowedCategories,
    isDefault: false,
  };

  return {
    character: {
      ...character,
      containers: [...character.containers, newContainer],
      updatedAt: new Date().toISOString(),
    },
    added: true,
  };
}

export function removeBagFromCharacter(
  character: Character,
  containerId: string
): { character: Character; removed: boolean; error?: string } {
  const target = character.containers.find((c) => c.id === containerId);
  if (!target) return { character, removed: false, error: 'Contenitore non trovato.' };
  if (target.isDefault) {
    return {
      character,
      removed: false,
      error: 'Lo zaino base non può essere rimosso.',
    };
  }

  return {
    character: {
      ...character,
      containers: character.containers.filter((c) => c.id !== containerId),
      items: character.items.filter((i) => i.containerInstanceId !== containerId),
      updatedAt: new Date().toISOString(),
    },
    removed: true,
  };
}

export function countUsedSlots(
  container: CharacterContainer,
  itemsInContainer: PlacedItem[],
  catalogMap: Map<string, ItemCatalogEntry>
): number {
  let used = 0;
  for (const item of itemsInContainer) {
    const def = resolveItemDefinition(item, catalogMap);
    used += Math.max(1, def.width) * Math.max(1, def.height);
  }
  return Math.min(used, container.width * container.height);
}
