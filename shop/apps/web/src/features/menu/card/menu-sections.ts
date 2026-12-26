import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { cardCategories, type MenuCardSettings } from './card-data';

export interface MenuSectionPlace {
    readonly address: string;
    readonly name: string;
}

export function menuSections(
    menu: Menu,
    settings: MenuCardSettings,
    menuPage: string,
): MenuSectionPlace[] {
    return cardCategories(menu, settings).map(({ anchor, name }) => ({
        address: `${menuPage}#${anchor}`,
        name,
    }));
}
