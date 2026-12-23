import { Simulation } from './simulation.js';
import { Renderer } from './renderer.js';
import { Controls } from './controls.js';
import { presets, presetKeys } from './presets.js';
import { sub, scale, len } from './vector.js';
import { createExperimentConfig } from '../../../js/experiment-config.js';

const canvas = document.getElementById('sim-canvas');
const controlsMount = document.getElementById('controls');
const readouts = document.getElementById('readouts');
const telemetry = document.getElementById('telemetry');

const renderer = new Renderer(canvas);

let currentPreset = 'binary';

function buildSimulation(key) {
  const def = presets[key];
  const sim = new Simulation(def.bodies(), { ...def.params });
  return sim;
}

let simulation = buildSimulation(currentPreset);
let expConfig = null;

// --- control wiring ---
const controls = new Controls(controlsMount, {
  simulation,
  onPreset: (key) => {
    if (expConfig) expConfig.applyPreset(key, { push: true });
    else loadPreset(key);
  },
  onPlayPause: () => togglePlay(),
  onStep: () => {
    simulation.step();
    renderer.render(simulation);
    updateReadouts();
  },
  onReset: () => {
    loadPreset(currentPreset);
    if (expConfig) expConfig.notifyChange();
  },
  onSpeed: (v) => {
    subStepsPerFrame = v;
  },
  onParamChange: () => {
    if (expConfig) expConfig.notifyChange();
  },
  onResetView: () => {
    renderer.resetView();
    renderer.resetLocation(simulation);
    renderer.resetScale(simulation);
    renderer.resetVelocity();
    controls.resetLocks();
    controls.setFollowMode(renderer.followMode);
    renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
  onFollowMode: (mode) => {
    renderer.followMode = mode;
    // Snapping the location avoids a jarring slide when switching targets.
    renderer.resetLocation(simulation);
    if (!playing) renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
  onLock: (which, on) => {
    if (which === 'location') renderer.lockLocation = on;
    else if (which === 'scale') renderer.lockScale = on;
    else if (which === 'velocity') renderer.lockVelocity = on;
    if (expConfig) expConfig.notifyChange();
  },
  onResetCam: (which) => {
    if (which === 'location') renderer.resetLocation(simulation);
    else if (which === 'scale') renderer.resetScale(simulation);
    else if (which === 'velocity') renderer.resetVelocity();
    if (!playing) renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
  onToggleRetarded: (on) => {
    renderer.showRetarded = on;
    if (!playing) renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
  onToggleVectors: (on) => {
    renderer.showVectors = on;
    if (!playing) renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
});

let playing = false;

function startPlay() {
  playing = true;
  controls.setPlaying(true);
}

function stopPlay() {
  playing = false;
  controls.setPlaying(false);
}

function togglePlay() {
  playing = !playing;
  controls.setPlaying(playing);
}

function loadPreset(key) {
  currentPreset = key;
  simulation = buildSimulation(key);
  controls.sim = simulation;
  controls.setPreset(key);
  controls.sync(true);
  playing = false;
  controls.setPlaying(false);
  // Re-enable auto-fit framing whenever a fresh preset loads.
  renderer.followMode = 'fit';
  renderer.lockLocation = false;
  renderer.lockScale = false;
  renderer.lockVelocity = false;
  renderer.resetVelocity();
  controls.resetLocks();
  controls.setFollowMode('fit');
  renderer.render(simulation);
  updateReadouts();
}

// --- footer actions: Reset Defaults ---
const resetDefaultsBtn = document.getElementById('btn-reset-defaults');
if (resetDefaultsBtn) {
  resetDefaultsBtn.addEventListener('click', () => {
    if (expConfig) expConfig.resetDefaults({ push: true });
  });
}

// --- interactivity: click to place + drag to set velocity, pan, pinch-zoom ---
let dragging = null;
let panning = null;
const activePointers = new Map();
let pinchStartDist = null;
let pinchStartScale = null;

function pointerLocal(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function pinchDistance() {
  const pts = [...activePointers.values()];
  if (pts.length < 2) return 0;
  return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
}

canvas.addEventListener('pointerdown', (e) => {
  const screen = pointerLocal(e);
  activePointers.set(e.pointerId, screen);
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }

  if (activePointers.size === 2) {
    // Transition into two-finger pinch-to-zoom.
    dragging = null;
    panning = null;
    canvas.classList.remove('is-panning');
    pinchStartDist = pinchDistance();
    pinchStartScale = renderer.scaleFactor;
    if (renderer.followMode === 'fit') {
      renderer.followMode = 'free';
      controls.setFollowMode('free');
    }
    return;
  }

  const world = renderer.toWorld(screen);
  // find nearest body within grab radius
  let nearest = null;
  let nd = Infinity;
  for (const b of simulation.bodies) {
    const d = len(sub(b.position, world));
    if (d < nd) {
      nd = d;
      nearest = b;
    }
  }
  if (nearest && nd < Math.max(20, nearest.radius * 2)) {
    dragging = { body: nearest, start: world };
  } else {
    // Empty space: start a manual pan. This switches to free follow mode.
    renderer.followMode = 'free';
    controls.setFollowMode('free');
    panning = {
      startScreen: screen,
      startOffset: { x: renderer.offset.x, y: renderer.offset.y },
    };
    canvas.classList.add('is-panning');
  }
});

canvas.addEventListener('pointermove', (e) => {
  const screen = pointerLocal(e);
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, screen);
  }

  if (activePointers.size === 2 && pinchStartDist && pinchStartDist > 0) {
    const dist = pinchDistance();
    if (dist > 0) {
      renderer.scaleFactor = Math.max(0.05, Math.min(50, pinchStartScale * (dist / pinchStartDist)));
      if (!playing) renderer.render(simulation);
    }
    return;
  }

  if (panning) {
    renderer.offset.x = panning.startOffset.x + (screen.x - panning.startScreen.x);
    renderer.offset.y = panning.startOffset.y + (screen.y - panning.startScreen.y);
    if (!playing) renderer.render(simulation);
    return;
  }
  if (!dragging) return;
  const world = renderer.toWorld(screen);
  // live preview velocity vector
  dragging.body.velocity = scale(sub(world, dragging.body.position), 0.04);
  if (!playing) renderer.render(simulation);
});

function endPointer(e) {
  const hadCamChange = Boolean(panning) || pinchStartDist !== null;
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) {
    pinchStartDist = null;
    pinchStartScale = null;
  }
  if (dragging) {
    simulation.reset(); // reseed history with new state
    controls.sync();
  }
  dragging = null;
  panning = null;
  canvas.classList.remove('is-panning');
  if (hadCamChange && activePointers.size === 0 && expConfig) {
    expConfig.notifyChange();
  }
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// --- zoom ---
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    // Manual zoom switches to free follow (no auto-fit) but keeps tracking
    // mode if a body/com is being followed.
    if (renderer.followMode === 'fit') {
      renderer.followMode = 'free';
      controls.setFollowMode('free');
    }
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    renderer.scaleFactor *= factor;
    if (!playing) renderer.render(simulation);
    if (expConfig) expConfig.notifyChange();
  },
  { passive: false }
);

// --- readouts ---
function updateReadouts() {
  const E = simulation.totalEnergy();
  const p = simulation.totalMomentum();
  const L = simulation.angularMomentum();
  const precDeg = (simulation.precessionPerOrbit * 180) / Math.PI;
  const totDeg = (simulation.totalPrecession * 180) / Math.PI;
  if (telemetry) {
    telemetry.textContent = `t = ${simulation.t.toFixed(1)} · E = ${E.toFixed(2)}`;
  }
  if (readouts) {
    readouts.innerHTML = `
      <div>t = <span>${simulation.t.toFixed(2)}</span></div>
      <div>Energy = <span>${E.toFixed(3)}</span></div>
      <div>|p| = <span>${len(p).toFixed(3)}</span></div>
      <div>L = <span>${L.toFixed(3)}</span></div>
      <div>precession/orbit = <span>${precDeg.toFixed(2)}&deg;</span></div>
      <div>total precession = <span>${totDeg.toFixed(2)}&deg;</span></div>
      <div>integrator = <span>${simulation.integrator}</span></div>
    `;
  }
}

// --- animation loop ---
let acc = 0;
let subStepsPerFrame = 8;
function loop() {
  if (playing) {
    // run several sub-steps per frame for smoothness/speed
    for (let i = 0; i < subStepsPerFrame; i++) simulation.step();
    renderer.render(simulation);
    if (++acc % 6 === 0) updateReadouts();
  } else {
    // Keep the camera (and starfield twinkle) alive while paused.
    renderer.render(simulation);
  }
  requestAnimationFrame(loop);
}

// keyboard: Space toggles play/pause, '.' steps one physics tick
// ('S' and ',' are handled by Math/js/experiment-ui.js to toggle Settings)
function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

window.addEventListener('keydown', (e) => {
  if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === '.') {
    e.preventDefault();
    simulation.step();
    renderer.render(simulation);
    updateReadouts();
  }
});

