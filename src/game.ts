import Phaser from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "./gameConfig";
import { BootScene } from "./scenes/BootScene";
import { IntroScene } from "./scenes/IntroScene";
import { TitleScene } from "./scenes/TitleScene";
import { PrologueScene } from "./scenes/PrologueScene";
import { GameScene } from "./scenes/GameScene";
import { BattleScene } from "./scenes/BattleScene";

export function createGame(parent: string | HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: "#0a0a0f",
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      keyboard: true,
      gamepad: true,
    },
    audio: {
      disableWebAudio: false,
    },
    scene: [BootScene, IntroScene, TitleScene, PrologueScene, BattleScene, GameScene],
  });
}
