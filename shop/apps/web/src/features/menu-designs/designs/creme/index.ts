import { SCREEN_FORMATS } from '../../format/screen-format';
import { type Design, DesignKey, DesignPurpose } from '../design';

export const creme: Design = {
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Creme,
    purpose: DesignPurpose.Tv,
    screens: () => [{ content: null, key: 'speciale-pizzas', title: '' }],
    sizeWord: 'size_tv',
};
