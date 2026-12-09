import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import {
    BOXED_PRODUCT_LISTS,
    CATEGORY_LISTS,
    CremeList,
    type CremeText,
} from './CremeField';

export class CremeConfig extends LayoutConfig<CremeList, CremeText> {
    protected readonly boxedFields = BOXED_PRODUCT_LISTS;

    protected readonly categoryFields = CATEGORY_LISTS;
}
