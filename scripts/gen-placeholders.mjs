/**
 * Cohesive 16-bit–style placeholders: dark blues, muted purples, steel, burnt orange, cyan accents.
 * Also copies title BGM into music/* if present; writes tiny WAV SFX.
 */
import { deflateSync } from "node:zlib";
import {
  mkdirSync,
  writeFileSync,
  existsSync,
  copyFileSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..", "public", "assets");

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = u32(data.length);
  const body = Buffer.concat([t, data]);
  const crc = u32(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function pngRGBA(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw[o++] = r;
      raw[o++] = g;
      raw[o++] = b;
      raw[o++] = a;
    }
  }
  const idat = deflateSync(raw);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.concat([
    u32(width),
    u32(height),
    Buffer.from([8, 6, 0, 0, 0]),
  ]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function ensureDir(p) {
  mkdirSync(p, { recursive: true });
}

function writePng(rel, buf) {
  const full = join(root, rel);
  ensureDir(dirname(full));
  writeFileSync(full, buf);
}

/** 8-bit mono WAV, ~0.06s near-silent click */
function writeWav(rel) {
  const full = join(root, rel);
  ensureDir(dirname(full));
  const sampleRate = 22050;
  const n = 800;
  const data = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    data[i] = 128 + (((i * 17) % 31) - 15);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + n, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(n, 40);
  writeFileSync(full, Buffer.concat([header, data]));
}

// --- Intro backgrounds (1920x1080 native; same art as 640×360 via UV remap) ---
const intro1 = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 640;
  const oy = (y / 1080) * 360;
  const t = oy / 360;
  const base = [18 + t * 40, 24 + t * 35, 38 + t * 50, 255];
  const sil = Math.sin(ox * 0.08) > 0.3 && oy > 120 && oy < 260 ? 1 : 0;
  if (sil) return [12, 14, 22, 255];
  return base;
});

const intro2 = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 640;
  const oy = (y / 1080) * 360;
  const t = oy / 360;
  const r = 35 + t * 25;
  const g = 22 + t * 18;
  const b = 48 + t * 30;
  const beam =
    Math.abs(ox - 320 + Math.sin(oy * 0.02) * 40) < 18 ? 1 : 0;
  if (beam && oy < 200) return [r + 40, g + 20, b + 15, 255];
  return [r, g, b, 255];
});

const intro3 = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 640;
  const oy = (y / 1080) * 360;
  const t = oy / 360;
  const r = 28 + t * 30;
  const g = 20 + t * 22;
  const b = 32 + t * 28;
  const ruin =
    ((ox + oy) % 97) < 8 && oy > 80 ? [r - 10, g - 8, b - 6, 255] : null;
  return ruin || [r, g, b, 255];
});

// --- Prologue zones (HD) ---
const zone1 = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 800;
  const oy = (y / 1080) * 450;
  const t = oy / 450;
  const r = 26 + t * 28;
  const g = 32 + t * 25;
  const b = 48 + t * 35;
  const crack = ((ox * 3 + oy * 5) % 41) < 2 ? 1 : 0;
  if (crack) return [r - 12, g - 10, b - 8, 255];
  return [r, g, b, 255];
});

const zone2 = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 800;
  const oy = (y / 1080) * 450;
  const t = oy / 450;
  return [
    30 + t * 20 + ((ox ^ oy) & 7),
    24 + t * 18,
    40 + t * 25,
    255,
  ];
});

const ruinsOv = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 800;
  const oy = (y / 1080) * 450;
  const a = oy < 100 ? 90 : oy > 380 ? 120 : 40 + (ox % 17);
  return [18, 20, 28, Math.min(200, a)];
});

const proTerm = pngRGBA(200, 160, (x, y) => {
  if (x > 20 && x < 180 && y > 20 && y < 140) return [22, 26, 34, 255];
  if (x > 60 && x < 140 && y > 50 && y < 100) return [46, 230, 210, 255];
  return [0, 0, 0, 0];
});

/** Quantize to a small SNES-like palette step */
function q(c) {
  const s = 40;
  return [
    Math.min(255, Math.round(c[0] / s) * s),
    Math.min(255, Math.round(c[1] / s) * s),
    Math.min(255, Math.round(c[2] / s) * s),
    c[3],
  ];
}

// --- Sprites (2× super-pixels + outline for readable 16-bit-ish silhouettes) ---
function outlineBody(w, h, pixel) {
  const get = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    return pixel(x, y);
  };
  return pngRGBA(w, h, (x, y) => {
    const c = get(x, y);
    if (c) return q(c);
    const edge =
      get(x - 1, y) ||
      get(x + 1, y) ||
      get(x, y - 1) ||
      get(x, y + 1);
    return edge ? q([8, 10, 16, 255]) : [0, 0, 0, 0];
  });
}

