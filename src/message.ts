import { countGraphemes, truncate } from './text.ts';

const PLACEHOLDERS = ['project', 'tag', 'title', 'summary', 'url', 'hashtags'] as const;

type Placeholder = (typeof PLACEHOLDERS)[number];

export type MessageValues = Record<Placeholder, string>;

export const DEFAULT_TEMPLATE = '🚀 {project} {tag}\n\n{summary}\n\n{url}\n{hashtags}';

const isPlaceholder = (name: string): name is Placeholder =>
  (PLACEHOLDERS as readonly string[]).includes(name);

const tidyGaps = (text: string): string =>
  text
    .replace(/(?<=\S) {2,}/g, ' ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const renderTemplate = (template: string, values: MessageValues): string =>
  tidyGaps(
    template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      if (isPlaceholder(name)) return values[name];
      const known = PLACEHOLDERS.map((known) => `{${known}}`).join(', ');
      throw new Error(`Unknown placeholder ${placeholder} in template. Use: ${known}`);
    }),
  );

const shorten = (
  template: string,
  values: MessageValues,
  field: 'summary' | 'title',
  limit: number,
): string | undefined => {
  for (let size = Math.min(countGraphemes(values[field]), limit); size >= 0; size--) {
    const message = renderTemplate(template, { ...values, [field]: truncate(values[field], size) });
    if (countGraphemes(message) <= limit) return message;
  }
  return undefined;
};

/** Shortens the summary, then the title. The URL and hashtags are never cut. */
export const fitMessage = (template: string, values: MessageValues, limit: number): string => {
  const withoutSummary = { ...values, summary: '' };
  const message =
    shorten(template, values, 'summary', limit) ??
    shorten(template, withoutSummary, 'title', limit);
  if (message !== undefined) return message;

  const length = countGraphemes(renderTemplate(template, { ...withoutSummary, title: '' }));
  throw new Error(`Message is ${length} characters without a summary, over the limit of ${limit}`);
};
