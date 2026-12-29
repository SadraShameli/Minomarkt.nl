import type { SearchParams } from 'nuqs/server';
import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { ListGroup } from '@minomarkt/shared/values/search';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { ShownDish } from '~/features/menu/shown-dish';
import { searchSite } from '~/features/search/server';
import { redirect } from '~/lib/i18n/navigation';
import { type MenuItemView, readMenus } from '~/server/content/menus';
import { readPageLinks } from '~/server/content/page-links';
import { readMenu, readSettings } from '~/server/shop';

import {
    type CatalogueBase,
    type CatalogueView,
    catalogueView,
    type CatalogueWords,
} from './catalogue-view';
import { categoryGroups, type GroupLink } from './category-rows';
import { listedDishes } from './filter-dishes';
import {
    askedPage,
    askedWord,
    catalogueBook,
    type CataloguePlace,
    rightAddress,
    selectionOf,
} from './selection';

export interface AskedCatalogue {
    readonly asked: SearchParams;
    readonly firstCategoryIds: readonly Id[];
    readonly path: string;
    readonly place: CataloguePlace | null;
}

export interface Catalogue {
    readonly base: CatalogueBase;
    readonly homeName: string;
    readonly isAnswered: boolean;
    readonly listed: readonly Dish[];
    readonly menu: Menu;
    readonly orderPageName: string;
    readonly view: CatalogueView;
}

async function readWords(): Promise<CatalogueWords> {
    const [common, counts, labels, locale, menu, t] = await Promise.all([
        getTranslations('common'),
        getTranslations('common.count'),
        getTranslations('common.dish.labels'),
        getLocale(),
        getTranslations('menu'),
        getTranslations('menu.catalogue'),
    ]);
    return { common, counts, labels, locale, menu, t };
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
    const [menu, links, common, t, locale] = await Promise.all([
        readMenu(),
        readPageLinks(),
        getTranslations('common'),
        getTranslations('menu'),
        getLocale(),
    ]);
    if (isProblem(menu)) {
        throw new Error(`The menu gave no answer: ${menu.code}`);
    }
    const orderPage = links.order?.address ?? USUAL_ADDRESSES.order;
    return {
        book: catalogueBook(menu, orderPage, locale),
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
}: AskedCatalogue): Promise<Catalogue> {
    const word = askedWord(asked);
    const [
        { book, homeName, menu, orderPageName },
        menus,
        settings,
        words,
        answer,
    ] = await Promise.all([
        readCatalogueBase(),
        readMenus(),
        readSettings(),
        readWords(),
        word === '' ? null : searchSite(word, [ListGroup.Dishes]),
    ]);
    if (isProblem(settings)) {
        throw new Error(`The settings gave no answer: ${settings.code}`);
    }
    const selection = selectionOf(asked, place, book);
    const listed = listedDishes(menu, firstCategoryIds);
    const base: CatalogueBase = {
        book,
        categories: menu.categories.map(({ address, id, kind, name }) => ({
            address,
            id,
            kind,
            name,
        })),
        depositMode: settings.ordering.depositMode,
        firstCategoryIds,
        groups: categoryGroups(
            menu,
            listed,
            linksIn(menus.main),
            book,
            words.t,
        ),
    };
    const view = catalogueView(
        base,
        { dishes: listed, toCard: (dish) => ShownDish.parse(dish) },
        answer?.dishIds ?? null,
        { page: askedPage(asked), selection },
        words,
    );
    const right = rightAddress(
        { parameters: asked, path },
        selection,
        book,
        view.addresses.length,
    );
    if (right !== null) {
        redirect({ href: right, locale: words.locale });
    }

    return {
        base,
        homeName,
        isAnswered: word === '' || answer !== null,
        listed,
        menu,
        orderPageName,
        view,
    };
}
