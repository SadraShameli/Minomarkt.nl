import type { classicSettings } from '~/content/designs/classic';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';

import { defineDesign, DesignKey, DesignPurpose } from '~/features/menu-designs/designs/design';
import { MeasuredScreens } from './measured-screens';

export const classic = defineDesign<typeof classicSettings>({
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Classic,
    MeasuredScreens,
    purpose: DesignPurpose.Tv,
    sizeWord: 'size_tv',
});
