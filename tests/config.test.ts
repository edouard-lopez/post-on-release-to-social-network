import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.ts';

const parse = (inputs: Record<string, string> = {}) =>
  parseConfig((name) => inputs[name] ?? (name === 'networks' ? 'bluesky,mastodon' : ''));

describe('parseConfig: networks', () => {
  it('accepts a comma list, whatever its case and spacing', () => {
    expect(parse({ networks: ' Mastodon , bluesky,mastodon' }).networks).toEqual([
      'mastodon',
      'bluesky',
    ]);
  });

  it('rejects an unknown network', () => {
    expect(() => parse({ networks: 'bluesky,twitter' })).toThrow(
      'Unknown network "twitter" in input "networks". Use: bluesky, mastodon',
    );
  });

  it('rejects an empty list, so that retrying "no failed network" posts nothing', () => {
    expect(() => parse({ networks: ' ' })).toThrow('Input "networks" is empty');
  });
});

describe('parseConfig: accounts', () => {
  it('reads every account setting from the inputs', () => {
    const config = parse({
      'bluesky-host': 'pds.example.org',
      'bluesky-identifier': 'project.example.org',
      'bluesky-password': 'app-password',
      'mastodon-host': 'social.example.org',
      'mastodon-access-token': 'token',
    });

    expect(config.bluesky).toEqual({
      host: 'pds.example.org',
      identifier: 'project.example.org',
      password: 'app-password',
    });
    expect(config.mastodon).toEqual({ host: 'social.example.org', accessToken: 'token' });
  });

  it('accepts a host pasted as a URL and a handle with its @', () => {
    const config = parse({
      'mastodon-host': 'https://social.example.org/',
      'bluesky-identifier': '@project.example.org',
    });

    expect(config.mastodon.host).toBe('social.example.org');
    expect(config.bluesky.identifier).toBe('project.example.org');
  });

  it('uses bsky.social when no Bluesky host is given', () => {
    expect(parse().bluesky.host).toBe('bsky.social');
  });
});

describe('parseConfig: switches', () => {
  it('is a real, non-blocking run by default', () => {
    expect(parse()).toMatchObject({ dryRun: false, failOnError: false });
  });

  it.each(['true', 'TRUE', 'True'])('accepts %s', (value) => {
    expect(parse({ 'dry-run': value, 'fail-on-error': value })).toMatchObject({
      dryRun: true,
      failOnError: true,
    });
  });

  it('rejects anything else, rather than post for real on a typo', () => {
    expect(() => parse({ 'dry-run': 'yes' })).toThrow(
      'Input "dry-run" must be true or false, got "yes"',
    );
  });
});

describe('parseConfig: content', () => {
  it('has a default template', () => {
    expect(parse().template).toContain('{summary}');
  });

  it('reads the content inputs', () => {
    expect(
      parse({
        message: 'Hello',
        template: '{tag}',
        'project-name': 'Pure',
        'release-tag': 'v1.0.0',
        'release-notes': 'Notes',
      }),
    ).toMatchObject({
      message: 'Hello',
      template: '{tag}',
      projectName: 'Pure',
      releaseTag: 'v1.0.0',
      releaseNotes: 'Notes',
    });
  });

  it('writes hashtags with one #, however they were given', () => {
    expect(parse({ hashtags: 'fish, #shell release' }).hashtags).toBe('#fish #shell #release');
  });
});

describe('parseConfig: summary', () => {
  it('calls no LLM by default', () => {
    expect(parse().summaryProvider).toBe('none');
  });

  it('reads the provider and its settings', () => {
    expect(
      parse({
        'summary-provider': 'openai-compatible',
        'llm-api-key': 'key',
        'llm-model': 'small',
        'llm-base-url': 'https://llm.example/v1',
      }),
    ).toMatchObject({
      summaryProvider: 'openai-compatible',
      llm: { apiKey: 'key', model: 'small', baseUrl: 'https://llm.example/v1' },
    });
  });

  it('rejects an unknown provider', () => {
    expect(() => parse({ 'summary-provider': 'github-models' })).toThrow(
      'Unknown provider "github-models" in input "summary-provider". Use: none, copilot, openai-compatible',
    );
  });
});
