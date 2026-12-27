import { globSync } from 'node:fs';
import path from 'node:path';

import { PAGE_KINDS } from '@minomarkt/web/scripts/page-kinds';
import { limitsFrom, weightProblems } from '@minomarkt/web/scripts/page-weight';
import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { expect, it } from 'vitest';

const APP = path.join(SOURCE_FOLDER, 'app');
const GROUP = /\/\([^)]+\)/g;
const OWN_PAGE_OF_NEXT = '/_not-found';

const DISH = { name: 'dish', routes: ['/dish', '/dish/large'] } as const;
const LIMITS = { dish: 500 };

it('lets a page pass that is not over its limit', () => {
    expect(
        weightProblems([DISH], LIMITS, [
            { kilobytes: 500, route: '/dish' },
            { kilobytes: 1, route: '/dish/large' },
        ]),
    ).toEqual([]);
});

it('names a page that is too heavy, of no kind, or no longer there', () => {
    expect(
        weightProblems(
            [DISH, { name: 'old', routes: ['/old'] }],
            LIMITS,
            [
                { kilobytes: 500.1, route: '/dish' },
                { kilobytes: 1, route: '/dish/large' },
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
        weightProblems([{ name: 'dish', routes: ['/dish'] }], {}, [
            { kilobytes: 480, route: '/dish' },
        ]),
    ).toEqual(['/dish loads 480.0 kB, and the kind "dish" has no limit yet']);
});

it('sets a limit a little above the heaviest page of a kind', () => {
    expect(
        limitsFrom(
            [DISH],
            [
                { kilobytes: 100, route: '/dish' },
                { kilobytes: 200, route: '/dish/large' },
                { kilobytes: 900, route: '/other' },
            ],
        ),
    ).toEqual({ dish: 208 });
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
