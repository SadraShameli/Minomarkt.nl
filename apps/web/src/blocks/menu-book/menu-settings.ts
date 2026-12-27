import * as z from 'zod';

import type { MenuCardSettings } from '~/features/menu/card';
import type { ContentBlock } from '~/server/content-view';

export const MENU_BOOK = 'menu-book';

export const SelectionMode = {
    Automatic: 'automatic',
    Manual: 'manual',
} as const;

export type SelectionMode = (typeof SelectionMode)[keyof typeof SelectionMode];

const Ids = z
    .array(z.string())
    .nullish()
    .transform((ids) => ids ?? []);

const ShownUnlessOff = z
    .boolean()
    .nullish()
    .transform((isShown) => isShown !== false);

const Values = z.object({
    categories: z
        .array(
            z.object({
                category: z.string().nullish(),
                columnGroup: z.string().nullish(),
                dishes: Ids,
                extraGroups: Ids,
            }),
        )
        .nullish(),
    selectionMode: z.enum(SelectionMode).nullish(),
    showAllergens: ShownUnlessOff,
    showIngredients: ShownUnlessOff,
});

export function menuSettings(block: ContentBlock): MenuCardSettings {
    const { categories, selectionMode, showAllergens, showIngredients } =
        Values.parse(block);
    const chosen =
        selectionMode === SelectionMode.Manual
            ? (categories ?? []).flatMap(
                  ({ category, columnGroup, dishes, extraGroups }) =>
                      category
                          ? [
                                {
                                    categoryId: category,
                                    columnGroupId: (columnGroup ?? '') || null,
                                    dishIds: dishes,
                                    extraGroupIds: extraGroups,
                                },
                            ]
                          : [],
              )
            : [];
    return {
        categories: chosen.length === 0 ? null : chosen,
        showsAllergens: showAllergens,
        showsIngredients: showIngredients,
    };
}
