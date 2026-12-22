const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });

const splitGraphemes = (text: string): string[] =>
  Array.from(segmenter.segment(text), ({ segment }) => segment);

export const countGraphemes = (text: string): number => splitGraphemes(text).length;

const ELLIPSIS = '…';

export const truncate = (text: string, limit: number): string => {
  const graphemes = splitGraphemes(text);
  if (graphemes.length <= limit) return text;
  if (limit < 2) return '';

  const kept = graphemes.slice(0, limit - 1).join('');
  const cutsAWord = /\S/.test(graphemes[limit - 1] ?? '');
  const wholeWords = cutsAWord ? kept.replace(/\s+\S*$/u, '') : kept;
  return wholeWords.replace(/[\s,;:.–—-]+$/u, '') + ELLIPSIS;
};
