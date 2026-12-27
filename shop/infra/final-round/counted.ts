import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';

import { z } from 'zod';

import { BROWSER_TESTS, SHOP_FOLDER } from './missing.ts';

export const Counter = {
    Playwright: 'playwright',
    Vitest: 'vitest',
} as const;

export type Counter = (typeof Counter)[keyof typeof Counter];

export type RanPerFile = Readonly<Record<string, number>>;

const PlaywrightSuite = z.object({
    file: z.string(),
    specs: z.array(
        z.object({
            tests: z.array(z.object({ status: z.string() })),
        }),
    ),
    get suites() {
        return z.array(PlaywrightSuite).optional();
    },
});

type PlaywrightSuite = z.infer<typeof PlaywrightSuite>;

const PlaywrightReport = z.object({ suites: z.array(PlaywrightSuite) });

const VitestReport = z.object({
    testResults: z.array(
        z.object({
            assertionResults: z.array(z.object({ status: z.string() })),
            name: z.string(),
        }),
    ),
});

const VITEST_RAN: readonly string[] = ['failed', 'passed'];

function ranIn({ specs, suites = [] }: PlaywrightSuite): number {
    const own = specs
        .flatMap(({ tests }) => tests)
        .filter(({ status }) => status !== 'skipped').length;
    return suites.reduce((sum, suite) => sum + ranIn(suite), own);
}

function addUp(files: readonly (readonly [string, number])[]): RanPerFile {
    const ran = new Map<string, number>();
    for (const [file, number] of files) {
        ran.set(file, (ran.get(file) ?? 0) + number);
    }
    return Object.fromEntries(ran);
}

export function countRan(counter: Counter, report: unknown): RanPerFile {
    if (counter === Counter.Playwright) {
        return addUp(
            PlaywrightReport.parse(report).suites.map((suite) => [
                `${BROWSER_TESTS}/${suite.file}`,
                ranIn(suite),
            ]),
        );
    }
    return addUp(
        VitestReport.parse(report).testResults.map(
            ({ assertionResults, name }) => [
                isAbsolute(name) ? relative(SHOP_FOLDER, name) : name,
                assertionResults.filter(({ status }) =>
                    VITEST_RAN.includes(status),
                ).length,
            ],
        ),
    );
}

export function readRan(counter: Counter, file: string): RanPerFile {
    return existsSync(file)
        ? countRan(counter, JSON.parse(readFileSync(file, 'utf8')))
        : {};
}

export function totalOf(ran: RanPerFile): number {
    return Object.values(ran).reduce((sum, number) => sum + number, 0);
}

export function findSilent(
    counted: readonly RanPerFile[],
): readonly string[] {
    const everything = addUp(counted.flatMap((ran) => Object.entries(ran)));
    return Object.entries(everything)
        .filter(([, number]) => number === 0)
        .map(([file]) => file)
        .toSorted();
}
