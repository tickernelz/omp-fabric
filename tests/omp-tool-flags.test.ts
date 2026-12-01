import { describe, expect, it } from "vitest";
import { ompToolArguments } from "../src/core/omp-tool-flags.js";

// OMP 19.2.0 and later refuse `--no-tools` together with `--extension`/`-e`.
describe("ompToolArguments", () => {
  it("passes a non-empty allowlist as --tools, with or without an extension", () => {
    expect(ompToolArguments(["read", "grep"], false)).toEqual(["--tools", "read,grep"]);
    expect(ompToolArguments(["read", "grep"], true)).toEqual(["--tools", "read,grep"]);
  });

  it("keeps --no-tools for an empty allowlist when no extension is loaded", () => {
    expect(ompToolArguments([], false)).toEqual(["--no-tools"]);
  });

  it("asks for no built-in tools with one empty --tools= token when an extension is loaded", () => {
    expect(ompToolArguments([], true)).toEqual(["--tools="]);
  });

  it("never combines --no-tools with an extension", () => {
    for (const tools of [[], ["read"], ["read", "bash"]]) {
      expect(ompToolArguments(tools, true)).not.toContain("--no-tools");
    }
  });
});
