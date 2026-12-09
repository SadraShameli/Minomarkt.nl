import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import { TrifoldList, type TrifoldText } from './TrifoldField';

export class TrifoldConfig extends LayoutConfig<TrifoldList, TrifoldText> {
    protected readonly boxedFields = [
        TrifoldList.MiddlePanelProducts,
        TrifoldList.RightBoxProducts,
    ];

    protected readonly categoryFields = [
        TrifoldList.FlapCategories,
        TrifoldList.LeftCategories,
        TrifoldList.MiddleCategories,
        TrifoldList.RightCategories,
    ];
}
