/**
 * Host flags that choose the tool surface of a child OMP.
 *
 * OMP 19.2.0 redefined `--no-tools`: it now allows only the built-in tools named
 * by `--tools` and loads no extensions, and the host refuses it together with
 * `--extension`, `-e`, `--hook` or `--trusted-extension`. A child that loads an
 * extension therefore asks for no built-in tools with an empty `--tools=`; the
 * extension's own tools stay active. The empty value is one token so a quoting
 * layer cannot drop it.
 */
export const ompToolArguments = (
  tools: readonly string[],
  loadsExtension: boolean,
): string[] => {
  if (tools.length > 0) return ["--tools", tools.join(",")];
  return loadsExtension ? ["--tools="] : ["--no-tools"];
};
