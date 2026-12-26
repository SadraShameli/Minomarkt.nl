import type { classicSettings } from '~/content/designs/classic';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const classic = defineDesign<typeof classicSettings>({
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Classic,
    purpose: DesignPurpose.Tv,
    screens: () => [{ content: null, key: '1', title: '' }],
    sizeWord: 'size_tv',
});
