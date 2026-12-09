import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import {
    BACK_COLUMNS,
    GrillMenuList,
    type GrillMenuText,
} from './GrillMenuField';

export class GrillMenuConfig extends LayoutConfig<
    GrillMenuList,
    GrillMenuText
> {
    protected readonly boxedFields = [];

    protected readonly categoryFields = [
        GrillMenuList.FrontCategories,
        ...BACK_COLUMNS,
    ];
}
