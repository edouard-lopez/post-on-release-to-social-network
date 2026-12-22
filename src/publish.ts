import { BlueskyStrategy, MastodonStrategy } from '@humanwhocodes/crosspost';
import type { Config, Network } from './config.ts';

const TIMEOUT_MS = 30_000;

export type Accounts = Pick<Config, 'bluesky' | 'mastodon'>;

/** Posts a text and returns its public URL, or '' when the network does not give one. */
export type Publish = (network: Network, text: string, accounts: Accounts) => Promise<string>;

const requireInput = (value: string, input: string, network: Network): void => {
  if (!value) throw new Error(`Input "${input}" is required to post to ${network}`);
};

/** at://<did>/<collection>/<key> → web URL. The DID avoids exposing an email used as login. */
const blueskyUrl = (uri: string | undefined): string => {
  const [, did, , key] = /^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(uri ?? '') ?? [];
  return did && key ? `https://bsky.app/profile/${did}/post/${key}` : '';
};

const publishToBluesky = async (text: string, account: Accounts['bluesky']): Promise<string> => {
  requireInput(account.identifier, 'bluesky-identifier', 'bluesky');
  requireInput(account.password, 'bluesky-password', 'bluesky');
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const { uri } = await new BlueskyStrategy(account).post(text, { signal });
  return blueskyUrl(uri);
};

const publishToMastodon = async (text: string, account: Accounts['mastodon']): Promise<string> => {
  requireInput(account.host, 'mastodon-host', 'mastodon');
  requireInput(account.accessToken, 'mastodon-access-token', 'mastodon');
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const status = await new MastodonStrategy(account).post(text, { signal });
  return (status as { url?: string | null }).url ?? '';
};

export const publish: Publish = (network, text, { bluesky, mastodon }) =>
  network === 'bluesky' ? publishToBluesky(text, bluesky) : publishToMastodon(text, mastodon);
