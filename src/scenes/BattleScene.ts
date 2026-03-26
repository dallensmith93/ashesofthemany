import Phaser from "phaser";
import { TextureKeys, AudioKeys } from "../assets/keys";
import { ITEMS, type ItemId } from "../data/items";
import { R, getInventory, setInventory } from "../registry/GameRegistry";
import { playMusic, playSfx, stopAllMusic } from "../systems/AudioManager";
import {
  ButtonEdgeTracker,
  getPad,
  isPlayStationStyle,
  Pad,
  PadSony,
  readMenuStickY,
  type MenuStickCooldown,
} from "../input/gamepad";

export interface BattleSceneData {
  enemyName: string;
  enemyHp: number;
  enemyAtk: [number, number];
  returnSceneKey: string;
}

export class BattleScene extends Phaser.Scene {
  private battleData!: BattleSceneData;
  private enemyHp = 0;
  private playerHp = 0;
  private playerMax = 100;
  private defending = false;
  private turn: "player" | "enemy" | "end" = "player";
  private uiText!: Phaser.GameObjects.Text;
  private enemyHpText!: Phaser.GameObjects.Text;
  private playerHpText!: Phaser.GameObjects.Text;
  private menuIndex = 0;
  private readonly menuOpts = ["Attack", "Item", "Defend", "Run"] as const;
  private menuLabels: Phaser.GameObjects.Text[] = [];
  private subMode: "main" | "items" = "main";
  private itemIds: ItemId[] = [];
  private itemIndex = 0;
  private itemLabels: Phaser.GameObjects.Text[] = [];
  private readonly padEdge = new ButtonEdgeTracker();
  private readonly battleStickCd: MenuStickCooldown = { t: 0 };

  constructor() {
    super("BattleScene");
  }

