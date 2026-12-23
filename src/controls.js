import { presets, presetKeys } from './presets.js';

const SLIDERS = [
  {
    key: 'mass1',
    label: 'Mass 1',
    min: 1,
    max: 1000,
    step: 1,
    group: 'physics',
    tip: 'Gravitational mass of Body A.',
  },
  {
    key: 'mass2',
    label: 'Mass 2',
    min: 1,
    max: 1000,
    step: 1,
    group: 'physics',
    tip: 'Gravitational mass of Body B.',
  },
  {
    key: 'c',
    label: 'c (light speed)',
    min: 4,
    max: 1000,
    step: 1,
    group: 'physics',
    tip: 'Finite propagation speed of gravity. Lower c increases retarded delay.',
  },
  {
    key: 'alpha',
    label: 'alpha (relativity)',
    min: 0,
    max: 1,
    step: 0.01,
    group: 'physics',
    tip: 'Post-Newtonian relativistic precession coupling (0 = Newtonian, 1 = full GR-like).',
  },
  {
    key: 'G',
    label: 'G (coupling)',
    min: 0.05,
    max: 10,
    step: 0.05,
    group: 'physics',
    tip: 'Gravitational coupling constant G.',
  },
  {
    key: 'dt',
    label: 'dt (step)',
    min: 0.001,
    max: 0.05,
    step: 0.001,
    group: 'integrator',
    tip: 'Physics integration timestep per sub-step.',
  },
  {
    key: 'epsilon',
    label: 'softening eps',
    min: 0.1,
    max: 20,
    step: 0.1,
    group: 'integrator',
    tip: 'Plummer softening length ε to prevent singular forces at close encounters.',
  },
  {
    key: 'speed',
    label: 'speed (steps/frame)',
    min: 1,
    max: 60,
    step: 1,
    group: 'integrator',
    tip: 'Number of physics sub-steps executed per animation frame.',
  },
];

export class Controls {
  constructor(mount, handlers) {
    this.mount = mount;
    this.sim = handlers.simulation;
    this.handlers = handlers;
    this.inputs = {};
    this.lockInputs = {};
    this.speed = 8;
    this._build();
  }

