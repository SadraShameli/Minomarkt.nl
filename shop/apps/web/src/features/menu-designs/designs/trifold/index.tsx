import type { trifoldSettings } from '~/content/designs/trifold';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { extraScreens } from '../../kit/overflow';
import { word } from '../../words';
import { DesignKey, DesignPurpose, defineDesign } from '../design';
import { insideLayout } from './inside-layout';
import { TrifoldInside } from './trifold-inside';
import { TrifoldOutside } from './trifold-outside';

const FORMAT = SCREEN_FORMATS.a4Landscape;

export const trifold = defineDesign<typeof trifoldSettings>({
    format: FORMAT,
    key: DesignKey.Trifold,
    purpose: DesignPurpose.Fold,
    screens: ({ menu, values }) => {
        const layout = insideLayout(menu, values);
        const side = { layout, menu, values };
        return [
            {
                content: <TrifoldOutside {...side} />,
                key: 'buitenkant',
                title: word('side_outside'),
            },
            {
                content: <TrifoldInside {...side} />,
                key: 'binnenkant',
                title: word('side_inside'),
            },
            ...extraScreens({ format: FORMAT, menu, placement: layout }),
        ];
    },
    sizeWord: 'size_a4_folded',
});
