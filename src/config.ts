import type { LlmSettings } from './llm/settings.ts';
import { DEFAULT_TEMPLATE } from './message.ts';

export const NETWORKS = ['bluesky', 'mastodon'] as const;

export type Network = (typeof NETWORKS)[number];

export const PROVIDERS = ['none', 'copilot', 'openai-compatible'] as const;

export type Provider = (typeof PROVIDERS)[number];

export type ReadInput = (name: string) => string;

export interface BlueskyAccount {
  host: string;
  identifier: string;
  password: string;
}

export interface MastodonAccount {
  host: string;
  accessToken: string;
}

export interface Config {
  networks: Network[];
  bluesky: BlueskyAccount;
  mastodon: MastodonAccount;
  message: string;
  template: string;
  projectName: string;
  hashtags: string;
  releaseTag: string;
  releaseNotes: string;
  summaryProvider: Provider;
  llm: LlmSettings;
  dryRun: boolean;
  failOnError: boolean;
}

const splitList = (value: string): string[] => value.split(/[\s,]+/).filter(Boolean);

const parseProvider = (name: string): Provider => {
  const provider = PROVIDERS.find((known) => known === (name.toLowerCase() || 'none'));
  if (provider) return provider;
  const known = PROVIDERS.join(', ');
  throw new Error(`Unknown provider "${name}" in input "summary-provider". Use: ${known}`);
};

const parseNetwork = (name: string): Network => {
  const network = NETWORKS.find((known) => known === name.toLowerCase());
  if (network) return network;
  throw new Error(`Unknown network "${name}" in input "networks". Use: ${NETWORKS.join(', ')}`);
};

const parseNetworks = (value: string): Network[] => {
  const networks = [...new Set(splitList(value).map(parseNetwork))];
  if (networks.length === 0) throw new Error('Input "networks" is empty');
  return networks;
};

const parseHost = (value: string): string => value.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

const parseHashtags = (value: string): string =>
  splitList(value)
    .map((tag) => `#${tag.replace(/^#+/, '')}`)
    .join(' ');

const parseSwitch = (read: ReadInput, name: string): boolean => {
  const value = read(name).toLowerCase();
  if (value === 'true') return true;
  if (value === 'false' || value === '') return false;
  throw new Error(`Input "${name}" must be true or false, got "${read(name)}"`);
};

export const parseConfig = (read: ReadInput): Config => ({
  networks: parseNetworks(read('networks')),
  bluesky: {
    host: parseHost(read('bluesky-host')) || 'bsky.social',
    identifier: read('bluesky-identifier').replace(/^@/, ''),
    password: read('bluesky-password'),
  },
  mastodon: {
    host: parseHost(read('mastodon-host')),
    accessToken: read('mastodon-access-token'),
  },
  message: read('message'),
  template: read('template') || DEFAULT_TEMPLATE,
  projectName: read('project-name'),
  hashtags: parseHashtags(read('hashtags')),
  releaseTag: read('release-tag'),
  releaseNotes: read('release-notes'),
  summaryProvider: parseProvider(read('summary-provider')),
  llm: {
    apiKey: read('llm-api-key'),
    model: read('llm-model'),
    baseUrl: read('llm-base-url'),
  },
  dryRun: parseSwitch(read, 'dry-run'),
  failOnError: parseSwitch(read, 'fail-on-error'),
});
