export const NETWORKS = ['bluesky', 'mastodon'] as const;

export type Network = (typeof NETWORKS)[number];

export type ReadInput = (name: string) => string;

export interface Config {
  networks: Network[];
}

const splitList = (value: string): string[] => value.split(/[\s,]+/).filter(Boolean);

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

export const parseConfig = (read: ReadInput): Config => ({
  networks: parseNetworks(read('networks')),
});
