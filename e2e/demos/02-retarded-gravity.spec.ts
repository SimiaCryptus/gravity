import { expect, test } from "@playwright/test";
import {
  closeSettings,
  demoSetCheckbox,
  demoSweepSlider,
  installDemoCursor,
  letOrbitRun,
  readSimTime,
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
    "In nature, gravity cannot travel faster than light. Let's load Pure Retardation, where light speed drops to eight and alpha stays zero.",
  ghosts:
    "As the bodies move, yellow rings mark each partner's retarded ghost position—where it was when the gravitational signal departed.",
  vectors:
    "Purple arrows point toward those delayed ghosts instead of the current positions, creating a subtle lag that breaks Newton's third law.",
  toggle:
    "You can toggle the Retarded force vectors overlay off for a clean trail view, or keep it enabled to watch the geometry diverge.",
  sweepC:
    "Lowering light speed even further exaggerates the time delay. Notice the momentum magnitude and total energy drifting as the orbit spirals.",
  closing:
    "Pure time delay alone destabilizes classical orbits. In the next episode, we add Einstein's velocity-dependent relativistic corrections.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "02-retarded-gravity",
    title: "Episode 2 — Finite Light Speed & Retarded Forces",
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

test("Episode 2: Finite light speed, ghost positions, and retarded force vectors", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 2",
    title: "Finite Light Speed & Retarded Forces",
    subtitle:
      "See how time-delayed gravity pulls each body toward its partner's past position.",
    commands: ["Pure Retardation", "Retarded Overlay", "Light Speed c"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await selectPreset(page, "retardation", paced, 350);
    await demoSweepSlider(
      page,
      sliderByLabel(page, "speed (steps/frame)"),
      24,
      paced,
      { steps: 14, durationMs: 550, pauseAfterMs: 150 },
    );
    await closeSettings(page, paced, 150);
  });
  await expect(page.locator("#controls select.preset-select")).toHaveValue(
    "retardation",
  );

  await narrator.speakDuring(page, NARRATION.ghosts, async () => {
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 2600, 300);
  });
  expect(await readSimTime(page)).toBeGreaterThan(0);
  await demo.capture(
    page,
    "retarded-ghost-rings",
    "Pure Retardation (c = 8, alpha = 0) showing yellow retarded ghost rings and purple force arrows.",
  );

  await narrator.say(page, NARRATION.vectors);

  await narrator.speakDuring(page, NARRATION.toggle, async () => {
    await demoSetCheckbox(
      page,
      '#controls input[data-toggle="retarded"]',
      false,
      paced,
      500,
    );
    await letOrbitRun(page, paced, 1200, 150);
    await demoSetCheckbox(
      page,
      '#controls input[data-toggle="retarded"]',
      true,
      paced,
      350,
    );
    await closeSettings(page, paced, 150);
  });
  await demo.capture(
    page,
    "retarded-overlay-restored",
    "Retarded force vector overlay restored during orbital evolution.",
  );

  await narrator.speakDuring(page, NARRATION.sweepC, async () => {
    await demoSweepSlider(
      page,
      sliderByLabel(page, "c (light speed)"),
      5,
      paced,
      { steps: 18, durationMs: 800, pauseAfterMs: 250 },
    );
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2600, 300);
  });
  await demo.capture(
    page,
    "extreme-retardation",
    "At c = 5, severe time delay drives energy and momentum drift.",
  );

  await setPlaying(page, false, paced, 200);
  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
