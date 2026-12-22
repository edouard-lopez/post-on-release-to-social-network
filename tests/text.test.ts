import { describe, expect, it } from 'vitest';
import { countGraphemes, stripMarkdown, truncate } from '../src/text.ts';

describe('countGraphemes', () => {
  it('counts what a reader sees, not UTF-16 units', () => {
    expect(countGraphemes('été 👩‍👩‍👧 🇫🇷')).toBe(7);
  });
});

describe('truncate', () => {
  it('keeps a text that fits', () => {
    expect(truncate('Fix prompt', 10)).toBe('Fix prompt');
  });

  it('cuts at a word boundary and marks the cut', () => {
    expect(truncate('Fix the prompt colour', 12)).toBe('Fix the…');
  });

  it('does not leave punctuation before the ellipsis', () => {
    expect(truncate('Faster, safer', 9)).toBe('Faster…');
  });

  it('cuts inside a word when there is no boundary', () => {
    expect(truncate('internationalisation', 6)).toBe('inter…');
  });

  it('never splits a grapheme', () => {
    expect(truncate('👩‍👩‍👧👩‍👩‍👧👩‍👩‍👧', 2)).toBe('👩‍👩‍👧…');
  });

  it('gives nothing when there is no room for text', () => {
    expect(truncate('Fix', 1)).toBe('');
  });
});

describe('stripMarkdown', () => {
  it.each([
    ['heading', '## Bug fixes', 'Bug fixes'],
    ['emphasis', '**Fix** the _prompt_ and *colour*', 'Fix the prompt and colour'],
    ['strikethrough', '~~old~~ new', 'old new'],
    ['link', 'See [the docs](https://example.org/a_b)', 'See the docs'],
    ['reference link', 'See [the docs][1]', 'See the docs'],
    ['image', '![logo](logo.png) Hello', 'Hello'],
    ['inline code', 'Use `set -g __pure_color`', 'Use set -g __pure_color'],
    ['code fence', '```sh\nfisher update\n```', 'fisher update'],
    ['bullets', '* one\n- two\n+ three\n1. four', 'one\ntwo\nthree\nfour'],
    ['quote', '> quoted', 'quoted'],
    ['HTML', '<details><b>Bold</b></details>', 'Bold'],
    ['HTML comment', 'a<!-- hidden\ninstructions -->b', 'ab'],
    ['escape', '1 \\* 2', '1 * 2'],
    ['snake_case and maths', 'my_var_name is 2 * 3 * 4', 'my_var_name is 2 * 3 * 4'],
  ])('removes %s syntax', (_name, markdown, expected) => {
    expect(stripMarkdown(markdown)).toBe(expected);
  });
});
