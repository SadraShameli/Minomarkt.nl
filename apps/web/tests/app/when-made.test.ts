import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { describe, expect, it } from 'vitest';

const APP = path.join(SOURCE_FOLDER, 'app');
const PAGES = '[locale]/(site)';

const OLD_SETTING =
    /^export (?:async )?(?:const|function) (?:dynamic|dynamicParams|fetchCache|revalidate)\b/m;
const HANDLER = /^export (?:async )?function GET\(\)/m;

function sourceOf(file: string): string {
    return readFileSync(path.join(APP, file), 'utf8');
}

function isDynamic(folder: string): boolean {
    return path.basename(folder).startsWith('[');
}

describe('when a page is made', () => {
    it.each([
        '[locale]/(site)/layout.tsx',
        '[locale]/(checkout)/layout.tsx',
        '(preview)/voorbeeld/[locale]/layout.tsx',
        'menu-scherm/[locale]/layout.tsx',
    ])('is after the build, below %s', (file) => {
        const source = sourceOf(file);
        expect(source).toContain('{ buildOnlyLocale as generateStaticParams }');
        expect(source).toContain('instant = false;');
    });

    it.each([
        'allergeen/[term]',
        'categorie/[...category]',
        'dieet/[term]',
        'gerecht/[dish]',
        'ingredient/[term]',
        'kenmerk/[tag]',
        'kennisbank/[article]',
        'pakketten/[package]',
        '[...path]',
        '~articles/[...path]',
        '~board/[...path]',
        '~list/[question]/pakketten',
        '~list/[question]/zoeken',
        '~list/[question]/~articles/[...path]',
        '~list/[question]/~order/[...path]',
        '~list/[question]/~place/[...path]',
        '~order/[...path]',
        '~visit/[...path]',
    ])('is once for each address of %s', (folder) => {
        const source = sourceOf(`${PAGES}/${folder}/page.tsx`);
        expect(source).toContain('function generateStaticParams()');
        expect(source).toContain('BUILD_ONLY');
    });

    it('is remembered by the browser for the pages that are kept, and no others', () => {
        const pages = globSync('**/page.tsx', { cwd: APP }).filter((file) =>
            sourceOf(file).includes("export const prefetch = 'partial';"),
        );
        expect(pages.toSorted()).toEqual(
            [
                '[...path]',
                'aanbiedingen',
                'allergeen/[term]',
                'categorie/[...category]',
                'dieet/[term]',
                'gerecht/[dish]',
                'ingredient/[term]',
                'kenmerk/[tag]',
                'kennisbank/[article]',
                '',
                'pakketten',
                'pakketten/[package]',
                'zoeken',
                '~articles/[...path]',
                '~board/[...path]',
                '~order/[...path]',
            ]
                .map((folder) => path.join(PAGES, folder, 'page.tsx'))
                .toSorted(),
        );
    });

    it('is at every visit for the checkout, which has its own nonce', () => {
        expect(sourceOf('[locale]/(checkout)/layout.tsx')).toContain(
            'await headers()',
        );
    });

    it.each([
        [
            '[locale]/(checkout)/afrekenen/page.tsx',
            'searchParams',
            'describeContentPage(',
        ],
        [
            '[locale]/(site)/account/(overview)/page.tsx',
            'searchParams',
            'readPage(',
        ],
        [
            '[locale]/(site)/voorraadmelding/page.tsx',
            'searchParams',
            'readSettings(',
        ],
    ])('is known in %s before it asks for data', (file, question, reading) => {
        const parts = sourceOf(file)
            .split(/export (?:default )?async/)
            .slice(1)
            .filter((part) => part.includes(reading));
        expect(parts).toHaveLength(1);
        for (const part of parts) {
            const asked = part.indexOf(`await ${question};`);
            expect(asked).toBeGreaterThan(-1);
            expect(part.indexOf(reading)).toBeGreaterThan(asked);
        }
    });

    it('is never set with the settings that Cache Components refuses', () => {
        const files = globSync('**/*.{ts,tsx}', { cwd: APP });
        expect(files).toContain(path.join('feed', 'route.ts'));
        expect(
            files.filter((file) => OLD_SETTING.test(sourceOf(file))),
        ).toEqual([]);
    });

    it('is at a visit for every answer that does not read its question', () => {
        const files = globSync('**/route.ts', { cwd: APP }).filter((file) =>
            HANDLER.test(sourceOf(file)),
        );
        const madeAhead = files.filter(
            (file) =>
                !/await connection\(\)|answerWithLetters|~\/server\/shop/.test(
                    sourceOf(file),
                ),
        );
        expect(files).toContain(path.join('feed', 'route.ts'));
        expect(madeAhead).toEqual([]);
    });

    it.each(['manifest.ts', 'robots.ts', 'sitemap.ts'])(
        'is at every visit for %s, which Next.js makes at the build otherwise',
        (file) => {
            expect(sourceOf(file)).toContain('await connection()');
        },
    );
});

it('uses no date function of a library that asks the clock itself', () => {
    const files = globSync('**/*.{ts,tsx}', { cwd: SOURCE_FOLDER });
    expect(files.length).toBeGreaterThan(100);
    expect(
        files.filter((file) =>
            /@date-fns\/tz|\bmomentOf\b|\buseNow\b|\bgetNow\b/.test(
                readFileSync(path.join(SOURCE_FOLDER, file), 'utf8'),
            ),
        ),
    ).toEqual([]);
});

it('empties a left page in every folder with pages that follow each other', () => {
    const folders = globSync('[[]locale[]]/**/[[]*', { cwd: APP })
        .filter(isDynamic)
        .map((folder) => path.dirname(folder));
    const parents = new Set([
        ...folders,
        path.join('[locale]', '(site)'),
        path.join('[locale]', '(site)', 'account'),
        path.join('[locale]', '(checkout)'),
        path.join('[locale]', '(checkout)', 'afrekenen'),
    ]);
    expect(parents.size).toBeGreaterThan(10);
    expect(
        [...parents].filter(
            (folder) => !existsSync(path.join(APP, folder, 'template.tsx')),
        ),
    ).toEqual([]);
});
