import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { ShopItemKind } from '~/content/fields/shop-items';
import { LINK_IN_TEXT } from '~/lib/link-in-text';
import { type PagePaths, pathsOfItem } from '~/lib/page-paths';
import { routes } from '~/lib/routes';

export interface MenuPlace {
    readonly former: readonly string[];
    readonly id: string;
    readonly kind: ShopItemKind;
    readonly paths: PagePaths;
}

const PATH = /^[^?#]+/;
const LINKS_IN_TEXT = new RegExp(LINK_IN_TEXT, 'g');

export function placesOf({
    addresses,
    categories,
    dishes,
    packages,
    terms,
}: Menu): MenuPlace[] {
    const placeOf =
        (kind: ShopItemKind, pathOf: Parameters<typeof pathsOfItem>[1]) =>
        (item: Parameters<typeof pathsOfItem>[0]): MenuPlace => ({
            former: (addresses?.former ?? [])
                .filter(({ id }) => id === item.id)
                .map(({ address }) => pathOf({ address })),
            id: item.id,
            kind,
            paths: pathsOfItem(item, pathOf, addresses),
        });
    return [
        ...categories.map(placeOf(ShopItemKind.Category, routes.category)),
        ...dishes.map(placeOf(ShopItemKind.Dish, routes.dish)),
        ...packages.map(placeOf(ShopItemKind.Package, routes.package)),
        ...dishes
            .flatMap(({ tags }) => tags)
            .map(placeOf(ShopItemKind.Tag, routes.tag)),
        ...terms.map((term) =>
            placeOf(ShopItemKind.Term, routes[term.kind])(term),
        ),
    ];
}

export function wordsPerPath(
    pages: readonly PagePaths[],
    locale: Locale,
): ReadonlyMap<string, string> {
    if (locale === DEFAULT_LOCALE) {
        return new Map();
    }
    return new Map(
        pages.flatMap((paths) => {
            const local = paths[locale];
            return local === undefined ? [] : [[paths.nl, local] as const];
        }),
    );
}

export function localPathsOf(
    menu: Menu,
    locale: Locale,
): ReadonlyMap<string, string> {
    return wordsPerPath(
        placesOf(menu).map(({ paths }) => paths),
        locale,
    );
}

export function typedAddressIn(
    address: string,
    localPaths: ReadonlyMap<string, string>,
): string {
    return address.replace(PATH, (path) => localPaths.get(path) ?? path);
}

export function withLocalLinks(menu: Menu, locale: Locale): Menu {
    const localPaths = localPathsOf(menu, locale);
    return localPaths.size === 0
        ? menu
        : {
              ...menu,
              categories: menu.categories.map((category) => ({
                  ...category,
                  text: category.text.replaceAll(
                      LINKS_IN_TEXT,
                      (link: string, address: string) =>
                          link.replace(
                              address,
                              typedAddressIn(address, localPaths),
                          ),
                  ),
              })),
          };
}
