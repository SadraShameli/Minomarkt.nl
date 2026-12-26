import { SCREEN_FORMATS } from '../../format/screen-format';
import { type Design, DesignKey, DesignPurpose } from '../design';

export const table: Design = {
    format: SCREEN_FORMATS.a5Portrait,
    key: DesignKey.Table,
    purpose: DesignPurpose.Print,
    screens: () => [{ content: null, key: 'grill', title: '' }],
    sizeWord: 'size_a5_portrait',
};
