# Relativistic 2-Body Gravity Simulator

An interactive two-body orbital laboratory where gravity propagates at a finite speed $c$ and blends smoothly from classical Newtonian ellipses into post-Newtonian rosette precession and retarded-torque instabilities.

---

## What You're Seeing (Quick Visual Guide)

- **Glowing orbs & fading trails:** Two gravitating bodies and up to 4,096 samples of their recent orbital history—closed loops signal Newtonian conservation, rotating petals signal relativistic precession, and widening spirals signal retarded-gravity work.
- **Cyan & orange arrows (`Velocity & accel vectors`):** Instantaneous velocity $\mathbf{v}$ (cyan) and acceleration $\mathbf{a}$ (orange) on each body; toggleable under **Visuals**.
- **Gold "ghost" rings, dashed tethers & violet arrows (`Retarded force vectors`):** Each gold ring marks where a body *was* at the retarded time $t_{\mathrm{ret}}$ when its gravitational signal left; the dashed gold line measures the light-cone lag, and the violet arrow shows the actual delayed line of sight.
- **Live HUD & Telemetry:** The top bar tracks time $t$ and Newtonian energy $E$; **Settings → Telemetry** adds total momentum $|\mathbf{p}|$, angular momentum $L$, and live perihelion precession per orbit.

---

## Try These First (3 Signature Recipes)

Open **Settings** (`S` or `,`) → **Simulation → Orbital Presets** and press **`Space`** to play:

| Recipe | Preset & Settings | What to Watch For |
| --- | --- | --- |
| **1. Newtonian Baseline** | **`Circular Barycentric`** (`c = 1000`, `alpha = 0`) | Closed repeating circles, steady `Energy` and `L`, and gold retarded ghosts sitting directly on top of each body. |
| **2. Pure Light-Cone Lag** | **`Pure Retardation`** (`c = 8`, `alpha = 0`), set `speed` to `3` | Gold ghost rings visibly trail behind each body; violet force arrows aim off-center, creating a retarded torque that pumps `Energy` and `L` upward. |
| **3. Relativistic Rosette** | **`Rosette (Strong GR)`** (`c = 12`, `alpha = 1.0`), set `Camera → Follow` to **`Body A`** | Rapid perihelion advance weaves glowing flower-petal rosettes while **Telemetry** tracks `precession/orbit` in degrees. |

> **Tip:** You can also drag any body directly on the canvas to launch it with a custom velocity vector, drag empty space to pan, and scroll or pinch to zoom.

---

## How It Works (Intuition & Core Math)

In Newtonian gravity, two masses pull along the instantaneous line connecting them, conserving energy and angular momentum so bound orbits close into exact ellipses. When gravitational signals travel at a finite speed $c$, however, body $A$ responds to body $B$'s **retarded position** on its past light cone:

$$
t_{\mathrm{ret}} = t - \frac{\|\mathbf{r}_B(t_{\mathrm{ret}}) - \mathbf{r}_A(t)\|}{c}
$$

At each fourth-order Runge–Kutta (RK4) sub-step, the simulator solves this equation via fixed-point iteration over a cubic Hermite-interpolated 4,096-sample ring buffer (`src/history.js`, `src/physics.js`), then evaluates a Plummer-softened Newtonian pull plus an $\alpha$-weighted, Einstein–Infeld–Hoffmann–inspired $O(v^2/c^2)$ correction and Lorentz-factor blend:

$$
\mathbf{a}_{\mathrm{N}} = \frac{G m_B}{\bigl(\|\mathbf{d}\|^2 + \varepsilon^2\bigr)^{3/2}}\,\mathbf{d}, \qquad
\mathbf{a}_{\mathrm{rel}} = \alpha \frac{G m_B}{r_\varepsilon^2 c^2}\left[\left(\frac{4 G m_B}{r_\varepsilon} - v_{\mathrm{rel}}^2 + 4 v_r^2\right)\hat{\mathbf{n}} + 4 v_r \mathbf{v}_{\mathrm{rel}}\right]
$$

This is an **illustrative, tunable physics sandbox** rather than an exact solver of Einstein's field equations—letting you isolate finite-speed retardation ($\alpha = 0$, low $c$) and post-Newtonian precession ($\alpha > 0$) side by side. For intuition and guided browser labs, read the [Background & Learning Guide](./docs/education/01-background.md); for exact equations, integrator details, and discrepancy notes, see [Algorithm & Math](./docs/algorithm-and-math.md).

---

## Documentation & Exploration Map

| Resource | Purpose | Audience |
| --- | --- | --- |
| [Background & Learning Guide](./docs/education/01-background.md) | Intuition, visual & control-panel decoder, and 5 Predict → Observe → Explain browser labs | Curious readers & students |
| [Algorithm & Math](./docs/algorithm-and-math.md) | Code-grounded equations, light-cone solver, Hermite history buffer, parameter table & discrepancy audit | Engineers & physicists |
| [Narrated Demo Video Series](./demo/series/index.html) | 5-episode narrated Playwright walkthrough covering Newtonian baseline, retardation, precession, chaos, and camera/launch tools | Visual learners |
| [Mathematical Glossary](../../glossary/index.html) | Site-wide reference for orbital mechanics, relativity, numerical integration, and chaos terminology | All readers |

---

## Running Locally

From `Math/experiments/gravity/`:

```bash
# Run unit tests (vector math, Hermite history buffer, physics, RK4/Verlet integrators)
npm test

# Serve the interactive simulator locally (or serve from the parent Math/ directory)
npm run serve
```

> **Note:** Serving from `Math/` (rather than inside `experiments/gravity/` alone) ensures shared stylesheets (`../../css/experiment-ui.css`), theme scripts (`../../js/theme.js`), and companion links resolve identically to production.
