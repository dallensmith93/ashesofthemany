import { createGame } from "./game";

const el = document.getElementById("game-container");
if (!el) {
  throw new Error("Missing #game-container");
}

createGame(el);
