import Phaser from "phaser";
import { TextureKeys, AudioKeys } from "../assets/keys";
import {
  ButtonEdgeTracker,
  getPad,
  isPlayStationStyle,
  Pad,
  PadSony,
} from "../input/gamepad";
import { R } from "../registry/GameRegistry";
import { playMusic, sfxMenuMove, sfxMenuSelect } from "../systems/AudioManager";
import { fadeToScene } from "../utils/sceneTransition";
import { openOptionsModal } from "../ui/GameMenus";

const OPTIONS = ["New Game", "Continue", "Options", "Exit"] as const;

export class TitleScene extends Phaser.Scene {
  private selected = 0;
  private labels: Phaser.GameObjects.Text[] = [];
  private lastMove = 0;
  private readonly padEdge = new ButtonEdgeTracker();
  private lastStickNav = 0;
  private toast?: Phaser.GameObjects.Text;

  constructor() {
    super("TitleScene");
  }

  create(): void {
    const { width, height } = this.scale;
    const fsTitle = `${Math.max(42, Math.round(height * 0.078))}px`;
    const fsMenu = `${Math.max(22, Math.round(height * 0.028))}px`;
    const fsDash = `${Math.max(20, Math.round(height * 0.026))}px`;
    const menuLine = Math.max(40, Math.round(height * 0.055));
    const fsHint = `${Math.max(16, Math.round(height * 0.022))}px`;

    playMusic(this, AudioKeys.TitleBgm, { loop: true, volume: 0.35, fadeIn: 900 });

    const bg = this.add
      .image(0, 0, TextureKeys.TitleBg)
      .setOrigin(0, 0)
      .setDisplaySize(width, height)
      .setDepth(0);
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
      .rectangle(0, 0, width, height, 0x000000, 0.38)
      .setOrigin(0, 0)
      .setDepth(1);

    const title = this.add
      .text(width / 2, height * 0.26, "ASHES OF THE MANY", {
        fontFamily: "Georgia, serif",
        fontSize: fsTitle,
        color: "#dfe6ee",
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(40)
      .setAlpha(0);
    this.tweens.add({
      targets: title,
      alpha: 1,
      duration: 1200,
      ease: "Sine.easeOut",
    });

    this.add
      .text(width / 2, height * 0.36, "—", {
        fontFamily: "Georgia, serif",
        fontSize: fsDash,
        color: "#6a7488",
      })
      .setOrigin(0.5)
      .setDepth(40);

    const startY = height * 0.48;
    OPTIONS.forEach((label, i) => {
      const t = this.add
        .text(width / 2, startY + i * menuLine, label, {
          fontFamily: "monospace",
          fontSize: fsMenu,
          color: "#8890a0",
          align: "center",
        })
        .setOrigin(0.5)
        .setDepth(50)
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => {
          if (this.selected !== i) sfxMenuMove(this);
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
      .text(width / 2, height - height * 0.035, "↑↓ / D-pad / stick   ENTER / A / Start   click", {
        fontFamily: "monospace",
        fontSize: fsHint,
        color: "#4a5060",
      })
      .setOrigin(0.5)
      .setDepth(50);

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

    const ps = isPlayStationStyle(pad);
    if (
      this.padEdge.justDown(pad, Pad.A) ||
      this.padEdge.justDown(pad, Pad.START) ||
      (ps && this.padEdge.justDown(pad, PadSony.OPTIONS)) ||
      (ps && this.padEdge.justDown(pad, PadSony.X))
    ) {
      this.choose(this.selected);
    }
  }

  private moveSel(delta: number): void {
    const now = this.time.now;
    if (now - this.lastMove < 160) return;
    this.lastMove = now;
    sfxMenuMove(this);
    this.selected = Phaser.Math.Wrap(this.selected + delta, 0, OPTIONS.length);
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.labels.forEach((t, i) => {
      const on = i === this.selected;
      const disabled = OPTIONS[i] === "Continue" && !this.game.registry.get(R.saveExists);
      t.setColor(disabled ? "#4a5060" : on ? "#e8ecf4" : "#8890a0");
      t.setStyle({ fontStyle: on ? "bold" : "normal" });
      t.setScale(on ? 1.04 : 1);
    });
  }

  private showToast(msg: string): void {
    this.toast?.destroy();
    const w = this.scale.width;
    const h = this.scale.height;
    this.toast = this.add
      .text(w / 2, h * 0.72, msg, {
        fontFamily: "monospace",
        fontSize: `${Math.max(16, Math.round(h * 0.022))}px`,
        color: "#8ec5ff",
        align: "center",
        wordWrap: { width: w - Math.round(h * 0.08) },
      })
      .setOrigin(0.5)
      .setDepth(5000);
    this.toast.setAlpha(0);
    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 220,
    });
    this.time.delayedCall(2800, () => {
      this.toast?.destroy();
      this.toast = undefined;
    });
  }

  private choose(index: number): void {
    const opt = OPTIONS[index];
    sfxMenuSelect(this);
    if (opt === "New Game") {
      // Let PrologueScene `playMusic` fade out title BGM — do not stop/tween on this scene
      // or tweens die when Title shuts down mid-fade and audio breaks.
      fadeToScene(this, "PrologueScene", undefined, 450);
      return;
    }
    if (opt === "Continue") {
      if (!this.game.registry.get(R.saveExists)) {
        this.showToast("No save data yet. Continue is disabled.");
        return;
      }
      fadeToScene(this, "GameScene", undefined, 450);
      return;
    }
    if (opt === "Options") {
      openOptionsModal(this, this.game, () => {});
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
          fontSize: "18px",
          color: "#8a90a0",
        })
        .setOrigin(0.5);
    }
  }
}
