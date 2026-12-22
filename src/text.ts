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

const stripBlocks = (markdown: string): string =>
  markdown
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/^\s*(?:```|~~~).*$/gm, '')
    .replace(/^\s*(?:[-*_]\s*){3,}$/gm, '')
    .replace(/^\s*(?:>\s?)+/gm, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '');

const stripInline = (markdown: string): string =>
  markdown
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g, '')
    .replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1')
    .replace(/<(https?:[^>\s]+)>/g, '$1')
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/(?<![\w\\*])(\*{1,3})(?=\S)([^*\n]*[^\s*\\])\1(?![\w*])/g, '$2')
    .replace(/(?<![\w\\])(_{1,3})(?=\S)([^\n]*?[^\s_\\])\1(?!\w)/g, '$2')
    .replace(/~~([^~\n]+)~~/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+.!~>-])/g, '$1');

/** Code spans are kept verbatim: `__name__` is not bold there. */
const stripOutsideCode = (markdown: string): string =>
  markdown
    .split(/`+([^`\n]+)`+/)
    .map((part, index) => (index % 2 === 1 ? part : stripInline(part)))
    .join('');

export const stripMarkdown = (markdown: string): string =>
  stripOutsideCode(stripBlocks(markdown.replace(/\r\n?/g, '\n')))
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
