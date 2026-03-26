import { ButtonEdgeTracker, getPad, Pad } from "../input/gamepad";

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

  constructor(scene: Phaser.Scene) {
    const w = scene.scale.width;
    const h = 178;
    const y = scene.scale.height - h / 2 - 24;

    super(scene, w / 2, y);

    this.bg = scene.add
      .rectangle(0, 0, w - 40, h, 0x0c0c12, 0.92)
      .setStrokeStyle(2, 0x3a4458, 0.9);

    this.speakerText = scene.add
      .text(-(w - 40) / 2 + 18, -h / 2 + 16, "", {
        fontFamily: "Georgia, serif",
        fontSize: "22px",
        color: "#8ec5ff",
      })
      .setOrigin(0, 0);

    this.bodyText = scene.add
      .text(-(w - 40) / 2 + 18, -h / 2 + 50, "", {
        fontFamily: "Georgia, serif",
        fontSize: "30px",
        color: "#dcd8d0",
        wordWrap: { width: w - 80 },
        lineSpacing: 8,
      })
      .setOrigin(0, 0);

    this.hintText = scene.add
      .text((w - 40) / 2 - 18, h / 2 - 16, "", {
        fontFamily: "monospace",
        fontSize: "17px",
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

  update(): void {
    if (!this.dialogueOpen) return;
    const kb =
      (this.advanceKey && Phaser.Input.Keyboard.JustDown(this.advanceKey)) ||
      !!(this.enterKey && Phaser.Input.Keyboard.JustDown(this.enterKey));
    const pad = getPad(this.scene);
    const padA = !!(pad && this.padEdge.justDown(pad, Pad.A));
    if (kb || padA) {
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
    const line = this.lines[this.index];
    if (!line) return;
    this.speakerText.setText(line.speaker ? line.speaker.toUpperCase() : "");
    this.bodyText.setText(line.text);
    this.hintText.setText(
      this.index < this.lines.length - 1
        ? "SPACE / A — continue"
        : "SPACE / A — close",
    );
  }

  close(): void {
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
