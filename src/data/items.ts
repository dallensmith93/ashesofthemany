export type ItemCategory = "consumable" | "key" | "misc";

export type ItemId =
  | "medkit"
  | "ration_pack"
  | "data_shard"
  | "halcyon_access_key";

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  /** Heal amount when used; 0 if not heal */
  healAmount: number;
  maxStack: number;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  medkit: {
    id: "medkit",
    name: "Field medkit",
    description: "Halcyon-issue stabilizer gel. Restores a chunk of vitality.",
    category: "consumable",
    healAmount: 35,
    maxStack: 5,
  },
  ration_pack: {
    id: "ration_pack",
    name: "Ration pack",
    description: "Dense calories. Tastes like guilt and plastic.",
    category: "consumable",
    healAmount: 0,
    maxStack: 9,
  },
  data_shard: {
    id: "data_shard",
    name: "Corrupted data shard",
    description: "Rescue logs end mid-sentence. Names redacted. Timestamps don't match.",
    category: "misc",
    healAmount: 0,
    maxStack: 1,
  },
  halcyon_access_key: {
    id: "halcyon_access_key",
    name: "Halcyon access key",
    description: "Low-clearance override. Opens what they want you to open.",
    category: "key",
    healAmount: 0,
    maxStack: 1,
  },
};

export type InventoryState = Partial<Record<ItemId, number>>;

export function defaultInventory(): InventoryState {
  return {
    medkit: 1,
    ration_pack: 2,
  };
}
