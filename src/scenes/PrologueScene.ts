import Phaser from "phaser";
import { TextureKeys, AudioKeys } from "../assets/keys";
import { defaultInventory } from "../data/items";
import { DESIGN_SCALE, GAME_HEIGHT } from "../gameConfig";
import { ButtonEdgeTracker, getMovementVector, getPad, Pad } from "../input/gamepad";
import { R, getInventory, setInventory } from "../registry/GameRegistry";
import { playMusic, stopAllMusic } from "../systems/AudioManager";
import { DialogueBox } from "../ui/DialogueBox";
import {
  openInventoryModal,
  openOptionsModal,
  openPauseMenu,
  returnToTitle,
} from "../ui/GameMenus";
import { fadeToScene } from "../utils/sceneTransition";

/**
 * Prologue: HALCYON'S PROMISE
 * Phase 1 — Cinematic intro (deploy)
 * Phase 2 — Controlled movement
 * Phase 3 — Exploration (terminal, shard, barrier)
 * Phase 4 — Lyra encounter
 * Phase 5 — First battle
 * Phase 6 — Exit to main game
 */
export class PrologueScene extends Phaser.Scene {
  static readonly PHASE = {
    CINEMATIC_INTRO: 1,
    CONTROLLED_MOVEMENT: 2,
    EXPLORATION: 3,
    LYRA_ENCOUNTER: 4,
    FIRST_BATTLE: 5,
    EXIT_TRANSITION: 6,
  } as const;

  private phase: number = PrologueScene.PHASE.CINEMATIC_INTRO;
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private dialogue!: DialogueBox;
  private lyra!: Phaser.GameObjects.Sprite;
  private overworldEnemy!: Phaser.GameObjects.Sprite;
  private shardZone!: Phaser.GameObjects.Rectangle;
  private shardCollected = false;
  private terminalUsed = false;
  private lyraSpoke = false;
  private battleDone = false;
  private battleStarted = false;
  private movementHintShown = false;
  private subtitle?: Phaser.GameObjects.Text;
  private phaseLabel?: Phaser.GameObjects.Text;
  /** World width in game pixels (wider than view for scroll). */
  private readonly worldW = Math.round(1080 * DESIGN_SCALE);
  private readonly worldH = GAME_HEIGHT;
  private moveSpeed = 125 * DESIGN_SCALE;
  private keyLeft?: Phaser.Input.Keyboard.Key;
  private keyRight?: Phaser.Input.Keyboard.Key;
  private keyUp?: Phaser.Input.Keyboard.Key;
  private keyDown?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keyE?: Phaser.Input.Keyboard.Key;
  private keyPauseEsc?: Phaser.Input.Keyboard.Key;
  private keyPauseP?: Phaser.Input.Keyboard.Key;
  private keySkipSpace?: Phaser.Input.Keyboard.Key;
  private keySkipEnter?: Phaser.Input.Keyboard.Key;
  private skipOpeningCutsceneBtn?: Phaser.GameObjects.Container;
  private readonly padEdge = new ButtonEdgeTracker();
  private physicsFrozen = false;
  private closePause?: () => void;
  private closeInv?: () => void;
  private closeOpt?: () => void;
  private uiFrozen = false;

  constructor() {
    super("PrologueScene");
  }

