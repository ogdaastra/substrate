# Substrate

An incremental game about fabricating ever stranger computers, from clacking relay logic up to Matrioshka brains, closed-timelike-curve cores and the Omega point.

The centrepiece is a procedurally generated chip rendered in WebGL: a packaged die with gold bond wires, floating in front of the wafer it was cut from, with bloom and a vortex of data streaming into it. Every architecture you fabricate lights up its own region of the floor plan, and data pulses race along the copper buses faster as your output grows. Browsers without WebGL get a flat 2D version of the same die.

## Play

No build step. Serve the folder and open it:

```bash
python3 -m http.server 8080
```

Then visit http://localhost:8080.

## Deploy

Every push to `main` deploys to Azure Static Web Apps through the workflow in `.github/workflows/`. Pull requests get their own preview environment.

## How it works

- **Execute** by clicking the chip, or Tab to the hidden execute button and press Enter. Steady clicking counts toward your FLOP/s. Rapid clicks chain a combo worth up to +200%, and any click can land an 8× critical execution.
- **Momentum** fills as you click, buy and finish directives, adding up to 50% output, and drains when you stop. A full meter fires **overdrive**: all output and execution ×3 for 20 seconds.
- **Directives**: a constant stream of short goals (own more hardware, hit a FLOP/s target, chain a combo, catch a cosmic ray). Each pays FLOP and XP, more for every one in a row, and every fifth in a row fires overdrive. Skipping one resets the streak.
- **Engineer rank**: XP from directives, discoveries, cosmic rays, achievements and prestige. Each rank adds 2% output for good and a little crit chance.
- **Discoveries and records**: the first time a new architecture appears, and each new power of 1000 FLOP/s, get their own announcement.
- **Compute**: fabricate 16 tiers of hardware. Each tier produces FLOP/s and sheds heat.
- **Cooling**: 10 tiers of cooling, from heatsinks to a cosmic-expansion sink. Above 100% thermal load the fab throttles.
- **Clock**: overclock up to 2×. Output scales with the clock, heat with its square, so the best clock depends on your cooling.
- **Research**: per-tier upgrades, global multipliers, heat and cooling tech, click boosts and cross-tier synergies.
- **Workloads**: give a share of compute to seven workloads, from protein folding to whole-brain emulation and a theory of everything. Each completion pays a lasting reward, and the next run is 4× larger.
- **Cosmic-ray strikes** appear on the die now and then, twice as often while you are playing. Click one for a temporary boost or a windfall, or with luck a supernova: ×12 output stacked on overdrive.
- **Node shrink** resets the run for photomasks. Unspent masks add 10% output each, or spend them on perks such as automation, a seeded fab or a second workload slot.
- **Stress tests** open at the 32 nm node: six constrained runs (no cooling, no research, a thermal wall, four kinds of hardware, an air gap, leaky memory). Passing one pays a permanent reward.
- **Paradigm shift** is the second prestige layer, from 1 YFLOP in one paradigm. It resets photomasks, perks and nodes for axioms. Each axiom adds 50% output, and axioms buy theorems: cheaper hardware, a 3× clock, auto-shrink, double photomask gain and more.
- **Achievements**: 85 of them, each adding 1% output and 20 XP for good.
- **Sound** is synthesised live with the Web Audio API. Mute it in the header, set the volume in the stats dialog.
- Progress autosaves to localStorage every 10 seconds, with offline earnings up to 24 hours. Export and import from the stats dialog.

## Code

| File | Purpose |
| --- | --- |
| `js/data.js` | Hardware, cooling, research, workloads, perks, achievements and process nodes |
| `js/game.js` | Pure game logic: rates, thermals, workloads, automation, prestige, saves |
| `js/die.js` | 2D canvas renderer for the die floor plan (also the WebGL texture) |
| `js/scene.js` | three.js scene: package, wafer, GPU particles, bloom, adaptive resolution |
| `js/audio.js` | Synthesised sound effects and the ambient hum |
| `js/clock.js` | Worker that keeps the tab title counting in background tabs |
| `vendor/three.min.js` | Minified subset of three.js 0.187 (MIT, see `vendor/THREE-LICENSE`) |
| `js/ui.js` | DOM panels |
| `js/main.js` | Game loop and wiring |

Run the tests with `npm test` (Node 18+).
