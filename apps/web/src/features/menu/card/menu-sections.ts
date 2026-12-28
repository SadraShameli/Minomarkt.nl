import type { Dish, Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { cardCategories, type MenuCardSettings } from './card-data';

const MEATS = ['kip', 'kalkoen', 'kalf', 'lam', 'rund', 'tonijn'] as const;
const BETWEEN_WORDS = /[^\p{Letter}]+/u;

export interface MenuSectionPlace {
    readonly address: string;
    readonly name: string;
    readonly photo: Photo | null;
}

function meatsIn(address: string): string[] {
    const words = address.split(BETWEEN_WORDS);
    return MEATS.filter((meat) => words.some((word) => word.startsWith(meat)));
}

function photoOf(section: string, dishes: readonly Dish[]): Photo | null {
    const meats = meatsIn(section);
    const pictured = dishes.filter(({ photo }) => photo !== null);
    const named = pictured.find(({ address }) =>
        meatsIn(address).some((meat) => meats.includes(meat)),
    );
    return (named ?? pictured[0])?.photo ?? null;
}

export function menuSections(
    menu: Menu,
    settings: MenuCardSettings,
    menuPage: string,
    locale: Locale,
): MenuSectionPlace[] {
    const dishesById = new Map(menu.dishes.map((dish) => [dish.id, dish]));
    return cardCategories(menu, settings, locale).map(
        ({ address, anchor, dishes, name }) => ({
            address: `${menuPage}#${anchor}`,
            name,
            photo: photoOf(
                address,
                dishes.flatMap(({ id }) => dishesById.get(id) ?? []),
            ),
        }),
    );
}
