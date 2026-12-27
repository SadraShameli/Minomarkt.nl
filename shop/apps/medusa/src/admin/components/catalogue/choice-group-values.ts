import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

import type { ChoiceGroupForOwner } from '../../../workflows/catalogue/read/read-choice-groups.ts';

export const LONGEST_LINE = 255;

export interface ChoiceValues {
    allergen_ids: string[];
    available: boolean;
    held: number;
    id: string | null;
    ingredient_id: string | null;
    key: string;
    label: string | null;
    preselected: boolean;
    price_cents: number | null;
    short_text: string | null;
    stock: number | null;
}

export interface ChoiceGroupValues {
    choices: ChoiceValues[];
    help_text: string | null;
    kind: ChoiceKind;
    maximum: number | null;
    minimum: number | null;
    required: boolean;
    shown_when: { choice_ids: string[]; group_id: string } | null;
    staff_name: string | null;
    title: string | null;
}

export const EMPTY_GROUP: ChoiceGroupValues = {
    choices: [],
    help_text: null,
    kind: ChoiceKind.Single,
    maximum: 1,
    minimum: 0,
    required: false,
    shown_when: null,
    staff_name: null,
    title: null,
};

export function newChoice(): ChoiceValues {
    return {
        allergen_ids: [],
        available: true,
        held: 0,
        id: null,
        ingredient_id: null,
        key: crypto.randomUUID(),
        label: null,
        preselected: false,
        price_cents: 0,
        short_text: null,
        stock: null,
    };
}

export function toValues(group: ChoiceGroupForOwner): ChoiceGroupValues {
    return {
        choices: group.choices.map((choice) => ({
            allergen_ids: [...choice.allergen_ids],
            available: choice.available,
            held: choice.held,
            id: choice.id,
            ingredient_id: choice.ingredient_id,
            key: choice.id,
            label: choice.label,
            preselected: choice.preselected,
            price_cents: choice.price_cents,
            short_text: choice.short_text,
            stock: choice.stock,
        })),
        help_text: group.help_text,
        kind: group.kind,
        maximum: group.maximum,
        minimum: group.minimum,
        required: group.required,
        shown_when: group.shown_when && {
            choice_ids: [...group.shown_when.choice_ids],
            group_id: group.shown_when.group_id,
        },
        staff_name: group.staff_name,
        title: group.title,
    };
}

export function toInput(
    { choices, maximum, ...values }: ChoiceGroupValues,
    seen: ChoiceGroupForOwner | null,
) {
    return {
        ...values,
        choices: choices.map(({ held, key, stock, ...choice }) => {
            const old = seen?.choices.find(({ id }) => id === choice.id);
            const seenStock = old?.stock ?? null;
            return stock === seenStock
                ? choice
                : { ...choice, seen_stock: seenStock, stock };
        }),
        maximum: values.kind === ChoiceKind.Single ? 1 : maximum,
    };
}
