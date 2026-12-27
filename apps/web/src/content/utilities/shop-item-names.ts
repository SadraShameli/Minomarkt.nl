import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { ShopItemKind } from '~/content/fields/shop-items';

export type ShopItemNames = Readonly<
    Record<ShopItemKind, ReadonlyMap<string, string>>
>;

interface Named {
    readonly id: string;
    readonly name: string;
}

function namesOf(items: readonly Named[]): ReadonlyMap<string, string> {
    return new Map(items.map(({ id, name }) => [id, name]));
}

export function readNames(menu: Menu): ShopItemNames {
    return {
        [ShopItemKind.Category]: namesOf(menu.categories),
        [ShopItemKind.ChoiceGroup]: new Map(
            menu.dishes.flatMap(({ choiceGroups }) =>
                choiceGroups.map(({ id, title }) => [id, title] as const),
            ),
        ),
        [ShopItemKind.Dish]: namesOf(menu.dishes),
        [ShopItemKind.Package]: namesOf(menu.packages),
        [ShopItemKind.Tag]: namesOf(menu.dishes.flatMap(({ tags }) => tags)),
        [ShopItemKind.Term]: namesOf(menu.terms),
    };
}
