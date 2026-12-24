# Algorithm and Mathematical Formulation — Relativistic 2-Body Gravity

This document provides the code-grounded mathematical specification for the **Relativistic 2-Body Gravity** simulator (`Math/experiments/gravity/`). Every equation, constant, and numerical choice maps directly to the live JavaScript implementation in `src/`.

---

## 1. System Scope and State Space

Although Newtonian and retarded gravitational interactions generalize to $N$ bodies in $\mathbb{R}^3$, this simulator specializes to a planar **$N = 2$** system in $\mathbb{R}^2$ (`src/simulation.js` → `Simulation._accelerations()`, `totalEnergy()`, `totalMomentum()`).

Each body $i \in \{A, B\}$ (`src/body.js` → `Body`) carries:

- Instantaneous position $\mathbf{r}_i(t) = (x_i(t), y_i(t)) \in \mathbb{R}^2$
- Instantaneous velocity $\mathbf{v}_i(t) = (v_{i,x}(t), v_{i,y}(t)) \in \mathbb{R}^2$
- Mass $m_i > 0$
- Cached acceleration $\mathbf{a}_i \in \mathbb{R}^2$
- A fixed-capacity ring buffer (`src/history.js` → `StateHistory`, capacity $N_{\max} = 4096$) storing historical samples $\{(t_k, \mathbf{r}_i(t_k), \mathbf{v}_i(t_k))\}$

The coupled delay-differential equations of motion are:

$$
\frac{d\mathbf{r}_A}{dt} = \mathbf{v}_A, \qquad \frac{d\mathbf{v}_A}{dt} = \mathbf{a}_A\bigl(\mathbf{r}_A(t), \mathbf{v}_A(t), \mathbf{r}_B(t_{\mathrm{ret},B}), \mathbf{v}_B(t_{\mathrm{ret},B})\bigr)
$$

and symmetrically for body $B$ with $A \leftrightarrow B$.

---

## 2. Force Law and Relativistic Adjustments

All force calculations live in `src/physics.js`.

### 2.1 Plummer-Softened Newtonian Acceleration

In `src/physics.js` → `newtonianAccel(posA, posB, massB, params)`, the gravitational acceleration on body $A$ due to mass $m_B$ located at source position $\mathbf{r}_B^*$ is Plummer-softened with length $\varepsilon > 0$:

$$
\mathbf{d} = \mathbf{r}_B^* - \mathbf{r}_A, \qquad r_\varepsilon = \sqrt{\|\mathbf{d}\|^2 + \varepsilon^2}
$$

$$
\mathbf{a}_{\mathrm{N}}(\mathbf{r}_A; \mathbf{r}_B^*, m_B) = \frac{G m_B}{r_\varepsilon^3}\,\mathbf{d}
$$

When $c = \infty$ (or at $t = 0$ before history accumulates), $\mathbf{r}_B^* = \mathbf{r}_B(t)$ and $\alpha = 0$ recovers standard softened Newtonian two-body gravity, where $\mathbf{F}_{AB} = m_A \mathbf{a}_{\mathrm{N},A} = -\mathbf{F}_{BA}$.

### 2.2 Finite-Speed Propagation and Light-Cone Lookup

When $c < \infty$ and `bodyB.history.count > 1` (`src/physics.js` → `computeAcceleration()`), the simulator replaces the instantaneous source position $\mathbf{r}_B(t)$ with the **retarded** source state $(\mathbf{r}_B(t_{\mathrm{ret}}), \mathbf{v}_B(t_{\mathrm{ret}}))$ lying on the past light cone of observer $A$:

$$
t_{\mathrm{ret}} = t - \frac{\|\mathbf{r}_B(t_{\mathrm{ret}}) - \mathbf{r}_A(t)\|}{c}
$$

`src/physics.js` → `solveRetardedPosition(observerPos, sourceHistory, t, params)` solves this implicit equation via fixed-point iteration starting from $t_{\mathrm{ret}}^{(0)} = t$:

$$
t_{\mathrm{ret}}^{(k+1)} = t - \frac{\|\mathbf{r}_B(t_{\mathrm{ret}}^{(k)}) - \mathbf{r}_A(t)\|}{c}, \qquad k = 0, 1, \dots, 5
$$

