import type {
  BagConfigEntry,
  Character,
  ItemCatalogEntry,
  SaveBackupPayload,
} from '../types/inventory';
import { createId } from './gridEngine';

const STORAGE_KEY = 'dnd_re_inventory_characters_v1';

export const AVATAR_COLORS = [
  '#b83b3b',
  '#3b7bb8',
  '#3e8e5c',
  '#9c5bbf',
  '#c9852c',
  '#2d9494',
];

export const CATEGORY_LABELS: Record<string, string> = {
  tutti: 'Tutti',
  armi: 'Armi',
  armature: 'Armature',
  pozioni: 'Pozioni',
  equipaggiamento: 'Equipaggiamento',
  strumenti: 'Strumenti',
  magici: 'Magici',
  tesori: 'Tesori',
};

export function createCharacter(
  params: { name: string; className: string; race: string; level: number; avatarColor?: string },
  bagsConfig: BagConfigEntry[]
): Character {
  const defaultBag =
    bagsConfig.find((b) => b.isDefault) ??
    bagsConfig[0] ?? {
      id: 'zaino_base',
      name: 'Zaino da Avventuriero',
      description: 'Zaino standard',
      width: 6,
      height: 5,
      isDefault: true,
      icon: 'backpack',
      color: '#8b6239',
    };

  const now = new Date().toISOString();
  return {
    id: createId('char'),
    name: params.name.trim() || 'Avventuriero',
    className: params.className.trim() || 'Avventuriero',
    race: params.race.trim() || '',
    level: Math.max(1, Math.min(20, params.level || 1)),
    avatarColor:
      params.avatarColor ??
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    containers: [
      {
        id: createId('bag'),
        bagTypeId: defaultBag.id,
        name: defaultBag.name,
        width: defaultBag.width,
        height: defaultBag.height,
        icon: defaultBag.icon,
        color: defaultBag.color,
        allowedCategories: defaultBag.allowedCategories,
        isDefault: true,
      },
    ],
    items: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadCharactersFromStorage(): Character[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveCharactersToStorage(characters: Character[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  } catch (err) {
    console.error('Errore nel salvataggio locale:', err);
  }
}

export function exportCharactersJson(characters: Character[]): string {
  const payload: SaveBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    characters,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedCharactersJson(jsonText: string): Character[] {
  const parsed = JSON.parse(jsonText) as SaveBackupPayload | Character[];
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.characters)
      ? parsed.characters
      : null;

  if (!list) {
    throw new Error('Formato JSON non valido: atteso elenco personaggi.');
  }

  for (const ch of list) {
    if (
      !ch ||
      typeof ch.id !== 'string' ||
      typeof ch.name !== 'string' ||
      !Array.isArray(ch.containers) ||
      !Array.isArray(ch.items)
    ) {
      throw new Error('Dati personaggio incompleti o danneggiati.');
    }
  }
  return list;
}

export async function fetchLocalConfig(): Promise<{
  items: ItemCatalogEntry[];
  bags: BagConfigEntry[];
}> {
  const [itemsRes, bagsRes] = await Promise.all([
    fetch('/data/items.json'),
    fetch('/data/bags.json'),
  ]);

  if (!itemsRes.ok || !bagsRes.ok) {
    throw new Error('Impossibile caricare i file JSON di configurazione locali.');
  }

  const [items, bags] = (await Promise.all([
    itemsRes.json(),
    bagsRes.json(),
  ])) as [ItemCatalogEntry[], BagConfigEntry[]];

  return { items, bags };
}
