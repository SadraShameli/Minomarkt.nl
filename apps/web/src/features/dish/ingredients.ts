import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import { nameList } from '~/lib/name-list';

const HALAL = 'halal';

export function isHalal({ terms }: Pick<Dish, 'terms'>): boolean {
    return terms.some(
        ({ address, kind }) => kind === TermKind.Diet && address === HALAL,
    );
}

export function ingredientsOf(
    {
        descriptionIsIngredients,
        terms,
    }: Pick<Dish, 'descriptionIsIngredients' | 'terms'>,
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
