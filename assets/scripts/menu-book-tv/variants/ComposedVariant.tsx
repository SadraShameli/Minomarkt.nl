import { type ReactNode, useLayoutEffect } from 'react';

import type { ScreenDraft } from '~/scripts/menu-book-tv/board';
import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';

import type { CategoryPlacement } from './LayoutConfig';

import {
    OverflowKey,
    OverflowKind,
    OverflowScreen,
    overflowPages,
} from './kit';
import { MenuVariant, type ScreensListener } from './MenuVariant';

export type ComposedScreen = ScreenDraft;

function ScreensReport({
    onScreens,
    screens,
}: {
    onScreens: ScreensListener;
    screens: readonly ScreenDraft[];
}) {
    useLayoutEffect(() => onScreens(screens), [onScreens, screens]);

    return null;
}

export abstract class ComposedVariant<
    C extends CategoryPlacement,
> extends MenuVariant {
    render(
        menu: MenuIndex,
        design: MenuDesign,
        onScreens: ScreensListener,
    ): ReactNode {
        const config = this.config(design);

        return (
            <ScreensReport
                onScreens={onScreens}
                screens={[
                    ...this.screens(menu, config),
                    ...this.leftoverScreens(menu, config),
                ]}
            />
        );
    }

    protected abstract config(design: MenuDesign): C;

    protected abstract screens(
        menu: MenuIndex,
        config: C,
    ): readonly ComposedScreen[];

    protected leftoverScreens(
        menu: MenuIndex,
        config: C,
    ): readonly ComposedScreen[] {
        return overflowPages(
            menu,
            this.leftoverPlacement(menu, config),
            this.format,
        ).map((page, index) => {
            const title = menu.title(page.categoryIds);

            return {
                key: OverflowKey.of(OverflowKind.Print, index),
                title,
                content: (
                    <OverflowScreen
                        format={this.format}
                        menu={menu}
                        page={page}
                        title={title}
                    />
                ),
            };
        });
    }

    protected leftoverPlacement(
        _menu: MenuIndex,
        config: C,
    ): CategoryPlacement {
        return config;
    }
}
