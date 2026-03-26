import Phaser from "phaser";

/**
 * Fade out the main camera, then `scene.start` the next scene.
 * Uses a wall-clock fallback: `scene.time` timers are killed when this scene shuts down,
 * and some setups never emit `FADE_OUT_COMPLETE`, which left the game stuck on the title.
 */
export function fadeToScene(
  scene: Phaser.Scene,
  key: string,
  data?: object,
  durationMs = 500,
): void {
  const cam = scene.cameras.main;
  const plugin = scene.scene;
  let done = false;
  let failSafe: number | undefined;

  const go = (): void => {
    if (done) return;
    done = true;
    if (failSafe !== undefined) window.clearTimeout(failSafe);
    try {
      plugin.start(key, data);
    } catch (err) {
      console.error(`fadeToScene → ${key}`, err);
      plugin.start("TitleScene");
    }
  };

  failSafe = window.setTimeout(go, durationMs + 600);

  cam.resetFX();
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, go);
  cam.fadeOut(durationMs, 0, 0, 0);
}
