import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
} from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "gravity";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Relativistic 2-Body Gravity",
  repoUrl: "https://math.cognotik.com/experiments/gravity/index.html",
  installCmd: "cd experiments/gravity && python3 -m http.server 8080",
});

export const { showIntroSplash, showOutroSplash } = splash;

export type SettingsTabId =
  | "tab-sim"
  | "tab-cam"
  | "tab-vis"
  | "tab-analysis"
  | "tab-about";

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel =
      pathname === "/"
        ? "experiments/gravity/index.html"
        : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (!filePath.startsWith(MATH_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}/experiments/gravity/index.html`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Wait two animation frames so the canvas has rendered the latest state.
 */
export async function waitForRender(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Wait for the revamped gravity experiment shell and simulation to finish booting.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  await expect(page.locator("#sim-canvas")).toBeVisible();
  await expect(page.locator("#btn-play")).toBeVisible();
  await expect(page.locator("#btn-settings")).toBeVisible();
  await expect(page.locator("#telemetry")).toBeVisible();
  await expect(page.locator("#readouts")).toContainText("integrator = rk4");
  await waitForRender(page);
}

/**
 * Open the centralized `.exp-settings-popup` (`#controls`) if it is currently hidden.
 */
export async function openSettings(
  page: Page,
  paced: boolean,
  pauseAfterMs = 220,
): Promise<void> {
  const popup = page.locator("#controls");
  if (!(await popup.isVisible())) {
    await demoClick(page, page.locator("#btn-settings"), paced, pauseAfterMs);
    await expect(popup).toBeVisible();
    await waitForRender(page);
  }
}

/**
 * Close the centralized `.exp-settings-popup` (`#controls`) if it is currently open.
 */
export async function closeSettings(
  page: Page,
  paced: boolean,
  pauseAfterMs = 180,
): Promise<void> {
  const popup = page.locator("#controls");
  if (await popup.isVisible()) {
    await demoClick(
      page,
      page.locator("#btn-close-settings"),
      paced,
      pauseAfterMs,
    );
    await expect(popup).toBeHidden();
    await waitForRender(page);
  }
}

/**
 * Dock or undock the `.exp-settings-popup` panel.
 */
export async function setSettingsDocked(
  page: Page,
  docked: boolean,
  paced: boolean,
  pauseAfterMs = 220,
): Promise<void> {
  await openSettings(page, paced, 150);
  const currentDock = await page.locator("#app").getAttribute("data-dock");
  const isDocked = currentDock === "right" || currentDock === "left";
  if (isDocked !== docked) {
    await demoClick(page, page.locator("#btn-dock"), paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Switch to a tab inside `.exp-settings-popup` (`[role="tab"]`).
 */
export async function selectSettingsTab(
  page: Page,
  tabId: SettingsTabId,
  paced: boolean,
  pauseAfterMs = 180,
): Promise<void> {
  await openSettings(page, paced, 150);
  const tab = page.locator(`#${tabId}`);
  const selected = await tab.getAttribute("aria-selected");
  if (selected !== "true") {
    await demoClick(page, tab, paced, pauseAfterMs);
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await waitForRender(page);
  }
}

/**
 * Expand a collapsible `<details class="exp-section">` by its `data-section-id`.
 */
export async function expandSection(
  page: Page,
  sectionId: string,
  paced: boolean,
  pauseAfterMs = 160,
): Promise<void> {
  const details = page.locator(
    `#controls details.exp-section[data-section-id="${sectionId}"]`,
  );
  const isOpen = await details.evaluate(
    (el) => (el as HTMLDetailsElement).open,
  );
  if (!isOpen) {
    const summary = details.locator("> summary");
    await summary.scrollIntoViewIfNeeded();
    await demoClick(page, summary, paced, pauseAfterMs);
    await expect(details).toHaveJSProperty("open", true);
  }
}

/**
 * Ensure any control (potentially inside `#controls`, a non-active tab, or a
 * collapsed `<details class="exp-section">`) is revealed and scrolled into view.
 */
export async function ensureControlVisible(
  page: Page,
  locator: Locator,
  paced: boolean,
): Promise<void> {
  const info = await locator.evaluate((el) => {
    const inPopup = Boolean(el.closest("#controls"));
    const panel = el.closest('[role="tabpanel"]');
    const tabId = panel?.getAttribute("aria-labelledby") ?? null;
    const details = el.closest("details.exp-section") as
      | HTMLDetailsElement
      | null;
    const sectionId = details?.dataset.sectionId ?? null;
    return { inPopup, tabId, sectionId };
  });

  if (info.inPopup) {
    await openSettings(page, paced, 150);
  }
  if (info.tabId) {
    await selectSettingsTab(
      page,
      info.tabId as SettingsTabId,
      paced,
      160,
    );
  }
  if (info.sectionId) {
    await expandSection(page, info.sectionId, paced, 150);
  }
  await locator.scrollIntoViewIfNeeded();
}

/**
 * Locate a range slider in `#controls` by its label text (e.g. `"c (light speed)"`).
 */
export function sliderByLabel(page: Page, labelText: string): Locator {
  return page
    .locator("#controls .control-row", {
      has: page.locator(".exp-field-label", { hasText: labelText }),
    })
    .locator('input[type="range"]');
}

/**
 * Smoothly animate a range slider (`<input type="range">`) to `targetValue`,
 * moving the visible cursor along the track when `paced` is true.
 */
export async function demoSweepSlider(
  page: Page,
  slider: Locator,
  targetValue: number,
  paced: boolean,
  options: { steps?: number; durationMs?: number; pauseAfterMs?: number } = {},
): Promise<void> {
  const { steps = 20, durationMs = 700, pauseAfterMs = 250 } = options;
  await ensureControlVisible(page, slider, paced);

  const meta = await slider.evaluate((el) => {
    const input = el as HTMLInputElement;
    return {
      min: parseFloat(input.min || "0"),
      max: parseFloat(input.max || "1"),
      cur: parseFloat(input.value || "0"),
    };
  });

  if (!paced) {
    await slider.evaluate((el, val) => {
      const input = el as HTMLInputElement;
      input.value = String(val);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, targetValue);
    await waitForRender(page);
    return;
  }

  const box = await slider.boundingBox();
  const fracFor = (v: number) =>
    meta.max === meta.min
      ? 0.5
      : Math.max(0, Math.min(1, (v - meta.min) / (meta.max - meta.min)));

  if (box) {
    const startX = box.x + 8 + (box.width - 16) * fracFor(meta.cur);
    const y = box.y + box.height / 2;
    await page.evaluate(
      ([cx, cy]) => (window as any).__demoCursorMove?.(cx, cy),
      [startX, y],
    );
    await page.mouse.move(startX, y, { steps: 12 });
    await page.waitForTimeout(80);
  }

  const stepDelay = Math.max(16, Math.round(durationMs / steps));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const val = meta.cur + (targetValue - meta.cur) * t;
    if (box) {
      const x = box.x + 8 + (box.width - 16) * fracFor(val);
      const y = box.y + box.height / 2;
      await page.evaluate(
        ([cx, cy]) => (window as any).__demoCursorMove?.(cx, cy),
        [x, y],
      );
      await page.mouse.move(x, y, { steps: 1 });
    }
    await slider.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, val);
    await page.waitForTimeout(stepDelay);
  }

  await slider.evaluate((el, v) => {
    const input = el as HTMLInputElement;
    input.value = String(v);
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, targetValue);
  await waitForRender(page);
  await page.waitForTimeout(pauseAfterMs);
}

/**
 * Select a simulation preset from `.preset-select`.
 */
export async function selectPreset(
  page: Page,
  presetKey: string,
  paced: boolean,
  pauseAfterMs = 350,
): Promise<void> {
  const select = page.locator("#controls select.preset-select");
  await ensureControlVisible(page, select, paced);
  await demoSelect(page, select, presetKey, paced, pauseAfterMs);
  await waitForRender(page);
}

/**
 * Select a camera follow mode from `.follow-select`.
 */
export async function selectFollowMode(
  page: Page,
  mode: "fit" | "free" | "a" | "b" | "com",
  paced: boolean,
  pauseAfterMs = 300,
): Promise<void> {
  const select = page.locator("#controls select.follow-select");
  await ensureControlVisible(page, select, paced);
  await demoSelect(page, select, mode, paced, pauseAfterMs);
  await waitForRender(page);
}

/**
 * Ensure the simulation is playing (`true`) or paused (`false`).
 */
export async function setPlaying(
  page: Page,
  shouldPlay: boolean,
  paced: boolean,
  pauseAfterMs = 250,
): Promise<void> {
  const btn = page.locator("#btn-play");
  const text = (await btn.textContent())?.trim() ?? "";
  const isPlaying = text.includes("Pause");
  if (isPlaying !== shouldPlay) {
    await demoClick(page, btn, paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Toggle a checkbox to a desired boolean state using `demoClick`.
 */
export async function demoSetCheckbox(
  page: Page,
  selector: string,
  checked: boolean,
  paced: boolean,
  pauseAfterMs = 250,
): Promise<void> {
  const input = page.locator(selector);
  await ensureControlVisible(page, input, paced);
  const current = await input.isChecked();
  if (current !== checked) {
    await demoClick(page, input, paced, pauseAfterMs);
    await waitForRender(page);
  }
}

/**
 * Let the running simulation advance so orbital trails build up cleanly.
 * Uses `fastMs` in `DEMO_VIDEO=0` mode and `pacedMs` when recording video.
 */
export async function letOrbitRun(
  page: Page,
  paced: boolean,
  pacedMs = 2200,
  fastMs = 250,
): Promise<void> {
  await page.waitForTimeout(paced ? pacedMs : fastMs);
  await waitForRender(page);
}

/**
 * Drag on `#sim-canvas` between normalized coordinates `(fromFx, fromFy)` and `(toFx, toFy)`.
 */
export async function demoDragCanvas(
  page: Page,
  fromFx: number,
  fromFy: number,
  toFx: number,
  toFy: number,
  paced: boolean,
  pauseAfterMs = 350,
): Promise<void> {
  const box = await page.locator("#sim-canvas").boundingBox();
  if (!box) throw new Error("#sim-canvas not visible");
  const x0 = box.x + box.width * fromFx;
  const y0 = box.y + box.height * fromFy;
  const x1 = box.x + box.width * toFx;
  const y1 = box.y + box.height * toFy;

  if (paced) {
    await page.evaluate(
      ([cx, cy]) => (window as any).__demoCursorMove?.(cx, cy),
      [x0, y0],
    );
  }
  await page.mouse.move(x0, y0, { steps: paced ? 16 : 1 });
  if (paced) await page.waitForTimeout(150);
  await page.mouse.down();
  if (paced) {
    await page.evaluate(
      ([cx, cy]) => (window as any).__demoCursorMove?.(cx, cy),
      [x1, y1],
    );
  }
  await page.mouse.move(x1, y1, { steps: paced ? 28 : 4 });
  if (paced) await page.waitForTimeout(150);
  await page.mouse.up();
  await waitForRender(page);
  if (paced) {
    await page.waitForTimeout(pauseAfterMs);
  }
}

/**
 * Parse the live simulation time `t` from `#readouts` (2-decimal precision,
 * always updated even while the Telemetry tab is hidden) with fallback to
 * the HUD `#telemetry` bar.
 */
export async function readSimTime(page: Page): Promise<number> {
  const readoutsTxt = (await page.locator("#readouts").textContent()) ?? "";
  const m1 = readoutsTxt.match(/t\s*=\s*([-\d.]+)/);
  if (m1) return parseFloat(m1[1]);
  const telemetryTxt = (await page.locator("#telemetry").textContent()) ?? "";
  const m2 = telemetryTxt.match(/t\s*=\s*([-\d.]+)/);
  return m2 ? parseFloat(m2[1]) : 0;
}

export interface EpisodeContext {
  slug: string;
  title: string;
  appUrl: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export async function setupEpisode(options: {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}): Promise<EpisodeContext> {
  const episodeDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir: episodeDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
  });
  const narrator = new DemoNarrator();

  demo.init();
  await narrator.prerender(options.narrationLines);

  if (process.env.DEMO_THEME?.trim()) {
    demo.setTheme(process.env.DEMO_THEME.trim());
  }

  const server = await startStaticAppServer();

  return {
    slug: options.slug,
    title: options.title,
    appUrl: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (passed && narrator.enabled && rawVideoPath) {
          const composed = narrator.composeVideo(
            rawVideoPath,
            demo.demoDir,
            "video",
          );
          demo.setVideo({
            videoRelPath: path.basename(composed.videoPath),
            srtRelPath: path.basename(composed.srtPath),
            vttRelPath: path.basename(composed.vttPath),
            ttsProvider: composed.provider,
            durationSec: composed.durationSec,
            cueCount: composed.cueCount,
          });
        }
      } finally {
        narrator.cleanup();
        demo.write();
        await server.stop();
      }
    },
  };
}
