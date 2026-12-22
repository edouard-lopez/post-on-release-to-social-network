import { describe, expect, it, vi } from 'vitest';
import { askCopilot } from '../src/llm/copilot.ts';
import type { RunIsolated } from '../src/process.ts';

const prompt = { instructions: 'Summarise', notes: 'Notes' };
const settings = { apiKey: 'copilot-token', model: '', baseUrl: '' };
const runner = {
  PATH: '/usr/bin',
  HTTPS_PROXY: 'http://proxy.example',
  GITHUB_TOKEN: 'gh-token',
  'INPUT_BLUESKY-PASSWORD': 'app-password',
  'INPUT_MASTODON-ACCESS-TOKEN': 'token',
};

const setup = () => vi.fn<RunIsolated>(async () => 'Faster prompt\n');

describe('askCopilot', () => {
  it('runs a pinned version and returns its answer', async () => {
    const run = setup();

    expect(await askCopilot(prompt, settings, runner, run)).toBe('Faster prompt\n');

    const [command, args] = run.mock.calls[0] ?? [];
    expect(command).toBe('npx');
    expect(args?.slice(0, 2)).toEqual(['--yes', '@github/copilot@1.0.129']);
    expect(args).toContain('--prompt=Summarise\n\nNotes');
  });

  it('gives the model no tool', async () => {
    const run = setup();
    await askCopilot(prompt, settings, runner, run);

    const args = run.mock.calls[0]?.[1];
    // The "=" matters: a bare --available-tools leaves every tool enabled.
    expect(args).toContain('--available-tools=');
    expect(args).toContain('--disable-builtin-mcps');
    expect(args).toContain('--no-custom-instructions');
    expect(args?.join(' ')).not.toContain('--allow');
  });

  it('passes its own token and no other secret', async () => {
    const run = setup();
    await askCopilot(prompt, settings, runner, run);

    expect(run.mock.calls[0]?.[2]).toEqual({
      PATH: '/usr/bin',
      HTTPS_PROXY: 'http://proxy.example',
      COPILOT_GITHUB_TOKEN: 'copilot-token',
      COPILOT_ALLOW_PROCESS_SPAWN: '0',
      npm_config_ignore_scripts: 'true',
    });
  });

  it('selects a model only when asked to', async () => {
    const run = setup();
    await askCopilot(prompt, settings, runner, run);
    await askCopilot(prompt, { ...settings, model: 'some-model' }, runner, run);

    expect(run.mock.calls[0]?.[1].join(' ')).not.toContain('--model');
    expect(run.mock.calls[1]?.[1]).toContain('--model=some-model');
  });

  it('needs a token', async () => {
    const run = setup();

    await expect(askCopilot(prompt, { ...settings, apiKey: '' }, runner, run)).rejects.toThrow(
      'Input "llm-api-key" is required with summary-provider: copilot',
    );
    expect(run).not.toHaveBeenCalled();
  });
});
