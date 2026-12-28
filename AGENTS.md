# Project instructions

- Commit completed work locally in small incremental commits. Only push to `main` when the user explicitly requests it for that push.
- Pull requests are optional; create one only when explicitly requested or when review is needed.
- Never merge a pull request without individual, explicit user approval.

## Save compatibility

- Older saves do not need to keep working until the user says otherwise. Write no migrations, old-save fallbacks or checks that load older saves for new work.
- Saving and reloading a game made with the current version must stay reliable.
- This is not permission to delete or overwrite anybody's saved villages.

## UI platform scope

Prioritize the desktop game experience. Solar Friends is a game, not a website; mobile support is not required. Do not add mobile-specific layouts, touch adaptations, or phone viewport checks unless explicitly requested.

## Landing work

Sessions work on a `claude/*` branch in a worktree. Keep changes local until the user requests a push to `main`. For an authorized push, follow these steps.

1. Commit on the branch.
2. `git fetch origin && git merge origin/main` (merge, don't rebase; other sessions are pushing too).
3. Run `npm run check:changed`, then `git push origin HEAD:main`.
4. Netlify builds and deploys `main` only; deploy previews and branch deploys are off because build minutes are limited, and every push to `main` spends some. A push is not proof of publication: compare the live `/v2/build-info.js` revision with `main`, and for releases run `scripts/check-production-release.mjs`.

Batch verified changes for the next authorized push to conserve Netlify build minutes.

## Where things live

The playable game is `web/v02/weekend/` (served at `/v2/`; the folder name is historical). It is plain JavaScript with no build step. Other routes are in the README.

- **Simulation** (`simulation.js`, headless, deterministic: no randomness or clock reads).
  - **Per-tick behaviour:** one tick runs `TICK_STEPS` in order, sharing `ctx = {dt, sys}`. Add a step there, or call your subsystem from the step it belongs to. A before/after message diff stays inside one step.
  - **Slow steps:** steps marked `SLOW` in `TICK_STEPS` (upkeep, utilities, crops, stores, planners) run every tick in play, but Advance days hands them a whole game second every tenth tick (`tick(s, dt, slowDt)`). A slow step must give the same result either way, near enough; anything a resident needs within the same tenth of a second belongs in a step that is not slow.
  - **Resident behaviour:** each resident's turn is `residentTurn`, a priority ladder in which each `continue` ends the turn. Construction is its last rung, `constructionTurn`.
  - **Production jobs:** `operationalWork`, with `waterOperation` and `returnOperation` split out.
  - **Saves:** `restore()` returns null for a bad save. `restoreWithReason()` says which check failed, so use it when a save won't load. Add a validator to the named list near the end of `restoreState`.
  - **Checked once a tick:** the project list, the utility nodes and the navigation cache are compared with the state in full on a tick's first use and trusted for the rest of it (`wild-land.js`, `prepareNavigation`). So inside a tick: add a project with `push` or replace `s.projects` (never reorder or swap one in place), call `nodesChanged` after adding or deleting a utility node, and call `invalidateNavigation` after anything but finishing or cultivating a site changes where walkers can go. `tick(s, dt, slowDt, true)` promises that nothing touched the state since the last tick, which skips even the first comparison; Advance days and a frame owing several ticks use it.
  - **Per-tick loops skip wild trees:** a new plot is hundreds of trees and a handful of anything else, so loops over projects and utility nodes use `tendedProjects()` and `nodeIndex().live` from `wild-land.js`. Its header lists what that assumes about trees; `verify-v02-wild-land.mjs` plays villages with the shortcuts on and off and compares the saves. A loop that concerns only a few kinds of site walks `sitesWhere(s, defs, test)`: the tended projects that pass a test, remembered until the project list changes. Make the test once at module level and let it read only what a project keeps for life (its key and bill of materials); the loop still checks the kind itself, because with the shortcuts off it is handed every project. A new list needs a site of each of its kinds in that check.
  - **Route search:** `route()` skips work a saved game cannot show (neighbours already reached for less, roads found by cell, closed pockets remembered, the search for a site too far away put off until somebody walks there), so the golden saves pass even when one of these is wrong. They switch off with `setWildShortcuts(false)` too; `verify-v02-route-shortcuts.mjs` asks the same ways of two copies of a village, on and off. A new shortcut in the search goes behind that switch and into that check.
  - Subsystems live in their own modules (`weather.js`, `cultivation.js`, `infrastructure.js`…). They must never import `simulation.js`; there are no import cycles.
- **Presentation** (`game.js`, one big module whose top-level variables are shared state).
  - **HUD:** `renderUI` calls one `render…` function per HUD area. Add a new area as its own function and call it there; `refreshUI()` forces a redraw.
  - **Models:** `compactModel` leaves one mesh per material; `mergeTreeColours` (`natural-look.js`) then bakes a wild tree's colours into its vertices, so a tree is one mesh whose material colour is white. Anything that recolours a tree must write its `color` attribute, as `shapeTree` does.
  - **Animation:** `frame` steps the simulation, then calls one function per kind of animation (`animateResidents`, `placeVehicles`, `animateBuildings`, `updateSkyAndShadows`…).
  - **URL flags:** `url-flags.js` lists every URL flag; a preview scene goes in `PREVIEWS`.
  - **ⓘ hints:** `hint-texts.js` holds the words. Put `data-hint="id"` on a heading and `hints.js` adds the button; `BUILDING_HINTS` maps a building kind to its hint. When a rule changes, change its hint too, and take numbers from the constants. `verify-v02-hints.mjs` checks that ids match and texts stay short.
  - **Shared meshes:** what stands still (buildings, trees, roads, wild plants) is drawn from a few shared meshes by `static-batches.js`. The models stay for clicks and measuring, but their painted pieces no longer draw themselves. After a model is built, moved, turned or resized call `staticBatches.place(model)`; `relight(model)` after its windows or lamps change colour; `discard(model)` before it is thrown away. Repainting or reshaping a placed model does nothing: build a new one. Its header says which pieces are copied. `verify-v02-static-batches.mjs` builds every model both ways.
  - **Village layout:** `syncBuildings` works out road joins, yards, ground shading and wild plants only when `watchLayout` (`layout-watch.js`) says something was placed, moved, finished, felled or removed. If they come to depend on anything else about a project, add it there; `verify-v02-layout-watch.mjs` checks every kind of change.
  - **Interface pictures:** `ui-art.js` draws the small pictures many to a sheet and reads them back from the graphics card together, because each read stops the game. Pictures in view are drawn first and read at once; the rest wait for a full sheet or a lull. `verify-v02-ui-art-browser.mjs` compares one picture in eight with the card's own drawing and counts the reads.
  - **Management screens:** `SCREENS` in `management.js`. A new screen also needs both `data-manage` button rows in `index.html` and a binding in `keyboard-shortcuts.js`; `verify-v02-screens.mjs` checks that they agree.
- **Some checks read hub source text** and must change when that code moves:
  - `verify-v02-keyboard-shortcuts.mjs` reads `shortcutActions` in `game.js`.
  - `verify-v02-resident-picking.mjs` appends code that uses `game.js`'s top-level `controls`, `actors`, `camera` and `THREE`.
  - `verify-v02-world-settings.mjs` and `verify-v02-save-slots.mjs` match the reset code in `game.js`.
  - `scripts/profile-v02-release.mjs` swaps `game.js` wholesale.

## Verifying a change

```sh
npm run check:quick     # while iterating: owned checks plus a smoke set, seconds
npm run check:changed   # before pushing: every check whose imports reach your changes
npm run build:site
```

- Only one check run works at a time on this machine. A run from another worktree waits, which is normal. Run a single check with `node scripts/<name>.mjs`.
- UI changes need a rendered look. Use the browser checks, and for HUD refactors `node scripts/ui-snapshot.mjs --record/--compare`.
- Simulation refactors must be proven byte-identical with `node scripts/golden-sim.mjs --record` before and `--compare` after (`--quick` for a fast pass).
- Advance days speed: `node scripts/benchmark-v02-advance-days.mjs --record artifacts/advance-days.json` before a change and `--compare` after. It also says whether the final save is the same.
- New checks build their state with `scripts/fixtures.mjs`: `village()`, `addSite()`, `advance()`, `advanceUntil()`, `seedSave()`. Checks about the arrival, opening or camp choice build their own.
- A failing historical check may encode an older design decision. Investigate it before changing or deleting it, and say which you did.

## History is not the spec

Dated documents and evidence are records, not current behaviour: everything under `docs/balance/`, `docs/playtests/`, `docs/releases/` and `docs/v02/`, and the review captures in `.github/*/`. The root `.ignore` keeps them, vendored Three.js and generated exports out of search results; `rg -uu` searches everything. The current behaviour is the code, `web/v02/weekend/README.md` and the undated docs in `docs/`.
