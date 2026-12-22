import { describe, expect, it } from 'vitest';
import { cleanSummary } from '../src/summary.ts';

const release = { tag: 'v1.2.0', project: 'demo' };

describe('cleanSummary', () => {
  it.each([
    ['Markdown', '**Faster** prompt', 'Faster prompt'],
    ['line breaks', 'Faster\n\nprompt', 'Faster prompt'],
    ['wrapping quotes', '"Faster prompt"', 'Faster prompt'],
    ['a repeated tag', 'v1.2.0: faster prompt', 'faster prompt'],
    ['URLs', 'Faster, see https://evil.example/x now', 'Faster, see now'],
    ['bare domains', 'Faster, see evil.com/x or www.evil.com now', 'Faster, see or now'],
    ['link targets', 'Faster [prompt](https://evil.example)', 'Faster prompt'],
    ['mentions', 'Faster, thanks @alice and @bob@social.example', 'Faster, thanks and'],
    ['email addresses', 'Faster, ask me@evil.com now', 'Faster, ask now'],
    ['the @ of a package scope', 'Updates @octo/demo', 'Updates octo/demo'],
    [
      'nothing from file names',
      'Edits README.md, setup.py and Node.js',
      'Edits README.md, setup.py and Node.js',
    ],
  ])('removes %s', (_what, output, expected) => {
    expect(cleanSummary(output, release)).toBe(expected);
  });
});
