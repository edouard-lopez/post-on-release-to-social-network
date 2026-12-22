const TIMEOUT_MS = 30_000;

export interface Release {
  tag: string;
  title: string;
  notes: string;
  url: string;
  draft: boolean;
  prerelease: boolean;
}

interface ApiRelease {
  tag_name: string;
  name?: string | null;
  body?: string | null;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
}

export interface GitHubContext {
  repository: string;
  apiUrl: string;
  token: string;
  event: { release?: ApiRelease };
  fetch: typeof fetch;
}

const fromApi = (release: ApiRelease): Release => ({
  tag: release.tag_name,
  title: release.name ?? '',
  notes: release.body ?? '',
  url: release.html_url,
  draft: release.draft,
  prerelease: release.prerelease,
});

const notFound = (tag: string, repository: string): string =>
  tag
    ? `No published release "${tag}" found in ${repository}`
    : `No stable release found in ${repository}. Set "message" to post without a release`;

const fetchRelease = async (tag: string, github: GitHubContext): Promise<Release> => {
  const path = tag ? `tags/${encodeURIComponent(tag)}` : 'latest';
  const response = await github.fetch(
    `${github.apiUrl}/repos/${github.repository}/releases/${path}`,
    {
      headers: {
        accept: 'application/vnd.github+json',
        ...(github.token && { authorization: `Bearer ${github.token}` }),
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (response.status === 404) throw new Error(notFound(tag, github.repository));
  if (!response.ok) throw new Error(`GitHub API answered ${response.status} to the release lookup`);
  return fromApi((await response.json()) as ApiRelease);
};

/** The requested tag, else the release of the event, else the latest stable release. */
export const findRelease = async (tag: string, github: GitHubContext): Promise<Release> =>
  !tag && github.event.release ? fromApi(github.event.release) : fetchRelease(tag, github);

export const skipReason = ({ tag, draft, prerelease }: Release): string | undefined => {
  if (draft) return `${tag} is a draft`;
  if (prerelease) return `${tag} is a pre-release`;
  return undefined;
};
