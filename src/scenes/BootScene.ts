import Phaser from "phaser";
import { AudioKeys, TextureKeys } from "../assets/keys";

const base = "/assets";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    this.load.image(
      TextureKeys.IntroBg,
      `${base}/backgrounds/intro-bg.png`,
    );
    this.load.image(
      TextureKeys.TitleBg,
      `${base}/backgrounds/title-bg.png`,
    );
    this.load.image(
      TextureKeys.Area01Bg,
      `${base}/backgrounds/area-01-bg.png`,
    );
    this.load.image(
      TextureKeys.PlayerIdle,
      `${base}/sprites/player/player-idle.png`,
    );
    this.load.image(
      TextureKeys.PlayerWalk,
      `${base}/sprites/player/player-walk.png`,
    );
    this.load.image(
      TextureKeys.NpcTerminal,
      `${base}/sprites/npcs/terminal.png`,
    );
    this.load.image(TextureKeys.UiPanel, `${base}/ui/panel-pixel.png`);
    this.load.image(
      TextureKeys.TileConcrete,
      `${base}/tiles/concrete-01.png`,
    );
    this.load.image(
      TextureKeys.CutsceneFrame,
      `${base}/cutscenes/letterbox.png`,
    );
    this.load.audio(AudioKeys.Bgm, `${base}/audio/bgm.mp3`);
  }

  create(): void {
    this.startBackgroundMusic();

    this.anims.create({
      key: "player-walk-anim",
      frames: [
        { key: TextureKeys.PlayerIdle },
        { key: TextureKeys.PlayerWalk },
      ],
      frameRate: 5,
      repeat: -1,
    });

    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.scene.start("IntroScene");
  }

  private startBackgroundMusic(): void {
    if (!this.cache.audio.exists(AudioKeys.Bgm)) return;

    const play = (): void => {
      if (this.sound.getAllPlaying().some((s) => s.key === AudioKeys.Bgm)) {
        return;
      }
      this.sound.play(AudioKeys.Bgm, {
        loop: true,
        volume: 0.38,
      });
    };

    this.sound.once("unlocked", play);
    play();

    const unlock = (): void => {
      this.sound.unlock();
      play();
    };
    this.input.once("pointerdown", unlock);
    this.input.keyboard?.once("keydown", unlock);
    this.input.gamepad?.once("down", unlock);
  }
}
