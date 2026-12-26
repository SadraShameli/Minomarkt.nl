import type { grillmenuSettings } from '~/content/designs/grillmenu';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { extraScreens } from '../../kit/overflow';
import { word } from '../../words';
import { DesignKey, DesignPurpose, defineDesign } from '../design';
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
