import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { runIsolated } from '../src/process.ts';

const runNode = (script: string, env = {}, timeoutMs = 10_000) =>
  runIsolated(process.execPath, ['-e', script], env, timeoutMs);

const leftovers = () => readdirSync(tmpdir()).filter((name) => name.startsWith('release-post-'));

describe('runIsolated', () => {
  it('returns the standard output', async () => {
    expect(await runNode('process.stdout.write("hello")')).toBe('hello');
  });

  it('works in an empty directory, also used as home, and removes it', async () => {
    const script = `console.log(JSON.stringify({
      files: require('fs').readdirSync('.'),
      sameHome: require('fs').realpathSync(process.env.HOME) === process.cwd(),
    }))`;

    expect(JSON.parse(await runNode(script))).toEqual({ files: [], sameHome: true });
    expect(leftovers()).toEqual([]);
  });

  it('does not leak the environment of the action', async () => {
    process.env.SOCIAL_SECRET = 'secret';
    const script = 'console.log(process.env.SOCIAL_SECRET, process.env.GIVEN)';

    expect(await runNode(script, { GIVEN: 'yes' })).toBe('undefined yes\n');
    delete process.env.SOCIAL_SECRET;
  });

  it('reports a failure with the end of the error output', async () => {
    await expect(runNode('console.error("bad token"); process.exit(3)')).rejects.toThrow(
      'exited with code 3: bad token',
    );
  });

  it('reports a command that does not exist', async () => {
    await expect(runIsolated('no-such-command', [], {}, 1_000)).rejects.toThrow('ENOENT');
  });

  it('stops the command and its children after the timeout', async () => {
    const script = `require('child_process').spawn(process.execPath,
      ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'inherit' })`;
    const start = Date.now();

    await expect(runNode(script, {}, 300)).rejects.toThrow('timed out after 0.3 s');
    expect(Date.now() - start).toBeLessThan(5_000);
  });
});
