import Phaser from "phaser";
import { ITEMS, type ItemId } from "../data/items";
import { R, getInventory, setInventory } from "../registry/GameRegistry";
import { sfxMenuMove, sfxMenuSelect } from "../systems/AudioManager";
import { fadeToScene } from "../utils/sceneTransition";
import {
  ButtonEdgeTracker,
  getPad,
  isPlayStationStyle,
  Pad,
  PadSony,
  readMenuStickY,
  TriggerEdgeTracker,
  type MenuStickCooldown,
} from "../input/gamepad";

export type PauseHandlers = {
  onResume: () => void;
  onOpenInventory: () => void;
  onOpenOptions: () => void;
  onTitle: () => void;
};

/** Full-screen pause overlay. Returns close function. */
export function openPauseMenu(
  scene: Phaser.Scene,
  handlers: PauseHandlers,
): () => void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const root = scene.add.container(0, 0);
  root.setDepth(25000);
  root.setScrollFactor(0);

  const dim = scene.add.rectangle(0, 0, w, h, 0x000000, 0.72).setOrigin(0);
  const pw = Math.min(w * 0.42, 880);
  const ph = Math.min(h * 0.38, 520);
  const panel = scene.add.rectangle(w / 2, h / 2, pw, ph, 0x0e1018, 0.95);
  panel.setStrokeStyle(Math.max(2, Math.round(h * 0.004)), 0x3d4a62);

  const fsTitle = `${Math.max(22, Math.round(h * 0.028))}px`;
  const fsItem = `${Math.max(18, Math.round(h * 0.024))}px`;
  const fsHint = `${Math.max(14, Math.round(h * 0.018))}px`;

  const title = scene.add.text(w / 2, h / 2 - ph * 0.38, "PAUSED", {
    fontFamily: "monospace",
    fontSize: fsTitle,
    color: "#8ec5ff",
  }).setOrigin(0.5);

  const opts = ["Resume", "Inventory", "Options", "Return to Title"] as const;
  let sel = 0;
  const labels: Phaser.GameObjects.Text[] = [];
  const line = Math.max(36, Math.round(h * 0.055));
  const y0 = h / 2 - ph * 0.12;
  opts.forEach((label, i) => {
    const t = scene.add
      .text(w / 2, y0 + i * line, label, {
        fontFamily: "monospace",
        fontSize: fsItem,
        color: "#8890a0",
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on("pointerover", () => {
        sel = i;
        refresh();
      })
      .on("pointerdown", () => choose(i));
    labels.push(t);
  });

  const hint = scene.add
    .text(
      w / 2,
      h / 2 + ph * 0.38,
      "D-pad / stick ↑↓   W S   ENTER / SPACE / A   B — back   ESC / P — close pause",
      {
        fontFamily: "monospace",
        fontSize: fsHint,
        color: "#4a5060",
        align: "center",
        wordWrap: { width: pw + 24 },
      },
    )
    .setOrigin(0.5);

  root.add([dim, panel, title, ...labels, hint]);

  function refresh(): void {
    labels.forEach((t, i) => {
      t.setColor(i === sel ? "#e8ecf4" : "#8890a0");
    });
  }

  function choose(i: number): void {
    sfxMenuSelect(scene);
    if (i === 0) handlers.onResume();
    else if (i === 1) handlers.onOpenInventory();
    else if (i === 2) handlers.onOpenOptions();
    else handlers.onTitle();
  }

  const kb = scene.input.keyboard;
  const up = () => {
    sfxMenuMove(scene);
    sel = Phaser.Math.Wrap(sel - 1, 0, opts.length);
    refresh();
  };
  const down = () => {
    sfxMenuMove(scene);
    sel = Phaser.Math.Wrap(sel + 1, 0, opts.length);
    refresh();
  };
  const ent = () => choose(sel);
  kb?.on("keydown-UP", up);
  kb?.on("keydown-DOWN", down);
  kb?.on("keydown-W", up);
  kb?.on("keydown-S", down);
  kb?.on("keydown-ENTER", ent);
  kb?.on("keydown-SPACE", ent);
  // ESC / P is handled by the scene (togglePause) so we do not double-close and reopen pause.

  const padEdge = new ButtonEdgeTracker();
  const stickCd: MenuStickCooldown = { t: 0 };
  const onUpdate = (): void => {
    const pad = getPad(scene);
    if (!pad) return;
    const ps = isPlayStationStyle(pad);
    if (padEdge.justDown(pad, Pad.UP)) up();
    if (padEdge.justDown(pad, Pad.DOWN)) down();
    const sy = readMenuStickY(pad, scene.time.now, stickCd);
    if (sy < 0) up();
    if (sy > 0) down();
    // Do not bind Start/Options to confirm: the same press often opens pause, and a fresh
    // ButtonEdgeTracker would treat the still-held Start as a new down → instant Resume.
    if (padEdge.justDown(pad, Pad.A)) {
      ent();
    }
    if (
      padEdge.justDown(pad, Pad.B) ||
      padEdge.justDown(pad, Pad.BACK) ||
      (ps &&
        (padEdge.justDown(pad, PadSony.CIRCLE) ||
          padEdge.justDown(pad, PadSony.SHARE)))
    ) {
      handlers.onResume();
    }
  };
  scene.events.on("update", onUpdate);

  refresh();

  return () => {
    kb?.off("keydown-UP", up);
    kb?.off("keydown-DOWN", down);
    kb?.off("keydown-W", up);
    kb?.off("keydown-S", down);
    kb?.off("keydown-ENTER", ent);
    kb?.off("keydown-SPACE", ent);
    scene.events.off("update", onUpdate);
    root.destroy(true);
  };
}

export function openInventoryModal(
  scene: Phaser.Scene,
  game: Phaser.Game,
  onClose: () => void,
): () => void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const root = scene.add.container(0, 0);
  root.setDepth(26000);
  root.setScrollFactor(0);

  const dim = scene.add.rectangle(0, 0, w, h, 0x000000, 0.65).setOrigin(0);
  const margin = Math.max(80, Math.round(h * 0.06));
  const panel = scene.add.rectangle(w / 2, h / 2, w - margin, h - margin * 1.2, 0x0c0e14, 0.96);
  panel.setStrokeStyle(Math.max(2, Math.round(h * 0.004)), 0x3d4a62);

  const fsH = `${Math.max(22, Math.round(h * 0.028))}px`;
  const fsRow = `${Math.max(18, Math.round(h * 0.024))}px`;
  const fsDesc = `${Math.max(16, Math.round(h * 0.022))}px`;
  const rowGap = Math.max(40, Math.round(h * 0.055));

  const header = scene.add.text(w / 2, h * 0.14, "INVENTORY", {
    fontFamily: "monospace",
    fontSize: fsH,
    color: "#8ec5ff",
  }).setOrigin(0.5);

  const listHolder = scene.add.container(w / 2, h * 0.22);
  let sel = 0;
  const lines: Phaser.GameObjects.Text[] = [];

  const desc = scene.add.text(w / 2, h * 0.62, "", {
    fontFamily: "Georgia, serif",
    fontSize: fsDesc,
    color: "#b8b0a8",
    wordWrap: { width: w - margin * 1.5 },
    align: "center",
  }).setOrigin(0.5, 0);

  function refreshSel(idList: ItemId[]): void {
    lines.forEach((t, i) => {
      t.setColor(i === sel ? "#e8ecf4" : "#8890a0");
    });
    const id = idList[sel];
    desc.setText(id ? ITEMS[id].description : "");
  }

  function redrawList(): void {
    listHolder.removeAll(true);
    lines.length = 0;
    const inv2 = getInventory(game);
    const idList = (Object.keys(inv2) as ItemId[]).filter((id) => (inv2[id] ?? 0) > 0);
    idList.forEach((id, i) => {
      const def = ITEMS[id];
      const q = inv2[id] ?? 0;
      const t = scene.add.text(0, i * rowGap, `${def.name}  ×${q}`, {
        fontFamily: "monospace",
        fontSize: fsRow,
        color: "#8890a0",
      }).setOrigin(0.5, 0);
      listHolder.add(t);
      lines.push(t);
    });
    if (idList.length === 0) {
      const t = scene.add.text(0, 8, "(empty)", {
        fontFamily: "monospace",
        fontSize: fsRow,
        color: "#5a6070",
      }).setOrigin(0.5, 0);
      listHolder.add(t);
      lines.push(t);
    }
    sel = Phaser.Math.Clamp(sel, 0, Math.max(0, idList.length - 1));
    refreshSel(idList);
  }

  redrawList();

  const useHint = scene.add
    .text(
      w / 2,
      h * 0.82,
      "D-pad / stick ↑↓   U / A — use   ESC / B / Back — close",
      {
        fontFamily: "monospace",
        fontSize: `${Math.max(14, Math.round(h * 0.018))}px`,
        color: "#4a5060",
        align: "center",
        wordWrap: { width: w - margin },
      },
    )
    .setOrigin(0.5);

  root.add([dim, panel, header, listHolder, desc, useHint]);

  function currentIds(): ItemId[] {
    const inv2 = getInventory(game);
    return (Object.keys(inv2) as ItemId[]).filter((id) => (inv2[id] ?? 0) > 0);
  }

  function moveSel(d: number): void {
    const list = currentIds();
    if (list.length === 0) return;
    sfxMenuMove(scene);
    sel = Phaser.Math.Wrap(sel + d, 0, list.length);
    redrawList();
  }

  function tryUse(): void {
    const list = currentIds();
    if (list.length === 0) return;
    const id = list[sel];
    if (!id) return;
    const def = ITEMS[id];
    if (def.category !== "consumable" || def.healAmount <= 0) {
      sfxMenuSelect(scene);
      return;
    }
    sfxMenuSelect(scene);
    const next = { ...getInventory(game) };
    next[id] = (next[id] ?? 1) - 1;
    if (next[id] === 0) delete next[id];
    setInventory(game, next);
    const max = (game.registry.get(R.playerHpMax) as number) ?? 100;
    let hp = (game.registry.get(R.playerHp) as number) ?? max;
    hp = Math.min(max, hp + def.healAmount);
    game.registry.set(R.playerHp, hp);
    redrawList();
  }

  const kb = scene.input.keyboard;
  const onUp = () => moveSel(-1);
  const onDown = () => moveSel(1);
  const onU = () => tryUse();

  let closed = false;
  const cleanup = (): void => {
    if (closed) return;
    closed = true;
    kb?.off("keydown-UP", onUp);
    kb?.off("keydown-DOWN", onDown);
    kb?.off("keydown-W", onUp);
    kb?.off("keydown-S", onDown);
    kb?.off("keydown-U", onU);
    kb?.off("keydown-ESC", onEsc);
    scene.events.off("update", onInvPad);
    root.destroy(true);
    onClose();
  };
  const onEsc = (): void => {
    cleanup();
  };

  kb?.on("keydown-UP", onUp);
  kb?.on("keydown-DOWN", onDown);
  kb?.on("keydown-W", onUp);
  kb?.on("keydown-S", onDown);
  kb?.on("keydown-U", onU);
  kb?.on("keydown-ESC", onEsc);

  const padEdge = new ButtonEdgeTracker();
  const stickCd: MenuStickCooldown = { t: 0 };
  const onInvPad = (): void => {
    if (closed) return;
    const pad = getPad(scene);
    if (!pad) return;
    const ps = isPlayStationStyle(pad);
    if (padEdge.justDown(pad, Pad.UP)) onUp();
    if (padEdge.justDown(pad, Pad.DOWN)) onDown();
    const sy = readMenuStickY(pad, scene.time.now, stickCd);
    if (sy < 0) onUp();
    if (sy > 0) onDown();
    if (padEdge.justDown(pad, Pad.A) || (ps && padEdge.justDown(pad, PadSony.X))) onU();
    if (
      padEdge.justDown(pad, Pad.B) ||
      padEdge.justDown(pad, Pad.BACK) ||
      (ps && padEdge.justDown(pad, PadSony.CIRCLE))
    ) {
      cleanup();
    }
  };
  scene.events.on("update", onInvPad);

  return cleanup;
}

