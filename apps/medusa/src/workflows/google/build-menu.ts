import type { Category, Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    type MenuBookAnswer,
    MenuBookState,
} from '@minomarkt/shared/shapes/menu-book';
import {
    CategoryPlace,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';

import { MenuFault, throwMenuFault } from './menu-fault.ts';
import {
    dishLabelOf,
    GoogleDiet,
    labelOf,
    type MenuLabel,
    SPICY,
} from './menu-labels.ts';
import {
    type GoogleMoney,
    type MenuPrice,
    menuPricesOf,
    moneyOf,
} from './menu-price.ts';

const PARENT_BORDER = ': ';

const DIETS: ReadonlyMap<string, GoogleDiet> = new Map([
    ['vegetarisch', GoogleDiet.Vegetarian],
    ['veganistisch', GoogleDiet.Vegan],
    ['vegan', GoogleDiet.Vegan],
    ['halal', GoogleDiet.Halal],
    ['glutenvrij', GoogleDiet.GlutenFree],
    ['gluten-vrij', GoogleDiet.GlutenFree],
]);

interface ItemAttributes {
    readonly dietaryRestriction: readonly GoogleDiet[];
    readonly price: GoogleMoney;
    readonly spiciness?: typeof SPICY;
}

interface MenuOption {
    readonly attributes: ItemAttributes;
    readonly labels: readonly [MenuLabel];
}

export interface GoogleMenuItem extends MenuOption {
    readonly options?: readonly MenuOption[];
}

export interface GoogleMenuSection {
    readonly items: readonly GoogleMenuItem[];
    readonly labels: readonly [MenuLabel];
}

export interface GoogleMenu {
    readonly labels: readonly [MenuLabel];
    readonly sections: readonly GoogleMenuSection[];
    readonly sourceUrl: string;
}

interface MenuSource {
    readonly book: MenuBookAnswer;
    readonly menu: Menu;
    readonly siteAddress: string;
}

function inChosenOrder<Item extends { readonly id: string }>(
    items: readonly Item[],
    chosenIds: readonly string[],
): Item[] {
    return [
        ...[...new Set(chosenIds)].flatMap((chosenId) =>
            items.filter(({ id }) => id === chosenId),
        ),
        ...items.filter(({ id }) => !chosenIds.includes(id)),
    ];
}

function attributesOf(
    { labels, terms }: Dish,
    { priceCents }: MenuPrice,
): ItemAttributes {
    const diets = terms
        .filter(({ kind }) => kind === TermKind.Diet)
        .flatMap(({ address }) => DIETS.get(address) ?? []);
    return {
        dietaryRestriction: [...new Set(diets)],
        price: moneyOf(priceCents),
        ...(labels.includes(DishLabel.Spicy) && { spiciness: SPICY }),
    };
}

function toItem(dish: Dish): GoogleMenuItem {
    const [cheapest, ...others] = menuPricesOf(dish);
    return {
        attributes: attributesOf(dish, cheapest),
        labels: [dishLabelOf(dish, cheapest.choice, dish.text)],
        ...(others.length > 0 && {
            options: others.map((price) => ({
                attributes: attributesOf(dish, price),
                labels: [dishLabelOf(dish, price.choice)] as const,
            })),
        }),
    };
}

function nameOf(
    { name, parentId }: Category,
    categories: readonly Category[],
): string {
    const parent = categories.find(({ id }) => id === parentId);
    return parent === undefined || parent.name === name
        ? name
        : [parent.name, name].join(PARENT_BORDER);
}

export function buildMenu({
    book,
    menu: { categories, dishes },
    siteAddress,
}: MenuSource): GoogleMenu {
    if (book.state !== MenuBookState.Ready) {
        return throwMenuFault(MenuFault.PageWrong);
    }
    const chosenIds = book.categories.map(({ categoryId }) => categoryId);
    const sections = inChosenOrder(categories, chosenIds)
        .filter(
            ({ hiddenPlaces }) => !hiddenPlaces.includes(CategoryPlace.Menu),
        )
        .flatMap((category): GoogleMenuSection[] => {
            const dishIds =
                book.categories.find(
                    ({ categoryId }) => categoryId === category.id,
                )?.dishIds ?? [];
            const items = inChosenOrder(dishes, dishIds)
                .filter(
                    ({ categoryIds, hiddenFromList, id, preorder }) =>
                        !hiddenFromList &&
                        preorder === null &&
                        (dishIds.length > 0
                            ? dishIds.includes(id)
                            : categoryIds.includes(category.id)),
                )
                .map(toItem);
            return items.length === 0
                ? []
                : [
                      {
                          items,
                          labels: [
                              labelOf(
                                  nameOf(category, categories),
                                  category.text,
                              ),
                          ],
                      },
                  ];
        });
    return sections.length === 0
        ? throwMenuFault(MenuFault.PageWrong)
        : {
              labels: [labelOf(book.title)],
              sections,
              sourceUrl: new URL(book.address, siteAddress).href,
          };
}

export function countItems({ sections }: GoogleMenu): number {
    return sections.reduce((sum, { items }) => sum + items.length, 0);
}
