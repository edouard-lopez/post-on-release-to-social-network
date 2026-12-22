import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config.ts';
import { DEFAULT_TEMPLATE } from '../src/message.ts';
import { SECRET_INPUTS } from '../src/run.ts';

const action = readFileSync('action.yml', 'utf8');
const section = (name: string) =>
  action.split(new RegExp(`^${name}:\\n`, 'm'))[1]?.split(/^\S/m)[0];
const declaredInputs = [...(section('inputs') ?? '').matchAll(/^ {2}([\w-]+):$/gm)].map(
  ([, name]) => name,
);

describe('action.yml', () => {
  it('declares exactly the inputs the code reads', () => {
    const read = new Set(SECRET_INPUTS);
    parseConfig((name) => {
      read.add(name);
      return name === 'networks' ? 'bluesky' : '';
    });

    expect(declaredInputs.toSorted()).toEqual([...read].toSorted());
  });

  it('has the same default template as the code', () => {
    const indented = DEFAULT_TEMPLATE.replace(/^(?=.)/gm, '      ');

    expect(action).toContain(`default: |-\n${indented}\n`);
  });
});

describe('README.md', () => {
  it('documents every input and output', () => {
    const readme = readFileSync('README.md', 'utf8');
    const outputs = [...(section('outputs') ?? '').matchAll(/^ {2}([\w-]+):$/gm)].map(([, o]) => o);

    for (const name of [...declaredInputs, ...outputs])
      expect(readme).toMatch(new RegExp(`^\\| \`${name}\` +\\|`, 'm'));
  });
});
