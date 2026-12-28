import { TermKind } from '@minomarkt/shared/values/catalogue';

import type { ShownDish } from '~/features/menu/shown-dish';

import type { DishInList } from './dish-list';

export function cardOfDish({
    categoryIds: _categoryIds,
    tags: _tags,
    terms,
    ...dish
}: DishInList): ShownDish {
    return {
        ...dish,
        terms: terms
            .filter(({ kind }) => kind === TermKind.Allergen)
            .map(({ id, kind, name }) => ({ id, kind, name })),
    };
}
