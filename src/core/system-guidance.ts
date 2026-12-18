import { existsSync, readFileSync } from "node:fs";
import * as path from "node:path";
import { hostToolForCore, OMP_CORE_TOOL_NAMES, type OmpCoreToolName } from "./omp-tools.js";

const routedCoreTools = (denied: readonly string[]): readonly OmpCoreToolName[] =>
  OMP_CORE_TOOL_NAMES.filter((name) => !denied.includes(name));

const fullCodeKernelRule = (denied: readonly string[]): string => {
  const routed = routedCoreTools(denied);
  const renamed = routed.filter((name) => hostToolForCore(name) !== name);
  const direct = nameList(routed.map(hostToolForCore));
  const routedRefs = nameList(routed.map((name) => "omp." + name));
  const aliasClause = renamed.length === 0
    ? ""
    : " " + nameList(renamed.map(hostToolForCore)) + " is the host's name for the search "
      + nameList(renamed.map((name) => "omp." + name)) + " runs; the host's own `find` is a semantic search fabric does not serve, so it stays a direct call.";
  return "OMP Fabric full code mode: `fabric_exec` is the only way to call OMP core tools — use them as `omp.*` inside `code`."
    + " A direct tool call named " + direct + " is not in this session's tool list and fails before it runs; the same work goes through " + routedRefs + " inside `fabric_exec`." + aliasClause
    + " Such a rejection means the call shape was wrong, never that the capability is missing, so reissue it inside `fabric_exec` instead of retrying the direct form or reporting the tool as unavailable."
    + " Every other tool you can see, including `task`, `todo` and `ask`, stays a direct call."
    + " Agents you delegate to run under this same contract, so write their instructions in the `omp.*` form.";
};

const nameList = (names: readonly string[]): string => {
  const quoted = names.map((name) => "`" + name + "`");
  if (quoted.length <= 1) return quoted.join("");
  return `${quoted.slice(0, -1).join(", ")} or ${quoted[quoted.length - 1]}`;
};

