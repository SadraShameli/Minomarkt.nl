import type { Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import { CategoryPlace } from '@minomarkt/shared/values/catalogue';

import type { MenuSection } from '~/app/(site)/slots';
import type { PageLink } from '~/components/page/arrow-link';
import type { MenuItemView, MenuLinkView } from '~/server/content';

export const PanelLayout = {
    Bundles: 'bundles',
    Dishes: 'dishes',
    Menu: 'menu',
    Shop: 'shop',
} as const;

export type PanelLayout = (typeof PanelLayout)[keyof typeof PanelLayout];

export interface NavigationLink extends PageLink {
    readonly photo: Photo | null;
}

export interface NavigationItem extends PageLink {
    readonly id: string;
    readonly layout: PanelLayout;
    readonly links: readonly NavigationLink[];
    readonly overview: string;
}

export type HeaderMenu = Pick<Menu, 'categories' | 'dishes' | 'packages'>;

export interface NavigationSource {
    readonly items: readonly MenuItemView[];
    readonly menu: HeaderMenu;
    readonly orderPage: string;
    readonly sections: readonly MenuSection[];
}

const OVERVIEW = 'Bekijk alles';
const CATEGORY_PARAMETER = '_product_category';
const SEPARATOR = ',';
const ANY_SITE = 'https://site.example.test';

function pathOf(address: string): string {
    return `${new URL(address, ANY_SITE).pathname.replace(/\/+$/, '')}/`;
}

function byPosition(
    first: { readonly position: number },
    second: { readonly position: number },
): number {
    return first.position - second.position;
}

function lastPartOf(address: string): string {
    return pathOf(address).split('/').filter(Boolean).at(-1) ?? '';
}

function linkFrom(
    { link, photo }: MenuLinkView,
    packages: HeaderMenu['packages'],
): NavigationLink {
    const pictured =
        photo && packages.find((one) => one.photo?.id === photo.id);

    return {
        opensNewTab: link.newTab,
        photo: pictured ? pictured.squarePhoto : photo,
        title: link.text,
        url: link.address,
    };
}

function linkedCategories(links: readonly NavigationLink[]): Set<string> {
    return new Set(
        links.flatMap(({ url }) => {
            const chosen =
                new URL(url, ANY_SITE).searchParams.get(CATEGORY_PARAMETER) ??
                '';
            return [
                pathOf(url),
                ...chosen.split(SEPARATOR).filter(Boolean),
            ];
        }),
    );
}

function unlinkedCategories(
    { categories, dishes }: HeaderMenu,
    links: readonly NavigationLink[],
): NavigationLink[] {
    const linked = linkedCategories(links);
    const listed = dishes
        .filter(({ hiddenFromList }) => !hiddenFromList)
        .toSorted(byPosition);

    return categories
        .filter(
            ({ address, hiddenPlaces }) =>
                !hiddenPlaces.includes(CategoryPlace.Header) &&
                !linked.has(pathOf(address)) &&
                !linked.has(lastPartOf(address)),
        )
        .toSorted(byPosition)
        .flatMap(({ address, id, name }) => {
            const own = listed.filter(({ categoryIds }) =>
                categoryIds.includes(id),
            );
            return own.length === 0
                ? []
                : [
                      {
                          photo:
                              own.find(({ photo }) => photo !== null)?.photo ??
                              null,
                          title: name,
                          url: address,
                      },
                  ];
        });
}

function layoutOf(
    { link, showMenuSections, showPackages }: MenuItemView,
    orderPage: string,
): PanelLayout {
    if (showMenuSections) {
        return PanelLayout.Menu;
    }
    if (showPackages) {
        return PanelLayout.Bundles;
    }
    return pathOf(link.address) === pathOf(orderPage)
        ? PanelLayout.Dishes
        : PanelLayout.Shop;
}

function linksOf(
    item: MenuItemView,
    { menu, orderPage, sections }: NavigationSource,
): NavigationLink[] {
    const linksAt = (atBottom: boolean) =>
        item.children
            .filter((child) => child.atBottom === atBottom)
            .map((child) => linkFrom(child, menu.packages));
    const above = linksAt(false);
    const atBottom = linksAt(true);
    const linked = new Set([...above, ...atBottom].map(({ url }) => pathOf(url)));
    const packages = item.showPackages
        ? menu.packages
              .filter(({ address }) => !linked.has(pathOf(address)))
              .toSorted(byPosition)
              .map(({ address, name, squarePhoto }) => ({
                  photo: squarePhoto,
                  title: name,
                  url: address,
              }))
        : [];
    const categories =
        pathOf(item.link.address) === pathOf(orderPage)
            ? unlinkedCategories(menu, [...above, ...packages, ...atBottom])
            : [];
    const menuSections = item.showMenuSections
        ? sections.map(({ address, name, photo }) => ({
              photo,
              title: name,
              url: address,
          }))
        : [];

    return [...above, ...packages, ...categories, ...menuSections, ...atBottom];
}

export function navigationOf(source: NavigationSource): NavigationItem[] {
    return source.items.map((item, place) => ({
        id: `panel-${place + 1}`,
        layout: layoutOf(item, source.orderPage),
        links: linksOf(item, source),
        opensNewTab: item.link.newTab,
        overview: item.overviewText.trim() || OVERVIEW,
        title: item.link.text,
        url: item.link.address,
    }));
}

export function isCurrent(url: string, pathname: string): boolean {
    const { hash, origin, search } = new URL(url, ANY_SITE);

    return (
        origin === ANY_SITE &&
        hash === '' &&
        search === '' &&
        pathOf(url) === pathOf(pathname)
    );
}
