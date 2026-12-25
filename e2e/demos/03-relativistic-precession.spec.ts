import { expect, test } from "@playwright/test";
import {
  closeSettings,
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
    "One of general relativity's earliest triumphs was explaining Mercury's orbital precession. Let's load the Mercury-Sun preset.",
  mercuryRun:
    "Watch the inner planet sweep past perihelion. Each pass shifts the ellipse forward, and the live readout measures precession per orbit in degrees.",
  alphaZero:
    "The alpha slider bridges Newton and Einstein. Dialing alpha down to zero removes the velocity-dependent correction so the orbit settles back toward a classical ellipse.",
  alphaOne:
    "Now crank alpha all the way to one. The post-Newtonian correction kicks in immediately and rotates the apsides much faster.",
  rosette:
    "For the full spectacle, switch to Rosette Strong GR, where low light speed and full alpha sculpt glowing flower-petal rosettes.",
  closing:
    "With one slider you can watch classical mechanics smoothly deform into relativistic precession. Next, we explore chaos and compact binaries.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "03-relativistic-precession",
    title: "Episode 3 — Einstein Precession & Rosettes",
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

test("Episode 3: Mercury-Sun precession, alpha sweep, and strong GR rosette", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 3",
    title: "Einstein Precession & Rosettes",
    subtitle:
      "Blend smoothly from Newton to general-relativistic precession with the alpha dial.",
    commands: ["Mercury-Sun", "alpha Slider", "Rosette (Strong GR)"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await selectPreset(page, "mercurySun", paced, 350);
    await demoSweepSlider(
      page,
      sliderByLabel(page, "speed (steps/frame)"),
      40,
      paced,
      { steps: 16, durationMs: 600, pauseAfterMs: 150 },
    );
    await closeSettings(page, paced, 150);
  });

  await narrator.speakDuring(page, NARRATION.mercuryRun, async () => {
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 3000, 350);
  });
  expect(await readSimTime(page)).toBeGreaterThan(0);
  await demo.capture(
    page,
    "mercury-sun-precession",
    "Mercury–Sun preset accumulating perihelion precession in real time.",
  );

  await narrator.speakDuring(page, NARRATION.alphaZero, async () => {
    await demoSweepSlider(
      page,
      sliderByLabel(page, "alpha (relativity)"),
      0,
      paced,
      { steps: 18, durationMs: 700, pauseAfterMs: 200 },
    );
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2200, 250);
  });

  await narrator.speakDuring(page, NARRATION.alphaOne, async () => {
    await demoSweepSlider(
      page,
      sliderByLabel(page, "alpha (relativity)"),
      1,
      paced,
      { steps: 18, durationMs: 700, pauseAfterMs: 200 },
    );
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2400, 250);
  });
  await demo.capture(
    page,
    "mercury-alpha-one",
    "Mercury–Sun with alpha = 1.0 showing accelerated apsidal rotation.",
  );

  await narrator.speakDuring(page, NARRATION.rosette, async () => {
    await selectPreset(page, "rosette", paced, 350);
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 3400, 350);
  });
  await demo.capture(
    page,
    "strong-gr-rosette",
    "Rosette (Strong GR) preset tracing a vivid flower-petal relativistic orbit.",
  );

  await setPlaying(page, false, paced, 200);
  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
