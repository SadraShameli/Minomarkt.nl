import type { cremeSettings } from '~/content/designs/creme';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const creme = defineDesign<typeof cremeSettings>({
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Creme,
    purpose: DesignPurpose.Tv,
    screens: () => [{ content: null, key: 'speciale-pizzas', title: '' }],
    sizeWord: 'size_tv',
});
