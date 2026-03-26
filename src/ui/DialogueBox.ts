import {
  ButtonEdgeTracker,
  getPad,
  isPlayStationStyle,
  Pad,
  PadSony,
} from "../input/gamepad";
import { sfxDialogueAdvance } from "../systems/AudioManager";

export type DialogueLine = { speaker?: string; text: string };

export class DialogueBox extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly speakerText: Phaser.GameObjects.Text;
  private readonly bodyText: Phaser.GameObjects.Text;
  private readonly hintText: Phaser.GameObjects.Text;
  private lines: DialogueLine[] = [];
  private index = 0;
  private dialogueOpen = false;
  private advanceKey?: Phaser.Input.Keyboard.Key;
  private enterKey?: Phaser.Input.Keyboard.Key;
  private readonly padEdge = new ButtonEdgeTracker();
  private twTimer?: Phaser.Time.TimerEvent;
  private charIndex = 0;
  private linePlain = "";

  constructor(scene: Phaser.Scene) {
    const w = scene.scale.width;
    const sh = scene.scale.height;
    const h = Math.max(160, Math.round(sh * 0.22));
    const pad = Math.max(24, Math.round(sh * 0.028));
    const y = sh - h / 2 - Math.round(sh * 0.045);

    super(scene, w / 2, y);

    this.bg = scene.add
      .rectangle(0, 0, w - pad * 2, h, 0x0c0c12, 0.92)
      .setStrokeStyle(2, 0x3a4458, 0.9);

    const fsSp = `${Math.max(20, Math.round(sh * 0.026))}px`;
    const fsBody = `${Math.max(24, Math.round(sh * 0.032))}px`;
    const fsHint = `${Math.max(15, Math.round(sh * 0.02))}px`;

    this.speakerText = scene.add
      .text(-(w - pad * 2) / 2 + pad * 0.75, -h / 2 + pad * 0.55, "", {
        fontFamily: "Georgia, serif",
        fontSize: fsSp,
        color: "#8ec5ff",
      })
      .setOrigin(0, 0);

    this.bodyText = scene.add
      .text(-(w - pad * 2) / 2 + pad * 0.75, -h / 2 + pad * 1.7, "", {
        fontFamily: "Georgia, serif",
        fontSize: fsBody,
        color: "#dcd8d0",
        wordWrap: { width: w - pad * 4 },
        lineSpacing: Math.round(sh * 0.012),
      })
      .setOrigin(0, 0);

    this.hintText = scene.add
      .text((w - pad * 2) / 2 - pad * 0.75, h / 2 - pad * 0.55, "", {
        fontFamily: "monospace",
        fontSize: fsHint,
        color: "#6a7080",
      })
      .setOrigin(1, 1);

    this.add([this.bg, this.speakerText, this.bodyText, this.hintText]);
    this.setDepth(10000);
    this.setVisible(false);
    this.setScrollFactor(0);
  }

  begin(lines: DialogueLine[], onComplete?: () => void): void {
    this.lines = lines;
    this.index = 0;
    this.dialogueOpen = true;
    this.onComplete = onComplete ?? null;
    this.setVisible(true);
    this.ensureKeys();
    this.renderLine();
  }

  private onComplete: (() => void) | null = null;

  private ensureKeys(): void {
    if (!this.scene.input.keyboard) return;
    this.advanceKey = this.scene.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE,
    );
    this.enterKey = this.scene.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ENTER,
    );
  }

  private clearTypewriter(): void {
    if (this.twTimer) {
      this.twTimer.remove(false);
      this.twTimer = undefined;
    }
  }

  update(): void {
    if (!this.dialogueOpen) return;
    const kb =
      (this.advanceKey && Phaser.Input.Keyboard.JustDown(this.advanceKey)) ||
      !!(this.enterKey && Phaser.Input.Keyboard.JustDown(this.enterKey));
    const pad = getPad(this.scene);
    const ps = isPlayStationStyle(pad);
    const padAdvance = !!(
      pad &&
      (this.padEdge.justDown(pad, Pad.A) ||
        this.padEdge.justDown(pad, Pad.START) ||
        (ps &&
          (this.padEdge.justDown(pad, PadSony.X) ||
            this.padEdge.justDown(pad, PadSony.OPTIONS))))
    );
    if (kb || padAdvance) {
      if (this.charIndex < this.linePlain.length) {
        this.clearTypewriter();
        this.charIndex = this.linePlain.length;
        this.bodyText.setText(this.linePlain);
        return;
      }
      sfxDialogueAdvance(this.scene);
      this.advance();
    }
  }

  private advance(): void {
    this.index += 1;
    if (this.index >= this.lines.length) {
      this.close();
      return;
    }
    this.renderLine();
  }

  private renderLine(): void {
    this.clearTypewriter();
    const line = this.lines[this.index];
    if (!line) return;
    this.speakerText.setText(line.speaker ? line.speaker.toUpperCase() : "");
    this.linePlain = line.text;
    this.charIndex = 0;
    this.bodyText.setText("");
    this.hintText.setText(
      this.index < this.lines.length - 1
        ? "SPACE / A / Start — continue"
        : "SPACE / A / Start — close",
    );

    const step = 2;
    const delay = Math.max(18, Math.round((this.scene.scale.height / 1080) * 26));
    this.twTimer = this.scene.time.addEvent({
      delay,
      loop: true,
      callback: () => {
        this.charIndex = Math.min(this.linePlain.length, this.charIndex + step);
        this.bodyText.setText(this.linePlain.slice(0, this.charIndex));
        if (this.charIndex >= this.linePlain.length) {
          this.clearTypewriter();
        }
      },
    });
  }

  close(): void {
    this.clearTypewriter();
    this.dialogueOpen = false;
    this.setVisible(false);
    const done = this.onComplete;
    this.onComplete = null;
    done?.();
  }

  isOpen(): boolean {
    return this.dialogueOpen;
  }
}
