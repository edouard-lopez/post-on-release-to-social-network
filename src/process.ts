import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type Environment = Record<string, string | undefined>;

/** Runs a command without a shell, in an empty directory, with only the given environment. */
export type RunIsolated = (
  command: string,
  args: string[],
  env: Environment,
  timeoutMs: number,
) => Promise<string>;

const ERROR_TAIL = 300;

const killGroup = (pid: number | undefined): void => {
  try {
    if (pid) process.kill(-pid, 'SIGKILL');
  } catch {
    // The group ended on its own in the meantime.
  }
};

const runIn = (
  directory: string,
  [command, args, env, timeoutMs]: Parameters<RunIsolated>,
): Promise<string> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: directory,
      env: { ...env, HOME: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
      // Own process group, so that the timeout also stops grandchildren.
      detached: true,
    });
    let output = '';
    let errors = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killGroup(child.pid);
    }, timeoutMs);

    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', (chunk) => {
      errors = (errors + chunk).slice(-ERROR_TAIL);
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) reject(new Error(`${command} timed out after ${timeoutMs / 1000} s`));
      else if (code === 0) resolve(output);
      else reject(new Error(`${command} exited with code ${code}: ${errors.trim()}`));
    });
  });

export const runIsolated: RunIsolated = async (...run) => {
  const directory = await mkdtemp(join(tmpdir(), 'release-post-'));
  try {
    return await runIn(directory, run);
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
};
