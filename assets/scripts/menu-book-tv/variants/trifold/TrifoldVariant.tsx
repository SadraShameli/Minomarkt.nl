import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ComposedScreen } from '~/scripts/menu-book-tv/variants/ComposedVariant';
import type { CategoryPlacement } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { ScreenFormat, ScreenPurpose } from '~/scripts/menu-book-tv/format';
import { MenuLabel, MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { ComposedVariant } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { InsideLayout } from './InsideLayout';
import { TrifoldInside } from './screens/TrifoldInside';
import { TrifoldOutside } from './screens/TrifoldOutside';
import { TrifoldConfig } from './TrifoldConfig';

export class TrifoldVariant extends ComposedVariant<TrifoldConfig> {
    readonly key = MenuVariantKey.Trifold;

    readonly format = ScreenFormat.A4Landscape;

    override get purpose(): ScreenPurpose {
        return ScreenPurpose.Fold;
    }

    override get sizeLabel(): MenuLabel {
        return MenuLabel.SizeA4Folded;
    }

    protected config(design: MenuDesign): TrifoldConfig {
        return new TrifoldConfig(design.values);
    }

    protected screens(
        menu: MenuIndex,
        config: TrifoldConfig,
    ): readonly ComposedScreen[] {
        const layout = new InsideLayout(menu, config);

        return [
            {
                key: 'buitenkant',
                title: menu.labels.text(MenuLabel.SideOutside),
                content: (
                    <TrifoldOutside
                        config={config}
                        layout={layout}
                        menu={menu}
                    />
                ),
            },
            {
                key: 'binnenkant',
                title: menu.labels.text(MenuLabel.SideInside),
                content: (
                    <TrifoldInside
                        config={config}
                        layout={layout}
                        menu={menu}
                    />
                ),
            },
        ];
    }

    protected override leftoverPlacement(
        menu: MenuIndex,
        config: TrifoldConfig,
    ): CategoryPlacement {
        return new InsideLayout(menu, config);
    }
}
