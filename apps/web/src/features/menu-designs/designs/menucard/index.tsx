import type { menucardSettings } from '~/content/designs/menucard';
import {
    defineDesign,
    DesignKey,
    DesignPurpose,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { placeRest } from '~/features/menu-designs/kit/overflow/index';

import { Back } from './back';
import { Cover } from './cover';
import { GrillPage } from './grill-page';
import { PizzaPage } from './pizza-page';

export const menuCard = defineDesign<typeof menucardSettings>({
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.MenuCard,
    purpose: DesignPurpose.Print,
    screens: (source) => {
        const { menu, t, values } = source;
        const columns = {
            menucard_back_categories: values.menucard_back_categories,
            menucard_grill_left_categories:
                values.menucard_grill_left_categories,
            menucard_grill_right_categories:
                values.menucard_grill_right_categories,
        };
        const filled = {
            ...source,
            values: {
                ...values,
                ...placeRest(menu, columns, {
                    boxedDishes: new Set(),
                    placedCategories: new Set([
                        ...values.menucard_pizza_categories,
                        ...values.menucard_back_split_categories,
                        ...Object.values(columns).flat(),
                    ]),
                }),
            },
        };

        return [
            {
                content: <Cover {...source} />,
                key: 'voorkant',
                title: t('sides.front'),
            },
            {
                content: <PizzaPage {...source} />,
                key: 'pizza',
                title: values.menucard_pizza_title,
            },
            {
                content: <GrillPage {...filled} />,
                key: 'grill',
                title: values.menucard_grill_title,
            },
            {
                content: <Back {...filled} />,
                key: 'achterkant',
                title: t('sides.back'),
            },
        ];
    },
    size: 'a4Portrait',
});
