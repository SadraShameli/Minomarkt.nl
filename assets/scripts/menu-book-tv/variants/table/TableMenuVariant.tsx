import type { MenuDesign, MenuIndex } from '~/scripts/menu-book-tv/menu';
import type { ComposedScreen } from '~/scripts/menu-book-tv/variants/ComposedVariant';

import { ScreenFormat } from '~/scripts/menu-book-tv/format';
import { MenuLabel, MenuVariantKey } from '~/scripts/menu-book-tv/menu';
import { ComposedVariant } from '~/scripts/menu-book-tv/variants/ComposedVariant';
import { unplacedCategories } from '~/scripts/menu-book-tv/variants/kit';

import { TableGrill } from './screens/TableGrill';
import { TableKapsalon } from './screens/TableKapsalon';
import { TableConfig } from './TableConfig';
import { TableList } from './TableField';

export class TableMenuVariant extends ComposedVariant<TableConfig> {
    readonly key = MenuVariantKey.Table;

    readonly format = ScreenFormat.A5Portrait;

    override onlyKinds(menu: MenuIndex, design: MenuDesign): readonly string[] {
        const config = this.config(design);

        return unplacedCategories(menu, config).length === 0
            ? []
            : menu
                  .categoriesById([...config.placedCategories])
                  .map(({ name }) => name);
    }

    protected config(design: MenuDesign): TableConfig {
        return new TableConfig(design.values);
    }

    protected screens(
        menu: MenuIndex,
        config: TableConfig,
    ): readonly ComposedScreen[] {
        return [
            {
                key: 'grill',
                title:
                    menu.title(config.list(TableList.GrillCategories)) ||
                    menu.labels.text(MenuLabel.TableGrillCard),
                content: <TableGrill config={config} menu={menu} />,
            },
            {
                key: 'kapsalon',
                title:
                    menu.title(config.list(TableList.KapsalonCategories)) ||
                    menu.labels.text(MenuLabel.TableKapsalonCard),
                content: <TableKapsalon config={config} menu={menu} />,
            },
        ];
    }

    protected override leftoverScreens(): readonly ComposedScreen[] {
        return [];
    }
}