const kaelIdle = outlineBody(48, 64, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  const cx = 12;
  if (Y > 8 && Y < 22 && Math.abs(X - cx) < 6) return [52, 62, 78, 255];
  if (Y < 12 && Math.abs(X - cx) < 7) return [64, 58, 72, 255];
  if (Y > 22 && Math.abs(X - cx) < 4) return [44, 52, 66, 255];
  if (Math.abs(X - (cx + 5)) < 2 && Y > 12 && Y < 20) return [46, 220, 200, 255];
  return null;
});

const kaelWalk = outlineBody(48, 64, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  const cx = 13;
  if (Y > 8 && Y < 22 && Math.abs(X - cx) < 6) return [58, 68, 84, 255];
  if (Y < 12 && Math.abs(X - cx) < 7) return [70, 64, 78, 255];
  if (Y > 22 && Math.abs(X - cx) < 5) return [48, 56, 70, 255];
  if (Math.abs(X - (cx + 5)) < 2 && Y > 12 && Y < 20) return [50, 230, 210, 255];
  return null;
});

const kaelBattle = outlineBody(56, 72, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 6 && Y < 26 && Math.abs(X - 14) < 8) return [48, 58, 74, 255];
  if (X > 18 && X < 26 && Y > 14 && Y < 22) return [200, 90, 40, 255];
  return null;
});

const kaelAttack = outlineBody(64, 72, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 6 && Y < 26 && X > 4 && X < 20) return [52, 62, 80, 255];
  if (X > 18 && X < 30 && Y > 16 && Y < 24) return [46, 230, 210, 255];
  return null;
});

const kaelIntro = outlineBody(112, 144, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  const cx = 28;
  if (Y > 20 && Y < 52 && Math.abs(X - cx) < 14) return [40, 50, 68, 255];
  if (Y < 28 && Math.abs(X - cx) < 16) return [30, 36, 48, 255];
  if (X > 38 && X < 44 && Y > 30 && Y < 40) return [46, 230, 210, 255];
  return null;
});

const silhouetteGroup = pngRGBA(240, 96, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 12 && Y < 40 && X > 10 && X < 35) return q([14, 16, 24, 255]);
  if (Y > 14 && Y < 38 && X > 45 && X < 72) return q([16, 18, 26, 255]);
  if (Y > 10 && Y < 42 && X > 78 && X < 110) return q([12, 14, 22, 255]);
  return [0, 0, 0, 0];
});

const halcyonDrone = outlineBody(80, 56, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (X > 8 && X < 32 && Y > 6 && Y < 18) return [36, 40, 52, 255];
  if (X > 16 && X < 24 && Y > 10 && Y < 14) return [220, 60, 55, 255];
  if (Math.abs(X - 20) < 12 && Y > 18 && Y < 24) return [28, 32, 44, 200];
  return null;
});

const ashOverlay = pngRGBA(256, 256, (x, y) => {
  const n = (x * 73 + y * 131) % 41;
  const a = n < 8 ? 35 : 0;
  return [200, 198, 210, a];
});

const fogOverlay = pngRGBA(256, 256, (x, y) => {
  const v = Math.sin(x * 0.04) * Math.cos(y * 0.03);
  const a = Math.floor(20 + v * 25);
  return [140, 150, 180, Math.max(0, Math.min(80, a))];
});

const lyraIdle = outlineBody(48, 64, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 8 && Y < 24 && Math.abs(X - 12) < 6) return [92, 68, 78, 255];
  if (Y < 14 && Math.abs(X - 12) < 7) return [110, 82, 92, 255];
  if (Y > 22 && Math.abs(X - 12) < 3) return [72, 54, 64, 255];
  return null;
});

const lyraTalk = outlineBody(48, 64, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 8 && Y < 24 && Math.abs(X - 12) < 6) return [100, 76, 86, 255];
  if (X > 14 && X < 20 && Y > 14 && Y < 18) return [240, 200, 160, 255];
  return null;
});

const scavIdle = outlineBody(52, 60, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 6 && Y < 24 && Math.abs(X - 13) < 8) return [48, 44, 40, 255];
  if (Y < 12 && Math.abs(X - 13) < 9) return [196, 80, 36, 255];
  return null;
});

const scavWalk = outlineBody(52, 60, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (Y > 6 && Y < 24 && Math.abs(X - 14) < 8) return [52, 48, 44, 255];
  if (Y < 12 && Math.abs(X - 14) < 9) return [200, 86, 40, 255];
  return null;
});

const scavBattle = outlineBody(128, 128, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  const cx = 32;
  const cy = 32;
  const d = Math.hypot(X - cx, Y - cy);
  if (d < 22 && Y > 18) return [56, 50, 46, 255];
  if (d < 14 && Y < 30) return [210, 70, 32, 255];
  return null;
});

