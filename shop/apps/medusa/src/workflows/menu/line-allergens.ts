import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type {
    OrderedChoices,
    Term,
} from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { toTerm } from './read-catalogue.ts';

export interface LineToCheck {
    readonly choices: OrderedChoices;
    readonly dishId: string | null;
    readonly id: string;
}

export interface LineAllergens {
    readonly allergens: Term[];
    readonly checked: boolean;
}

export interface KnownAllergens {
    readonly allergens: readonly Term[];
    readonly choices: ReadonlyMap<string, readonly string[]>;
    readonly dishes: ReadonlyMap<
        string,
        { readonly checked: boolean; readonly termIds: readonly string[] }
    >;
}

const LinkedTerms = z
    .array(z.object({ id: z.string() }).nullable())
    .nullish()
    .transform((terms) => (terms ?? []).flatMap((term) => term?.id ?? []));

const DishWithTerms = z.object({
    id: z.string(),
    dish_details: z
        .object({ allergens_checked_at: z.unknown() })
        .nullish(),
    dish_terms: LinkedTerms,
});

const ChoiceWithTerms = z.object({ id: z.string(), dish_terms: LinkedTerms });

export function allergensOfLine(
    { choices, dishId }: LineToCheck,
    known: KnownAllergens,
): LineAllergens {
    const dish = dishId === null ? undefined : known.dishes.get(dishId);
    const chosen = choices.map(({ choiceId }) =>
        choiceId === null ? undefined : known.choices.get(choiceId),
    );
    const termIds = new Set([
        ...(dish?.termIds ?? []),
        ...chosen.flatMap((ids) => ids ?? []),
    ]);
    return {
        allergens: known.allergens.filter(({ id }) => termIds.has(id)),
        checked:
            dish?.checked === true &&
            chosen.every((ids) => ids !== undefined),
    };
}

async function readDishes(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<KnownAllergens['dishes']> {
    if (ids.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: [
                'id',
                'dish_details.allergens_checked_at',
                'dish_terms.id',
            ],
            filters: { id: [...ids] },
        });
    return new Map(
        z
            .array(DishWithTerms)
            .parse(data)
            .map(({ dish_details, dish_terms, id }) => [
                id,
                {
                    checked: Boolean(dish_details?.allergens_checked_at),
                    termIds: dish_terms,
                },
            ]),
    );
}

async function readChoices(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<KnownAllergens['choices']> {
    if (ids.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'choice',
            fields: ['id', 'dish_terms.id'],
            filters: { id: [...ids] },
        });
    return new Map(
        z
            .array(ChoiceWithTerms)
            .parse(data)
            .map(({ dish_terms, id }) => [id, dish_terms]),
    );
}

export async function readAllergens(scope: MedusaContainer): Promise<Term[]> {
    const terms = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(
            { kind: TermKind.Allergen },
            { order: { position: 'ASC', name: 'ASC' } },
        );
    return terms.map(toTerm);
}

export async function lineAllergens(
    scope: MedusaContainer,
    lines: readonly LineToCheck[],
): Promise<ReadonlyMap<string, LineAllergens>> {
    const dishIds = new Set(lines.flatMap(({ dishId }) => dishId ?? []));
    const choiceIds = new Set(
        lines.flatMap(({ choices }) =>
            choices.flatMap(({ choiceId }) => choiceId ?? []),
        ),
    );
    const [allergens, choices, dishes] = await Promise.all([
        readAllergens(scope),
        readChoices(scope, [...choiceIds]),
        readDishes(scope, [...dishIds]),
    ]);
    const known: KnownAllergens = { allergens, choices, dishes };
    return new Map(
        lines.map((line) => [line.id, allergensOfLine(line, known)]),
    );
}
