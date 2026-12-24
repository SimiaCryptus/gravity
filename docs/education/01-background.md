# Background & Learning Guide — Relativistic 2-Body Gravity

> **Prerequisites:** Basic familiarity with vectors (arrows with direction and speed) and the idea of an orbit. Every relativistic and numerical concept is introduced inline, and specialized terms link to the [Mathematical Glossary](../../../../glossary/index.html).

---

## 1. Intuition: What Happens When Gravity Takes Time to Travel?

In Isaac Newton's classical picture of gravity, two stars pull on each other **instantaneously** across empty space. At every moment, Body A feels a pull aimed directly at where Body B *is right now*, and Body B feels an equal and opposite pull aimed at where Body A *is right now*. Because those two forces are always perfectly aligned and opposite (Newton's third law), energy, linear momentum, and angular momentum are conserved, and bound two-body orbits trace **perfect, closed ellipses** forever.

**The core twist of this simulator:** Nothing in the universe—not even gravity—travels faster than a finite speed $c$. Imagine two ice skaters throwing heavy medicine balls to each other while circling a rink. Because a thrown ball takes time to cross the rink, each skater aims at—and responds to—where their partner *was a moment ago*, not where they are right now.

In physics, that time-delayed location is called the **retarded position** (from the Latin *retardare*, to delay). When you lower the speed of light $c$ in this lab, two dramatic things happen that textbook Newtonian orbit demos hide:

1. **Broken action–reaction (retarded torque):** Body A is pulled toward Body B's *past* position, which trails behind Body B's current position. That slight backward aim creates a subtle forward-or-sideways twist—a non-conservative **retarded torque**—so the forces no longer cancel along the line joining the two bodies. Orbits can slowly gain energy, spiral, or drift across space.
2. **Relativistic perihelion precession ($\alpha$):** Einstein's General Relativity adds velocity- and depth-dependent corrections to gravity (the post-Newtonian regime). Instead of closing neatly after one lap, the closest approach (**perihelion**) shifts forward on every orbit, weaving a glowing flower-petal **rosette**—the exaggerated cousin of Mercury's famous 43 arcseconds-per-century precession around the Sun.

*(Honest note: in full General Relativity, velocity-dependent gravitomagnetic terms cancel the first-order aberration of retarded gravity, leaving only tiny gravitational-wave energy loss at fifth order in $v/c$. This lab intentionally lets you dial finite speed $c$ and relativistic precession $\alpha$ independently so you can see both mechanisms clearly.)*

---

## 2. Gentle Math Behind the Motion

You do not need the full equations to enjoy the simulator, but three short formulas explain every knob in the Settings panel (see [docs/algorithm-and-math.md](../algorithm-and-math.md) for the complete derivation and code mapping):

1. **The light-cone delay equation:** Body A observes Body B at the past time $t_{\mathrm{ret}}$ when a signal traveling at speed $c$ had to leave Body B to reach Body A at time $t$:

   $$
   t_{\mathrm{ret}} = t - \frac{\|\mathbf{r}_B(t_{\mathrm{ret}}) - \mathbf{r}_A(t)\|}{c}
   $$

   When $c$ is huge (e.g., `1000`), $t_{\mathrm{ret}} \approx t$ and gravity is nearly instantaneous. When $c$ is small (e.g., `8`–`24`), the delay becomes visible right on the canvas.

2. **Plummer-softened Newtonian pull:** Using the retarded displacement $\mathbf{d} = \mathbf{r}_B(t_{\mathrm{ret}}) - \mathbf{r}_A(t)$ and softening length $\varepsilon$:

   $$
   \mathbf{a}_{\mathrm{N}} = \frac{G m_B}{\bigl(\|\mathbf{d}\|^2 + \varepsilon^2\bigr)^{3/2}}\,\mathbf{d}
   $$

   The softening $\varepsilon$ prevents infinite forces during ultra-close flybys.

3. **Tunable relativistic precession ($\alpha$):** When $\alpha > 0$, the simulator blends in a post-Newtonian $O(v^2/c^2)$ correction proportional to $\alpha$ plus a gentle Lorentz-factor ($\gamma = 1/\sqrt{1 - v^2/c^2}$) boost. Turning $\alpha$ from `0` to `1` smoothly transitions from pure delayed Newtonian gravity to strong rosette precession.

For background on terms like *perihelion*, *eccentricity*, *angular momentum*, *Runge–Kutta*, and *chaos*, browse the [Mathematical Glossary](../../../../glossary/index.html).

---

## 3. Visual Vocabulary ("What Am I Looking At?")

Every glowing line and arrow on the canvas corresponds to a specific physical quantity (`src/renderer.js`):

