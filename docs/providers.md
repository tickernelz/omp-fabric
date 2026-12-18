# External providers

Fabric [captures normal `omp.registerTool()` tools automatically](configuration.md#captured-extension-tools). Extensions use the versioned provider protocol for non-tool capabilities or virtual action catalogs with risk data.

Fabric mounts each non-kernel first-party provider through a pinned component. External providers can use direct registration with a host-owned lifetime. A provider that belongs to a supervised external component calls `context.provide()` for staged publication and rolling replacement. The same component link controls dependency withdrawal.

```ts
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import {
  FABRIC_PROVIDER_DISCOVER_EVENT,
  FABRIC_PROVIDER_REGISTER_EVENT,
  type FabricProvider,
  type FabricProviderDiscovery,
} from "omp-fabric/protocol";

export default function extension(omp: ExtensionAPI) {
  const provider: FabricProvider = {
    name: "example",
    description: "Example actions",
    async list() {
      return [];
    },
    async describe() {
      return undefined;
    },
    async invoke() {
      return null;
    },
  };

  omp.events.emit(FABRIC_PROVIDER_REGISTER_EVENT, {
    version: 1,
    provider,
    overwrite: true,
  });

  omp.events.on(FABRIC_PROVIDER_DISCOVER_EVENT, (event: FabricProviderDiscovery) => {
    event.register(provider, { overwrite: true });
  });
}
```

Each provider owns its schemas, its state, and how its actions execute. OMP Fabric validates arguments, enforces the declared risk policy, records nested-call audits, and propagates cancellation. A provider can also enrich the generic [activity surface](interface.md#data-driven-activity) without registering a TUI component:

```ts
async invoke(actionName, args, context) {
  context.activity?.({ type: "entity", id: job.id, kind: "custom", name: job.name });
  context.activity?.({ type: "progress", message: "Indexing package 3/12" });
  context.activity?.({ type: "metrics", tokens: 4200, toolCalls: 9 });
  return job.result;
}
```

## Effect semantics and scoped acquisition

Action descriptors can declare effect semantics. Descriptor hashes and committed component and actor views carry this metadata. Omitting it is the conservative choice. Read-risk actions then resolve as commutative `none`, and every other risk resolves as unknown-order `emission`.

Actions with `kind: "scoped"` must implement `provider.acquire()` and return `{ value, dispose }`. Components call these actions through `context.acquire()`. That path validates arguments, pins the provider generation, and registers a single-shot disposer in the component scope. Ordinary `invoke()` stays available for `none`, `transactional`, and `emission` actions. A component that declares the `revertible` guarantee can normally call only `none` and `transactional` actions. Fabric rejects emissions from it.

The `resources` field names the affected resource classes, and `ordering` is `commutative`, `ordered`, or `unknown`. Fabric records concurrent non-read calls with an unknown footprint, along with overlapping non-commutative resources, in `audits[].effectConflicts`. Revertible components reject those calls. Fabric never reorders calls based on provider claims. These fields carry scheduling and lifecycle semantics. They do not replace authorization, and `risk` continues to drive approval policy. Providers whose descriptors can change in place may implement `subscribeCatalog(listener)`. Fabric then re-resolves dependent component targets and unsubscribes when that provider generation closes. See [components and committed capabilities](components.md).

## Nested `tool_result` proxy

Results from MCP, agent, memory, state, schema, mesh, components, compact, and external providers pass through OMP's `tool_result` middleware before Fabric enforces `maxNestedResultChars`. A user extension can then externalize or replace an oversized provider result before that result crosses into QuickJS.

A proxied event carries:

- `toolName` holding the fully qualified Fabric ref, such as `mcp.github.search`;
- a `toolCallId` that starts with `FABRIC_NESTED_TOOL_CALL_ID_PREFIX`;
- text `content` holding the raw string result or a JSON projection;
- `details` matching `FabricToolResultProxyDetailsV1`, whose `result` is the exact host-side structured value.

```ts
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import {
  FABRIC_NESTED_TOOL_CALL_ID_PREFIX,
  readFabricToolResultProxyDetailsV1,
} from "omp-fabric/protocol";

export default function resultGuard(omp: ExtensionAPI) {
  omp.on("tool_result", async (event) => {
    if (!event.toolCallId.startsWith(FABRIC_NESTED_TOOL_CALL_ID_PREFIX)) return;
    const proxy = readFabricToolResultProxyDetailsV1(event.details);
    if (!proxy || proxy.ref !== event.toolName) return;

    const serialized =
      typeof proxy.result === "string"
        ? proxy.result
        : (JSON.stringify(proxy.result) ?? String(proxy.result));
    if (serialized.length <= 6_144) return;

    const artifact = await persistPrivately(serialized);
    const replacement = {
      fabricTruncated: true,
      originalChars: serialized.length,
      preview: `${serialized.slice(0, 3_000)}\n…`,
      artifact,
    };
    return {
      content: [{ type: "text", text: replacement.preview }],
      details: { ...proxy, result: replacement },
    };
  });
}
```

If you change only `content`, the nested sandbox value becomes the patched text. To keep a structured replacement, return the proxy envelope in `details` with a changed `result`, as in the example above. When both fields are patched, a valid changed `details.result` takes precedence. Returning `isError: true` fails the nested provider invocation.

OMP core tools and captured extension tools skip this generic proxy, because they already replay their native `tool_call`, `tool_result`, and `tool_execution_*` lifecycle. Nested shell calls still emit their native identity: `omp.bash()` uses `toolName: "bash"`/`isBashToolResult()`. Proxied events act as middleware only. They create no separate persisted tool-result messages.

The shell adapter reaches the host's background-job manager. On OMP before 19.5, `omp.bash({ async: true })` registers a job owned by the calling agent and resolves at once with `details.async.jobId`; OMP 19.5 removed the `async` parameter, and a command ending in `&` (for example `omp.bash({ cmd: '(make test) &' })`) registers the job instead and resolves at once with `details.backgroundJobs`. In both cases the host delivers the finished job to that owner as an `async-result` follow-up, so the work outlives the program that started it and the agent, not the program, receives its output. The host's `/jobs` command and the `wait` tool inspect those jobs from the agent side. A program reaches the same wait through `omp.wait()`, which takes no arguments and returns the next finished job result owned by that session, so a program never has to poll a file for a backgrounded command's output. `wait` is served to programs but is not owned by Fabric, so full code mode leaves the host's native `wait` active on the agent's own tool surface.

Auto-background is off unless `executor.autoBackground` is enabled. A guest program is straight-line code that reads a command's output on its next line, and a mid-flight handover resolves the call with a job notice in place of that output. A background job (`async: true`, or a trailing `&` on OMP 19.5 and later) plus `omp.wait()` reaches the same place without that trade. On OMP 19.5 and later the host promotes a long foreground call after its foreground window; Fabric sets the tool session's `timedPromotion` from `executor.autoBackground`, so that promotion stays off by default.

Fabric resolves the owner by scanning `AgentRegistry` for the live agent whose session id matches the identity the provider captured, then takes that agent's own `asyncJobManager` (never the process singleton, which the host withholds from secondary sessions on purpose). The registry lookup is re-resolved per call, but the scope object it returns is captured when the tool definition is built, so `wait` captures it when the provider is created and a `bash` call that names a `cwd` captures it when that directory is first used. Where no such agent exists, or where the host gave it no manager, `async.enabled` is forced off on OMP before 19.5: the `async` parameter leaves the advertised schema and the tool description promises no backgrounding. OMP 19.5 and later have no such setting; there a trailing `&` without a manager returns at once and its output is lost. The same owner supplies `omp.wait()`, so a session without one leaves `async` off the advertised schema and leaves `omp.wait()` reporting that nothing is running; start a new session; do not rely on an owner appearing mid-session. A session that gains an owner after its provider was built can start an async job it cannot collect: a `bash` call naming a `cwd` runs `async: true` and the job is running, while `omp.wait()` reports "No running background jobs to wait for." Nothing errors, and the result still reaches the agent as a follow-up. A guest `omp.wait()` result is bounded by `executor.maxNestedResultChars`, the same budget every nested result gets, and an oversized one comes back with the truncation marker, not an opaque preview; unlike the shell path there is no on-disk artifact for the rest. The wait that returns a job consumes its result, so a truncated result is not retrievable again through `omp.wait()`; write a job's full output to a file when the program needs all of it. Guest sessions pin `launch.enabled` off, so the host `wait` tool's owned-service probe finds nothing and cannot start a worker broker.
