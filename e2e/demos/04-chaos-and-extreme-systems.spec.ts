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
    "When masses are asymmetric or closely bound, small parameter tweaks produce dramatic dynamics. Let's start with Chaotic Fly-by.",
  chaoticRun:
    "Two unequal bodies dive toward each other under delayed gravity, whipping through a close encounter and scattering along unpredictable arcs.",
  pulsar:
    "Next, Pulsar Binary models two heavy neutron-star-like masses on an eccentric relativistic orbit with strong mutual precession.",
  blackHoles:
    "Collapsing BH Pair pushes the simulator even harder—two compact 400-mass bodies locked in a tight, high-speed relativistic dance.",
  tuneParams:
    "Every parameter stays live while running. Increasing Mass 1 and gravitational coupling G immediately tightens the well and reshapes the trajectory.",
  closing:
    "From gentle binaries to extreme compact pairs, the same equations reveal rich emergent behavior. Finally, let's master camera framing and custom launches.",
} as const;

let ep: EpisodeContext | undefined;
let rawVideoPath: string | undefined;
let passed = false;

test.beforeAll(async () => {
  ep = await setupEpisode({
    slug: "04-chaos-and-extreme-systems",
    title: "Episode 4 — Chaotic Fly-bys & Compact Binaries",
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

test("Episode 4: Chaotic fly-by, pulsar binary, black hole pair, and live tuning", async ({
  page,
}) => {
  if (!ep) throw new Error("Episode context not initialized");
  const { demo, narrator, appUrl } = ep;
  const paced = narrator.enabled;

  narrator.start();
  await installDemoCursor(page, paced);

  await showIntroSplash(page, narrator, {
    badge: "Episode 4",
    title: "Chaotic Fly-bys & Compact Binaries",
    subtitle:
      "Explore scattering encounters, eccentric pulsar binaries, and live mass and coupling tuning.",
    commands: ["Chaotic Fly-by", "Pulsar Binary", "Collapsing BH Pair"],
  });

  await page.goto(appUrl);
  await waitForAppReady(page);

  await narrator.speakDuring(page, NARRATION.intro, async () => {
    await selectPreset(page, "chaotic", paced, 350);
    await demoSweepSlider(
      page,
      sliderByLabel(page, "speed (steps/frame)"),
      30,
      paced,
      { steps: 14, durationMs: 550, pauseAfterMs: 150 },
    );
    await closeSettings(page, paced, 150);
  });

  await narrator.speakDuring(page, NARRATION.chaoticRun, async () => {
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 2800, 300);
  });
  expect(await readSimTime(page)).toBeGreaterThan(0);
  await demo.capture(
    page,
    "chaotic-flyby",
    "Chaotic Fly-by scattering under asymmetric masses and retarded gravity.",
  );

  await narrator.speakDuring(page, NARRATION.pulsar, async () => {
    await selectPreset(page, "pulsarBinary", paced, 350);
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 2800, 300);
  });
  await demo.capture(
    page,
    "pulsar-binary",
    "Pulsar Binary preset tracing precessing eccentric neutron-star orbits.",
  );

  await narrator.speakDuring(page, NARRATION.blackHoles, async () => {
    await selectPreset(page, "blackHolePair", paced, 350);
    await closeSettings(page, paced, 150);
    await setPlaying(page, true, paced, 200);
    await letOrbitRun(page, paced, 2600, 300);
  });
  await demo.capture(
    page,
    "black-hole-pair",
    "Collapsing BH Pair (c = 9, alpha = 1.0) in a tight relativistic rosette.",
  );

  await narrator.speakDuring(page, NARRATION.tuneParams, async () => {
    await demoSweepSlider(page, sliderByLabel(page, "Mass 1"), 650, paced, {
      steps: 16,
      durationMs: 650,
      pauseAfterMs: 150,
    });
    await demoSweepSlider(
      page,
      sliderByLabel(page, "G (coupling)"),
      1.6,
      paced,
      { steps: 14, durationMs: 600, pauseAfterMs: 150 },
    );
    await closeSettings(page, paced, 150);
    await letOrbitRun(page, paced, 2200, 250);
  });
  await demo.capture(
    page,
    "live-mass-g-tuning",
    "Trajectory immediately tightened after raising Mass 1 and coupling G live.",
  );

  await setPlaying(page, false, paced, 200);
  await narrator.say(page, NARRATION.closing);
  await showOutroSplash(page, narrator);
});
