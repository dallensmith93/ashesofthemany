import Phaser from "phaser";
import { TextureKeys, AudioKeys } from "../assets/keys";
import { ButtonEdgeTracker, getPad } from "../input/gamepad";
import { playMusic, stopAllMusic } from "../systems/AudioManager";
import { fadeToScene } from "../utils/sceneTransition";

/** Opening narration — preserve core writing; pacing via scenes and fades. */
const LINES = [
  "It had been 5 years since half the population was killed by a deadly virus known as HRV-50.",
  "It was an unfortunate accident that caused the virus to spread. The Halcyon Corporation had many fail-safes—yet one thing they did not expect was human error.",
  "The virus spread quickly, killing half of its victims in a matter of hours.",
  "Most of us lucky to survive were truly not lucky. My wife, my oldest boy—their lives were taken that day.",
  "Riots. Protests. Anything you can think of—it happened.",
  "Most of us have moved on, but now we work for the Halcyon Corporation.",
  "In hopes to gain some answers—even though Halcyon means calm, peace, and prosperity.",
  "I know there is more than meets the eye. I intend to find out what.",
] as const;

/** Line indices (inclusive) per visual beat: ruined world → Halcyon → aftermath → outro. */
const BEATS: { from: number; to: number; bg: string; showDrone: boolean; showGroup: boolean }[] = [
  { from: 0, to: 2, bg: TextureKeys.IntroBg1, showDrone: false, showGroup: false },
  { from: 3, to: 5, bg: TextureKeys.IntroBg2, showDrone: true, showGroup: true },
  { from: 6, to: 7, bg: TextureKeys.IntroBg3, showDrone: false, showGroup: false },
];

function readTimeMsForLine(text: string): number {
  const n = text.length;
  const base = 2200;
  const perChar = 42;
  const lastBoost = text.endsWith(".") && n < 72 ? 400 : 0;
  return Phaser.Math.Clamp(base + n * perChar + lastBoost, 2600, 9000);
}

export class IntroScene extends Phaser.Scene {
  private lineIndex = 0;
  private textObj?: Phaser.GameObjects.Text;
  private skipListener?: () => void;
  private running = false;
  private readonly padEdge = new ButtonEdgeTracker();
  private skipButton?: Phaser.GameObjects.Container;
  private layers: {
    bg?: Phaser.GameObjects.Image;
    fog?: Phaser.GameObjects.Image;
    ash?: Phaser.GameObjects.Image;
    drone?: Phaser.GameObjects.Image;
    group?: Phaser.GameObjects.Image;
    kael?: Phaser.GameObjects.Image;
  } = {};
  private ashParticles: Phaser.GameObjects.Graphics[] = [];
  private camTween?: Phaser.Tweens.Tween;

  constructor() {
    super("IntroScene");
  }