  create(): void {
    const g = this.game;
    g.registry.set(R.inventory, defaultInventory());
    g.registry.set(R.playerHp, (g.registry.get(R.playerHpMax) as number) ?? 100);
    g.registry.set(R.prologueDataShard, false);

    this.phase = PrologueScene.PHASE.CINEMATIC_INTRO;
    this.shardCollected = false;
    this.terminalUsed = false;
    this.lyraSpoke = false;
    this.battleDone = false;
    this.battleStarted = false;
    this.movementHintShown = false;

    const { width } = this.scale;
    const m = 32 * DESIGN_SCALE;
    const m2 = 48 * DESIGN_SCALE;
    this.physics.world.setBounds(m, m2, this.worldW - 2 * m, this.worldH - 2 * m2);

    this.add
      .image(0, 0, TextureKeys.PrologueZ1)
      .setOrigin(0, 0)
      .setDisplaySize(this.worldW, this.worldH)
      .setDepth(-6)
      .setAlpha(0.92);

    this.add
      .image(0, 0, TextureKeys.PrologueZ2)
      .setOrigin(0, 0)
      .setDisplaySize(this.worldW, this.worldH)
      .setDepth(-5)
      .setAlpha(0.55);

    this.add
      .image(0, 0, TextureKeys.PrologueRuins)
      .setOrigin(0, 0)
      .setDisplaySize(this.worldW, this.worldH)
      .setDepth(-4)
      .setAlpha(0.4);

    this.addFog();

    const S = DESIGN_SCALE;
    const walls = this.physics.add.staticGroup();
    const wall = (x: number, y: number, w: number, h: number): void => {
      const r = this.add.rectangle(x, y, w, h, 0x14161e, 0);
      this.physics.add.existing(r, true);
      walls.add(r);
    };
    const e = 28 * S;
    const t = 56 * S;
    wall(this.worldW / 2, e, this.worldW, t);
    wall(this.worldW / 2, this.worldH - e, this.worldW, t);
    wall(e, this.worldH / 2, t, this.worldH);
    wall(this.worldW - e, this.worldH / 2, t, this.worldH);
    wall(180 * S, this.worldH * 0.55, 24 * S, 140 * S);
    wall(420 * S, this.worldH * 0.42, 200 * S, 20 * S);

    this.player = this.physics.add.sprite(96 * S, this.worldH * 0.55, TextureKeys.KaelIdle);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(5);
    this.player.setScale(S);
    this.player.body.setSize(14, 20);
    this.player.body.setOffset(3, 6);
    (this.player as unknown as { refreshBody: () => void }).refreshBody();
    this.player.setAlpha(0);

    this.physics.add.collider(this.player, walls);

    const term = this.physics.add.staticSprite(
      340 * S,
      this.worldH * 0.52,
      TextureKeys.PrologueTerminalArt,
    );
    term.setDepth(4);
    term.setScale(0.85 * S);
    const tb = term.body as Phaser.Physics.Arcade.StaticBody | undefined;
    if (tb) {
      tb.setSize(28 * S, 32 * S);
      tb.setOffset(2 * S, 4 * S);
    }
    (term as unknown as { refreshBody: () => void }).refreshBody();
    this.physics.add.collider(this.player, term);

    this.shardZone = this.add.rectangle(
      260 * S,
      this.worldH * 0.48,
      36 * S,
      36 * S,
      0x2ee6d6,
      0.35,
    );
    this.physics.add.existing(this.shardZone, true);
    this.shardZone.setDepth(3);

    this.lyra = this.physics.add.sprite(560 * S, this.worldH * 0.56, TextureKeys.LyraIdle);
    this.lyra.setDepth(5);
    this.lyra.setFlipX(true);
    this.lyra.setScale(S);
    const lb = this.lyra.body as Phaser.Physics.Arcade.Body | undefined;
    if (lb) {
      lb.setImmovable(true);
      lb.setSize(14, 22);
      lb.setOffset(3, 6);
    }
    (this.lyra as unknown as { refreshBody: () => void }).refreshBody();
    this.physics.add.collider(this.player, this.lyra);

    this.overworldEnemy = this.add.sprite(920 * S, this.worldH * 0.54, TextureKeys.EnemyScavengerIdle);
    this.overworldEnemy.setDepth(5);
    this.overworldEnemy.setFlipX(true);
    this.overworldEnemy.setScale(S);

    this.dialogue = new DialogueBox(this);
    this.add.existing(this.dialogue);

    const uiFs = `${Math.max(16, Math.round(this.scale.height * 0.028))}px`;
    this.phaseLabel = this.add
      .text(12 * S, 10 * S, "HALCYON'S PROMISE — Phase 1", {
        fontFamily: "monospace",
        fontSize: uiFs,
        color: "#5a6070",
      })
      .setScrollFactor(0)
      .setDepth(120);

    this.add
      .text(width - 12 * S, 10 * S, "P — pause   I — inventory", {
        fontFamily: "monospace",
        fontSize: uiFs,
        color: "#5a6070",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(120);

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
      this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.keyPauseEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.keyPauseP = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      this.keySkipSpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keySkipEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    const onInvKey = (): void => {
      if (this.dialogue.isOpen() || this.uiFrozen) return;
      if (this.phase === PrologueScene.PHASE.CINEMATIC_INTRO) return;
      if (this.phase >= PrologueScene.PHASE.FIRST_BATTLE && !this.battleDone) return;
      this.openInventoryOnly();
    };
    kb?.on("keydown-I", onInvKey);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.off("keydown-I", onInvKey);
      this.events.off("prologue-battle-end", this.onBattleEnd, this);
    });

    this.events.on("prologue-battle-end", this.onBattleEnd, this);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.fadeIn(400, 0, 0, 0);

    this.runPhase1Cinematic();
  }

