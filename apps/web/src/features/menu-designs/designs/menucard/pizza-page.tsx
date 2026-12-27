import { Facts } from '~/features/menu-designs/kit/items/index';
import { PIZZA_FACT_GROUPS } from '~/features/menu-designs/menu/fact';
import { sectionsOf } from '~/features/menu-designs/menu/sections';

import { CardColumn, CardDivider, CardPage } from './card-page';
import { CardSections } from './card-section';
import { flowColumns } from './flow-columns';
import type { CardSource } from './source';

export function PizzaPage({ menu, values }: CardSource) {
    const categoryIds = values.menucard_pizza_categories;
    const described = values.menucard_described_categories;
    const [left, right] = flowColumns(sectionsOf(menu, categoryIds));

    return (
        <CardPage
            aside={<Facts facts={menu.facts(categoryIds, PIZZA_FACT_GROUPS)} />}
            business={menu.business}
            title={values.menucard_pizza_title}
        >
            <CardColumn>
                <CardSections describedCategories={described} sections={left} />
            </CardColumn>
            <CardDivider />
            <CardColumn>
                <CardSections
                    describedCategories={described}
                    sections={right}
                />
            </CardColumn>
        </CardPage>
    );
}
