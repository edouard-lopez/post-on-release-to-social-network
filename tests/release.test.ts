import { describe, expect, it, vi } from 'vitest';
import { findRelease, type GitHubContext, skipReason } from '../src/release.ts';

const apiRelease = {
  tag_name: 'v1.2.0',
  name: 'Faster',
  body: 'Notes',
  html_url: 'https://github.com/octo/demo/releases/tag/v1.2.0',
  draft: false,
  prerelease: false,
};

const release = {
  tag: 'v1.2.0',
  title: 'Faster',
  notes: 'Notes',
  url: 'https://github.com/octo/demo/releases/tag/v1.2.0',
  draft: false,
  prerelease: false,
};

const respondWith = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

const context = (overrides: Partial<GitHubContext> = {}): GitHubContext => ({
  repository: 'octo/demo',
  apiUrl: 'https://api.github.com',
  token: 'gh-token',
  event: {},
  fetch: respondWith(apiRelease),
  ...overrides,
});

describe('findRelease', () => {
  it('uses the release of the event without calling the API', async () => {
    const github = context({ event: { release: apiRelease } });

    expect(await findRelease('', github)).toEqual(release);
    expect(github.fetch).not.toHaveBeenCalled();
  });

  it('looks up the requested tag, even during a release event', async () => {
    const github = context({ event: { release: { ...apiRelease, tag_name: 'v2.0.0' } } });

    expect(await findRelease('pkg/v1.2.0', github)).toEqual(release);
    expect(github.fetch).toHaveBeenCalledWith(
      'https://api.github.com/repos/octo/demo/releases/tags/pkg%2Fv1.2.0',
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: 'Bearer gh-token' }),
      }),
    );
  });

  it('falls back to the latest stable release', async () => {
    const github = context();

    await findRelease('', github);

    expect(github.fetch).toHaveBeenCalledWith(
      'https://api.github.com/repos/octo/demo/releases/latest',
      expect.anything(),
    );
  });

  it('accepts a release without title or notes', async () => {
    const github = context({ fetch: respondWith({ ...apiRelease, name: null, body: null }) });

    expect(await findRelease('', github)).toMatchObject({ title: '', notes: '' });
  });

  it('says what to do when there is no release', async () => {
    const github = context({ fetch: respondWith({ message: 'Not Found' }, 404) });

    await expect(findRelease('', github)).rejects.toThrow(
      'No stable release found in octo/demo. Set "message" to post without a release',
    );
    await expect(findRelease('v9', github)).rejects.toThrow(
      'No published release "v9" found in octo/demo',
    );
  });

  it('reports other API failures', async () => {
    const github = context({ fetch: respondWith({}, 503) });

    await expect(findRelease('', github)).rejects.toThrow('GitHub API answered 503');
  });
});

describe('skipReason', () => {
  it('announces a stable release', () => {
    expect(skipReason(release)).toBeUndefined();
  });

  it('skips drafts and pre-releases', () => {
    expect(skipReason({ ...release, draft: true })).toBe('v1.2.0 is a draft');
    expect(skipReason({ ...release, prerelease: true })).toBe('v1.2.0 is a pre-release');
  });
});
