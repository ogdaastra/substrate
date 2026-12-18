# Substrate

An incremental game about fabricating ever stranger computers, from clacking relay logic up to Matrioshka brains, closed-timelike-curve cores, the Omega point and the machine that runs the universe, then out past it into the multiverse and the transfinite.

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
- **Compute**: fabricate 24 tiers of hardware, from Ruliad crawlers, Boltzmann-brain farms, a simulation hypervisor and Substrate zero on to a brane collider, a mathematical-universe loom, a transfinite ordinal engine and an aleph-null array. Each tier produces FLOP/s and sheds heat.
- **Cooling**: 14 tiers of cooling, from heatsinks to an entropy garbage collector, an inter-brane heat leak and a transfinite heat sink. Above 100% thermal load the fab throttles.
- **Clock**: overclock up to 2×. Output scales with the clock, heat with its square, so the best clock depends on your cooling.
- **Research**: per-tier upgrades, global multipliers, heat and cooling tech, click boosts and cross-tier synergies.
- **Workloads**: give a share of compute to eleven workloads, from protein folding to a theory of everything, ancestor simulations, hypervisor fuzzing (which pays axioms), a multiverse census and diagonalisation. Each completion pays a lasting reward, and the next run is 4× larger.
- **Cosmic-ray strikes** appear on the die now and then, twice as often while you are playing. Click one for a temporary boost or a windfall, or with luck a supernova: ×12 output stacked on overdrive.
- **Node shrink** resets the run for photomasks. Unspent masks add 10% output each, or spend them on perks such as automation, a seeded fab or a second workload slot.
- **Stress tests** open at the 32 nm node: six constrained runs (no cooling, no research, a thermal wall, four kinds of hardware, an air gap, leaky memory). Passing one pays a permanent reward.
- **Paradigm shift** is the second prestige layer, from 1 YFLOP in one paradigm. It resets photomasks, perks and nodes for axioms. Each axiom adds 50% output, and axioms buy 15 theorems: cheaper hardware, a 3× clock, auto-shrink, double photomask gain, 3× workloads, ×10 output and more.
- **Escape the simulation** is the third layer, from 1 QFLOP since your last escape. It resets axioms, theorems and everything below for root keys. Each key adds 100% output, and keys buy 13 exploits in the host machine: Rowhammer, buffer overflows, auto-paradigm, a rootkit, an attached debugger and more. Past 12 keys per escape, gains slow to the square root.
- **Recompile reality** is the fourth layer, from 10⁴⁰ FLOP since your last recompile. It resets root keys and exploits for constants. Each constant adds 100% output, and constants tune nine laws of physics, each level costing twice the last, so there is always something to raise.
- **Fork the multiverse** is the fifth layer, from 10⁴⁴ FLOP since your last fork. It resets constants, laws and everything below for timelines. Each timeline adds 300% output, timelines multiply the root keys and constants you gain, and they buy 11 branches: auto-escape and auto-recompile daemons, exploits that survive recompiles, theorems that survive escapes, triple root keys, many-worlds and more. Past 10 timelines per fork, gains slow to a logarithm.
- **Paradoxes** open after your first fork: seven universes under impossible rules (Zeno, Olbers, the liar, Banach–Tarski, Fermi, sorites and Newcomb). Reach the goal inside one to resolve it for good and earn a permanent reward.
- **Apotheosis** is the sixth layer, from 10⁶⁴ FLOP since your last one. Become the substrate: timelines and branches reset for sparks. Each spark adds 500% output, and sparks buy seven echoes that last through everything, such as Recursion (all output ×10 per level) and Genesis (start every fork with constants). Past 6 sparks per apotheosis, gains slow to a logarithm.
- **Superpositions**: every 7 to 14 minutes of play, two possible futures appear over the chip. Collapse one within 45 seconds: a ×10 surge, a relic, a windfall, full focus, overdrive, a solar flare, XP or a boost to every workload.
- **Relics**: 31 collectibles in five rarities, from common to mythic, dropped by cosmic rays, flare fragments, directive streaks, overdrive and prestige. Duplicates level them up to level 50; past that, they melt down for XP. A legendary is guaranteed within 45 drops. They survive every reset.
- **Focus** builds while the tab is open and has your attention, twice as fast while you play, up to ×2 output (×3 with the Hypercall exploit). Leave the tab and it drains within minutes, and the tab title tells you so.
- **Solar flares** hit every 10 to 20 minutes of play: for 30 seconds, short-lived fragments rain on the die. Each one pays out and feeds momentum, and some hold relics.
- **Achievements**: 146 of them, each adding 1% output and 20 XP for good.
- **Prestige films**: resetting a layer by hand plays a short film on the live chip, with its own synthesised score. A node shrink lowers a reticle, exposes the die and steps it across a wafer before diving into the new node. A paradigm shift dissolves the chip into a vortex of mathematics, collapses it to a point and rebuilds it. Escaping the simulation glitches the interface, pulls back through an endless wall of simulations, smashes through the screen into the host machine and turns a root key. Recompile, fork and apotheosis get their own versions. Click, tap or press Escape to skip. Automated resets play no film, and with reduced motion or without WebGL you get a short title card instead.
- **Prestige tab**: every layer you have unlocked lives in one tab, newest first, each in a section you can fold away. Your device remembers which ones you folded. A dot on a tab or a section means there is something to spend there, or a layer just opened.
- **Pop-ups** come one at a time on a single line, and achievements that land together share one. The last 40 events are listed under Recent events in the stats dialog.
- **Effects**: Calm by default, with teal for anything you can act on, gold for prestige and everything else neutral, a quieter wafer, fewer particles and no glow. Switch to Full in the stats dialog for every colour and glow. The choice is saved on this device, and the prestige films look the same in both.
- **Sound** is synthesised live with the Web Audio API. Mute it in the header, set the volume in the stats dialog.
- Progress autosaves to localStorage every 10 seconds, with offline earnings up to 24 hours. Export and import from the stats dialog.

## Code

| File | Purpose |
| --- | --- |
| `js/data.js` | Hardware, cooling, research, workloads, perks, theorems, exploits, laws, branches, paradoxes, echoes, relics, achievements and process nodes |
| `js/game.js` | Pure game logic: rates, thermals, workloads, automation, six prestige layers, paradoxes, relics, focus, flares, superpositions, saves |
| `js/die.js` | 2D canvas renderer for the die floor plan (also the WebGL texture) |
| `js/scene.js` | three.js scene: package, wafer, GPU particles, bloom, adaptive resolution |
| `js/cinema.js` | Prestige films: camera moves, GPU particles, shaders and screen effects on the live scene |
| `js/audio.js` | Synthesised sound effects, film scores and the ambient hum |
| `js/format.js` | Number formatting: SI prefixes, then powers of ten |
| `js/clock.js` | Worker that keeps the tab title counting in background tabs |
| `js/notify.js` | Pop-up queue (one at a time, achievements merged) and the recent-events history |
| `js/prefs.js` | Settings kept on this device: the Effects choice and folded Prestige sections |
| `vendor/three.min.js` | Minified subset of three.js 0.187 (MIT, see `vendor/THREE-LICENSE`) |
| `vendor/fonts/` | Superscript-digit subsets of Chakra Petch and Figtree, so exponents render in one font (OFL) |
| `js/ui.js` | DOM panels |
| `js/main.js` | Game loop and wiring |

Run the tests with `npm test` (Node 18+).
