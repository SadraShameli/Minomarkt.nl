import type { cremeSettings } from '~/content/designs/creme';

import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';
import { cremeScreens } from './screens';

export const creme = defineDesign<typeof cremeSettings>({
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Creme,
    purpose: DesignPurpose.Tv,
    screens: cremeScreens,
    sizeWord: 'size_tv',
});
