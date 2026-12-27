import { cp, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { sentryBunPlugin } from '@sentry/bun/plugin';
import { build, type BunPlugin, Glob } from 'bun';

const IMAGE_CACHE = 'src/server/image-cache.ts';
const PREPARATION = 'scripts/prepare-runtime.ts';
const PACKAGES = 'node_modules/.bun';
const UNUSED_PHOTO_LIBRARY = '@next/safe-image-optimization';

const project = process.cwd();
const workspace = path.resolve(project, '../..');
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
const folder = path.relative(workspace, project);
const site = path.join(staging, folder);

const librariesOnDisk: BunPlugin = {
    name: 'libraries-on-disk',
    setup(builder) {
        builder.onResolve(
            { filter: /^[./].*\.node$/ },
            ({ importer, path: name }) => ({
                external: true,
                path: path
                    .resolve(path.dirname(importer), name)
                    .replace(staging, () => workspace),
            }),
        );
    },
};

async function stage(source: string): Promise<void> {
    const destination = path.join(staging, source);
    await rm(destination, { force: true, recursive: true });
    await cp(path.join(workspace, source), destination, {
        recursive: true,
        verbatimSymlinks: true,
    });
}

function isRead(file: string): boolean {
    return !(
        file.startsWith('.next/node_modules/') ||
        /^\.next\/server\/chunks\/.*\.js$/.test(file) ||
        file.endsWith('.map') ||
        file.endsWith('.nft.json')
    );
}

function filesOf(pattern: string): string[] {
    return [...new Glob(pattern).scanSync({ dot: true })];
}

try {
    await cp(path.join(next, 'standalone'), staging, {
        recursive: true,
        verbatimSymlinks: true,
    });
    const packages = await readdir(path.join(workspace, PACKAGES));
    await Promise.all(
        packages
            .filter((name) => name.startsWith('@sentry+'))
            .map((name) => stage(path.join(PACKAGES, name))),
    );
    await stage(path.join(folder, '.next/static'));
    await stage(path.join(folder, PREPARATION));
    process.chdir(site);
    await writeFile(
        'launch.mjs',
        `import './instrumentation.mjs';\nimport './${PREPARATION}';\nimport './server.js';\n`,
    );
    const { logs } = await build({
        compile: {
            aot: true,
            assets: filesOf('.next/**/*').filter((file) => isRead(file)),
            autoloadDotenv: true,
            outfile: path.join(next, 'site'),
        },
        entrypoints: [
            './launch.mjs',
            `./${IMAGE_CACHE}`,
            ...filesOf('.next/server/**/*.js'),
        ],
        external: [UNUSED_PHOTO_LIBRARY],
        plugins: [instrumentation, initialisation, librariesOnDisk],
        root: site,
        target: 'bun',
    });
    for (const log of logs) {
        console.warn(log);
    }
} finally {
    process.chdir(project);
    await rm(staging, { recursive: true });
}
