# Calm Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Substrate read at a glance. Pop-ups come one at a time, the menus merge into one Prestige tab, one status panel sits under the chip, and a Calm look and set of effects become the default. Full brings back today's colours and glow.

**Architecture:** The structural changes (pop-ups, badges, the Prestige tab, the status panel and the ticker moving into Stats) apply in both modes. The Effects setting (Calm or Full) covers only the look:

- a `calm` class on `<body>`, which scopes a block of CSS overrides at the end of `css/style.css`;
- `Scene3D.setCalm()`, which eases the bloom, wafer, dust, flashes and click rings.

Pure logic goes into two new modules that Node can test: `js/notify.js` for the toast queue and event history, and `js/prefs.js` for local settings. DOM behaviour is checked with Playwright scratch scripts.

**Tech Stack:** Plain ES modules, the vendored three.js subset (`vendor/three.min.js`), one CSS file, `node --test`, and Playwright with Chromium (pre-installed; use `require('playwright')`).

**Spec:** `docs/superpowers/specs/2026-12-18-calm-overhaul-design.md`

## Global Constraints

- Static site with no build step: plain ES modules, the vendored three.js subset, CSS in one file.
- No balance or mechanics changes. No new content. The prestige films stay exactly as they are.
- Saves must not break; nothing new goes into the game save. Settings live in their own localStorage keys.
- Colour means something: teal (`--cyan`, #5EE0D6) is "you can do something here", gold (`--gold`, #F2C46B) is prestige, everything else is neutral.
- Reduced motion and the no-WebGL fallback keep working.
- Check in a browser at desktop 1440×900 and on a phone-sized screen (Playwright `devices['iPhone 13']`).
- `npm test` passes. `node --test` runs every file under `test/`, so browser scripts never go there.
- Commits end with the session's Co-Authored-By and Claude-Session trailers.

## Review Focus

1. **A prestige film started while Calm is on** must look as it does in Full, then ease back to Calm (Task 4: film parity check).
2. **localStorage that is empty, blocked or holds garbage** (first visit, private mode, old sessions) falls back to Calm with no folds remembered, and nothing throws (Task 2 and Task 4 prefs tests).
3. **Pop-ups that arrive during a film** wait, then show one at a time, still merged, with the backlog capped (Task 1: hold test and browser check).
4. **A layer that unlocks mid-session** (Root appearing while you play) gets its section in the right place, opened, with a dot. The panel does not jump to another tab (Task 2: unlock check).
5. **A narrow phone with a long directive and huge numbers**: every row of the status panel stays on one line and truncates rather than wrapping or overflowing (Task 3: iPhone SE check).

## Browser checks

Every task's browser check uses the same harness:

- Serve the repo root with `python3 -m http.server 8080`.
- Write the check script as a scratchpad `.cjs` (never committed).
- Launch Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`.
- Seed a save: open `/README.md`, `import('/js/game.js')`, build `G.newState(fields)`, assign `owned`, and write `G.serialize(s)` to `localStorage[G.SAVE_KEY]`. Then open `/`.

There are three seeds:

| Seed | Contents |
| --- | --- |
| **early** | `bank 2e3, all 5e3, owned relay 8, cmos 2` |
| **mid** | `node 6, masks 40, rank 14, bank 3e14, owned relay 60 … annealer 8, relics flake/wire/golden`. Its first slow tick unlocks Curio, Distinguished and Thermal runaway together. |
| **late** | `bank 1e46`, with paradigm, escape, recompile and fork unlocked (`axioms 400, keys 140, constants 30, timelines 12, forks 3, paras ['zeno']`). |

Accept `confirm()` dialogs with `page.on('dialog', d => d.accept())`.

---

### Task 1: Pop-ups one at a time, and the ticker moves into Stats

**Files:**
- Create: `js/notify.js`, `test/notify.test.js`
- Modify: `index.html`, `js/ui.js`, `js/main.js`, `css/style.css`

**Interfaces:**
- Produces from `js/notify.js`:
  - `class ToastQueue { constructor(max = 4); push(item); next(): item | null; get size(): number }`. An item is `{ title?, text?, kind?, names?: string[] }`.
  - `toastLine(item): { title, text }`
  - `class EventLog { constructor(cap = 40); add(msg, t = Date.now()); list(): { msg, t }[] }`, newest first.
- Produces on `UI`:
  - `achievement(name: string)`
  - `toast(title, text, kind)` and `log(msg)`, with the same signatures as today.

- [ ] **Step 1: Write the failing tests in `test/notify.test.js`**

  - `one achievement reads as one line`: push `{ kind: 'ach', names: ['Curio'] }`. Then `toastLine(q.next())` deep-equals `{ title: 'Achievement', text: 'Curio' }`.
  - `waiting achievements merge into one line`: push Curio, Distinguished and Thermal runaway as three `ach` items. Then `q.size === 1` and the line is `{ title: '3 achievements', text: 'Curio, Distinguished, Thermal runaway' }`.
  - `an achievement only merges into the last waiting item`: push ach X, job A, ach Y. Then `size === 3`, and `next()` gives X, then A, then Y.
  - `past its cap the queue drops the oldest waiting item`: `new ToastQueue(4)` with six job items titled j1…j6. Then `size === 4` and the first `next().title === 'j3'`.
  - `toastLine passes other kinds through`: `{ title: 'Relic: Flake', text: 'Common', kind: 'relic r0' }` comes back as `{ title: 'Relic: Flake', text: 'Common' }`.
  - `the event log keeps the newest first, up to its cap`: `new EventLog(3)` with a, b, c and d added. Then `list().map(e => e.msg)` deep-equals `['d', 'c', 'b']`.

- [ ] **Step 2: Run** `node --test test/notify.test.js`. Expected: FAIL, because `js/notify.js` is not found.

- [ ] **Step 3: Implement `js/notify.js`.** It has no DOM access. An `ach` push merges only when the last waiting item is also `ach`, by concatenating `names`.

- [ ] **Step 4: Run** `node --test test/notify.test.js`. Expected: PASS, 6 tests.

- [ ] **Step 5: Write the browser check `check-popups.cjs`.** On the mid seed at desktop size, 2.5 s after load:
  - Exactly one `#toasts .toast` exists, and its text starts with `3 achievements`.
  - `#log` is `null`.
  - After clicking `#statsBtn`, `#history li` has at least 3 items, and one of them contains `Achievement: Curio`.

  Run it. Expected: FAIL on today's code (three toasts, and `#log` exists).

- [ ] **Step 6: Wire it in**
  - `index.html`:
    - Delete `<footer class="log" id="log">`.
    - In `#stats`, after `#statList`, add `<h3 class="dlg-sub">Recent events</h3><ol class="history" id="history"></ol>`.
  - `js/ui.js`:
    - `log()` adds to an `EventLog(40)`.
    - `toast()` and `achievement()` push to a `ToastQueue(4)`.
    - A single display loop shows the queue head as one `.toast`, with `<strong>` holding the title and `<span>` the text. It stays 3200 ms, or 1800 ms while others wait, then fades over 300 ms.
    - `setHold(true)` pauses the loop and `setHold(false)` resumes it. This replaces `heldToasts`.
    - `fillStats()` renders the log into `#history` as `<li><span class="when">{fmtTime(age)} ago</span> {msg}</li>`, built with `textContent`.
  - `js/main.js`: in `slowTick`, call `ui.achievement(a.name)` and `ui.log(\`Achievement: ${a.name}\`)` for each unlocked achievement. Call `sfx.achievement()` and `scene?.flash('#F2C46B')` once per tick, not once per achievement.
  - `css/style.css`:
    - `.app` loses the log row: `grid-template-rows: auto minmax(0, 1fr)`, with areas `"top top top" "left stage right"` and bottom padding 16px.
    - Remove the `.log` rules (desktop and phone).
    - Set `.toasts` to `bottom: 16px`.
    - `.toast` becomes one line: flex, `white-space: nowrap`, and a span that ellipsises.
    - Style `.history`: dim `.when`, at most 40vh with scrolling.

- [ ] **Step 7: Run** `check-popups.cjs` and `npm test`. Expected: the check passes, and all tests pass (50 existing + 6 new).

- [ ] **Step 8: Commit**: `git add js/notify.js test/notify.test.js index.html js/ui.js js/main.js css/style.css && git commit -m "Show pop-ups one at a time and move the event ticker into Stats"`

### Task 2: Badge dots and one Prestige tab

**Files:**
- Create: `js/prefs.js`, `test/prefs.test.js`
- Modify: `index.html`, `js/ui.js`, `css/style.css`

**Interfaces:**
- Produces from `js/prefs.js`:
  - `FOLD_KEY = 'substrate.folds'`
  - `loadFolds(store): Record<string, boolean>`, where true means open.
  - `saveFolds(store, folds): void`
  - `store` is any `{ getItem, setItem }`. Both functions swallow errors.
- Produces on `UI`:
  - `badge(k, on: boolean)` sets the text to `'new'` or `''`.
  - `select('prestige')`
  - `theory()`, `root()` and `beyond()` now return `{ note: string, dot: boolean }`. A note reads like `+3 axioms`.
- Markup: `.sec[data-sec="prestige"]` holds `details.fold[data-fold]` in the order beyond, root, theory, masks. Each has `<summary><span class="fold-name">…</span><span class="fold-note" data-note="…"></span></summary>`.

- [ ] **Step 1: Write the failing tests in `test/prefs.test.js`.** Use a Map-backed fake store.
  - `folds start empty`: `loadFolds(empty)` deep-equals `{}`.
  - `folds round-trip`: save `{ beyond: true, masks: false }`, then load deep-equals it.
  - `garbage reads as nothing remembered`: with the `FOLD_KEY` value `'{oops'`, `loadFolds` gives `{}`.
  - `a blocked store never throws`: with `getItem` and `setItem` both throwing, `loadFolds` gives `{}` and `saveFolds` does not throw.

- [ ] **Step 2: Run** `node --test test/prefs.test.js`. Expected: FAIL, because the module is not found.

- [ ] **Step 3: Implement the fold half of `js/prefs.js`.**

- [ ] **Step 4: Run** `node --test test/prefs.test.js`. Expected: PASS.

- [ ] **Step 5: Write the browser check `check-prestige.cjs`.**
  - **Late seed, desktop:**
    - The visible `.right .subtabs button` texts are exactly Research, Jobs, Prestige.
    - After clicking Prestige, the visible `.fold` `data-fold` order is beyond, root, theory, masks.
    - Every `[data-badge]` text is `''` or `'new'`.
    - `details[data-fold="beyond"]` is open.
    - Open masks, reload, and it is still open.
  - **Early seed:** only the masks fold is visible.
  - **Late seed on iPhone 13:** exactly 5 visible `#tabs` buttons.
  - **Unlock (Review Focus 4):** seed theory-only with `paradigms 1, axioms 5, escapes 0, esc 1e26 - 1e23` and production of about 1e23 FLOP/s. Open Prestige.
    - At first the root fold is hidden.
    - Within 8 s it is visible, placed before theory, and open, with a non-empty `[data-note="root"]` or a dot.
    - The Prestige section is still the one shown.

  Run it. Expected: FAIL.

- [ ] **Step 6: Implement**
  - `index.html`:
    - The right subtabs become Research, Jobs and Prestige (`data-sec="prestige"`, `data-badge="prestige"`).
    - The phone `#tabs` become Build, Cool, Lab, Jobs and Prestige.
    - The four old `.sec` blocks (masks, theory, root and beyond) move unchanged into the four folds.
  - `js/ui.js`:
    - `badge(k, on)` is boolean. Drop the `short` import.
    - `res` is on when `ready > 0`, `jobs` when `idle`, `cool` when throttled and a cooler is buyable, and `relics` when there is a new relic.
    - `prestige` is on when any section has a note or a dot.
    - Section visibility toggles `details[data-fold]` instead of tab buttons. Delete the `select('res')` fallbacks.
    - Note conditions are today's badge conditions, with units. Masks: `+N photomask(s)` when `p >= 1`. Theory: `+N axiom(s)`. Root: `+N root key(s)` or `+N constant(s)`. Beyond: `+N timeline(s)` or `+N spark(s)`.
    - The dot shows when something in the section is affordable and there is no note.
    - **Fold state:**
      - On a fold's first appearance in this session, use the value remembered by `loadFolds(localStorage)`. Otherwise open it only if it is the newest visible fold.
      - User toggles go through `saveFolds`.
      - Ignore `toggle` events caused by these programmatic changes.
  - `css/style.css`:
    - A non-empty `.badge` becomes an 8px teal circle with `font-size: 0`. On phone tabs it sits at top-right.
    - `.fold > summary`: the name is 600 15px in the display font, the note is gold and right-aligned, and a chevron rotates when open. Hide the native marker.

- [ ] **Step 7: Run** `check-prestige.cjs` and `npm test`. Expected: both pass.

- [ ] **Step 8: Commit**: `git add js/prefs.js test/prefs.test.js index.html js/ui.js css/style.css && git commit -m "Merge the prestige layers into one tab and turn badges into dots"`

### Task 3: One status panel under the chip

**Files:**
- Modify: `index.html`, `js/ui.js`, `css/style.css`

**Interfaces:**
- The `#hud` section wraps `#sup`, `#dir`, `.meters` (holding `#mom` and `#focus`) and `#thermal`.
- These are removed: `.dir-head`, `.dir-tag`, `#dirReward`, `.th-nums`, `#thHeat` and `#thCool`.
- `#dir.title` carries the reward and streak text. `#thermal.title` carries `Heat {W} · Cooling {W}`.
- `#dirStreak` shows `Streak N` only while the streak is above 0.

- [ ] **Step 1: Write the browser check `check-hud.cjs`.**
  - **Late seed, desktop:**
    - `#hud` exists and is at most 150 px tall.
    - `.dir-main` is at most 24 px tall.
    - `#mom` and `#focus` share the same top.
    - `#thermal` has a `title` that includes `Heat` and `Cooling`.
  - **Late seed on iPhone 13:** `#tabs` top is at most 0.55 × innerHeight.
  - **Review Focus 5:** with `devices['iPhone SE']`, no element in `#hud` has `scrollWidth > clientWidth + 1`. Also `.dir-text` computes `white-space: nowrap` and `text-overflow: ellipsis`.

  Run it. Expected: FAIL.

- [ ] **Step 2: Implement**
  - `index.html`:
    - The directive is one `.dir-main` row (text, streak, count and the skip button) above `.dir-bar`.
    - The meters sit side by side in `.meters`.
    - `.th-row` holds the label `Heat`, the percentage, the state and the clock slider, above `.th-bar`.
  - `js/ui.js`:
    - `engage()` sets `#dir.title` and the short streak.
    - `update()` sets `#thermal.title`, guarded so it only writes on change.
  - `css/style.css`:
    - `.hud` is one glass panel: `width: min(480px, 100%)`, padding 10px 14px, gap 8px, the `--chamfer` clip, and backdrop blur.
    - Children drop their own backgrounds and margins.
    - Replace `.thermal, .directive, .momentum` in the pointer-events list with `.hud`.
    - Phone: padding 6px 10px, gap 5px, and the app grid rows become `auto minmax(0, 42fr) auto minmax(0, 58fr)`.

- [ ] **Step 3: Run** `check-hud.cjs` and `npm test`. Expected: both pass.

- [ ] **Step 4: Commit**: `git add index.html js/ui.js css/style.css && git commit -m "Fold the directive, meters and heat into one panel under the chip"`

### Task 4: Calm scene effects and the Effects setting

**Files:**
- Modify: `js/scene.js`, `js/cinema.js`, `js/main.js`, `js/ui.js`, `index.html`, `js/prefs.js`, `test/prefs.test.js`

**Interfaces:**
- Produces from `js/prefs.js`: `FX_KEY = 'substrate.fx'`, `loadFx(store): 'calm' | 'full'` (the default and any unknown value give `'calm'`), and `saveFx(store, fx)`.
- Produces on `Scene3D`:
  - `bloomFull`: 0.5 on desktop, 0.4 on mobile (today's strength).
  - `setCalm(on: boolean)`
  - `flash(hex, big = false)`
- `Cinema` uses `sc.bloomFull` as `bloom0`.
- Produces on `UI`: `setFx(fx)`, plus the hook `h.setFx(fx)`.
- `index.html` ships `<body class="calm">`. JS removes the class for Full.

- [ ] **Step 1: Write the failing tests in `test/prefs.test.js`.**
  - `effects default to calm`: `loadFx(empty) === 'calm'`.
  - `effects remember full`: after `saveFx(store, 'full')`, `loadFx(store) === 'full'`.
  - `unknown effects read as calm`: with the `FX_KEY` value `'loud'`, the result is `'calm'`.
  - `a blocked store reads calm`: with `getItem` throwing, the result is `'calm'`.

- [ ] **Step 2: Run** `node --test test/prefs.test.js`. Expected: FAIL, because `loadFx` is not exported.

- [ ] **Step 3: Implement `loadFx` and `saveFx`.** Then run it again. Expected: PASS.

- [ ] **Step 4: Write the browser check `check-fx.cjs`.**
  - **Mid seed, desktop:**
    - `body.calm` is set by default.
    - In Stats, `#fxSeg [data-fx="calm"]` is `aria-pressed="true"`.
    - Measure the mean HSL saturation of a screenshot of clip `{ x: 420, y: 200, width: 130, height: 360 }`, which is wafer and dust beside the chip. Decode it in the page through an `Image` and a canvas.
    - Click Full, wait 1.5 s and measure again. Calm must be at most 0.6 × Full.
    - Reload: `body.calm` is still off and `localStorage['substrate.fx'] === 'full'`.
  - **Film parity (Review Focus 1):**
    - In Calm and then in Full, install the clock and `pauseAt`.
    - Start the node shrink from the masks fold and run the clock for 2.5 s.
    - Measure the mean saturation of the whole viewport. The two must differ by at most 15%.
    - After the film ends (click to skip, then 2 s), Calm's background saturation is back within 15% of its pre-film value.

  Run it. Expected: FAIL.

- [ ] **Step 5: Implement**
  - **`js/scene.js`** (name the new state `calmFx` and `calmK`, because `this.calm` already counts quality frames):
    - `render()` eases `calmK` by `Math.min(1, dt * 4)` toward `calmFx && !this.cine ? 1 : 0`.
    - While `!this.cine`, it sets `bloom.strength = bloomFull * (1 - 0.5 * calmK)` and feeds `calmK` to the `uCalm` uniforms.
    - **Wafer shader:** blend toward one tint, `c = mix(film(...), vec3(0.50, 0.58, 1.0), uCalm)`, and scale the twinkle term by `1.0 - 0.7 * uCalm`.
    - **Dust shader:** halve the count by fading, not popping, and tint:

      ```glsl
      float pick = fract(sin(dot(aSeed.xy, vec2(12.9898, 78.233))) * 43758.5453);
      vFade *= 1.0 - uCalm * (1.0 - smoothstep(0.46, 0.54, pick));
      vColor = mix(color, vec3(0.62, 0.68, 1.0) * (0.55 + 0.45 * max(color.r, max(color.g, color.b))), uCalm);
      ```
    - **`flash(hex, big)`:**
      - When `calmFx && !big && !this.cine`, it returns without flashing.
      - Otherwise `glow = calmFx && !this.cine ? 0.6 : 1`.
    - **`shock(cx, cy, big)`:**
      - When `calmFx && !big && !this.cine`, it skips the ring mesh but keeps `kick`.
      - Calm big rings grow to at most 0.3 (today 0.6).
  - **`js/cinema.js`:** `this.bloom0 = sc.bloomFull`.
  - **`js/main.js`:**
    - Use `fx = loadFx(localStorage)`.
    - `applyFx()` toggles `body.calm`, calls `scene?.setCalm(fx === 'calm')` and calls `ui.setFx(fx)`. Run it once after the UI is built.
    - The hook `setFx(v)` saves, applies and plays `sfx.ui()`.
    - Pass `big = true` to `scene?.flash` for:
      - a supernova;
      - a manual prestige flash in the `!scored()` branches (shrink, paradigm, escape, recompile, fork and apotheosis);
      - a resolved paradox;
      - a passed stress test;
      - the relic splash;
      - a discovery.

      Every other flash, including automated prestige, stays small.
  - **`index.html`:** add `class="calm"` on `<body>`. In `#stats`, after the volume slider, add a `.fx-row`: the label `Effects`, then `<div class="seg" id="fxSeg" role="group" aria-label="Effects">` with `type="button"` options Calm and Full (`data-fx`, `aria-pressed`).
  - **`js/ui.js`:** bind `#fxSeg` clicks to `h.setFx`. `setFx(fx)` sets `aria-pressed`.

- [ ] **Step 6: Run** `check-fx.cjs` and `npm test`. Expected: both pass.

- [ ] **Step 7: Commit**: `git add js/scene.js js/cinema.js js/main.js js/ui.js index.html js/prefs.js test/prefs.test.js && git commit -m "Add the Effects setting with a calmer scene by default"`

### Task 5: The Calm look

**Files:**
- Modify: `css/style.css`: a block at the end, every rule under `body.calm`.

**Decisions (values pinned):**

- **Tokens:** `--act: var(--cyan)`, `--prestige: var(--gold)`, `--warn: #FF7A59`, `--meter: #AEB8E8`.
- **Glow:** under Calm no rule carries a coloured `text-shadow`, `box-shadow` or `filter: drop-shadow`. Dark legibility shadows stay.
- **Header:**
  - The wordmark is solid `--ink`. The bank unit and the hand rate are dim.
  - The rate is ink, and gold during overdrive.
  - The rank number is ink, and the XP fill is `--meter`.
- **Panels:**
  - The panel edge is `var(--line)`.
  - The subtab underline and the selected phone tab are ink, and the phone tab border is `var(--line)`.
- **Hardware and cooling rows:**
  - `body.calm .gen { --c: var(--act) !important }` overrides the inline per-tier colours.
  - Unaffordable tiers are neutral: dim text on `rgba(140,160,255,0.1)`.
  - `.gen-owned` is ink at 24px. The costs are ink.
- **Research:** costs are ink. `.up.can` keeps its teal stripe.
- **Prestige spend lists:**
  - All `.perk-cost` variants (thm, exp, law, br, echo) are gold, and `.can` stripes are gold.
  - Hover is `rgba(242,196,107,0.07)`.
- **Prestige cards:**
  - Every `.shrink` variant uses `rgba(140,160,255,0.06)` with `box-shadow: inset 2px 0 0 var(--prestige)`.
  - `.primary` is solid gold.
- **Jobs:**
  - Running rows have a teal stripe, a solid teal bar and no stream animation.
  - A running stress test has a `--warn` stripe.
- **Status panel:**
  - The heat fill is solid `var(--heat)`: `--meter` when ok, `#E8B45C` when warm and `--warn` when hot, with no blink.
  - The directive, superposition and stripes are teal.
  - The momentum and focus fills are `--meter`, and gold during overdrive, with no stream or pulse animation.
- **Overlays:**
  - Buffs are neutral pills: `rgba(14,20,52,0.85)` with ink text. The flare buff has a teal left border, and overdrive has gold text. No pulse.
  - `.od-edge` peaks at opacity 0.5, with no animation.
  - The combo is ink at 30px.
  - A splash `b` is 30px ink. Gradient text is removed, and relic splashes keep `--c`.
  - Splashes use a fade-only `splash-calm` keyframe lasting 2.2 s.
  - Float numbers lose their glow, and crits are ink at 24px.
- **Toasts:** a neutral stripe and an ink title. Relic toasts keep the rarity colour on the stripe.
- **Controls and dialogs:**
  - The range track is `rgba(140,160,255,0.35)`, and the thumb has no glow.
  - The pressed `.seg` is ink on deep.
  - Earned achievement gems are gold, and relic gems have no glow.

- [ ] **Step 1: Write the browser check `check-calm.cjs`.** Use the late seed at desktop size, with Calm, and open Prestige.
  - These all compute `background-image: none`: `.wordmark`, `#shrinkBtn`, `.th-fill`, `#momFill`, `#xpFill`, `#dirFill`.
  - `.wordmark` color is `rgb(226, 232, 255)`.
  - `#shrinkBtn` `background-color` is `rgb(242, 196, 107)`.
  - The first `.gen-owned` has `text-shadow` set to `none`.

  Switch to Full, and `.wordmark` and `#shrinkBtn` get a `linear-gradient` background again.

  Run it. Expected: FAIL.

- [ ] **Step 2: Write the Calm block.**

- [ ] **Step 3: Run** `check-calm.cjs`. Expected: PASS. Then take screenshots of early, mid and late on desktop and phone, in Calm and in Full, and look at all 12.

- [ ] **Step 4: Commit**: `git add css/style.css && git commit -m "Give the Calm look one meaning per colour and drop the glow"`

### Task 6: Docs, full check and pull request

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update the README.**
  - Feature list:
    - The Effects setting: Calm by default, Full for today's look, saved on this device.
    - The single Prestige tab with collapsible layers.
    - Recent events in Stats.
  - File table: add `js/notify.js` (toast queue and event history) and `js/prefs.js` (local settings).

- [ ] **Step 2: Run** `npm test`. Expected: all tests pass.

- [ ] **Step 3: Run a smoke check** over early, mid and late, on desktop and on iPhone 13.
  - No console errors.
  - `reducedMotion: 'reduce'` loads with `body.calm` set and no errors.
  - Launching with `--disable-3d-apis` (no WebGL) falls back to the flat die with no errors.
  - A manual node shrink plays its film and leaves `body.calm` set.

- [ ] **Step 4: Commit, push and open a draft PR.** Mark it ready and squash-merge once "Build and Deploy Job" passes.