const titleBg = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 640;
  const oy = (y / 1080) * 360;
  const t = oy / 360;
  return q([
    18 + t * 35,
    14 + t * 28,
    32 + t * 45,
    255,
  ]);
});

const gameBg = pngRGBA(1920, 1080, (x, y) => {
  const ox = (x / 1920) * 800;
  const oy = (y / 1080) * 450;
  const t = oy / 450;
  const base = 24 + t * 30;
  const noise = ((ox * 17 + oy * 31) % 17) - 8;
  const v = Math.max(0, Math.min(255, base + noise));
  return q([v, Math.floor(v * 0.88), Math.floor(v * 1.02), 255]);
});

const npcTerminal = outlineBody(48, 64, (x, y) => {
  const X = (x / 2) | 0;
  const Y = (y / 2) | 0;
  if (X >= 6 && X <= 18 && Y >= 4 && Y <= 22) return [28, 32, 40, 255];
  if (X >= 8 && X <= 16 && Y >= 8 && Y <= 14) return [46, 230, 200, 255];
  if (Y > 22 && Math.abs(X - 12) < 5) return [40, 44, 52, 255];
  return null;
});

const uiPixel = pngRGBA(1, 1, () => [24, 26, 34, 240]);
const tile = pngRGBA(32, 32, (x, y) => {
  const v = 42 + ((x ^ y) & 7) * 3;
  return [v, v - 4, v - 2, 255];
});
const cutscene = pngRGBA(4, 4, (x, y) => {
  const e = x === 0 || y === 0 || x === 3 || y === 3;
  return e ? [80, 90, 110, 255] : [10, 12, 18, 255];
});

// --- Write all ---
writePng("backgrounds/intro/background_intro_1.png", intro1);
writePng("backgrounds/intro/background_intro_2.png", intro2);
writePng("backgrounds/intro/background_intro_3.png", intro3);
writePng("backgrounds/prologue/prologue_zone_1.png", zone1);
writePng("backgrounds/prologue/prologue_zone_2.png", zone2);
writePng("backgrounds/prologue/prologue_ruins_overlay.png", ruinsOv);
writePng("backgrounds/prologue/prologue_terminal.png", proTerm);

writePng("sprites/cutscene/kael_intro.png", kaelIntro);
writePng("sprites/cutscene/silhouette_group.png", silhouetteGroup);
writePng("sprites/cutscene/halcyon_drone.png", halcyonDrone);
writePng("sprites/cutscene/ash_overlay.png", ashOverlay);
writePng("sprites/cutscene/fog_overlay.png", fogOverlay);

writePng("sprites/player/kael_idle.png", kaelIdle);
writePng("sprites/player/kael_walk.png", kaelWalk);
writePng("sprites/player/kael_battle_idle.png", kaelBattle);
writePng("sprites/player/kael_attack.png", kaelAttack);
writePng("sprites/player/player-idle.png", kaelIdle);
writePng("sprites/player/player-walk.png", kaelWalk);

writePng("sprites/npcs/lyra_idle.png", lyraIdle);
writePng("sprites/npcs/lyra_talk.png", lyraTalk);
writePng("sprites/npcs/terminal.png", npcTerminal);

writePng("sprites/enemies/enemy_scavenger_idle.png", scavIdle);
writePng("sprites/enemies/enemy_scavenger_walk.png", scavWalk);
writePng("sprites/enemies/enemy_scavenger_battle.png", scavBattle);

writePng("backgrounds/title-bg.png", titleBg);
writePng("backgrounds/intro-bg.png", intro1);
writePng("backgrounds/area-01-bg.png", gameBg);
writePng("ui/panel-pixel.png", uiPixel);
writePng("tiles/concrete-01.png", tile);
writePng("cutscenes/letterbox.png", cutscene);

writeWav("audio/sfx/encounter_sfx.wav");
writeWav("audio/sfx/dialogue_advance.wav");
writeWav("audio/sfx/menu_move.wav");
writeWav("audio/sfx/menu_select.wav");
writeWav("audio/sfx/item_use.wav");

const bgm = join(root, "audio", "bgm.mp3");
const musicDir = join(root, "audio", "music");
ensureDir(musicDir);
const tracks = [
  "intro_music.mp3",
  "exploration_music.mp3",
  "tension_music.mp3",
  "battle_music.mp3",
];
if (existsSync(bgm) && statSync(bgm).size > 10000) {
  for (const t of tracks) {
    copyFileSync(bgm, join(musicDir, t));
  }
  console.log("Copied bgm.mp3 → audio/music/*.mp3 (replace with distinct tracks anytime).");
} else {
  console.log("Skip music copy: run npm run ensure-bgm first for bgm.mp3.");
}

console.log("All placeholder assets written under public/assets/");