The loop stops early if $|t_{\mathrm{ret}}^{(k+1)} - t_{\mathrm{ret}}^{(k)}| < 10^{-9}$, and performs at most 6 iterations. Note that light-travel distance uses the **unsoftened** Euclidean norm $\|\mathbf{r}_B - \mathbf{r}_A\|$ (no $\varepsilon$). After convergence, a single lookup (`sourceHistory.interpolateState(tRet, hermite)`) fetches both $\mathbf{r}_B(t_{\mathrm{ret}})$ and $\mathbf{v}_B(t_{\mathrm{ret}})$ consistently, and caches `bodyA._retardedCache = ret.position` for the renderer.

By the Banach contraction principle, fixed-point iteration converges locally whenever $\|\mathbf{v}_B\| / c < 1$ (subluminal source speed), with geometric error reduction factor $\approx \|\mathbf{v}_B\| / c$ per iteration.

### 2.3 History Ring Buffer and Cubic Hermite Interpolation

`src/history.js` → `StateHistory` maintains a circular array of length `capacity = 4096`. For any query time $t_q$:

1. If $t_q \le t_{\mathrm{oldest}}$, the oldest sample is returned (clamping when the light-cone delay exceeds the buffer span $N_{\max}\Delta t$).
2. If $t_q \ge t_{\mathrm{newest}}$, the newest sample is returned.
3. Otherwise, `_findIndex(t_q)` runs binary search in $O(\log N_h)$ time ($N_h = \text{count} \le 4096$) to locate the bracket $[t_i, t_{i+1}]$ with $t_i \le t_q \le t_{i+1}$, $\Delta t_i = t_{i+1} - t_i$, and normalized parameter $u = (t_q - t_i) / \Delta t_i \in [0, 1]$.

With `hermite = true` (the default in `Simulation`), `interpolateState()` evaluates the $C^1$ cubic Hermite spline using stored velocities as tangents:

$$
\begin{aligned}
h_{00}(u) &= 2u^3 - 3u^2 + 1, & h_{10}(u) &= u^3 - 2u^2 + u, \\
h_{01}(u) &= -2u^3 + 3u^2, & h_{11}(u) &= u^3 - u^2,
\end{aligned}
$$

$$
\mathbf{r}(t_q) = h_{00}(u)\mathbf{r}_i + h_{10}(u)\Delta t_i \mathbf{v}_i + h_{01}(u)\mathbf{r}_{i+1} + h_{11}(u)\Delta t_i \mathbf{v}_{i+1}.
$$

The retarded velocity is computed as the exact analytic time derivative of the spline, $\mathbf{v}(t_q) = \frac{1}{\Delta t_i}\frac{d\mathbf{r}}{du}$:

$$
\mathbf{v}(t_q) = \frac{1}{\Delta t_i}\Bigl(h'_{00}(u)\mathbf{r}_i + h'_{10}(u)\Delta t_i \mathbf{v}_i + h'_{01}(u)\mathbf{r}_{i+1} + h'_{11}(u)\Delta t_i \mathbf{v}_{i+1}\Bigr),
$$

where $h'_{00}(u) = 6u^2 - 6u$, $h'_{10}(u) = 3u^2 - 4u + 1$, $h'_{01}(u) = -6u^2 + 6u$, and $h'_{11}(u) = 3u^2 - 2u$. When `hermite = false`, both position and velocity fall back to linear interpolation (`lerp`).

### 2.4 Post-Newtonian Relativistic Correction and Lorentz Scaling

When $\alpha > 0$ and $c < \infty$, `src/physics.js` → `relativisticCorrection()` adds an Einstein–Infeld–Hoffmann (EIH)-inspired $O(v^2/c^2)$ correction evaluated at the retarded source state $(\mathbf{r}_B^{\mathrm{ret}}, \mathbf{v}_B^{\mathrm{ret}})$:

$$
\mathbf{d} = \mathbf{r}_B^{\mathrm{ret}} - \mathbf{r}_A, \qquad r_\varepsilon = \sqrt{\|\mathbf{d}\|^2 + \varepsilon^2}, \qquad \hat{\mathbf{n}} = \frac{\mathbf{d}}{r_\varepsilon}
$$

$$
\mathbf{v}_{\mathrm{rel}} = \mathbf{v}_A - \mathbf{v}_B^{\mathrm{ret}}, \qquad v_{\mathrm{rel}}^2 = \|\mathbf{v}_{\mathrm{rel}}\|^2, \qquad v_r = \mathbf{v}_{\mathrm{rel}} \cdot \hat{\mathbf{n}}
$$

