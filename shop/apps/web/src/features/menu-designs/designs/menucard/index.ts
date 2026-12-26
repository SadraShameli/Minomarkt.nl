import { SCREEN_FORMATS } from '../../format/screen-format';
import { type Design, DesignKey, DesignPurpose } from '../design';

export const menuCard: Design = {
    format: SCREEN_FORMATS.a4Portrait,
    key: DesignKey.MenuCard,
    purpose: DesignPurpose.Print,
    screens: () => [{ content: null, key: 'voorkant', title: '' }],
    sizeWord: 'size_a4_portrait',
};
