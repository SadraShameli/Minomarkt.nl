import 'server-only';

import { lowestPackagePrice, lowestPrice } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ListGroup } from '@minomarkt/shared/values/search';
import { getLocale, getTranslations } from 'next-intl/server';
import { cache } from 'react';
import * as z from 'zod';

import type { DrawingName } from '~/components/drawings/names';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import {
    addressOfSelection,
    canBeOrdered,
    catalogueBook,
    categoryRows,
    dishCountText,
    dishesInOrder,
    EVERYTHING,
    inCategories,
    listedDishes,
    type PricedDish,
    savingOf,
    ShownDish,
} from '~/features/menu';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';
import { readPageLinks } from '~/server/content/page-links';
import { readPage } from '~/server/content/pages';
import { readMenu } from '~/server/shop';

import { drawingOfDish } from './page/dish-drawing';
import { type ListAtAlgolia, readListAtAlgolia } from './server/search-algolia';
import type { Suggestion } from './suggestion-groups';
import type { SuggestionPrices } from './suggestion-list';

const MOST_FAVOURITES = 6;

interface InLanguage {
    readonly locale: Locale;
    readonly t: Translator<'common'>;
}

const NO_MENU: Menu = {
    categories: [],
    dishes: [],
    offers: [],
    packages: [],
    terms: [],
};

const ChosenDishes = z.object({ dishes: z.array(z.string()) });

export interface SearchData {
    readonly favourites: readonly Suggestion[];
    readonly list: ListAtAlgolia | null;
    readonly prices: SuggestionPrices;
}

export interface SearchCategory {
    readonly count: string;
    readonly name: string;
    readonly photo: Photo | null;
    readonly url: string;
}

async function readMenuOrNothing(): Promise<Menu> {
    const menu = await readMenu();
    return isProblem(menu) ? NO_MENU : menu;
}

export const readFavourites = cache(async (): Promise<ShownDish[]> => {
    const [menu, home] = await Promise.all([
        readMenuOrNothing(),
        readPage(routes.home),
    ]);
    const block =
        home !== null && !home.needsPassword
            ? home.blocks.find(({ blockType }) => blockType === PageBlock.Home)
            : undefined;
    const chosen = ChosenDishes.safeParse(block);
    return dishesInOrder(
        listedDishes(menu).filter(
            (dish) => dish.photo !== null && canBeOrdered(dish),
        ),
        chosen.success ? chosen.data.dishes : [],
    )
        .slice(0, MOST_FAVOURITES)
        .map((dish) => ShownDish.parse(dish));
});

function priceOf(
    dish: PricedDish,
    { locale, t }: InLanguage,
): SuggestionPrices[string] | null {
    const cents = lowestPrice(dish);
    const wasCents = savingOf(dish)?.wasCents;
    const isFrom = dish.priceFrom && wasCents === undefined;
    return cents === null
        ? null
        : {
              from: isFrom ? t('price.from') : undefined,
              text: amountText(cents, { locale }),
              wasCents,
          };
}

function pricesOf(
    { dishes, packages }: Menu,
    language: InLanguage,
): SuggestionPrices {
    return Object.fromEntries([
        ...dishes.flatMap((dish): [string, SuggestionPrices[string]][] => {
            const price = priceOf(dish, language);
            return price === null ? [] : [[dish.id, price]];
        }),
        ...packages.flatMap((offered): [string, SuggestionPrices[string]][] => {
            const price = lowestPackagePrice(offered);
            return price === null
                ? []
                : [
                      [
                          offered.id,
                          { text: amountText(price.nowCents, language) },
                      ],
                  ];
        }),
    ]);
}

function suggestionOf(dish: ShownDish, index: number): Suggestion {
    return {
        address: routes.dish(dish),
        excerpt: dish.text,
        group: ListGroup.Dishes,
        id: dish.id,
        name: dish.name,
        nameParts: [{ isMarked: false, text: dish.name }],
        photo: dish.photo?.address ?? null,
        place: index + 1,
    };
}

export async function readDishDrawings(): Promise<
    Readonly<Record<string, DrawingName>>
> {
    const { categories, dishes } = await readMenuOrNothing();
    return Object.fromEntries(
        dishes.map((dish) => [dish.id, drawingOfDish(dish, categories)]),
    );
}

export const readSearchData = cache(async (): Promise<SearchData> => {
    const [menu, favourites, list, locale, t] = await Promise.all([
        readMenuOrNothing(),
        readFavourites(),
        readListAtAlgolia(),
        getLocale(),
        getTranslations('common'),
    ]);
    return {
        favourites: favourites.map(suggestionOf),
        list,
        prices: pricesOf(menu, { locale, t }),
    };
});

export const readSearchCategories = cache(
    async (): Promise<SearchCategory[]> => {
        const [menu, { order }, locale, t, counts, words] = await Promise.all([
            readMenuOrNothing(),
            readPageLinks(),
            getLocale(),
            getTranslations('common'),
            getTranslations('common.count'),
            getTranslations('menu.catalogue'),
        ]);
        const book = catalogueBook(
            menu,
            order?.address ?? USUAL_ADDRESSES.order,
            locale,
        );
        const [, ...rows] = categoryRows(menu, listedDishes(menu), words);
        const cards = rows.map(({ categories, count, name, opens, photo }) => ({
            count: dishCountText(count, categories, menu.categories, counts),
            name,
            photo,
            url: addressOfSelection(inCategories(EVERYTHING, opens), book),
        }));
        const { packages } = menu;
        if (packages.length === 0) {
            return cards;
        }
        const pictured = packages.find(
            ({ photo, squarePhoto }) => (squarePhoto ?? photo) !== null,
        );
        return [
            ...cards,
            {
                count: t('count.packages', { count: packages.length }),
                name: t('package.title'),
                photo: pictured?.squarePhoto ?? pictured?.photo ?? null,
                url: routes.packages,
            },
        ];
    },
);
