import { SCREEN_FORMATS } from '../../format/screen-format';
import { type Design, DesignKey, DesignPurpose } from '../design';

export const classic: Design = {
    format: SCREEN_FORMATS.tv,
    key: DesignKey.Classic,
    purpose: DesignPurpose.Tv,
    screens: () => [{ content: null, key: '1', title: '' }],
    sizeWord: 'size_tv',
};
