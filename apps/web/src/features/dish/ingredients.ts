import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { TermKind } from '@minomarkt/shared/values/catalogue';

const LIST_END = /[\s.]+$/;

function asList(text: string): string {
    return text
        .toLocaleLowerCase('nl')
        .split(/,|\ben\b/)
        .map((part) => part.replace(LIST_END, '').trim())
        .join(',');
}

export function ingredientsOf({
    description,
    terms,
    text,
}: Pick<Dish, 'description' | 'terms' | 'text'>): string | null {
    const names = terms
        .filter(({ kind }) => kind === TermKind.Ingredient)
        .map(({ name }) => name)
        .join(', ');
    return names === '' || asList(names) === asList(description || text)
        ? null
        : names;
}
