import { describe, expect, it } from 'vitest';
import { countGraphemes } from '../src/text.ts';

describe('countGraphemes', () => {
  it('counts what a reader sees, not UTF-16 units', () => {
    expect(countGraphemes('été 👩‍👩‍👧 🇫🇷')).toBe(7);
  });
});
