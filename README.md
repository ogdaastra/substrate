# Substrate

An incremental game about fabricating ever stranger computers, from clacking relay logic up to Matrioshka brains and Bekenstein-bound engines.

The centrepiece is a procedurally generated silicon die. Every architecture you fabricate lights up its own region of the floor plan, and data pulses race along the copper buses faster as your output grows.

## Play

No build step. Serve the folder and open it:

```bash
python3 -m http.server 8080
```

Then visit http://localhost:8080.

## Deploy

Every push to `main` deploys to Azure Static Web Apps through the workflow in `.github/workflows/`. Pull requests get their own preview environment.

## How it works

- **Execute** by clicking the die (or focus it and press Enter or Space).
- **Fabricate** 12 tiers of hardware, each producing FLOP/s.
- **Research** per-tier upgrades, global multipliers, click boosts and cross-tier synergies.
- **Cosmic-ray strikes** appear on the die now and then. Click one for a temporary boost or a windfall.
- **Node shrink** resets the run for photomasks, each adding 5% output for good. The die gets denser at every node.
- Progress autosaves to localStorage every 10 seconds, with offline earnings up to 24 hours. Export and import from the stats dialog.

## Code

| File | Purpose |
| --- | --- |
| `js/data.js` | Hardware tiers, research and process nodes |
| `js/game.js` | Pure game logic: rates, purchases, prestige, saves |
| `js/die.js` | Canvas renderer for the die |
| `js/ui.js` | DOM panels |
| `js/main.js` | Game loop and wiring |

Run the tests with `npm test` (Node 18+).
