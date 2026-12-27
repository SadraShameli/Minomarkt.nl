import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { compileProgram } from './program/compile-program';
import { SENTRY_START, sentryPlugins } from './program/sentry-start';

const PACKAGES = 'node_modules/.bun';

const workspace = path.resolve('../..');
const packages = await readdir(path.join(workspace, PACKAGES));

await compileProgram({
    copied: packages
        .filter((name) => name.startsWith('@sentry+'))
        .map((name) => path.join(PACKAGES, name)),
    entrypoints: ['./src/server/image-cache.ts'],
    external: ['@next/safe-image-optimization'],
    launch: ['scripts/program/prepare-runtime.ts'],
    plugins: sentryPlugins(),
    readsDotenv: true,
    startsWith: SENTRY_START,
    workspace,
});
