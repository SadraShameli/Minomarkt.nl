import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { LinkKind } from '~/content/fields/link';
import { ShopItemKind } from '~/content/fields/shop-items';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { environment } from '~/environment';
import { routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';
import { readArticles } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { readPages } from '~/server/content/pages';
import { readRedirects, type RedirectGoal } from '~/server/content/redirects';
import { readMenu, readSettings } from '~/server/shop';

import type { StoredAddressBook } from './address-book';

const TOPICS = 'topics';

interface Placed {
    readonly address: string;
    readonly id: string;
}

type Places = Readonly<Record<ShopItemKind, readonly Placed[]>>;

function placesOf({ categories, dishes, packages, terms }: Menu): Places {
    return {
        [ShopItemKind.Category]: categories.map(({ address, id }) => ({
            address: addressOf(LinkKind.Category, address),
            id,
        })),
        [ShopItemKind.ChoiceGroup]: [],
        [ShopItemKind.Dish]: dishes.map(({ address, id }) => ({
            address: addressOf(LinkKind.Dish, address),
            id,
        })),
        [ShopItemKind.Package]: packages.map(({ address, id }) => ({
            address: addressOf(LinkKind.Package, address),
            id,
        })),
        [ShopItemKind.Tag]: dishes
            .flatMap(({ tags }) => tags)
            .map(({ address, id }) => ({
                address: addressOf(ShopItemKind.Tag, address),
                id,
            })),
        [ShopItemKind.Term]: terms.map(({ address, id, kind }) => ({
            address: routes[kind](address),
            id,
        })),
    };
}

function withoutOwnSite(address: string): string {
    const target = URL.parse(address, environment.SITE_ADDRESS);
    return target?.origin === new URL(environment.SITE_ADDRESS).origin
        ? `${target.pathname}${target.search}${target.hash}`
        : address;
}

function addressOfGoal(
    goal: RedirectGoal,
    places: Places,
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
                ? `${articlesPage}?${new URLSearchParams({ _kb_category: address }).toString()}`
                : address;
        }
        case 'shop': {
            return (
                places[goal.kind].find(({ id }) => id === goal.id)?.address ??
                null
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
    const articlesPage = links.articles?.address ?? USUAL_ADDRESSES.articles;
    const welcomeAddress = links.welcome?.address;
    const live = new Set([
        routes.packages,
        ...pages.map(({ address }) => address),
        ...articles.map(({ address }) => address),
        ...Object.values(places)
            .flat()
            .map(({ address }) => address),
    ]);
    return {
        live: [...live],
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
