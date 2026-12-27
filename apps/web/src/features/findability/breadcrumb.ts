import type { Category } from '@minomarkt/shared/shapes/catalogue';
import type { BreadcrumbList } from 'schema-dts';

import { LinkKind } from '~/content/fields/link';
import { isPrivateAddress } from '~/features/measuring';
import { routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';

import { fullAddress, type Site } from './structured-data/shop-facts';

export interface Crumb {
    readonly address: string;
    readonly name: string;
}

export interface TrailLink {
    readonly address: string | null;
    readonly name: string;
}

export const BreadcrumbKind = {
    Article: 'article',
    Category: 'category',
    CategoryGroup: 'category_group',
    Dish: 'dish',
    Home: 'home',
    Package: 'package',
    Page: 'page',
    Tag: 'tag',
    Term: 'term',
} as const;

export type BreadcrumbKind =
    (typeof BreadcrumbKind)[keyof typeof BreadcrumbKind];

export type BreadcrumbPage =
    | {
          readonly above: readonly Crumb[];
          readonly current: Crumb;
          readonly kind:
              typeof BreadcrumbKind.Category | typeof BreadcrumbKind.Page;
      }
    | {
          readonly articlesPage: Crumb | null;
          readonly current: Crumb;
          readonly kind: typeof BreadcrumbKind.Article;
      }
    | {
          readonly current: Crumb;
          readonly firstCategory: Crumb | null;
          readonly kind: typeof BreadcrumbKind.Dish;
      }
    | {
          readonly current: Crumb;
          readonly kind: typeof BreadcrumbKind.Package;
          readonly packagesPage: Crumb;
      }
    | {
          readonly current: Crumb;
          readonly kind: typeof BreadcrumbKind.Tag | typeof BreadcrumbKind.Term;
      }
    | {
          readonly kind:
              typeof BreadcrumbKind.CategoryGroup | typeof BreadcrumbKind.Home;
      };

export interface Breadcrumb {
    readonly crumbs: readonly Crumb[];
    readonly links: readonly TrailLink[];
}

export interface TrailStart {
    readonly homeName: string;
    readonly orderPage: Crumb;
}

type PlacedCategory = Pick<Category, 'address' | 'id' | 'name' | 'parentId'>;

export function categoriesAbove(
    { id, parentId }: Pick<Category, 'id' | 'parentId'>,
    categories: readonly PlacedCategory[],
): readonly Crumb[] {
    const above: Crumb[] = [];
    const passed = new Set([id]);
    let nextId = parentId;
    while (nextId !== null && !passed.has(nextId)) {
        passed.add(nextId);
        const wantedId = nextId;
        const parent = categories.find((one) => one.id === wantedId);
        if (parent === undefined) {
            break;
        }
        above.unshift({
            address: addressOf(LinkKind.Category, parent.address),
            name: parent.name,
        });
        nextId = parent.parentId;
    }
    return above;
}

function crumbsOf(
    page: BreadcrumbPage,
    { homeName, orderPage }: TrailStart,
): readonly Crumb[] {
    const home = { address: routes.home, name: homeName };
    switch (page.kind) {
        case BreadcrumbKind.Home: {
            return [];
        }
        case BreadcrumbKind.CategoryGroup: {
            return [home, orderPage];
        }
        case BreadcrumbKind.Page: {
            return [home, ...page.above, page.current];
        }
        case BreadcrumbKind.Category: {
            return [home, orderPage, ...page.above, page.current];
        }
        case BreadcrumbKind.Tag:
        case BreadcrumbKind.Term: {
            return [home, orderPage, page.current];
        }
        case BreadcrumbKind.Dish: {
            return [
                home,
                orderPage,
                ...(page.firstCategory === null ? [] : [page.firstCategory]),
                page.current,
            ];
        }
        case BreadcrumbKind.Package: {
            return [home, page.packagesPage, page.current];
        }
        case BreadcrumbKind.Article: {
            return [
                home,
                ...(page.articlesPage === null ? [] : [page.articlesPage]),
                page.current,
            ];
        }
    }
}

function linksOf(
    kind: BreadcrumbKind,
    crumbs: readonly Crumb[],
): readonly TrailLink[] {
    if (kind === BreadcrumbKind.CategoryGroup) {
        return crumbs;
    }
    const current = crumbs.at(-1);
    const before = crumbs.slice(0, -1);
    if (current === undefined || before.length > 1) {
        return before;
    }
    return [...before, { address: null, name: current.name }];
}

export function breadcrumbOf(
    page: BreadcrumbPage,
    start: TrailStart,
): Breadcrumb {
    const crumbs = crumbsOf(page, start);
    return { crumbs, links: linksOf(page.kind, crumbs) };
}

export function breadcrumbNode(
    { crumbs }: Breadcrumb,
    site: Site,
): BreadcrumbList | null {
    const current = crumbs.at(-1);
    if (
        current === undefined ||
        crumbs.some(({ address }) => isPrivateAddress(address))
    ) {
        return null;
    }
    return {
        '@id': `${fullAddress(current.address, site)}#breadcrumb`,
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(({ address, name }, index) => ({
            '@type': 'ListItem',
            item: fullAddress(address, site),
            name,
            position: index + 1,
        })),
    };
}