| Visual Element | Meaning | What Changes to Watch For |
| --- | --- | --- |
| **Glowing orbs (Body A & Body B)** | The two gravitating masses; radius reflects the preset's visual size | Tight approaches accelerate both bodies dramatically |
| **Fading colored trails** | Recent trajectory history (up to 4,096 recorded samples per body) | Closed loops = Newtonian; rotating petals = precession; widening spirals = retarded torque |
| **Cyan arrow** (`Velocity & accel vectors`) | Instantaneous velocity vector $\mathbf{v}$ (scaled $20\times$) | Lengthens near perihelion (closest approach) and shrinks near aphelion |
| **Orange arrow** (`Velocity & accel vectors`) | Instantaneous acceleration vector $\mathbf{a}$ (scaled $60\times$) | Spikes sharply during close passes; tilts off-axis when $c$ is low or $\alpha$ is high |
| **Gold ring ("ghost")** (`Retarded force vectors`) | Where the *other* body was at $t_{\mathrm{ret}}$—the light-cone image currently felt | Sits right on top of the partner at high $c$, lags visibly behind along the trail at low $c$ |
| **Dashed gold tether** (`Retarded force vectors`) | Connects a body's *current* position to its *retarded* ghost position | Longer tether = larger light-travel delay $r/c$ |
| **Violet arrow** (`Retarded force vectors`) | Retarded line-of-sight direction pointing from the observer toward its partner's gold ghost | Notice the angle gap between this arrow and the partner's *current* location! |
| **Top HUD (`t = ... · E = ...`)** | Elapsed simulation time $t$ and instantaneous Newtonian mechanical energy $E$ | Steady $E$ confirms Newtonian conservation; drifting $E$ reveals retarded/relativistic work |
| **Telemetry readouts ($\|\mathbf{p}\|$, `L`, `precession/orbit`)** | Linear momentum magnitude, angular momentum, and measured perihelion shift per orbit | Zero precession and flat $\|\mathbf{p}\|$, `L` in Newtonian mode; growing drift when $c$ drops |

---

## 4. Control Panel Decoder

Open the settings drawer with **`S`** (or **`,`**) or the **`⚙ Settings`** button. Double-click any slider to snap it back to the active preset's default.

### Tab 1: `Simulation`

- **`Orbital Presets` → `Preset`**: Choose from 15 curated two-body systems—from `Stable Binary` and `Circular Barycentric` to `Pure Retardation`, `☉ Mercury–Sun`, `Rosette (Strong GR)`, and `⬤ Collapsing BH Pair`.
- **`★ Favorites`**: Bookmark and reload your own custom parameter sets.
- **`Physics & Bodies`**:
  - **`Mass 1` / `Mass 2`** (`1`–`1000`): Gravitational mass of Body A / Body B. Push one high and one low for a star–planet system; keep them equal for a symmetric binary dance.
  - **`c (light speed)`** (`4`–`1000`): Propagation speed of gravity. **High (`1000`)** = nearly instantaneous Newtonian gravity; **Low (`8`–`24`)** = huge light-cone lag, visible gold ghosts, and strong retarded torques.
  - **`alpha (relativity)`** (`0`–`1`): Strength of the post-Newtonian correction. **Low (`0`)** = pure Newtonian/retarded pull; **High (`0.6`–`1.0`)** = rapid rosette perihelion precession.
  - **`G (coupling)`** (`0.05`–`10`): Overall gravity multiplier. Raising `G` pulls orbits tighter and faster; lowering `G` lets bodies fling apart into hyperbolic escape.
- **`Integrator & Speed`**:
  - **`dt (step)`** (`0.001`–`0.05`): Physics timestep per sub-step. **Smaller** = higher accuracy during tight close passes; **Larger** = faster evolution but risk of numerical drift or slingshot errors.
  - **`softening eps`** (`0.1`–`20`): Plummer softening length $\varepsilon$. **Smaller** = sharper, more violent close encounters; **Larger** = smoother, gentler gravity wells.
  - **`speed (steps/frame)`** (`1`–`60`): How many physics steps run per animation frame. Turn **low (`1`–`4`)** for slow-motion inspection of vectors; turn **high (`20`–`60`)** to watch long-term rosette patterns build quickly.

### Tab 2: `Camera`

- **`Follow & Framing`**:
  - **`Follow`**: `Free fit (auto-zoom)` keeps both bodies framed automatically; `Free (manual)` lets you pan/zoom freely; `Body A`, `Body B`, and `Center of mass` lock the camera onto a chosen reference frame.
  - **`⌖ Reset View`**: Restores `Free fit (auto-zoom)` and clears all camera locks.
- **`Camera Locks`**: Independent `lock` checkboxes and `reset` buttons for **`Location`** (pan/centering), **`Scale`** (zoom), and **`Velocity`** (velocity-compensation damping). Useful when you want to freeze zoom while still tracking the center of mass.

### Tab 3: `Visuals`

- **`Force & Vector Overlays`**:
  - **`Retarded force vectors`**: Toggles the gold ghost rings, dashed delay tethers, and violet retarded line-of-sight arrows.
  - **`Velocity & accel vectors`**: Toggles the cyan velocity and orange acceleration arrows.
- **`Color Theme`**: Switches the UI and surface theme palette.

### Tab 4: `Telemetry`

- **`Live Readouts`**: Displays `t`, `Energy`, `|p|`, `L`, `precession/orbit` (degrees), `total precession` (degrees), and `integrator` (`rk4`).

### Tab 5: `About`

