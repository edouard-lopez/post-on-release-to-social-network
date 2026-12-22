import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATE, type MessageValues, renderTemplate } from '../src/message.ts';

const values: MessageValues = {
  project: 'pure',
  tag: 'v4.12.0',
  title: 'Faster prompt',
  summary: 'The prompt renders twice as fast.',
  url: 'https://example.org/v4.12.0',
  hashtags: '#fish #shell',
};

describe('renderTemplate', () => {
  it('fills the default template', () => {
    expect(renderTemplate(DEFAULT_TEMPLATE, values)).toBe(
      [
        '🚀 pure v4.12.0',
        '',
        'The prompt renders twice as fast.',
        '',
        'https://example.org/v4.12.0',
        '#fish #shell',
      ].join('\n'),
    );
  });

  it('leaves no gap for empty values', () => {
    expect(renderTemplate(DEFAULT_TEMPLATE, { ...values, summary: '', hashtags: '' })).toBe(
      '🚀 pure v4.12.0\n\nhttps://example.org/v4.12.0',
    );
  });

  it('does not expand placeholders found inside values', () => {
    expect(renderTemplate('{summary}', { ...values, summary: 'Adds {url} and $&' })).toBe(
      'Adds {url} and $&',
    );
  });

  it('rejects an unknown placeholder and names the known ones', () => {
    expect(() => renderTemplate('{sumary}', values)).toThrow(
      'Unknown placeholder {sumary} in template. Use: {project}, {tag}, {title}, {summary}, {url}, {hashtags}',
    );
  });
});
