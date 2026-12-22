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

describe('summarising with an LLM', () => {
  const inputs = { 'summary-provider': 'copilot', 'llm-api-key': 'key' };

  it('uses the summary in the post', async () => {
    const ask: Ask = async () => 'Renders twice as fast.';
    const run = await runWith(inputs, { release: {}, ask });

    expect(run.outputs.message).toContain('\n\nRenders twice as fast.\n\n');
    expect(run.ask).toHaveBeenCalledOnce();
    expect(run.ask).toHaveBeenCalledWith(
      'copilot',
      expect.objectContaining({ notes: expect.stringContaining('renders twice as fast') }),
      { apiKey: 'key', model: '', baseUrl: '' },
    );
  });

  it('summarises the notes given as input instead', async () => {
    const { ask } = await runWith({ ...inputs, 'release-notes': 'Other notes' }, { release: {} });

    expect(ask.mock.calls[0]?.[1].notes).toContain('Other notes');
  });

  it('still posts, with a warning, when the LLM fails', async () => {
    const ask: Ask = async () => Promise.reject(new Error('timed out'));
    const { outputs, reporter } = await runWith(inputs, { release: {}, ask });

    expect(outputs).toMatchObject({ message: POST, posted: 'bluesky,mastodon' });
    expect(reporter.warning).toHaveBeenCalledWith(
      'No LLM summary, using the release title: timed out',
    );
  });

  it('is not consulted by default', async () => {
    expect((await runWith({}, { release: {} })).ask).not.toHaveBeenCalled();
  });
});

describe('failing', () => {
  const blueskyDown: Publish = async (network) => {
    if (network === 'bluesky') throw new Error('502 Bad Gateway');
    return 'https://mastodon.example/post';
  };

  it('posts to the other network when one fails, without blocking the release', async () => {
    const { outputs, reporter } = await runWith({}, { release: {}, publish: blueskyDown });

    expect(outputs).toMatchObject({
      posted: 'mastodon',
      failed: 'bluesky',
      'bluesky-url': '',
      'mastodon-url': 'https://mastodon.example/post',
    });
    expect(reporter.error).toHaveBeenCalledWith('Not posted to bluesky: 502 Bad Gateway');
    expect(reporter.setFailed).not.toHaveBeenCalled();
  });

  it('fails the step with fail-on-error', async () => {
    const { outputs, reporter } = await runWith(
      { 'fail-on-error': 'true' },
      { release: {}, publish: blueskyDown },
    );

    expect(outputs.posted).toBe('mastodon');
    expect(reporter.setFailed).toHaveBeenCalledWith('Not posted to bluesky: 502 Bad Gateway');
  });

  it('refuses an exact message over the limit of a network, only there', async () => {
    const { outputs, reporter, publish } = await runWith({ message: 'x'.repeat(301) });

    expect(outputs).toMatchObject({ posted: 'mastodon', failed: 'bluesky' });
    expect(publish).toHaveBeenCalledOnce();
    expect(reporter.error).toHaveBeenCalledWith(
      'Not posted to bluesky: Message is 301 characters, over the limit of 300',
    );
  });

  it('reports a failed release lookup, with every network left to retry', async () => {
    const { outputs, reporter, publish } = await runWith();

    expect(publish).not.toHaveBeenCalled();
    expect(outputs).toMatchObject({ posted: '', failed: 'bluesky,mastodon' });
    expect(reporter.error).toHaveBeenCalledWith(
      expect.stringContaining('Nothing posted: No stable release found in octo/demo'),
    );
    expect(reporter.setFailed).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'error'],
    ['true', 'setFailed'],
  ] as const)('reports a wrong input with fail-on-error "%s" through %s', async (value, method) => {
    const { reporter, publish } = await runWith({ networks: 'x', 'fail-on-error': value });

    expect(publish).not.toHaveBeenCalled();
    expect(reporter[method]).toHaveBeenCalledWith(expect.stringContaining('Unknown network "x"'));
  });
});

describe('dry run', () => {
  it('prints each text with its length and posts nothing, without credentials', async () => {
    const { outputs, reporter, publish } = await runWith({ message: 'Héllo', 'dry-run': 'true' });

    expect(publish).not.toHaveBeenCalled();
    expect(reporter.print).toHaveBeenCalledWith('[dry run] bluesky, 5/300 characters:\nHéllo');
    expect(reporter.print).toHaveBeenCalledWith('[dry run] mastodon, 5/500 characters:\nHéllo');
    expect(outputs).toMatchObject({ message: 'Héllo', posted: '', failed: '' });
  });
});

describe('secrets', () => {
  it('masks all of them, even when another input is wrong', async () => {
    const { reporter } = await runWith({
      networks: 'x',
      'bluesky-password': 'a',
      'mastodon-access-token': 'b',
      'llm-api-key': 'c',
      'github-token': 'd',
    });

    expect(reporter.setSecret.mock.calls.flat()).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('job summary', () => {
  it('shows every outcome', async () => {
    const { reporter } = await runWith({ message: 'x'.repeat(301) });

    expect(reporter.writeSummary).toHaveBeenCalledOnce();
    expect(reporter.writeSummary).toHaveBeenCalledWith(
      expect.stringMatching(/bluesky\*\*: failed[\s\S]*mastodon\*\*: posted/),
    );
  });

  it('shows errors that stopped every network', async () => {
    const { reporter } = await runWith();

    expect(reporter.writeSummary).toHaveBeenCalledWith(
      expect.stringContaining('**bluesky**: failed, No stable release found'),
    );
  });

  it('shows a wrong input', async () => {
    const { reporter } = await runWith({ networks: 'x' });

    expect(reporter.writeSummary).toHaveBeenCalledWith(
      expect.stringContaining('Nothing posted: Unknown network "x"'),
    );
  });
});
