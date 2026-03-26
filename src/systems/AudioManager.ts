import Phaser from "phaser";
import { AudioKeys } from "../assets/keys";

function fadeVolume(
  scene: Phaser.Scene,
  sound: Phaser.Sound.WebAudioSound,
  from: number,
  to: number,
  duration: number,
  onComplete?: () => void,
): void {
  const c = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration,
    ease: "Sine.easeInOut",
    onUpdate: (tw) => {
      const t = tw.getValue() as number;
      sound.setVolume(from + (to - from) * t);
    },
    onComplete: () => onComplete?.(),
  });
  void c;
}

/**
 * Stop every playing sound immediately.
 * Do not use scene tweens here: if the scene shuts down mid-fade (e.g. menu → next scene),
 * Phaser kills those tweens and music never recovers.
 */
export function stopAllMusic(scene: Phaser.Scene, _fadeMs = 600): void {
  void _fadeMs;
  for (const s of scene.sound.getAllPlaying()) {
    try {
      const snd = s as Phaser.Sound.WebAudioSound;
      snd.stop();
    } catch {
      /* ignore */
    }
  }
}

export function playMusic(
  scene: Phaser.Scene,
  key: string,
  opts: { loop?: boolean; volume?: number; fadeIn?: number } = {},
): void {
  if (!scene.cache.audio.exists(key)) return;
  const loop = opts.loop ?? true;
  const targetVol = opts.volume ?? 0.42;
  const fadeIn = opts.fadeIn ?? 900;

  for (const s of scene.sound.getAllPlaying()) {
    const snd = s as Phaser.Sound.WebAudioSound;
    fadeVolume(scene, snd, snd.volume, 0, Math.min(400, fadeIn), () => snd.stop());
  }

  const snd = scene.sound.add(key, { loop, volume: 0 }) as Phaser.Sound.WebAudioSound;
  snd.play();
  fadeVolume(scene, snd, 0, targetVol, fadeIn);
}

export function playSfx(scene: Phaser.Scene, key: string, volume = 0.55): void {
  if (!scene.cache.audio.exists(key)) return;
  scene.sound.play(key, { volume });
}

export function sfxMenuMove(scene: Phaser.Scene): void {
  playSfx(scene, AudioKeys.SfxMenuMove, 0.35);
}

export function sfxMenuSelect(scene: Phaser.Scene): void {
  playSfx(scene, AudioKeys.SfxMenuSelect, 0.5);
}

export function sfxDialogueAdvance(scene: Phaser.Scene): void {
  playSfx(scene, AudioKeys.SfxDialogueAdvance, 0.4);
}
