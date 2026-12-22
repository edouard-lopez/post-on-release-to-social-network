const PLACEHOLDERS = ['project', 'tag', 'title', 'summary', 'url', 'hashtags'] as const;

type Placeholder = (typeof PLACEHOLDERS)[number];

export type MessageValues = Record<Placeholder, string>;

export const DEFAULT_TEMPLATE = '🚀 {project} {tag}\n\n{summary}\n\n{url}\n{hashtags}';

const isPlaceholder = (name: string): name is Placeholder =>
  (PLACEHOLDERS as readonly string[]).includes(name);

const tidyBlankLines = (text: string): string =>
  text
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const renderTemplate = (template: string, values: MessageValues): string =>
  tidyBlankLines(
    template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      if (isPlaceholder(name)) return values[name];
      const known = PLACEHOLDERS.map((known) => `{${known}}`).join(', ');
      throw new Error(`Unknown placeholder ${placeholder} in template. Use: ${known}`);
    }),
  );
