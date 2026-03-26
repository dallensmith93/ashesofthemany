import Phaser from "phaser";
import { AssetPaths, AudioKeys, TextureKeys } from "../assets/keys";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    const L = AssetPaths.legacy;
    const I = AssetPaths.intro;
    const P = AssetPaths.prologue;
    const S = AssetPaths.sfx;

    this.load.image(TextureKeys.IntroBg1, I.bg1);
    this.load.image(TextureKeys.IntroBg2, I.bg2);
    this.load.image(TextureKeys.IntroBg3, I.bg3);
    this.load.image(TextureKeys.KaelIntro, I.kaelIntro);
    this.load.image(TextureKeys.SilhouetteGroup, I.silhouetteGroup);
    this.load.image(TextureKeys.HalcyonDrone, I.halcyonDrone);
    this.load.image(TextureKeys.AshOverlay, I.ashOverlay);
    this.load.image(TextureKeys.FogOverlay, I.fogOverlay);

    this.load.image(TextureKeys.PrologueZ1, P.zone1);
    this.load.image(TextureKeys.PrologueZ2, P.zone2);
    this.load.image(TextureKeys.PrologueRuins, P.ruinsOverlay);
    this.load.image(TextureKeys.PrologueTerminalArt, P.terminal);

    const ap = "/assets";
    this.load.image(TextureKeys.KaelIdle, `${ap}/sprites/player/kael_idle.png`);
    this.load.image(TextureKeys.KaelWalk, `${ap}/sprites/player/kael_walk.png`);
    this.load.image(TextureKeys.KaelBattleIdle, `${ap}/sprites/player/kael_battle_idle.png`);
    this.load.image(TextureKeys.KaelAttack, `${ap}/sprites/player/kael_attack.png`);
    this.load.image(TextureKeys.LyraIdle, `${ap}/sprites/npcs/lyra_idle.png`);
    this.load.image(TextureKeys.LyraTalk, `${ap}/sprites/npcs/lyra_talk.png`);
    this.load.image(TextureKeys.NpcTerminal, `${ap}/sprites/npcs/terminal.png`);
    this.load.image(TextureKeys.EnemyScavengerIdle, `${ap}/sprites/enemies/enemy_scavenger_idle.png`);
    this.load.image(TextureKeys.EnemyScavengerWalk, `${ap}/sprites/enemies/enemy_scavenger_walk.png`);
    this.load.image(TextureKeys.EnemyScavengerBattle, `${ap}/sprites/enemies/enemy_scavenger_battle.png`);

    this.load.image(TextureKeys.TitleBg, L.titleBg);
    this.load.image(TextureKeys.Area01Bg, L.area01);
    this.load.image(TextureKeys.UiPanel, L.uiPanel);
    this.load.image(TextureKeys.TileConcrete, L.tileConcrete);
    this.load.image(TextureKeys.CutsceneFrame, L.letterbox);

    this.load.audio(AudioKeys.TitleBgm, L.titleBgm);
    this.load.audio(AudioKeys.IntroMusic, I.introMusic);
    this.load.audio(AudioKeys.ExplorationMusic, P.explorationMusic);
    this.load.audio(AudioKeys.TensionMusic, P.tensionMusic);
    this.load.audio(AudioKeys.BattleMusic, P.battleMusic);

    this.load.audio(AudioKeys.SfxEncounter, S.encounter);
    this.load.audio(AudioKeys.SfxDialogueAdvance, S.dialogueAdvance);
    this.load.audio(AudioKeys.SfxMenuMove, S.menuMove);
    this.load.audio(AudioKeys.SfxMenuSelect, S.menuSelect);
    this.load.audio(AudioKeys.SfxItemUse, S.itemUse);
  }

  create(): void {
    this.anims.create({
      key: "kael-walk-anim",
      frames: [
        { key: TextureKeys.KaelIdle },
        { key: TextureKeys.KaelWalk },
      ],
      frameRate: 6,
      repeat: -1,
    });

    this.anims.create({
      key: "player-walk-anim",
      frames: [
        { key: TextureKeys.KaelIdle },
        { key: TextureKeys.KaelWalk },
      ],
      frameRate: 6,
      repeat: -1,
    });

    const unlock = (): void => {
      this.sound.unlock();
    };
    this.input.once("pointerdown", unlock);
    this.input.keyboard?.once("keydown", unlock);
    this.input.gamepad?.once("down", unlock);

    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.scene.start("IntroScene");
  }
}