  private addFog(): void {
    const g = this.add.graphics();
    g.fillStyle(0x1a2030, 0.22);
    g.fillRect(0, 0, this.worldW, this.worldH);
    g.setDepth(80);
    this.tweens.add({
      targets: g,
      alpha: 0.55,
      duration: 4200,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  private setPhaseLabel(text: string): void {
    this.phaseLabel?.setText(text);
  }

  private showSubtitle(text: string, durationMs: number, done?: () => void): void {
    this.subtitle?.destroy();
    const w = this.scale.width;
    this.subtitle = this.add
      .text(w / 2, this.scale.height * 0.72, text, {
        fontFamily: "monospace",
        fontSize: `${Math.max(16, Math.round(this.scale.height * 0.034))}px`,
        color: "#9aa8c0",
        align: "center",
        wordWrap: { width: w - 48 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(9000)
      .setAlpha(0);
    this.tweens.add({
      targets: this.subtitle,
      alpha: 1,
      duration: 500,
      onComplete: () => {
        this.time.delayedCall(durationMs, () => {
          this.tweens.add({
            targets: this.subtitle,
            alpha: 0,
            duration: 450,
            onComplete: () => {
              this.subtitle?.destroy();
              this.subtitle = undefined;
              done?.();
            },
          });
        });
      },
    });
  }

  private runPhase1Cinematic(): void {
    this.setPhaseLabel("HALCYON'S PROMISE — Phase 1 · Cinematic");
    playMusic(this, AudioKeys.TensionMusic, { loop: true, volume: 0.28, fadeIn: 800 });

    const cam = this.cameras.main;
    cam.stopFollow();
    cam.setScroll(0, (this.worldH - this.scale.height) / 2);
    this.tweens.add({
      targets: cam,
      scrollX: 220 * DESIGN_SCALE,
      duration: 3400,
      ease: "Sine.easeInOut",
      onComplete: () => {
        this.time.delayedCall(400, () => {
          this.showSubtitle(
            "HALCYON COMMS // Deploying field asset into QZ-11. Maintain heat discipline.",
            3200,
            () => {
              this.showSubtitle(
                "PERIMETER LIVE // Civilian corridor denied. Logs route to central.",
                2800,
                () => {
                  this.showSubtitle(
                    "KAEL // Copy. The ruin doesn't want us here.",
                    2200,
                    () => {
                      this.finishPhase1();
                    },
                  );
                },
              );
            },
          );
        });
      },
    });

    this.addOpeningCutsceneSkipButton();
  }

  private addOpeningCutsceneSkipButton(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const fs = `${Math.max(14, Math.round(h * 0.02))}px`;
    const edge = Math.max(12, Math.round(h * 0.016));
    const bw = Math.min(220, Math.round(w * 0.28));
    const bh = Math.max(38, Math.round(h * 0.055));
    const cx = w - edge - bw / 2;
    const cy = h - edge - bh / 2;

    const bg = this.add
      .rectangle(0, 0, bw, bh, 0x12141c, 0.94)
      .setStrokeStyle(2, 0x4a6080);
    const label = this.add
      .text(0, 0, "Skip cutscene", {
        fontFamily: "monospace",
        fontSize: fs,
        color: "#c8d4e8",
      })
      .setOrigin(0.5);

    const hint = this.add
      .text(0, bh * 0.5 + 18, "Space · Enter · gamepad", {
        fontFamily: "monospace",
        fontSize: `${Math.max(11, Math.round(h * 0.016))}px`,
        color: "#5a6478",
      })
      .setOrigin(0.5, 0);

    const c = this.add.container(cx, cy - 10, [bg, label, hint]);
    c.setScrollFactor(0, 0);
    c.setDepth(9200);
    c.setInteractive(
      new Phaser.Geom.Rectangle(-bw / 2, -bh / 2, bw, bh + 40),
      Phaser.Geom.Rectangle.Contains,
    );
    c.on("pointerdown", () => this.skipPhase1Cinematic());
    c.setAlpha(0);
    this.tweens.add({
      targets: c,
      alpha: 1,
      delay: 500,
      duration: 450,
    });
    this.skipOpeningCutsceneBtn = c;
  }

  private destroyOpeningCutsceneSkipButton(): void {
    this.skipOpeningCutsceneBtn?.destroy(true);
    this.skipOpeningCutsceneBtn = undefined;
  }

  /** Skip the Phase 1 deploy cinematic and start movement. */
  private skipPhase1Cinematic(): void {
    if (this.phase !== PrologueScene.PHASE.CINEMATIC_INTRO) return;
    this.destroyOpeningCutsceneSkipButton();
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.subtitle?.destroy();
    this.subtitle = undefined;
    this.cameras.main.stopFollow();
    this.finishPhase1();
  }

  private finishPhase1(): void {
    this.destroyOpeningCutsceneSkipButton();
    this.phase = PrologueScene.PHASE.CONTROLLED_MOVEMENT;
    this.setPhaseLabel("HALCYON'S PROMISE — Phase 2 · Movement");
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.tweens.add({
      targets: this.player,
      alpha: 1,
      duration: 900,
      ease: "Sine.easeOut",
    });
    playMusic(this, AudioKeys.ExplorationMusic, { loop: true, volume: 0.32, fadeIn: 1200 });
    this.time.delayedCall(600, () => {
      this.showSubtitle("WASD / arrows — move   E — interact", 3800);
    });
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

  private onBattleEnd(payload: { won: boolean; fled?: boolean }): void {
    this.battleDone = true;
    this.phase = PrologueScene.PHASE.EXIT_TRANSITION;
    this.setPhaseLabel("HALCYON'S PROMISE — Phase 6 · Exit");
    playMusic(this, AudioKeys.ExplorationMusic, { loop: true, volume: 0.28, fadeIn: 900 });
    this.overworldEnemy.setAlpha(0.25);
    const msg = payload.fled
      ? "You break contact—footsteps scatter into the ash."
      : "The scavenger drops. The silence afterward is worse than the noise.";
    this.showSubtitle(msg, 2600, () => {
      this.dialogue.begin(
        [
          {
            speaker: "Lyra Cade",
            text: "Halcyon will call that a clean kill. They'll file it before you exhale.",
          },
          {
            speaker: "Kael",
            text: "Then we move before the ink dries.",
          },
          {
            speaker: "Lyra Cade",
            text: "East maintenance—there's a gap in their map. Don't make me regret this.",
          },
        ],
        () => {
          this.game.registry.set(R.saveExists, true);
          stopAllMusic(this, 600);
          fadeToScene(this, "GameScene", undefined, 700);
        },
      );
    });
  }

  update(): void {
    if (this.dialogue.isOpen()) {
      this.dialogue.update();
      return;
    }

    const pauseKey =
      (!!this.keyPauseEsc && Phaser.Input.Keyboard.JustDown(this.keyPauseEsc)) ||
      (!!this.keyPauseP && Phaser.Input.Keyboard.JustDown(this.keyPauseP));
    if (pauseKey && !this.closeInv && !this.closeOpt) {
      if (
        this.phase !== PrologueScene.PHASE.CINEMATIC_INTRO &&
        !(this.phase >= PrologueScene.PHASE.FIRST_BATTLE && !this.battleDone)
      ) {
        this.togglePause();
      }
    }

    if (this.uiFrozen || this.physicsFrozen) {
      const pad = getPad(this);
      if (pad && this.padEdge.justDown(pad, Pad.START) && this.closePause) {
        this.togglePause();
      }
      return;
    }

    if (this.phase === PrologueScene.PHASE.CINEMATIC_INTRO) {
      const pad = getPad(this);
      if (pad && this.padEdge.anyButtonJustDown(pad)) {
        this.skipPhase1Cinematic();
      }
      const skipKeys =
        (!!this.keySkipSpace && Phaser.Input.Keyboard.JustDown(this.keySkipSpace)) ||
        (!!this.keySkipEnter && Phaser.Input.Keyboard.JustDown(this.keySkipEnter));
      if (skipKeys) {
        this.skipPhase1Cinematic();
      }
      return;
    }

    if (
      this.phase === PrologueScene.PHASE.CONTROLLED_MOVEMENT &&
      this.player.x > 200 * DESIGN_SCALE &&
      !this.movementHintShown
    ) {
      this.movementHintShown = true;
      this.phase = PrologueScene.PHASE.EXPLORATION;
      this.setPhaseLabel("HALCYON'S PROMISE — Phase 3 · Exploration");
    }

    if (this.phase >= PrologueScene.PHASE.EXPLORATION && !this.shardCollected) {
      if (this.physics.overlap(this.player, this.shardZone)) {
        this.collectShard();
      }
    }

    if (
      this.phase >= PrologueScene.PHASE.EXPLORATION &&
      this.keyE &&
      Phaser.Input.Keyboard.JustDown(this.keyE) &&
      !this.terminalUsed
    ) {
      const d = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        340 * DESIGN_SCALE,
        this.worldH * 0.52,
      );
      if (d < 64 * DESIGN_SCALE) {
        this.openTerminal();
      }
    }

    if (
      this.phase >= PrologueScene.PHASE.EXPLORATION &&
      this.terminalUsed &&
      this.shardCollected &&
      !this.lyraSpoke
    ) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.lyra.x, this.lyra.y);
      if (d < 56 * DESIGN_SCALE) {
        this.startLyra();
      }
    }

    if (
      this.lyraSpoke &&
      !this.battleStarted &&
      this.player.x > 820 * DESIGN_SCALE &&
      this.phase < PrologueScene.PHASE.FIRST_BATTLE
    ) {
      this.startBattle();
    }

    const pad = getPad(this);
    if (pad) {
      if (this.padEdge.justDown(pad, Pad.START)) {
        this.togglePause();
      }
    }

    this.movePlayer(pad ?? null);
  }

  private collectShard(): void {
    this.shardCollected = true;
    this.shardZone.setVisible(false);
    const inv = { ...getInventory(this.game), data_shard: 1 };
    setInventory(this.game, inv);
    this.game.registry.set(R.prologueDataShard, true);
    this.showSubtitle("Picked up: corrupted data shard", 2200);
  }

  private openTerminal(): void {
    this.terminalUsed = true;
    this.freezeWorld();
    this.dialogue.begin(
      [
        {
          speaker: "Checkpoint terminal",
          text: "RESCUE LOG 11-B: subject transferred… [ENTRY MISSING]",
        },
        {
          speaker: "Checkpoint terminal",
          text: "NOTE: perimeter seal requested by non-field office. Timestamp scrubbed.",
        },
        {
          speaker: "Kael",
          text: "Someone's editing the wreckage.",
        },
      ],
      () => {
        this.unfreezeWorld();
      },
    );
  }

  private startLyra(): void {
    this.lyraSpoke = true;
    this.phase = PrologueScene.PHASE.LYRA_ENCOUNTER;
    this.setPhaseLabel("HALCYON'S PROMISE — Phase 4 · Lyra");
    this.lyra.setTexture(TextureKeys.LyraTalk);
    this.freezeWorld();
    this.dialogue.begin(
      [
        {
          speaker: "Lyra Cade",
          text: "You're Halcyon noise in a quiet wound. Lower the rifle—I'm not your paperwork.",
        },
        {
          speaker: "Kael",
          text: "You're treating people they marked as liabilities.",
        },
        {
          speaker: "Lyra Cade",
          text: "They vanish after 'rescue.' I stay because someone has to remember their names.",
        },
        {
          speaker: "Lyra Cade",
          text: "East perimeter's crawling with scavengers picking Halcyon scrap. Walk smart.",
        },
      ],
      () => {
        this.lyra.setTexture(TextureKeys.LyraIdle);
        this.unfreezeWorld();
        this.phase = PrologueScene.PHASE.EXPLORATION;
        this.setPhaseLabel("HALCYON'S PROMISE — Phase 5 · Signal");
        playMusic(this, AudioKeys.TensionMusic, { loop: true, volume: 0.26, fadeIn: 800 });
        this.showSubtitle("Movement east—hostile silhouette ahead.", 3200);
      },
    );
  }

  private startBattle(): void {
    this.battleStarted = true;
    this.phase = PrologueScene.PHASE.FIRST_BATTLE;
    this.setPhaseLabel("HALCYON'S PROMISE — Phase 5 · Encounter");
    this.player.setVelocity(0);
    this.scene.launch("BattleScene", {
      enemyName: "Zone scavenger",
      enemyHp: 44,
      enemyAtk: [7, 15] as [number, number],
      returnSceneKey: "PrologueScene",
    });
    this.scene.pause("PrologueScene");
  }

  private movePlayer(pad: Phaser.Input.Gamepad.Gamepad | null): void {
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
    if (vx === 0 && vy === 0) {
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      this.player.setTexture(TextureKeys.KaelIdle);
    } else {
      this.player.setVelocity(vx, vy);
      this.player.play("kael-walk-anim", true);
      this.player.setFlipX(vx < 0);
    }
  }
}
