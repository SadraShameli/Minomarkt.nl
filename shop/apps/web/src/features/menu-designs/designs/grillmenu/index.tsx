import type { grillmenuSettings } from '~/content/designs/grillmenu';
import {
    defineDesign,
    DesignKey,
    DesignPurpose,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { extraScreens } from '~/features/menu-designs/kit/overflow/index';
import { word } from '~/features/menu-designs/words';

import { GrillMenuBack } from './back';
import { GrillMenuFront } from './front';

const format = SCREEN_FORMATS.a4Portrait;

export const grillMenu = defineDesign<typeof grillmenuSettings>({
    format,
    key: DesignKey.GrillMenu,
    purpose: DesignPurpose.Print,
    screens: (source) => {
        const { menu, values } = source;
        return [
            {
                content: <GrillMenuFront {...source} />,
                key: 'voorkant',
                title: word('side_front'),
            },
            {
                content: <GrillMenuBack {...source} />,
                key: 'achterkant',
                title: word('side_back'),
            },
            ...extraScreens({
                format,
                menu,
                placement: {
                    boxedDishes: new Set(),
                    placedCategories: new Set([
                        ...values.grillmenu_front_categories,
                        ...values.grillmenu_back_left_categories,
                        ...values.grillmenu_back_middle_categories,
                        ...values.grillmenu_back_right_categories,
                    ]),
                },
            }),
        ];
    },
    sizeWord: 'size_a4_portrait',
});
