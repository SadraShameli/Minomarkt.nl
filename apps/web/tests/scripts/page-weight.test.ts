import { globSync } from 'node:fs';
import path from 'node:path';

import { PAGE_KINDS } from '@minomarkt/web/scripts/page-kinds';
import { weightProblems } from '@minomarkt/web/scripts/page-weight';
import { expect, it } from 'vitest';

const APP = path.join(import.meta.dirname, '../../src/app');
const GROUP = /\/\([^)]+\)/g;
const OWN_PAGE_OF_NEXT = '/_not-found';

const DISH = { limit: 500, name: 'dish', routes: ['/dish'] } as const;

it('lets a page pass that is not over its limit', () => {
    expect(
        weightProblems([DISH], [{ kilobytes: 500, route: '/dish' }]),
    ).toEqual([]);
});

it('names a page that is too heavy, of no kind, or no longer there', () => {
    expect(
        weightProblems(
            [DISH, { limit: 1, name: 'old', routes: ['/old'] }],
            [
                { kilobytes: 500.1, route: '/dish' },
                { kilobytes: 2, route: '/new' },
            ],
        ),
    ).toEqual([
        '/dish loads 500.1 kB, over the 500 kB of the kind "dish"',
        '/new loads 2.0 kB, and is of no kind',
        '/old of the kind "old" is not in the build',
    ]);
});

it('never passes a kind without a limit, and tells its weight', () => {
    expect(
        weightProblems(
            [{ ...DISH, limit: null }],
            [{ kilobytes: 480, route: '/dish' }],
        ),
    ).toEqual(['/dish loads 480.0 kB, and the kind "dish" has no limit yet']);
});

it('knows every page of the site', () => {
    const pages = globSync('**/page.tsx', { cwd: APP }).map((page) =>
        `/${path.dirname(page).split(path.sep).join('/')}`.replaceAll(
            GROUP,
            '',
        ),
    );
    expect(PAGE_KINDS.flatMap(({ routes }) => routes).toSorted()).toEqual(
        [...pages, OWN_PAGE_OF_NEXT].toSorted(),
    );
});
