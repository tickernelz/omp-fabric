# Changelog

## 1.29.2

### Changed

- Development and CI now run against OMP 19.8.0 (the `@oh-my-pi/*` dev pins moved from 19.2.1). The peer range stays `>=19.2.1`.
- On OMP 19.5 and later, which removed the bash `async` parameter, the guidance tells the model to start a background job by ending the command with `&`; the call returns at once with `details.backgroundJobs`, and `omp.wait()` collects the result. Hosts before 19.5 keep the `async: true` guidance. `docs/providers.md`, the `fabric-exec` skill and the `executor.autoBackground` setting text describe both.

### Fixed

- Memory recall did not find sessions of a project under the temp root when the temp root sits inside home (Windows `%USERPROFILE%\AppData\Local\Temp`) on OMP 19.8, which checks the temp root first and writes those sessions under `-tmp-...`. Fabric now names the directory the same way and keeps the home-relative name as a superseded one, so sessions an older OMP wrote there are still found.
- A `[took Ns]` line is removed from settled `omp.bash` output only where the host puts it, at the start of a notice block after the output; a line the command printed itself is kept.

### Notes

- Host-facing tests (20 files) run green on both host generations: 461 passed and 7 skipped with OMP 19.8.0 packages, 468 passed and 2 skipped with 19.2.1. Background-job tests run the `async: true` path or the trailing `&` path, whichever the host supports.


## 1.29.1

### Fixed

- Fabric failed to load on OMP 19.5.0 and later with `Export named 'cfgAsyncEnabled' not found in module '...@oh-my-pi/pi-coding-agent/tools/settings'`. OMP 19.5.0 removed the `async.enabled` and `bash.autoBackground.*` settings and always runs background jobs. Fabric now reads `async.enabled` only on hosts that still register it, and it stops passing either setting to hosts that reject them as unknown (`Unknown setting "async.enabled"`). On those hosts Fabric sets the tool session's `timedPromotion` from `executor.autoBackground`, so a foreground `omp.bash` call stays in the foreground by default, as before.
- A nonzero `omp.bash` exit is recognised again on OMP 19.3 and later, where the host ends the output with `[exit code N]` in place of `Command exited with code N`. The `[took Ns]` timing notice is removed from the settled output, as `Wall time:` was before.
- `check:host-imports --binary <omp>` checked only that each `@oh-my-pi/*` specifier exists in the binary. The imported names were checked against the packages pinned in this repository (19.2.1), where `cfgAsyncEnabled` still exists, so the gate passed against a 19.5+ binary. The check now loads a probe extension inside the given binary (`omp --mode rpc`, no model call, under 2 s) and checks every specifier and named import there. CI runs it against the latest OMP release binary on Linux.

### Notes

- Measured: `check:host-imports --binary` on the 1.29.0 build fails on omp 19.6.1 and 19.8.0 (`no export cfgAsyncEnabled`) and passes on 19.4.6; on this build it passes on all three.
- Live: `omp -p` on omp 19.8.0 with the 1.29.0 build as `--extension` fails with the error above; with this build `fabric_exec` returns `omp.bash` output on 19.8.0 and on 19.4.6.
- Still open on OMP 19.5 and later: the bash tool no longer takes `async`, so `omp.bash({ async: true })` runs in the foreground there, and the guidance still describes `async: true`.


## 1.29.0

### Added

- `agents.run()` and `agents.spawn()` can use existing OMP Markdown agent definitions by name, without copying them into `fabric.json`. Optional `agents.roles` entries override the OMP definitions.
- Role models, including host aliases such as `@smol`, take precedence over the current OMP model unless the call explicitly supplies a model.
- Fabric passes host model role aliases through to OMP workers so OMP can use the selected role’s retry chain.
- Add the default-off `judgment.gates.modelTier` setting. It lets Judge select an OMP model role for an unpinned delegation and preserves the normal route if the suggestion cannot be used.

### Changed

- The `before_agent_start` handler no longer joins the host's system prompt parts into one string. It keeps every part as it is and in order, restores the skills section inside the one part that carries it (or appends it as an extra part when none does), and adds Fabric's guidance as a separate trailing part, only when there is any. Provider prompt caching places breakpoints between parts, so a part that changes per turn, such as recalled memories, no longer invalidates the cached prefix before it. The guidance used to be glued onto the end of the joined prompt, which made the whole prompt one part that changed whenever any piece did.

### Fixed

