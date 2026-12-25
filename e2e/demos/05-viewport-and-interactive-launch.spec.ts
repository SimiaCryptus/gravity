import { expect, test } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoDragCanvas,
  demoSetCheckbox,
  demoSweepSlider,
  ensureControlVisible,
  installDemoCursor,
  letOrbitRun,
  readSimTime,
  selectFollowMode,
  selectPreset,
  setPlaying,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  sliderByLabel,
  waitForAppReady,
  type EpisodeContext,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Because delayed gravity allows the whole system to drift, the Viewport controls let you frame any reference point cleanly. Let's load Eccentric Comet.",
  followBodyB:
    "Switch Follow from auto-fit to Body B to ride along with the fast-moving comet as it whips around the heavy primary.",
  followCom:
    "Choosing Center of mass centers the barycenter, while locking Scale stops automatic zoom changes so you can compare orbital size directly.",
  resetView:
    "Reset View restores auto-fit framing and clears all camera locks in a single click.",
  customLaunch:
    "You can also craft custom orbits by hand. Load Stable Binary, grab the left body on the canvas, and drag to aim a brand-new initial velocity vector.",
  customRun:
    "Press Play to release your custom launch and watch the perturbed two-body ellipse evolve from the exact state you drew.",
  closing:
    "That completes our tour of the Relativistic Two-Body Gravity Simulator. Grab a slider, launch a body, and see what orbits you can break.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "05-viewport-and-interactive-launch",
    title: "Episode 5 — Camera Framing & Custom Velocity Launch",
    narrationLines: Object.values(NARRATION),
  });
});

test.beforeEach(({}, testInfo) => {
  ep?.demo.startSection(testInfo.title);
});

test.afterEach(async ({ page }, testInfo) => {
  const video = page.video();
  if (video) {
    rawVideoPath = await video.path();
  }
  passed = testInfo.status === "passed";
  ep?.demo.endSection(passed ? "passed" : "failed", testInfo.duration);
});

test.afterAll(async () => {
  await ep?.stopAll(passed, rawVideoPath);
});

test("Episode 5: Camera follow modes, viewport locks, and drag-to-launch velocity", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 5",
    title: "Camera Framing & Custom Launch",
    subtitle:
      "Track individual bodies or the barycenter, lock zoom, and drag to launch custom orbits.",
    commands: ["Follow Mode", "Scale Lock", "Drag Velocity"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await selectPreset(page, "eccentric", paced, 350);
    await demoSweepSlider(
      page,
      sliderByLabel(page, "speed (steps/frame)"),
      26,
      paced,
      { steps: 14, durationMs: 550, pauseAfterMs: 150 },
    );
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 1800, 200);
  });

  await narrator.speakDuring(page, NARRATION.followBodyB, async () => {
    await selectFollowMode(page, "b", paced, 300);
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2200, 250);
  });
  await expect(page.locator("#controls select.follow-select")).toHaveValue("b");
  await demo.capture(
    page,
    "follow-body-b",
    "Viewport tracking Body B (the eccentric comet) in real time.",
  );

  await narrator.speakDuring(page, NARRATION.followCom, async () => {
    await selectFollowMode(page, "com", paced, 300);
    await demoSetCheckbox(
      page,
      '#controls input[data-lock="scale"]',
      true,
      paced,
      300,
    );
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2000, 250);
  });
  await demo.capture(
    page,
    "follow-com-scale-locked",
    "Center-of-mass tracking with Scale locked to preserve visual orbit proportions.",
  );

  await narrator.speakDuring(page, NARRATION.resetView, async () => {
    const resetViewBtn = page.locator('#controls button[data-act="resetview"]');
    await ensureControlVisible(page, resetViewBtn, paced);
    await demoClick(page, resetViewBtn, paced, 400);
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 1200, 150);
  });
  await expect(page.locator("#controls select.follow-select")).toHaveValue(
    "fit",
  );

  await narrator.speakDuring(page, NARRATION.customLaunch, async () => {
    await selectPreset(page, "binary", paced, 300);
    const resetViewBtn = page.locator('#controls button[data-act="resetview"]');
    await ensureControlVisible(page, resetViewBtn, paced);
    await demoClick(page, resetViewBtn, paced, 250);
    await closeSettings(page, paced, 150);
    // Body A sits at world (-80, 0) -> screen fx ~ 0.105, fy = 0.5 after Reset View.
    await demoDragCanvas(page, 0.105, 0.5, 0.24, 0.26, paced, 400);
  });
  await demo.capture(
    page,
    "custom-velocity-drag",
    "Custom initial velocity vector drawn directly on the canvas by dragging Body A.",
  );

  await narrator.speakDuring(page, NARRATION.customRun, async () => {
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 3000, 350);
  });
  expect(await readSimTime(page)).toBeGreaterThan(0);
  await demo.capture(
    page,
    "custom-orbit-evolved",
    "Perturbed two-body orbit evolving from the interactively dragged initial velocity.",
  );

  await setPlaying(page, false, paced, 200);
  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
