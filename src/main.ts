import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as core from '@actions/core';
import { errorMessage } from './errors.ts';
import { askCopilot } from './llm/copilot.ts';
import { askOpenAiCompatible } from './llm/openai-compatible.ts';
import { runIsolated } from './process.ts';
import { publish } from './publish.ts';
import type { GitHubContext } from './release.ts';
import { type Ask, type Reporter, run } from './run.ts';

const { env } = process;

const readEvent = (): GitHubContext['event'] => {
  try {
    return JSON.parse(readFileSync(env.GITHUB_EVENT_PATH ?? '', 'utf8'));
  } catch {
    return {};
  }
};

const ask: Ask = (provider, prompt, settings) =>
  provider === 'copilot'
    ? askCopilot(prompt, settings, env, runIsolated)
    : askOpenAiCompatible(prompt, settings, fetch);

const reporter: Reporter = {
  ...core,
  /** The text may hold lines that the runner would take for workflow commands. */
  print: (text) => {
    const token = randomUUID();
    core.info(`::stop-commands::${token}\n${text}\n::${token}::`);
  },
  writeSummary: async (markdown) => {
    try {
      await core.summary.addRaw(markdown).write();
    } catch (error) {
      core.warning(`No job summary: ${errorMessage(error)}`);
    }
  },
};

run({
  readInput: core.getInput,
  github: {
    repository: env.GITHUB_REPOSITORY ?? '',
    apiUrl: env.GITHUB_API_URL || 'https://api.github.com',
    token: core.getInput('github-token'),
    event: readEvent(),
    fetch,
  },
  publish,
  ask,
  reporter,
}).catch((error) => core.error(errorMessage(error)));
