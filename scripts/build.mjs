import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

/** crosspost finds this package at run time, out of sight of the bundler. Import it instead. */
const inlineTlds = {
  name: 'inline-tlds',
  setup({ onLoad }) {
    onLoad({ filter: /crosspost[\\/]dist[\\/]util[\\/]bluesky-facets\.js$/ }, ({ path }) => {
      const source = readFileSync(path, 'utf8');
      const contents = source
        .replace('import { createRequire } from "node:module";', 'import tlds from "tlds";')
        .replace('const require = createRequire(import.meta.url);', '')
        .replace('const tlds = require("tlds");', '');
      if (/createRequire|require\(/.test(contents)) {
        throw new Error('crosspost loads its domain list differently: update scripts/build.mjs');
      }
      return { contents, loader: 'js' };
    });
  },
};

/** Lets the bundler drop the crosspost networks that this action does not use. */
const dropUnusedNetworks = {
  name: 'drop-unused-networks',
  setup({ onResolve, resolve }) {
    onResolve({ filter: /.*/ }, async ({ path, importer, resolveDir, kind, pluginData }) => {
      if (pluginData?.resolved || !importer.includes('crosspost')) return undefined;
      const result = await resolve(path, {
        importer,
        resolveDir,
        kind,
        pluginData: { resolved: true },
      });
      return { ...result, sideEffects: false };
    });
  },
};

const collectLicenses = (files) => {
  const packages = new Set(
    files.flatMap((file) => file.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0] ?? []),
  );
  return [...packages].sort().map((directory) => {
    const { name, version, license } = JSON.parse(readFileSync(join(directory, 'package.json')));
    const file =
      existsSync(directory) && readdirSync(directory).find((f) => /^licen[cs]e/i.test(f));
    const text = file ? readFileSync(join(directory, file), 'utf8').trim() : '';
    return `${name} ${version} (${license})\n\n${text}\n`;
  });
};

const { metafile } = await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/index.cjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  metafile: true,
  legalComments: 'none',
  logLevel: 'info',
  plugins: [inlineTlds, dropUnusedNetworks],
});

const bundled = Object.values(metafile.outputs).flatMap(({ inputs }) =>
  Object.entries(inputs).flatMap(([file, { bytesInOutput }]) => (bytesInOutput > 0 ? [file] : [])),
);
writeFileSync('dist/licenses.txt', collectLicenses(bundled).join(`\n${'-'.repeat(80)}\n\n`));
