/**
 * Fetches background music if missing (Kevin MacLeod – Dark Walk, CC BY 4.0).
 * See CREDITS.md for attribution.
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import https from "node:https";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)), "public", "assets", "audio");
const dest = join(root, "bgm.mp3");
const url =
  "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Dark%20Walk.mp3";

mkdirSync(root, { recursive: true });

if (existsSync(dest) && statSync(dest).size > 1_000_000) {
  console.log("bgm.mp3 already present.");
  process.exit(0);
}

await new Promise((resolve, reject) => {
  const file = createWriteStream(dest);
  https
    .get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve(undefined)));
    })
    .on("error", (err) => {
      file.close();
      reject(err);
    });
});

console.log("Downloaded public/assets/audio/bgm.mp3 (Dark Walk — credit in CREDITS.md).");
