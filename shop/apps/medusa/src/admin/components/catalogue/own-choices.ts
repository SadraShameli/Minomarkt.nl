import type { DishChoicesForOwner } from '../../../workflows/catalogue/read/read-dish-choices.ts';
import type { SaveDishChoicesBody } from '../../../workflows/catalogue/save-dish-choices.ts';
import type { WrongField } from './catalogue-client.ts';

const FIELD_OF_CHOICE = /^choices\.(\d+)\.(\w+)$/;

export interface OwnValues {
    readonly available: boolean | null;
    readonly label: string | null;
    readonly price_cents: number | null;
    readonly stock: number | null;
}

export interface DishChoiceValues {
    readonly group_ids: readonly string[];
    readonly own: Readonly<
        Record<string, Readonly<Record<string, Partial<OwnValues>>>>
    >;
}

type WantedChoice = SaveDishChoicesBody['choices'][number];

export const AS_IN_GROUP: OwnValues = {
    available: null,
    label: null,
    price_cents: null,
    stock: null,
};

export function ownName(groupId: string, choiceId: string): string {
    return `own.${groupId}.${choiceId}`;
}

export function valuesOf({ groups }: DishChoicesForOwner): DishChoiceValues {
    return {
        group_ids: groups.map(({ id }) => id),
        own: Object.fromEntries(
            groups.map(({ choices, id }) => [
                id,
                Object.fromEntries(
                    choices.map(({ id: choiceId, own }) => [
                        choiceId,
                        {
                            available: own.available,
                            label: own.label,
                            price_cents: own.priceCents,
                            stock: own.stock,
                        },
                    ]),
                ),
            ]),
        ),
    };
}

export function toBody(
    { groups, state }: DishChoicesForOwner,
    { group_ids, own }: DishChoiceValues,
): SaveDishChoicesBody {
    const stored = new Map(
        groups
            .flatMap(({ choices }) => choices)
            .map((choice) => [choice.id, choice.own.stock]),
    );
    return {
        choices: group_ids.flatMap((groupId) =>
            Object.entries(own[groupId] ?? {}).map(
                ([choice_id, typed]): WantedChoice => {
                    const { stock = null } = typed;
                    const seen = stored.get(choice_id) ?? null;
                    return {
                        available: typed.available ?? null,
                        choice_id,
                        label: typed.label ?? null,
                        price_cents: typed.price_cents ?? null,
                        ...(stock !== seen && { seen_stock: seen, stock }),
                    };
                },
            ),
        ),
        group_ids: [...group_ids],
        state,
    };
}

export function toFormField(
    { isEmpty, name }: WrongField,
    { choices }: SaveDishChoicesBody,
    { own }: DishChoiceValues,
): WrongField {
    const [, index, field] = FIELD_OF_CHOICE.exec(name) ?? [];
    const choiceId = choices[Number(index)]?.choice_id;
    const groupId = Object.keys(own).find(
        (id) => choiceId !== undefined && own[id]?.[choiceId] !== undefined,
    );
    return {
        isEmpty,
        name:
            groupId === undefined || choiceId === undefined
                ? 'group_ids'
                : `${ownName(groupId, choiceId)}.${field}`,
    };
}
