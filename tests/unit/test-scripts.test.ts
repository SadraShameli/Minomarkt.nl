import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import playwrightConfig from '@minomarkt/shop/playwright.config';
import vitestConfig from '@minomarkt/shop/vitest.config';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const SHOP = fileURLToPath(new URL('../../', import.meta.url));
const SCRIPTS = ['test', 'test:integration', 'test:money', 'test:browser'];
const TEST_FILE = /\.(?:spec|test)\.tsx?$/;
const PROJECT = /--project (\S+)/g;
const PART = /\stests\/\S+/g;
const NOT_OURS = /(?:^|\/)(?:node_modules|\.next|\.medusa)\//;

const Package = z.object({ scripts: z.record(z.string(), z.string()) });

const Patterns = z
    .union([z.string().transform((pattern) => [pattern]), z.array(z.string())])
    .optional();

const Vitest = z.object({
    test: z.object({
        projects: z.array(
            z.object({
                test: z.object({
                    include: z.array(z.string()),
                    name: z.string(),
                }),
            }),
        ),
    }),
});

const Playwright = z.object({
    projects: z.array(
        z.object({
            fullyParallel: z.boolean().optional(),
            testIgnore: Patterns,
            testMatch: Patterns,
        }),
    ),
    testIgnore: Patterns,
    testMatch: Patterns,
});

const { projects: unitProjects } = Vitest.parse(vitestConfig).test;
const browser = Playwright.parse(playwrightConfig);

function matches(file: string, patterns: readonly string[] = []): boolean {
    return patterns.some((pattern) => path.matchesGlob(file, pattern));
}

function browserProjectsOf(file: string) {
    return browser.projects.filter(
        ({ testIgnore = browser.testIgnore, testMatch = browser.testMatch }) =>
            matches(file, testMatch) && !matches(file, testIgnore),
    );
}

function timesReached(file: string, command = ''): number {
    if (command.includes('tests/browser-shop.ts')) {
        return file.startsWith('tests/e2e/') &&
            browserProjectsOf(file).length > 0
            ? 1
            : 0;
    }
    const names = new Set(
        [...command.matchAll(PROJECT)].map(([, name]) => name),
    );
    const parts = [...command.matchAll(PART)].map(([part]) => part.trim());
    const isAsked =
        parts.length === 0 || parts.some((part) => file.includes(part));
    return unitProjects.filter(
        ({ test: { include, name } }) =>
            isAsked && names.has(name) && matches(file, include),
    ).length;
}

async function readTestFiles(): Promise<readonly string[]> {
    const folders = await Promise.all(
        ['apps', 'packages', 'tests'].map(async (folder) =>
            (await readdir(path.join(SHOP, folder), { recursive: true })).map(
                (file) => path.join(folder, file),
            ),
        ),
    );
    return folders
        .flat()
        .filter((file) => TEST_FILE.test(file) && !NOT_OURS.test(file));
}

describe('every test file', () => {
    it('runs every suite after the local Mollie preflight', async () => {
        const { scripts } = Package.parse(
            JSON.parse(await readFile(path.join(SHOP, 'package.json'), 'utf8')),
        );
        expect(scripts['check:pr']?.split(' && ')).toEqual([
            'bun --env-file=.env tests/money/test-key.ts',
            'bun --env-file=.env tests/check-shop.ts',
        ]);
        expect(scripts['check:shop']?.split(' && ')).toEqual([
            'bun run check',
            'bun run test',
            'bun run test:provider',
            'bun run --parallel --no-exit-on-error test:backend test:browser',
        ]);
        expect(scripts['test:backend']).toBe(
            'bun run test:integration && bun run test:money',
        );
        expect(scripts['test:provider']).toBe(
            'bun --env-file=.env tests/e2e/build-shop.ts',
        );
        expect(scripts['test:e2e']).toBe(
            'bun run test:provider && bun run test:browser',
        );
    });

    it('is reached by exactly one script, once', async () => {
        const { scripts } = Package.parse(
            JSON.parse(await readFile(path.join(SHOP, 'package.json'), 'utf8')),
        );
        const files = await readTestFiles();
        const wrong = files.filter(
            (file) =>
                SCRIPTS.reduce(
                    (sum, name) => sum + timesReached(file, scripts[name]),
                    0,
                ) !== 1,
        );

        expect(files.length).toBeGreaterThan(0);
        expect(wrong).toEqual([]);
    });

    it('that changes the whole shop runs in no other project', async () => {
        const files = (await readTestFiles()).filter((file) =>
            file.startsWith('tests/e2e/'),
        );
        const [mixed, alone] = [true, false].map((isMixed) =>
            files.filter((file) => {
                const found = browserProjectsOf(file);
                return (
                    found.some(
                        ({ fullyParallel }) => fullyParallel === false,
                    ) && found.length > 1 === isMixed
                );
            }),
        );

        expect(alone?.length).toBeGreaterThan(0);
        expect(mixed).toEqual([]);
    });
});
