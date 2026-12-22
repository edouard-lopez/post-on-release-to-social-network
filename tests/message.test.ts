import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEMPLATE,
  fitMessage,
  type MessageValues,
  renderTemplate,
} from '../src/message.ts';
import { countGraphemes } from '../src/text.ts';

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

describe('fitMessage', () => {
  const long = { ...values, summary: 'word '.repeat(200).trim() };

  it('keeps a message that fits', () => {
    expect(fitMessage('{summary} {url}', values, 300)).toBe(
      'The prompt renders twice as fast. https://example.org/v4.12.0',
    );
  });

  it('shortens the summary and keeps the URL and hashtags whole', () => {
    const message = fitMessage(DEFAULT_TEMPLATE, long, 300);

    expect(countGraphemes(message)).toBeLessThanOrEqual(300);
    expect(countGraphemes(message)).toBeGreaterThan(290);
    expect(message).toContain('word…\n\nhttps://example.org/v4.12.0\n#fish #shell');
  });

  it('shortens the title only once the summary is gone', () => {
    const message = fitMessage(
      '{title} {summary} {url}',
      { ...long, title: 'title '.repeat(20) },
      60,
    );

    expect(message).toBe('title title title title title… https://example.org/v4.12.0');
  });

  it('refuses to cut the URL or hashtags', () => {
    expect(() => fitMessage(DEFAULT_TEMPLATE, values, 30)).toThrow(
      'Message is 56 characters without a summary, over the limit of 30',
    );
  });
});
