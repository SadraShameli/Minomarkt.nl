import type { grillmenuSettings } from '~/content/designs/grillmenu';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const grillMenu = defineDesign<typeof grillmenuSettings>({
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.GrillMenu,
    purpose: DesignPurpose.Print,
    screens: () => [{ content: null, key: 'voorkant', title: '' }],
    sizeWord: 'size_a4_portrait',
});
