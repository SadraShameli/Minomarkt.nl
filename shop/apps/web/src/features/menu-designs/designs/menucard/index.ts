import type { menucardSettings } from '~/content/designs/menucard';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const menuCard = defineDesign<typeof menucardSettings>({
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.MenuCard,
    purpose: DesignPurpose.Print,
    screens: () => [{ content: null, key: 'voorkant', title: '' }],
    sizeWord: 'size_a4_portrait',
});
