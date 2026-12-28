import type { SearchParams } from 'nuqs/server';

import { Parameter } from './parameters';

const LIST_PARAMETERS: ReadonlySet<string> = new Set([
    Parameter.Allergen,
    Parameter.Category,
    Parameter.Ingredient,
    Parameter.Kind,
    Parameter.Label,
    Parameter.Page,
    Parameter.Topic,
    Parameter.Word,
]);

export const NOTHING_ASKED: Promise<SearchParams> = Promise.resolve({});

export function listQuestion(search: string): string {
    const names = [...new URLSearchParams(search).keys()];
    return names.some((name) => LIST_PARAMETERS.has(name))
        ? search.replace(/^\?/, '')
        : '';
}

export function isSameForEverybody(question: string): boolean {
    return [...new URLSearchParams(question).keys()].every(
        (name) => name !== Parameter.Word && LIST_PARAMETERS.has(name),
    );
}

export function searchOf(asked: SearchParams): string {
    return new URLSearchParams(
        Object.entries(asked).flatMap(([name, value]) =>
            [value ?? []].flat().map((one) => [name, one]),
        ),
    ).toString();
}

export function parametersOf(question: string): SearchParams {
    const parameters = new URLSearchParams(question);
    return Object.fromEntries(
        [...new Set(parameters.keys())].map((name) => {
            const values = parameters.getAll(name);
            return [name, values.length === 1 ? values[0] : values];
        }),
    );
}
