import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type { MenuDesign, MenuLabel } from '~/scripts/menu-book-tv/menu';

import { ScreenPurpose } from '~/scripts/menu-book-tv/format';

import type { BoardScreen } from './BoardScreen';

export class DesignScreens {
    constructor(
        readonly design: MenuDesign,
        readonly purpose: ScreenPurpose,
        readonly format: ScreenFormat,
        readonly sizeLabel: MenuLabel,
        readonly screens: readonly BoardScreen[],
        readonly onlyKinds: readonly string[],
    ) {}

    get key(): string {
        return this.design.key;
    }

    get title(): string {
        return this.design.title;
    }

    get isForTv(): boolean {
        return this.purpose === ScreenPurpose.Tv;
    }
}