$$
\mathbf{a}_{\mathrm{rel}} = \alpha \frac{G m_B}{r_\varepsilon^2 c^2}\left[\left(\frac{4 G m_B}{r_\varepsilon} - v_{\mathrm{rel}}^2 + 4 v_r^2\right)\hat{\mathbf{n}} + 4 v_r \mathbf{v}_{\mathrm{rel}}\right]
$$

Finally, `computeAcceleration()` scales the summed acceleration by a clamped Lorentz-factor blend (`src/physics.js` → `gamma()`):

$$
\beta^2 = \min\!\left(\frac{\|\mathbf{v}_A\|^2}{c^2},\; \beta_{\max}^2\right), \qquad \beta_{\max} = 0.9999, \qquad \gamma(\mathbf{v}_A, c) = \frac{1}{\sqrt{1 - \beta^2}}
$$

$$
\mathbf{a}_A = \left(1 + \frac{\alpha}{2}\bigl(\gamma(\mathbf{v}_A, c) - 1\bigr)\right)\Bigl(\mathbf{a}_{\mathrm{N}}(\mathbf{r}_A; \mathbf{r}_B^{\mathrm{ret}}, m_B) + \mathbf{a}_{\mathrm{rel}}\Bigr)
$$

At $\alpha = 0$, both $\mathbf{a}_{\mathrm{rel}}$ and the $\gamma$-scaling factor vanish identically, isolating pure finite-speed retardation.

---

## 3. Time Integration

`src/simulation.js` implements two fixed-timestep integrators selected by `simulation.integrator` (`'rk4'` default, or `'verlet'`).

### 3.1 Classical Fourth-Order Runge–Kutta (`stepRK4`, Default)

Let $\mathbf{y} = (\mathbf{r}_A, \mathbf{v}_A, \mathbf{r}_B, \mathbf{v}_B)$ and $\mathbf{f}(\mathbf{y}, t) = (\mathbf{v}_A, \mathbf{a}_A(\mathbf{y}, t), \mathbf{v}_B, \mathbf{a}_B(\mathbf{y}, t))$. `Simulation.stepRK4()` advances by $\Delta t$:

$$
\begin{aligned}
\mathbf{k}_1 &= \mathbf{f}(\mathbf{y}_n, t_n), \\
\mathbf{k}_2 &= \mathbf{f}\!\left(\mathbf{y}_n + \tfrac{\Delta t}{2}\mathbf{k}_1,\; t_n + \tfrac{\Delta t}{2}\right), \\
\mathbf{k}_3 &= \mathbf{f}\!\left(\mathbf{y}_n + \tfrac{\Delta t}{2}\mathbf{k}_2,\; t_n + \tfrac{\Delta t}{2}\right), \\
\mathbf{k}_4 &= \mathbf{f}\!\left(\mathbf{y}_n + \Delta t\,\mathbf{k}_3,\; t_n + \Delta t\right), \\
\mathbf{y}_{n+1} &= \mathbf{y}_n + \frac{\Delta t}{6}\bigl(\mathbf{k}_1 + 2\mathbf{k}_2 + 2\mathbf{k}_3 + \mathbf{k}_4\bigr).
\end{aligned}
$$

After updating state and advancing $t_{n+1} = t_n + \Delta t$, `Simulation.step()` appends $(t_{n+1}, \mathbf{r}_i, \mathbf{v}_i)$ to each body's `StateHistory` and updates the perihelion precession meter.

### 3.2 Velocity Verlet (`stepVerlet`, Headless/Programmatic)

`Simulation.stepVerlet()` implements standard second-order velocity Verlet:

$$
\begin{aligned}
\mathbf{r}_{n+1} &= \mathbf{r}_n + \mathbf{v}_n \Delta t + \tfrac{1}{2}\mathbf{a}_n \Delta t^2, \\
\mathbf{v}_{n+1} &= \mathbf{v}_n + \tfrac{1}{2}\bigl(\mathbf{a}_n + \mathbf{a}_{n+1}\bigr)\Delta t.
\end{aligned}
$$

Verlet is symplectic for instantaneous conservative forces ($\alpha = 0, c = \infty$) and is covered by unit tests (`test/simulation.test.js`), though the interactive UI defaults to `'rk4'` because the velocity-dependent and retarded forces are non-Hamiltonian.

