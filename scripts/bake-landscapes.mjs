// Backt die Vorschaubilder der Landschaften mit der echten Bühne: public/landscapes/<id>-<day|evening|night>.webp.
// Run: node scripts/bake-landscapes.mjs (nach jeder Änderung an src/stage/landscapes.ts, rooms.ts, model.ts oder am Licht in engine.ts).
import { execSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const target = join(root, 'public', 'landscapes');
const PAGE = '<!doctype html><canvas id="stage" style="position:fixed;inset:0"></canvas>';
const VIEWPORT = { width: 600, height: 560 };

/** Playwright ist keine Abhängigkeit des Repos: Es kommt aus PLAYWRIGHT_PATH oder der globalen npm-Installation. */
function loadPlaywright() {
  const folder = process.env.PLAYWRIGHT_PATH ?? join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright');
  try {
    return createRequire(import.meta.url)(folder);
  } catch (cause) {
    throw new Error(
      `Playwright not found at ${folder}. Install it with "npm install -g playwright" and "npx playwright install chromium", or set PLAYWRIGHT_PATH to the folder of an installed playwright package.`,
      { cause },
    );
  }
}

/** Läuft im Browser und liefert zu jedem Dateinamen das fertige Bild in Base64. */
async function bakeInPage() {
  const { StageEngine } = await import('/src/stage/engine.ts');
  const { LANDSCAPES } = await import('/src/stage/landscapes.ts');
  const { roomColors } = await import('/src/stage/rooms.ts');
  const POSE = { x: 300, y: 270, size: 640 };
  /** So viele Pixel vor dem rechten Rand beginnt der Schatten auszulaufen; darunter (Alpha) gilt ein Pixel als Schatten. */
  const SHADOW_FADE = 110;
  const SHADOW_ALPHA = 200;

  const canvas = document.getElementById('stage');
  const engine = new StageEngine(canvas);
  if (!engine.available) throw new Error('WebGL 2 is not available in this browser.');
  engine.setReducedMotion(true);

  // Der Inhalt eines WebGL-Canvas ist nur im selben Schritt lesbar, in dem gezeichnet wurde.
  const nextPicture = () =>
    new Promise((resolve) => {
      engine.onFrame(() => {
        const picture = new OffscreenCanvas(innerWidth, innerHeight);
        const context = picture.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(canvas, 0, 0, innerWidth, innerHeight);
        resolve({ picture, context });
      });
    });

  // Der Schatten läuft rechts aus dem Bild: Er soll weich enden statt an der Kante.
  const softenShadow = (context) => {
    const image = context.getImageData(0, 0, innerWidth, innerHeight);
    for (let i = 3; i < image.data.length; i += 4) {
      if (image.data[i] >= SHADOW_ALPHA) continue;
      const x = ((i - 3) / 4) % innerWidth;
      const t = Math.min(1, (innerWidth - x) / SHADOW_FADE);
      image.data[i] *= t * t * (3 - 2 * t);
    }
    context.putImageData(image, 0, 0);
  };

  const encode = async (picture) => {
    const bytes = new Uint8Array(await (await picture.convertToBlob({ type: 'image/webp', quality: 0.9 })).arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
  };

  const pictures = {};
  for (const light of ['day', 'evening', 'night']) {
    for (const id of LANDSCAPES) {
      const drawn = nextPicture();
      engine.setRoom(roomColors(id, light === 'night').room);
      engine.setLight(light);
      engine.show('main', id, POSE);
      const { picture, context } = await drawn;
      if (context.getImageData(0, 0, 1, 1).data[3] !== 0) throw new Error(`The stage drew an opaque background behind ${id} (${light}).`);
      softenShadow(context);
      pictures[`${id}-${light}.webp`] = await encode(picture);
    }
  }
  return pictures;
}

const { chromium } = loadPlaywright();
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'warn',
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/bake-landscapes`;
  browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.goto(url);
  const pictures = await page.evaluate(bakeInPage);
  await mkdir(target, { recursive: true });
  for (const [name, data] of Object.entries(pictures)) await writeFile(join(target, name), Buffer.from(data, 'base64'));
  console.log(`Baked ${Object.keys(pictures).length} previews into ${target}`);
} finally {
  await browser?.close();
  await server.close();
}
