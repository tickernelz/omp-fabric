# System prompt cache

How OMP Fabric's `before_agent_start` handler affects Anthropic prompt caching, and what was measured.

## What the host does

OMP hands `before_agent_start` the system prompt as `string[]`. On the Anthropic API-key path the provider sends each part as its own `system` block and places the head cache breakpoint on the last block before the first one that **starts with** `<memories>` or `<project-context>` (`VOLATILE_SYSTEM_SEGMENT_MARKERS` and `applyHeadCaching` in `pi-ai` `providers/anthropic.ts`, read in 19.2.1). Everything before that block is the cached head; everything from it on is re-billed when it changes.

Joining the parts into one string hides the leading tags, so the whole prompt becomes one block with the breakpoint at its end. Fabric now keeps the parts separate and in order, restores the skills section inside the part that carries it, and appends its own guidance as a trailing part.

## When the volatile parts change

- `<memories>` is recalled once per session, on the first turn (`mnemopi.autoRecall`). The code keeps the block for the rest of the session, and a resumed session reuses the persisted text. It does not change between turns of one process, and it differs between new sessions.
- RPC and ACP hosts start with memory off unless the settings layer turns it on.
- `<project-context>` (AGENTS.md and similar) is read per session.

So the change matters across sessions started inside the cache TTL, not between turns of one session.

## Measurement

Setup: Anthropic API key (not OAuth), `claude-sonnet-5-5`, host 19.4.1, MCP servers off so the tool roster stays fixed (13 tools, 17 with memory tools). Builds: `main` at `7b069d8` and this branch on the same base. A recording proxy kept `usage` and the system block hashes of every request. The two variants ran 330 s apart so the 5 minute cache expired between them. One run per cell. "Cost units" weigh fresh input 1, cache write 1.25 and cache read 0.1 (Anthropic's 5 minute cache multipliers); they are not dollars.

New session inside the TTL, only AGENTS.md changed (`alpha` to `beta`):

| Build | Cache read | Cache write | Cost units |
|---|---|---|---|
| main | 37,712 | 13,138 | 20,198 |
| this branch | 48,824 | 2,020 | 7,411 |

New session inside the TTL, different recalled `<memories>` block (three synthetic memories, two different first prompts; only block 5 changed):

| Build | Cache read | Cache write | Cost units |
|---|---|---|---|
| main | 39,014 | 14,029 | 21,442 |
| this branch | 50,142 | 2,954 | 8,711 |

That is 59% fewer cost units on the first turn of the second session in both cases: about 11,100 more tokens read and 11,100 fewer written.

One process, three turns (recall once, in turn 1):

| Build | Turn 1 write | Turn 2 write / read | Turn 3 write / read |
|---|---|---|---|
| main | 52,928 | 61 / 52,928 | 61 / 52,989 |
| this branch | 53,097 | 61 / 53,097 | 61 / 53,158 |

The system prompt was byte-identical across turns in both builds, so neither variant breaks the cache between turns. A cold first turn writes 169 more tokens on this branch (7 system blocks against 1).

## Limits

- One run per cell, one model, one host version, synthetic memories. The gain scales with the size of the part that comes before the first volatile part; here that is about 11,000 tokens.
- On the OAuth path with the Claude Code identity the host prompt did not go out as `system` blocks in an earlier trial, so this change does not apply there.
- An earlier attempt that continued the session with `-c` in a new process read no cache on turn 2 in both builds: the continued session listed different tools in the `eval` description and a longer system prompt. That is not caused by this change and was not investigated.
- Untested: Fabric's guidance part is 4,000 characters and identical in every session measured. It sits after the volatile parts, so it is re-billed with them. Moving the static part ahead of them would need the dynamic skill hints split out.
