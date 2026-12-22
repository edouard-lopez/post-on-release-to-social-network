import { stripMarkdown } from './text.ts';

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface ReleaseIdentity {
  tag: string;
  project: string;
}

/** The release title as plain text, without the tag the post already shows. */
export const toHeadline = (title: string, { tag, project }: ReleaseIdentity): string => {
  const version = `v?${escapeRegExp(tag.replace(/^v(?=\d)/i, ''))}`;
  const leadingTag = new RegExp(
    `^(?:${escapeRegExp(project)}\\s+)?[[(]?${version}(?![\\w.+-]*\\w)[\\])]?[\\s:|–—-]*`,
    'i',
  );
  return stripMarkdown(title).replace(/\s+/g, ' ').replace(leadingTag, '').trim();
};
