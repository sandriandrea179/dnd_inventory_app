export interface ItemCatalogEntry {
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  description: string;
  stackable?: boolean;
  maxStack?: number;
  icon: string;
  color?: string;
  value?: string;
}

export interface BagConfigEntry {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  isDefault?: boolean;
  icon: string;
  color?: string;
  allowedCategories?: string[];
}

export interface CharacterContainer {
  id: string;
  bagTypeId: string;
  name: string;
  width: number;
  height: number;
  icon: string;
  color?: string;
  allowedCategories?: string[];
  isDefault?: boolean;
}

export interface PlacedItem {
  instanceId: string;
  catalogId: string;
  containerInstanceId: string;
  x: number;
  y: number;
  rotated: boolean;
  quantity: number;
  notes: string;
  customItem?: Omit<ItemCatalogEntry, 'id'>;
}

export interface Character {
  id: string;
  name: string;
  className: string;
  race: string;
  level: number;
  avatarColor: string;
  containers: CharacterContainer[];
  items: PlacedItem[];
  createdAt: string;
  updatedAt: string;
}

export interface SaveBackupPayload {
  version: number;
  exportedAt: string;
  characters: Character[];
}
