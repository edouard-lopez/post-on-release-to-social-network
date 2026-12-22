import tlds from 'tlds' with { type: 'json' };
import { type ReleaseIdentity, toHeadline } from './headline.ts';

const DOMAINS = new Set(tlds);

/** Top-level domains that are far more often a file extension in release notes. */
const FILE_EXTENSIONS = new Set(['fish', 'md', 'pl', 'ps', 'py', 'rs', 'sh', 'zip']);

const dropIfDomain = (match: string, tld: string, path: string | undefined): string => {
  const name = tld.toLowerCase();
  const isDomain = DOMAINS.has(name) && (path !== undefined || !FILE_EXTENSIONS.has(name));
  return isDomain ? '' : match;
};

const dropLinks = (text: string): string =>
  text
    .replace(/\b[a-z][a-z\d+.-]*:\/\/\S+/gi, '')
    .replace(/@?[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '')
    .replace(/(?<![\w@])(?:[\w-]+\.)+([a-z]{2,})(\/\S*)?(?![\w-])/gi, dropIfDomain);

const dropMentions = (text: string): string =>
  text.replace(/@(?=[\w-]+\/)/g, '').replace(/@[\w.-]*\w(?:@[\w.-]*\w)?/g, '');

const tidySpaces = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/ (?=[,.;:!?)])/g, '')
    .trim();

/** Model output is untrusted: it derives from release notes anyone may have written. */
export const cleanSummary = (output: string, release: ReleaseIdentity): string => {
  const text = tidySpaces(dropMentions(dropLinks(toHeadline(output, release))));
  return text.replace(/^(["'“«])(.*)["'”»]$/, '$2').trim();
};
