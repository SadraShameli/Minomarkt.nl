import type { grillmenuSettings } from '~/content/designs/grillmenu';
import {
    defineDesign,
    DesignKey,
    DesignPurpose,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { placeRest } from '~/features/menu-designs/kit/overflow/index';

import { GrillMenuBack } from './back';
import { GrillMenuFront } from './front';

export const grillMenu = defineDesign<typeof grillmenuSettings>({
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.GrillMenu,
    purpose: DesignPurpose.Print,
    screens: (source) => {
        const { menu, t, values } = source;
        const columns = {
            grillmenu_back_left_categories:
                values.grillmenu_back_left_categories,
            grillmenu_back_middle_categories:
                values.grillmenu_back_middle_categories,
            grillmenu_back_right_categories:
                values.grillmenu_back_right_categories,
        };
        const back = placeRest(menu, columns, {
            boxedDishes: new Set(),
            placedCategories: new Set([
                ...values.grillmenu_front_categories,
                ...Object.values(columns).flat(),
            ]),
        });
        return [
            {
                content: <GrillMenuFront {...source} />,
                key: 'voorkant',
                title: t('sides.front'),
            },
            {
                content: (
                    <GrillMenuBack
                        {...source}
                        values={{ ...values, ...back }}
                    />
                ),
                key: 'achterkant',
                title: t('sides.back'),
            },
        ];
    },
    size: 'a4Portrait',
});
