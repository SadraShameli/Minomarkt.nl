import { SCREEN_FORMATS } from '../../format/screen-format';
import { type Design, DesignKey, DesignPurpose } from '../design';

export const trifold: Design = {
    format: SCREEN_FORMATS.a4Landscape,
    key: DesignKey.Trifold,
    purpose: DesignPurpose.Fold,
    screens: () => [{ content: null, key: 'buitenkant', title: '' }],
    sizeWord: 'size_a4_folded',
};
