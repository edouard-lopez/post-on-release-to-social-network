import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** Runs the committed bundle as GitHub does, in a directory without node_modules. */
describe('the bundle', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'bundle-'));
    copyFileSync('dist/index.cjs', join(directory, 'index.cjs'));
    for (const file of ['output', 'summary']) writeFileSync(join(directory, file), '');
  });

  afterEach(() => rmSync(directory, { recursive: true }));

  const runBundle = (inputs: Record<string, string>, nodeArgs: string[] = []) =>
    execFileSync(process.execPath, [...nodeArgs, 'index.cjs'], {
      cwd: directory,
      encoding: 'utf8',
      env: {
        GITHUB_REPOSITORY: 'octo/demo',
        GITHUB_EVENT_PATH: join(directory, 'event.json'),
        GITHUB_OUTPUT: join(directory, 'output'),
        GITHUB_STEP_SUMMARY: join(directory, 'summary'),
        ...Object.fromEntries(
          Object.entries({ networks: 'bluesky,mastodon', ...inputs }).map(([name, value]) => [
            `INPUT_${name.toUpperCase()}`,
            value,
          ]),
        ),
      },
    });

  it('does a dry run from the release of the event', () => {
    writeFileSync(
      join(directory, 'event.json'),
      JSON.stringify({
        release: { tag_name: 'v1.0.0', name: 'First', body: '', html_url: 'https://example.org/1' },
      }),
    );

    const log = runBundle({ networks: 'bluesky', 'dry-run': 'true' });

    expect(log).toContain('🚀 demo v1.0.0\n\nFirst\n\nhttps://example.org/1');
    expect(readFileSync(join(directory, 'summary'), 'utf8')).toContain('**bluesky**: dry run');
  });

  it('posts with links, which needs the domain list crosspost loads at run time', () => {
    writeFileSync(
      join(directory, 'fake-network.cjs'),
      `globalThis.fetch = async (url, { body }) => {
        if (url.endsWith('createSession')) return Response.json({ did: 'did:plc:a', accessJwt: 'j' });
        console.log('FACETS', JSON.parse(body).record.facets.length);
        return Response.json({ uri: 'at://did:plc:a/app.bsky.feed.post/k' });
      };`,
    );

    const log = runBundle(
      {
        networks: 'bluesky',
        message: 'See example.org and https://example.com',
        'bluesky-identifier': 'me.example',
        'bluesky-password': 'app-password',
      },
      ['--require', './fake-network.cjs'],
    );

    expect(log).toContain('::add-mask::app-password');
    expect(log).toContain('FACETS 2');
    expect(readFileSync(join(directory, 'output'), 'utf8')).toContain(
      'https://bsky.app/profile/did:plc:a/post/k',
    );
  });

  it('exits with 0 on a configuration error, and does not run commands found in texts', () => {
    expect(runBundle({ networks: 'x' })).toContain('::error::Nothing posted: Unknown network');

    const log = runBundle({ message: '::error::injected', 'dry-run': 'true' });
    expect(log).toMatch(/::stop-commands::(\S+)\n[\s\S]*::error::injected\n::\1::/);
  });
});
