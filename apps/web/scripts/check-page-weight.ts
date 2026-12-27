import { gzipSync } from 'bun';
import * as z from 'zod';

import { PAGE_KINDS } from './page-kinds';
import { limitsFrom, weightProblems } from './page-weight';

const BUILD = '.next/diagnostics/route-bundle-stats.json';
const LIMITS = 'scripts/weight-limits.json';
const BYTES_IN_KILOBYTE = 1000;

const Build = z.array(
    z.object({ firstLoadChunkPaths: z.array(z.string()), route: z.string() }),
);
const Limits = z.record(z.string(), z.number());

const build = Build.parse(await Bun.file(BUILD).json());
const files = new Set(
    build.flatMap(({ firstLoadChunkPaths }) => firstLoadChunkPaths),
);
const weights = new Map(
    await Promise.all(
        [...files].map(
            async (file) =>
                [
                    file,
                    gzipSync(await Bun.file(file).bytes()).length,
                ] as const,
        ),
    ),
);
const weighed = build.map(({ firstLoadChunkPaths, route }) => ({
    kilobytes:
        firstLoadChunkPaths.reduce(
            (sum, file) => sum + (weights.get(file) ?? 0),
            0,
        ) / BYTES_IN_KILOBYTE,
    route,
}));

if (process.argv.includes('--save')) {
    const limits = limitsFrom(PAGE_KINDS, weighed);
    await Bun.write(LIMITS, `${JSON.stringify(limits, null, 4)}\n`);
}

const limits = Limits.parse(await Bun.file(LIMITS).json());
const problems = weightProblems(PAGE_KINDS, limits, weighed);

if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
} else {
    console.info(`${weighed.length} pages are within their limit`);
}
