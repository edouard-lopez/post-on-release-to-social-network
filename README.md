# Post on release to social network

GitHub Action that announces a release on Bluesky and Mastodon.

- Posts a short text: the release title, or a summary of the notes written by an LLM of your choice.
- Announces stable releases only. Drafts and pre-releases are skipped.
- Never blocks a release: errors become annotations, unless you set `fail-on-error`.

```text
🚀 my-project v1.2.0

The prompt renders twice as fast.

https://github.com/me/my-project/releases/tag/v1.2.0
#fish #shell
```

## Quick start

1. [Create the tokens](#create-the-tokens) and store them as repository secrets.
2. Add `.github/workflows/announce.yml`:

```yaml
name: Announce release

on:
  release:
    types: [published]

permissions:
  contents: read

jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: edouard-lopez/post-on-release-to-social-network@v1
        with:
          bluesky-identifier: ${{ vars.BLUESKY_IDENTIFIER }}
          bluesky-password: ${{ secrets.BLUESKY_PASSWORD }}
          mastodon-host: ${{ vars.MASTODON_HOST }}
          mastodon-access-token: ${{ secrets.MASTODON_ACCESS_TOKEN }}
          hashtags: fish, shell
```

Add `dry-run: true` to see the posts in the log without publishing them. It needs no credentials.

## Other ways to run it

### Inside a release workflow

A release created with `GITHUB_TOKEN`, as GoReleaser usually does, does not trigger `on: release`.
Add a job under `jobs:`, after the one that publishes (`release` here):

```yaml
announce:
  needs: release
  runs-on: ubuntu-latest
  permissions:
    contents: read
  steps:
    - uses: edouard-lopez/post-on-release-to-social-network@v1
      with:
        release-tag: ${{ github.ref_name }}
        bluesky-identifier: ${{ vars.BLUESKY_IDENTIFIER }}
        bluesky-password: ${{ secrets.BLUESKY_PASSWORD }}
        mastodon-host: ${{ vars.MASTODON_HOST }}
        mastodon-access-token: ${{ secrets.MASTODON_ACCESS_TOKEN }}
```

### By hand, for a project without releases

With `message`, the exact text is posted: no release is looked up and no LLM is called.

```yaml
name: Post

on:
  workflow_dispatch:
    inputs:
      message:
        description: Text to post
        required: true
      networks:
        description: Networks to post to
        default: bluesky,mastodon
      dry-run:
        description: Only print the posts
        type: boolean
        default: true

permissions: {}

jobs:
  post:
    runs-on: ubuntu-latest
    steps:
      - uses: edouard-lopez/post-on-release-to-social-network@v1
        with:
          message: ${{ inputs.message }}
          networks: ${{ inputs.networks }}
          dry-run: ${{ inputs.dry-run }}
          bluesky-identifier: ${{ vars.BLUESKY_IDENTIFIER }}
          bluesky-password: ${{ secrets.BLUESKY_PASSWORD }}
          mastodon-host: ${{ vars.MASTODON_HOST }}
          mastodon-access-token: ${{ secrets.MASTODON_ACCESS_TOKEN }}
```

## Retrying

> [!WARNING]
> Running the action again posts again: it does not know what is already online.

When one network failed, retry with `networks` set to that one only, for example `networks: mastodon`.
The `failed` output has the right value. After a timeout, check the account first: the post may be online.

## Inputs

All are optional, except the credentials of the networks you post to.

| Input                   | Default                                          | Description                                                                   |
| ----------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `networks`              | `bluesky,mastodon`                               | Networks to post to                                                           |
| `bluesky-host`          | `bsky.social`                                    | Server (PDS) of the account                                                   |
| `bluesky-identifier`    |                                                  | Handle, such as `project.bsky.social`                                         |
| `bluesky-password`      |                                                  | App password                                                                  |
| `mastodon-host`         |                                                  | Instance, such as `mastodon.example`                                          |
| `mastodon-access-token` |                                                  | Token with the `write:statuses` scope                                         |
| `release-tag`           | release of the event, else the latest stable one | Release to announce                                                           |
| `github-token`          | `${{ github.token }}`                            | Reads the release. Needs `contents: read`                                     |
| `message`               |                                                  | Exact text to post                                                            |
| `template`              | as in the example above                          | Text with `{project}`, `{tag}`, `{title}`, `{summary}`, `{url}`, `{hashtags}` |
| `project-name`          | repository name                                  | Value of `{project}`                                                          |
| `hashtags`              |                                                  | Separated by commas or spaces, `#` optional                                   |
| `summary-provider`      | `none`                                           | `none`, `copilot` or `openai-compatible`                                      |
| `llm-api-key`           |                                                  | Token for the provider                                                        |
| `llm-model`             |                                                  | Required for `openai-compatible`, optional for `copilot`                      |
| `llm-base-url`          |                                                  | Required for `openai-compatible`, such as `https://llm.example/v1`            |
| `release-notes`         | notes of the release                             | Notes to summarise instead, to test the summary                               |
| `dry-run`               | `false`                                          | Print the posts, publish nothing                                              |
| `fail-on-error`         | `false`                                          | Fail the step when something goes wrong                                       |

A post is limited to 300 characters on Bluesky and 500 on Mastodon. The summary is shortened first,
then the title. The URL and hashtags are never cut. A `message` that is too long is an error.

## Outputs

| Output         | Description                                                         |
| -------------- | ------------------------------------------------------------------- |
| `message`      | Text of the post (the first one, when networks got different texts) |
| `posted`       | Networks that were posted to, comma-separated                       |
| `failed`       | Networks that failed, comma-separated                               |
| `bluesky-url`  | URL of the Bluesky post                                             |
| `mastodon-url` | URL of the Mastodon post                                            |

## Summary by an LLM

When the LLM fails, is too slow or answers nothing, the release title is used instead.

With GitHub Copilot, on a Linux or macOS runner with Node.js (the CLI is downloaded, about 250 MB):

```yaml
summary-provider: copilot
llm-api-key: ${{ secrets.COPILOT_TOKEN }}
```

With any API compatible with OpenAI's chat completions:

```yaml
summary-provider: openai-compatible
llm-base-url: https://generativelanguage.googleapis.com/v1beta/openai
llm-model: ${{ vars.LLM_MODEL }}
llm-api-key: ${{ secrets.LLM_API_KEY }}
```

Anyone whose text ends up in your release notes can try to influence the summary. The model gets the
notes as data, has no tools, and links and mentions are removed from its answer. It can still be
wrong: use `dry-run` to judge it.

## Create the tokens

- **Bluesky**: [Settings → App passwords](https://bsky.app/settings/app-passwords) → _Add App
  Password_. Do not use the password of the account.
- **Mastodon**: on your instance, _Preferences → Development → New application_, with only the
  `write:statuses` scope. Open the application to copy _Your access token_.
- **Copilot**: create a [fine-grained personal access
token](https://github.com/settings/personal-access-tokens/new) with the _Copilot Requests_
  permission. It uses the Copilot plan of its owner.

Store them in _Settings → Secrets and variables → Actions_ of your repository: tokens as secrets,
handle and host as variables.

## Development

```sh
npm ci
npm test
npm run lint
npm run typecheck
npm run build # commit dist with your change
```

Bundled dependencies and their licenses are listed in [dist/licenses.txt](dist/licenses.txt).