export const fabricExecutionKernelGuidance = (
  fullCodeMode: boolean,
  deniedCoreTools: readonly string[] = [],
  bashTakesAsync = true,
): string =>
  [
    fullCodeMode
      ? fullCodeKernelRule(deniedCoreTools)
      : "OMP Fabric is in orchestration-only mode. OMP core and registered extension tools stay on their native direct execution path; inside fabric_exec, `omp.*` and `extensions.*` are unavailable.",
    // Files the model has not opened (images in particular) must be read before
    // use; this line rides the turn-stable kernel guidance so provider prefix
    // caches stay warm.
    `Read every file the user provides (images, screenshots, code, text) with the ${fullCodeMode ? "`omp.read`" : "`read`"} tool before responding — never assume its contents.`,
    ...(fullCodeMode && !deniedCoreTools.includes("edit") && !deniedCoreTools.includes("write")
      ? ["Prefer `omp.edit`/`omp.write` for source edits over hand-assembled shell or Node string literals, where nested escaping breaks; running a formatter or codemod through `omp.bash` is a different case."]
      : []),
    ...(fullCodeMode
      ? [`A long \`omp.bash\` call blocks the turn until it finishes or hits the executor deadline, and by default fabric never hands a foreground call over on its own; \`executor.autoBackground\` is the setting that arms that handover. ${bashTakesAsync
        ? "Pass `async: true` to start the command as a host background job instead: the call returns at once with `details.async.jobId`, and the result reaches the agent as a follow-up. `async: true` needs this session to have a live owning agent with a host job manager; without one it leaves the advertised schema, so start a new session; do not rely on one appearing mid-session."
        : "End the command with `&` (for example `omp.bash({cmd:'(make test) &'})`) to start it as a host background job instead: the call returns at once with `details.backgroundJobs`, and the result reaches the agent as a follow-up. A background job needs this session to have a live owning agent with a host job manager; without one the command still returns at once but its output is lost, so start a new session; do not rely on one appearing mid-session."}`]
      : []),
    ...(fullCodeMode && !deniedCoreTools.includes("wait")
      ? ["A program that needs that result awaits `omp.wait()`, which takes no arguments and returns the next finished job; never sleep or poll for it. With no job running it resolves at once with a `Nothing to wait for` result."]
      : []),
    ...(fullCodeMode && deniedCoreTools.length > 0
      ? [`OMP has these guest tools turned off, so ${deniedCoreTools.map((name) => `\`omp.${name}\``).join(", ")} ${deniedCoreTools.length === 1 ? "is" : "are"} unavailable and calling ${deniedCoreTools.length === 1 ? "it" : "them"} fails.`]
      : []),
  ].join(" ");

export const defaultFabricExecutionGuidance = (
  fullCodeMode: boolean,
  deniedCoreTools: readonly string[] = [],
  hostMcpCaptured = true,
): string =>
  fullCodeMode
    ? "Examples and returns: `omp.read('/x')`, `omp.grep('TODO','src')` / `omp.grep({pattern:'TODO', path:'src', ignoreCase:true, context:2})`, `omp.find({pattern:'*.ts', path:'src', limit:20})`"
      + (deniedCoreTools.includes("ls") ? "" : ", and `omp.ls('src')`")
      + " return strings; `omp.bash({cmd:'ls'})`, `omp.edit({path:'/x', old:'a', new:'b'})`, and `omp.write({path:'/y', text:'z'})` return `{ok, output, details}` (read `.output`); failed core calls reject, including shell tools on an ordinary nonzero exit; pass `settle: true` to `omp.bash` to get `{ ok: false, exitCode, output, error }` instead. Timeout, cancellation, approval, and security failures still reject.\n`tools` is discovery + generic calls only (`providers`/`catalog`/`list`/`search`/`describe`/`call`/`models`). Call tools from MCP servers Fabric itself pools (`mcp.$servers()`) as `mcp.<sanitized_server>.<sanitized_tool>(args)`; "
      + (hostMcpCaptured
        ? "MCP servers OMP loaded are captured tools like any other, so call those and every other captured tool as `extensions.<tool>(args)`, e.g. `extensions.mcp__<server>_<tool>(args)`;"
        : "MCP tools OMP loaded in this session stay direct tool calls outside fabric_exec; call captured tools as `extensions.<tool>(args)`;")
      + " and stable providers as `memory.*`, `state.*`, `schema.*`, `compact.*`, `judgment.*` (calibrated choice/bool/score answers about one state), or `image.*` (`image.generate(prompt, {aspectRatio, size, saveTo})` and `image.edit(prompt, [paths])` walk the configured model chain and attach the image to the result). Use `tools.call({ref,args})` for computed refs. Use `judge.filter(items, instructions)` or `judge.bool(state, instructions)` for fast semantic triage in one request without subagents (e.g. `await judge.filter(logs, 'fatal error')`). `omp` is the core tools; `omp.<key>` reads a named `payloads` value (not a tool)."
    : "Call known actions through `mcp.<sanitized_server>.<sanitized_tool>(args)`, `memory.*`, `state.*`, `schema.*`, `components.*`, `compact.*`, `codemap.*`, `judgment.*`, `image.*`, `agents.*`, or `mesh.*`; use `tools.catalog`/`search`/`describe`/`list` for discovery and `tools.call({ref,args})` for computed refs. Other surfaces are opt-in via user-loaded skills.";

// Shape of CapturedToolCatalog entries this renderer needs (kept structural to avoid a runtime dependency on the capture layer from a guidance module).
export interface ExtensionRosterToolSource {
  name: string;
  sourceInfo?: { source?: string; path?: string };
  definition?: { mcpServerName?: string };
}

// Namespace labels come from the extension package's own identity: the
// package.json `name` nearest the tool's source file, mirroring how OMP names
// npm-installed packages. Raw `source` strings are configured specifiers that
// are often full relative paths, so they are only used when no manifest exists.
const manifestNameCache = new Map<string, string | undefined>();

const isFilesystemSourcePath = (value: string): boolean =>
  path.posix.isAbsolute(value) || path.win32.isAbsolute(value);

const packageNameFromManifest = (startPath: string | undefined): string | undefined => {
  if (!startPath) return undefined;
  let directory = path.dirname(path.resolve(startPath));
  while (true) {
    if (manifestNameCache.has(directory)) return manifestNameCache.get(directory);
    const manifestPath = path.join(directory, "package.json");
    let name: string | undefined;
    if (existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { name?: unknown };
        if (typeof manifest.name === "string" && manifest.name.trim()) name = manifest.name.trim();
      } catch {
        // Unreadable or invalid manifest; keep walking upward.
      }
    }
    manifestNameCache.set(directory, name);
    if (name) return name;
    const parent = path.dirname(directory);
    if (parent === directory) return undefined;
    directory = parent;
  }
};

// In full code mode the model sees only fabric_exec in its tool list, so
// registered extension tools are invisible unless named up front (#69). The
// roster stays names-only: descriptions and schemas are on demand through the
// tools.list/search/describe discovery surface, so the standing prompt cost is
// a bare name index. Core overrides are excluded: they surface as omp.* via
// coreOverridePromptGuidance.
export const extensionToolRosterGuidance = (
  tools: ReadonlyArray<ExtensionRosterToolSource>,
  coreToolNames: ReadonlySet<string>,
): string | undefined => {
  const extensionTools = tools.filter((tool) => !coreToolNames.has(tool.name));
  if (extensionTools.length === 0) return undefined;
  const namespaceLabel = (tool: ExtensionRosterToolSource): string => {
    const mcpServer = tool.definition?.mcpServerName?.trim();
    if (mcpServer) return "mcp:" + mcpServer;
    const source = tool.sourceInfo?.source?.trim();
    if (source?.startsWith("npm:")) return source.slice("npm:".length) || source;
    const rawPath = tool.sourceInfo?.path?.trim();
    const filePath = rawPath && isFilesystemSourcePath(rawPath) ? rawPath : undefined;
    const manifestName =
      packageNameFromManifest(filePath) ??
      packageNameFromManifest(source && /[\\/]/.test(source) ? source : undefined);
    if (manifestName) return manifestName;
    if (source && !/[\\/]/.test(source)) return source;
    const parts = (filePath ?? source ?? "").split(/[\\/]/).filter(Boolean);
    const base = parts.at(-1)?.trim() ?? "";
    // Entry files like index.js name the package directory, not the source.
    if (/^index\./i.test(base)) return parts.at(-2)?.trim() || base;
    return base || "extensions";
  };
  const groups = new Map<string, string[]>();
  for (const tool of [...extensionTools].sort((left, right) => left.name.localeCompare(right.name))) {
    const label = namespaceLabel(tool);
    const names = groups.get(label);
    if (names) names.push(tool.name);
    else groups.set(label, [tool.name]);
  }
  const mcpExample = [...groups.entries()].find(([label]) => label.startsWith("mcp:"))?.[1][0];
  const header = "Registered extension tools are callable inside fabric_exec as `extensions.<name>(args)`"
    + (mcpExample
      ? ", including the OMP-loaded MCP tools listed as mcp:<server> (e.g. `extensions." + mcpExample + "(args)`, not mcp.<server>.<tool>)"
      : "")
    + "; run `tools.list` for full descriptions and schemas before re-implementing an effect with omp.bash.";
  return [
    header,
    ...[...groups.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([label, names]) => "- " + label + ": " + names.join(", ")),
  ].join("\n");
};

export const fabricSchemaGuidance = (mode: "off" | "audit" | "enforce"): string | undefined => {
  if (mode === "enforce") {
    return "Schema enforce mode is fixed for this session. Reads remain available, but protected-workspace changes must use schema.hypothesize → schema.verify → schema.commit in the same fabric_exec invocation. Direct omp.edit/write/bash, agents, state/mesh writes, compaction requests, MCP, extensions, and external providers are blocked by the host gate.";
  }
  if (mode === "audit") {
    return "Schema audit mode reports actions that enforce mode would block, but preserves their current behavior.";
  }
  return undefined;
};
