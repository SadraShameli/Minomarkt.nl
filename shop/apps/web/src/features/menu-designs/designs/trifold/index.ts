import type { trifoldSettings } from '~/content/designs/trifold';

import { SCREEN_FORMATS } from '../../format/screen-format';
import { DesignKey, DesignPurpose, defineDesign } from '../design';

export const trifold = defineDesign<typeof trifoldSettings>({
    format: SCREEN_FORMATS.a4Landscape,
    key: DesignKey.Trifold,
    purpose: DesignPurpose.Fold,
    screens: () => [{ content: null, key: 'buitenkant', title: '' }],
    sizeWord: 'size_a4_folded',
});
