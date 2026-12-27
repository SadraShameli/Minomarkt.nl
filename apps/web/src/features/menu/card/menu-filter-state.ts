import type { Id } from '@minomarkt/shared/shapes/basics';
import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { createMultiParser, parseAsString } from 'nuqs/server';

import { isSameList, splitValues } from '~/features/menu/catalogue/selection';

import type { Translator } from '~/lib/i18n/translator';

import type { CardCategory } from './card-data';

const MenuParameter = {
    Labels: '_menu_labels',
    Word: '_menu_search',
} as const;

export interface CardFilter {
    readonly foundIds: readonly Id[] | null;
    readonly labels: readonly DishLabel[];
}

export interface CardResult {
    readonly clearLabel: string;
    readonly count: number;
    readonly text: string;
}

const LABELS = Object.values(DishLabel);

export const MENU_FILTER_PARSERS = {
    labels: createMultiParser<DishLabel[]>({
        eq: isSameList,
        parse: (values) => {
            const asked = splitValues(values.join(','));
            return LABELS.filter((label) => asked.includes(label));
        },
        serialize: (labels) => (labels.length === 0 ? [] : [labels.join(',')]),
    }).withDefault([]),
    word: parseAsString.withDefault(''),
};

export const MENU_FILTER_KEYS = {
    labels: MenuParameter.Labels,
    word: MenuParameter.Word,
} as const;

export function pressLabel(
    labels: readonly DishLabel[],
    pressed: DishLabel,
): DishLabel[] {
    return LABELS.filter((label) =>
        label === pressed ? !labels.includes(label) : labels.includes(label),
    );
}

export function isFiltering({ foundIds, labels }: CardFilter): boolean {
    return foundIds !== null || labels.length > 0;
}

export function filterCard(
    categories: readonly CardCategory[],
    { foundIds, labels }: CardFilter,
): CardCategory[] {
    const found = foundIds === null ? null : new Set(foundIds);
    return categories
        .map((category) => ({
            ...category,
            dishes: category.dishes.filter(
                (dish) =>
                    (found === null || found.has(dish.id)) &&
                    labels.every((label) => dish.labels.includes(label)),
            ),
        }))
        .filter(({ dishes }) => dishes.length > 0);
}

export function cardResult(
    shown: readonly CardCategory[],
    { labels }: Pick<CardFilter, 'labels'>,
    t: Translator<'common'>,
): CardResult {
    const count = new Set(
        shown.flatMap(({ dishes }) => dishes.map(({ id }) => id)),
    ).size;
    return {
        clearLabel: t(labels.length > 0 ? 'clearFilters' : 'clearWord'),
        count,
        text: t('count.dishes', { count }),
    };
}
