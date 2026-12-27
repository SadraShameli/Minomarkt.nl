import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import type { KnownItems } from '~/features/menu-designs/design-fields';

import { type Business, toBusiness } from './business';
import { type MenuItem, toMenuItem } from './menu-item';
import type { MenuWords } from './menu-words';

export interface MenuCategory {
    readonly description: string;
    readonly id: Id;
    readonly image: Photo | null;
    readonly itemIds: readonly Id[];
    readonly name: string;
}

export interface MenuData {
    readonly business: Business;
    readonly categories: readonly MenuCategory[];
    readonly items: readonly MenuItem[];
}

export function toMenuData(
    { categories, dishes }: Pick<Menu, 'categories' | 'dishes'>,
    settings: SiteSettings,
    siteHost: string,
    words: MenuWords,
): MenuData {
    const shown = dishes.filter(({ preorder }) => preorder === null);
    return {
        business: toBusiness(settings, siteHost, words),
        categories: categories
            .map(({ id, name, photo, text }) => ({
                description: text,
                id,
                image: photo,
                itemIds: shown
                    .filter(({ categoryIds }) => categoryIds.includes(id))
                    .map((dish) => dish.id),
                name,
            }))
            .filter(({ itemIds }) => itemIds.length > 0),
        items: shown.map((dish) =>
            toMenuItem(dish, settings.ordering.depositMode, words),
        ),
    };
}

export function knownItems({ categories, items }: MenuData): KnownItems {
    return {
        categoryIds: new Set(categories.map(({ id }) => id)),
        dishIds: new Set(items.map(({ id }) => id)),
    };
}
