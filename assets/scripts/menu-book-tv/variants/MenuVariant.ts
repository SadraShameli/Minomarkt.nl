import type { ReactNode } from 'react';

import type { ScreenDraft } from '~/scripts/menu-book-tv/board';
import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type {
    MenuDesign,
    MenuIndex,
    MenuLabel,
    MenuVariantKey,
} from '~/scripts/menu-book-tv/menu';

import { ScreenPurpose } from '~/scripts/menu-book-tv/format';

export type ScreensListener = (screens: readonly ScreenDraft[]) => void;

export abstract class MenuVariant {
    abstract readonly key: MenuVariantKey;

    abstract readonly format: ScreenFormat;

    get purpose(): ScreenPurpose {
        return this.format.page === null
            ? ScreenPurpose.Tv
            : ScreenPurpose.Print;
    }

    get sizeLabel(): MenuLabel {
        return this.format.sizeLabel;
    }

    onlyKinds(_menu: MenuIndex, _design: MenuDesign): readonly string[] {
        return [];
    }

    abstract render(
        menu: MenuIndex,
        design: MenuDesign,
        onScreens: ScreensListener,
    ): ReactNode;
}
