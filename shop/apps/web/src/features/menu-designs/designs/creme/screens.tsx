import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { extraPages } from '~/features/menu-designs/kit/overflow/index';
import type { DesignScreen } from '../design';
import { ExtraScreen } from './extra-screen';
import { GrillScreen } from './grill-screen';
import { PizzaScreen } from './pizza-screen';
import {
    type CremeSource,
    placeCategories,
    type ScreenProps,
} from './placement';
import { SnacksScreen } from './snacks-screen';
import { SpecialPizzaScreen } from './special-pizza-screen';
import { TrioScreen } from './trio-screen';

interface PlannedScreen {
    readonly categoryIds: readonly Id[];
    readonly dishIds?: readonly Id[];
    readonly key: string;
    readonly show: (props: ScreenProps) => ReactNode;
    readonly typedTitle: string;
}

export function cremeScreens(source: CremeSource): DesignScreen[] {
    const { menu, values } = source;
    const placement = placeCategories(values);
    const boxed = placement.boxedDishes;
    const drinks = new Set(values.creme_drinks_categories);

    const planned: readonly PlannedScreen[] = [
        {
            categoryIds: [
                ...values.creme_special_categories,
                ...values.creme_special_panel_categories,
            ],
            key: 'speciale-pizzas',
            show: (props) => <SpecialPizzaScreen {...props} />,
            typedTitle: values.creme_special_title,
        },
        {
            categoryIds: values.creme_classic_categories,
            key: 'pizzas',
            show: (props) => <PizzaScreen {...props} />,
            typedTitle: values.creme_classic_title,
        },
        ...placement.trios.map(
            (trio): PlannedScreen => ({
                categoryIds: trio.columns.flat(),
                key: trio.key,
                show: (props) => <TrioScreen {...props} trio={trio} />,
                typedTitle: trio.title,
            }),
        ),
        {
            categoryIds: [
                ...values.creme_grill_left_categories,
                ...values.creme_grill_right_categories,
            ],
            dishIds: [
                ...values.creme_grill_panel_products,
                ...values.creme_grill_box_products,
            ],
            key: 'grill',
            show: (props) => <GrillScreen {...props} />,
            typedTitle: values.creme_grill_title,
        },
        {
            categoryIds: [
                ...values.creme_snacks_left_categories,
                ...values.creme_snacks_middle_categories,
                ...values.creme_snacks_right_categories,
            ],
            dishIds: values.creme_snacks_box_products,
            key: 'snacks',
            show: (props) => <SnacksScreen {...props} />,
            typedTitle: values.creme_snacks_title,
        },
    ];

    const designed = planned
        .filter(
            ({ categoryIds, dishIds = [] }) =>
                menu.items(categoryIds).length > 0 ||
                menu.itemsById(dishIds).length > 0,
        )
        .map(({ categoryIds, key, show, typedTitle }) => {
            const title = menu.titleOr(typedTitle, categoryIds);
            return { content: show({ boxed, source, title }), key, title };
        });

    const extra = extraPages({
        drinks,
        format: SCREEN_FORMATS.tv,
        menu,
        placement,
    }).map((page, place) => {
        const title = menu.title(page.categoryIds);
        return {
            content: (
                <ExtraScreen
                    columns={page.columns}
                    photo={menu.firstWithImage(
                        page.categoryIds.filter((id) => !drinks.has(id)),
                    )}
                    source={source}
                    title={title}
                />
            ),
            key: `extra-${place + 1}`,
            title,
        };
    });

    return [...designed, ...extra];
}
