const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const splitGraphemes = (text: string): string[] =>
  Array.from(segmenter.segment(text), ({ segment }) => segment);

export const countGraphemes = (text: string): number => splitGraphemes(text).length;