- **`Overview`**, **`Controls & Shortcuts`** (including **drag body to launch**, **drag space to pan**, **`Space`** play/pause, **`.`** single-step), and **`Further Reading`** links.

---

## 5. Guided Hands-On Browser Labs (Predict → Observe → Explain)

### Lab 1: The Newtonian Sanctuary (Baseline Conservation)

- **Setup:** Open **`Simulation → Orbital Presets`** and select **`Circular Barycentric`** (`c = 1000`, `alpha = 0`). Open **`Telemetry → Live Readouts`** (dock the panel with `◧` if on desktop). Press **`Space`** to play for ~10 seconds.
- **Predict:** Will the orbit trace a single repeating ring, or will it drift? What should happen to `Energy`, `|p|`, and `L`?
- **Observe:** Both bodies trace a clean, closed circle. `Energy`, `|p|`, and `L` remain rock-steady, and the gold retarded rings sit directly on top of each body.
- **Explain:** At $c = 1000$ and $\alpha = 0$, the light-travel delay $r/c \approx 0.2$ is tiny compared to the orbital period, and there are no velocity-dependent terms. The system closely obeys Newtonian conservation laws.

### Lab 2: Seeing the Light Cone (Pure Retardation)

- **Setup:** Select **`Pure Retardation`** (`c = 8`, `alpha = 0`). Ensure **`Visuals → Retarded force vectors`** is checked. Lower **`Integrator & Speed → speed (steps/frame)`** to `3` so you can watch closely, then press **`Space`**.
- **Predict:** Where will the gold ghost ring appear relative to each moving body? Since $\alpha = 0$, will `Energy` and `L` still be conserved?
- **Observe:** Each gold ghost lags noticeably behind its body along the trail, connected by a dashed gold tether. The violet force arrow aims *behind* the partner's current position. Over several revolutions, `Energy` and `L` climb and the orbit spirals outward.
- **Explain:** Because gravity propagates at $c = 8$, the force vector no longer passes through the instantaneous center of mass. The tangential component of the delayed pull does positive work (a non-conservative retarded torque), breaking Newton's third law and pumping energy into the binary.

### Lab 3: Mercury's Rosette (Dialing Up Relativistic Precession)

- **Setup:** Select **`☉ Mercury–Sun`** (`c = 40`, `alpha = 0.5`), switch **`Camera → Follow`** to **`Body A`** (the heavy yellow star), and raise **`speed (steps/frame)`** to `16`. Press **`Space`** and watch for 4–5 orbits. Then switch to **`Rosette (Strong GR)`** (`c = 12`, `alpha = 1.0`).
- **Predict:** As you increase $\alpha$ and decrease $c$, will the ellipse stay fixed in orientation or rotate? What will `precession/orbit` report?
- **Observe:** Each closest pass (perihelion) advances in angle, painting a multi-lobed rosette. In **`Telemetry → Live Readouts`**, `precession/orbit` settles to a positive angle per orbit and `total precession` climbs steadily.
- **Explain:** The $\alpha$-weighted $O(v^2/c^2)$ correction strengthens gravity slightly more at small $r$ and high $v$ (perihelion) than an exact $1/r^2$ force. Any central force steeper than $1/r^2$ causes the radial oscillation period to fall behind the angular period, advancing the perihelion on every lap.

### Lab 4: Frame of Reference (Barycenter vs. Body-Locked Views)

- **Setup:** Select **`Precessing Orbit`** (`m1 = 400`, `m2 = 20`, `c = 24`, `alpha = 0.6`). Press **`Space`**. While running, cycle **`Camera → Follow`** between **`Free fit (auto-zoom)`**, **`Center of mass`**, **`Body A`**, and **`Body B`**.
- **Predict:** How does the *same* physical trajectory look when viewed from the light satellite (`Body B`) versus the heavy primary (`Body A`)?
- **Observe:** In `Center of mass` and `Body A`, the light body sweeps a clear precessing ellipse while the star wobbles slightly. In `Body B`, the heavy star appears to swing around the satellite in sweeping arcs, and the background starfield pans rapidly past.
- **Explain:** Orbital geometry depends on your reference frame, even though the underlying physics and telemetry (`Energy`, `L`, `precession/orbit`) are invariant under camera changes.

### Lab 5: Slingshot Launch & Sensitivity to Initial Conditions

- **Setup:** Select **`Chaotic Fly-by`** and leave it **paused**. Grab one of the bodies directly on the canvas and drag outward to set a new initial velocity vector (the cyan arrow previews your launch), then release and press **`Space`**. Try a slightly different drag angle on a second attempt, or lower **`softening eps`** from `1.5` to `0.5` and observe close passes.
- **Predict:** How much does a small tweak to the launch vector change whether the bodies capture into a bound binary or fling apart on a hyperbolic escape?
- **Observe:** Near the capture/escape boundary ($E \approx 0$), tiny changes in initial velocity produce dramatically different fates—either a violent slingshot ejection or a tightly precessing bound pair.
- **Explain:** When mechanical energy sits near zero, retarded torques during a close encounter can tip a barely-bound pair into escape (or vice versa), illustrating sensitive dependence on initial conditions in non-conservative orbital dynamics.
