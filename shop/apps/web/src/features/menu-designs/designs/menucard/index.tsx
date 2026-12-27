import type { menucardSettings } from '~/content/designs/menucard';
import {
    defineDesign,
    DesignKey,
    DesignPurpose,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { extraScreens } from '~/features/menu-designs/kit/overflow/index';
import { word } from '~/features/menu-designs/words';

import { Back } from './back';
import { Cover } from './cover';
import { GrillPage } from './grill-page';
import { PizzaPage } from './pizza-page';

const FORMAT = SCREEN_FORMATS.a4Portrait;

export const menuCard = defineDesign<typeof menucardSettings>({
    format: FORMAT,
    key: DesignKey.MenuCard,
    purpose: DesignPurpose.Print,
    screens: (source) => {
        const { menu, values } = source;

        return [
            {
                content: <Cover {...source} />,
                key: 'voorkant',
                title: word('side_front'),
            },
            {
                content: <PizzaPage {...source} />,
                key: 'pizza',
                title: values.menucard_pizza_title,
            },
            {
                content: <GrillPage {...source} />,
                key: 'grill',
                title: values.menucard_grill_title,
            },
            {
                content: <Back {...source} />,
                key: 'achterkant',
                title: word('side_back'),
            },
            ...extraScreens({
                format: FORMAT,
                menu,
                placement: {
                    boxedDishes: new Set(),
                    placedCategories: new Set([
                        ...values.menucard_pizza_categories,
                        ...values.menucard_grill_left_categories,
                        ...values.menucard_grill_right_categories,
                        ...values.menucard_back_categories,
                        ...values.menucard_back_split_categories,
                    ]),
                },
            }),
        ];
    },
    sizeWord: 'size_a4_portrait',
});