export function openOptionsModal(
  scene: Phaser.Scene,
  game: Phaser.Game,
  onClose: () => void,
): () => void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const root = scene.add.container(0, 0);
  root.setDepth(26000);
  root.setScrollFactor(0);

  const dim = scene.add.rectangle(0, 0, w, h, 0x000000, 0.65).setOrigin(0);
  const pw = Math.min(w * 0.42, 720);
  const ph = Math.min(h * 0.22, 320);
  const panel = scene.add.rectangle(w / 2, h / 2, pw, ph, 0x0c0e14, 0.96);
  panel.setStrokeStyle(Math.max(2, Math.round(h * 0.004)), 0x3d4a62);

  const fsL = `${Math.max(18, Math.round(h * 0.024))}px`;
  const fsV = `${Math.max(24, Math.round(h * 0.032))}px`;

  const t = scene.add.text(w / 2, h / 2 - ph * 0.28, "Master volume", {
    fontFamily: "monospace",
    fontSize: fsL,
    color: "#8ec5ff",
  }).setOrigin(0.5);

  let vol = (game.registry.get(R.masterVolume) as number) ?? 1;
  const val = scene.add.text(w / 2, h / 2, `${Math.round(vol * 100)}%`, {
    fontFamily: "monospace",
    fontSize: fsV,
    color: "#e8ecf4",
  }).setOrigin(0.5);

  const pad0 = getPad(scene);
  const playstationUi = isPlayStationStyle(pad0);
  const hintText = playstationUi
    ? "[ / ]  L1 / R1  D-pad ←→  stick  L2 / R2 (half pull)  —  ESC  Share  Circle  Options  Touch pad"
    : "[ / ]  LB / RB  D-pad ←→  stick  LT / RT (half pull)  —  ESC  B  Back  Start";

  const hint = scene.add.text(w / 2, h / 2 + ph * 0.32, hintText, {
    fontFamily: "monospace",
    fontSize: `${Math.max(14, Math.round(h * 0.018))}px`,
    color: "#4a5060",
    align: "center",
    wordWrap: { width: pw + 80 },
  }).setOrigin(0.5);

  root.add([dim, panel, t, val, hint]);

  function apply(): void {
    game.registry.set(R.masterVolume, vol);
    game.sound.volume = vol;
    val.setText(`${Math.round(vol * 100)}%`);
  }

  const dec = (): void => {
    vol = Phaser.Math.Clamp(vol - 0.1, 0, 1);
    apply();
  };
  const inc = (): void => {
    vol = Phaser.Math.Clamp(vol + 0.1, 0, 1);
    apply();
  };

  const kb = scene.input.keyboard;
  let closed = false;
  const padEdge = new ButtonEdgeTracker();
  const triggerEdge = new TriggerEdgeTracker();
  let lastStickVol = 0;

  const cleanup = (): void => {
    if (closed) return;
    closed = true;
    kb?.off("keydown-BRACKET_L", dec);
    kb?.off("keydown-BRACKET_R", inc);
    kb?.off("keydown-ESC", onEsc);
    scene.events.off("update", onOptionsPadUpdate);
    root.destroy(true);
    onClose();
  };
  const onEsc = (): void => {
    cleanup();
  };
  kb?.on("keydown-BRACKET_L", dec);
  kb?.on("keydown-BRACKET_R", inc);
  kb?.on("keydown-ESC", onEsc);

  function onOptionsPadUpdate(): void {
    if (closed) return;
    const pad = getPad(scene);
    if (!pad) return;

    const ps = isPlayStationStyle(pad);

    if (
      padEdge.justDown(pad, Pad.LB) ||
      padEdge.justDown(pad, Pad.LEFT) ||
      (ps &&
        (padEdge.justDown(pad, PadSony.L1) ||
          padEdge.justDown(pad, PadSony.LEFT))) ||
      triggerEdge.ltCrossed(pad)
    ) {
      dec();
    }
    if (
      padEdge.justDown(pad, Pad.RB) ||
      padEdge.justDown(pad, Pad.RIGHT) ||
      (ps &&
        (padEdge.justDown(pad, PadSony.R1) ||
          padEdge.justDown(pad, PadSony.RIGHT))) ||
      triggerEdge.rtCrossed(pad)
    ) {
      inc();
    }

    if (
      padEdge.justDown(pad, Pad.B) ||
      padEdge.justDown(pad, Pad.BACK) ||
      padEdge.justDown(pad, Pad.START) ||
      (ps &&
        (padEdge.justDown(pad, PadSony.CIRCLE) ||
          padEdge.justDown(pad, PadSony.SHARE) ||
          padEdge.justDown(pad, PadSony.OPTIONS) ||
          padEdge.justDown(pad, PadSony.TOUCHBAR)))
    ) {
      cleanup();
      return;
    }

    const now = scene.time.now;
    const sx = pad.leftStick.x;
    if (Math.abs(sx) > 0.52 && now - lastStickVol > 160) {
      lastStickVol = now;
      if (sx < 0) dec();
      else inc();
    }
  }

  scene.events.on("update", onOptionsPadUpdate);

  apply();

  return cleanup;
}

export function returnToTitle(scene: Phaser.Scene): void {
  scene.scene.stop("BattleScene");
  fadeToScene(scene, "TitleScene", undefined, 500);
}
