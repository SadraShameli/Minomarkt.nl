import { toEuros } from '@minomarkt/money';
import type {
    Category,
    Dish,
    Menu,
} from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { MenuItem, MenuLeaf, MenuSection } from 'schema-dts';

import { LinkKind } from '~/content/fields/link';
import { addressOf } from '~/server/content-address';

import { nodeId, NodeName } from './ids';
import { stateOfDish } from './offer';
import {
    CURRENCY,
    fullAddress,
    LANGUAGE,
    photoAddress,
    type ShopFacts,
} from './shop-facts';
import { withoutEmpty } from './without-empty';

type Site = Pick<ShopFacts, 'siteAddress'>;

interface ShownDish {
    readonly id: string;
    readonly priceCents: number | null;
    readonly text: string;
}

export interface ShownCategory {
    readonly dishes: readonly ShownDish[];
    readonly id: string;
}

type Diet =
    | 'https://schema.org/GlutenFreeDiet'
    | 'https://schema.org/HalalDiet'
    | 'https://schema.org/VeganDiet'
    | 'https://schema.org/VegetarianDiet';

const DIETS = new Map<string, Diet>(
    [
        ['vegetarisch', 'https://schema.org/VegetarianDiet'],
        ['vegetarian', 'https://schema.org/VegetarianDiet'],
        ['veganistisch', 'https://schema.org/VeganDiet'],
        ['vegan', 'https://schema.org/VeganDiet'],
        ['halal', 'https://schema.org/HalalDiet'],
        ['glutenvrij', 'https://schema.org/GlutenFreeDiet'],
        ['gluten-vrij', 'https://schema.org/GlutenFreeDiet'],
        ['gluten-free', 'https://schema.org/GlutenFreeDiet'],
    ],
);

function dietsOf({ terms }: Dish): Diet[] {
    const diets = terms.flatMap(({ address, kind }) =>
        kind === TermKind.Diet ? (DIETS.get(address) ?? []) : [],
    );
    return [...new Set(diets)];
}

function itemOf(
    { priceCents, text }: ShownDish,
    dish: Dish,
    site: Site,
): MenuItem {
    return withoutEmpty({
        '@type': 'MenuItem',
        description: text,
        image: photoAddress(dish.photo, site),
        name: dish.name,
        offers:
            priceCents === null
                ? null
                : {
                      '@type': 'Offer',
                      availability: stateOfDish(dish.availability),
                      price: toEuros(priceCents),
                      priceCurrency: CURRENCY,
                  },
        suitableForDiet: dietsOf(dish),
        url: fullAddress(addressOf(LinkKind.Dish, dish.address), site),
    });
}

export function menuNode(
    shown: readonly ShownCategory[],
    { categories, dishes }: Pick<Menu, 'categories' | 'dishes'>,
    site: Site,
): MenuLeaf | null {
    const isShown = (id: string | null): boolean =>
        shown.some((category) => category.id === id);

    const sectionOf = (category: Category): MenuSection => {
        const { id, name, photo, text } = category;
        const own = shown.find((one) => one.id === id)?.dishes ?? [];
        return withoutEmpty({
            '@type': 'MenuSection',
            description: text.trim(),
            hasMenuItem: own.flatMap((one) =>
                dishes
                    .filter((dish) => dish.id === one.id)
                    .map((dish) => itemOf(one, dish, site)),
            ),
            hasMenuSection: categories
                .filter(
                    (child) => child.parentId === id && isShown(child.id),
                )
                .map(sectionOf),
            image: photoAddress(photo, site),
            name,
        });
    };

    const sections = shown.flatMap(({ id }) =>
        categories
            .filter(
                (category) =>
                    category.id === id && !isShown(category.parentId),
            )
            .map(sectionOf),
    );
    return sections.length === 0
        ? null
        : {
              '@id': nodeId(NodeName.Menu, site.siteAddress),
              '@type': 'Menu',
              hasMenuSection: sections,
              inLanguage: LANGUAGE,
              name: `Menu van ${SHOP_NAME}`,
          };
}
