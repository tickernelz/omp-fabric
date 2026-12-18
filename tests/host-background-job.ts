import type { FabricInvocationContext } from "../src/protocol.js";
import { hostBashTakesAsync } from "../src/providers/omp-session-scope.js";
import type { OmpToolsProvider } from "../src/providers/omp-tools-provider.js";

export interface StartedJob {
  jobId: string | undefined;
  output: string;
}

/** Starts `command` as a host background job the way the host under test supports: `async: true` before OMP 19.5, a trailing `&` after. */
export const startBackgroundJob = async (
  provider: OmpToolsProvider,
  command: string,
  context: FabricInvocationContext,
): Promise<StartedJob> => {
  if (hostBashTakesAsync) {
    const started = (await provider.invoke("bash", { command, async: true }, context)) as {
      output: string;
      details: { async?: { jobId?: string; state?: string } };
    };
    return {
      jobId: started.details.async?.state === "running" ? started.details.async.jobId : undefined,
      output: started.output,
    };
  }
  const started = (await provider.invoke("bash", { command: `(sleep 2; ${command}) &` }, context)) as {
    output: string;
    details: { backgroundJobs?: { id: string }[] };
  };
  return { jobId: started.details.backgroundJobs?.[0]?.id, output: started.output };
};
