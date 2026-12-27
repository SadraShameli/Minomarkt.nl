import type { SearchParams } from 'nuqs/server';
import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { ListGroup } from '@minomarkt/shared/shapes/search';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';

import { ShopItemKind } from '~/content/fields/shop-items';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { searchSite } from '~/features/search/server';
import { permanentRedirect, redirect } from '~/lib/i18n/navigation';
import { type MenuItemView, readMenus } from '~/server/content/menus';
import { readPageLinks } from '~/server/content/page-links';
import { readRedirects } from '~/server/content/redirects';
import { readMenu } from '~/server/shop';

import {
    type CategoryGroup,
    categoryGroups,
    type GroupLink,
} from './category-rows';
import {
    dishesInOrder,
    type DishSlice,
    filterDishes,
    listedDishes,
    sliceOf,
} from './filter-dishes';
import {
    askedPage,
    type CatalogueBook,
    catalogueBook,
    type CataloguePlace,
    rightAddress,
    type Selection,
    selectionOf,
} from './selection';

export interface CatalogueQuestion {
    readonly asked: SearchParams;
    readonly firstCategoryIds: readonly Id[];
    readonly path: string;
    readonly place: CataloguePlace | null;
}

export interface CatalogueView {
    readonly book: CatalogueBook;
    readonly found: readonly Dish[];
    readonly groups: readonly CategoryGroup[];
    readonly homeName: string;
    readonly isAnswered: boolean;
    readonly listed: readonly Dish[];
    readonly menu: Menu;
    readonly orderPageName: string;
    readonly searched: readonly Dish[];
    readonly selection: Selection;
    readonly slice: DishSlice;
}

function linksIn(items: readonly MenuItemView[]): GroupLink[] {
    return items.flatMap(({ children, link }) => [
        { address: link.address, text: link.text },
        ...children.map((child) => ({
            address: child.link.address,
            text: child.link.text,
        })),
    ]);
}

export const readCatalogueBase = cache(async () => {
    const [menu, links, redirects, common, t, locale] = await Promise.all([
        readMenu(),
        readPageLinks(),
        readRedirects(),
        getTranslations('common'),
        getTranslations('menu'),
        getLocale(),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    const orderPage = links.order?.address ?? USUAL_ADDRESSES.order;
    const moved = redirects.flatMap(({ from, goal }) =>
        goal.type === 'shop' && goal.kind === ShopItemKind.Category
            ? [{ from, id: goal.id }]
            : [],
    );
    return {
        book: catalogueBook(menu, moved, orderPage, locale),
        homeName: common('home'),
        menu,
        orderPageName: links.order?.name ?? t('orderPage'),
    };
});

export async function readCatalogue({
    asked,
    firstCategoryIds,
    path,
    place,
}: CatalogueQuestion): Promise<CatalogueView> {
    const [{ book, homeName, menu, orderPageName }, menus, t] =
        await Promise.all([
            readCatalogueBase(),
            readMenus(),
            getTranslations('menu.catalogue'),
        ]);
    const selection = selectionOf(asked, place, book);
    const listed = listedDishes(menu, firstCategoryIds);
    const answer =
        selection.word === ''
            ? null
            : await searchSite(selection.word, [ListGroup.Dishes]);
    const isAnswered = selection.word === '' || answer !== null;
    const searched =
        selection.word === ''
            ? listed
            : dishesInOrder(listed, answer?.dishIds ?? []);
    const found = filterDishes(searched, selection, menu.categories);
    const page = askedPage(asked);
    const slice = sliceOf(found, page);
    const right = rightAddress(
        { parameters: asked, path },
        selection,
        book,
        slice.pages,
    );
    if (right !== null) {
        if (page > slice.pages) {
            redirect({ href: right, locale: await getLocale() });
        }
        permanentRedirect({ href: right, locale: await getLocale() });
    }

    return {
        book,
        found,
        groups: categoryGroups(menu, listed, linksIn(menus.main), book, t),
        homeName,
        isAnswered,
        listed,
        menu,
        orderPageName,
        searched,
        selection,
        slice,
    };
}
