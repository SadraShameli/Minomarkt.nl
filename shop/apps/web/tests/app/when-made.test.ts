import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const APP = join(import.meta.dirname, '../../src/app');

const SETTING =
    /^export (?:async )?(?:const|function) (dynamic|dynamicParams|fetchCache|generateStaticParams|revalidate)\b/gm;

function sourceOf(file: string): string {
    return readFileSync(join(APP, file), 'utf8');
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
        expect(sourceOf('(site)/layout.tsx')).toContain('await connection()');
        expect(sourceOf('(checkout)/layout.tsx')).toContain('await headers()');
    });

    it('is never set by a page itself, because its layout decides', () => {
        const pages = globSync('**/{layout,page}.tsx', { cwd: APP });
        expect(pages).toContain(
            join('(site)', 'product', '[dish]', 'page.tsx'),
        );
        expect(settingsOf(pages)).toEqual([]);
    });

    it('is set by two addresses without a page only', () => {
        const routes = globSync('**/{robots,route,sitemap}.ts', { cwd: APP });
        expect(settingsOf(routes).toSorted()).toEqual([
            `${join('mail', 'gabarito-latin.woff2', 'route.ts')}: dynamic`,
            `${join('staff', 'start', 'route.ts')}: dynamic`,
        ]);
    });

    it.each(['robots.ts', 'sitemap.ts'])(
        'is at every visit for %s, which Next.js makes at the build otherwise',
        (file) => {
            expect(sourceOf(file)).toContain('await connection()');
        },
    );
});
