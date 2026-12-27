import { FileType } from '~/features/menu-designs/format/file-type';
import { ScreenTheme } from '~/features/menu-designs/format/screen-format';

import type { AskedPage } from './design-page';

export interface MenuFile extends AskedPage {
    readonly type: FileType;
}

export function menuFileName({
    address,
    screens,
    theme,
    type,
}: MenuFile): string {
    const parts = [
        'menu',
        address,
        ...(type === FileType.Png ? screens : []),
        ...(theme === ScreenTheme.Dark ? ['donker'] : []),
    ];
    return `${parts.join('-')}.${type}`;
}