  create(): void {
    const { width, height } = this.scale;

    playMusic(this, AudioKeys.IntroMusic, { loop: true, volume: 0.38, fadeIn: 1400 });

    const black = this.add.rectangle(0, 0, width, height, 0x000000, 1).setOrigin(0);
    black.setDepth(-10);
    this.tweens.add({
      targets: black,
      alpha: 0,
      duration: 1800,
      ease: "Sine.easeInOut",
    });

    this.buildBeatLayer(width, height, BEATS[0]!);

    const vignette = this.add.graphics();
    vignette.fillStyle(0x000000, 0.5);
    vignette.fillCircle(width / 2, height / 2, Math.max(width, height) * 0.72);
    vignette.setBlendMode(Phaser.BlendModes.MULTIPLY);
    vignette.setDepth(500);

    this.spawnAsh(width, height);

    const fsBody = `${Math.max(24, Math.round(height * 0.034))}px`;
    const fsHint = `${Math.max(16, Math.round(height * 0.022))}px`;
    this.textObj = this.add
      .text(width / 2, height / 2 + height * 0.03, "", {
        fontFamily: "Georgia, Times New Roman, serif",
        fontSize: fsBody,
        color: "#c8c2b8",
        align: "center",
        lineSpacing: Math.round(height * 0.014),
        wordWrap: { width: width - Math.round(height * 0.08) },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(600);

    const skipHint = this.add
      .text(width / 2, height - height * 0.05, "Skip — button (corner) · any key · gamepad", {
        fontFamily: "monospace",
        fontSize: fsHint,
        color: "#4a5060",
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(600);
    this.tweens.add({
      targets: skipHint,
      alpha: 0.55,
      delay: 2800,
      duration: 1200,
    });

    this.addSkipIntroButton();

    this.lineIndex = 0;
    this.running = true;
    this.bindSkip();
    this.startCameraDrift(width, height);
    this.showNextLine();
  }

  private buildBeatLayer(
    width: number,
    height: number,
    beat: (typeof BEATS)[number],
  ): void {
    Object.values(this.layers).forEach((o) => o?.destroy());
    this.layers = {};

    const mk = (key: string, depth: number, alpha = 1) => {
      if (!this.textures.exists(key)) return undefined;
      return this.add
        .image(0, 0, key)
        .setOrigin(0, 0)
        .setDisplaySize(width, height)
        .setDepth(depth)
        .setAlpha(alpha);
    };

    this.layers.bg = mk(beat.bg, 0, 0);
    if (this.layers.bg) {
      this.layers.bg.setAlpha(0);
      this.tweens.add({
        targets: this.layers.bg,
        alpha: 1,
        duration: 1400,
        ease: "Sine.easeInOut",
      });
    }

    this.layers.fog = mk(TextureKeys.FogOverlay, 2, 0.35);
    this.layers.ash = mk(TextureKeys.AshOverlay, 3, 0.25);

    if (beat.showGroup) {
      this.layers.group = mk(TextureKeys.SilhouetteGroup, 1, 0.85);
      if (this.layers.group) {
        this.layers.group.setY(height * 0.08);
        this.tweens.add({
          targets: this.layers.group,
          y: height * 0.04,
          duration: 8000,
          ease: "Sine.easeInOut",
          yoyo: true,
          repeat: -1,
        });
      }
    }

    if (beat.showDrone) {
      this.layers.drone = mk(TextureKeys.HalcyonDrone, 4, 0.9);
      if (this.layers.drone) {
        this.layers.drone.setPosition(width * 0.62, height * 0.18);
        this.layers.drone.setScale(1.2);
        this.tweens.add({
          targets: this.layers.drone,
          x: width * 0.22,
          duration: 12000,
          ease: "Sine.easeInOut",
          yoyo: true,
          repeat: -1,
        });
      }
    }

    if (beat.bg === TextureKeys.IntroBg3) {
      this.layers.kael = mk(TextureKeys.KaelIntro, 2, 0);
      if (this.layers.kael) {
        this.layers.kael.setPosition(width * 0.38, height * 0.42);
        this.layers.kael.setScale(1.15);
        this.tweens.add({
          targets: this.layers.kael,
          alpha: 0.95,
          duration: 2000,
          delay: 400,
          ease: "Sine.easeOut",
        });
      }
    }
  }

  private currentBeatIndex(): number {
    for (let i = 0; i < BEATS.length; i++) {
      const b = BEATS[i]!;
      if (this.lineIndex >= b.from && this.lineIndex <= b.to) return i;
    }
    return BEATS.length - 1;
  }

  private maybeSwapBeat(width: number, height: number): void {
    const idx = this.currentBeatIndex();
    const beat = BEATS[idx];
    if (!beat) return;
    const wantBg = beat.bg;
    if (this.layers.bg?.texture.key !== wantBg) {
      this.buildBeatLayer(width, height, beat);
    } else if (beat.showDrone && !this.layers.drone?.active) {
      this.buildBeatLayer(width, height, beat);
    } else if (beat.showGroup && !this.layers.group?.active) {
      this.buildBeatLayer(width, height, beat);
    }
  }

  private spawnAsh(width: number, height: number): void {
    for (let i = 0; i < 48; i++) {
      const g = this.add.graphics();
      g.setDepth(400);
      const draw = () => {
        g.clear();
        g.fillStyle(0xc8c0b8, Phaser.Math.FloatBetween(0.08, 0.22));
        g.fillCircle(0, 0, Phaser.Math.Between(1, 2));
      };
      draw();
      const x = Phaser.Math.Between(0, width);
      const y = Phaser.Math.Between(0, height);
      g.setPosition(x, y);
      this.tweens.add({
        targets: g,
        x: { from: x, to: x + Phaser.Math.Between(-40, 40) },
        y: { from: y, to: height + 20 },
        duration: Phaser.Math.Between(6000, 12000),
        repeat: -1,
        onRepeat: () => {
          g.setX(Phaser.Math.Between(0, width));
          g.setY(-10);
          draw();
        },
      });
      this.ashParticles.push(g);
    }
  }

  private startCameraDrift(_width: number, _height: number): void {
    const cam = this.cameras.main;
    cam.setZoom(1.02);
    this.camTween?.stop();
    this.camTween = this.tweens.add({
      targets: cam,
      scrollX: 12,
      scrollY: 6,
      duration: 14000,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  private addSkipIntroButton(): void {
    const { width, height } = this.scale;
    const fs = `${Math.max(15, Math.round(height * 0.022))}px`;
    const edge = Math.max(14, Math.round(height * 0.018));
    const bw = Math.min(200, Math.round(width * 0.22));
    const bh = Math.max(40, Math.round(height * 0.06));
    const cx = width - edge - bw / 2;
    const cy = height - edge - bh / 2 - Math.round(height * 0.06);

    const bg = this.add
      .rectangle(0, 0, bw, bh, 0x12141c, 0.94)
      .setStrokeStyle(2, 0x4a6080);
    const label = this.add
      .text(0, 0, "Skip to title", {
        fontFamily: "monospace",
        fontSize: fs,
        color: "#c8d4e8",
      })
      .setOrigin(0.5);

    const c = this.add.container(cx, cy, [bg, label]);
    c.setScrollFactor(0, 0);
    c.setDepth(620);
    c.setSize(bw, bh);
    c.setInteractive({ useHandCursor: true });
    c.on("pointerdown", () => this.skipToTitle());
    c.setAlpha(0);
    this.tweens.add({
      targets: c,
      alpha: 1,
      delay: 800,
      duration: 500,
    });
    this.skipButton = c;
  }

  private destroySkipIntroButton(): void {
    this.skipButton?.destroy(true);
    this.skipButton = undefined;
  }

  private bindSkip(): void {
    const anyKey = () => {
      this.skipToTitle();
    };
    this.skipListener = anyKey;
    this.input.keyboard?.once("keydown", anyKey);
  }

  private skipToTitle(): void {
    if (!this.running) return;
    this.running = false;
    this.destroySkipIntroButton();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.camTween?.stop();
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.setZoom(1);
    this.cleanupSkip();
    stopAllMusic(this, 700);
    fadeToScene(this, "TitleScene", undefined, 700);
  }

  update(): void {
    if (!this.running) return;
    const pad = getPad(this);
    if (pad && this.padEdge.anyButtonJustDown(pad)) {
      this.skipToTitle();
    }
  }

  private cleanupSkip(): void {
    if (this.skipListener) {
      this.input.keyboard?.off("keydown", this.skipListener);
      this.skipListener = undefined;
    }
  }

  private showNextLine(): void {
    if (!this.running || !this.textObj) return;
    const { width, height } = this.scale;
    this.maybeSwapBeat(width, height);

    if (this.lineIndex >= LINES.length) {
      this.finishIntro();
      return;
    }
    const line = LINES[this.lineIndex] ?? "";
    this.lineIndex += 1;
    this.textObj.setText(line);
    this.textObj.setAlpha(0);
    this.tweens.add({
      targets: this.textObj,
      alpha: 1,
      duration: 900,
      ease: "Sine.easeInOut",
      onComplete: () => {
        const hold = readTimeMsForLine(line);
        this.time.delayedCall(hold, () => {
          if (!this.running || !this.textObj) return;
          this.tweens.add({
            targets: this.textObj,
            alpha: 0,
            duration: 800,
            ease: "Sine.easeInOut",
            onComplete: () => this.showNextLine(),
          });
        });
      },
    });
  }

  private finishIntro(): void {
    if (!this.running) return;
    this.running = false;
    this.destroySkipIntroButton();
    this.cleanupSkip();
    this.camTween?.stop();
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.setZoom(1);
    stopAllMusic(this, 900);
    const veil = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0)
      .setOrigin(0)
      .setDepth(2000);
    this.tweens.add({
      targets: veil,
      alpha: 1,
      duration: 1100,
      ease: "Sine.easeInOut",
      onComplete: () => {
        fadeToScene(this, "TitleScene", undefined, 200);
      },
    });
  }

  shutdown(): void {
    this.destroySkipIntroButton();
    this.cleanupSkip();
    this.ashParticles.forEach((p) => p.destroy());
    this.ashParticles = [];
  }
}
