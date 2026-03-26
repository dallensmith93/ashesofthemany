# Ashes of the Many

Phaser 3 + TypeScript + Vite. Opening flow: **cinematic intro → title → prologue (“Halcyon’s Promise,” six phases) → chapter stub (`GameScene`)**. Includes pause, inventory, options volume, turn-based battle, and dialogue with typewriter + SFX.

## Run

```bash
npm install
npm run gen-assets    # placeholder PNGs + SFX under public/assets
npm run ensure-bgm    # optional: seeds bgm.mp3 (see CREDITS.md)
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

Internal resolution is **1920×1080**, scaled with `FIT` and `pixelArt: true`. Layout speeds and prologue geometry use `DESIGN_SCALE` from `src/gameConfig.ts` (relative to the original 360p-tall tuning).

**New Game / scene changes:** fades call `cameras.main.resetFX()` first so a title-screen fade-in cannot block the next scene (`src/utils/sceneTransition.ts`).

## Asset folders (drop-in royalty-free art)

Paths are centralized in `src/assets/keys.ts`. Prefer **same filenames** so you can swap files without code changes.

### Intro (`public/assets/`)

| Path | Expected files |
|------|----------------|
| `backgrounds/intro/` | `background_intro_1.png`, `background_intro_2.png`, `background_intro_3.png` |
| `sprites/cutscene/` | `kael_intro.png`, `silhouette_group.png`, `halcyon_drone.png`, `ash_overlay.png`, `fog_overlay.png` |
| `audio/music/` | `intro_music.mp3` |

### Prologue

| Path | Expected files |
|------|----------------|
| `backgrounds/prologue/` | `prologue_zone_1.png`, `prologue_zone_2.png`, `prologue_ruins_overlay.png`, `prologue_terminal.png` |
| `sprites/player/` | `kael_idle.png`, `kael_walk.png`, `kael_battle_idle.png`, `kael_attack.png` |
| `sprites/npcs/` | `lyra_idle.png`, `lyra_talk.png`, `terminal.png` |
| `sprites/enemies/` | `enemy_scavenger_idle.png`, `enemy_scavenger_walk.png`, `enemy_scavenger_battle.png` |
| `audio/music/` | `exploration_music.mp3`, `tension_music.mp3`, `battle_music.mp3` |
| `audio/sfx/` | `encounter_sfx.wav`, `dialogue_advance.wav`, `menu_move.wav`, `menu_select.wav`, `item_use.wav` |

### Legacy / shared

| Path | Files |
|------|--------|
| `backgrounds/` | `title-bg.png`, `area-01-bg.png` |
| `audio/` | `bgm.mp3` (title screen loop; see **Music**) |
| `ui/`, `tiles/`, `cutscenes/` | As preloaded in `BootScene.ts` |

`npm run gen-assets` writes cohesive placeholders. If `bgm.mp3` exists, the script can mirror it into the `audio/music/` tracks (see `scripts/gen-placeholders.mjs`).

## Systems (short)

- **Registry** (`src/registry/GameRegistry.ts`): `masterVolume`, `inventory`, `playerHp` / `playerHpMax`, `saveExists` (Continue → `GameScene` placeholder until real saves), prologue flags.
- **Items** (`src/data/items.ts`): `medkit`, `ration_pack`, `data_shard`, `halcyon_access_key`; inventory modal supports **U** on consumables with heal.
- **Audio** (`src/systems/AudioManager.ts`): `playMusic` / `stopAllMusic` with fade; SFX helpers for menus and dialogue.
- **Menus** (`src/ui/GameMenus.ts`): pause (Resume / Inventory / Options / Return to title), inventory grid, options (master volume, `[` / `]`).
- **Battle** (`src/scenes/BattleScene.ts`): launched from `PrologueScene`; Attack / Item / Defend / Run; lose → title + stops prologue cleanly.
- **Prologue phases** (`src/scenes/PrologueScene.ts`): `PrologueScene.PHASE` constants **1–6** — cinematic deploy, movement, exploration (terminal + shard), Lyra dialogue, battle, exit to `GameScene`.

## Controls

- **Intro:** Skip to title — any key / any button; music fades out.
- **Title:** Move with arrows / W–S / stick; **Continue** disabled until `saveExists` (set after prologue completion).
- **Prologue / Game:** Move WASD / arrows / stick; **E** interact; **P** or **Esc** pause; **I** inventory (also from pause). Dialogue: **Space** / **Enter** / **A** (typewriter skip = same key).
- **Battle:** Arrows + Enter / Space; gamepad **A** / **B** (cancel item submenu).

First **click / key / gamepad** unlocks audio (`BootScene`).

## Music

Title uses `public/assets/audio/bgm.mp3` when present. Attribution: see [`CREDITS.md`](CREDITS.md). Run `npm run ensure-bgm` if the file is missing.

## Next steps (tomorrow)

- Persist saves (JSON / localStorage) and wire **Continue** to last chapter + world state.
- Expand `BattleScene` data (multiple enemies, skills) and encounter tables.
- Replace placeholders with final art using the paths above; keep `keys.ts` in sync if filenames change.

## Expand

- New scene: add under `src/scenes/`, register in `src/game.ts`, transition with `fadeToScene` (`src/utils/sceneTransition.ts`).
- Dialogue: `DialogueBox` — `{ speaker?, text }[]`, optional `begin(..., onComplete)`.
