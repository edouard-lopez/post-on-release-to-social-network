import { type Config, type Network, type Provider, parseConfig, type ReadInput } from './config.ts';
import { toHeadline } from './headline.ts';
import type { LlmSettings } from './llm/settings.ts';
import { fitMessage } from './message.ts';
import type { Prompt } from './prompt.ts';
import type { Publish } from './publish.ts';
import { findRelease, type GitHubContext, type Release, skipReason } from './release.ts';

const LIMITS: Record<Network, number> = { bluesky: 300, mastodon: 500 };

export type Ask = (
  provider: Exclude<Provider, 'none'>,
  prompt: Prompt,
  settings: LlmSettings,
) => Promise<string>;

export interface Reporter {
  setSecret(value: string): void;
  notice(message: string): void;
  warning(message: string): void;
  error(message: string): void;
  setFailed(message: string): void;
  setOutput(name: string, value: string): void;
  print(text: string): void;
  writeSummary(markdown: string): Promise<void>;
}

export interface Dependencies {
  readInput: ReadInput;
  github: GitHubContext;
  publish: Publish;
  ask: Ask;
  reporter: Reporter;
}

interface Delivery {
  network: Network;
  text: string;
  url: string;
}

type Compose = (limit: number) => string;

const composeExactly =
  (message: string): Compose =>
  () =>
    message;

const composeFromRelease = (release: Release, config: Config, deps: Dependencies): Compose => {
  const project = config.projectName || (deps.github.repository.split('/')[1] ?? '');
  const headline = toHeadline(release.title, { tag: release.tag, project });
  const values = {
    project,
    tag: release.tag,
    title: headline || release.tag,
    summary: headline,
    url: release.url,
    hashtags: config.hashtags,
  };
  return (limit) => fitMessage(config.template, values, limit);
};

/** Undefined when there is nothing to announce. */
const prepare = async (config: Config, deps: Dependencies): Promise<Compose | undefined> => {
  if (config.message) return composeExactly(config.message);

  const release = await findRelease(config.releaseTag, deps.github);
  const reason = skipReason(release);
  if (!reason) return composeFromRelease(release, config, deps);
  deps.reporter.notice(`Nothing posted: ${reason}`);
  return undefined;
};

const deliver = async (
  network: Network,
  compose: Compose,
  config: Config,
  deps: Dependencies,
): Promise<Delivery> => {
  const text = compose(LIMITS[network]);
  return { network, text, url: await deps.publish(network, text, config) };
};

const setOutputs = (deliveries: Delivery[], { setOutput }: Reporter): void => {
  setOutput('message', deliveries[0]?.text ?? '');
  setOutput('posted', deliveries.map(({ network }) => network).join(','));
  setOutput('failed', '');
  for (const { network, url } of deliveries) setOutput(`${network}-url`, url);
};

export const run = async (deps: Dependencies): Promise<void> => {
  const config = parseConfig(deps.readInput);
  const compose = await prepare(config, deps);
  const deliveries = compose
    ? await Promise.all(config.networks.map((network) => deliver(network, compose, config, deps)))
    : [];
  setOutputs(deliveries, deps.reporter);
};
