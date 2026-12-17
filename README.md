# Substrate

An incremental game about fabricating ever stranger computers, from clacking relay logic up to Matrioshka brains and Bekenstein-bound engines.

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

- **Execute** by clicking the chip, or Tab to the hidden execute button and press Enter. Steady clicking counts toward your FLOP/s.
- **Compute**: fabricate 12 tiers of hardware. Each tier produces FLOP/s and sheds heat.
- **Cooling**: 8 tiers of cooling, from heatsinks to an event-horizon heat sink. Above 100% thermal load the fab throttles.
- **Clock**: overclock up to 2×. Output scales with the clock, heat with its square, so the best clock depends on your cooling.
- **Research**: per-tier upgrades, global multipliers, heat and cooling tech, click boosts and cross-tier synergies.
- **Workloads**: give a share of compute to protein folding, climate models, model training, cryptanalysis or a cosmological simulation. Each completion pays a lasting reward, and the next run is 4× larger.
- **Cosmic-ray strikes** appear on the die now and then. Click one for a temporary boost or a windfall.
- **Node shrink** resets the run for photomasks. Unspent masks add 10% output each, or spend them on perks such as automation, a seeded fab or a second workload slot.
- **Achievements**: 53 of them, each adding 1% output for good.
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
