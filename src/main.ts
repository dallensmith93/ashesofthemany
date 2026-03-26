import { createGame } from "./game";
import { initGlobalRegistry } from "./registry/GameRegistry";

const el = document.getElementById("game-container");
if (!el) {
  throw new Error("Missing #game-container");
}

const game = createGame(el);
initGlobalRegistry(game);
