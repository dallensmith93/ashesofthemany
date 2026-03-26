import Phaser from "phaser";
import { TextureKeys } from "../assets/keys";
import { DESIGN_SCALE } from "../gameConfig";
import { ButtonEdgeTracker, getMovementVector, getPad, Pad } from "../input/gamepad";
import { DialogueBox } from "../ui/DialogueBox";
import {
  openInventoryModal,
  openOptionsModal,
  openPauseMenu,
  returnToTitle,
} from "../ui/GameMenus";
import { stopAllMusic } from "../systems/AudioManager";

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private terminal!: Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
  private dialogue!: DialogueBox;
  private interactHint?: Phaser.GameObjects.Text;
  private moveSpeed = 140 * DESIGN_SCALE;
  private keyLeft?: Phaser.Input.Keyboard.Key;
  private keyRight?: Phaser.Input.Keyboard.Key;
  private keyUp?: Phaser.Input.Keyboard.Key;
  private keyDown?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyPauseEsc?: Phaser.Input.Keyboard.Key;
  private keyPauseP?: Phaser.Input.Keyboard.Key;
  private readonly padEdge = new ButtonEdgeTracker();
  private physicsFrozen = false;
  private closePause?: () => void;
  private closeInv?: () => void;
  private closeOpt?: () => void;
  private uiFrozen = false;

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

    const S = DESIGN_SCALE;
    const worldW = Math.max(width, Math.round(960 * S));
    const worldH = Math.max(height, Math.round(540 * S));
    const edge = 32 * S;
    this.physics.world.setBounds(edge, edge, worldW - 2 * edge, worldH - 2 * edge);

    this.drawBounds(worldW, worldH);

    this.player = this.physics.add.sprite(worldW * 0.35, worldH * 0.55, TextureKeys.KaelIdle);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(5);
    this.player.setScale(S);
    this.player.body.setSize(14, 20);
    this.player.body.setOffset(3, 6);
    (this.player as unknown as { refreshBody: () => void }).refreshBody();

    const walls = this.physics.add.staticGroup();
    const mkWall = (x: number, y: number, w: number, h: number): void => {
      const r = this.add.rectangle(x, y, w, h, 0x1a1c24, 0.88);
      this.physics.add.existing(r, true);
      walls.add(r);
    };
    const t = 24 * S;
    const th = 48 * S;
    mkWall(worldW / 2, t, worldW, th);
    mkWall(worldW / 2, worldH - t, worldW, th);
    mkWall(t, worldH / 2, th, worldH);
    mkWall(worldW - t, worldH / 2, th, worldH);
    mkWall(worldW * 0.55, worldH * 0.42, 120 * S, 24 * S);

    this.physics.add.collider(this.player, walls);

    this.terminal = this.physics.add.staticSprite(
      worldW * 0.62,
      worldH * 0.52,
      TextureKeys.NpcTerminal,
    );
    this.terminal.setDepth(4);
    this.terminal.setScale(S);
    this.terminal.body.setSize(20 * S, 24 * S);
    this.terminal.body.setOffset(2 * S, 6 * S);
    (this.terminal as unknown as { refreshBody: () => void }).refreshBody();

    this.physics.add.collider(this.player, this.terminal);

    this.dialogue = new DialogueBox(this);
    this.add.existing(this.dialogue);

    const fsUi = `${Math.max(18, Math.round(height * 0.028))}px`;
    this.interactHint = this.add
      .text(0, 0, "E / A — interface", {
        fontFamily: "monospace",
        fontSize: fsUi,
        color: "#6ee0c8",
      })
      .setOrigin(0.5, 1)
      .setDepth(9999)
      .setScrollFactor(0)
      .setVisible(false);

    this.add
      .text(24 * S, 20 * S, "Chapter stub — sector margin", {
        fontFamily: "Georgia, serif",
        fontSize: fsUi,
        color: "#7a8294",
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.add
      .text(width - 24 * S, 20 * S, "P — pause   I — inventory", {
        fontFamily: "monospace",
        fontSize: `${Math.max(16, Math.round(height * 0.022))}px`,
        color: "#5a6070",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(100);

    const kb = this.input.keyboard;
    if (kb) {
      this.keyLeft = kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
      this.keyRight = kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
      this.keyUp = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
      this.keyDown = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyPauseEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.keyPauseP = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    }

    const onE = (): void => {
      if (this.dialogue.isOpen() || this.uiFrozen) return;
      if (!this.isNearTerminal()) return;
      this.openTerminalDialogue();
    };
    const onInv = (): void => {
      if (this.dialogue.isOpen() || this.uiFrozen) return;
      this.openInventoryOnly();
    };
    kb?.on("keydown-E", onE);
    kb?.on("keydown-I", onInv);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.off("keydown-E", onE);
      kb?.off("keydown-I", onInv);
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.fadeIn(500, 0, 0, 0);
  }

  private drawBounds(worldW: number, worldH: number): void {
    const m = 40 * DESIGN_SCALE;
    const g = this.add.graphics();
    g.lineStyle(2, 0x3a4458, 0.35);
    g.strokeRect(m, m, worldW - 2 * m, worldH - 2 * m);
    g.setDepth(-1);
  }

  private freezeWorld(): void {
    if (this.physicsFrozen) return;
    this.physics.world.pause();
    this.physicsFrozen = true;
    this.player.setVelocity(0);
    this.player.anims.stop();
    this.player.setTexture(TextureKeys.KaelIdle);
  }

  private unfreezeWorld(): void {
    if (!this.physicsFrozen) return;
    this.physics.world.resume();
    this.physicsFrozen = false;
  }

  private togglePause(): void {
    if (this.closePause) {
      this.closePause();
      this.closePause = undefined;
      this.unfreezeWorld();
      this.uiFrozen = false;
      return;
    }
    if (this.closeInv || this.closeOpt) return;
    this.freezeWorld();
    this.uiFrozen = true;
    this.closePause = openPauseMenu(this, {
      onResume: () => {
        this.closePause?.();
        this.closePause = undefined;
        this.unfreezeWorld();
        this.uiFrozen = false;
      },
      onOpenInventory: () => {
        this.closePause?.();
        this.closePause = undefined;
        this.closeInv = openInventoryModal(this, this.game, () => {
          this.closeInv = undefined;
          this.unfreezeWorld();
          this.uiFrozen = false;
        });
      },
      onOpenOptions: () => {
        this.closePause?.();
        this.closePause = undefined;
        this.closeOpt = openOptionsModal(this, this.game, () => {
          this.closeOpt = undefined;
          this.unfreezeWorld();
          this.uiFrozen = false;
        });
      },
      onTitle: () => {
        this.closePause?.();
        this.closePause = undefined;
        this.unfreezeWorld();
        this.uiFrozen = false;
        stopAllMusic(this, 400);
        returnToTitle(this);
      },
    });
  }

  private openInventoryOnly(): void {
    if (this.closeInv) return;
    this.freezeWorld();
    this.uiFrozen = true;
    this.closeInv = openInventoryModal(this, this.game, () => {
      this.closeInv = undefined;
      this.unfreezeWorld();
      this.uiFrozen = false;
    });
  }

  private isNearTerminal(): boolean {
    const d = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      this.terminal.x,
      this.terminal.y,
    );
    return d < 52 * DESIGN_SCALE;
  }

  private openTerminalDialogue(): void {
    this.freezeWorld();
    this.dialogue.begin(
      [
        { speaker: "Relay Uplink", text: "SIGNAL: NULL // ORIGIN: REDACTED" },
        {
          speaker: "Relay Uplink",
          text: "A cure was never filed. Only marketing assets survived the burn.",
        },
        { speaker: "Relay Uplink", text: "Leave the corridor. Do not trust the logo." },
      ],
      () => {
        this.unfreezeWorld();
      },
    );
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      this.player.setVelocity(0);
      this.player.anims.stop();
      this.player.setTexture(TextureKeys.KaelIdle);
      this.dialogue.update();
      this.interactHint?.setVisible(false);
      return;
    }

    const pauseKey =
      (!!this.keyPauseEsc && Phaser.Input.Keyboard.JustDown(this.keyPauseEsc)) ||
      (!!this.keyPauseP && Phaser.Input.Keyboard.JustDown(this.keyPauseP));
    if (pauseKey && !this.closeInv && !this.closeOpt) {
      this.togglePause();
    }

    if (this.uiFrozen || this.physicsFrozen) {
      const pad = getPad(this);
      if (pad && this.padEdge.justDown(pad, Pad.START) && this.closePause) {
        this.togglePause();
      }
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
      const left = !!this.keyA?.isDown || !!this.keyLeft?.isDown;
      const right = !!this.keyD?.isDown || !!this.keyRight?.isDown;
      const up = !!this.keyW?.isDown || !!this.keyUp?.isDown;
      const down = !!this.keyS?.isDown || !!this.keyDown?.isDown;
      if (left) vx -= 1;
      if (right) vx += 1;
      if (up) vy -= 1;
      if (down) vy += 1;
      const len = Math.hypot(vx, vy) || 1;
      vx = (vx / len) * this.moveSpeed;
      vy = (vy / len) * this.moveSpeed;
    }

    if (pad) {
      if (this.padEdge.justDown(pad, Pad.START)) {
        this.togglePause();
      }
      if (
        this.padEdge.justDown(pad, Pad.A) &&
        this.isNearTerminal()
      ) {
        this.openTerminalDialogue();
      }
    }

    if (vx === 0 && vy === 0) {
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      this.player.setTexture(TextureKeys.KaelIdle);
    } else {
      this.player.setVelocity(vx, vy);
      this.player.play("kael-walk-anim", true);
      this.player.setFlipX(vx < 0);
    }

    const showHint = this.isNearTerminal();
    if (this.interactHint) {
      this.interactHint.setVisible(showHint);
      this.interactHint.setPosition(
        this.scale.width / 2,
        this.scale.height - Math.round(this.scale.height * 0.12),
      );
    }
  }
}
