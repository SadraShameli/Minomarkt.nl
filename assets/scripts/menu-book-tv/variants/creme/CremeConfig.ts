import { LayoutConfig } from '~/scripts/menu-book-tv/variants/LayoutConfig';

import {
    BOXED_PRODUCT_LISTS,
    CATEGORY_LISTS,
    CremeList,
    type CremeText,
    TRIO_COLUMNS,
} from './CremeField';

export class CremeConfig extends LayoutConfig<CremeList, CremeText> {
    protected readonly boxedFields = BOXED_PRODUCT_LISTS;

    protected readonly categoryFields = CATEGORY_LISTS;

    override list(field: CremeList): readonly number[] {
        return super.list(
            field === this.freeDrinksColumn
                ? CremeList.DrinksCategories
                : field,
        );
    }

    private get freeDrinksColumn(): CremeList | undefined {
        const isFilled = (field: CremeList): boolean =>
            super.list(field).length > 0;
        const placed = new Set(
            CATEGORY_LISTS.flatMap((field) => super.list(field)),
        );
        if (
            super.list(CremeList.DrinksCategories).some((id) => placed.has(id))
        ) {
            return undefined;
        }

        return TRIO_COLUMNS.filter((columns) => columns.some(isFilled))
            .at(-1)
            ?.find((field) => !isFilled(field));
    }
}
