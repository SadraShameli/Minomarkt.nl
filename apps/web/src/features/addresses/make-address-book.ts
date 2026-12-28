import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import type { LocalPaths, PagePaths } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readArticles } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { readPages } from '~/server/content/page-list';
import { readMenu, readSettings } from '~/server/shop';

import type { StoredAddressBook } from './address-book';
import { pathsOfMenu } from './menu-places';

function pathsOf(page: {
    readonly address: string;
    readonly paths?: PagePaths;
}): PagePaths {
    return page.paths ?? { nl: page.address };
}

export async function makeAddressBook(): Promise<StoredAddressBook | null> {
    const [menu, settings, links, pages, articles] = await Promise.all([
        readMenu(),
        readSettings(),
        readPageLinks(),
        readPages(),
        readArticles(),
    ]);
    if (isProblem(menu) || isProblem(settings)) {
        return null;
    }
    const paths = [
        ...[...pages, ...articles].map(pathsOf),
        ...pathsOfMenu(menu),
    ];
    const sameWithAnyQuery = [
        ...pages.filter(({ needsPassword }) => !needsPassword),
        ...articles,
    ].filter(({ readsQuery }) => readsQuery === false);
    const welcomeAddress = links.welcome?.address;
    const live = new Set([routes.packages, ...paths.map(({ nl }) => nl)]);
    return {
        live: [...live],
        local: paths.flatMap(({ nl, ...others }): [string, LocalPaths][] =>
            Object.keys(others).length === 0 ? [] : [[nl, others]],
        ),
        welcome:
            settings.welcome.enabled && welcomeAddress
                ? {
                      address: welcomeAddress,
                      days: {
                          cartDays: settings.ordering.cartDays,
                          cartDaysAccount: settings.ordering.cartDaysAccount,
                      },
                  }
                : null,
        withAnyQuery: sameWithAnyQuery.flatMap((page) =>
            Object.values(pathsOf(page)),
        ),
    };
}
