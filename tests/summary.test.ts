import { describe, expect, it, vi } from 'vitest';
import { cleanSummary, summarise } from '../src/summary.ts';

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

describe('summarise', () => {
  const headline = 'Faster prompt';

  it('returns the cleaned answer of the model', async () => {
    const ask = async () => '**The prompt** renders faster.';

    expect(await summarise('Notes', headline, release, ask)).toEqual({
      text: 'The prompt renders faster.',
    });
  });

  it.each([
    ['fails', async () => Promise.reject(new Error('timed out')), 'timed out'],
    ['answers nothing', async () => ' \n', 'the model gave no usable text'],
    ['answers only a link', async () => 'https://evil.example', 'the model gave no usable text'],
  ])('falls back to the headline when the model %s', async (_case, ask, reason) => {
    expect(await summarise('Notes', headline, release, ask)).toEqual({
      text: headline,
      warning: `No LLM summary, using the release title: ${reason}`,
    });
  });

  it('does not ask for a summary of empty notes', async () => {
    const ask = vi.fn();

    expect(await summarise(' ', headline, release, ask)).toEqual({
      text: headline,
      warning: 'No LLM summary, using the release title: the release has no notes',
    });
    expect(ask).not.toHaveBeenCalled();
  });
});
