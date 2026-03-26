import type { InventoryState } from "../data/items";
import { defaultInventory } from "../data/items";

export const R = {
  masterVolume: "masterVolume",
  inventory: "inventory",
  playerHp: "playerHp",
  playerHpMax: "playerHpMax",
  prologueDataShard: "prologueDataShard",
  /** When true, Title "Continue" loads `GameScene` (placeholder until real saves). */
  saveExists: "saveExists",
} as const;

export function initGlobalRegistry(game: Phaser.Game): void {
  const r = game.registry;
  if (r.get(R.masterVolume) === undefined) {
    r.set(R.masterVolume, 1);
  }
  if (r.get(R.inventory) === undefined) {
    r.set(R.inventory, defaultInventory() as InventoryState);
  }
  if (r.get(R.playerHpMax) === undefined) {
    r.set(R.playerHpMax, 100);
  }
  if (r.get(R.playerHp) === undefined) {
    r.set(R.playerHp, 100);
  }
  r.set(R.prologueDataShard, false);
  if (r.get(R.saveExists) === undefined) {
    r.set(R.saveExists, false);
  }
}

export function getInventory(game: Phaser.Game): InventoryState {
  return (game.registry.get(R.inventory) as InventoryState) ?? {};
}

export function setInventory(game: Phaser.Game, inv: InventoryState): void {
  game.registry.set(R.inventory, { ...inv });
}