---

## 4. Diagnostics and Observables

All telemetry quantities are computed in `src/simulation.js` and rendered by `src/main.js` → `updateReadouts()`.

| Observable        | Formula                                                                                                                               | Code Location                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Newtonian Energy  | $E = \frac{1}{2}m_A\|\mathbf{v}_A\|^2 + \frac{1}{2}m_B\|\mathbf{v}_B\|^2 - \frac{G m_A m_B}{\sqrt{\|\mathbf{r}_A - \mathbf{r}_B\|^2 + \varepsilon^2}}$ | `Simulation.totalEnergy()`             |
| Linear Momentum   | $\mathbf{p} = m_A \mathbf{v}_A + m_B \mathbf{v}_B$, displayed as $\|\mathbf{p}\|$                                                     | `Simulation.totalMomentum()`           |
| Angular Momentum  | $L = \sum_{i \in \{A, B\}} m_i (x_i v_{i,y} - y_i v_{i,x})$                                                                            | `Simulation.angularMomentum()`         |
| Precession / Orbit| Signed wrap of $\theta_k - \theta_{k-1} \in (-\pi, \pi]$ at successive perihelia, where $\theta = \operatorname{atan2}(y_A - y_B, x_A - x_B)$ | `Simulation._updatePrecession()`       |
| Total Precession  | $\Theta_{\mathrm{tot}} = \sum_{k} \Delta\theta_k$ (displayed in degrees)                                                              | `Simulation.totalPrecession`           |

A perihelion passage is detected whenever the discrete separation $r_n = \|\mathbf{r}_A(t_n) - \mathbf{r}_B(t_n)\|$ transitions from decreasing ($\Delta r_{n-1} < 0$) to non-decreasing ($\Delta r_n \ge 0$).

---

## 5. Symbol and Parameter Table

| Symbol | Code Key / Path | UI Label | Default (Sim / `binary` Preset) | UI Range (Step) | Meaning |
| --- | --- | --- | --- | --- | --- |
| $m_1$ | `bodies[0].mass` (`CONFIG_SCHEMA.mass1`) | `Mass 1` | `100` (`binary`) | `[1, 1000]` (`1`) | Gravitational mass of Body A |
| $m_2$ | `bodies[1].mass` (`CONFIG_SCHEMA.mass2`) | `Mass 2` | `100` (`binary`) | `[1, 1000]` (`1`) | Gravitational mass of Body B |
| $c$ | `params.c` (`CONFIG_SCHEMA.c`) | `c (light speed)` | `30.0` (Sim) / `1000` (`binary`) | `[4, 1000]` (`1`) | Finite propagation speed of gravity |
| $\alpha$ | `params.alpha` (`CONFIG_SCHEMA.alpha`) | `alpha (relativity)` | `0.0` | `[0, 1]` (`0.01`) | Blend weight for 1PN-style correction & $\gamma$-scaling |
| $G$ | `params.G` (`CONFIG_SCHEMA.G`) | `G (coupling)` | `1.0` | `[0.05, 10]` (`0.05`) | Gravitational coupling constant |
| $\Delta t$ | `params.dt` (`CONFIG_SCHEMA.dt`) | `dt (step)` | `0.01` | `[0.001, 0.05]` (`0.001`) | Fixed physics integration timestep |
| $\varepsilon$ | `params.epsilon` (`CONFIG_SCHEMA.epsilon`) | `softening eps` | `2.0` | `[0.1, 20]` (`0.1`) | Plummer softening length |
| $N_{\mathrm{sub}}$ | `subStepsPerFrame` (`CONFIG_SCHEMA.speed`) | `speed (steps/frame)` | `8` | `[1, 60]` (`1`) | Physics sub-steps executed per animation frame |
| — | `params.hermite` (`Simulation`) | *(not in UI)* | `true` | `true \| false` | Use cubic Hermite vs. linear history interpolation |
| — | `simulation.integrator` (`Simulation`) | *(not in UI)* | `'rk4'` | `'rk4' \| 'verlet'` | Time integration scheme |
| $\beta_{\max}$ | `GAMMA_CAP` (`src/physics.js`) | *(constant)* | `0.9999` | fixed | Maximum $v/c$ clamp for Lorentz factor ($\gamma_{\max} \approx 70.71$) |
| $N_{\max}$ | `StateHistory.capacity` (`src/history.js`) | *(constant)* | `4096` | fixed | Ring-buffer sample capacity per body |

