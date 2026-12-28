import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { describe, expect, it } from 'vitest';

const APP = path.join(SOURCE_FOLDER, 'app');

const SETTING =
    /^export (?:async )?(?:const|function) (dynamic|dynamicParams|fetchCache|generateStaticParams|revalidate)\b/gm;

function sourceOf(file: string): string {
    return readFileSync(path.join(APP, file), 'utf8');
}

function settingsOf(files: readonly string[]): string[] {
    return files.flatMap((file) =>
        [...sourceOf(file).matchAll(SETTING)].map(
            ([, name]) => `${file}: ${name}`,
        ),
    );
}

describe('when a page is made', () => {
    it('is at every visit, for the site and the checkout', () => {
        expect(sourceOf('[locale]/(site)/layout.tsx')).toContain(
            'await connection()',
        );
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

    it('is known on the page of the packages before both of its parts ask', () => {
        const [, ...parts] = sourceOf(
            '[locale]/(site)/pakketten/page.tsx',
        ).split(/export (?:default )?async/);
        expect(parts).toHaveLength(2);
        for (const part of parts) {
            const asked = part.indexOf('await connection();');
            expect(asked).toBeGreaterThan(-1);
            expect(part.indexOf('await Promise.all(')).toBeGreaterThan(asked);
        }
    });

    it('is never set by a page itself, because its layout decides', () => {
        const pages = globSync('**/{layout,page}.tsx', { cwd: APP });
        expect(pages).toContain(
            path.join('[locale]', '(site)', 'gerecht', '[dish]', 'page.tsx'),
        );
        expect(settingsOf(pages)).toEqual([]);
    });

    it('is set by three addresses without a page only', () => {
        const routes = globSync('**/{manifest,robots,route,sitemap}.ts', {
            cwd: APP,
        });
        expect(settingsOf(routes).toSorted()).toEqual([
            `${path.join('mail', 'gabarito-latin-ext.woff2', 'route.ts')}: dynamic`,
            `${path.join('mail', 'gabarito-latin.woff2', 'route.ts')}: dynamic`,
            `${path.join('staff', 'start', 'route.ts')}: dynamic`,
        ]);
    });

    it.each(['manifest.ts', 'robots.ts', 'sitemap.ts'])(
        'is at every visit for %s, which Next.js makes at the build otherwise',
        (file) => {
            expect(sourceOf(file)).toContain('await connection()');
        },
    );
});
