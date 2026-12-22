import { type Config, type Network, type Provider, parseConfig, type ReadInput } from './config.ts';
import type { Delivery } from './delivery.ts';
import { errorMessage } from './errors.ts';
import { type ReleaseIdentity, toHeadline } from './headline.ts';
import { renderJobSummary } from './job-summary.ts';
import type { LlmSettings } from './llm/settings.ts';
import { fitMessage } from './message.ts';
import type { Prompt } from './prompt.ts';
import type { Publish } from './publish.ts';
import { findRelease, type GitHubContext, type Release, skipReason } from './release.ts';
import { summarise } from './summary.ts';
import { countGraphemes } from './text.ts';

const LIMITS: Record<Network, number> = { bluesky: 300, mastodon: 500 };

export const SECRET_INPUTS = [
  'bluesky-password',
  'mastodon-access-token',
  'llm-api-key',
  'github-token',
];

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

type Compose = (limit: number) => string;

const composeExactly =
  (message: string): Compose =>
  (limit) => {
    const length = countGraphemes(message);
    if (length <= limit) return message;
    throw new Error(`Message is ${length} characters, over the limit of ${limit}`);
  };

const summariseRelease = async (
  release: Release,
  identity: ReleaseIdentity,
  { summaryProvider, llm, releaseNotes }: Config,
  { ask, reporter }: Dependencies,
): Promise<string> => {
  const headline = toHeadline(release.title, identity);
  if (summaryProvider === 'none') return headline;

  const { text, warning } = await summarise(
    releaseNotes || release.notes,
    headline,
    identity,
    (prompt) => ask(summaryProvider, prompt, llm),
  );
  if (warning) reporter.warning(warning);
  return text;
};

const composeFromRelease = async (
  release: Release,
  config: Config,
  deps: Dependencies,
): Promise<Compose> => {
  const project = config.projectName || (deps.github.repository.split('/')[1] ?? '');
  const identity = { tag: release.tag, project };
  const values = {
    ...identity,
    title: toHeadline(release.title, identity) || release.tag,
    summary: await summariseRelease(release, identity, config, deps),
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

/** Never fails, so that one network cannot stop the other. */
const deliver = async (
  network: Network,
  compose: Compose,
  config: Config,
  deps: Dependencies,
): Promise<Delivery> => {
  let text = '';
  try {
    text = compose(LIMITS[network]);
    if (config.dryRun) return { network, text, url: '', error: '', status: 'dry run' };
    const url = await deps.publish(network, text, config);
    return { network, text, url, error: '', status: 'posted' };
  } catch (error) {
    return { network, text, url: '', error: errorMessage(error), status: 'failed' };
  }
};

const setOutputs = (deliveries: Delivery[], { setOutput }: Reporter): void => {
  const list = (wanted: Delivery['status']) =>
    deliveries
      .filter(({ status }) => status === wanted)
      .map(({ network }) => network)
      .join(',');

  setOutput('message', deliveries.find(({ text }) => text)?.text ?? '');
  setOutput('posted', list('posted'));
  setOutput('failed', list('failed'));
  for (const { network, url } of deliveries) setOutput(`${network}-url`, url);
};

const printDryRun = ({ network, text, status }: Delivery, { print }: Reporter): void => {
  if (status !== 'dry run') return;
  print(`[dry run] ${network}, ${countGraphemes(text)}/${LIMITS[network]} characters:\n${text}`);
};

const announce = async (config: Config, deps: Dependencies): Promise<Delivery[]> => {
  const compose = await prepare(config, deps);
  if (!compose) return [];
  return Promise.all(config.networks.map((network) => deliver(network, compose, config, deps)));
};

const report = async (deliveries: Delivery[], reporter: Reporter): Promise<void> => {
  setOutputs(deliveries, reporter);
  for (const delivery of deliveries) printDryRun(delivery, reporter);
  if (deliveries.length > 0) await reporter.writeSummary(renderJobSummary(deliveries));
};

const failEverywhere = (networks: Network[], error: string): Delivery[] =>
  networks.map((network) => ({ network, text: '', url: '', error, status: 'failed' }));

export const run = async (deps: Dependencies): Promise<void> => {
  const { readInput, reporter } = deps;
  for (const secret of SECRET_INPUTS.map(readInput)) if (secret) reporter.setSecret(secret);

  // Read on its own, because it decides how to report the other inputs being wrong.
  const failOnError = readInput('fail-on-error').toLowerCase() === 'true';
  const reportError = (message: string) =>
    failOnError ? reporter.setFailed(message) : reporter.error(message);

  let config: Config;
  try {
    config = parseConfig(readInput);
  } catch (error) {
    const message = `Nothing posted: ${errorMessage(error)}`;
    reportError(message);
    await reporter.writeSummary(`${message}\n`);
    return;
  }

  let deliveries: Delivery[];
  try {
    deliveries = await announce(config, deps);
  } catch (error) {
    reportError(`Nothing posted: ${errorMessage(error)}`);
    await report(failEverywhere(config.networks, errorMessage(error)), reporter);
    return;
  }

  // Outside the try: once posts are online, nothing may mark them as failed.
  for (const { network, error } of deliveries) {
    if (error) reportError(`Not posted to ${network}: ${error}`);
  }
  await report(deliveries, reporter);
};