// --- config-centric schema, presets & URL/favorites lifecycle ---
const CONFIG_SCHEMA = {
  preset: {
    type: 'enum',
    options: presetKeys,
    default: 'binary',
    structural: true,
  },
  mass1: { type: 'float', min: 1, max: 1000, precision: 2, default: 100, urlKey: 'm1' },
  mass2: { type: 'float', min: 1, max: 1000, precision: 2, default: 100, urlKey: 'm2' },
  G: { type: 'float', min: 0.05, max: 10, precision: 3, default: 1 },
  c: { type: 'float', min: 4, max: 1000, precision: 2, default: 1000 },
  alpha: { type: 'float', min: 0, max: 1, precision: 3, default: 0, urlKey: 'a' },
  dt: { type: 'float', min: 0.001, max: 0.05, precision: 4, default: 0.01 },
  epsilon: { type: 'float', min: 0.1, max: 20, precision: 2, default: 2, urlKey: 'eps' },
  speed: { type: 'int', min: 1, max: 60, default: 8, urlKey: 'spd' },
  retarded: { type: 'bool', default: true, urlKey: 'ret' },
  vectors: { type: 'bool', default: true, urlKey: 'vec' },
  follow: {
    type: 'enum',
    options: ['fit', 'free', 'a', 'b', 'com'],
    default: 'fit',
  },
  lockLocation: { type: 'bool', default: false, urlKey: 'lloc' },
  lockScale: { type: 'bool', default: false, urlKey: 'lscl' },
  lockVelocity: { type: 'bool', default: false, urlKey: 'lvel' },
  camera: {
    type: 'json',
    category: 'camera',
    default: { scale: 1, ox: 0, oy: 0 },
  },
};

