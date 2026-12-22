export type Environment = Record<string, string | undefined>;

/** Runs a command without a shell, in an empty directory, with only the given environment. */
export type RunIsolated = (
  command: string,
  args: string[],
  env: Environment,
  timeoutMs: number,
) => Promise<string>;
