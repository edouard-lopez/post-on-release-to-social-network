import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Accounts, publish } from '../src/publish.ts';

const accounts: Accounts = {
  bluesky: { host: 'pds.example', identifier: 'me@mail.example', password: 'app-password' },
  mastodon: { host: 'social.example', accessToken: 'token' },
};

const stubFetch = (answers: Record<string, unknown>, status = 200) => {
  const fetch = vi.fn<typeof globalThis.fetch>(async (url) => {
    const answer = Object.entries(answers).find(([path]) => String(url).endsWith(path));
    if (!answer) throw new Error(`Unexpected request to ${url}`);
    return new Response(JSON.stringify(answer[1]), { status });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe('publish to Bluesky', () => {
  const answers = {
    'server.createSession': { did: 'did:plc:abc', accessJwt: 'jwt' },
    'repo.createRecord': { uri: 'at://did:plc:abc/app.bsky.feed.post/3kxyz', cid: 'c' },
  };

  it('posts with clickable link and hashtag', async () => {
    const fetch = stubFetch(answers);

    await publish('bluesky', 'Hi https://example.org #fish', accounts);

    const [url, init] = fetch.mock.calls[1] ?? [];
    expect(url).toBe('https://pds.example/xrpc/com.atproto.repo.createRecord');
    const { record } = JSON.parse(String(init?.body));
    expect(record.text).toBe('Hi https://example.org #fish');
    expect(record.facets).toHaveLength(2);
  });

  it('links to the post without exposing the login, which may be an email', async () => {
    stubFetch(answers);

    expect(await publish('bluesky', 'Hi', accounts)).toBe(
      'https://bsky.app/profile/did:plc:abc/post/3kxyz',
    );
  });

  it.each([
    ['bluesky-identifier', { identifier: '' }],
    ['bluesky-password', { password: '' }],
  ])('needs %s', async (input, missing) => {
    const incomplete = { ...accounts, bluesky: { ...accounts.bluesky, ...missing } };

    await expect(publish('bluesky', 'Hi', incomplete)).rejects.toThrow(
      `Input "${input}" is required to post to bluesky`,
    );
  });
});

describe('publish to Mastodon', () => {
  it('posts and returns the public URL', async () => {
    const fetch = stubFetch({
      '/api/v1/statuses': {
        uri: 'https://social.example/ap/users/42/statuses/7',
        url: 'https://social.example/@project/7',
      },
    });

    expect(await publish('mastodon', 'Hi', accounts)).toBe('https://social.example/@project/7');
    expect(fetch.mock.calls[0]?.[0]).toBe('https://social.example/api/v1/statuses');
  });

  it('succeeds without a URL, since the post is online', async () => {
    stubFetch({ '/api/v1/statuses': {} });

    expect(await publish('mastodon', 'Hi', accounts)).toBe('');
  });

  it('reports a refused post', async () => {
    stubFetch({ '/api/v1/statuses': { error: 'The access token is invalid' } }, 401);

    await expect(publish('mastodon', 'Hi', accounts)).rejects.toThrow(
      'The access token is invalid',
    );
  });

  it.each([
    ['mastodon-host', { host: '' }],
    ['mastodon-access-token', { accessToken: '' }],
  ])('needs %s', async (input, missing) => {
    const incomplete = { ...accounts, mastodon: { ...accounts.mastodon, ...missing } };

    await expect(publish('mastodon', 'Hi', incomplete)).rejects.toThrow(
      `Input "${input}" is required to post to mastodon`,
    );
  });
});
