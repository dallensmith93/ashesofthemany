import Phaser from "phaser";
import { TextureKeys } from "../assets/keys";
import { ButtonEdgeTracker, getPad, Pad } from "../input/gamepad";
import { fadeToScene } from "../utils/sceneTransition";

const OPTIONS = ["New Game", "Exit"] as const;

export class TitleScene extends Phaser.Scene {
  private selected = 0;
  private labels: Phaser.GameObjects.Text[] = [];
  private lastMove = 0;
  private readonly padEdge = new ButtonEdgeTracker();
  private lastStickNav = 0;

  constructor() {
    super("TitleScene");
  }

  create(): void {
    const { width, height } = this.scale;

    const bg = this.add
      .image(0, 0, TextureKeys.TitleBg)
      .setOrigin(0, 0)
      .setDisplaySize(width, height);
    bg.setAlpha(0.85);
    this.tweens.add({
      targets: bg,
      alpha: 1,
      duration: 1400,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
      hold: 2000,
    });

    this.add
      .rectangle(0, 0, width, height, 0x000000, 0.35)
      .setOrigin(0, 0);

    const title = this.add
      .text(width / 2, height * 0.28, "ASHES OF THE MANY", {
        fontFamily: "Georgia, serif",
        fontSize: "58px",
        color: "#dfe6ee",
        align: "center",
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({
      targets: title,
      alpha: 1,
      duration: 1200,
      ease: "Sine.easeOut",
    });

    this.add
      .text(width / 2, height * 0.38, "—", {
        fontFamily: "Georgia, serif",
        fontSize: "22px",
        color: "#6a7488",
      })
      .setOrigin(0.5);

    const startY = height * 0.52;
    OPTIONS.forEach((label, i) => {
      const t = this.add
        .text(width / 2, startY + i * 52, label, {
          fontFamily: "monospace",
          fontSize: "30px",
          color: "#8890a0",
          align: "center",
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => {
          this.selected = i;
          this.refreshMenu();
        })
        .on("pointerdown", () => this.choose(i));
      this.labels.push(t);
    });

    const kb = this.input.keyboard;
    if (kb) {
      const up = () => this.moveSel(-1);
      const down = () => this.moveSel(1);
      const confirm = () => this.choose(this.selected);
      kb.on("keydown-UP", up);
      kb.on("keydown-DOWN", down);
      kb.on("keydown-W", up);
      kb.on("keydown-S", down);
      kb.on("keydown-ENTER", confirm);
      kb.on("keydown-SPACE", confirm);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        kb.off("keydown-UP", up);
        kb.off("keydown-DOWN", down);
        kb.off("keydown-W", up);
        kb.off("keydown-S", down);
        kb.off("keydown-ENTER", confirm);
        kb.off("keydown-SPACE", confirm);
      });
    }

    this.refreshMenu();

    this.add
      .text(width / 2, height - 36, "↑↓ / D-pad   ENTER / A   click", {
        fontFamily: "monospace",
        fontSize: "18px",
        color: "#4a5060",
      })
      .setOrigin(0.5);

    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  update(): void {
    const pad = getPad(this);
    if (!pad) return;
    const now = this.time.now;

    if (this.padEdge.justDown(pad, Pad.UP)) {
      this.moveSel(-1);
    } else if (this.padEdge.justDown(pad, Pad.DOWN)) {
      this.moveSel(1);
    }

    const ly = pad.leftStick.y;
    if (Math.abs(ly) > 0.55 && now - this.lastStickNav > 220) {
      this.lastStickNav = now;
      this.moveSel(ly < 0 ? -1 : 1);
    }

    if (this.padEdge.justDown(pad, Pad.A)) {
      this.choose(this.selected);
    }
  }

  private moveSel(delta: number): void {
    const now = this.time.now;
    if (now - this.lastMove < 160) return;
    this.lastMove = now;
    this.selected = Phaser.Math.Wrap(this.selected + delta, 0, OPTIONS.length);
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.labels.forEach((t, i) => {
      const on = i === this.selected;
      t.setColor(on ? "#e8ecf4" : "#8890a0");
      t.setStyle({ fontStyle: on ? "bold" : "normal" });
      if (on) t.setScale(1.04);
      else t.setScale(1);
    });
  }

  private choose(index: number): void {
    const opt = OPTIONS[index];
    if (opt === "New Game") {
      fadeToScene(this, "PrologueScene", undefined, 450);
      return;
    }
    if (opt === "Exit") {
      try {
        window.close();
      } catch {
        /* ignore */
      }
      this.add
        .text(this.scale.width / 2, this.scale.height / 2 + 120, "You can close this window.", {
          fontFamily: "Georgia, serif",
          fontSize: "22px",
          color: "#8a90a0",
        })
        .setOrigin(0.5);
    }
  }
}