---

## 6. Curated Presets (`src/presets.js`)

All 15 presets initialize two bodies in world coordinates around $(0, 0)$ with $G = 1$:

| Preset Key | UI Label | $m_1, m_2$ | $c$ | $\alpha$ | $\Delta t$ | $\varepsilon$ | Initial Regime |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `binary` | `Stable Binary` | `100, 100` | `1000` | `0` | `0.01` | `2` | Near-Newtonian equal-mass binary (default on load) |
| `precessing` | `Precessing Orbit` | `400, 20` | `24` | `0.6` | `0.008` | `2` | Clear perihelion precession around heavy primary |
| `chaotic` | `Chaotic Fly-by` | `160, 120` | `18` | `0.4` | `0.006` | `1.5` | Asymmetric close encounter with retarded drift |
| `circular` | `Circular Barycentric` | `150, 150` | `1000` | `0` | `0.01` | `2` | Circular orbit about the barycenter ($v = \sqrt{G m / (4 R)} \approx 1.118$) |
| `eccentric` | `Eccentric Comet` | `800, 15` | `60` | `0.3` | `0.005` | `2` | High-eccentricity sweep with visible perihelion kick |
| `rosette` | `Rosette (Strong GR)` | `600, 18` | `12` | `1.0` | `0.004` | `2` | Strong relativistic precession tracing flower-petal rosettes |
| `inspiral` | `Fast Inner Orbit` | `500, 40` | `10` | `0.9` | `0.003` | `1.5` | Tight, high-speed relativistic inner orbit |
| `slowWaltz` | `Slow Waltz` | `120, 110` | `400` | `0.1` | `0.012` | `2` | Wide, gentle near-equal-mass binary |
| `flyby` | `Hyperbolic Flyby` | `500, 30` | `80` | `0.2` | `0.006` | `2` | Unbound grazing gravitational deflection |
| `planetMoon` | `Heavy Primary` | `900, 8` | `200` | `0.05` | `0.008` | `2` | Light fast satellite orbiting a heavy primary |
| `retardation` | `Pure Retardation` | `200, 200` | `8` | `0` | `0.004` | `2` | Isolates pure finite-$c$ delay torque with $\alpha = 0$ |
| `mercurySun` | `☉ Mercury–Sun` | `1000, 3` | `40` | `0.5` | `0.004` | `2` | Qualitative Mercury–Sun perihelion advance analogue |
| `blackHolePair` | `⬤ Collapsing BH Pair` | `400, 400` | `9` | `1.0` | `0.0025` | `1.2` | Extreme strong-field equal-mass rosette dynamics |
| `earthMoon` | `🌍 Earth–Moon` | `800, 10` | `300` | `0.02` | `0.008` | `2` | Mildly perturbed planetary-satellite analogue |
| `pulsarBinary` | `✦ Pulsar Binary` | `300, 200` | `22` | `0.8` | `0.003` | `1.5` | Eccentric relativistic double-neutron-star analogue |

---

## 7. Update-Loop Pseudocode and Complexity

```mermaid
flowchart LR
  A["requestAnimationFrame(loop)"] --> B["subStepsPerFrame × simulation.step()"]
  B --> C["stepRK4() / stepVerlet()"]
  C --> D["computeAcceleration(A,B) & (B,A)"]
  D --> E["solveRetardedPosition() ≤6 iters × O(log N_h)"]
  E --> F["newtonianAccel + relativisticCorrection × γ-blend"]
  C --> G["body.record(t) into StateHistory(4096)"]
  G --> H["_updatePrecession()"]
  B --> I["renderer.render(simulation)"]
  I --> J["updateReadouts() every 6 frames"]
```

Per physics tick (`Simulation.step()` in `src/simulation.js`):

