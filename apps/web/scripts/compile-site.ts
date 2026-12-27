import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { sentryBunPlugin } from '@sentry/bun/plugin';
import { build, type BunPlugin, Glob } from 'bun';

const STANDALONE = '.next/standalone/apps/web';
const IMAGE_CACHE = 'src/server/image-cache.ts';

const project = process.cwd();
const next = path.join(project, '.next');
const instrumentation: unknown = sentryBunPlugin({
    release: { create: false, finalize: false },
    sourcemaps: { injectDebugIds: false, upload: false },
    telemetry: false,
});

function isPlugin(value: unknown): value is BunPlugin {
    return (
        typeof value === 'object' &&
        value !== null &&
        'setup' in value &&
        typeof value.setup === 'function' &&
        'name' in value &&
        typeof value.name === 'string'
    );
}

if (!isPlugin(instrumentation)) {
    throw new TypeError('The Sentry plugin for Bun has another shape');
}

const initialisation: BunPlugin = {
    name: 'sentry-aot-entry',
    async setup(builder) {
        const { banner } = builder.config;
        if (!banner) {
            throw new Error('The Sentry plugin for Bun gave no start code');
        }
        builder.config.banner = '';
        await writeFile('instrumentation.mjs', banner);
    },
};

const staging = await mkdtemp(path.join(next, 'aot-'));

async function stage(source: string, destination = source): Promise<void> {
    await cp(path.join(project, source), path.join(staging, destination), {
        recursive: true,
        verbatimSymlinks: true,
    });
}

async function linkPackages(folder: string): Promise<void> {
    const link = path.join(staging, folder);
    await rm(link, { force: true, recursive: true });
    await symlink(path.join(project, folder), link, 'junction');
}

try {
    await stage(`${STANDALONE}/server.js`, 'server.js');
    await stage(`${STANDALONE}/.next`, '.next');
    await stage('.next/static');
    await stage(IMAGE_CACHE);
    await linkPackages('node_modules');
    await linkPackages('.next/node_modules');
    await writeFile(
        path.join(staging, 'launch.mjs'),
        "import './instrumentation.mjs';\nimport './server.js';\n",
    );
    process.chdir(staging);
    const chunks = new Glob('.next/server/**/*.js');
    const { logs } = await build({
        compile: {
            aot: true,
            assets: ['.next'],
            autoloadDotenv: true,
            outfile: path.join(next, 'site'),
        },
        entrypoints: [
            './launch.mjs',
            `./${IMAGE_CACHE}`,
            ...chunks.scanSync({ dot: true }),
        ],
        plugins: [instrumentation, initialisation],
        root: staging,
        target: 'bun',
    });
    for (const log of logs) {
        console.warn(log);
    }
} finally {
    process.chdir(project);
    await rm(staging, { recursive: true });
}
