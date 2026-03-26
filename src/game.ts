import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene";
import { IntroScene } from "./scenes/IntroScene";
import { TitleScene } from "./scenes/TitleScene";
import { PrologueScene } from "./scenes/PrologueScene";
import { GameScene } from "./scenes/GameScene";

export function createGame(parent: string | HTMLElement): Phaser.Game {
  const w = Math.max(320, typeof window !== "undefined" ? window.innerWidth : 960);
  const h = Math.max(180, typeof window !== "undefined" ? window.innerHeight : 540);

  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: w,
    height: h,
    backgroundColor: "#0a0a0f",
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
      width: w,
      height: h,
    },
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      gamepad: true,
    },
    audio: {
      disableWebAudio: false,
    },
    scene: [BootScene, IntroScene, TitleScene, PrologueScene, GameScene],
  });
}
