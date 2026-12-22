```javascript
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const SCENE_DURATION = 24;
const TOTAL = Number.parseFloat(process.env.TOTAL ?? "25.36");
const CHROME_PATH = process.env.CHROME_PATH;

const framesDir = path.join(__dirname, "frames");
fs.mkdirSync(framesDir, { recursive: true });

const scenePath = path.join(__dirname, "scene.html");
const scale = SCENE_DURATION / TOTAL;
const totalFrames = Math.ceil(TOTAL * FPS);
const logStep = Math.max(1, Math.floor(totalFrames / 10));

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  args: ["--no-sandbox"],
  defaultViewport: { width: 1080, height: 1920 },
});

try {
  const page = await browser.newPage();

  for (let i = 0; i < totalFrames; i++) {
    const videoTime = i / FPS;
    const sceneTime = videoTime * scale;
    const url = new URL(pathToFileURL(scenePath).href);
    url.searchParams.set("t", sceneTime.toFixed(6));

    await page.goto(url.toString(), { waitUntil: "networkidle0" });

    const filename = `f${String(i).padStart(4, "0")}.png`;
    await page.screenshot({
      path: path.join(framesDir, filename),
      type: "png",
    });

    if (i % logStep === 0 || i === totalFrames - 1) {
      const pct = Math.min(100, Math.round(((i + 1) / totalFrames) * 100));
      console.log(`Progress: ${pct}% (${i + 1}/${totalFrames})`);
    }
  }
} finally {
  await browser.close();
}
```