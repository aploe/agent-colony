# Coding standards

Read during code review. Judgement rules only — mechanical rules live in lint/CI.

## Data truth (`src/sources/*`, `src/collect.mjs`)

- **Unknown stays unknown** — a value that cannot be determined is `null` in the state and `—` in the panel; missing sidecar fields (e.g. a subagent without `name`) stay `null` instead of being guessed from the prompt. Why: the map is a dashboard people act on; a plausible wrong number is worse than a gap.
- **No state of our own** — Git and `~/.claude/` are the truth; the only writer is the status hook, its files are ephemeral, and the reader validates them independently (PID + `procStart`). View state in `localStorage` is fine; a database, a derived file or a vault write is a defect. Why: every own-state design considered missed crashes, the exact case the map must show.
- **A hex is a Git repo root** — rollup via `--git-common-dir` (a worktree is not a project; `--show-toplevel` returns the worktree); a satellite's `parentId` is the immediate parent, not the root; vault data only ever yields a link, never colour, position or state. Why: the rejected "one field per project dir" produced worktree and dead-folder noise.
- **Encode forward, never decode** — compare encoded project-dir names by encoding the candidate path; the encoding maps `/`, `_` and `.` to `-` and is lossy. Keep both resolution paths (transcript cwd ascent and filesystem descent). Why: each path alone silently dropped a project with 88 transcripts.
- **Activity comes from record timestamps** — age and state come from the `timestamp` of the newest role record; mtime is only the pre-filter that saves reads. Why: one `sed -i` bulk rewrite showed 271 agents, 149 "waiting".
- **Transcripts are read by tail only** — mtime-filtered, tail window, widened (up to 1 MB) only until a role record appears. Why: single files reach 9 MB and one `prompt_snapshot` line can be 160 KB.
- **The transcript's project dir assigns an agent; cwd is the fallback** — and a subagent's parent comes from its directory (`<sessionId>/subagents/`), not from `rec.sessionId`. Why: a `cd` inside a session rewrites every later record's cwd; `rec.sessionId` in a subagent is the parent's id.
- **Open tool call ≠ pending question** — an open call is identified by a `tool_use` id without `tool_result` (`stop_reason` sits on every line of the message), and it belongs to a prompt only if it is not newer than the hook's `since` (+2 s tolerance). Why: a figure stayed orange 50 minutes on an unrelated later call.
- **`decideState()` order is deliberate** — registry status first for open main sessions (`busy`/`shell`, `waiting`, `idle`); any other status falls through to the old hook and heuristic branches unchanged; an open `AskUserQuestion`/`ExitPlanMode` still wins; registry `idle` keeps the yellow/grey rule without a time cap. Transitions move one step at a time. Why: copying another tool's "idle → grey after N min" would have greyed five live sessions; two sequential `if`s once jumped `stale` straight to `active`.
- **A registry file proves nothing alone** — liveness needs `procStart` against `/proc/<pid>/stat`; a torn or unreadable registry read is treated like a missing row and ridden out for the grace period. Why: 18 of 28 files belonged to dead processes; a torn read once ended a held request as if answered.
- **Directory walks follow symlinks once** — `stat` (not `Dirent.isDirectory()`), with a realpath seen-set seeded with the base; dotdirs/`node_modules`/`vendor` skipped, cap honoured and reported as `capped`. Why: symlinked sub-repos went undiscovered.
- **A collapsed container carries its children's Git state; expanded it aggregates nothing.** Why: otherwise collapsing hides the very state satellites exist for.
- **Measure before optimising** — Git is the expensive source (cached separately), walk the tree once, `stat` in parallel; a performance claim needs an interleaved measurement with warm-up discarded. Why: the suspected vault cost 4 ms, Git 435 of 530 ms.

## Server, hooks and the channels back

- **The server never decides a permission request** — it answers only a request it holds, only as the direct result of a click naming it; everything else and every internal error gets "no decision" at once; nothing of a request is logged or written; held requests live in memory only. Why: a wrong automatic decision executes a command the user never approved.
- **Answer controls are live only while state is fresh** — off while `/api/state` fails, with the 500 ms click guard after a block appears or moves; options are answered by index from the request's own labels. Why: final-review finding; a click on stale controls answers the wrong thing.
- **Every route that acts or carries detail checks where the request came from** — loopback bind by default, Host check on `/api/state` and `/api/open-session`, own `Origin` plus `content-type: application/json` on browser POSTs, paths only from our own collection, ids checked against their form, `execFile` never a shell. A generic exec route stays out. Why: `/api/state` carries held commands in full (DNS rebinding); a foreign tab arrives as 127.0.0.1 through WSL forwarding.
- **`hooks/session-status.sh` runs in every session on the machine** — it knows no config and must stay harmless when the server or its directory is missing; the reader owns validity. Why: a hook defect breaks sessions in every project, not just this one.
- **Opening VS Code targets one known window** — the URI carries `windowId`; no `code -r`; refuse when two windows or two known folders share a basename. Why: without `windowId` the extension started a fresh instance in a foreign project; `-r` took another window's folder away.
- **Installers and server scripts touch only what they own** — back up settings before writing, recognise the own entry by URL path and port, stop a server only by its port/PID and only when it runs `src/server.mjs`. Why: name matching killed the calling shell and other sessions' servers three times.