const CONFIG_PRESETS = Object.fromEntries(
  presetKeys.map((key) => {
    const def = presets[key];
    const bodies = def.bodies();
    return [
      key,
      {
        label: def.label,
        params: {
          preset: key,
          mass1: bodies[0].mass,
          mass2: bodies[1].mass,
          ...def.params,
        },
      },
    ];
  })
);

function readConfigState() {
  return {
    preset: currentPreset,
    mass1: simulation.bodies[0].mass,
    mass2: simulation.bodies[1].mass,
    G: simulation.params.G,
    c: simulation.params.c,
    alpha: simulation.params.alpha,
    dt: simulation.params.dt,
    epsilon: simulation.params.epsilon,
    speed: subStepsPerFrame,
    retarded: renderer.showRetarded,
    vectors: renderer.showVectors,
    follow: renderer.followMode,
    lockLocation: renderer.lockLocation,
    lockScale: renderer.lockScale,
    lockVelocity: renderer.lockVelocity,
    camera: {
      scale: Math.round(renderer.scaleFactor * 1000) / 1000,
      ox: Math.round(renderer.offset.x * 10) / 10,
      oy: Math.round(renderer.offset.y * 10) / 10,
    },
  };
}

function applyConfigState(s, { structural, preset }) {
  const targetPreset = preset && presets[preset] ? preset : s.preset && presets[s.preset] ? s.preset : 'binary';
  if (structural || targetPreset !== currentPreset) {
    loadPreset(targetPreset);
  }

  simulation.bodies[0].mass = s.mass1;
  simulation.bodies[1].mass = s.mass2;
  simulation.setParams({
    G: s.G,
    c: s.c,
    alpha: s.alpha,
    dt: s.dt,
    epsilon: s.epsilon,
  });

  subStepsPerFrame = s.speed;
  controls.speed = s.speed;

  renderer.showRetarded = Boolean(s.retarded);
  renderer.showVectors = Boolean(s.vectors);
  controls.setRetarded(renderer.showRetarded);
  controls.setVectors(renderer.showVectors);

  renderer.followMode = s.follow;
  renderer.lockLocation = Boolean(s.lockLocation);
  renderer.lockScale = Boolean(s.lockScale);
  renderer.lockVelocity = Boolean(s.lockVelocity);
  controls.setFollowMode(renderer.followMode);
  controls.setLock('location', renderer.lockLocation);
  controls.setLock('scale', renderer.lockScale);
  controls.setLock('velocity', renderer.lockVelocity);

  if (s.camera && typeof s.camera === 'object') {
    const isDefaultCam =
      s.camera.scale === 1 && s.camera.ox === 0 && s.camera.oy === 0;
    if (!isDefaultCam) {
      if (Number.isFinite(s.camera.scale)) {
        renderer.scaleFactor = Math.max(0.05, Math.min(50, s.camera.scale));
      }
      if (Number.isFinite(s.camera.ox)) renderer.offset.x = s.camera.ox;
      if (Number.isFinite(s.camera.oy)) renderer.offset.y = s.camera.oy;
    }
  }

  controls.sync(false);
  renderer.render(simulation);
  updateReadouts();
}

expConfig = createExperimentConfig({
  slug: 'gravity',
  version: 1,
  schema: CONFIG_SCHEMA,
  presets: CONFIG_PRESETS,
  getState: readConfigState,
  applyState: applyConfigState,
  isRunning: () => playing,
  onVisibilityPause: () => stopPlay(),
  onVisibilityResume: () => startPlay(),
  onLaunchFlags: ({ autoplay, warmup }) => {
    if (warmup > 0) {
      const steps = Math.min(warmup, 10000);
      for (let i = 0; i < steps; i++) simulation.step();
      renderer.render(simulation);
      updateReadouts();
    }
    if (autoplay === true) {
      startPlay();
    } else if (autoplay === false) {
      stopPlay();
    }
  },
});

renderer.render(simulation);
updateReadouts();
requestAnimationFrame(loop);
