import Phaser from "phaser";
import { TextureKeys } from "../assets/keys";
import { ButtonEdgeTracker, getPad } from "../input/gamepad";
import { fadeToScene } from "../utils/sceneTransition";

/** Opening narration — first-person, HRV-50 / Halcyon backstory. */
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

  constructor() {
    super("IntroScene");
  }

  create(): void {
    const { width, height } = this.scale;

    const bg = this.add
      .image(0, 0, TextureKeys.IntroBg)
      .setOrigin(0, 0)
      .setDisplaySize(width, height);
    bg.setAlpha(0);
    this.tweens.add({
      targets: bg,
      alpha: 1,
      duration: 1200,
      ease: "Sine.easeInOut",
    });

    const vignette = this.add.graphics();
    vignette.fillStyle(0x000000, 0.55);
    vignette.fillCircle(width / 2, height / 2, Math.max(width, height) * 0.65);
    vignette.setBlendMode(Phaser.BlendModes.MULTIPLY);

    const grain = this.add.graphics();
    for (let i = 0; i < 900; i++) {
      const gx = Phaser.Math.Between(0, width);
      const gy = Phaser.Math.Between(0, height);
      grain.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.02, 0.07));
      grain.fillRect(gx, gy, 1, 1);
    }
    grain.setBlendMode(Phaser.BlendModes.ADD);

    this.textObj = this.add
      .text(width / 2, height / 2 + 12, "", {
        fontFamily: "Georgia, Times New Roman, serif",
        fontSize: "30px",
        color: "#c8c2b8",
        align: "center",
        lineSpacing: 10,
        wordWrap: { width: width - 72 },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    const skipHint = this.add
      .text(width / 2, height - 40, "any key / any button — skip", {
        fontFamily: "monospace",
        fontSize: "17px",
        color: "#4a5060",
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({
      targets: skipHint,
      alpha: 0.55,
      delay: 2800,
      duration: 1200,
    });

    this.lineIndex = 0;
    this.running = true;
    this.bindSkip();
    this.showNextLine();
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
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.cleanupSkip();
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
    this.cleanupSkip();
    fadeToScene(this, "TitleScene", undefined, 900);
  }

  shutdown(): void {
    this.cleanupSkip();
  }
}