  create(): void {
    const data = this.sys.settings.data as BattleSceneData;
    if (!data?.returnSceneKey) {
      this.scene.stop();
      return;
    }
    this.battleData = data;
    this.enemyHp = this.battleData.enemyHp;
    const game = this.game;
    this.playerMax = (game.registry.get(R.playerHpMax) as number) ?? 100;
    this.playerHp = (game.registry.get(R.playerHp) as number) ?? this.playerMax;

    playMusic(this, AudioKeys.BattleMusic, { loop: true, volume: 0.4, fadeIn: 500 });
    playSfx(this, AudioKeys.SfxEncounter, 0.45);

    const { width, height } = this.scale;
    const k = height / 360;
    const fs = `${Math.max(18, Math.round(height * 0.022))}px`;
    const fsSm = `${Math.max(16, Math.round(height * 0.02))}px`;
    this.add.rectangle(0, 0, width, height, 0x080910, 1).setOrigin(0);

    this.add
      .image(width * 0.72, height * 0.42, TextureKeys.EnemyScavengerBattle)
      .setScale(2.5 * k);

    this.add
      .image(width * 0.28, height * 0.48, TextureKeys.KaelBattleIdle)
      .setScale(2.2 * k);

    this.enemyHpText = this.add.text(width * 0.55, height * 0.12, "", {
      fontFamily: "monospace",
      fontSize: fs,
      color: "#c45c26",
    });

    this.playerHpText = this.add.text(width * 0.08, height * 0.12, "", {
      fontFamily: "monospace",
      fontSize: fs,
      color: "#2ee6d6",
    });

    this.uiText = this.add.text(width / 2, height * 0.78, "", {
      fontFamily: "Georgia, serif",
      fontSize: fsSm,
      color: "#9aa0b0",
    }).setOrigin(0.5);

    this.refreshHpTexts();
    this.buildMenu();

    const kb = this.input.keyboard;
    const onUp = (): void => {
      this.nav(-1);
    };
    const onDown = (): void => {
      this.nav(1);
    };
    kb?.on("keydown-W", onUp);
    kb?.on("keydown-S", onDown);
    const onConfirm = (): void => {
      this.confirm();
    };
    const onEsc = (): void => {
      this.cancelSub();
    };
    kb?.on("keydown-UP", onUp);
    kb?.on("keydown-DOWN", onDown);
    kb?.on("keydown-ENTER", onConfirm);
    kb?.on("keydown-SPACE", onConfirm);
    kb?.on("keydown-ESC", onEsc);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb?.off("keydown-UP", onUp);
      kb?.off("keydown-DOWN", onDown);
      kb?.off("keydown-W", onUp);
      kb?.off("keydown-S", onDown);
      kb?.off("keydown-ENTER", onConfirm);
      kb?.off("keydown-SPACE", onConfirm);
      kb?.off("keydown-ESC", onEsc);
    });
  }

  update(): void {
    if (this.turn !== "player") return;
    const pad = getPad(this);
    if (!pad) return;
    const ps = isPlayStationStyle(pad);
    if (this.padEdge.justDown(pad, Pad.UP)) this.nav(-1);
    if (this.padEdge.justDown(pad, Pad.DOWN)) this.nav(1);
    const sy = readMenuStickY(pad, this.time.now, this.battleStickCd);
    if (sy < 0) this.nav(-1);
    if (sy > 0) this.nav(1);
    if (
      this.padEdge.justDown(pad, Pad.A) ||
      this.padEdge.justDown(pad, Pad.START) ||
      (ps && this.padEdge.justDown(pad, PadSony.OPTIONS))
    ) {
      this.confirm();
    }
    if (
      this.padEdge.justDown(pad, Pad.B) ||
      this.padEdge.justDown(pad, Pad.BACK) ||
      (ps &&
        (this.padEdge.justDown(pad, PadSony.CIRCLE) ||
          this.padEdge.justDown(pad, PadSony.SHARE)))
    ) {
      this.cancelSub();
    }
  }

  private refreshHpTexts(): void {
    this.enemyHpText.setText(`${this.battleData.enemyName}  HP ${this.enemyHp}`);
    this.playerHpText.setText(`Kael  HP ${this.playerHp} / ${this.playerMax}`);
  }

  private buildMenu(): void {
    this.menuLabels.forEach((t) => t.destroy());
    this.menuLabels = [];
    const w = this.scale.width;
    const h = this.scale.height;
    const line = Math.max(22, Math.round(h * 0.042));
    const baseY = h * 0.58;
    const fsMenu = `${Math.max(16, Math.round(h * 0.022))}px`;
    this.menuOpts.forEach((label, i) => {
      const t = this.add
        .text(w * 0.08, baseY + i * line, label, {
          fontFamily: "monospace",
          fontSize: fsMenu,
          color: "#8890a0",
        })
        .setInteractive({ useHandCursor: true })
        .on("pointerover", () => {
          this.menuIndex = i;
          this.refreshMenu();
        })
        .on("pointerdown", () => {
          this.menuIndex = i;
          this.confirm();
        });
      this.menuLabels.push(t);
    });
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.menuLabels.forEach((t, i) => {
      t.setColor(i === this.menuIndex ? "#e8ecf4" : "#8890a0");
    });
    if (this.subMode === "items") {
      this.itemLabels.forEach((t, i) => {
        t.setColor(i === this.itemIndex ? "#e8ecf4" : "#8890a0");
      });
    }
  }

  private nav(delta: number): void {
    if (this.turn !== "player") return;
    if (this.subMode === "items") {
      this.itemIndex = Phaser.Math.Wrap(
        this.itemIndex + delta,
        0,
        Math.max(1, this.itemIds.length),
      );
      this.refreshMenu();
      return;
    }
    this.menuIndex = Phaser.Math.Wrap(
      this.menuIndex + delta,
      0,
      this.menuOpts.length,
    );
    this.refreshMenu();
  }

  private confirm(): void {
    if (this.turn !== "player") return;
    if (this.subMode === "items") {
      const id = this.itemIds[this.itemIndex];
      if (id) this.useItemInBattle(id);
      return;
    }
    const opt = this.menuOpts[this.menuIndex];
    if (opt === "Attack") {
      this.playerAttack();
    } else if (opt === "Item") {
      this.openItemSubmenu();
    } else if (opt === "Defend") {
      this.defending = true;
      this.uiText.setText("Kael braces—incoming damage reduced next hit.");
      this.endPlayerTurn();
    } else if (opt === "Run") {
      if (Math.random() < 0.72) {
        this.exitBattle("fled");
      } else {
        this.uiText.setText("No escape route—enemy cuts you off.");
        this.endPlayerTurn();
      }
    }
  }

  private cancelSub(): void {
    if (this.subMode === "items") {
      this.closeItemSubmenu();
    }
  }

  private playerAttack(): void {
    const dmg = Phaser.Math.Between(12, 20);
    this.enemyHp -= dmg;
    this.uiText.setText(`Kael strikes for ${dmg}.`);
    this.refreshHpTexts();
    if (this.enemyHp <= 0) {
      this.winBattle();
      return;
    }
    this.endPlayerTurn();
  }

  private openItemSubmenu(): void {
    const inv = getInventory(this.game);
    this.itemIds = (Object.keys(inv) as ItemId[]).filter(
      (id) => (inv[id] ?? 0) > 0 && ITEMS[id].category === "consumable",
    );
    if (this.itemIds.length === 0) {
      this.uiText.setText("No usable items.");
      return;
    }
    this.subMode = "items";
    this.itemIndex = 0;
    const w = this.scale.width;
    const h = this.scale.height;
    const y0 = h * 0.22;
    const line = Math.max(20, Math.round(h * 0.038));
    const fsItem = `${Math.max(15, Math.round(h * 0.02))}px`;
    this.itemLabels.forEach((l) => l.destroy());
    this.itemLabels = [];
    this.itemIds.forEach((id, i) => {
      const q = inv[id] ?? 0;
      const t = this.add.text(w * 0.55, y0 + i * line, `${ITEMS[id].name} x${q}`, {
        fontFamily: "monospace",
        fontSize: fsItem,
        color: "#8890a0",
      });
      this.itemLabels.push(t);
    });
    this.refreshMenu();
  }

  private closeItemSubmenu(): void {
    this.subMode = "main";
    this.itemLabels.forEach((l) => l.destroy());
    this.itemLabels = [];
  }

  private useItemInBattle(id: ItemId): void {
    const def = ITEMS[id];
    const inv = { ...getInventory(this.game) };
    if ((inv[id] ?? 0) < 1) return;
    inv[id] = (inv[id] ?? 1) - 1;
    if (inv[id] === 0) delete inv[id];
    setInventory(this.game, inv);
    playSfx(this, AudioKeys.SfxItemUse, 0.5);
    if (def.healAmount > 0) {
      this.playerHp = Math.min(this.playerMax, this.playerHp + def.healAmount);
      this.uiText.setText(`Used ${def.name}. +${def.healAmount} HP.`);
    } else {
      this.uiText.setText(`Used ${def.name}.`);
    }
    this.refreshHpTexts();
    this.closeItemSubmenu();
    this.endPlayerTurn();
  }

  private endPlayerTurn(): void {
    this.turn = "enemy";
    this.time.delayedCall(1100, () => this.enemyTurn());
  }

  private enemyTurn(): void {
    if (this.turn === "end") return;
    const [lo, hi] = this.battleData.enemyAtk;
    let dmg = Phaser.Math.Between(lo, hi);
    if (this.defending) {
      dmg = Math.floor(dmg * 0.45);
      this.defending = false;
    }
    this.playerHp -= dmg;
    this.uiText.setText(`${this.battleData.enemyName} hits for ${dmg}.`);
    this.refreshHpTexts();
    if (this.playerHp <= 0) {
      this.playerHp = 0;
      this.loseBattle();
      return;
    }
    this.turn = "player";
  }

  private winBattle(): void {
    this.turn = "end";
    this.game.registry.set(R.playerHp, this.playerHp);
    this.uiText.setText("Hostile down. Zone still breathing.");
    this.time.delayedCall(1600, () => this.exitBattle(true));
  }

  private loseBattle(): void {
    this.turn = "end";
    this.uiText.setText("Kael goes down—Halcyon will spin the report.");
    this.time.delayedCall(2200, () => {
      this.game.registry.set(R.playerHp, this.playerMax);
      const cam = this.cameras.main;
      cam.fadeOut(700, 0, 0, 0);
      cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        stopAllMusic(this, 200);
        this.scene.stop("PrologueScene");
        this.scene.stop("BattleScene");
        this.scene.start("TitleScene");
      });
    });
  }

  private exitBattle(outcome: boolean | "fled"): void {
    this.game.registry.set(R.playerHp, this.playerHp);
    const pro = this.scene.get("PrologueScene");
    if (pro) {
      pro.scene.resume();
      if (outcome === "fled") {
        pro.events.emit("prologue-battle-end", { won: false, fled: true });
      } else {
        pro.events.emit("prologue-battle-end", { won: outcome });
      }
    }
    this.scene.stop();
  }
}
