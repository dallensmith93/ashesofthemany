import Phaser from "phaser";

export function fadeToScene(
  scene: Phaser.Scene,
  key: string,
  data?: object,
  durationMs = 500,
): void {
  const cam = scene.cameras.main;
  cam.fadeOut(durationMs, 0, 0, 0);
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    scene.scene.start(key, data);
  });
}