```text
function step():
  if integrator == 'verlet':
    acc0 = [accel(A, B, t), accel(B, A, t)]
    for each body i: r_i <- r_i + v_i * dt + 0.5 * acc0[i] * dt^2
    acc1 = [accel(A, B, t + dt), accel(B, A, t + dt)]
    for each body i: v_i <- v_i + 0.5 * (acc0[i] + acc1[i]) * dt; a_i <- acc1[i]
    t <- t + dt
  else: // RK4 (4 stages × 2 directed force evaluations = 8 calls to computeAcceleration)
    k1 = deriv(state, t)
    k2 = deriv(state + 0.5*dt*k1, t + 0.5*dt)
    k3 = deriv(state + 0.5*dt*k2, t + 0.5*dt)
    k4 = deriv(state + dt*k3, t + dt)
    state <- state + (dt/6)*(k1 + 2*k2 + 2*k3 + k4)
    for each body i: a_i <- k1[i].dv
    t <- t + dt

  for each body i: body.record(t)
  _updatePrecession()
```

- **Time complexity per step:** $O(K_{\mathrm{fp}} \log N_h)$ with $K_{\mathrm{fp}} \le 6$ fixed-point iterations and $N_h \le 4096$ history entries ($\le 12$ binary-search steps), evaluated 8 times per RK4 tick (4 times per Verlet tick). Per animation frame, total work is $O(N_{\mathrm{sub}} \log N_h)$ for physics plus $O(N_h)$ for trail rendering (`Renderer.drawTrail()`).
- **Space complexity:** $O(N_{\max}) = O(4096)$ samples per body (constant memory).

---

## 8. Numerical, Physical, and Implementation Notes (Discrepancy Audit)

1. **Retardation without GR aberration cancellation:** In General Relativity, velocity-dependent gravitomagnetic terms cancel the $O(v/c)$ aberration of retarded Newtonian gravity, deferring energy loss to gravitational radiation reaction at $O((v/c)^5)$ (2.5PN). Here, evaluating $\mathbf{a}_{\mathrm{N}}$ directly at $\mathbf{r}_B(t_{\mathrm{ret}})$ introduces an $O(v/c)$ transverse force component (retarded torque) that breaks Newton's third law ($\mathbf{F}_{AB} \neq -\mathbf{F}_{BA}$) and drives outward spiraling / non-conservation of $E$, $\mathbf{p}$, and $L$ even when $\alpha = 0$. This is intentional for visualizing light-cone delay, not an exact GR solver.
2. **Qualitative 1PN correction:** `relativisticCorrection()` uses a simplified single-source EIH-like form plus an ad hoc Lorentz scaling factor $1 + \frac{\alpha}{2}(\gamma - 1)$. It is designed for tunable, visually clear perihelion precession rather than astrophysical precision.
3. **RK4 history clamping on future sub-stages:** During `stepRK4()`, stages `k2`, `k3`, and `k4` query `sourceHistory` at $t + \Delta t/2$ and $t + \Delta t$, while `sourceHistory` only contains samples up to $t$. Whenever $t_{\mathrm{ret}} > t$ (which happens only if $\|\mathbf{r}_B - \mathbf{r}_A\|/c < \Delta t$), `StateHistory.interpolateState()` clamps to the newest sample at $t$. For typical separations $r \gg c \Delta t$, $t_{\mathrm{ret}} < t$ and no clamping occurs.
4. **History buffer horizon:** Each body stores 4,096 samples, spanning a time window $T_{\mathrm{buf}} = 4096\,\Delta t$. If the light-travel delay $r / c$ exceeds $T_{\mathrm{buf}}$ (for example, after an unbound ejection at very low $c$ and small $\Delta t$), the lookup clamps to the oldest stored sample.
5. **Cached acceleration convention:** `stepRK4()` assigns `b.acceleration = k1[i].dv` (acceleration at the start of the step $t$), whereas `stepVerlet()` assigns `acc1[i]` (acceleration at $t + \Delta t$).
6. **Newtonian diagnostic energy:** `Simulation.totalEnergy()` reports the instantaneous softened Newtonian energy without 1PN potential corrections or field energy. Under finite $c$ or $\alpha > 0$, drift in `Energy`, `|p|`, and `L` directly measures departure from the conservative Newtonian limit.
7. **Perihelion meter discretization:** `_updatePrecession()` detects discrete local minima of $r_n$ without sub-step parabolic interpolation, and wraps $\Delta\theta \in (-\pi, \pi]$. Near-circular orbits or strongly spiraling trajectories can produce noisy per-orbit readings.
8. **Determinism:** All physics modules (`src/physics.js`, `src/simulation.js`, `src/history.js`, `src/presets.js`) are strictly deterministic with zero randomness. `Math.random()` is used solely in `src/renderer.js` → `_initStars()` to generate the decorative background starfield.