## Renderers and module graph (`public/`)

- **Both renderers show the same signals** — a signal changed in 2D or 3D changes in the other, or the diff states it is 3D-only cosmetics. Why: otherwise one of them lies.
- **Signal colours are reserved** — `COLORS` belong to signals; ground, terrain and kit material never borrow them; dry relief changes brightness only; family is shown by shape (silhouette, bridge), never a third colour, and the family dot is DOM only. Why: fill = activity and rim = Git must stay unambiguous.
- **One source per decision** — skins answer `role()` (never file names; `null` in `clean`); which scatter class appears is decided only by the palette's colour keys; a HUD counter's key is its label key. Flag any second list that repeats such a decision. Why: parallel lists drift.
- **Keep the cut** — `view.mjs` computes, `map.mjs` draws (`fitView`/`animateView`/`resize` stay there); shared mutable state lives on `app`, not `export let`; Lit carries no app logic, Shoelace supplies mechanics and `colony.css` the look. Why: keeps the graph acyclic and state writable for importers.
- **`layout()` mutates `q`/`r`/`hidden` in place; `dryLayout` returns copies and never writes anchors.** Why: `app.selected` and other references must stay valid.
- **Positions go through `hexCenter(h, now)`** — for drawing and hit-tests alike, and every hex reader guards `hidden`; exceptions are deliberate: `fitTarget`/`hexTarget` use targets, the silhouette is skipped during a move. Why: a click during the 400 ms reorder must hit what is drawn.
- **What must stand still on collapse reads `expandedSpots(p)`**, not actual positions. Why: collapsed children share the container's cell; 99 of 478 scatter pieces vanished.
- **The world bends, the layout does not** — anything projected outside the shader (CSS2D labels, popup anchors, raycasts) goes through `bend.drop`/`bend.place`. Why: labels otherwise float above lowered hexes.
- **Frames on demand** — 2D redraws only when something pulses or moves; 3D runs continuously only while figures animate; no `enableDamping`. Why: an always-rescheduling tick burns CPU in every open tab.
- **Canvas state is scoped** — `save`/`restore` around `lineCap`, `globalAlpha`, `setLineDash`, `font`. Why: leaked state corrupts the next frame.
- **Text fits its hex at its height** — clamp with `halfWidthAt`, break at hyphens, keep the band above the label plate for the skyline and figures below the centre; a new language file is checked in a screenshot at the narrow keys. Why: plates reached into neighbour hexes; a French status line was cut off.
- **Labels come from `t()` at draw time** — no text table in a drawing module. Why: a module-level table fills before the language file has loaded.
- **Async UI setters re-check after `await`**, and shared view state (`app.hover`, `app.chipHover`) is cleared on renderer `unmount()`. Why: double "Kit" clicks fired every rebuild hook twice; the other renderer drew a foreign hover.
- **Instance bookkeeping is explicit** — moving `InstancedMesh`es set `frustumCulled = false` and recompute bounds after `sync`; mesh identity comes from `userData.kindIndex`, not group order; a clone from `skin.role(...).make()` is already scaled; unsigned hashes shift with `>>>`. Why: each produced culled platforms, wrong models or negative positions.
- **Dynamic values in HTML strings go through `escapeHtml`** (panel, HUD, hover cards). Why: the panel now shows held commands and paths verbatim.
- **CSS rules beside id selectors need the id anchor** (`#panel …`, `#legend …`). Why: plain class rules lost silently to `#panel ul`, `#legend i`.
- **The double `pointerup` on double-click stays** — no click timer. Why: a timer makes every single click 250 ms slower.
- **Every asset is listed in `LICENSES.md`** (CC-BY also in the legend credits), including external textures a model references. Why: licence obligations; missing textures render white.

## Dependencies, config and docs

- **A new package needs a reason in the commit body** — collector and server stay on Node stdlib, no build, no bundler; `three` and Shoelace are the accepted exceptions. Why: "more convenient" is not a reason.
- **Neutral defaults in `config/colony.config.json`, personal values only in the local file** — every key the frontend reads has a default. Why: a checkout without the local file silently showed the wrong colony.
- **A changed `/api/state` field updates every consumer and `docs/STATE.md`**; any doc claim in the diff is backed by code. Why: docs are the next session's instructions; a stale grey-after-90-min rule survived in STATE.md.
- **Nothing personal in the public tree** — no real paths, project, customer or vault names in code, comments, tests, fixtures or messages; README images only from the pseudonymising screenshot tool. Why: the leak check cannot read images or unknown names.

## Evidence a change must carry

- **Real data over fixtures** — `tests/` holds only pure functions of their input; any source reading `~/.claude` or a repo is checked against real data, and a source refactor compares old/new interleaved (old → new → old) with the old tree from `git archive`, never `git stash`. Why: every bug so far came from real data shapes; the stash stack is shared across sessions.
- **A renderer change comes with an image someone looked at** — own screenshot via `scripts/drive.mjs` on a throwaway server. Why: four bugs were visible only in the picture.
