import Phaser from "phaser";
import { TextureKeys } from "../assets/keys";
import { ButtonEdgeTracker, getMovementVector, getPad, Pad } from "../input/gamepad";
import { DialogueBox } from "../ui/DialogueBox";
import { fadeToScene } from "../utils/sceneTransition";

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private terminal!: Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
  private dialogue!: DialogueBox;
  private interactHint?: Phaser.GameObjects.Text;
  private moveSpeed = 140;
  private keyLeft!: Phaser.Input.Keyboard.Key;
  private keyRight!: Phaser.Input.Keyboard.Key;
  private keyUp!: Phaser.Input.Keyboard.Key;
  private keyDown!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private readonly padEdge = new ButtonEdgeTracker();

  constructor() {
    super("GameScene");
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .image(0, 0, TextureKeys.Area01Bg)
      .setOrigin(0, 0)
      .setDisplaySize(width, height)
      .setDepth(-2);

    const worldW = Math.max(width, 960);
    const worldH = Math.max(height, 540);
    this.physics.world.setBounds(32, 32, worldW - 64, worldH - 64);

    this.drawBounds(worldW, worldH);

    this.player = this.physics.add.sprite(worldW * 0.35, worldH * 0.55, TextureKeys.PlayerIdle);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(5);
    this.player.body.setSize(14, 20);
    this.player.body.setOffset(3, 6);

    const walls = this.physics.add.staticGroup();
    const mkWall = (x: number, y: number, w: number, h: number) => {
      const r = this.add.rectangle(x, y, w, h, 0x1a1c24, 0.88);
      this.physics.add.existing(r, true);
      walls.add(r);
    };
    mkWall(worldW / 2, 24, worldW, 48);
    mkWall(worldW / 2, worldH - 24, worldW, 48);
    mkWall(24, worldH / 2, 48, worldH);
    mkWall(worldW - 24, worldH / 2, 48, worldH);
    mkWall(worldW * 0.55, worldH * 0.42, 120, 24);

    this.physics.add.collider(this.player, walls);

    this.terminal = this.physics.add.staticSprite(
      worldW * 0.62,
      worldH * 0.52,
      TextureKeys.NpcTerminal,
    );
    this.terminal.setDepth(4);
    this.terminal.body.setSize(20, 24);
    this.terminal.body.setOffset(2, 6);

    this.physics.add.collider(this.player, this.terminal);

    this.dialogue = new DialogueBox(this);
    this.add.existing(this.dialogue);

    this.interactHint = this.add
      .text(0, 0, "E / A — interface", {
        fontFamily: "monospace",
        fontSize: "22px",
        color: "#6ee0c8",
      })
      .setOrigin(0.5, 1)
      .setDepth(9999)
      .setScrollFactor(0)
      .setVisible(false);

    this.add
      .text(24, 20, "Sector margin — walk to the terminal", {
        fontFamily: "Georgia, serif",
        fontSize: "24px",
        color: "#7a8294",
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.add
      .text(width - 24, 20, "ESC / Start — title", {
        fontFamily: "monospace",
        fontSize: "18px",
        color: "#5a6070",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100);

    const kb = this.input.keyboard;
    if (!kb) {
      throw new Error("Input plugin must expose a keyboard for this build.");
    }
    this.keyLeft = kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.keyRight = kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    this.keyUp = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.keyDown = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);

    const onEsc = () => {
      if (this.dialogue.isOpen()) return;
      fadeToScene(this, "TitleScene", undefined, 400);
    };
    const onE = () => {
      if (this.dialogue.isOpen()) return;
      if (!this.isNearTerminal()) return;
      this.openTerminalDialogue();
    };
    kb.on("keydown-ESC", onEsc);
    kb.on("keydown-E", onE);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off("keydown-ESC", onEsc);
      kb.off("keydown-E", onE);
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.fadeIn(500, 0, 0, 0);
  }

  private drawBounds(worldW: number, worldH: number): void {
    const g = this.add.graphics();
    g.lineStyle(2, 0x3a4458, 0.35);
    g.strokeRect(40, 40, worldW - 80, worldH - 80);
    g.setDepth(-1);
  }

  private isNearTerminal(): boolean {
    const d = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.terminal.x,
      this.terminal.y,
    );
    return d < 52;
  }

  private openTerminalDialogue(): void {
    this.dialogue.begin(
      [
        { speaker: "Relay Uplink", text: "SIGNAL: NULL // ORIGIN: REDACTED" },
        {
          speaker: "Relay Uplink",
          text: "A cure was never filed. Only marketing assets survived the burn.",
        },
        { speaker: "Relay Uplink", text: "Leave the corridor. Do not trust the logo." },
      ],
      () => {},
    );
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      this.player.setVelocity(0);
      this.player.anims.stop();
      this.player.setTexture(TextureKeys.PlayerIdle);
      this.dialogue.update();
      this.interactHint?.setVisible(false);
      return;
    }

    const pad = getPad(this);
    const stick = getMovementVector(pad);
    const stickActive = stick.x * stick.x + stick.y * stick.y > 0.01;

    let vx = 0;
    let vy = 0;
    if (stickActive) {
      vx = stick.x * this.moveSpeed;
      vy = stick.y * this.moveSpeed;
    } else {
      const left = this.keyA.isDown || this.keyLeft.isDown;
      const right = this.keyD.isDown || this.keyRight.isDown;
      const up = this.keyW.isDown || this.keyUp.isDown;
      const down = this.keyS.isDown || this.keyDown.isDown;
      if (left) vx -= 1;
      if (right) vx += 1;
      if (up) vy -= 1;
      if (down) vy += 1;
      const len = Math.hypot(vx, vy) || 1;
      vx = (vx / len) * this.moveSpeed;
      vy = (vy / len) * this.moveSpeed;
    }

    if (pad) {
      if (this.padEdge.justDown(pad, Pad.START) || this.padEdge.justDown(pad, Pad.BACK)) {
        if (!this.dialogue.isOpen()) {
          fadeToScene(this, "TitleScene", undefined, 400);
        }
      }
      if (
        this.padEdge.justDown(pad, Pad.A) &&
        !this.dialogue.isOpen() &&
        this.isNearTerminal()
      ) {
        this.openTerminalDialogue();
      }
    }

    if (vx === 0 && vy === 0) {
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      this.player.setTexture(TextureKeys.PlayerIdle);
    } else {
      this.player.setVelocity(vx, vy);
      this.player.play("player-walk-anim", true);
      this.player.setFlipX(vx < 0);
    }

    const showHint = this.isNearTerminal();
    if (this.interactHint) {
      this.interactHint.setVisible(showHint);
      this.interactHint.setPosition(this.scale.width / 2, this.scale.height - 150);
    }
  }
}
