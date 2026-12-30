import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import type { LocalPaths, PagePaths } from '~/lib/page-paths';
import { routes } from '~/lib/routes';
import { readArticles } from '~/server/content/articles';
import { type PageLinksView, readPageLinks } from '~/server/content/page-links';
import { type PageSummary, readPages } from '~/server/content/page-list';
import { readMenu, readSettings } from '~/server/shop';
import { pickView, ViewName } from '~/views/pick-view';

import type { StoredAddressBook } from './address-book';
import { pathsOfMenu } from './menu-places';
import { PageReads } from './page-reads';

function pathsOf(page: {
    readonly address: string;
    readonly paths?: PagePaths;
}): PagePaths {
    return page.paths ?? { nl: page.address };
}

const READS_OF_SCREEN: Readonly<Record<string, PageReads>> = {
    'menu-board': PageReads.Staff,
    'product-overview': PageReads.Order,
    'welcome-offer': PageReads.Visitor,
};

function readsOf(
    { id, needsPassword, slugs = [] }: PageSummary,
    links: PageLinksView,
): PageReads | null {
    if (needsPassword) {
        return PageReads.Visitor;
    }
    const blocks = slugs.map((blockType) => ({ blockType }));
    const view = pickView({ blocks, id }, links);
    if (view === ViewName.KnowledgeBase) {
        return PageReads.Articles;
    }
    const [reads = null] =
        view === ViewName.Screen
            ? slugs.flatMap((slug) => READS_OF_SCREEN[slug] ?? [])
            : [];
    return reads;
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
    const welcomeAddress = links.welcome?.address;
    const live = new Set([
        routes.offers,
        routes.packages,
        ...paths.map(({ nl }) => nl),
    ]);
    return {
        live: [...live],
        local: paths.flatMap(({ nl, ...others }): [string, LocalPaths][] =>
            Object.keys(others).length === 0 ? [] : [[nl, others]],
        ),
        reads: pages.flatMap((page) => {
            const reads = readsOf(page, links);
            return reads === null
                ? []
                : Object.values(pathsOf(page)).map(
                      (path): [string, PageReads] => [path, reads],
                  );
        }),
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
    };
}
