import Phaser from "phaser";

/** Standard layout (XInput / most browsers’ Standard Gamepad mapping). */
export const Pad = Phaser.Input.Gamepad.Configs.XBOX_360;

export function getPad(scene: Phaser.Scene): Phaser.Input.Gamepad.Gamepad | null {
  const gp = scene.input.gamepad;
  if (!gp?.enabled) return null;
  if (gp.pad1?.connected) return gp.pad1;
  for (const p of gp.gamepads) {
    if (p.connected) return p;
  }
  return null;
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
