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
