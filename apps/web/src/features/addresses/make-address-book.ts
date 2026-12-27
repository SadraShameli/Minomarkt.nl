import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { environment } from '~/environment';
import type { LocalPaths } from '~/lib/page-paths';
import { Parameter } from '~/lib/parameters';
import { routes } from '~/lib/routes';
import { readArticles } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { readPages } from '~/server/content/pages';
import { readRedirects, type RedirectGoal } from '~/server/content/redirects';
import { readMenu, readSettings } from '~/server/shop';

import type { StoredAddressBook } from './address-book';
import { type MenuPlace, placesOf } from './menu-places';

const TOPICS = 'topics';

function withoutOwnSite(address: string): string {
    const target = URL.parse(address, environment.SITE_ADDRESS);
    return target?.origin === new URL(environment.SITE_ADDRESS).origin
        ? `${target.pathname}${target.search}${target.hash}`
        : address;
}

function addressOfGoal(
    goal: RedirectGoal,
    places: readonly MenuPlace[],
    articlesPage: string,
): string | null {
    switch (goal.type) {
        case 'address': {
            return withoutOwnSite(goal.address);
        }
        case 'gone': {
            return null;
        }
        case 'content': {
            const address = goal.record?.address;
            if (!address) {
                return null;
            }
            return goal.collection === TOPICS
                ? `${articlesPage}?${new URLSearchParams({ [Parameter.Topic]: address }).toString()}`
                : address;
        }
        case 'shop': {
            return (
                places.find(
                    ({ id, kind }) => id === goal.id && kind === goal.kind,
                )?.paths.nl ?? null
            );
        }
    }
}

export async function makeAddressBook(): Promise<StoredAddressBook | null> {
    const [menu, settings, links, pages, articles, redirects] =
        await Promise.all([
            readMenu(),
            readSettings(),
            readPageLinks(),
            readPages(),
            readArticles(),
            readRedirects(),
        ]);
    if (isProblem(menu) || isProblem(settings)) {
        return null;
    }
    const places = placesOf(menu);
    const paths = [
        ...[...pages, ...articles].map(
            (page) => page.paths ?? { nl: page.address },
        ),
        ...places.map((place) => place.paths),
    ];
    const articlesPage = links.articles?.address ?? USUAL_ADDRESSES.articles;
    const welcomeAddress = links.welcome?.address;
    const live = new Set([routes.packages, ...paths.map(({ nl }) => nl)]);
    return {
        former: places.flatMap(({ former, paths: { nl } }) =>
            former.map((path): [string, string] => [path, nl]),
        ),
        live: [...live],
        local: paths.flatMap(({ nl, ...others }): [string, LocalPaths][] =>
            Object.keys(others).length === 0 ? [] : [[nl, others]],
        ),
        redirects: redirects
            .filter(({ goal }) => goal.type !== 'gone')
            .map(({ from, goal }) => [
                from,
                addressOfGoal(goal, places, articlesPage),
            ]),
        removed: redirects
            .filter(({ goal }) => goal.type === 'gone')
            .map(({ from }) => from),
        temporary: redirects
            .filter(({ isTemporary }) => isTemporary)
            .map(({ from }) => from),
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
