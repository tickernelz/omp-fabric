#!/usr/bin/env bun
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const args = process.argv.slice(2);
const binaryIndex = args.indexOf("--binary");
const binary = binaryIndex >= 0 ? args[binaryIndex + 1] : undefined;
if (binaryIndex >= 0 && !binary) throw new Error("--binary needs the path of the omp executable");

const staticRe = /(?:^|[;\n])\s*(?:import|export)\s*(?:(\{[^}]*\})|[\w$*][^"';]*?)?\s*(?:from\s*)?"(@oh-my-pi\/[^"]+)"/g;
const dynamicRe = /\bimport\(\s*"(@oh-my-pi\/[^"]+)"\s*\)/g;

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });

const imports = new Map();
const record = (specifier, file, kind, names = []) => {
  const entry = imports.get(specifier) ?? { kinds: new Set(), names: new Set(), files: new Set() };
  entry.kinds.add(kind);
  entry.files.add(relative(root, file));
  for (const name of names) entry.names.add(name);
  imports.set(specifier, entry);
};

const distFiles = files(dist);
for (const file of distFiles) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(staticRe)) {
    const names = (match[1] ?? "")
      .replace(/[{}]/g, "")
      .split(",")
      .map((part) => part.trim().split(/\s+as\s+/)[0]?.trim())
      .filter((name) => name && name !== "default");
    record(match[2], file, "static", names);
  }
  for (const match of source.matchAll(dynamicRe)) record(match[1], file, "dynamic");
}

const requested = [...imports].sort(([a], [b]) => a.localeCompare(b)).map(([specifier, entry]) => [specifier, [...entry.names]]);

const resolveInPackages = async () => {
  const result = {};
  for (const [specifier, names] of requested) {
    try {
      const loaded = await import(specifier);
      result[specifier] = { missing: names.filter((name) => !(name in loaded)) };
    } catch (error) {
      result[specifier] = { error: error instanceof Error ? error.message : String(error) };
    }
  }
  return result;
};

const resolveInBinary = (omp) => {
  const dir = mkdtempSync(join(tmpdir(), "omp-fabric-host-imports-"));
  try {
    const out = join(dir, "result.json");
    const probe = join(dir, "probe.ts");
    const checks = requested.map(
      ([specifier, names]) => `  [${JSON.stringify(specifier)}, ${JSON.stringify(names)}, () => import(${JSON.stringify(specifier)})],`,
    );
    writeFileSync(
      probe,
      [
        "const checks: [string, string[], () => Promise<Record<string, unknown>>][] = [",
        ...checks,
        "];",
        "const result: Record<string, { missing?: string[]; error?: string }> = {};",
        "for (const [specifier, names, load] of checks) {",
        "  try {",
        "    const loaded = await load();",
        "    result[specifier] = { missing: names.filter((name) => !(name in loaded)) };",
        "  } catch (error) {",
        "    result[specifier] = { error: error instanceof Error ? error.message : String(error) };",
        "  }",
        "}",
        `await Bun.write(${JSON.stringify(out)}, JSON.stringify(result));`,
        "export default function () {}",
        "",
      ].join("\n"),
    );
    const run = Bun.spawnSync(
      [
        omp,
        "--mode",
        "rpc",
        "--no-session",
        "--no-extensions",
        "--no-skills",
        "--no-rules",
        "--no-lsp",
        "--no-title",
        "--no-pty",
        "--extension",
        probe,
      ],
      { cwd: dir, stdin: "ignore", stdout: "ignore", stderr: "pipe", timeout: 60_000 },
    );
    let text;
    try {
      text = readFileSync(out, "utf8");
    } catch {
      throw new Error(
        `${omp} did not run the import probe (exit ${run.exitCode}): ${run.stderr.toString().trim().slice(0, 2000)}`,
      );
    }
    return JSON.parse(text);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

const results = binary ? resolveInBinary(binary) : await resolveInPackages();
const against = binary
  ? `${binary} (${Bun.spawnSync([binary, "--version"]).stdout.toString().trim()})`
  : "the installed host packages";

const failures = [];
const fallbacks = [];
let names = 0;
for (const [specifier, entry] of imports) {
  const result = results[specifier];
  names += entry.names.size;
  const problems = result.error
    ? [`cannot be imported: ${result.error}`]
    : result.missing.map((name) => `no export ${name}`);
  if (problems.length === 0) continue;
  const line = `${specifier}: ${problems.join("; ")} (${[...entry.files].sort().join(", ")})`;
  (entry.kinds.has("static") ? failures : fallbacks).push(line);
}

console.log(`host imports: ${distFiles.length} files, ${imports.size} specifiers, ${names} names checked against ${against}`);
for (const line of fallbacks.sort()) console.log(`fallback (dynamic import, Fabric degrades): ${line}`);
if (failures.length > 0) {
  console.error(`Static host imports that would stop omp-fabric from loading:\n${failures.sort().join("\n")}`);
  process.exit(1);
}
