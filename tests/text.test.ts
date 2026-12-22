import { describe, expect, it } from 'vitest';
import { countGraphemes, truncate } from '../src/text.ts';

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