- The durable resident host, and any child that loads the Fabric extension with an empty tool allowlist, failed to start on OMP 19.2.0 and later (#31). The launcher passed `--no-tools` together with `--extension`, which the host refuses ("--no-tools cannot be combined with --extension, -e, --hook, or --trusted-extension"). They now pass `--tools=`, which removes the built-in tools and keeps the extension's own. The durable residency E2E is skipped in CI, so the failure went unnoticed.
- Schema enforce mode no longer fails startup with `Fabric provider component manifest mismatch. Missing: extensions.` Enforce mode keeps the captured-tool catalog private to the `omp` adapter and does not install the `extensions` provider, but the startup manifest still expected `extensions` whenever that catalog existed. The install and the expected-providers list now share one condition, so enforce mode expects `extensions` only when it is installed. Other schema modes are unchanged (#30).
- A host that passes `systemPrompt` as one string made the `before_agent_start` handlers throw `event.systemPrompt.join is not a function`. A string is now read as a single prompt part.

### Notes

- Cache measured on an Anthropic API-key session (claude-sonnet-5-5, host 19.4.1, one run per cell): a new session inside the cache TTL with a different `<memories>` block read 50,142 tokens and wrote 2,954 on this build against 39,014 and 14,029 on `main`; turns of one process were identical. Method and limits in `docs/system-prompt-cache.md`.
- CI: Test green at the merged code: 12373b1 run 46148412469 (#28), bcd6753 run 46154738413 (#29), f655839 run 46760570452 (#32), e3f5124 run 46592271221 (#30), e6081c8 run 46756774537 (#22); fixup heads 77db8c76 run 46853483893, 3424857c run 46853491755, d57deedf run 46853499512, e21256d7 run 46853502669; main 0ebd244b run 46854985636. All green on ubuntu and windows, 2 shards each.


## 1.28.1

### Changed

- OMP 19.2.1 is the minimum host. The peer floor of pi-coding-agent, pi-natives and pi-tui and `MINIMUM_OMP_HOST_VERSION` move from 19.2.0 to 19.2.1, the only host 1.28.0 ran on.
- Captured tools that declare `loadMode: "essential"` stay in the model-facing set in full code mode (#25, reported by @blyzer). `capture.keepEssentialVisible: false` hides them again; Schema enforce mode still keeps `fabric_exec` as the only model-facing tool.
- `fabric_exec` declares `loadMode: "essential"`, so the host never defers it out of the model-facing set (#21, by @UnderCooled).

### Fixed

- A pi-tui module or export missing from the host no longer stops omp-fabric from loading. `term/paint`, `term/widgets`, `term/render`, `term/keymap` and `driver/input/decoder` load through dynamic imports, and each export Fabric calls is checked. When one is missing, Fabric warns once at startup and its views degrade: no mouse wheel scrolling, the default widget keys, keys taken from the host key event, and one notice row in place of a host-drawn preview. 19.2.1 itself dropped an internal pi-tui export (`oneLine` in `term/painters/picker`).
- `ParticipantDirectory.refresh()` no longer hands a caller the refresh that was already running. A caller that had just changed the mesh received a result read before its change; the heartbeat tick raced `tests/participant-directory.test.ts` this way on ubuntu (run 45939865443). A caller now waits for the running refresh and runs one more; the heartbeat still joins the running one.

### Added

- `bun run check:host-imports` (`scripts/check-host-imports.mjs`) lists every `@oh-my-pi/*` specifier and named import in `dist/` and imports each one from the host packages; `--binary <omp>` also checks the module map compiled into an OMP binary. CI shard 1 runs it after the build.

### Notes

- Prompt cost of the #25 change, `omp -p` on 19.2.1 with default full code mode: without an essential extension tool, 24 tools and 96,543 schema bytes before and after; one essential probe tool adds 1 tool and 324 schema bytes, and `capture.keepEssentialVisible: false` brings it back to 24.
- `tests/host-term-fallback.test.ts` fails 3 of its 4 tests with the static imports restored. `omp -p` on 19.2.1 with this build loads without the fallback warning.
- `check:host-imports` on 19.2.1: 83 files, 34 specifiers, 47 names in about 1.2 s, also clean with `--binary` against the installed omp 19.2.1.
- CI: Test run 45940500961 at the code commit ee4e5991 (#27) and run 45938061070 at bb9e8d9a (#21), green on ubuntu and windows.

## 1.28.0

### Changed (breaking)

- OMP 19.2.0 is the minimum host. OMP 19.2 replaced `@oh-my-pi/pi-tui` with a node-based TUI library and stopped re-exporting the old components from the `@oh-my-pi/pi-coding-agent` root, so 1.27.x fails to load there (`Export named 'truncateToWidth' not found`). The peer floor of pi-coding-agent, pi-natives and pi-tui moves from `>=18.4.4` to `>=19.2.0`, `MINIMUM_OMP_HOST_VERSION` from 18.4.4 to 19.2.0, and the host pins from 19.1.1 to 19.2.1. Hosts from 18.4.4 to 19.1.x stay on 1.27.x.
- The dashboard (`/fabric`) and the focused conversation (`/fabric chat`) open as full-screen overlays (`{ overlay: true, fullscreen: true }`). The old pi-tui positioning options (94% by 90% centered for the dashboard) no longer exist on the host.
- The conversation transcript is drawn by Fabric: the host no longer exposes its message, tool and summary components to extensions (none of the 1881 module ids in the 19.2.1 binary is under `pi-coding-agent/ui`). User prompts sit on the user message background, assistant text and thinking go through pi-tui Markdown, a tool with its own `renderCall` or `renderResult` (such as `fabric_exec`) draws itself, and other tools show a compact card with arguments and a result that the tool-expand key unfolds. Images inside tool results are no longer shown there, and `terminal.showImages` is no longer read.
- Mouse wheel scrolling in the conversation reaches Fabric through the host when OMP mouse reporting (`tui.mouse`) is on. Fabric no longer switches the terminal into mouse mode itself; with `tui.mouse` off, a terminal that turns the wheel into arrow keys on the alternate screen scrolls through the line keys.

### Added

- `src/ui/tui/`: Fabric's own row primitives (`TextBlock`, `Stack`, `BlankRows`), a single and multi-line `TextField`, `SelectList` and `SettingsList`. Keys come from the pi-tui widget keymap that OMP keeps in sync with the user's keybindings (`select.*`, `editor.*`), and application actions (`app.tools.expand`, `app.message.followUp`, `tui.editor.pageUp`) from the host `KeybindingsManager`.
- `mountView` mounts a Fabric view as a pi-tui `canvas` node with a role painter and role widget, so key and paste events reach the view, repaints follow a signal, and wheel events reach `handleWheel` through the node's hit region.
- A Fabric view that throws while drawing shows one row, `⚠ Fabric view failed to render: <message>`, and reports the error once per failure streak; a throw while handling a key, paste or wheel event is reported the same way. The host only contains errors of the rows objects it mounts, and Fabric mounts its dashboard and conversation itself.

### Removed

- `src/ui/symbol-theme.ts`, the copied pi-tui symbol table. Styling goes through the host theme (`theme.style("strong", …)` for bold), and diff backgrounds derive from `theme.hex` of `toolDiffAdded`, `toolDiffRemoved`, `toolSuccessBg` and `toolErrorBg`.
- `tests/fabric-exec-transcript-block.test.ts`, which tested the host `ToolExecutionComponent` that 19.2 removed.

### Notes

- Live smoke on OMP 19.2.1 in tmux (160x45): the `/fabric` dashboard overview, topology and detail views, `/fabric settings` with section submenus and search, the approval dialog for `omp.bash` (Allow once ran the call), and `/fabric chat` on a spawned child agent (transcript, PageUp to older activity, the target picker, typing, Escape to close). Headless `omp -p` with 1.27.2 has no `fabric_exec`; this build runs it.
- Frame cost, same workload, median ms per frame from main (19.1.1) to this release: widget 0.0089 to 0.0087, dashboard overview 0.1616 to 0.1665, dashboard detail 0.1268 to 0.1329, conversation of 60 messages cold 0.5507 to 0.5772 and warm 0.3488 to 0.0448. Warm conversation frames with 20 tool results of 80 KB and a 2 MB image fell from 7.6032 to under 0.05 after the transcript block cache moved to input identity with eviction.
- Review: Agent Hendra asked in round 1 for the dashboard view to be disposed on close (its topology animation kept an 80 ms interval alive after closing), for view error containment, and for a cheaper transcript cache; round 2 approved 6a3e1801. Controller seam tests fail without the dispose (13 renders after close) and without the error containment.
- CI: Test run 45935666376 at 6a3e1801 (#26) and main Test run 45936254716 at the code commit 9b885f78, green on ubuntu and windows.

## 1.27.2

### Fixed

- `omp.find` without a `limit`, or with a limit above 200, failed on OMP 19.1.1 with `limit must be a number at most 200 (was 1000)`: the host find shim still defaults to 1000 while `GlobTool` now accepts 1 to 200. Fabric clamps the limit to 1..200 before the host sees it, and the truncation marker reports `resultLimit: 200` when the cap cut results. On 18.x hosts a find without a limit now returns at most 200 entries where the shim default returned up to 1000; 200 is the 19.1.1 host default.
- Bash output spill files were named `undefined-<id>.log` on OMP 19.1.1, which calls `allocateOutputArtifact` without a tool type. They are now named `output-<id>.log`.
- The first activation of an OMP actor exited with `Session "<path>" not found.` on OMP 19, which treats `--session <path>` as a resume request (#17). The worker now creates the session file with a version 3 header through an exclusive write before it starts OMP, and later activations resume that file. Contributed by @raiscui in #18.

### Changed

- Host pins move from 18.20.2 to 19.1.1 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. All 35 `@oh-my-pi/*` specifiers in `src`, `scripts` and `tests` resolve against 19.1.1 except the `pi-natives-` platform prefix, which is built at runtime.
- Four host-facing tests followed 19.1.1: bash lists no `pty` parameter in a session without UI, the artifact root is recreated lazily on the first spill, and a handoff session directory holds a `.<file>.lock.os` next to the `.jsonl`, so `agent-manager.test.ts` and `agents-provider.test.ts` open the `.jsonl` entry. The second of those failed main Test runs 45138005661 and 45138826240 on ubuntu only, where the directory listed the lock file first (#20).

### Notes

- Negative controls: without the clamp 2 tests in `tests/omp-tools-provider.test.ts` fail with the host error, without the name fallback 1 fails, and without the actor session write `tests/worker-e2e.test.ts` fails with `ENOENT`. Each source file was restored byte-identical.
- Host-facing tests on 19.1.1: 14 files, 271 passed, 28 skipped. Live probe on OMP 19.1.1: `omp --mode rpc --session <missing file>` exits with `Session ... not found.`; with the header, `get_state` succeeds and a second spawn resumes the same session id.
- CI: Test run 45136706531 at 59c1cf53 (#19), 45136860746 at 73335a4d and 45138032475 at 453848a0 (#18), 45138882609 at a5d6ebf3 (#20), all green on ubuntu and windows. Agent Hendra approved #18 and #19; #20 is a one-line test change. Main Test run 45139397107 passed at the code commit 69145fc0.

## 1.27.1

### Added

- A `fabric_exec` program that fails after some nested calls finished now gets the output of the last six completed calls in its error text, after the refs line. Each output keeps its first 450 and last 250 characters with a count of what was cut; `omp.bash` style results show their `output` and structured results show JSON. The journal sits in the host bridge, so QuickJS and the Node process executor share it. The line before the outputs reads `(outputs of the last calls follow)` where it used to read `(outputs not returned)`. The durable trace and the persisted execution details do not carry outputs, a program that succeeds is unchanged, and the `agents.handoff` deferral stub is not recorded.

### Notes

- Origin: 397 of 987 failed results in three days of Wardmote transcripts (487 sessions, 38,495 `fabric_exec` calls) ended with `Completed before the outer failure (outputs not returned)`, so a program that read files and then failed on an edit lost what it read. The 1.27.0 notes left this open.
- Not measured: the per-call cost of keeping the journal in programs that succeed (a bounded excerpt per nested call), and the effect on agent behavior. The first check after release is the same count of `outputs not returned` lines in new sessions.
- Review gate: two read-only reviewers passed the commit with no hard findings. Fixed from their soft findings: a throwing getter could have failed a call that succeeded, the handoff stub was recorded as an output, the failure line claimed the latest outputs next to a summary of the first eight calls, and a failing parallel program had no test.
- CI run 43680154757 passed typecheck, build, dead-code lint and the full suite on ubuntu and windows at 8c7d5936.

## 1.27.0

### Removed (breaking)

- The LCM compaction engine and everything built on it. OMP owns compaction again: Fabric registers no `session_before_compact` or `session_before_tree` hook. Gone are the project SQLite context ledger and its summary maintenance, the `lcm.raw:` and `lcm.summary:` addresses and the LCM branch of `memory.recall` and `memory.expand`, the `/fabric lcm` dashboard, the `compaction.engine`, `summaryModel`, `targetContextRatio`, `softThresholdRatio` and `lcm*` settings with their settings rows, `fabric_exec` guest types for LCM recall hits, and the `bun:sqlite` build external.
- The `compact` option of `agents.handoff`. It reused the LCM emergency reducer to write a compaction entry into the handoff session, and the schema now rejects it (`additionalProperties: false`).
- `bun run certify:context` and `bun run benchmark:real-resume`, with their scripts, tests and `docs/certification.md`. Both measured the removed hook. `certify:entropy` stays.

### Changed (breaking)

- Configuration version 6 drops `compaction.engine`, `summaryModel`, `targetContextRatio`, `softThresholdRatio` and every `compaction.lcm*` key when it loads an older file, and removes the `compaction` section when nothing else is left. `compaction.thresholds`, `tokenThresholds` and `hardThresholdRatio` stay and still make Fabric ask the host to compact.
- `compact.status()` no longer returns `engine` or `targetContextRatio`.
- `compact.request` appends `preserve` items to the instructions as plain text under `Preserve these facts in the summary:` instead of a versioned JSON prefix that only the removed hook decoded. Instructions plus preserve items stay under 16 KiB of UTF-8, as the encoded form was.
- Host pins move from 18.18.8 to 18.20.2 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. Of the 34 `@oh-my-pi/*` specifiers in `src`, `scripts` and `tests`, 32 resolve in the packed 18.20.2 export maps; `omptype/typebox` and `pi-natives` come from the installed pins. 18.20.1 cut the single-file grep match cap from 200 to 50, so the truncation-marker test now reads `SINGLE_FILE_MATCHES` from the host.

### Fixed

- `tools.describe("omp.read")` ran as an empty action and failed with `Unknown Fabric action: ` and no name. `tools.describe` and `tools.call` now take the ref as the first argument (`tools.call("ref", args)`), `tools.call({ ref }, args)` merges the second argument, and a missing ref names the method and what it received.
- `Invalid arguments for X: /issueId: is required` now appends the accepted parameters with the required ones marked, and the closest declared name for each key the schema lacks (`parentIssueId (closest: issueId)`). A type mismatch on a declared name keeps the short message. Echoed keys are clipped to 64 characters and argument values are never echoed.
- The guest type check no longer rejects arithmetic over values only known at runtime (TS2362, TS2363, TS2365). `omp.read({ path, raw: true })` now points at the `:raw` path suffix, and the broken-template recovery hint no longer blames a path template that closed correctly when a later brace is missing.

### Notes

- Origin of the three fixes: Wardmote agent transcripts from 12 to 15 November, 487 sessions with 38,495 `fabric_exec` calls and 987 failed results. `Unknown Fabric action: ` with no name was 59 of them, `Invalid arguments` on one Wardmote create-child-issue tool was at least 155, and 14 were arithmetic type rejections.
- Not fixed, found in the same data: 397 of the 987 failures print `Completed before the outer failure (outputs not returned)`, so a program that read files and then failed on an edit loses what it read. Returning a bounded journal of completed call outputs needs both executors to hand the journal back on failure and is left for its own release.
- Size of this release against 1.26.15: 115 files changed, 462 insertions, 19924 deletions.
- Review gate: one correctness reviewer (PASS, five soft findings) and one contract reviewer (FAIL on `docs/programmatic-compaction.md`, which still described the typed preserve encoding and the removed hooks). Fixed those and the soft findings that touched behavior: the lost aggregate bound on `compact.request`, the ignored second argument of `tools.call({ ref }, args)`, and `Object.hasOwn` plus key clipping in the argument guide. An earlier cut of the LCM adapter also dropped the `MemoryProvider` cache helpers, `list`, `describe` and `prepareArguments`; the first CI run caught it and the restore is in this release.
- CI run 43677767056 passed typecheck, build, dead-code lint and the full suite on ubuntu and windows at f9fb7ff5, the same code rebased onto 1.26.15. The run at b8842cf6 before the rebase passed too (43677422935).

## 1.26.15

### Added

- `image.generate` and `image.edit` speak the Muse images API for a `muse-image-*` model. `aspectRatio` goes out as a `WxH` `size` (`16:9` sends `1024x576`), `count` goes out as `n` up to 10, and edits post JSON to `/images/edits` with one `images[].image_url` data URL per source, so two sources compose. The request body carries only fields Muse accepts. Before this release every Muse call failed: `aspect_ratio` and `input_references` drew `400 unknown parameter`.
- Three Muse-only options: `outputFormat` (`png`, `jpeg`, `webp`), `reasoningStrength` (`low`, `high`) and `toolEnablement` (`imageSearch`, `webSearch`, `shell` booleans, sent as `tool_enablement.enable_*`). Other models drop them and list them in `ignored`.

### Changed

- `size` accepts any `WxH` string. The three gpt-image sizes still work; a gateway that refuses another size answers with its own error in `failures`.
- A Muse result reports `sizeHonoured: false` only when the returned ratio differs from the requested one by more than 1 percent, because Muse renders at its own resolution.
- A `muse-image-*` model on a chat-completions provider infers the `images` dialect.

### Notes

- Live against sub2api 0.2.30 on 15 November: `aspectRatio: "16:9"` on 1.26.14 returned `400 unknown parameter aspect_ratio`; on this build `count: 2` with `outputFormat: "png"` returned two 2048x1152 PNGs in 10.0 s, a one-image edit returned a 2096x1184 WebP in 11.2 s, and a two-image compose at `2:1` returned a 2240x1120 WebP in 15.8 s. Each image cost $0.01.

## 1.26.14

### Added

- Both executors (QuickJS and the Node process) give guest code `TextEncoder`, `TextDecoder` (UTF-8 only), `atob`, `btoa`, `URL`, `URLSearchParams` and a `crypto` subset: `randomUUID()`, `getRandomValues()`, `subtle.digest` (SHA-1, SHA-256, SHA-384, SHA-512) and HMAC through `subtle.importKey("raw", ...)`, `subtle.sign` and `subtle.verify`. The globals compile on first use and call a synchronous host bridge that runs Node's URL parser, UTF-8 codec and `node:crypto` on the bytes the guest passes; the bridge keeps no key between calls and reads no host file, environment variable or network. Other `crypto.subtle` methods reject with `NotSupportedError`. At the default 256 MB `executor.memoryLimitBytes`, digest, HMAC and `TextDecoder` inputs stop at about 32 MB. The guest declarations and the `fabric-exec` skill describe the same surface.

### Changed

- An arity error (TS2554, TS2555) on a call to a function the guest program declares itself no longer rejects the program; the call runs and the function sees the arguments it got. Arity errors on host calls such as `omp.read` still reject.
- `Cannot find name` for `process`, `Buffer`, `fs` and `require`, and the Node type-definition errors (TS2580, TS2591), now name the `omp.*` call or web global that does the job, for example `omp.bash({ cmd: "printenv NAME" })` for an environment variable.
- A template literal passed to `omp.bash`, `omp.write` or `omp.edit` that ends early at an inner backtick, or that holds a shell `${VAR}` expansion, gets a recovery hint naming the line and column and pointing to `payloads`.

### Notes

- Replaying the 407 programs the type checker rejected in session logs from 9 to 11 November: 391 still reject on 1.26.13 and 315 on this release. Rejections that carry a recovery hint rise from 67 to 108.
- Cost for code that uses no web global: a `return 1` program changes by +0.00 to +0.07 ms median on QuickJS and +0.08 to +0.40 ms on the Node process (five interleaved rounds). An 8 MB SHA-256 digest on QuickJS takes 492 ms after chunked hex encoding, down from 1196 ms in the first draft of the bridge.
- Reviewed in ZHA-5739 at 00ebe589; CI run 43133823675 passed typecheck, build, dead-code lint and the full suite on ubuntu and windows at 830a0ec.

## 1.26.13

### Fixed

- The `fabric_exec` guidance and the `fabric-exec` skill said `omp.wait()` rejects when no job is running. The host resolves it instead, as the 18.12.5 entry recorded: a headless `omp -p` run on 18.18.8 returned `{ ok: true, output: "Nothing to wait for: ...", details: { op: "wait", jobs: [] } }` for both 1.26.11 and 1.26.12. Both texts now say it resolves at once with a `Nothing to wait for` result. The tests that assert the host contract already matched the resolving behavior; only the prose was stale.

## 1.26.12

### Fixed

- A child omp launched with `find` or `ls` in its tool list aborted at startup. `omp --mode rpc --tools=ls` exits with "Unknown tool in --tools: ls", and #10 reports `--tools=find` aborting with "Built-in tool unavailable in this session: find"; the 18.18.8 host starts with `--tools=find` under `--no-extensions`, so that abort depends on the session. Fabric now launches an OMP child with host tool names: `find` goes out as `glob` and `ls` is left out. This is the change proposed in #10 by UnderCooled.
- The rename alone made `omp.find` unusable inside such a child. The child's nested allowlist is written in the same names, and the provider compared the guest name `find` against an allowlist that now held `glob`, so every `omp.find` was refused as outside the child's tool allowlist. The provider compares the host name of a core tool. A launch-probe test pins `--tools read,glob` together with an allowlist of `read,glob` for a request of `read,find,ls`, and a provider test pins that `read,glob` lists `read` and `find`; each fails with the fix reverted.
- Host 18.18 puts the bash renderer's `ShellTrace` in `details.trace`, and its history repeats the command output as text. A 200000 character command returned 406976 characters, 206940 of them in `details`, and `echo hi` carried 1403 characters of trace. Under a nested result budget the whole result then collapsed to a preview and the artifact note was lost. `normalizeResult` drops `details.trace`, as it already drops the write tool's `codePreviewBeforeWrite`. The new test and the existing artifact-note test both fail with the strip reverted.

### Changed

- On 18.18 `AgentRegistry.global()` returns `AgentRegistryApi`, and a registry ref holds an `AgentSessionHandle` that has no `asyncJobManager`, `getAgentId` or `settings`; those exist on the local `AgentSession` only. `liveAgentSession` reads them as optional members, so a handle from a thread bridge yields no job scope and no task-depth setting instead of a TypeError. `OmpSessionIdentity.getAgentRegistry` and `OmpJobScope.manager` now use the host's `AgentRegistryApi` and `AsyncJobManagerApi`. With the pins moved and no source change, `tsc` reported four errors.

### Notes

- Host pins move from 18.14.1 to 18.18.8 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. Of the 32 `@oh-my-pi/*` specifiers in `src`, `scripts` and `tests`, 30 resolve in the packed 18.18.8 export maps; `omptype/typebox` and `pi-natives` come from the installed pins. The 18.18.2 breaking changes (`SessionStorage.hasAssistantTurn`, `logoutCredential`) do not reach fabric, which references neither.
- Typecheck, build, dead-code lint and the full suite pass on ubuntu and windows (run 42959837454 at 36532e1). Windows shard 2 timed out in `lcm-yielding` and `lcm-scheduler` on the first run of the host bump (30 s limit, 36.9 s and 44.7 s) and passed on rerun; the cause is not diagnosed.
- `docs/certification.md` names 18.18.8 as the pinned host. At that host the package root exports `SessionManager` and `buildSessionContext` and none of `prepareCompaction`, `shouldCompact` or `buildContextEntries`, and compaction and the legacy shim resolve `prepareCompaction`, `shouldCompact` and `estimateTokens`.

## 1.26.11

### Fixed

- `tools.<name>` for a name that is not one of the discovery methods now fails with a hint instead of QuickJS's bare `tools.web_search is not a function`. The message says `tools` is discovery plus generic calls, points to `tools.search('<name>')` and `tools.call({ ref, args })`, and says a host tool absent from `tools.providers()` (such as `web_search` or `ask`) has to be called directly as its own tool. The guest type checker suppresses property-miss errors by design, so this runtime message is the only place the model learns the fix.

### Notes

- Host pins move from 18.13.1 to 18.14.1 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. All 59 names fabric imports resolve against the running 18.14.1 host. The 18.14.0 breaking changes (custom tool loaders taking `cwd`, the WebMCP rewrite) do not reach fabric: `customToolToDefinition(tool, sourcePath?)` is unchanged and fabric uses no WebMCP helper.
- `tests/codemap-budget-wall.test.ts` builds 1,500 files instead of 300. The 18.14.1 natives index the old fixture in about 230 ms, well under the 400 ms budget, so it never reached the truncation it exists to test; the larger fixture takes about 1.3 s unbudgeted and truncates at the budget.
- OMP 18.13.3 and later refuse to run their JavaScript entry under Bun older than 1.4.4 (`engines.bun` moved from `>=1.3.14` to `>=1.4.4` in 18.13.3; that is the source of `MIN_BUN_VERSION`). `bun run` puts `node_modules/.bin/omp` (the dev host's `cli.js`) first on `PATH`, so the resident-host tests fail on an older system Bun even though the compiled `omp` binary ships its own Bun 1.4.4. Development needs Bun >= 1.4.4; CI already installs the latest release.

## 1.26.10

### Notes

- Host pins move from 18.12.5 to 18.13.1 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. Nothing fabric imports changed: all 59 names across the 22 host subpaths still resolve against the running 18.13.1 host. The 18.13.0 breaking changes to `snapshotJobs` and `buildJobResult` do not reach fabric, which calls neither. `bun run check` green at 257 files / 3330 tests, `certify:context` PASS with the same `hostApi.rootExports` observations, and no extension timeout in the sessions that ran on 18.13.1.

## 1.26.9

### Fixed

- A doubled separator in an `mcp__<server>_<tool>` name routed the call to the wrong server. With `paperclip` and `paperclip_local_browser` both registered, `mcp__paperclip__local_browser_act` did not match the nested server, then matched `paperclip`, and the leftover `_local_browser_act` still resolved through the punctuation-insensitive tool matcher, so the call ran against `paperclip` without any error. The server match now ends at exactly one separator and the tool segment must start with an alphanumeric character, so a doubled or trailing separator leaves the name unresolved. Reverting the guard makes the test route to `mcp.paperclip.local_browser_act`, which is the misroute it prevents.

## 1.26.8

### Fixed

- The `mcp__<server>_<tool>` alias added in 1.26.6 split the name on an exact `<server>_` prefix, so it resolved only when the caller spelled a hyphenated server name with its hyphens. A model writing `mcp__codebase_memory_mcp_list_projects` for the `codebase-memory-mcp` server got `Unknown Fabric action`, which is the same failure the alias was added to remove. The server part now matches with any separator spelling, and the tool part still goes through the case- and punctuation-insensitive resolver.
- Two servers that match a name at equal length are treated as ambiguous and the name passes through unchanged. Without that, `a-b` and `a_b` would have let the first registered server win and a call meant for the other would have gone to it. A test pins the unresolved outcome, and removing the guard makes it route to `mcp.a-b.do`, which is the failure it prevents.

## 1.26.7

### Fixed

- 1.26.6 added `read` to the positional tuple list in the shipped skill while the same sentence still said a non-object second argument on those tools is a type error, so the paragraph contradicted itself about `omp.read('/x', 10)`. The claim now names `bash`/`ls`, which is what the gate actually enforces.

### Changed

- The MCP name resolver has a test for the case where two registered tools normalize to the same key. It must leave the requested name alone and let the host reject it rather than pick one, so a genuine typo is never redirected to a different tool.

## 1.26.6

### Added

- `omp.read` accepts the positional form `omp.read(path, offset, limit)` as well as `omp.read(path, { offset, limit })` and the object form. Only the object form type-checked before, so a program written the other way was rejected before it ran. In a 48-hour window of production `fabric_exec` transcripts the gate rejected 217 programs, and `Expected N-N arguments` accounted for 73 of the individual diagnostics. The positional table in `src/speculation/guest-args.ts` gained the same entry, because that copy drives speculative results and without it `omp.read(p, 10, 40)` would have predicted `{ path }` for a call that later ran with an offset. A non-numeric second argument still fails the gate.

### Fixed

- A child process that exited without returning a result reported `it may have exceeded its memory limit` regardless of why it died. The message was inferred from the exit code or signal alone while the child's stderr was discarded, so every crash was described as a memory problem; for the Bun executor the sentence could not even be true, since Bun ignores the V8 heap flag. stderr is now piped, the last 4000 characters are kept, and the diagnosis names out-of-memory only when the child said so, otherwise returning the tail that carries the real cause. The handler moved from `exit` to `close` so the stream has drained before the tail is read. In the same 48-hour window 18 runs ended through that message.
- An MCP tool reached through a spelling the model copied rather than the registered name now resolves. `mcp.<server>.<tool>` accepts a case- and punctuation-insensitive match when exactly one candidate exists, and `extensions.mcp__<server>_<tool>` routes to the MCP proxy, splitting the server name at its longest prefix so nested names (`paperclip`, `paperclip_local_browser`) resolve correctly. An ambiguous or unknown name is left untouched and still fails, so a typo is never silently redirected to a different tool. 99 `Unknown Fabric action` failures appeared in the window, 30 of them under `extensions.mcp__*`.

### Changed

- The `fabric_exec` description and the shipped skill now list the core tools that actually resolve from guest code: `read`, `bash`, `edit`, `write`, `grep`, `find`, `ls`, and `wait`. The description had advertised `lsp`, `ast_grep`, `ast_edit`, `github`, and `debug`, which the guest proxy will return a function for but which fail with `Unknown Fabric action` when called.
- The prompt guidance keeps its six-entry, 2200-character budget. The payload entry now also covers the largest single source of rejected programs, so a multi-line shell or Python body belongs in `payloads` or in a file written by `omp.write`, not inside a template literal.

## 1.26.5

### Fixed

- The docs said a `16:9` request "becomes `1536x1024`" without saying that `1536x1024` is 3:2. The hosted image tool accepts three pixel sizes only, so a ratio outside those is approximated, and `requestedSize` reports the resolved pixel size rather than the ratio. Measured: a `16:9` call returned 1536x1024 through that path, and a separate `responses` call on a panoramic prompt returned 2172x724 with `requestedSize` matching the sent value, which is what `sizeHonoured: false` reports.

## 1.26.4

### Fixed

- The result now reports what the backend actually produced. A `16:9` request through the `responses` dialect resolved to `1536x1024`, the gateway accepted it and returned a 2172x724 image, and the call reported `ignored` as absent because nothing was dropped on the way out. Each `images` entry now carries the pixel `width` and `height` read from the file header, the result names the `requestedSize` it resolved, and a backend that returned a different size sets `sizeHonoured: false`. `ignored` keeps its narrower meaning: parameters the wire cannot carry at all.

## 1.26.3

### Fixed

- The `ignored` report covers every parameter a dialect cannot honour. `count` is honoured by the `images` dialect alone, so `count: 3` through `chat`, `responses`, or `gemini` returned one image and said nothing; a `saveTo` that cannot apply because several images came back was dropped the same way. Both now appear in the result.

## 1.26.2

### Fixed

- `aspectRatio` and `size` were silently dropped by the `chat` and `responses` dialects while both schemas advertised them, so a call asking for `1:1` returned a 1536x1024 image with no hint that the request was ignored. The `responses` dialect now maps the ratio onto the image tool's own `size` field, the way the host adapter does, and `image.edit` through it sets `action: "edit"`. A dialect that has no field for the parameter reports it in a new `ignored` array on the result, and an unrecognised ratio on `responses` is reported there too.

## 1.26.1

### Fixed

- `image.generate` and `image.edit` declare `risk: "write"`. They write files to `image.outputDir` or `saveTo`, so a caller who tightened `approvals.write` to `ask` or `deny` was bypassed while the call was classified as network only. Every other provider that writes files already used `"write"`.
- The attempt budget now fits the program deadline. `image.timeoutMs` defaults to 60 s with one retry, 120 s in total, matching the default `executor.timeoutMs`; the previous 180 s attempt with two retries could never finish inside it, so the executor cancelled the program and the documented `{ ok: false, failures }` never returned.
- The provider resolves its model registry at mount. Component and actor invocations pass an empty extension context, so the per-invoke lookup returned nothing and `image.generate` threw instead of answering; the mount site now injects the registry and a session-id getter, and the per-invoke lookup stays as the fallback.

## 1.26.0

### Added

- The `image` provider: `image.generate`, `image.edit`, and `image.models` inside `fabric_exec`, driven by an ordered chain of up to 10 `provider/model` entries. The first entry that returns bytes wins and the result names the model and dialect that produced them. Generated files stay on disk and the image is attached to the `fabric_exec` result, so a vision model receives the pixels and the terminal renders the preview.
- Four wire dialects chosen per model: `images` (`/images/generations`, `/images/edits`), `responses` (the hosted `image_generation` tool), `chat` (`modalities: ["image","text"]`, reading `message.images` or a data URL in the content), and `gemini` (`:generateContent` with `responseModalities: ["IMAGE"]`). Inference reads the model `api`; `image.dialects` overrides one entry when a gateway needs a different shape.
- `image.retries` re-attempts one model after a transient failure before the chain moves on, because hosted image backends drop calls without an error body.
- The **Image** section under `/fabric settings`: master switch, ten ordered priority rows picked from the host model registry, retries, attempt deadline, and output directory.

### Notes

- Every dialect carries reference images in the shape its backend expects: `input_references` for a JSON gateway, multipart parts for `openai`, `image`/`images` for xAI, `image_url` for chat, `input_image` for responses, and `inlineData` for gemini. A backend that refuses the reference reports its own error and the chain continues, so a source image is never silently dropped.
- Measured against live gateways while building this: `images` returned a JPEG on 3 of 3 calls, `chat` on 3 of 3, and `responses` on 1 of 3 with the rest reporting `status=failed`. A `responses` entry needs a retry budget; an `images` entry is the steadier default.

## 1.25.35

### Fixed

- OMP 18.12.5 compatibility. The host renamed the transcript projection option `keepDanglingToolCalls` to `inFlightToolCallIds`, so a single-entry projection built for token estimates stripped every in-flight `toolCall` and undercounted the compaction budget. Fabric now passes both names: `inFlightToolCallIds` on 18.12.5 and `keepDanglingToolCalls` on 18.4.4 through 18.11.x, so the declared host floor keeps working.
- `omp.wait` with no running job resolves with the host's `Nothing to wait for` result on 18.12.5 instead of rejecting, matching the host contract.
- Host pins move from 18.11.0 to 18.12.5 (dependencies pi-agent-core, pi-ai, pi-utils; dev omptype, pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4, and all 59 names fabric imports resolve at runtime against a real 18.4.4 tree.

## 1.25.34

### Notes

- Test-only fix for the windows-latest job: the sliced-import test in `tests/compaction/lcm-yielding.test.ts` forced a 0 ms slice budget over a 600-entry session, so every entry became its own SQLite commit and Windows fsync pushed it past the 30 s test timeout. It now imports 60 entries, which still forces more than 60 slices and is compared against one synchronous run.
- 1.25.33 failed the windows-latest Test job and never published; every change listed under 1.25.32 and 1.25.33 ships in this release. The `v1.25.32` and `v1.25.33` tags stay where they are.

## 1.25.33

### Notes

- Test-only fix for the windows-latest job: the LCM concurrency dispatch tests stepped the runtime one event-loop turn at a time, so on a slow runner the new 20 ms maintenance slices added turns and one test hung. Those tests now pin `sliceMs` so they stay deterministic; slicing itself is covered by `tests/compaction/lcm-yielding.test.ts`. The full suite also passes with the slice budget forced to 0 ms.
- 1.25.32 failed the windows-latest Test job and never published; every change listed under 1.25.32 ships in this release. Its `v1.25.32` tag stays where it is.

## 1.25.32

### Fixed

- Mesh polling does less work per tick. Every periodic poll first compares a stat fingerprint of the files it reads and skips the read and parse when nothing changed; the control-plane poll backs off from 100 ms to at most 1 s while idle and snaps back on any request or change; `get` is a direct lookup, and `list`/`listAll` reuse one key-sorted snapshot per state revision instead of filtering, sorting and deep-cloning every entry on every call.
- LCM no longer blocks the host event loop for seconds. Startup counts and `PRAGMA integrity_check` run on a worker thread, and session import, readback, node loading and maintenance yield every ~20 ms. On a 2 GB ledger the integrity check used to block 27 s; the longest slice is now under 50 ms in most phases (maintenance with model summaries off peaks around 100 ms).
- `selectCondensation` and the ancestor lookup scanned every node pair; rewriting the summary-edge joins brings them from 6.9 s to 19 ms on a real ledger with identical results.
- Subagent sessions no longer open, migrate, reconcile or maintain the LCM ledger; only the top-level session owns it, and subagents compact with OMP core.
- `omp.write` to `agent://<id>` inside `fabric_exec` now reaches live peers through the host agent registry instead of always failing with `Peer messaging is unavailable in this session.`; sessions where the host disables messaging still get that error.

## 1.25.31

### Notes

- Test-only fix for the Windows job: the temporary-tier sweep test removed the right ledger but compared that path against a freshly canonicalized one, which differs in path form between platforms. It now asserts one removal whose tail is the fixture project.
- 1.25.29 and 1.25.30 both failed the windows-latest Test job and never published; every sweep change described under 1.25.29 and 1.25.30 ships in this release. Their `v1.25.29` and `v1.25.30` tags stay where they are.

## 1.25.30

### Fixed

- Temporary-root detection survives Windows path forms. `os.tmpdir()` reports the short-name form (`C:\Users\RUNNER~1\AppData\Local\Temp`) while a project path that went through `realpath` is long-name, and the comparison was case-sensitive, so the temporary retention tier missed those projects on Windows. Both sides now resolve through `fs.realpathSync.native` (falling back to the deepest existing ancestor) and compare case-insensitively on win32.
- The stale-record sweep test asserts on the record's path tail instead of a canonicalized equality, which differed between platforms.

### Notes

- 1.25.29's Test job failed on windows-latest for those two cases and it never published; its sweep changes ship in this release. Its `v1.25.29` tag stays where it is.

## 1.25.29

### Changed

- Ledger sweep works on two retention tiers: a project path under a temporary root (`os.tmpdir()`, `/tmp`, `/var/tmp`) is reclaimed after 2 days instead of 30, because fixture and smoke repos are throwaway by construction while a real project directory can be missing temporarily (unmounted drive, renamed checkout) and still deserve its history. `sweepLedgers` takes `tempRetentionMs` for callers that want a different tier. The sweep interval stays 24h.
- The sweep also drops a directory record whose ledger file is gone. It used to skip those records forever (`statSync` failed, `continue`), so every deleted ledger left a permanent entry in `projects.json`.

### Notes

- Measured before this change: the ledger root held 17.36GB across 69 files, and the biggest ones belong to real projects (Kaitech/Odoo19/modifier 2.5GB, Kaitech/Odoo19 2.4GB, apollo-coworker 2.0GB, paperclip-pro 1.9GB). Files whose project directory is gone totalled 0.15GB, so reclaiming abandoned paths is a hygiene fix, not a disk fix; per-project ledger growth is the real consumer and needs entry-level retention inside a ledger.
- Operational hazard found while aligning the plugin tree: with `~/.omp/plugins` pinning `@oh-my-pi/pi-coding-agent` at 18.11.0 instead of 18.7.0, one measurement session logged a `session_start` timeout again, and reverting the pin cleared it (6 sessions clean at 18.7.0). Fabric eagerly imports host tool subpaths, which the tree resolves to raw TypeScript, so the tree's host pin changes the extension's own load cost. Making those imports lazy is the prerequisite for moving that pin.

## 1.25.28

### Fixed

- The `/fabric` ledger migration path now runs `LcmLedger.runStartupChecks()` after it opens a ledger. 1.25.27 moved migrations, the FTS backfill and the integrity check out of the constructor into that method, but `src/storage/lcm-migration.ts` opens a ledger and writes through `ledger.db` directly, so a migration would have written into an un-migrated, unverified ledger. The two dev benchmarks (`scripts/benchmark-lcm.mjs`, `benchmark-lcm-contender.mjs`) construct ledgers without the checks as well; they measure raw ledger mechanics, so they stay as they are.

### Changed

- Correction to the 1.25.26 entry: it called the 30000ms handler overrun a tail risk and said the single sample above it came from the old bundle. The host log for 2026-10-15 says otherwise: `Extension handler timed out` with `event: "session_start"` on 17 separate session starts between 08:01 and 11:12, so the overrun was systematic and no bundle in that window was immune.
- Real-host confirmation of 1.25.27 from the host logs after this session's restart: a session that booted 12:27:04 on 1.25.26 logged its `session_start` timeout at 12:27:40, 36s after boot; five sessions that booted after the 12:36:25 install of 1.25.27, three of them concurrent, logged none.

## 1.25.27

### Fixed

- Correction to the 1.25.26 entry: it says its host pins moved from 18.10.1, but the working tree was already on 18.10.4 (shipped in 1.25.25). The range was 18.10.4 to 18.11.0.
- **Session start no longer blocks on the LCM ledger's size.** `LcmLedger` construction ran `migrateSchema()` and `PRAGMA integrity_check` — both O(file size) — inline, so every `session_start` handler paid them: 5929ms, 9210ms, 17393ms and 22245ms across measured runs against this project's 611MB ledger (the ledger directory holds several 1.5-2.4GB files), inside the host's 30000ms per-handler budget. The host log has the receipts: `Extension handler timed out` for `event: "session_start"`, 17 times on 2026-10-15 alone, including one at 11:12:57 with 1.25.26 already installed. The FTS table and trigger DDL stays synchronous, because it is cheap and `searchRaw` needs those objects to exist; migrations, their backfill and the integrity check moved to `LcmLedger.runStartupChecks()`, which the detached session warmup runs after a macrotask yield. Compaction is unaffected: the compaction hook's `getEngine()` reports `omp` until the runtime is `ready`, so a cold session hands compaction to the host core instead of summarising through an unverified ledger.
- Same phase marks before and after: `session_start` returned after 5929-22245ms before and 672ms after (compat 155ms, bootstrap 3ms, LCM prepare 513ms, activation 0ms). The deferred migrations and integrity check still cost about 2s on the 611MB ledger, now on a background macrotask outside the handler.
- `tests/storage/lcm-ledger.test.ts` now drives `runStartupChecks()` explicitly for the five migration cases (orphan quarantine, FTS backfill, fts5-less fallback, index re-sync, purge counts). The contracts are unchanged; only their timing moved.

## 1.25.26

### Changed

- Host pins move from 18.10.1 to 18.11.0 (dependencies pi-agent-core, pi-ai, pi-utils, omptype; dev pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. Nothing fabric imports changed: `formatApprovalDetails` lost its optional options parameter and `truncateApprovalDetail`/`ApprovalDetailsOptions` are gone, but fabric calls none of them, the grep per-file caps stay 20/200, and every wrapped tool's truncation contract is unchanged. bun run check green at 254 files / 3256 tests, certify:context 28/28 checks against the new host.
- Extension startup stops waiting on avoidable work. The Shiki language catalog (measured at 1263ms to import) now loads on demand instead of at module load, and registered-tool capture installs detached from the extension factory, whose body measures 5-10ms either way. Host readyMs did not move measurably at N=8 in either run order (old 6400ms vs new 6900ms; single runs 4.4-12.7s), so this is a tail-risk reduction rather than a speedup: the one sample above the host's 30000ms handler budget (34.3s) happened on the old bundle.
- `session_start` awaits the LCM runtime before activation and leaves ledger reconcile, sync and sweep detached behind the session epoch. The order is load-bearing: the memory provider samples the LCM context once at activation, so the runtime must exist first.

### Fixed

- Compaction is no longer cancelled before the LCM runtime is up: `getEngine()` reported `lcm` with no runtime behind it, and the hook cancels a compaction it cannot summarize. It now reports `omp` (the host's own engine) until the runtime loads. Covered by tests/compaction-cold-start.test.ts.
- The memory provider is installed with its LCM context present. Covered by tests/lcm-memory-context.test.ts, which fails if the runtime is prepared after activation.

## 1.25.25

### Changed

- Host pins move from 18.10.1 to 18.10.4 (dependencies pi-agent-core, pi-ai, pi-utils, omptype; dev pi-coding-agent, pi-natives, pi-tui); the declared peer floor stays >=18.4.4. Host 18.10.4 removes Codex Code Mode and the session code-mode types; none of the 30 subpaths fabric imports were removed in the 18.10.4 exports map. Full bun run check green: 252 files / 3254 tests pass, certify:context 28/28 checks pass against the new host.


## 1.25.24

### Fixed

- scripts/benchmark-skill-router.mjs follows host 18.10.1: @oh-my-pi/pi-ai/judgment/typesafe no longer exists (TypeSafeJudge became NativeJudge under @oh-my-pi/pi-ai/judgment/native), so the harness imports from the new path and constructs NativeJudge({ apiKey }).

### Changed

- Host pins move from 18.9.0 to 18.10.1; the declared peer floor stays >=18.4.4. Only additive drift reaches fabric: the api unions gain openai-decisions and workers-ai-systemone, model config gains optional supportsThinkingBindingControls, and the wrapped host tools (bash, glob, grep, read, wait, write) are byte-identical in both source and declarations, so no truncation notes move. Typecheck clean and certify:context 28/28 checks pass against the new host.

## 1.25.23

### Changed

- Host pins move from `18.8.0` to `18.9.0`; the declared peer floor stays `>=18.4.4`.

### Fixed

- The `omp.grep` column-limit note no longer claims a cut line may lack its match. Host 18.9.0 cuts a long match line to a window around the first match and appends `[col N]`, so the note now only says the line was cut and points at `omp.read("<file>:<line>")` for the full text.

## 1.25.22

### Changed

- Host pins move from `18.7.0` to `18.8.0`; the declared peer floor stays `>=18.4.4`. No API surface used by fabric changed (changelog is perf, titles, previews, and fixes); `host-parity.test.ts` 8/8 and `certify:context` 28/28 checks pass against the new host, with `hostApi.rootExports` observations unchanged.

## 1.25.21

### Fixed

- **Truncation marker no longer leaks raw JSON into the TUI.** `[[omp-fabric:truncated]]` payloads are now parsed by a host-free `src/core/truncation-marker.ts` and rendered as a styled `output truncated` arc badge at the read, grep, path-list, bash, and non-core `renderBody` sites.
- **Failed results carry visual weight.** Bash bodies and call titles show a `failed` arc badge with the exit code when `success === false`, in addition to the existing error-colored lines.
- **Long bash titles stay on one screen.** The title's first command line caps at 120 characters with an ellipsis; the full line is still reachable in the expanded body.
- **Expanded multicall rows gain a status-colored gutter.** Success, running, and failed rows each get their own gutter color; collapsed rows stay flat and all rows remain width-bounded.

## 1.25.20

### Changed

- Host pins move from `18.6.0` to `18.7.0`; the declared peer floor stays `>=18.4.4`.

### Changed (breaking)

- **Token estimation now delegates to the host.** OMP 18.7.0 charges image blocks by pixel size (`@oh-my-pi/pi-agent-core/image-tokens`, the OpenAI Responses rule) instead of a flat 1,200 tokens, and `calculateContextTokens` now prefers `usage.contextTokens` and subtracts orchestration tokens. The old `token-math` mirror was pinned to the flat 1,200 behaviour and to a component-sum context count, so it overcharged small images, undercharged large ones, and disagreed with provider-reported occupancy. `src/core/token-math.ts` is now a one-instance `Tokenizer` wrapper plus a direct `calculateContextTokens` re-export; `DEFAULT_COMPACTION_SETTINGS` stays as the only local constant. `@oh-my-pi/pi-agent-core/image-tokens` is already in the eager graph, so the delegation adds no startup import.

### Fixed

- `tests/host-parity.test.ts` compared synthetic `{ type: "image" }` blocks, which the host 18.7.0 tokenizer throws a `TypeError` on because they carry no `data`, so the parity run aborted before reaching any assertion. Images now carry a real 26-byte PNG header with genuine dimensions, a new case pins the per-size prices the host charges (5 / 1229 / 2882 tokens for 64x64 / 1024x1024 / 1568x1568) and requires them to differ, and a block with no data is asserted to throw on both sides alike.

## 1.25.19

### Changed

- Host pins move from `18.5.0` to `18.6.0`; the declared peer floor stays `>=18.4.4`.

### Changed (breaking)

- OMP 18.6.0 changed host `wait` with nothing running from an ok result (`No running background jobs…`) into a thrown `ToolError` (`Nothing to wait for…`). Fabric passes that through, so `omp.wait()` now rejects when no job or service is running instead of returning. The `fabric-exec` skill and the kernel guidance say so, and `docs/certification.md` records the re-certified 18.6.0 host.

## 1.25.18

### Fixed

- Full output that `omp.bash` keeps for truncated results (up to the host's 16 MiB artifact cap per call) went into an `omp-fabric-bash-*` directory under the system temp directory, one per session, and nothing ever removed it. On a memory-backed `/tmp` those piled up: 624 were found on one workstation. The directories now live under `$XDG_STATE_HOME/omp-fabric/bash`, each records its owning process, and a new session removes the directory of any process that has been dead for six hours.

## 1.25.17

### Fixed

- 1.25.16 built the default run root from `HOME`, falling back to `.`; a process without `HOME`, as Windows usually is, put agent transcripts under a relative `./.local/state` in its working directory. The fallback is now the OS home directory.
- The Fabric chat hint in the widget read `ui.conversationShortcut` from the merged configuration, so a project `.omp/fabric.json` value showed a key that was never bound; the shortcut itself is bound once from the global configuration. The hint now shows the bound key, and the settings row says the value is global and applies after a restart.
- The settings panel offered `alt+shift+c` as a chat shortcut, which OMP already binds to copying the prompt. The presets are now `ctrl+shift+a`, `alt+shift+a`, `ctrl+alt+a` and `ctrl+alt+f`, none of which OMP binds.

## 1.25.16

### Fixed

- Fabric chat showed "No retained transcript yet" for a running `agents.spawn` agent once its transcript was gone. Each agent writes `events.jsonl` into a run root, and that root sat in the system temp directory; on this workstation `/tmp` is a 14 GiB memory-backed tmpfs that filled twice in one day, so a run root could lose its writes or be cleared under a live agent. Run roots now live under `$XDG_STATE_HOME/omp-fabric/runs` (`~/.local/state/omp-fabric/runs` by default), and the retention sweep tidies that directory instead of `/tmp`. `OMP_FABRIC_RUN_ROOT` still overrides it.

### Added

- `ui.conversationShortcut` sets the key that opens Fabric chat (default `"ctrl+shift+a"`). Browser-hosted terminals and some window managers take that chord before it reaches OMP; set another OMP key id, or `""` to bind nothing and use `/fabric chat`. The widget hint follows the setting.

## 1.25.15

### Fixed

- In an interactive session Fabric made the first request about 2.5 times larger. Measured on the same plugins and MCP servers, a "halo" turn cost 161,178 input tokens with Fabric against 65,136 without it. OMP mounts rarely used tools, including every MCP tool, behind `xd://` devices so their schemas stay out of the request, but it only does that while `read` and `write` sit on the direct tool list. Full code mode hides those two, so the mounting switched off and all 143 MCP schemas went out on every turn. Print mode escaped it because there OMP registers MCP through the extension runner and Fabric captured the tools; an interactive session loads MCP afterwards straight into its tool registry, out of Fabric's reach. Fabric now also captures the MCP tools OMP's MCP manager holds, built with OMP's own tool-definition adapter, re-checks that set before each turn, and hides them from the direct list like any other captured tool. The same "halo" turn now costs 72,071 tokens with 25 direct tools, and the MCP tools stay callable as `extensions.mcp__<server>_<tool>(args)`.

## 1.25.14

### Changed

- Host pins move from `18.4.10` to `18.5.0`; the declared peer floor stays `>=18.4.4`. 18.5.0's two breaking changes (`task.completionProbeMs` and the `SessionStorage` session-claim API) touch nothing Fabric uses. Typecheck, the full suite, and `certify:context` (31 checks) pass against the new pin, and `docs/certification.md` records the re-certified host.

## 1.25.13

### Fixed

- 1.25.12 told every full-code session to call OMP-loaded MCP tools as `extensions.mcp__<server>_<tool>(args)`. That holds where OMP registers MCP through the extension runner, as in `omp -p` and the Paperclip adapter, but an interactive session loads its MCP servers after startup straight into the host tool registry, Fabric never captures them, and the call fails with `Unknown Fabric action` while the tools stay on the model's direct tool list. The guidance now follows the catalog: it names the `extensions.mcp__` path only when Fabric holds captured MCP tools, and otherwise says those tools stay direct calls outside `fabric_exec`.

## 1.25.12

### Fixed

- An agent told to use its Paperclip tools called `mcp.paperclip.paperclipApiRequest`, got `Unknown Fabric action`, and fell back to raw `curl`. The kernel guidance said "call known MCP tools as `mcp.<sanitized_server>.<sanitized_tool>(args)`", but that surface covers only the servers Fabric pools through mcporter (the ones `mcp.$servers()` lists). MCP servers OMP loads itself, including the per-run server an adapter such as Paperclip injects, are captured tools and run as `extensions.mcp__<server>_<tool>(args)`. The guidance now names both paths, the extension roster's header shows the `extensions.mcp__…` form whenever it lists `mcp:<server>` groups, and the `fabric-exec` skill and architecture docs say the same.
- `tools.list()` stopped at its default limit of 100 without saying so. With 300 tools registered, the 61 Paperclip tools sat past that cut, so the agent's `tools.list()` search for them came back empty. A listing cut at its limit now adds a log line naming how many it returned, the total, and the `limit` that returns the rest.

## 1.25.11

### Fixed

- Outside a Git repository the `.git/info/exclude` step from 1.25.10 still ran `git rev-parse` on every session start and discarded the failure, and it ran unawaited, so a session or test could tear down its directory while that `git` child still held it (`EBUSY` on Windows CI). Fabric now looks for a `.git` entry first and skips plain directories without spawning `git` (0.02 ms against about 2 ms), and the step is awaited. 1.25.10 was tagged but never published, because that race failed its release gate.

## 1.25.10

### Fixed

- Fabric's per-project state under `.omp/fabric/` (the mesh and the MCP descriptor cache) made repositories without an `.omp/` ignore rule show `?? .omp/`. Only managed worktrees were excluded, and only once an agent created one. Every session now adds `**/.omp/fabric/` to the repository's local `.git/info/exclude`, once, from whatever subdirectory it starts in; the old `.omp/fabric/worktrees/` rule was anchored to the repository root and missed a session started below it. Tracked ignore files are never edited, and OMP's own `.omp/` files (plans, `lsp.json`) are left alone.
- A peer whose host lease lapsed showed up to other sessions as `Peer <session>` without its label. The listing falls back to the legacy session record when a host lease expires, and that record's reader dropped the label its writer stores. On Windows CI a slow refresh published an already-expired lease, which is why `peer-labels` failed intermittently there.
- The `matchLimit` note on a grep cut short by `limit` now says the host takes matches from each file in turn, so `skip` cannot reach the rest of a file the limit cut, and suggests pointing `path` at one file.

## 1.25.9

### Changed

- The extension roster groups MCP tools by their server. 1.25.8 stopped crediting them to the open project, but put every MCP tool and the host's autoresearch tools into one `extension:` bucket of about 150 names. Tools that front an MCP server now list under `mcp:<server>`, read from the host's `mcpServerName` on the tool definition, so `extension:` keeps only the host's own inline tools.

### Fixed

- A grep cut short by `limit` still carried the host's file-page footer, such as "Showing files 1-4 of 30. Use skip=4 for the next page". The host widens its file window to `limit + 1` to detect the cut, so that cursor pointed past a file whose matches were never shown: following it silently skipped that file. The footer is dropped whenever the result is capped by `limit`, leaving the partial marker's `continue: null` and its "raise limit or narrow the pattern" note as the only guidance.

## 1.25.8

### Fixed

- The extension roster in the kernel guidance named host-builtin tools after whatever project was open. OMP registers its autoresearch tools (`init_experiment`, `run_experiment`, `log_experiment`, `update_notes`) inline with a synthetic `<extension:name>` source path, and the roster resolved that path against the working directory and took the nearest `package.json`, so in this repository it read `omp-fabric: update_notes` and in another project that project's name. Only real filesystem paths are looked up now; synthetic sources are labelled by their `source`, matching the captured-tool namespaces.
- When the host fails to write a bash artifact it reports `meta.artifactError` and drops the artifact id, but Fabric fell back to its own copy of the path, restored from a file that had stopped receiving writes, and called the stream complete. A failed capture is now treated like an elided one: no restore, no path, and the note names the failed operation and says the full output is unrecoverable.
- A column-capped result that was too large to inline gave no way back to the full text. When the artifact is intact the note now names its path and size and the `executor.maxNestedResultChars` budget that kept it out of the result.
- `skills/fabric-exec/SKILL.md` taught `omp.grep` a `limit` it did not have and a positional third argument named `limit` that is really `skip`; the `find` row omitted `gitignore` and `hidden`. The audit trace projected the dead grep `limit` and dropped `skip`, so two grep pages recorded identically.
- The declared OMP peer floor and the startup compatibility check move from `18.3.0` to `18.4.4`. 1.25.7 dropped the per-call bash `env` that hosts before 18.4.4 still accept, so on those hosts Fabric rejected a working call and its recovery hint wrongly said the host had removed it.

### Added

- `omp.grep` accepts `limit`, passed to the host's `totalMatchLimit` on a per-call grep tool, and combines with `skip`. A capped result carries the partial marker with `matchLimit` and a note naming the limit rather than the host's per-file cap.

## 1.25.7

### Fixed

- `omp.bash` still advertised a per-call `env` option that OMP removed in 18.4.4, so a program could pass it, typecheck, and have the host silently ignore it — commands ran without the variables the model believed it had set. The guest shell options no longer declare `env`, and the unknown-property recovery hint now says where the host moved it: inline assignments or `export` inside the command, since commands inherit the configured shell environment.
- The host caps bash artifacts at `tools.artifactMaxBytes` (16 MiB default, read from host settings, so this session's override cannot lift it) and keeps only a head and tail sample with the middle dropped. Fabric's truncation note promised "the complete stream is on disk" regardless, and the column-cap restore would happily read the holed file back and present it as the full output. The note now names the dropped bytes and the setting, and the restore refuses an artifact the host reports as elided.
- Host pins move from `18.3.4` to `18.4.10`. The declared peer floor stays `>=18.3.0`; typecheck, the full suite, and certification re-run green against the new pin, and `docs/certification.md` records the re-certified host facts.

## 1.25.6

### Fixed

- A finished `fabric_exec` card rendered its call and its result as two transcript blocks. The host emergency layout then kept every finished card active and collapsed the session to one line per turn, which is the flat `Fabric` / `Task` / `Wait` stream. The card now sets `mergeCallAndResult`, the result keeps `display.name`, and the border shell no longer substitutes an empty container for a finished result.


## 1.25.5

### Fixed

- `docs/providers.md` now names the symptom of the one surviving `omp.wait()` failure mode. A session that gains an owner after its provider was built can start an async job it can never collect: a `bash` call naming a `cwd` runs `async: true`, the job is running, and the result still reaches the agent as a follow-up, while `omp.wait()` reports that nothing is running. Nothing errors, and the guidance a program author had was only the general instruction to start a new session. The behaviour is unchanged; the documentation now says how to recognise it.
- `skills/fabric-exec/SKILL.md` states its job-scope precondition once instead of twice in consecutive sentences.

## 1.25.4

### Fixed

- The kernel guidance no longer tells a program to await `omp.wait()` on a host that has `wait` off. `deniedOmpCoreTools` filtered `OMP_CORE_TOOL_NAMES`, so it was typed `readonly OmpCoreToolName[]` and could never report `wait`; the guidance line is now gated on the tool actually being served, and the "turned off" sentence names guest tools. This only became reachable in 1.25.3, which made `wait` deniable by keying `#denialSource` on the guest tool set.
- The 1.25.3 docs described a single binding point for the job scope, and there is not one. The registry lookup is re-resolved per call, but the scope object it returns is captured when the tool definition is built: for `wait` when the provider is constructed, and for a `bash` call that names a `cwd` when that directory is first used. `skills/fabric-exec/SKILL.md`, `src/core/system-guidance.ts` and `docs/providers.md` now state the precondition instead, which holds on every path.
- `docs/providers.md` described the `omp.wait()` result bound as tighter than it is. It is `executor.maxNestedResultChars`, the same budget every nested result gets; the doc now says that, and notes that unlike the shell path there is no on-disk artifact for the remainder.
## 1.25.3

### Added

- `omp.wait()` reaches a program. The host's own `wait` tool now backs a guest call, so a program that starts a background job with `omp.bash({ async: true })` can collect its result instead of polling a file for it. The tool is served to programs, not owned by Fabric: `wait` stays out of `FABRIC_OWNED_HOST_TOOLS`, so full code mode still leaves the host's native `wait` on the agent's own tool surface.
- `executor.autoBackground` (default `false`) arms the host's mid-flight handover for guest shell calls. Fabric pinned `bash.autoBackground.enabled` to `false` unconditionally; the reason still holds, so the default does too, and a mid-call steering message resolves the program with a job notice where the command output would have been. `async: true` with `omp.wait()` reaches the same place without that trade.

### Changed

- The execution guidance states the async contract in the kernel block rather than only in a reactively loaded skill: with the default `executor.autoBackground` of `false` a long `omp.bash` blocks the turn until it finishes or hits the executor deadline, `async: true` returns at once with `details.async.jobId`, and the program awaits `omp.wait()`. Both need this session to have a live owning agent with a host job manager, bound when the provider is created; a session that acquires an owner later does not gain them without a new session. The skill sentence that told a program to read a file the backgrounded command writes is gone; it was the only instruction teaching the polling loop.
- The host pins move from `18.3.1` to `18.3.4`. The declared floor stays `>=18.3.0`: the only breaking change in that range is the host `task` tool replacing its `complexity` field with `solutionSpace`, and Fabric never calls that tool.
- `@oh-my-pi/omptype` moves from `dependencies` to `devDependencies`. Since 1.25.2 `fabric_exec` builds its schema through the host's `legacy-typebox` shim, so no `src/` file imports it and no built chunk references it; only the test suite does.
- A guest `omp.wait()` result is bounded by the same nested-result character cap the shell path uses. A job that finished with a large stream comes back truncated with the standard truncation marker; before this the only bound was the whole-envelope cap, so one job could inject its full output into the program's return value. The wait that returns a job consumes its result, so a truncated one is not retrievable again.
- Guest sessions now pin `launch.enabled` off. The host's `wait` tool probes owned background services on every call, and a guest session owns none, so the probe only cost a socket round-trip and could spawn a worker broker process behind a read-rated tool.

### Documentation

- `docs/certification.md` recorded host-API facts measured at the pinned 18.3.1 host. Re-certified against 18.3.4: the package root still exports `SessionManager` and `buildSessionContext`, still exports neither `prepareCompaction` nor `shouldCompact`, and still has no `buildContextEntries`.

## 1.25.2

### Fixed

- The startup host check could never fire on a compiled Bun install. `detectOmpHostVersion` walked up from `process.argv[1]`, which the compiled binary reports as `/$bunfs/root/<name>`, a path that does not exist on disk, so the walk threw and the guard stayed silent on the exact install most operators run. `resolveHostVersion` now tries the executable at `process.execPath` and the host module's own `VERSION` after that.
- A subagent session claiming the global OMP session identity moved its parent's `local://` writes into the child's artifacts directory. The host rebinds an extension factory to every subagent session, and the last session to activate won the module-level slot, so a child that started after its parent answered the parent's session lookups. The identity is now passed per provider, and the module-level slot survives only as the fallback for callers that pass nothing.
- Every headless `omp -p` run ended with `Extension error: OMP Fabric has not bootstrapped` on stderr. `session_shutdown` clears the configuration while the host may still emit one final `agent_end`, and that handler read the cleared configuration unguarded. It now reads the configuration through a bootstrap check and skips the threshold compaction that had nothing left to act on.
- `read <image>?q=<question>` could not run through `omp.read`. The synthetic `ToolSession` the read tool runs on carried no model registry, so the host rejected the question with `Model registry is unavailable for image questions.` The registry and the active model string are now attached to that session, which is what the lookup needs to pick a model at all. Two limits stay: the read tool runs on an isolated settings instance, so a `modelRoles.vision` alias resolves to the default rather than the operator's configured role, and the registry is scoped to the read tool on purpose, since attaching it to every tool's session would make the host resolve `find.enabled=auto` against it and change which tools it constructs.

### Changed

- The execution guidance no longer offers `omp.ls('src')` as a worked example on a host that has no `ls` tool, where the call always rejects. OMP 18.3.2 dropped `ls` from `BUILTIN_TOOL_NAMES`, so the example advertised a shape that cannot run. The kernel guidance and the replaceable default slot now read one denied-tool list.
- `fabric_exec` builds its schema through the host's `legacy-typebox` module like every other fabric provider, instead of resolving `@oh-my-pi/omptype/typebox` to the plugin-local copy at a different version than the host's bundled one. The shim re-exports that module and adds validation, so `Type` and `TSchema` are unchanged.
- `docs/providers.md` named the `hub` tool as the job surface. In OMP 18.3.x `hub` is a slash command, and the job surface is the `/jobs` command plus the `wait` tool.

### Deferred

- The subagent session lifecycle is still unguarded, which is a deliberate choice rather than an oversight. A subagent session runs fabric's whole `session_start` path and its whole `session_shutdown` teardown against the shared process runtime, so finishing a subagent restores the host's core tools in the shared active set for the rest of the turn, until the next `before_agent_start` re-asserts them. Measured on host 18.3.2, that turn shows the active set going from 23 tools to 172 with `read`, `bash`, `edit`, `write`, `grep` and `glob` visible, and returning on the next turn. What shipped here is narrower on purpose: subagents keep working under fabric, and only the session identity became per-provider. Guarding the lifecycle instead would take `fabric_exec` away from subagents, which is a behavior change that deserves its own decision.

### Documentation

- The 1.20.0 entry claims full code mode hides `eval`. It does not: fabric hides only the tools it replaces, and `eval` is not one of them. `eval` stays on the direct tool surface, and the `judgment.*` provider is the route to a calibrated question from inside a fabric program.

## 1.25.1

### Fixed

- `MINIMUM_OMP_HOST_VERSION` raised to `18.3.0`. The startup host check still read `18.1.10`, so it stayed quiet on a host that cannot load fabric at all. The README and the certification host pin carried the same stale number.

## 1.25.0

### Fixed

- Fabric runs again on OMP 18.3.x. The host replaced `Settings.instance.get("<path>")` with typed registry handles, so every fabric read through the old accessor threw `Settings.instance.get is not a function` — `fabric_exec` reported it on the first shell call, where `async.enabled` decides whether a guest command may background. Reads now go through `cfgAsyncEnabled`, `cfgSkillful`, `cfgHideThinkingBlock` and `cfgTerminalShowImages`.
- `resolveJudge` no longer takes a `backend` key; fabric stopped sending one. The host removed the local-model judge selector, so the value was ignored while the call site still claimed it chose the chain.

### Changed

- Requires OMP 18.3.0 or newer (`@oh-my-pi/*` peer ranges and `MINIMUM_OMP_HOST_VERSION` raised from `18.1.10`). The registry settings modules do not exist on older hosts, so there is no version fabric can satisfy at once.

## 1.24.2

### Fixed

- `MAX_LEAF_ENTRIES` moved to `compaction/bounds.ts`. Importing it from `compaction/lcm-maintenance.js` pulled the ledger, SQLite and crypto into the module graph of `config.ts`, which every session loads at startup.

## 1.24.1

### Fixed

- `omp.find` runs the host's `glob` search, so fabric now owns `glob` in full code mode and leaves the host's own `find` alone. The host's `find` is a semantic search fabric does not serve; hiding it removed a capability without replacing it, and the kernel guidance claimed the two were the same work. Denial of a core tool is decided against the host tool that backs it.
- An oversized deterministic leaf is judged against `max(lcmMaxLeafEntries, 32)`, so a legacy leaf between 33 and 128 sources is excluded from the frontier again. Judging it against the configuration ceiling alone let such a leaf shadow the model summaries covering the same range, which is the defect 1.24.0 shipped to fix.
- `selectUpgrades` skips tainted nodes, so an oversized deterministic leaf cannot be upgraded into a single node that hides the bounded summaries beside it.
- A maintenance schedule arriving while the previous run settles now runs. The drain cleared the queued flag in `finally` without acting on it, so that pass waited for the next trigger.

## 1.24.0

### Fixed

- A compaction that cut inside a turn could drop the request the agent was working on. The summary now opens with that request verbatim, addressed as `[Active Request] lcm.raw:<session>:<entry>:<revision>`, taken from the session branch and never from model output. The block appears only for a split turn: the host's `isSplitTurn` decides when it is passed, and otherwise a cut whose first kept entry is not a user message counts as split. Traced on the session that lost its task after 851,722 tokens.
- Partial coverage no longer throws away finished summaries. Ready nodes render for the range they cover and the entries no summary covers yet render as a deterministic `[Recent Detail]` digest, one line per entry with tool calls and result status. Replaying the traced compaction against a copy of its ledger now keeps 10 model summary blocks where it kept none.
- The emergency leaf covers only the uncovered tail, split into chunks bounded by `lcmMaxLeafEntries` and `lcmMaxInputChars`. A whole-range leaf used to outrank every model summary on the next frontier walk and hide all of them.
- An oversized deterministic leaf, and any ancestor that inherited one, is excluded from the frontier, from condensation, and from the covered set, so the range it claims is summarized again in bounded pieces.
- When frontier blocks do not all fit, the render shares the budget instead of dropping whole nodes: each node keeps its text up to an equal share and the leftover is redistributed, so a 65 KB frontier reaches the model as ten addressed blocks.
- Address lists keep the newest addresses and mark the dropped ones as `+N older`, and a deterministic excerpt caps them at a tenth of its output bound. The traced summary spent 40% of its bytes on the oldest addresses; the replay now spends 2.9%.
- The tail digest is sized after the request head, so a tight `lcmMaxOutputChars` no longer clips away the newest lines it just promised to keep.
- One stored entry keeps one identity across the rewrites the host performs after the fact: inline image data hashes to `blob:sha256:<digest>`, opaque reasoning signatures, `retryRecovery` and a zero `errorId` are dropped, and a pruned tool result stays on the revision it replaced. Session migration counts a reused revision as a duplicate instead of an import.
- Maintenance opens up to `lcmMaintenanceConcurrency` leaves per pass, runs after every turn inside a long agent run, and coalesces schedules that arrive while a run is in flight. An emergency node whose evidence cannot fit one prompt is left alone instead of being replaced by a summary of a truncated slice.
- Full code mode hides the host's `glob` along with the core tools fabric replaces, and restores it on release. `glob` stayed directly callable because fabric's core list still said `find`, so file search sat on the direct path while every other file tool was routed.
- Captured tools keep every field the host forwards (`loadMode`, `deferrable`, `readsSkillUris`, `approval`, `strict`, MCP names); the wrapper copied a fixed eight-field subset. `fabric_exec` declares `readsSkillUris`, which the host reads to decide whether a tool can reach `skill://` content.

### Added

- `compaction.lcmMaintenanceRunSeconds` (60 by default, 10 to 600) bounds a maintenance run, with a settings row beside the other maintenance keys.
- LCM recall filters by `role`, `since` and `until`, orders a query by relevance, and skips the bookkeeping rows a call writes about itself. `memory.expand` on a bare session id or a file path reaches the session engine, so `before`/`after` context and absolute indices work again, and an `lcm.raw:` address widens through the session file.
- The full code mode system prompt names each routed core tool in both call shapes, states that a rejected direct call is the wrong call shape rather than a missing capability, and tells delegated agents to use the `omp.*` form.

## 1.23.0

### Added

- `omp.bash({ async: true })` runs the command as a host background job owned by the calling agent, resolving at once with `details.async.jobId`. The host delivers the finished job to that owner as an `async-result` follow-up, so the work outlives the program that started it and the agent receives its output. Before this the adapter built its own `ToolSession` with no job manager, and the parameter threw `Async job manager unavailable for this session` on every call. The agent's own `hub` tool inspects and cancels those jobs; `hub` is not a Fabric provider, so a guest program cannot reach it.
- `async` on the guest `omp.bash` contract, so the parameter type-checks without a cast.
- The owner is the live agent whose session id matches the identity the provider captured, and its own `asyncJobManager` is the one the job is registered on, so a secondary in-process session that the host deliberately left without a manager stays unarmed instead of registering jobs nobody delivers. The owner is re-resolved per call, so `/new` and a session switch keep delivering.

### Fixed

- The shell adapter advertised backgrounding it could not perform. Its isolated settings fell back to the schema defaults (`async.enabled` and `bash.autoBackground.enabled` both true), so the descriptor carried an `async` parameter and the description promised auto-background delivery on every session. `async.enabled` now follows the host and needs a resolved job scope; auto-background is pinned off, because a mid-flight handover would resolve a guest call with a job notice in place of the command's output.
- `omp.bash({ cwd })` now runs the same native shell definition as a plain call. It went through the legacy compatibility shim, whose schema carried only `command` and `timeout`, so a per-directory call silently dropped `env` and `pty`; those options now work, and such calls also gain artifact-backed output recovery and timeout-clamp notices.
- The advertised `omp.bash` schema keeps its parameter descriptions when `async` is available. The host's async-mode schema describes only `timeout` and `async`, which left `command`, `cwd`, and `pty` undocumented for the model exactly when the feature armed.

## 1.22.1

### Documentation

- Document `judgment.ask`, `judgment.stats`, and `judge.*` ergonomic helpers (`bool`, `choice`, `score`, `filter`, `classify`) in the `fabric-exec` model-facing skill.
- Document dual-bounded batch chunking (at most 25 items and 48 KiB) and `onFail: "keep-all"` fail-open data retention in `docs/judgment.md`.
- Update `README.md` capability overview and examples with batch semantic triage guidance.

## 1.22.0

### Added

- Runtime guest helper `judge` exposed under `globalThis.judge` across QuickJS, Node, and Bun executors. Provides ergonomic primitives `judge.bool`, `judge.choice`, `judge.score`, `judge.ask`, and batch utilities `judge.filter` and `judge.classify`.
- Dual-bounded batch chunking in `judge.filter` and `judge.classify` groups array items into requests of at most 25 items and 48 KiB JSON payload. Oversized items beyond 40 KiB are bounded in state payload while preserving original item instances in returned results.
- Fail-open fallback policy on `judge.filter` and `judge.classify` preserves items under `onFail: "keep-all"` when the backend fails or times out. Primitives support configurable fallback values.
- Transparent TUI card rendering for judgment calls in `src/ui/fabric-render.ts`. Replaces the ambiguous `ask` title with `judgment.ask`, displays question counts and instructions summaries, displays backend model names, and renders structured probability answers upon expanding the transcript card.
- System guidance examples in `src/core/system-guidance.ts` for fast semantic triage using `judge.filter` and `judge.bool`.

## 1.21.0

### Added

- Four judgment gates read the lane from inside Fabric, and every one ships off. `judgment.gates.toolExec` judges a tool call before it runs, `judgment.gates.toolOutput` judges fetched text before it reaches the model, `judgment.gates.delegation` judges the shape of a delegated run, and `judgment.gates.skills` names at most one skill for the turn. They ship off so their effects stay separable: turn on two at once and a behaviour change has two suspects. Every gate fails open, so a refusal from the lane leaves the code on the path it would have taken with no judgment at all, and with a gate off its call site costs two boolean reads and builds nothing.
- The tool-call gate asks whether running a call destroys state that cannot be recovered, and how far the worst plausible outcome reaches, over the prepared arguments the call will actually run with. A destructive or far-reaching verdict escalates to the `execute` class; `network` is reserved for a reach whose mass sits on shared systems, so an operator guarding outbound traffic is not prompted about a local delete. It escalates through the approval path that already exists by raising the call's risk class, so the operator sees the prompt they already know, carrying the reason. Fabric ships every approval class on `allow`, so on a stock configuration the gate forms a verdict and has nothing to escalate to; it starts having an effect once an approval class moves off `allow`.
- The tool-output gate screens text fetched from outside the session before it reaches the model. The scope is exact: `mcp.<server>.<tool>` other than its `$` control actions, a captured `extensions.web_search`, and a `read` whose path is an `http`, `https`, `issue`, `pr` or `mcp` URL. Every other call, including all seven core tools on a local path, is returned untouched with no lane contact. A hit returns a flagged envelope carrying `judgmentScreened: true`, the notice, the two probabilities and the redacted result, so a program branches on a field instead of parsing prose, and a miss returns the original value by identity. Redaction replaces prose, never a handle, and it decides on the value rather than on the field name: a fetched document controls its own keys, so exempting `data` or `uri` by name would let an injection choose the field it hides in. A string is prose when fewer than a third of its words are longer than any word in prose, which covers a base64 blob, a cursor, a uuid and a URL whether or not they are line-wrapped. Values that are not plain objects or arrays pass through by reference, so a Buffer stays a Buffer and a Date stays a Date. The notice appears once on the envelope, which is what keeps a result of ten thousand screened leaves from growing by megabytes. A large page travels as a deterministic head-and-tail sample, because an injected payload is commonly appended at the end; on a 197,604-character page the state measures 32,905 bytes against the 65,536-byte ceiling.
- The delegation gate picks the agent kind and the reasoning effort for a spawn, but only where the caller left the field unset, and only above a confidence floor, so a near-tie leaves the configured default in place. It offers only kinds whose own tool mapper and model normalizer accept this request, and it declines to reroute a run whose model the caller pinned, which keeps the gate from ever being the reason a run fails. The effort comes from the level the judge put the most mass on, never from rounding a probability-weighted index, so a distribution split between the extremes cannot configure a midpoint neither side endorsed.
- The skill gate ranks the roster in one request and reads the three best candidates properly in a second, putting one line on the message channel rather than the system prompt, so provider prefix caches stay warm. Measured on this machine's roster of 765 skills over a 14-case fixture, it names the labelled skill in 6 of 9 cases, suggests nothing on all 5 turns that needed nothing including two written to sound procedural with no skill behind them, and adds 1.1 seconds at the median and 1.9 at the worst. `bun run benchmark:skill-router` runs that measurement against any fixture. It runs the cases one at a time, because an earlier concurrent version reported queue time as per-turn latency and published a figure three times too high, and it excludes any case the backend failed to answer, because the gate fails open and a dead backend would otherwise read as a perfect false-suggestion score. It measures the ranker, not the agent, since only an end-to-end run shows whether the model then loads what was named.
- TypeSafe rejects a Choice carrying more than 255 options, which a 765-skill roster crosses on the first attempt. The ranker shards the roster into questions of at most 254 options and merges the winners before the second pass. Nothing in the tree documents that cap; the harness found it as an HTTP 400 on every request, with the gate failing open and suggesting nothing, which is how a design constraint should surface.

## 1.20.0

### Added

- `judgment.ask` answers typed questions about one state and returns calibrated probabilities: a `choice` picks one label and reports the distribution across them, a `bool` returns the probability of yes, a `score` returns a probability-weighted position on ordered levels. The backend is the host's judge, resolved lazily at first use through `@oh-my-pi/pi-coding-agent/judgment`, so `providers.judgmentProvider` keeps deciding between TypeSafe System One and the `tiny`/`smol` chat chain and Fabric does not hold a second opinion. Full code mode hides `eval`, which is where the host's own `judge()` helper lives, so a Fabric program previously had no way to ask a calibrated question at all. Verified inside a real session driven with `omp --no-extensions -e`: the resolved judge reported kind `typesafe`, label `typesafe/jev-latest`, and `usesTypeSafeJudge` true against the operator's own credential.
- Judgments raised over an identical state inside `judgment.coalesceMs` merge into one backend request, and the answers are split back to the callers that asked them, so two parts of a program that do not know about each other still share the wire. Measured against the live API, three questions from two independent callers cost one request and 440 input tokens; the same three asked one at a time cost three requests and 1,038 input tokens. Only an identical state merges, because the wire format carries one state per request. `judgment.maxConcurrent` bounds the requests in flight at 8 by default for the same reason: a program that judges a hundred items in parallel would otherwise open a hundred requests at once, and this surface spends real tokens.
- `judgment.ask` never throws for an operational reason. A host without the judgment module, a budget refusal, a state `JSON.stringify` cannot take, a backend failure, a blown deadline and a caller abort each resolve `{ ok: false, reason }`, so a judgment that cannot be obtained degrades to the decision the program would have made without it rather than becoming a new way for a turn to fail. The deadline settles the callers itself rather than trusting the backend to observe an abort signal. An oversized state is refused rather than truncated: cutting the evidence silently would change the answer instead of reporting the limit, and only the caller knows which part of its state is expendable. A failed first resolution is retried on the next batch rather than stranding the session, and concurrent first uses share one resolution. The six `judgment.*` keys are editable under `/fabric settings` → **Judgment** and documented in `docs/judgment.md`.

### Changed

- Host packages move from 18.1.10 to 18.2.6, which is where the judgment module ships. The bump carries API drift: `ThemeColor` now lives in `@oh-my-pi/pi-tui/theme`, `UserMessageComponent` takes `UserBubbleOptions` where it took a `synthetic` boolean, and `RegisteredTool` requires `sourceInfo`.

### Fixed

- The mirrored host tokenizer in `src/core/token-math.ts` under-counted every message the host had started charging for. OMP 18.2.6 charges 1200 tokens per image on `user` and `developer` messages rather than only on `toolResult`, counts `custom` and `hookMessage` like `toolResult`, adds `thinkingSignature`, `redactedThinking` and `anthropicServerTool`, bills `compactionSummary` frames at 5024, and measures UTF-8 bytes rather than characters. A user message carrying one image and the text `abc` scored 1 token against the host's 1201, so compaction thresholds fired late on any session holding images. `tests/host-parity.test.ts` now covers every arm it was missing, including a multibyte case that pins the byte semantics, and the mirror no longer throws on shapes the host tolerates: a non-array `content` object and a BigInt inside tool-call arguments both counted rather than aborting the estimate inside the compaction hook.

## 1.19.0

### Changed

- `omp.*` no longer reaches a core tool OMP itself has turned off. Discovery omits the denied names, and a call rejects with `OMP tool bash is not permitted by OMP's active tool selection`; a child worker's inherited `OMP_FABRIC_TOOL_ALLOWLIST` keeps its own message and the two intersect. A denied name is refused before the registry's name repair runs, because a hidden action otherwise looks like a typo: with `grep` denied, `omp.grep({ pattern, path })` repaired into `omp.find` through the shared synonym class and searched for filenames, which validates and answers the wrong question. Providers declare this through the optional `denialMessage(actionName)` hook. The authority is the host's active set with Fabric's own hiding undone, because full code mode removes the native core tools before the runtime activates: reading `getActiveTools()` at that moment returns `["fabric_exec", "task"]`, measured by driving the extension entry, which would have denied all seven core calls in the only mode where the adapter is installed. It is read per call rather than snapshotted, so toggling a tool takes effect without rebuilding the runtime, and an empty host set reads as unknown and denies nothing.
- The kernel guidance names the denied core tools for the session and stops recommending `omp.edit`/`omp.write` when the host has turned them off, so the model is not steered toward a call that can only fail. The guest type declaration is unchanged: property-existence diagnostics (TS2339) are deliberately dropped by the guest checker, so narrowing the declared surface would have been decoration rather than a gate.

## 1.18.4

### Fixed

- Full code mode names the file-editing path. It hides OMP's native `edit` and `write` from the model by default — `effectiveToolCaptureConfig` strips every core name but `fabric_exec` from `keepVisible` — while the guidance mentioned `omp.edit`/`omp.write` only as return-shape examples, so a model that had lost its edit tool reached for `omp.bash` and tried to reshape TypeScript through `sed`, a heredoc and `node -e` across three consecutive turns before reverting its own work with `git checkout`. The clause states a preference rather than a prohibition, so shell-driven formatters and codemods stay allowed, which is what `prewalk.detectShellWrites` exists to catch; and it rides `fabricExecutionKernelGuidance` rather than the replaceable execution slot, so a custom execution profile registered with `placement: "replace"` cannot delete it. An `omp.write` / `omp.read` round-trip of a payload carrying backticks, `${}`, a backslash, an escaped quote, `\u00e9` and an emoji returns byte-identical at 223 of 223 characters, so the edit path itself was never the defect.
- The advisor no longer prescribes tools it has not seen. Its prompt receives the parent event and recent transcript but never the host's tool surface, and on the escaping failure above it emitted a blocker telling the main agent to use "the session's native `write` or `edit` tool directly on the file path" — advice full code mode makes impossible to follow. Both advisor prompts now require transcript evidence that a tool is callable before naming it, and state that the main agent's file tools are `omp.edit`/`omp.write` under full code mode. The copy in `fabric-ambient` is corrected alongside `fabric-advisor`, since both create the same `advisor` actor through the same setup program.

## 1.18.3

### Fixed

- A captured tool that re-registers a built-in keeps its delegation seam when called through `fabric_exec`. The capture wrapper mirrors the host's `wrapRegisteredTool`, but built the tool context with a bare `createContext()`; the host passes a second argument naming the tool, and that name is the only thing that makes `ctx.invokeTool` exist. Found through `@tickernelz/omp-telegram`, whose `ask` replaces the built-in and races the TUI dialog against Telegram buttons: through Fabric the TUI arm was skipped and only Telegram answered. Bounded by `hasNativeTool`, so a captured tool that shadows nothing still receives `undefined`, and an explicitly supplied context is still passed through untouched.
- The packing gate reads `npm pack --json` from npm 12, which reports an object keyed by package name where npm 11 reported an array. The gate had indexed `[0]`, so it compared against no files at all instead of failing.

## 1.18.2

### Fixed

- Closing a session no longer reports `handler timed out after 2000ms`. Teardown awaited two things without a bound: maintenance that shutdown had just aborted, and an entropy compile in flight. A summary model call can hold its side for as long as its own timeout allows, so a session closed shortly after a turn spent that wait inside the host's 2-second teardown budget. Both now wait briefly and then detach, and the ledger closes when the aborted work finally unwinds.

## 1.18.1

### Changed

- Summary descent asks the same active-branch predicate every other call site asks. It had expressed the rule a second way, treating a missing branch binding as permission where the rest of the adapter treats it as refusal. The divergence was unreachable, because `expandSummary` refuses a missing binding first and the binding stopped resolving by session id in 1.18.0, so no behaviour changes.

## 1.18.0

### Fixed

- A forked session no longer starts with an empty frontier. LCM identified a source by `sessionId:entryId:revision`, and a fork mints a new session id while keeping the entries it inherited, so every summary the parent built fell out of the fork on its first readback. A source is now identified by its entry id and payload hash, and the live source set decides membership instead of the session id. Measured on a production ledger, a 400-entry branch that covered 160 sources keeps all 160 after the fork; it covered 0 before.
- `memory.recall` and `memory.expand` accept an inherited summary and its raw sources. The active-branch binding resolved by session id, so a fork was served summaries whose addresses it then refused to open.
- A summary the parent left pending no longer suppresses the fork's own leaf over the same entries, which previously dropped up to one leaf window from coverage until the parent session was resumed.

### Changed

- `LcmLedger.readRawKeys` returns `contentHash` alongside each key so the coverage map builds the same identity the frontier uses.

## 1.17.0

### Fixed

- Summaries stopped leaving the frontier one message after they were built. LCM stamped each stored entry with the host's leaf id, which is the id of the newest entry, and then filtered the frontier on it, so a node matched only until the next message arrived. The label is gone from the model: `LcmNode` no longer carries it, leaf and condensed identity no longer hash it, and the four selectors no longer filter on it. A production ledger of 5,400 entries held 106 of 133 nodes behind 36 dead leaf values and served 2 of 400 sources; the same branch now serves 160 of 400. Existing ledgers keep the labels in a column nothing reads, so nothing migrates.
- Branch isolation now rests where it was already exact: a summary is served only when every source it covers is on the live branch. `selectLeaf` applies that same predicate when it decides which entries are already summarised, so an entry covered only by a node the live branch cannot serve is summarised again instead of being skipped forever.
- `getFrontier` drops a node whose sources another selected node fully contains, so a rewind that remints a covered prefix can no longer put the same range into a compacted prompt twice.

### Changed

- `branch` was removed from `LcmCompactionInput`, `LcmCompactionOutput`, `LcmSummaryNode`, `LcmDashboardNode` and the memory branch binding. `createLeaf` and `createCondensed` now require their arguments rather than defaulting to an unscoped selection.

## 1.16.0

### Added

- `/fabric lcm` opens a dashboard of its own for the LCM ledger, with four tabs: `health` runs a doctor over seven checks and offers a one-key repair for the ones that carry one, `graph` pages the summary nodes and opens the raw entry behind any source, `coverage` draws every stored branch entry as one aggregated cell above the text a compaction would serve, and `jobs` lists maintenance work failure-first with `r` to requeue and `l` to release stuck leases.
- An automatic repair ladder persisted in the ledger (`repair_ladder`): one repair per turn boundary, a failing check preferred over a warning one, five attempts per fault class with 30-second backoff doubling to 8 minutes, parked and reported once the budget is spent, and cleared after its check has been quiet for half an hour.
- A ledger directory (`projects.json`) that remembers the key each project path was first filed under, so a project whose directory changes inode keeps its history, plus a daily sweep that removes a ledger only when its project directory is gone and nothing has written it for 30 days.

### Fixed

- A session file the host has not written yet is reported as absent rather than as a reconciliation error, so a fresh session no longer opens `degraded` with a fault it cannot act on. Reconciliation re-runs once the file appears.
- Readback hashes each branch entry and appends only the ones whose payload is not stored yet, which lets it run on every message instead of once a turn; an entry amended in place still gains a revision.
- The frontier cache is invalidated whenever readback, reconciliation, maintenance, compaction, or a repair changes what it summarises, so coverage can no longer report a stale figure.
- The jobs page orders failures first in SQL, so a recent failure is visible on a ledger holding more jobs than one page.
- `BACKUP_MANIFEST_VERSION` moves to 3 because the ledger snapshot now digests the repair table; an older backup is refused with the versioned message instead of a raw SQLite error.

### Changed

- The LCM view left the shared `/fabric dashboard`; key `3` is gone and the help screen points at `/fabric lcm`.

## 1.15.0

### Added

- Support for compaction custom instructions and preserve items in LCM: `renderAddressedFrontier` and `emergencyReduce` now render a `[Compaction Request]` block when instructions or preserve entries are supplied via `compact.request`, matching the deterministic compactor's policy contract.
- SQLite indexes on `summary_nodes(project_key, created_at, node_id)`, `maintenance_jobs(project_key, status)`, and `summary_edges(child_id, parent_id)` to eliminate unindexed table scans during node listing, job scheduling, and ancestor edge traversal.
- Warning logging and UI notifications on compaction hook errors before cancellation, preventing silent context blowups.

### Fixed

- Transaction batching during session readback and compaction: `readback()` and `compact()` now wrap raw entry persistence in an explicit ledger transaction, collapsing hundreds of sequential synchronous SQLite fsync operations into a single atomic commit.
- Dirty flag enforcement in `LcmRuntime`: `syncAndSchedule()` now checks `this.dirty` and active session binding to skip redundant full-branch readbacks on idle turns.
- Memory allocation in `clipUtf8End`: trailing text slices are now bounded to `maxBytes * 2` before codepoint conversion, eliminating multi-megabyte array allocations when producing emergency excerpts.

## 1.14.0

### Added

- `compaction.lcmMaintenanceConcurrency` (default 3, clamped to 1-8, editable under **Compaction → Maintenance concurrency**) is how many summary jobs one maintenance run holds a lease on at once. Maintenance ran one job at a time before this, so the default multiplies the spend rate of a run by three over the same wall time; `lcmMaxDailyModelCalls`, `lcmMaxSessionModelCalls` and `lcmMaxDailyModelSeconds` stay the ceiling. Measured against an 8-job session backlog at 15 seconds per call, a run cleared 4 jobs per turn at 1 and all 8 in one turn at 2 and at 3.

### Fixed

- A lapsed lease no longer drops out of the concurrency count and the budget reservation while its call is still running. The claim counted a lease as live only while `leaseUntil` was in the future, and the sweep returned the slot 60 seconds later, so a job in that gap was reserved for by nothing. Measured with a fake clock at cap 3 against a 4-call budget: three claims, a correct refusal of the fourth, then 31 seconds of clock advance admitted two more claims for five concurrent calls at a cap of 3, and the budget check reported room with three unrecorded calls outstanding. A claim, a steal, and the claimable-job query now all treat a lease as held until 60 seconds after it lapses, the moment the sweep hands the slot back.
- A claim refused for contention no longer spends one of a job's three attempts. `dispatch` sized its worker pool once while `claim` re-read the live setting, so lowering the concurrency mid-run left surplus workers refused with `project lease held`, and the catch could not tell a refusal from a model failure. Measured through the runtime with 8 jobs at concurrency 3 lowered to 1, 4 of the 8 carried an attempt they never earned; three such runs retire a job to `failed`, where the sweep and the scheduler both skip it and its range falls back to the emergency excerpt for the life of the project. A refusal now carries its reason, a surplus worker retires before it takes a job, and a refused claim leaves the job pending with its attempt count and the runtime's health untouched. The single-job cap of 1.13.1 and earlier threw the same refusal at a second process working the same project, so a ledger written before this release can hold jobs retired that way. One maintenance pass returns such a job to pending with its attempts cleared and marks it, so no later pass can take it a second time.
- Recovering a job an older ledger retired for contention no longer masks a real fault. The recovery matched any of the five refusal reasons under any `Word: ` prefix, so it also took a job retired on a genuine `budget exhausted` failure, the exact text completion throws when a real cap is crossed, and one retired on a provider `AbortError: job not eligible`. Once matched a job never stayed retired: five rounds of three real failures produced five recoveries with attempts cleared each time, so a permanently broken job cycled and its fault never surfaced. This release cannot write a refusal into a job's error at all, since `run` rethrows a fence, the dispatcher filters refusals before it records a failure, and `fail` is lease fenced. The rule is what it always was, a migration for ledgers written before 1.13.2, and it now reads as one: it takes only the two exact strings the older code wrote for a contention refusal, `LcmRejection: job lease held` and `LcmRejection: project lease held`, it consumes that error when it acts, and it marks the job so a second recovery needs a second ledger.
- A hard-threshold compaction is no longer cancelled by a lease its own last-resort claim could not take. `claimEmergency` inherited the 60-second reclaim grace from the ordinary claim, so a lease left by a dead worker refused it for 90 seconds: measured, refused at 30 seconds and one millisecond, admitted only at 90 seconds. The compaction hook turns a throw from `compact` into a cancellation with no summary and no notification, so that window silently cancelled compactions for three times as long. The emergency claim ignores the concurrency cap and the budget already, and the reclaim grace exists to hold a slot for the reservation those two read, so it now takes a lapsed lease at 30 seconds. A refusal it can still meet, a lease a live worker holds, returns the deterministic excerpt it had already built and leaves the node to the lease holder.
- The lease sweep no longer carries a window a caller can drop. Its grace was a parameter defaulting to `0`, and a sweep at grace `0` returns a running job to pending while its call is live, which drops it out of the live-lease query and reopens the reservation hole. The grace is now the constant every other member of that predicate reads, with no way to pass another.
- A completion fenced by a stalled lease no longer retires the job. Every lease of a fan-out batch lapses together, so one stall charged an attempt to all of them at once. The work may well have succeeded and only the bookkeeping was refused, so a fence is now reported as a fence: nothing is recorded, the node is left for whoever holds the lease next, and the attempt count stays where it was.
- The token, cost, and wall-time budgets reserve for a call before it is made. Those three dimensions were tested against recorded usage with nothing reserved, so with 350 input tokens of headroom at 100 tokens per call, 9 jobs were admitted; every call past the third was paid for and refused at completion, which left the recorded total below the cap and admitted the next job on the same reasoning. A claim now reserves the average consumption per call recorded today for itself and for every live sibling lease. Two cases still pay for a call that will be refused: the first calls of a UTC day, where nothing is recorded and the average reserves zero, and a call heavier than today's recorded mean, which the average understates. In both the call is made, completion refuses its result against the exact cap, and the range falls back to the deterministic excerpt with no usage recorded.

### Changed

- The documented concurrency bound is the bound the code holds. `docs/compaction.md` carried both "One project model job runs at a time" and the new concurrency sentence, and it generalized the call reservation to every budget dimension. It now states what is enforced: leases at once never pass the setting, calls and per-dimension averages are reserved per live lease, a lease is reserved for until 60 seconds after it lapses, and a process stalled through the full 90 seconds of lease and reclaim window can push concurrent calls past the cap with its own result refused. It also names the two cases where a reserved-average claim pays for a refused call, the once-per-job bound on recovering an older ledger's contention retirements, and the 30-second window the compaction's own last-resort claim uses.

## 1.13.1

### Fixed

- The status line no longer reads `healthy` beside a fault. `state` described the ledger file and the fault message described the runtime, and printing them side by side produced `lcm · healthy · … · degraded: …`. The report now carries one reconciled status, with the ledger's own word kept separately, so a renderer added later is correct without repeating the reconciliation. When the two facts differ the line says `degraded (ledger healthy)`.
- Reconciling the live session's own file while that file is being appended is counted as a raced read and retried, no longer as an error. The reader validates the file size before and after, and a session writing its own transcript trips that check by construction. A source that never settles is reported as incomplete discovery. An unreadable file, a cross-project mismatch and a dropped entry are all still counted and surfaced exactly as before.
- A reconciliation fault no longer outlives its cause. It was recorded once at session selection, and with a single call site nothing revisited it, so one momentary race pinned the message for the rest of the session. While an error is outstanding the runtime re-runs the same check at the turn boundary, at most three times per session, and only a clean pass replaces the record.
- Long lines wrap on every tool surface. 1.13.0 fixed the multicall renderer; the single-call and settled-result surfaces in `fabric-exec-tool.ts` kept clipping, one of them because wrapping was tied to whether the call happened to produce agent preview lines. That flag was tracked to the commit that introduced it and protected nothing. Wrapping is now the default in `BoundedLineList` and cannot be omitted at a call site; the row limit is the only knob. Nine call sites across two files were audited, and the four that could clip user-visible content now wrap.

## 1.13.0

### Fixed

- LCM maintenance runs when there is work, so the summary DAG exists before a compaction needs it. 1.12.0 gated maintenance on context occupancy reaching `compaction.softThresholdRatio`, but compaction serves a precomputed frontier and itself pushes occupancy back down, so a real project could sit below the threshold indefinitely while its backlog grew. Measured on a live ledger across a turn boundary: entries rose from 10,001 to 10,005 while pending jobs stayed at 96, completed stayed at 84 and zero model calls were made. A pass is now due when the active branch carries a leaf's worth of uncovered entries, when a claimable job for that branch is waiting, or when occupancy reaches the ratio. The daily and per-session model budgets are the ceiling: an exhausted budget schedules no pass at all, which also stops an exhausted budget from burning a job's attempts until it retires.
- A maintenance job whose owner died is reclaimed whatever the occupancy. The sweep sat inside the gated pass, so on a project below the threshold a dead lease was stranded forever; the live ledger carried nine, expired between ten and eighteen hours earlier.
- Long tool rows wrap in the compact display. They were clipped at the right edge with no marker, so the end of a command or an error was simply gone. Compact rows wrap to three rows and say ` …+N` when more was dropped; expanded output is unchanged. The header, the phase row, a failed call's error text and the hidden-calls line were never wrappable in either mode and now are.

### Changed

- `compaction.softThresholdRatio` is a floor that forces a maintenance pass, no longer the permission to run one. Maintenance also runs on its own backlog, so the ratio now covers the tail below one leaf before a compaction asks for it. The `0`-is-off convention, the fail-open on an unreadable occupancy reading, and the clamp range are unchanged.

## 1.12.0

### Fixed

- LCM stopped summarizing once a project passed 100 finished maintenance jobs, and said it was healthy while it did. The scheduler read its queue through a generic oldest-first page capped at 100 rows, completed jobs are never pruned, and every pending job eventually fell outside that page; the guarded call that would have run them did nothing, and the surrounding catch discarded the reason, so stranded jobs kept attempts 0 and error null. On the ledger that surfaced this: 146 jobs, a page holding 99 completed plus one running whose lease had expired ten hours earlier, and all 46 pending jobs outside it. Two ledgers on that machine were stranded at 79 and 41 jobs. Jobs are now selected by eligibility in SQL, so the limit bounds work per pass and never visibility, a node's job is read by key, an expired lease returns to pending, and a failure the lease fence cannot see is recorded. Replaying the same ledger, claimable work goes from 0 to 98. An upgraded binary heals a stranded ledger on its first maintenance pass with no action from you.
- Compacted summaries carry the addresses of what they summarized. Each frontier node now renders its own `lcm.summary:` address and the `lcm.raw:` addresses of its sources, or its children when condensed, written from ledger data after the frontier walk and never read back out of model output. Before this the summary was joined model prose, so nothing in it could be expanded. When the byte bound is reached, whole nodes are withheld and named with their addresses; a node is never cut in half and an address is never half-written.
- `memory.recall` reached the newest history instead of the oldest. It read the first 1,000 rows of an ascending ordering, so on a 23,833-entry session it could see 4% of the history and never the part just compacted.
- `memory.expand` on a summary address returns the messages the summary was built from, each with its own address, and descends one level for a condensed node. It previously returned the summary's own text. A constituent longer than the page budget now resumes at its offset before the page advances, so `memory.walk` completes; on a real ledger 10.4% of entries were over the old bound and 33 of 42 ready nodes carried at least one.
- Summarization converges. It escalates from detail to bullets at half the target to a deterministic excerpt, and a level is accepted only when it shrinks its input in UTF-8 bytes. The write gate enforces the same bound for any caller, and the deterministic level is now smaller than its input for every input, including ones below its old minimum.
- Deleting a project removes its quarantined rows. They previously kept a summary's full text while the delete manifest reported nothing remaining. The manifest now counts every table that can hold project content and reports rows it cannot attribute.
- Overflow from a truncated tool result survives. It went to a temporary directory nothing referenced, and a failed write dropped the pointer in silence, so a truncated result read as complete. Overflow now lands beside the ledger under the Fabric state directory, and a failed write says so in the visible text.

### Added

- A full-text index over the immutable store, so `memory.recall` answers from an index instead of a scan, and `queryMode` literal, phrase and regex are honored on the LCM route. Where the SQLite driver has no fts5 the search degrades to a bounded scan and reports itself incomplete.
- `compaction.softThresholdRatio` (default 0.55) gates maintenance by context occupancy, so a session below it costs no summarization calls. Persistence is never gated: every entry is still logged. `compaction.hardThresholdRatio` (default 0, off) exposes a forced compaction trigger; the host keeps owning that trigger until you set it. Both treat 0 as off.
- `retention.outputArtifactMs` (default 7 days) and `retention.outputArtifactMaxBytes` (default 256 MB) bound the overflow directory. The sweep runs on the first overflow write of a session and at most every five minutes, and it never removes a file a running session still points at.
- The LCM view names what session reconciliation dropped, so entries skipped as oversized are visible instead of being counted as a healthy import.
- Every configuration key is editable from `/fabric settings`. 39 of 165 keys had no working row: some were absent, and one rendered as editable while doing nothing on Enter. Memory, Speculation and Models gained sections, per-tool capture risks are derived from the config so a new default entry appears on its own, and the host call timeout map became a real editor. Four keys stay file-only or aliased by an enumerated decision that carries its reason: `components` and `schema.trustedCommands` hold records a fixed row cannot validate, and the two per-model compaction threshold maps are written through the single threshold row for the active model. A test derives the key set from the config at run time and fails when a new key arrives without a row, proving for each row that it reads and writes that exact path.

### Changed

- The backup manifest is version 2. Its digest covers a table that did not exist before, so a backup taken with an earlier release no longer matches; restoring one is refused by version instead of failing as corruption. Take a fresh backup after upgrading.
- The delete manifest is version 2 and reports per-table counts.
- Foreign keys are enforced on the summary graph. The derived tables are rebuilt once on first open, and rows that cannot satisfy a constraint are recorded rather than dropped.
- The summary expansion page budget is 20,000 characters, matching the raw route. `entryCount` on that route counts the whole descent, and an out-of-range index, range or offset is refused instead of clamped.
- Indexed and degraded search agree. Both tokenize the query the same way, so a substring like `oo` no longer matches `foobar` on one backend and not the other.

## 1.11.0

### Fixed

- The deterministic excerpt no longer starves its own content. Its provenance budget was computed as everything the header did not take, so a node with many sources consumed the whole limit and the excerpt was left with nothing. Measured against a 150-source node: at the 16,384-char default the excerpt carried 0 bytes of content before and 7,760 after; at 4,096 it carried 0 before and 2,417 after. Content now holds a floor of 60% of the budget and takes whatever provenance does not use.
- Provenance truncates at handle boundaries and states what it dropped, as `+137 more`. It previously cut mid-identifier, leaving a trailing fragment that resolved to nothing.
- Deterministic nodes carry the recovery pointer. Model-written summaries already named `memory.recall` and `memory.expand`; the deterministic renderer named nothing, so the excerpt that had lost the most detail was the one that never said how to get it back. At limits too small to hold both, the pointer is dropped before content is.

## 1.10.1

### Fixed

- The Activity and Topology footers now list `3 lcm`. The view shipped in 1.10.0 but only the `?` help screen named its key, so from the two views that can reach it the ledger was invisible. A test fails if either footer stops advertising it.

## 1.10.0

### Added

- The dashboard carries the LCM ledger on key `3`. It shows the coverage band for the active branch, the node graph paged in bounded requests, the text a compaction would assemble right now beside the session payload it draws from, and a node detail that opens the exact stored raw entry behind any source. A node whose excerpt was later replaced by a model summary shows both, so the upgrade can be judged rather than assumed.
- Summary nodes keep their replaced text. `summary_node_revisions` records the prior text and model hash whenever maintenance rewrites a node, which is what makes the excerpt-versus-summary comparison possible.

### Changed

- `/fabric lcm` is gone; the dashboard view replaces it. The single-line summary in `/fabric status` stays.
- The ledger read paths that feed the view are aggregates rather than row walks. Measured on a live 5,392-entry session: the coverage scan reads identity columns in 15.7 ms against 150.7 ms for the previous full-row walk, and session payload size is one aggregate at 35.2 ms against roughly 620 ms for the per-entry loop it replaces. Preview, coverage, and the coverage map now share a single frontier walk, and node listing pages in SQL rather than slicing an oversized read.

## 1.9.1

### Fixed

- Reconciling the session a run is actively writing failed every time, so the live session contributed nothing to the ledger and `/fabric lcm` reported a degraded runtime. The reader compared the file's size and mtime before and after reading and rejected any difference, but session JSONL is append-only and a live session grows during the read: a concurrent writer produced `errors: 1, imported: 0` on five attempts out of five. A longer file is now accepted, and only a shrinking one is refused; the same fixture then imported 4,044 entries and kept up with the writer.
- Tagging a release stopped publishing the GitHub release. The CI rewrite in 1.8.1 dropped that step while removing duplicated verification, so v1.8.1 through v1.9.0 reached npm with no release entry. The step is restored and the missing releases were created.

## 1.9.0

### Added

- `compaction.lcmModelTimeoutSeconds` bounds one summary call and defaults to 120 seconds, raised from a hardcoded 60. A leaf may now carry 200,000 characters of evidence, which a slower provider could not always summarize inside the old minute, and overrunning it writes a deterministic excerpt while the model is healthy.
- Every compaction key is editable in `/fabric settings`. Eleven of them, including the maintenance passes, leaf and prompt bounds, model budgets, and the new timeout, were reachable only by hand-editing `fabric.json`. A test now fails when a compaction key has no panel entry.

## 1.8.3

### Fixed

- The compaction line in `/fabric status` read `6/24 model summaries`, which looks like a quota of 24. It was the share of ready nodes the model wrote, and model calls carry no quota. The line now reads `24 nodes (6 by model, 18 excerpt)`.

## 1.8.2

### Fixed

- Upgrading a deterministic node left the text readers actually see unchanged. Context assembly serves the frontier, and a leaf folded into a condensed parent is no longer on it, so replacing that leaf's excerpt with a model summary improved nothing while spending a model call; the parent kept prose written from the excerpt and, carrying a real model hash, was never reconsidered. An upgrade now reopens the ready ancestors of the node it improved, so the summary that reaches the model is rebuilt from the upgraded child.
- The Test workflow keyed its concurrency group by branch, so a second commit cancelled the run still verifying the first. The release gate reads the run for the tagged commit and would have refused a cancelled one, which this repository's push-then-tag rhythm makes likely. The group is keyed by commit.

## 1.8.1

### Changed

- CI stops repeating work. Release ran the full Windows check and then a second full check through `prepack`, so publishing a tag re-verified a commit main had already verified, seven minutes for zero new information. Release now waits for the Test run of the same commit, builds `dist/`, and publishes without lifecycle scripts. Test splits its suite into two shards per platform and carries typecheck, build, and dead-code lint on one shard rather than both, and every workflow restores the bun install cache, which was the slowest step on Windows at 36 seconds.

## 1.8.0

### Changed

- Model summaries carry no budget by default. `lcmMaxDailyModelCalls`, `lcmMaxSessionModelCalls`, and `lcmMaxDailyModelSeconds` now default to 0, which means no cap, so a deterministic excerpt appears only when the summary model cannot be called. Setting any of them applies that cap, and `compaction.lcmModelSummaries: false` turns model summarization off outright for a session that should never spend on it.

### Added

- Maintenance replaces a deterministic node with a model summary once the model answers again. A node written by the emergency reducer previously owned its source range forever, because leaf selection treats any ready node as covering its sources, so a single provider outage or exhausted budget left that range as an excerpt permanently. `/fabric lcm` reports how many such nodes are queued.

## 1.7.0

### Added

- `/fabric status` reports an LCM line, and `/fabric lcm` reports the detail behind summary quality: frontier coverage for the active branch, model-written against deterministic nodes, pending jobs, today's model spend against its budget, and the effective pass and leaf limits. It names the cause when the frontier is thin, when the remaining daily budget cannot fit another call, or when no summary model is set, which previously took a hand-written SQLite query to discover.

## 1.6.0

### Fixed

- LCM compaction fell back to deterministic excerpts after about four model summaries per day. The maintenance budget spent a 60-second wall-time quota that is accounted per project per day, and each summary of a real session took roughly fourteen seconds, so the fifth call was refused and every later node was written by the emergency reducer. Observed on a live 2,368-entry session: four model-written leaves covering 32 sources, twelve deterministic nodes, and 55,110 ms of 60,000 ms spent. The daily quota is now 7,200 seconds, a separate 60-second guard bounds a single maintenance run so turns stay responsive, and the compaction that fires reads model summaries.
- Leaf selection clipped evidence. A leaf took a fixed count of entries with no regard for their size, and on the measured session the ninetieth-percentile leaf reached 62,040 characters against a 48,000-character prompt bound, so the tail was cut before the model saw it. Leaves are now packed up to the input budget and always carry at least one entry.

### Changed

- Compaction defaults target model summaries rather than fallbacks: leaves hold up to 32 entries (was 8) inside a 200,000-character prompt budget (was 48,000), a maintenance run makes up to 8 passes (was 4), and the model budget allows 512 daily and 256 per-session calls (was 32 and 16). On the measured session this covers the same 2,368 entries in roughly 43 calls rather than 296.

### Added

- `compaction.lcmMaxDailyModelCalls`, `compaction.lcmMaxSessionModelCalls`, and `compaction.lcmMaxDailyModelSeconds` expose the model budget that was previously a fixed constant.

## 1.5.0

### Added

- LCM runs on Bun's own SQLite. `src/storage/sqlite.ts` resolves `node:sqlite` first and falls back to `bun:sqlite`, so a runtime that ships only Bun's driver keeps durable ledger compaction rather than losing it. The ledger, maintenance, backup, checkpoint, rollback, and restart paths are covered against the Bun driver directly.

### Fixed

- Installing or loading the extension failed outright on runtimes without `node:sqlite` (`Failed to load extension: Could not resolve: "node:sqlite"`), which took down every Fabric feature rather than only LCM. The entry bundle pulled the ledger in statically through `src/index.ts`, `src/agents/handoff.ts`, and the memory provider. The sqlite-free identity and payload helpers now live in `src/storage/lcm-identity.ts`, the LCM runtime loads from the stable lazy entry `dist/compaction/lcm-runtime.js` only when compaction needs it, and a runtime that cannot resolve `node:sqlite` keeps the extension running with compaction delegated to OMP core plus one warning. `bun run build` now fails when anything in the startup static graph imports `node:sqlite`.
- Windows CI failed on unrelated files with 5 s test timeouts that passed on rerun, and the v1.4.6 release was correctly withheld by the new Windows gate because of it. The suite now scales its test and hook deadlines on Windows runners, where it executes roughly three times slower, and keeps the tight defaults elsewhere.

## 1.4.5

### Added

- `compaction.lcmMaintenancePasses` (1-64, default 4) bounds how many leaf/condense passes one maintenance run makes. A run summarizes at most `lcmMaintenancePasses x lcmMaxLeafEntries` raw entries, so the knob trades model spend for frontier coverage on sessions that ingest faster than maintenance keeps up.

### Fixed

- Maintenance used `lcmMaxCondenseChildren` as its work budget, so the condensation fan-in silently decided how much summarization ran per turn. The two are now separate: fan-in shapes the DAG, passes bound the work.
- Process-spawn tests in the actor and agent managers ran under the 5 s default timeout and timed out on Windows runners while passing on rerun. The six spawn-bound tests now carry the 30 s timeout their siblings already used; no assertion changed.

### Changed

- Releases wait for a `windows-latest` check job before publishing. `prepack` already ran the full gate on Linux, but a tag could publish while the Windows matrix leg was red.

## 1.4.4

### Fixed

- Changing Compaction > Summary model (or any LCM bound) took effect only in the next session. The runtime captured its options once at construction and is rebuilt only when the project, cwd, or engine changes, so a model picked mid-session kept summarizing with the previous one. `LcmRuntime` now resolves its options at use time and the extension supplies them from live config, so the next maintenance pass and the next compaction read the current setting.

## 1.4.3

### Added

- `/fabric settings` exposes Compaction > Summary model. The entry opens the OMP model picker, so the LCM summary model is chosen from the models OMP actually has rather than typed by hand, and Inherit clears the override back to the active session model. The setting was previously reachable only by hand-editing `compaction.summaryModel` in `fabric.json`, which left reasoning models summarizing transcripts at their own price.

## 1.4.2

### Fixed

- Resuming a session failed with "LCM session reconciliation failed with exit code 1" and imported nothing. Real OMP session files start with a `type: "title"` preamble record and declare the `type: "session"` header on the next line, but the reconciler required that header on line 1 and rejected the file. It now accepts the header after preamble records and reports a source that never declares one. Measured against real session files: 4,375 / 3,928 / 9 entries imported with zero malformed rows, where every one previously imported zero.
- Reconciliation no longer aborts a resume over per-row diagnostics. Malformed or oversized rows stay reported in the result counts, and only a genuine ledger or I/O error marks the runtime degraded.

## 1.4.1

### Fixed

- LCM suites left SQLite handles open on windows-latest: Bun's `node:sqlite` keeps the database, WAL and shared-memory descriptors open after `close()` reports the handle closed, releasing them only at collection, so `afterEach` removal failed with `EBUSY`. Tests now hand every ledger and runtime to a shared fixture that closes tracked handles, drops their references, forces collection, and retries removal, tolerating only lock codes on Windows. `LcmLedger.close()` is idempotent and marks itself closed only after the underlying close succeeds.
- The ledger backup test asserted POSIX permission bits on Windows, where `chmod` honours only the read-only flag; that assertion now runs where it has meaning.

## 1.4.0

### Added

- Replaced active Fabric compaction with durable LCM context management using a SQLite raw ledger, hierarchical leaf and condensed summaries, source lineage, bounded emergency reduction, and exact memory recovery.
- Added on-demand reconciliation for the selected resumed OMP session; unrelated sessions are not imported during startup.
- Added bounded summary-model maintenance with public OMP model resolution, lease fencing, retry limits, daily usage budgets, branch isolation, and operational backup/deletion safeguards.

### Changed

- `compaction.engine` now accepts `lcm` or explicit `omp`; persisted `fabric` values migrate to `lcm`.
- `memory.recall` and `memory.expand` can use the lifecycle-owned LCM ledger while preserving bounded active-branch recovery.

## 1.3.4

### Fixed

- The 1.3.3 regression test compared a Windows path against a JSON-escaped message string, so windows-latest failed on backslash doubling and the `RUNNER~1` short path while the behaviour under test was correct. It now asserts on the filesystem: the file exists under the artifacts root and does not exist under the fallback root. 1.3.3 was tagged before that job reported, which is why a release carries a red Windows check.

## 1.3.3

### Fixed

- **A `local://` write and a `local://` read still disagreed after 1.3.2.** Delegating to the host write tool stopped the literal `local:` directory, but the two sides derived different roots. `resolveLocalRoot` prefers `getArtifactsDir()` and falls back to `<tmp>/omp-local/<sessionId>`; the read path takes its options from the main session in the global agent registry, so it always used the real artifacts directory, while Fabric's core tools ran on a synthetic session that supplied neither accessor and landed in the fallback. Measured: the write reported success at `/tmp/omp-local/session/rt.md`, the file existed there, and reading the same URL raised `Local file not found`.

  Fabric's synthetic session now carries the host session's identity, so `omp.read` and `omp.write` resolve one `local://` URL to one path. Verified live: the write lands in the session artifacts directory and the read returns the bytes.

### Notes

- 1.3.2 was released as verified on a smoke test whose read-back had been dropped from the probe, so only half the round-trip was exercised. The first attempt at that smoke did surface the mismatch and filed it, and the report was not read before shipping.

## 1.3.2

### Fixed

- **`omp.write` never resolved an internal URL, so `local://` writes landed in a literal `local:` directory.** Fabric replaces the host's write tool with its own implementation to attach diff previews, and that replacement carried no internal-URL handling: `resolve(cwd, "local://notes.md")` collapses the scheme into a path segment and produced `<cwd>/local:/notes.md`. Subagents are instructed to exchange findings through `local://` files, so a real project accumulated one of these directories with five files in it. Meanwhile `omp.read` resolves `local://` correctly, because Fabric binds the host's read tool unchanged, so a write and a read of the same URL disagreed about where the file was.

  URI-like write targets are now delegated to the host's write tool, which resolves them: `local://round-trip.md` writes to the session's local root under `omp-local`, `xd://` reports that no device is mounted, `artifact://` reports that it is read-only for writes, and an unknown scheme keeps the host's own guidance. Ordinary filesystem writes keep the diff preview.

  1.3.0 turned the silent mis-write into a refusal, which stopped the stray directories but left agents unable to write `local://` at all under full code mode, since the top-level write tool only accepts `local://` during plan mode. This completes that fix.

### Notes

- A directory literally named `local:` inside a project is the signature of this defect from any Fabric before 1.3.0. Its contents are real files and can be moved or deleted; nothing reads them at that path.

## 1.3.1

### Fixed

- **A code map built outside a project could crawl for minutes.** `codemap.cascade` degrades when the workspace is not a git repository; the symbol index had no equivalent bound and was limited only by `maxFiles`. Indexing `/tmp` took 94.4 seconds. A wall-clock ceiling, `codemap.maxMs`, now bounds the filesystem walk, each native pattern pass and the fallback pass: measured at 30.1, 10.0, 5.1 and 2.0 seconds against ceilings of 30s, 10s, 5s and 2s, an overshoot of 0 to 2 percent. A pass cut short yields a partial map with `truncated` set; it does not raise. The 30-second default never bites on a real project, which indexes in 3.8 seconds here.

  Bounding the passes between calls was not enough on its own: a single native pass over 4,000 files outran the whole budget, so the remaining budget is now passed to the native call as its own timeout, and enumeration is bounded too. Without both, a 5-second ceiling still took 8.8 seconds.

  Only a genuine timeout counts as truncation. The first cut caught every error from the pattern pass and reported a partial map whenever a budget was set, which would have hidden a real fault behind a plausible-looking result; anything that is not a timeout now propagates.

### Notes

- The global actor `cwd` threading shipped in 1.3.0 without a negative control. It has one now: removing the `toRequest` spread turns `tests/global-actor-cwd.test.ts` red, so the round-trip test defends the fix and does not pass incidentally.
- A windows-latest failure in the budget tests was fixed by two changes in one commit, the narrowed catch and smaller fixtures, so which one cured it is not established. The narrowed catch is correct on its own terms: masking an arbitrary failure as a partial result is wrong whether or not it was the cause here.

## 1.3.0

Three read-only audits went looking for places where an agent is blocked by a parameter the underlying tool already supports. Every change below is additive: each new parameter is optional and omitting it reproduces 1.2.0 behaviour.

### Fixed

- **`omp.write` reported success for a device it never called.** `omp.write({ path: "xd://recall", text: "..." })` answered `Successfully wrote 2 bytes to xd://recall` while actually creating a literal `xd:` directory under the session cwd, because `resolve(cwd, "xd://x")` collapses the scheme into a path segment. An unknown device name reported success too. URI-like targets are now rejected with a named error pointing at the top-level `write` tool, which carries the `xd://` transport even under full code mode. Device dispatch itself is not reachable from an extension: it needs the host `ToolSession.xdev` map, and Fabric's synthetic session has none.
- **`omp.grep` dropped `gitignore` and `omp.find` dropped `gitignore` and `hidden`.** Both were discarded while rebuilding arguments, so searching build output or a vendored tree from a repository root returned nothing and reported no matches. `grep` now forwards the flag, and `find` routes through the host `GlobTool` when either filter is present.
- **`omp.bash` accepted `env` at runtime but the guest declaration rejected it.** The type checker does not suppress TS2353, so a supported parameter failed before execution with `'env' does not exist in type`. `env` and `pty` are now declared.
- **A per-call agent `timeoutMs` below the configured default was discarded.** Fanning out cheap probes with a short deadline was impossible: a hung child held the parent and a concurrency slot for the full configured timeout. The value is now clamped into the supported range in both directions.

### Added

- **`codemap.map` and `codemap.cascade` take a `path`.** They previously indexed the session directory and nothing else; running from a scratch directory indexed 4,000 unrelated files in 93 seconds. Relative values resolve against the session directory, absolute values are taken as given, and a missing path or a file is rejected by name. `map` reports the `root` it used.
- **`memory` gained a `project:<path>` scope.** `recall` and `sessions` could only reach the project the session runs in. The new form is parallel to the existing `session:<id-or-path>`, and a bad path raises `InvalidProjectScopeError` rather than returning an empty result that reads like an answer.
- **`agents.create` accepts `cwd`.** One-shot agents already did; a persistent actor could never be pinned to another checkout.
- **`agents.run` and `agents.spawn` accept `images` and `addTools`.** The image pipeline existed end to end and only the provider translation dropped it. `addTools` merges onto the resolved tool list, so asking for the defaults plus one more no longer means restating every default.
- **`mcp.$call` accepts `timeoutMs`**, clamped to a 15-minute ceiling and defaulting to the configured call timeout.
- **`mesh.list` and `mesh.members` accept `withTotal`.** Both truncated silently with no way to tell a complete answer from a clipped one. With the flag they return the page plus `total` and `truncated`; without it the return shape is unchanged.
- **`memory.sessions` accepts `offset`** and reports `total` and `truncated`, so a caller can page past the 500-session cap.

- **`memory.sessions` reported a capped count as the total.** The browse was bounded by `memory.maxSessions` (500), so a project with more sessions read `total: 500` with `truncated: false` and looked complete. The count is now unbounded, which is also what makes `offset` able to page.
- **The new `gitignore` and `hidden` filters were absent from the published descriptors.** The schema augmentation ran against a callable omptype schema instead of a JSON document and silently returned it unchanged, so `tools.describe`, `tools.list` and the action catalog never saw them. The pre-existing `skip` parameter had been invisible the same way.
- **A global actor template dropped `cwd`.** `agents.create` validated and accepted it for every scope, but `GlobalActorRegistry` carried no such field, so a global template silently lost the directory and still reported success. It now round-trips through save, load and `toRequest`.

### Notes

- Two audit findings were rejected after probing rather than shipped: `omp.read` does honour `offset`/`limit`, and `omp.grep` does search a gitignored tree when the path points directly at it. The grep defect is real only from a parent directory, which is how the flag reaches the host at all.
- A review finding was rejected with evidence: the `omp.write` rejection message points at the top-level `write` tool, which stays reachable under full code mode because the host keeps it as an `xd://` transport tool rather than an ordinary core tool.

## 1.2.0

### Added

- **Code map (`codemap.map`).** A repo-wide symbol index disclosed under an explicit token budget. It is built from the host's native ast-grep binding with `$NAME` metavariable capture, so it needs no extra dependency, and it emits `<line> <letter> <name>` under a bare file header with a one-line legend. Measured on this repository at the tag, 293 TypeScript files and 3,412,131 raw bytes: the map is 210,675 bytes, a 16.20x compression, against 313,626 bytes and 10.88x for the `ast-grep outline` CLI. Languages with no pattern entry fall back to filtered `summarizeCode`, so coverage extends past the pattern table. Reproduce with `bun run benchmark:codemap`, which fails below a 15x floor.
- **Co-change ranking (`codemap.cascade`).** Ranks files by how often they changed in the same commits as a seed, scored as `shared / sqrt(seedCommits * candidateCommits)`. Raw counting would put lockfiles and changelogs first; the normalisation removes that bias. Merge commits and commits touching more than 100 files are excluded so vendored sweeps and formatter runs invent no affinity. A non-git workspace returns an empty graph with `unavailable` set and never throws. This answers which files a change drags along, which `grep`, `ast_grep`, and `lsp` cannot.
- **Budget spending that ranks before it spends.** `focus` scores files by query relevance, `seeds` folds in co-change affinity so a historically related file surfaces even when its name shares nothing with the query, and with neither the order is deterministic. Exported symbols win the last slots inside a file that does not fit whole. `omittedFiles` and `omittedSymbols` report exactly what was left out.
- **`prewalk.handoffRetirement`.** When an executor handoff goes live, the planner's stale successful `read`, `grep`, `find`, and `ls` results are replaced with a compact marker naming the tool, the target, and the original size, so the executor does not re-ingest exploration it will not use. Failed results, mutating tools, user messages, results carrying images, and the most recent `prewalk.handoffRetirementKeep` reads are never touched. The marker stamps OMP's existing `prunedAt` field, which makes retirement idempotent.

### Fixed

- The symbol index enumerated gitignored files. Indexing this repository at its root found 3,425 files, most of them gitignored benchmark checkouts; it now uses `git ls-files --cached --others --exclude-standard` and finds 542, falling back to a filesystem walk outside a git repository.
- A scoped `codemap.map` scanned the whole workspace anyway. The caller's glob filtered results after the native pass, so it narrowed nothing; the scan is now rooted at the common directory of the selected files. Indexing `src/codemap/**/*.ts` on this repository went from 3,553 ms to 54 ms.
- The six new numeric settings rows carried no editor, so they rendered as editable and did nothing on Enter. Each now opens an integer editor bounded to the range `normalizeFabricConfig` enforces.

### Notes

- `handoffRetirement` applies to the trajectory handoff, where Fabric materializes the executor's session. The in-place path leaves OMP's own append-only log as ground truth, which an extension cannot rewrite; `prewalk.compactOnReturn` remains the mechanism there.
- Retirement reaches file-backed sessions on every thinking-transfer policy. A first cut honoured the pruned branch only when planner and executor shared a provider; every cross-provider handoff, which is the ordinary case, re-read the unpruned branch from disk and discarded the pruning while still reporting the bytes it claimed to save. `tests/prewalk-handoff-seam.test.ts` drives the real `writeHandoffSession` across all three policies, and the two cross-provider cases fail without the fix.

## 1.1.0

### Added

- **Update notice in the TUI.** Fabric now tells you when a newer release is published, as a quiet status line naming both versions and the command that works: `omp plugin install omp-fabric`. The host's own auto-update covers marketplace plugins only, and `omp plugin upgrade` rejects npm plugins, so an npm install had no notification path at all.
- The check reaches the network at most once every 24 hours, caches to `<agent dir>/fabric/update-check.json`, announces a version once and then stays quiet, and is silent on every failure: offline, non-200, malformed payload, or an unwritable cache. It is skipped entirely when the session has no UI and inside spawned child agents, so headless runs and subagents cost nothing. Turn it off with `update.check: false`.
- This is the extension's first outbound network call. Before it, `src/` contained none.

## 1.0.5

### Fixed

- **Full code mode hid every skill from the model.** The host renders its `<skills>` listing only when the native `read` tool is active (`system-prompt.ts`), and full code mode removes `read`, so the whole block was dropped. Fabric's compensation read the skill list from `event.systemPromptOptions.skills`, a field the host does not have, so it always rebuilt from an empty array. Measured on a machine with 562 skills on disk: the model saw 0 with Fabric loaded and 394 without it. Agents therefore fell back to globbing the filesystem for `SKILL.md` files instead of loading `skill://<name>`. The listing is now rebuilt from the host's own `getActiveSkills()` registry, honours the `skillful` setting and the host's `hide` filter, and carries a load instruction naming the mechanism that works under full code mode.

## 1.0.4

### Fixed

- `omp.ls` was the one core tool that never emitted the partial-result marker, so a listing the host clamped at its entry cap looked complete to any program following the documented contract. It now carries the same marker, and its continuation is real: the host does not clamp a larger `ls` limit, so the marker offers one that returns the rest.

## 1.0.3

### Fixed

- **Reads never paged on Windows.** The guard that decides whether a path is pageable scanned for the last colon in the whole path string, and a Windows drive designator is a colon, so `omp.read` stopped at the host's per-call line cap and reported the wrong reason for stopping. The drive root is now excluded from that scan on every platform. Windows users were getting the truncated reads that 1.0.0 set out to fix.
- Three test files assumed a POSIX environment: a drive-letter path encoding, two bash fixtures that read `/dev/zero`, and PATH fixtures that Windows could not resolve. All three now run on both platforms with no skips.

## 1.0.2

### Fixed

- The durable residency end-to-end suite treated the presence of an `agent.db` file as proof that a model was configured. The suite creates that file itself, so a credential-free runner booted a real OMP host and reported eight failures for a missing model. The gate now reads only an API key environment variable, a `models.yml`, or an explicit `FABRIC_RESIDENCY_E2E` opt-in.

## 1.0.1

### Fixed

- The test suite ran against the developer's real OMP agent directory, so it could write into `~/.omp/agent` and its result depended on what was already there. Every run now gets a scratch agent directory unless `PI_CODING_AGENT_DIR` is already set, which also stops the durable residency end-to-end suite from booting a host on a machine with no credentials.

## 1.0.0

First stable release. Every feature in this release was verified by running it against a real OMP session, not by reading the code.

### Fixed

- **Guest tool results were model-facing renderings, not data.** `omp.read` stopped at 300 lines and cut any line past 768 bytes with an ellipsis, `omp.grep` and `omp.find` capped silently, `offset`/`limit` were dropped before reaching the host, and an unreadable binary arrived as prose on the success path. Results are now faithful, or they carry exactly one machine-parseable `[[omp-fabric:truncated]]` marker on a final line. A complete result stays byte-identical. Measured: a 5000-line file returned 3000 lines before and returns all 5000 now, in one call instead of two.
- **`omp.bash` truncated every output line at 768 bytes.** The host executor reads global settings and ignores the caller's session, so the bytes could not be kept that way. They are recovered from the artifact Fabric itself allocates, with a prefix-consistency check. Measured: a 200 KB single line returned 767 characters before and returns all 200004 now.
- **Repeat reads were not idempotent.** The third identical read of a path had ~180 characters of host guidance glued onto it.
- **A vanished artifact directory killed `omp.bash` permanently** for the rest of the session. Allocation is now ensured per call and never fatal.
- **Every child agent failed on a stock box.** Worker runtime selection preferred Node, which cannot load the worker bundle, and the launch discarded stderr, so the only symptom was a transport message with no cause in it. Selection now prefers Bun, and a startup failure names the runtime and quotes the real error.
- **`agents.defaultTools` shipped a tool name the child CLI rejects**, so even a booting child exited 1.
- **Project-scoped memory could never match.** The extension re-derived OMP's session directory name with its own encoding; none of the real directories matched, and it reported a broken scope as an honest empty corpus. It now re-spells the host algorithm, accepts superseded names, and reaches a `--session-dir` store. No reindex.
- **Speculation never ran.** Stream events were dropped while the runtime was still cold, and the scanner rejected the positional call shape models actually write. It now serves hits, and `speculated` survives into the session record.
- **MCP tools were undiscoverable on a first run in a new project**, while being callable if the name was already known. A cold catalogue reported itself complete. First enumeration now lands in the catalogue, later projects seed from a global descriptor cache, and an incomplete catalogue says so.
- **Settings saved from a trusted project** went to `<project>/.omp/fabric.json`, so preferences did not follow the user between repos.

### Added

- `compact.status` reports context occupancy, window, engine and target ratio, and the settled outcome of a requested compaction is readable afterwards. It previously returned an empty object.
- The `extensions` and `mcp` guest proxies enumerate, so `Object.keys` matches what `tools.list` reports, with no host call.
- Each `fabric_exec` run records `speculation: {launched, hit, missed, discarded}`.

### Changed

- Defaults now favour capability: full code mode on, 8 concurrent children, agent depth 3, 10 concurrent speculations, 256 MiB executor heap ceiling, 100 hot memory sessions, thinking indexed for recall, and an MCP call timeout below the executor deadline so a slow server fails one call instead of the whole program.
- Settings save globally by default; project overrides remain an explicit opt-in.
- Reading a file the host cannot decode now throws with a branchable prefix instead of returning the notice as content.
- The build type-checks before deleting `dist`, so a failed build no longer leaves the tree without one.

### Benchmark

Paired run on the DeepSWE-style `scc-bounded-memory-spilling` task, same model and thinking level, both arms solving the task with all eight verifier checks green:

| | baseline | fabric |
|---|---|---|
| tokens | 15,801,323 | 3,505,921 |
| cost | $15.99 | $4.53 |
| wall | 1381 s | 491 s |
| turns | 114 | 47 |
| tool calls | 123 | 45 |

Single task, single repetition. The same paired task measured 6,553,256 tokens and $8.21 for the fabric arm before the fixes in this release, so roughly half of the remaining gap came from the truncation and speculation defects above.
