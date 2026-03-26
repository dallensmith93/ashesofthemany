import Phaser from "phaser";

/** Standard layout (XInput / most browsers’ Standard Gamepad mapping). */
export const Pad = Phaser.Input.Gamepad.Configs.XBOX_360;

/**
 * DualShock 4 / DualSense — button indices match the Standard Gamepad mapping in
 * most browsers, but we use this for Sony-specific UI copy and extra checks.
 */
export const PadSony = Phaser.Input.Gamepad.Configs.DUALSHOCK_4;

/** True if the connected pad reports as Sony (DualShock / DualSense / vendor 054c). */
export function isPlayStationStyle(
  pad: Phaser.Input.Gamepad.Gamepad | null,
): boolean {
  if (!pad?.id) return false;
  const id = pad.id.toLowerCase();
  return (
    id.includes("sony") ||
    id.includes("playstation") ||
    id.includes("dualshock") ||
    id.includes("dualsense") ||
    id.includes("054c")
  );
}

/**
 * One-shot when an analog trigger crosses a threshold (LT/L2 / RT/R2 on Standard mapping).
 */
export class TriggerEdgeTracker {
  private lt = 0;
  private rt = 0;

  ltCrossed(
    pad: Phaser.Input.Gamepad.Gamepad | null,
    threshold = 0.48,
  ): boolean {
    if (!pad?.connected || pad.getButtonTotal() <= Pad.LT) return false;
    const v = pad.getButtonValue(Pad.LT);
    const hit = v >= threshold && this.lt < threshold;
    this.lt = v;
    return hit;
  }

  rtCrossed(
    pad: Phaser.Input.Gamepad.Gamepad | null,
    threshold = 0.48,
  ): boolean {
    if (!pad?.connected || pad.getButtonTotal() <= Pad.RT) return false;
    const v = pad.getButtonValue(Pad.RT);
    const hit = v >= threshold && this.rt < threshold;
    this.rt = v;
    return hit;
  }
}

type GamepadPluginInternal = Phaser.Input.Gamepad.GamepadPlugin & {
  refreshPads?: () => void;
};

export function getPad(scene: Phaser.Scene): Phaser.Input.Gamepad.Gamepad | null {
  const gp = scene.input.gamepad;
  if (!gp?.enabled) return null;

  (gp as GamepadPluginInternal).refreshPads?.();

  if (gp.pad1?.connected) return gp.pad1;

  const all = gp.getAll();
  for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p?.connected) return p;
  }

  const pads = gp.gamepads as (Phaser.Input.Gamepad.Gamepad | undefined)[];
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p?.connected) return p;
  }
  return null;
}

/** Cool-down state for vertical stick “menu up/down” ticks (reuse one object per UI). */
export type MenuStickCooldown = { t: number };

/**
 * When the left stick is pushed up/down, emit at most one step per cool-down (menu navigation).
 * Phaser: stick Y negative ≈ up, positive ≈ down.
 */
export function readMenuStickY(
  pad: Phaser.Input.Gamepad.Gamepad | null,
  nowMs: number,
  cd: MenuStickCooldown,
  opts?: { threshold?: number; cooldownMs?: number },
): -1 | 0 | 1 {
  const threshold = opts?.threshold ?? 0.52;
  const cooldownMs = opts?.cooldownMs ?? 200;
  if (!pad?.connected) return 0;
  const ly = pad.leftStick.y;
  if (Math.abs(ly) < threshold) return 0;
  if (nowMs - cd.t < cooldownMs) return 0;
  cd.t = nowMs;
  return ly < 0 ? -1 : 1;
}

/** Per-frame edge detection for gamepad buttons (same pattern as JustDown). */
export class ButtonEdgeTracker {
  private prev = new Map<string, boolean>();

  justDown(
    pad: Phaser.Input.Gamepad.Gamepad | null,
    buttonIndex: number,
  ): boolean {
    if (!pad?.connected) return false;
    const k = `${pad.index}-${buttonIndex}`;
    const now = pad.isButtonDown(buttonIndex);
    const was = this.prev.get(k) ?? false;
    this.prev.set(k, now);
    return now && !was;
  }

  anyButtonJustDown(pad: Phaser.Input.Gamepad.Gamepad | null): boolean {
    if (!pad?.connected) return false;
    const n = pad.getButtonTotal();
    let hit = false;
    for (let i = 0; i < n; i++) {
      const k = `${pad.index}-${i}`;
      const now = pad.isButtonDown(i);
      const was = this.prev.get(k) ?? false;
      if (now && !was) hit = true;
      this.prev.set(k, now);
    }
    return hit;
  }
}

export function getMovementVector(
  pad: Phaser.Input.Gamepad.Gamepad | null,
): { x: number; y: number } {
  if (!pad?.connected) return { x: 0, y: 0 };
  let x = pad.leftStick.x;
  let y = pad.leftStick.y;
  const dead = 0.28;
  if (Math.abs(x) < dead) x = 0;
  if (Math.abs(y) < dead) y = 0;
  if (pad.left) x = Math.min(x, -1);
  if (pad.right) x = Math.max(x, 1);
  if (pad.up) y = Math.min(y, -1);
  if (pad.down) y = Math.max(y, 1);
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}
