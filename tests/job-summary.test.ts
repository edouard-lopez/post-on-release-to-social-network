import { describe, expect, it } from 'vitest';
import { renderJobSummary } from '../src/job-summary.ts';

const posted = {
  network: 'bluesky',
  text: 'Hi <b> & co',
  url: 'https://bsky.example/1',
  error: '',
  status: 'posted',
} as const;

describe('renderJobSummary', () => {
  it('shows the outcome and text of each network', () => {
    expect(renderJobSummary([posted])).toBe(
      [
        '## Social network posts',
        '',
        '**bluesky**: posted, [see the post](https://bsky.example/1)',
        '<pre>Hi &lt;b&gt; &amp; co</pre>',
        '',
      ].join('\n'),
    );
  });

  it('shows why a post failed, even without a text', () => {
    const failed = {
      ...posted,
      text: '',
      url: '',
      error: 'bad <token>',
      status: 'failed',
    } as const;

    expect(renderJobSummary([failed])).toContain('**bluesky**: failed, bad &lt;token&gt;\n');
    expect(renderJobSummary([failed])).not.toContain('<pre>');
  });

  it('keeps a multi-line error on one line', () => {
    const failed = { ...posted, url: '', error: 'one\n# two', status: 'failed' } as const;

    expect(renderJobSummary([failed])).toContain('failed, one # two\n');
  });
});
