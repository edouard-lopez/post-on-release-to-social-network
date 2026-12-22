import type { Environment, RunIsolated } from '../process.ts';
import type { Prompt } from '../prompt.ts';
import { type LlmSettings, requireSetting } from './settings.ts';

const PACKAGE = '@github/copilot@1.0.129';

/** Includes the download of the CLI, about 250 MB once installed. */
const TIMEOUT_MS = 240_000;

const INHERITED = [
  'PATH',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
  'NODE_EXTRA_CA_CERTS',
];

const FLAGS = [
  // An empty list means no tool. Without the "=", every tool stays enabled.
  '--available-tools=',
  '--disable-builtin-mcps',
  '--no-custom-instructions',
  '--no-ask-user',
  '--no-auto-update',
  '--no-color',
  '--silent',
];

const inherit = (runner: Environment): Environment =>
  Object.fromEntries(INHERITED.flatMap((name) => (runner[name] ? [[name, runner[name]]] : [])));

export const askCopilot = async (
  { instructions, notes }: Prompt,
  { apiKey, model }: LlmSettings,
  runner: Environment,
  run: RunIsolated,
): Promise<string> => {
  requireSetting(apiKey, 'llm-api-key', 'copilot');

  const args = [
    '--yes',
    PACKAGE,
    ...FLAGS,
    ...(model ? [`--model=${model}`] : []),
    `--prompt=${instructions}\n\n${notes}`,
  ];
  const env = {
    ...inherit(runner),
    COPILOT_GITHUB_TOKEN: apiKey,
    COPILOT_ALLOW_PROCESS_SPAWN: '0',
    npm_config_ignore_scripts: 'true',
  };
  return run('npx', args, env, TIMEOUT_MS);
};
