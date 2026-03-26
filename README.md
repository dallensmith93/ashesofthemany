# Ashes of the Many

Vertical slice: Phaser 3, TypeScript, Vite. Post-apocalyptic 2D pixel RPG foundation with intro, title menu, short prologue, first area, movement, collisions, and dialogue.

## Run

```bash
npm install
npm run gen-assets    # placeholder PNGs under public/assets
npm run ensure-bgm    # downloads bgm.mp3 if missing (see CREDITS.md)
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Asset layout

Place or replace art under `public/assets` (paths are fixed in code; keys live in `src/assets/keys.ts`):

| Folder | Purpose |
|--------|---------|
| `backgrounds/` | `intro-bg.png`, `title-bg.png`, `area-01-bg.png` |
| `sprites/player/` | `player-idle.png`, `player-walk.png` |
| `sprites/npcs/` | e.g. `terminal.png` |
| `ui/` | UI chrome, e.g. `panel-pixel.png` |
| `tiles/` | Ground / tile textures |
| `cutscenes/` | Letterbox / framing art |
| `audio/` | `bgm.mp3` background music (see **Music** below) |

After swapping files, keep the same filenames **or** update `TextureKeys` and `BootScene` preload paths together.

Regenerate procedural placeholders anytime:

```bash
npm run gen-assets
```

## Expand

- **Scenes:** Add a class under `src/scenes/`, register it in `src/game.ts`, start it with `fadeToScene` from `src/utils/sceneTransition.ts`.
- **Dialogue:** Use `DialogueBox` in `src/ui/DialogueBox.ts` — pass an array of `{ speaker?, text }` lines.
- **Future systems:** Stub types and wiring hooks in `src/future/GameHooks.ts` (quests, combat, inventory, saves).

## Controls

- **Intro:** Any key or any controller button skips to title.
- **Title:** Arrows / W–S / D-pad / left stick, Enter or **A** (bottom face) to confirm; mouse still works.
- **Game:** WASD or arrows, or **left stick** + **D-pad** to move; **E** or **A** near the terminal for dialogue; **Space** / **Enter** / **A** to advance dialogue; **Esc** or **Start** / **Back** returns to title.

Controllers use the browser’s **Standard Gamepad** layout (same as Xbox / most USB pads). You may need to press a face button once so the browser “wakes” the pad.

## Music

Background music is **`public/assets/audio/bgm.mp3`** — currently **Dark Walk** by Kevin MacLeod ([incompetech.com](https://incompetech.com)), used under **CC BY 4.0**. Full attribution is in [`CREDITS.md`](CREDITS.md).

Phaser loops it during intro, title, prologue, and gameplay. Browsers may block audio until the first **click, key, or gamepad button**; `BootScene` calls `sound.unlock()` on those gestures.

To swap tracks, replace `bgm.mp3` (keep the filename or change `AudioKeys.Bgm` + `BootScene` preload) and update `CREDITS.md`.

If the file is missing, run `npm run ensure-bgm` (downloads the same track from incompetech.com).

The canvas uses **resize-to-window** mode so gameplay fills the viewport (see `src/game.ts` + `#game-container` in `index.html`).
