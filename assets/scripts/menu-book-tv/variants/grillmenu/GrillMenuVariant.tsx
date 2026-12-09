import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ComposedScreen } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuLabel, MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { ComposedVariant } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { GrillMenuConfig } from './GrillMenuConfig';
import { GrillMenuBack } from './screens/GrillMenuBack';
import { GrillMenuFront } from './screens/GrillMenuFront';

export class GrillMenuVariant extends ComposedVariant<GrillMenuConfig> {
    readonly key = MenuVariantKey.GrillMenu;

    readonly format = ScreenFormat.A4Portrait;

    protected config(design: MenuDesign): GrillMenuConfig {
        return new GrillMenuConfig(design.values);
    }

    protected screens(
        menu: MenuIndex,
        config: GrillMenuConfig,
    ): readonly ComposedScreen[] {
        return [
            {
                key: 'voorkant',
                title: menu.labels.text(MenuLabel.SideFront),
                content: <GrillMenuFront config={config} menu={menu} />,
            },
            {
                key: 'achterkant',
                title: menu.labels.text(MenuLabel.SideBack),
                content: <GrillMenuBack config={config} menu={menu} />,
            },
        ];
    }
}
