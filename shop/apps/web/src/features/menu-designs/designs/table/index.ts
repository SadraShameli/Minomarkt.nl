import type { tableSettings } from '~/content/designs/table';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const table = defineDesign<typeof tableSettings>({
    format: SCREEN_FORMATS.a5Portrait,
    key: DesignKey.Table,
    purpose: DesignPurpose.Print,
    screens: () => [{ content: null, key: 'grill', title: '' }],
    sizeWord: 'size_a5_portrait',
});