  _build() {
    const presetsMount = this.mount.querySelector('#mount-presets') || this.mount;
    const physicsMount = this.mount.querySelector('#mount-physics') || this.mount;
    const integratorMount = this.mount.querySelector('#mount-integrator') || this.mount;
    const followMount = this.mount.querySelector('#mount-follow') || this.mount;
    const locksMount = this.mount.querySelector('#mount-locks') || this.mount;
    const overlaysMount = this.mount.querySelector('#mount-overlays') || this.mount;

    // --- Preset selector ---
    const presetField = document.createElement('label');
    presetField.className = 'exp-field control-row';
    presetField.innerHTML = `<span class="exp-field-label" data-tip="Load a curated two-body orbital configuration.">Preset</span>`;
    const select = document.createElement('select');
    select.className = 'exp-select preset-select';
    select.id = 'preset-select';
    presetKeys.forEach((k) => {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = presets[k].label;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => this.handlers.onPreset(select.value));
    this.presetSelect = select;
    presetField.appendChild(select);
    presetsMount.appendChild(presetField);

    // --- Follow mode & Reset View ---
    const followRow = document.createElement('label');
    followRow.className = 'exp-field control-row';
    followRow.innerHTML = `
      <span class="exp-field-label" data-tip="Camera tracking target or automatic framing mode.">Follow</span>
      <select class="exp-select follow-select" id="follow-select">
        <option value="fit">Free fit (auto-zoom)</option>
        <option value="free">Free (manual)</option>
        <option value="a">Body A</option>
        <option value="b">Body B</option>
        <option value="com">Center of mass</option>
      </select>
    `;
    const followSelect = followRow.querySelector('.follow-select');
    followSelect.addEventListener('change', () => {
      if (this.handlers.onFollowMode) this.handlers.onFollowMode(followSelect.value);
    });
    this.followSelect = followSelect;
    followMount.appendChild(followRow);

    const resetViewBtn = document.createElement('button');
    resetViewBtn.className = 'exp-btn';
    resetViewBtn.type = 'button';
    resetViewBtn.dataset.act = 'resetview';
    resetViewBtn.textContent = '⌖ Reset View';
    followMount.appendChild(resetViewBtn);

    // --- Lock + reset rows for location / scale / velocity ---
    const lockDefs = [
      { key: 'location', label: 'Location', tip: 'Lock automatic camera pan/centering.' },
      { key: 'scale', label: 'Scale', tip: 'Lock automatic camera zoom level.' },
      { key: 'velocity', label: 'Velocity', tip: 'Lock velocity-compensation frame tracking.' },
    ];
    lockDefs.forEach((d) => {
      const row = document.createElement('div');
      row.className = 'exp-field control-row';
      row.innerHTML = `
        <div class="lock-row">
          <span class="lock-name exp-field-label" data-tip="${d.tip}">${d.label}</span>
          <label class="lock-toggle">
            <input type="checkbox" data-lock="${d.key}" />
            <span>lock</span>
          </label>
          <button class="exp-btn" type="button" data-resetcam="${d.key}">reset</button>
        </div>
      `;
      const cb = row.querySelector(`[data-lock="${d.key}"]`);
      cb.addEventListener('change', () => {
        if (this.handlers.onLock) this.handlers.onLock(d.key, cb.checked);
      });
      this.lockInputs[d.key] = cb;
      const btn = row.querySelector(`[data-resetcam="${d.key}"]`);
      btn.addEventListener('click', () => {
        if (this.handlers.onResetCam) this.handlers.onResetCam(d.key);
      });
      locksMount.appendChild(row);
    });

    // --- Physics & Integrator sliders ---
    SLIDERS.forEach((cfg) => {
      const targetMount = cfg.group === 'integrator' ? integratorMount : physicsMount;
      const row = document.createElement('label');
      row.className = 'exp-field exp-slider-row control-row';
      row.innerHTML = `
        <span class="exp-field-label" data-tip="${cfg.tip}">${cfg.label}</span>
        <input id="param-${cfg.key}" type="range" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" />
        <output class="exp-value val" for="param-${cfg.key}"></output>
      `;
      const input = row.querySelector('input');
      const val = row.querySelector('.val');
      input.addEventListener('input', () => {
        val.textContent = input.value;
        this._applySlider(cfg.key, parseFloat(input.value));
      });
      this.inputs[cfg.key] = { input, val };
      targetMount.appendChild(row);
    });

    // --- Wire transport & action buttons (HUD + Camera tab) ---
    const wireAct = (act, fn) => {
      document.querySelectorAll(`[data-act="${act}"]`).forEach((btn) => {
        btn.addEventListener('click', fn);
      });
    };
    wireAct('playpause', () => this.handlers.onPlayPause());
    wireAct('step', () => this.handlers.onStep());
    wireAct('reset', () => this.handlers.onReset());
    wireAct('resetview', () => {
      if (this.handlers.onResetView) this.handlers.onResetView();
    });
    this.playBtns = [...document.querySelectorAll('[data-act="playpause"]')];
    this.playBtn = this.playBtns[0] || null;

    // --- Visual overlay toggles ---
    const retRow = document.createElement('label');
    retRow.className = 'exp-field exp-toggle control-row';
    retRow.innerHTML = `
      <span class="exp-field-label" data-tip="Draw light-cone ghost positions and retarded gravitational force directions.">
        Retarded force vectors
      </span>
      <input type="checkbox" data-toggle="retarded" checked />
    `;
    const retToggle = retRow.querySelector('[data-toggle="retarded"]');
    retToggle.addEventListener('change', () => {
      if (this.handlers.onToggleRetarded) this.handlers.onToggleRetarded(retToggle.checked);
    });
    this.retToggle = retToggle;
    overlaysMount.appendChild(retRow);

    const vecRow = document.createElement('label');
    vecRow.className = 'exp-field exp-toggle control-row';
    vecRow.innerHTML = `
      <span class="exp-field-label" data-tip="Draw instantaneous velocity (cyan) and acceleration (orange) arrows.">
        Velocity &amp; accel vectors
      </span>
      <input type="checkbox" data-toggle="vectors" checked />
    `;
    const vecToggle = vecRow.querySelector('[data-toggle="vectors"]');
    vecToggle.addEventListener('change', () => {
      if (this.handlers.onToggleVectors) this.handlers.onToggleVectors(vecToggle.checked);
    });
    this.vecToggle = vecToggle;
    overlaysMount.appendChild(vecRow);

    this.sync(true);
  }

  _applySlider(key, value) {
    const sim = this.sim;
    if (key === 'mass1') sim.bodies[0].mass = value;
    else if (key === 'mass2') sim.bodies[1].mass = value;
    else if (key === 'speed') {
      this.speed = value;
      if (this.handlers.onSpeed) this.handlers.onSpeed(value);
    } else sim.setParams({ [key]: value });
    if (this.handlers.onParamChange) this.handlers.onParamChange(key, value);
  }

  setPlaying(playing) {
    for (const btn of this.playBtns) {
      if (btn.id === 'btn-play') {
        btn.innerHTML = playing
          ? '⏸ <span class="exp-hide-mobile">Pause</span>'
          : '▶ <span class="exp-hide-mobile">Play</span>';
      } else {
        btn.textContent = playing ? 'Pause' : 'Play';
      }
    }
  }

  setPreset(key) {
    if (this.presetSelect) this.presetSelect.value = key;
  }

  setFollowMode(mode) {
    if (this.followSelect) this.followSelect.value = mode;
  }

  setLock(which, on) {
    if (this.lockInputs[which]) this.lockInputs[which].checked = Boolean(on);
  }

  setRetarded(on) {
    if (this.retToggle) this.retToggle.checked = Boolean(on);
  }

  setVectors(on) {
    if (this.vecToggle) this.vecToggle.checked = Boolean(on);
  }

  resetLocks() {
    for (const cb of Object.values(this.lockInputs)) {
      cb.checked = false;
    }
  }

  // Refresh slider values from simulation state (and optionally record defaults for dblclick reset).
  sync(updateDefaults = false) {
    const sim = this.sim;
    const map = {
      mass1: sim.bodies[0].mass,
      mass2: sim.bodies[1].mass,
      c: sim.params.c,
      alpha: sim.params.alpha,
      G: sim.params.G,
      dt: sim.params.dt,
      epsilon: sim.params.epsilon,
      speed: this.speed,
    };
    for (const [key, v] of Object.entries(map)) {
      const entry = this.inputs[key];
      if (!entry) continue;
      entry.input.value = v;
      if (updateDefaults) {
        entry.input.dataset.default = String(key === 'speed' ? 8 : v);
      }
      entry.val.textContent = String(v);
    }
  }
}
