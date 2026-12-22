import { describe, expect, it, vi } from 'vitest';
import type { Publish } from '../src/publish.ts';
import { type Ask, type Dependencies, run } from '../src/run.ts';

const eventRelease = {
  tag_name: 'v1.2.0',
  name: 'v1.2.0 — **Faster** prompt',
  body: '- The prompt renders twice as fast',
  html_url: 'https://github.com/octo/demo/releases/tag/v1.2.0',
  draft: false,
  prerelease: false,
};

const POST = '🚀 demo v1.2.0\n\nFaster prompt\n\nhttps://github.com/octo/demo/releases/tag/v1.2.0';

interface Scenario {
  release?: Partial<typeof eventRelease>;
  publish?: Publish;
  ask?: Ask;
}

const runWith = async (inputs: Record<string, string> = {}, scenario: Scenario = {}) => {
  const outputs: Record<string, string> = {};
  const reporter = {
    setSecret: vi.fn(),
    notice: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    setFailed: vi.fn(),
    setOutput: (name: string, value: string) => {
      outputs[name] = value;
    },
    print: vi.fn(),
    writeSummary: vi.fn(async () => {}),
  };
  const publish = vi.fn<Publish>(
    scenario.publish ?? (async (network) => `https://${network}.example/post`),
  );
  const ask = vi.fn<Ask>(scenario.ask ?? (async () => 'Unexpected'));
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response('{}', { status: 404 }));
  const deps: Dependencies = {
    readInput: (name) => inputs[name] ?? (name === 'networks' ? 'bluesky,mastodon' : ''),
    github: {
      repository: 'octo/demo',
      apiUrl: 'https://api.github.com',
      token: 'gh-token',
      event: scenario.release ? { release: { ...eventRelease, ...scenario.release } } : {},
      fetch,
    },
    publish,
    ask,
    reporter,
  };
  await run(deps);
  return { outputs, reporter, publish, ask, fetch };
};

describe('announcing a release', () => {
  it('posts to every network and gives the outputs', async () => {
    const { outputs, publish } = await runWith({}, { release: {} });

    expect(publish.mock.calls.map(([network, text]) => [network, text])).toEqual([
      ['bluesky', POST],
      ['mastodon', POST],
    ]);
    expect(outputs).toEqual({
      message: POST,
      posted: 'bluesky,mastodon',
      failed: '',
      'bluesky-url': 'https://bluesky.example/post',
      'mastodon-url': 'https://mastodon.example/post',
    });
  });
});

describe('posting an exact message', () => {
  it('needs neither a release nor an LLM', async () => {
    const { outputs, fetch, ask } = await runWith({
      message: 'Hello *world* {tag}',
      'summary-provider': 'copilot',
    });

    expect(outputs.message).toBe('Hello *world* {tag}');
    expect(outputs.posted).toBe('bluesky,mastodon');
    expect(fetch).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
  });
});

describe('skipping', () => {
  it.each([
    [{ draft: true }, 'v1.2.0 is a draft'],
    [{ prerelease: true }, 'v1.2.0 is a pre-release'],
  ])('does not announce %o', async (release, reason) => {
    const { outputs, reporter, publish } = await runWith({}, { release });

    expect(publish).not.toHaveBeenCalled();
    expect(reporter.notice).toHaveBeenCalledWith(`Nothing posted: ${reason}`);
    expect(outputs).toMatchObject({ message: '', posted: '', failed: '' });
  });
});
