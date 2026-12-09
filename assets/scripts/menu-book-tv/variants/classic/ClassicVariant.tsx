import type { ReactNode } from 'react';

import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { MenuVariant } from '~/scripts/menu-book-tv/variants/MenuVariant';

import { ClassicScreens } from './ClassicScreens';

export class ClassicVariant extends MenuVariant {
    readonly key = MenuVariantKey.Classic;

    readonly format = ScreenFormat.Tv;

    render(menu: MenuIndex, design: MenuDesign): ReactNode {
        return (
            <ClassicScreens design={design} format={this.format} menu={menu} />
        );
    }
}
