/**
 * Writes minimal PNGs into public/assets (no npm deps).
 */
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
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

// Dark atmospheric backgrounds (subtle vertical gradient feel via bands)
const introBg = pngRGBA(640, 360, (x, y) => {
  const t = y / 360;
  const base = 12 + t * 28;
  const pulse = Math.sin(x * 0.02 + y * 0.015) * 6;
  const v = Math.max(0, Math.min(255, Math.floor(base + pulse)));
  return [v, Math.floor(v * 0.85), Math.floor(v * 1.05), 255];
});

const titleBg = pngRGBA(640, 360, (x, y) => {
  const t = y / 360;
  const r = 18 + t * 40;
  const g = 10 + t * 22;
  const b = 28 + t * 50;
  return [r, g, b, 255];
});

const gameBg = pngRGBA(800, 450, (x, y) => {
  const t = y / 450;
  const base = 22 + t * 35;
  const noise = ((x * 17 + y * 31) % 17) - 8;
  const v = Math.max(0, Math.min(255, base + noise));
  return [v, Math.floor(v * 0.9), Math.floor(v * 0.95), 255];
});

// Player: hooded silhouette palette
const playerIdle = pngRGBA(20, 28, (x, y) => {
  const cx = 10,
    cy = 14;
  const d = Math.hypot(x - cx, y - cy);
  if (d < 7 && y > 8) return [45, 58, 72, 255];
  if (y < 10 && Math.abs(x - cx) < 6) return [55, 62, 78, 255];
  if (Math.abs(x - cx) < 3 && y > 18) return [38, 48, 60, 255];
  return [0, 0, 0, 0];
});

const playerWalk = pngRGBA(20, 28, (x, y) => {
  const cx = 10 + 1,
    cy = 14;
  const d = Math.hypot(x - cx, y - cy);
  if (d < 7 && y > 8) return [50, 64, 82, 255];
  if (y < 10 && Math.abs(x - cx) < 6) return [58, 66, 84, 255];
  if (Math.abs(x - cx) < 3 && y > 18) return [36, 46, 58, 255];
  return [0, 0, 0, 0];
});

// NPC: terminal / drone light
const npcTerminal = pngRGBA(24, 32, (x, y) => {
  if (x >= 6 && x <= 18 && y >= 4 && y <= 22) return [28, 32, 40, 255];
  if (x >= 8 && x <= 16 && y >= 8 && y <= 14) return [0, 220, 180, 255];
  if (y > 22 && Math.abs(x - 12) < 5) return [40, 44, 52, 255];
  return [0, 0, 0, 0];
});

// UI: 1x1 for nine-slice tinting
const uiPixel = pngRGBA(1, 1, () => [24, 26, 34, 240]);

// Tile: cracked concrete
const tile = pngRGBA(32, 32, (x, y) => {
  const v = 42 + ((x ^ y) & 7) * 3;
  return [v, v - 4, v - 2, 255];
});

// Cutscene frame
const cutscene = pngRGBA(4, 4, (x, y) => {
  const e = x === 0 || y === 0 || x === 3 || y === 3;
  return e ? [80, 90, 110, 255] : [10, 12, 18, 255];
});

writePng("backgrounds/intro-bg.png", introBg);
writePng("backgrounds/title-bg.png", titleBg);
writePng("backgrounds/area-01-bg.png", gameBg);
writePng("sprites/player/player-idle.png", playerIdle);
writePng("sprites/player/player-walk.png", playerWalk);
writePng("sprites/npcs/terminal.png", npcTerminal);
writePng("ui/panel-pixel.png", uiPixel);
writePng("tiles/concrete-01.png", tile);
writePng("cutscenes/letterbox.png", cutscene);

console.log("Placeholder PNGs written to public/assets/");
