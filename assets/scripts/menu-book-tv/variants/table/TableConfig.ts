import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { TableList, type TableText } from './TableField';

export class TableConfig extends LayoutConfig<TableList, TableText> {
    protected readonly boxedFields = [
        TableList.GrillBoxProducts,
        TableList.KapsalonBoxProducts,
    ];

    protected readonly categoryFields = [
        TableList.GrillCategories,
        TableList.KapsalonCategories,
        TableList.SecondCategories,
        TableList.DrinksCategories,
    ];
}
