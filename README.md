# Substrate

An incremental game about fabricating ever stranger computers, from clacking relay logic up to Matrioshka brains, closed-timelike-curve cores, the Omega point and finally the machine that runs the universe itself.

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
- **Compute**: fabricate 20 tiers of hardware, ending with Ruliad crawlers, Boltzmann-brain farms, a simulation hypervisor and Substrate zero. Each tier produces FLOP/s and sheds heat.
- **Cooling**: 12 tiers of cooling, from heatsinks to an entropy garbage collector. Above 100% thermal load the fab throttles.
- **Clock**: overclock up to 2×. Output scales with the clock, heat with its square, so the best clock depends on your cooling.
- **Research**: per-tier upgrades, global multipliers, heat and cooling tech, click boosts and cross-tier synergies.
- **Workloads**: give a share of compute to nine workloads, from protein folding to a theory of everything, ancestor simulations and hypervisor fuzzing (which pays axioms). Each completion pays a lasting reward, and the next run is 4× larger.
- **Cosmic-ray strikes** appear on the die now and then, twice as often while you are playing. Click one for a temporary boost or a windfall, or with luck a supernova: ×12 output stacked on overdrive.
- **Node shrink** resets the run for photomasks. Unspent masks add 10% output each, or spend them on perks such as automation, a seeded fab or a second workload slot.
- **Stress tests** open at the 32 nm node: six constrained runs (no cooling, no research, a thermal wall, four kinds of hardware, an air gap, leaky memory). Passing one pays a permanent reward.
- **Paradigm shift** is the second prestige layer, from 1 YFLOP in one paradigm. It resets photomasks, perks and nodes for axioms. Each axiom adds 50% output, and axioms buy 13 theorems: cheaper hardware, a 3× clock, auto-shrink, double photomask gain, 3× workloads, ×10 output and more.
- **Escape the simulation** is the third layer, from 1 QFLOP since your last escape. It resets axioms, theorems and everything below for root keys. Each key adds 100% output, and keys buy 11 exploits in the host machine: Rowhammer, buffer overflows, auto-paradigm, a rootkit, an attached debugger and more. Past 12 keys per escape, gains slow to the square root.
- **Recompile reality** is the fourth layer, from 10⁴⁰ FLOP since your last recompile. It resets root keys and exploits for constants. Each constant adds 100% output, and constants tune seven laws of physics, each level costing twice the last, so there is always something to raise.
- **Relics**: 20 collectibles in five rarities, from common to mythic, dropped by cosmic rays, flare fragments, directive streaks, overdrive and prestige. Duplicates level them up. A legendary is guaranteed within 45 drops. They survive every reset.
- **Focus** builds while the tab is open and has your attention, twice as fast while you play, up to ×2 output (×3 with the Hypercall exploit). Leave the tab and it drains within minutes, and the tab title tells you so.
- **Solar flares** hit every 10 to 20 minutes of play: for 30 seconds, short-lived fragments rain on the die. Each one pays out and feeds momentum, and some hold relics.
- **Achievements**: 115 of them, each adding 1% output and 20 XP for good.
- **Sound** is synthesised live with the Web Audio API. Mute it in the header, set the volume in the stats dialog.
- Progress autosaves to localStorage every 10 seconds, with offline earnings up to 24 hours. Export and import from the stats dialog.

## Code

| File | Purpose |
| --- | --- |
| `js/data.js` | Hardware, cooling, research, workloads, perks, theorems, exploits, laws, relics, achievements and process nodes |
| `js/game.js` | Pure game logic: rates, thermals, workloads, automation, four prestige layers, relics, focus, flares, saves |
| `js/die.js` | 2D canvas renderer for the die floor plan (also the WebGL texture) |
| `js/scene.js` | three.js scene: package, wafer, GPU particles, bloom, adaptive resolution |
| `js/audio.js` | Synthesised sound effects and the ambient hum |
| `js/clock.js` | Worker that keeps the tab title counting in background tabs |
| `vendor/three.min.js` | Minified subset of three.js 0.187 (MIT, see `vendor/THREE-LICENSE`) |
| `js/ui.js` | DOM panels |
| `js/main.js` | Game loop and wiring |

Run the tests with `npm test` (Node 18+).
