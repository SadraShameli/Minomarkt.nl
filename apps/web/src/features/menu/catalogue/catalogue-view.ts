import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { DepositMode } from '@minomarkt/shared/values/order';

import type { ShownDish } from '~/features/menu/shown-dish';
import type { Translator } from '~/lib/i18n/translator';

import type { EmptyNotice, ListedDish } from './catalogue-list';
import { emptyNotice } from './catalogue-texts';
import { type CategoryGroup, chosenFilters } from './category-rows';
import {
    type CatalogueFilter,
    catalogueFilters,
    dishCountText,
    dishesInOrder,
    type FilteredDish,
    filterDishes,
    type FilterWords,
    firstCategoriesFirst,
    type ListedCategory,
    mixesCategories,
    sliceOf,
} from './filter-dishes';
import {
    addressOfSelection,
    type CatalogueBook,
    type Selection,
} from './selection';

export interface CatalogueBase {
    readonly book: CatalogueBook;
    readonly categories: readonly ListedCategory[];
    readonly depositMode: DepositMode;
    readonly firstCategoryIds: readonly Id[];
    readonly groups: readonly CategoryGroup[];
}

interface CatalogueDishes<Item> {
    readonly dishes: readonly Item[];
    readonly toCard: (dish: Item) => ShownDish;
}

export interface CatalogueQuestion {
    readonly page: number;
    readonly selection: Selection;
}

export interface CatalogueWords extends FilterWords {
    readonly common: Translator<'common'>;
    readonly counts: Translator<'common.count'>;
    readonly menu: Translator<'menu'>;
}

export interface CatalogueView extends CatalogueQuestion {
    readonly addresses: readonly string[];
    readonly count: string;
    readonly dishes: readonly ListedDish[];
    readonly filters: readonly CatalogueFilter[];
    readonly notice: EmptyNotice;
}

export function catalogueView<Item extends FilteredDish & Pick<Dish, 'id'>>(
    { book, categories, firstCategoryIds, groups }: CatalogueBase,
    { dishes, toCard }: CatalogueDishes<Item>,
    foundIds: readonly Id[] | null,
    { page: askedPage, selection }: CatalogueQuestion,
    words: CatalogueWords,
): CatalogueView {
    const { common, counts, labels, menu } = words;
    const searched =
        selection.word === ''
            ? firstCategoriesFirst(dishes, categories, firstCategoryIds)
            : dishesInOrder(dishes, foundIds ?? []);
    const found = filterDishes(searched, selection, categories);
    const { dishes: slice, page, pages } = sliceOf(found, askedPage);
    const showsCategory = mixesCategories(found, selection);
    return {
        addresses: Array.from({ length: pages }, (_, index) =>
            addressOfSelection(selection, book, index + 1),
        ),
        count: dishCountText(
            found.length,
            selection.categories,
            categories,
            counts,
        ),
        dishes: slice.map((dish) => ({
            category: showsCategory
                ? categories.find(({ id }) => id === dish.categoryIds[0])?.name
                : undefined,
            dish: toCard(dish),
        })),
        filters: catalogueFilters(searched, selection, categories, book, words),
        notice: emptyNotice(
            selection,
            chosenFilters(selection, groups, book, labels),
            selection.word === '' || foundIds !== null,
            book,
            menu,
            common,
        ),
        page,
        selection,
    };
}
