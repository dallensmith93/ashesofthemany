import Phaser from "phaser";
import { TextureKeys } from "../assets/keys";
import { ButtonEdgeTracker, getPad } from "../input/gamepad";
import { fadeToScene } from "../utils/sceneTransition";

/** Short in-world beat after New Game (per design flow: Title → Intro Scene → Area). */
export class PrologueScene extends Phaser.Scene {
  private readonly padEdge = new ButtonEdgeTracker();
  private skipKb?: () => void;
  private exited = false;

  constructor() {
    super("PrologueScene");
  }

  create(): void {
    const { width, height } = this.scale;

    const bg = this.add
      .image(0, 0, TextureKeys.IntroBg)
      .setOrigin(0, 0)
      .setDisplaySize(width, height);
    bg.setAlpha(0.4);

    const line = this.add
      .text(width / 2, height / 2, "The relay is cold.\nThe corridor remembers nothing.", {
        fontFamily: "Georgia, serif",
        fontSize: "34px",
        color: "#b8b0a8",
        align: "center",
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: line,
      alpha: 1,
      duration: 1100,
      ease: "Sine.easeInOut",
      onComplete: () => {
        this.time.delayedCall(2400, () => {
          if (this.exited) return;
          this.tweens.add({
            targets: line,
            alpha: 0,
            duration: 900,
            ease: "Sine.easeInOut",
            onComplete: () => this.finishToGame(600),
          });
        });
      },
    });

    const skip = () => this.finishToGame(400);
    this.skipKb = skip;
    this.input.keyboard?.once("keydown", skip);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.skipKb) this.input.keyboard?.off("keydown", this.skipKb);
    });

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  private finishToGame(fadeMs: number): void {
    if (this.exited) return;
    this.exited = true;
    this.tweens.killAll();
    this.time.removeAllEvents();
    fadeToScene(this, "GameScene", undefined, fadeMs);
  }

  update(): void {
    const pad = getPad(this);
    if (pad && this.padEdge.anyButtonJustDown(pad)) {
      this.finishToGame(400);
    }
  }
}
