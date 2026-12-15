import { describe, expect, it } from 'vitest';
import type { BagConfigEntry, ItemCatalogEntry } from '../types/inventory';
import {
  addBagToCharacter,
  addItemToCharacter,
  autoPackContainer,
  checkPlacement,
  moveOrRotateItem,
  removeBagFromCharacter,
  rotateItemSmart,
} from './gridEngine';
import { createCharacter } from './storage';

const TEST_BAGS: BagConfigEntry[] = [
  {
    id: 'zaino_base',
    name: 'Zaino Base',
    description: 'Zaino standard',
    width: 4,
    height: 4,
    isDefault: true,
    icon: 'backpack',
  },
  {
    id: 'borsa_conservante',
    name: 'Borsa Conservante',
    description: 'Molti slot',
    width: 6,
    height: 6,
    isDefault: false,
    icon: 'sparkles',
  },
  {
    id: 'bandoliera_pozioni',
    name: 'Bandoliera per Pozioni',
    description: 'Solo pozioni',
    width: 4,
    height: 1,
    isDefault: false,
    icon: 'flask',
    allowedCategories: ['pozioni'],
  },
];

const TEST_CATALOG: ItemCatalogEntry[] = [
  {
    id: 'spada_lunga',
    name: 'Spada Lunga',
    category: 'armi',
    width: 1,
    height: 4,
    description: 'Arma 1x4',
    stackable: false,
    icon: 'swords',
  },
  {
    id: 'scudo',
    name: 'Scudo',
    category: 'armature',
    width: 2,
    height: 2,
    description: 'Scudo 2x2',
    stackable: false,
    icon: 'shield',
  },
  {
    id: 'pozione',
    name: 'Pozione',
    category: 'pozioni',
    width: 1,
    height: 1,
    description: 'Cura',
    stackable: true,
    maxStack: 3,
    icon: 'flask',
  },
];

const catalogMap = new Map(TEST_CATALOG.map((i) => [i.id, i]));

describe('gridEngine', () => {
  it('places items, rotates to fit, and prevents overlap', () => {
    let char = createCharacter(
      { name: 'Aldric', className: 'Guerriero', race: 'Umano', level: 3 },
      TEST_BAGS
    );

    const sword = TEST_CATALOG[0]; // 1x4
    const shield = TEST_CATALOG[1]; // 2x2

    const r1 = addItemToCharacter(char, sword, catalogMap);
    expect(r1.addedCount).toBe(1);
    char = r1.character;

    const r2 = addItemToCharacter(char, shield, catalogMap);
    expect(r2.addedCount).toBe(1);
    char = r2.character;

    const swordInstance = char.items.find((i) => i.catalogId === 'spada_lunga')!;
    // Sword is at (0,0) vertical 1x4, shield is at (1,0) 2x2.
    // Trying to move sword onto shield (1,0) should fail
    const badMove = moveOrRotateItem(
      char,
      swordInstance.instanceId,
      char.containers[0].id,
      1,
      0,
      false,
      catalogMap
    );
    expect(badMove.success).toBe(false);

    // Moving sword rotated 90 deg (4x1) to row y=3 should succeed!
    const goodMove = moveOrRotateItem(
      char,
      swordInstance.instanceId,
      char.containers[0].id,
      0,
      3,
      true,
      catalogMap
    );
    expect(goodMove.success).toBe(true);
    char = goodMove.character;

    const movedSword = char.items.find((i) => i.instanceId === swordInstance.instanceId)!;
    expect(movedSword.rotated).toBe(true);
    expect(movedSword.y).toBe(3);
  });

  it('stacks consumables up to maxStack and merges dragged stacks', () => {
    let char = createCharacter(
      { name: 'Lyra', className: 'Ladro', race: 'Elfo', level: 2 },
      TEST_BAGS
    );
    const potion = TEST_CATALOG[2]; // maxStack 3

    // Add 4 potions -> 1 stack of 3 + 1 stack of 1
    const res = addItemToCharacter(char, potion, catalogMap, { quantity: 4 });
    expect(res.addedCount).toBe(4);
    char = res.character;
    expect(char.items).toHaveLength(2);
    expect(char.items[0].quantity).toBe(3);
    expect(char.items[1].quantity).toBe(1);

    // Reduce first stack to 2, then drag second stack onto first stack to merge back to 3!
    char = {
      ...char,
      items: char.items.map((it, idx) =>
        idx === 0 ? { ...it, quantity: 2 } : it
      ),
    };
    const merged = moveOrRotateItem(
      char,
      char.items[1].instanceId,
      char.containers[0].id,
      char.items[0].x,
      char.items[0].y,
      false,
      catalogMap
    );
    expect(merged.success).toBe(true);
    expect(merged.merged).toBe(true);
    expect(merged.character.items).toHaveLength(1);
    expect(merged.character.items[0].quantity).toBe(3);
  });

  it('enforces max 1 bag per type per character and category restrictions', () => {
    let char = createCharacter(
      { name: 'Bram', className: 'Chierico', race: 'Nano', level: 4 },
      TEST_BAGS
    );

    const bagHold = TEST_BAGS[1];
    const bandolier = TEST_BAGS[2];

    const add1 = addBagToCharacter(char, bagHold);
    expect(add1.added).toBe(true);
    char = add1.character;

    // Adding a second Bag of Holding to the same character must fail
    const addDup = addBagToCharacter(char, bagHold);
    expect(addDup.added).toBe(false);

    // Adding Bandolier should succeed
    const addBand = addBagToCharacter(char, bandolier);
    expect(addBand.added).toBe(true);
    char = addBand.character;

    const bandContainer = char.containers.find(
      (c) => c.bagTypeId === 'bandoliera_pozioni'
    )!;
    // Sword should NOT be allowed in potion-only bandolier
    const checkSword = checkPlacement(
      bandContainer,
      [],
      TEST_CATALOG[0],
      0,
      0,
      true,
      catalogMap
    );
    expect(checkSword.valid).toBe(false);
    expect(checkSword.reason).toBe('category_not_allowed');

    // Removing default backpack is forbidden; removing added bag works
    expect(removeBagFromCharacter(char, char.containers[0].id).removed).toBe(false);
    expect(removeBagFromCharacter(char, bandContainer.id).removed).toBe(true);
  });

  it('smartly rotates near edges and auto-packs container', () => {
    let char = createCharacter(
      { name: 'Kael', className: 'Ranger', race: 'Mezzelfo', level: 5 },
      TEST_BAGS
    );
    const sword = TEST_CATALOG[0]; // 1x4
    const res = addItemToCharacter(char, sword, catalogMap);
    char = res.character;
    const swordId = char.items[0].instanceId;

    // Sword starts at (0,0) 1x4; rotating smartly to 4x1 succeeds at (0,0)
    const rot = rotateItemSmart(char, swordId, catalogMap);
    expect(rot.success).toBe(true);
    expect(rot.rotated).toBe(true);
    char = rot.character;

    const pack = autoPackContainer(char, char.containers[0].id, catalogMap);
    expect(pack.success).toBe(true);
  });
});
