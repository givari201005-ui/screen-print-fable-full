// Based on Gemini-written harness (render-gemini.mjs), polished: single page load,
// direct renderScene(t) calls, canvas JPEG capture.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30, SCENE_DURATION = 24;
const TOTAL = Number.parseFloat(process.env.TOTAL ?? "25.36");
const ONLY = process.env.ONLY ? process.env.ONLY.split(",").map(Number) : null;
const framesDir = path.join(__dirname, ONLY ? "preview" : "frames");
fs.mkdirSync(framesDir, { recursive: true });
const scale = SCENE_DURATION / TOTAL;
const totalFrames = Math.ceil(TOTAL * FPS);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"], defaultViewport: { width: 1080, height: 1920 } });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(__dirname, "scene.html")).href + "?t=0", { waitUntil: "load" });
  const list = ONLY ?? Array.from({length: totalFrames}, (_, i) => i);
  for (let k = 0; k < list.length; k++) {
    const i = list[k];
    const sceneTime = (i / FPS) * scale;
    const data = await page.evaluate((t) => { window.__renderScene(t); return document.getElementById("fable").toDataURL("image/jpeg", 0.92); }, sceneTime);
    fs.writeFileSync(path.join(framesDir, `f${String(i).padStart(4, "0")}.jpg`), Buffer.from(data.split(",")[1], "base64"));
    if (k % Math.max(1, Math.floor(list.length / 10)) === 0) console.log(`Progress: ${Math.round(((k + 1) / list.length) * 100)}% (${k + 1}/${list.length})`);
  }
} finally { await browser.close(); }
