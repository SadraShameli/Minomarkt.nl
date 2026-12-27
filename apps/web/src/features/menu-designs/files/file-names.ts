import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

import {
    FileType,
    ScreenTheme,
} from '~/features/menu-designs/format/screen-format';

import type { AskedPage } from './design-page';

export interface MenuFile extends AskedPage {
    readonly type: FileType;
}

export function menuFileName({
    address,
    locale,
    screens,
    theme,
    type,
}: MenuFile): string {
    const parts = [
        'menu',
        address,
        ...(type === FileType.Png ? screens : []),
        ...(theme === ScreenTheme.Dark ? ['donker'] : []),
        ...(locale === DEFAULT_LOCALE ? [] : [locale]),
    ];
    return `${parts.join('-')}.${type}`;
}
