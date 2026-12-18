# Calm overhaul: menus and effects

Date: 2026-12-18. Approved approach: reorganised.

## Intent

The game is overwhelming to look at, especially late on. Every tab carries a badge, achievement cards stack three deep, the same events scroll past again in the bottom ticker, four readouts crowd the space under the chip, and rainbow colour and glow are everywhere, so nothing you can act on stands out. The screen should read at a glance, with the big effects saved for big moments such as the prestige films.

## Goals

- Colour means something: teal is "you can do something here", gold is prestige, everything else is neutral.
- One thing at a time asks for attention: one pop-up, one badge style, one panel under the chip.
- The late-game menu fits one row of tabs on desktop, and phone goes from eight tabs to five.
- An Effects setting: Calm (the new default) or Full (today's look).

## Non-goals

- No balance or mechanics changes.
- The prestige films stay exactly as they are.
- No new content.

## Anti-goals

- Information the player needs disappears. For example, how many masks a shrink would give must move into the tab, not go away.
- The screen goes flat and dead. The chip still answers clicks, and the background still moves.
- Saves break, or existing tests fail.

## Approaches

1. **Same layout, quieter.** Restyle only: tone down colour, glow, dust, badges and pop-ups. Nothing to relearn, but the six tabs and four readouts stay.
2. **Reorganised (picked by the user).** Everything in 1, plus merge the late-game tabs into one Prestige tab and fold the readouts under the chip into one panel. Calmer, but some things move.

## Design

- **Colour:** dark navy base, teal for "you can do something here", gold kept for prestige. No rainbow on bars, buttons or badges.
- **Background:** the wafer becomes a faint one-colour grid. About half as much dust, in one soft colour. Glow roughly halved.
- **Clicks:** the sparks and the floating number stay. The ring only appears on crits, and smaller.
- **Pop-ups:** one at a time, one line, where they are now. Several achievements at once become one line ("3 achievements: Curio, Distinguished…"). The bottom ticker goes; its history moves into Stats.
- **Badges:** a small teal dot on a tab that has something new to do. No counts.
- **Tabs:** Research, Jobs and one Prestige tab. Prestige holds Masks, Theory, Root and Beyond as sections, newest first, each collapsible, and shows only the layers unlocked. One row of tabs on desktop; phone goes from eight tabs to five.
- **Under the chip:** one panel. The directive on one line, momentum and focus as two thin bars, the heat bar with its clock slider. On phone, one compact strip.
- **Setting:** an Effects option in Stats and save, Calm (default) or Full (today's look).
- **Prestige films:** unchanged.

## Constraints

- Static site with no build step: plain ES modules, the vendored three.js subset, CSS in one file.
- Reduced motion and the no-WebGL fallback keep working.
- Checked in a browser at desktop 1440×900 and on a phone-sized screen.
- `npm test` passes.

## Left to the builder

- Exact colour values, sizes and timings.
- How Calm and Full are wired (a body class plus scene parameters, saved with the game or in local settings).
- Where the event history sits inside Stats.
- How Prestige sections collapse and whether they remember it.
