import type { ReactNode } from 'react';

import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';

import { ScreenFrame } from '~/scripts/menu-book-tv/board';

import type { CategoryPlacement } from './LayoutConfig';

import {
    OverflowKey,
    OverflowKind,
    OverflowScreen,
    overflowPages,
} from './kit';
import { MenuVariant } from './MenuVariant';

export interface ComposedScreen {
    key: string;
    title: string;
    content: ReactNode;
}

export abstract class ComposedVariant<
    C extends CategoryPlacement,
> extends MenuVariant {
    render(menu: MenuIndex, design: MenuDesign): ReactNode {
        const config = this.config(design);
        const screens = [
            ...this.screens(menu, config),
            ...this.leftoverScreens(menu, config),
        ];

        return screens.map(({ content, key, title }, index) => (
            <ScreenFrame
                design={design}
                format={this.format}
                key={key}
                screenKey={key}
                title={`${design.title} ${index + 1}/${screens.length} · ${title}`}
            >
                {content}
            </ScreenFrame>
        ));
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
        return overflowPages(menu, config, this.format).map((page, index) => {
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
}
