import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import type { CardSection } from './CardSection';

import { MenuCardList, type MenuCardText } from './MenuCardField';

export class MenuCardConfig extends LayoutConfig<MenuCardList, MenuCardText> {
    protected readonly boxedFields = [];

    protected readonly categoryFields = [
        MenuCardList.PizzaCategories,
        MenuCardList.GrillLeftCategories,
        MenuCardList.GrillRightCategories,
        MenuCardList.BackCategories,
        MenuCardList.BackSplitCategories,
    ];

    get describedCategories(): ReadonlySet<number> {
        return this.ids([MenuCardList.DescribedCategories]);
    }

    sections(menu: MenuIndex, field: MenuCardList): CardSection[] {
        return menu
            .categoriesById(this.list(field))
            .map((category) => ({
                category,
                items: menu.items([category.id]),
                continued: false,
            }))
            .filter((section) => section.items.length > 0);
    }
}
