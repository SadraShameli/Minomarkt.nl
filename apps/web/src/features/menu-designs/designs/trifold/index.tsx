import type { trifoldSettings } from '~/content/designs/trifold';
import {
    defineDesign,
    DesignKey,
    DesignPurpose,
} from '~/features/menu-designs/designs/design';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { extraScreens } from '~/features/menu-designs/kit/overflow/index';

import { insideLayout } from './inside-layout';
import { TrifoldInside } from './trifold-inside';
import { TrifoldOutside } from './trifold-outside';

const FORMAT = SCREEN_FORMATS.a4Landscape;

export const trifold = defineDesign<typeof trifoldSettings>({
    format: FORMAT,
    key: DesignKey.Trifold,
    purpose: DesignPurpose.Fold,
    screens: ({ menu, t, values }) => {
        const layout = insideLayout(menu, values);
        const side = { layout, menu, values };
        return [
            {
                content: <TrifoldOutside {...side} />,
                key: 'buitenkant',
                title: t('sides.outside'),
            },
            {
                content: <TrifoldInside {...side} />,
                key: 'binnenkant',
                title: t('sides.inside'),
            },
            ...extraScreens({ format: FORMAT, menu, placement: layout }),
        ];
    },
    size: 'a4Folded',
});
