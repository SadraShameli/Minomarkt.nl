import type { ReactNode } from 'react';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type {
    MenuDesign,
    MenuIndex,
    MenuVariantKey,
} from '~/scripts/menu-book-tv/menu';

export abstract class MenuVariant {
    abstract readonly key: MenuVariantKey;

    abstract readonly format: ScreenFormat;

    abstract render(menu: MenuIndex, design: MenuDesign): ReactNode;
}
