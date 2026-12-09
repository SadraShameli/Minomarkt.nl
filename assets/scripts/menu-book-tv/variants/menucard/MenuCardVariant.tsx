import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ComposedScreen } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuLabel, MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { ComposedVariant } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { MenuCardConfig } from './MenuCardConfig';
import { MenuCardText } from './MenuCardField';
import { MenuCardBack } from './screens/MenuCardBack';
import { MenuCardCover } from './screens/MenuCardCover';
import { MenuCardGrill } from './screens/MenuCardGrill';
import { MenuCardPizza } from './screens/MenuCardPizza';

export class MenuCardVariant extends ComposedVariant<MenuCardConfig> {
    readonly key = MenuVariantKey.MenuCard;

    readonly format = ScreenFormat.A4Portrait;

    protected config(design: MenuDesign): MenuCardConfig {
        return new MenuCardConfig(design.values);
    }

    protected screens(
        menu: MenuIndex,
        config: MenuCardConfig,
    ): readonly ComposedScreen[] {
        return [
            {
                key: 'voorkant',
                title: menu.labels.text(MenuLabel.SideFront),
                content: <MenuCardCover config={config} menu={menu} />,
            },
            {
                key: 'pizza',
                title: config.text(MenuCardText.PizzaTitle),
                content: <MenuCardPizza config={config} menu={menu} />,
            },
            {
                key: 'grill',
                title: config.text(MenuCardText.GrillTitle),
                content: <MenuCardGrill config={config} menu={menu} />,
            },
            {
                key: 'achterkant',
                title: menu.labels.text(MenuLabel.SideBack),
                content: <MenuCardBack config={config} menu={menu} />,
            },
        ];
    }
}
