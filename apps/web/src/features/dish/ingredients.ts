import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { nameList } from '~/lib/name-list';

export function ingredientsOf(
    { terms, descriptionIsIngredients }: Pick<Dish, 'terms' | 'descriptionIsIngredients'>,
    locale: Locale,
): string | null {
    const names = nameList(
        terms
            .filter(({ kind }) => kind === TermKind.Ingredient)
            .map(({ name }) => name),
        locale,
    );
    return names === '' || descriptionIsIngredients ? null : names;
}
