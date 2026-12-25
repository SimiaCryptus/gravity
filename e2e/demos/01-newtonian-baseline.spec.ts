import { expect, test } from "@playwright/test";
import {
  closeSettings,
  demoClick,
  demoSweepSlider,
  installDemoCursor,
  letOrbitRun,
  readSimTime,
  selectPreset,
  selectSettingsTab,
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
    "Welcome to the Relativistic Two-Body Gravity Simulator. We start on the Stable Binary preset with instantaneous Newtonian gravity.",
  hud:
    "Each body displays a cyan velocity arrow and orange acceleration arrow, while the lower-left readout tracks energy, momentum, angular momentum, and precession.",
  step:
    "Clicking Step advances the fourth-order Runge-Kutta integrator one tiny tick at a time so you can inspect every force vector.",
  play:
    "Now press Play and raise the simulation speed. With high light speed and alpha at zero, Newton predicts closed, endlessly repeating ellipses.",
  circular:
    "Switching to Circular Barycentric places equal masses on a perfectly balanced circular orbit around their shared center of mass.",
  closing:
    "In this Newtonian limit, energy and angular momentum stay rock solid and precession remains zero. Next, we slow down the speed of light.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "01-newtonian-baseline",
    title: "Episode 1 — Newtonian Baseline & Controls",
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

test("Episode 1: Newtonian baseline, HUD readouts, and closed orbits", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 1",
    title: "Newtonian Baseline & Controls",
    subtitle:
      "Inspect the RK4 integrator, live conservation readouts, and closed two-body ellipses.",
    commands: ["Stable Binary", "RK4 Step", "Circular Barycentric"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.say(page, NARRATION.intro);
  await demo.capture(
    page,
    "stable-binary-initial",
    "Initial Stable Binary preset (c = 1000, alpha = 0) ready to run.",
  );

  await narrator.speakDuring(page, NARRATION.hud, async () => {
    await selectSettingsTab(page, "tab-analysis", paced, 300);
    if (paced) await page.waitForTimeout(1400);
    await closeSettings(page, paced, 200);
  });

  await narrator.speakDuring(page, NARRATION.step, async () => {
    const stepBtn = page.locator("#btn-step");
    await demoClick(page, stepBtn, paced, 300);
    await demoClick(page, stepBtn, paced, 300);
    await demoClick(page, stepBtn, paced, 300);
  });
  expect(await readSimTime(page)).toBeGreaterThan(0);

  await narrator.speakDuring(page, NARRATION.play, async () => {
    await demoSweepSlider(
      page,
      sliderByLabel(page, "speed (steps/frame)"),
      28,
      paced,
      { steps: 16, durationMs: 650, pauseAfterMs: 200 },
    );
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 250);
    await letOrbitRun(page, paced, 2800, 300);
  });
  await demo.capture(
    page,
    "newtonian-ellipses",
    "Closed Newtonian ellipses with conserved energy and zero precession.",
  );

  await narrator.speakDuring(page, NARRATION.circular, async () => {
    await selectPreset(page, "circular", paced, 300);
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 250);
    await letOrbitRun(page, paced, 2600, 300);
  });
  await demo.capture(
    page,
    "circular-barycentric",
    "Circular Barycentric preset orbiting symmetrically around the common center of mass.",
  );

  await setPlaying(page, false, paced, 200);
  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
