import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { compileProgram } from './program/compile-program';
import { SENTRY_START, sentryPlugins } from './program/sentry-start';

const PACKAGES = 'node_modules/.bun';

const workspace = path.resolve('../..');

async function reportParts() {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
        return {};
    }
    const packages = await readdir(path.join(workspace, PACKAGES));
    return {
        copied: packages
            .filter((name) => name.startsWith('@sentry+'))
            .map((name) => path.join(PACKAGES, name)),
        plugins: sentryPlugins(),
        startsWith: SENTRY_START,
    };
}

await compileProgram({
    ...(await reportParts()),
    entrypoints: ['./src/server/image-cache.ts'],
    external: ['@next/safe-image-optimization'],
    launch: ['scripts/program/prepare-runtime.ts'],
    readsDotenv: true,
    workspace,
});
