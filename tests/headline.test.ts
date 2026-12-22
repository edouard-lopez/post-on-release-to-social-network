import { describe, expect, it } from 'vitest';
import { toHeadline } from '../src/headline.ts';

const pure = { tag: 'v4.12.0', project: 'pure' };

describe('toHeadline', () => {
  it.each([
    ['v4.12.0 — Faster prompt', 'Faster prompt'],
    ['4.12.0: Faster prompt', 'Faster prompt'],
    ['Pure v4.12.0 - Faster prompt', 'Faster prompt'],
    ['[v4.12.0] **Faster** prompt', 'Faster prompt'],
    ['Faster prompt', 'Faster prompt'],
    ['Pure joy', 'Pure joy'],
    ['v4.12.0', ''],
    ['v4.12.0.1 Hotfix', 'v4.12.0.1 Hotfix'],
    ['', ''],
  ])('turns the release title "%s" into "%s"', (title, expected) => {
    expect(toHeadline(title, pure)).toBe(expected);
  });

  it('treats the tag as plain text, not as a pattern', () => {
    expect(toHeadline('pkg@1+0 New', { tag: 'pkg@1+0', project: 'x' })).toBe('New');
  });
});
