import type { LayoutScreenProps } from '~/scripts/menu-book-tv/variants/LayoutScreenProps';
import type { CardSection } from '~/scripts/menu-book-tv/variants/menucard/CardSection';
import type { MenuCardConfig } from '~/scripts/menu-book-tv/variants/menucard/MenuCardConfig';

import { PIZZA_FACT_GROUPS } from '~/scripts/menu-book-tv/menu';
import { Facts } from '~/scripts/menu-book-tv/variants/kit';
import { flowColumns } from '~/scripts/menu-book-tv/variants/menucard/flowColumns';
import {
    MenuCardList,
    MenuCardText,
} from '~/scripts/menu-book-tv/variants/menucard/MenuCardField';

import { CardColumn, CardDivider, CardPage } from './CardPage';
import { CardSectionView } from './CardSectionView';

export function MenuCardPizza({
    config,
    menu,
}: LayoutScreenProps<MenuCardConfig>) {
    const categories = config.list(MenuCardList.PizzaCategories);
    const [left, right] = flowColumns(
        config.sections(menu, MenuCardList.PizzaCategories),
    );
    const column = (sections: readonly CardSection[]) => (
        <CardColumn>
            {sections.map((section) => (
                <CardSectionView
                    describedCategories={config.describedCategories}
                    key={`${section.category.id}-${section.continued}`}
                    section={section}
                />
            ))}
        </CardColumn>
    );

    return (
        <CardPage
            aside={<Facts facts={menu.facts(categories, PIZZA_FACT_GROUPS)} />}
            menu={menu}
            title={config.text(MenuCardText.PizzaTitle)}
        >
            {column(left)}
            <CardDivider />
            {column(right)}
        </CardPage>
    );
}
