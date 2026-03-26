/**
 * Extension hooks — not implemented in the vertical slice.
 * Wire systems here later: quests, combat, inventory, saves.
 */
export interface QuestState {
  activeId: string | null;
  completed: string[];
}

export interface CombatState {
  enabled: boolean;
}

export interface InventoryState {
  items: string[];
}

export interface SaveMeta {
  version: number;
  slot: number;
}

export const GameHooks = {
  quests: null as QuestState | null,
  combat: null as CombatState | null,
  inventory: null as InventoryState | null,
  save: null as SaveMeta | null,
};
