import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import {
    BreadcrumbKind,
    breadcrumbOf,
    type BreadcrumbPage,
    categoriesAbove,
} from '~/features/findability';

import { type CategoryGroup, chosenGroup } from './category-rows';
import {
    type CatalogueBook,
    type CataloguePlace,
    pathOfPlace,
    PlaceKind,
    type Selection,
} from './selection';

interface TrailFacts {
    readonly book: CatalogueBook;
    readonly groups: readonly CategoryGroup[];
    readonly homeName: string;
    readonly menu: Pick<Menu, 'categories'>;
    readonly orderPageName: string;
    readonly selection: Selection;
}

const BREADCRUMB_KINDS = {
    [PlaceKind.Allergen]: BreadcrumbKind.Term,
    [PlaceKind.Category]: BreadcrumbKind.Category,
    [PlaceKind.Diet]: BreadcrumbKind.Term,
    [PlaceKind.Ingredient]: BreadcrumbKind.Term,
    [PlaceKind.Tag]: BreadcrumbKind.Tag,
} as const satisfies Record<PlaceKind, BreadcrumbKind>;

export function pathOfList(
    place: CataloguePlace | null,
    book: Pick<CatalogueBook, 'orderPage' | 'places'>,
): string {
    return place === null ? book.orderPage : pathOfPlace(place, book);
}

function breadcrumbPage(
    { book, groups, menu, orderPageName, selection }: TrailFacts,
    placeTitle: string | undefined,
): BreadcrumbPage {
    const { place } = selection;
    const current = {
        address: pathOfList(place, book),
        name: placeTitle ?? orderPageName,
    };
    if (place === null) {
        return chosenGroup(selection, groups) === null
            ? { above: [], current, kind: BreadcrumbKind.Page }
            : { kind: BreadcrumbKind.CategoryGroup };
    }
    const kind = BREADCRUMB_KINDS[place.kind];
    if (kind !== BreadcrumbKind.Category) {
        return { current, kind };
    }
    const category = menu.categories.find(
        ({ address }) => address === place.address,
    );
    return {
        above: category ? categoriesAbove(category, menu.categories) : [],
        current,
        kind,
    };
}

export function catalogueBreadcrumb(
    facts: TrailFacts,
    placeTitle: string | undefined,
): ReturnType<typeof breadcrumbOf> {
    return breadcrumbOf(breadcrumbPage(facts, placeTitle), {
        homeName: facts.homeName,
        orderPage: {
            address: facts.book.orderPage,
            name: facts.orderPageName,
        },
    });
}
