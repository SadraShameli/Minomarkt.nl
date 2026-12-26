import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import type { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishTerm } from '../../../modules/dish/models/dish-term.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { stateOf } from '../state-of.ts';

export interface StoredTerm {
    readonly address: string;
    readonly description: string | null;
    readonly drawing: string | null;
    readonly id: string;
    readonly kind: TermKind;
    readonly name: string;
    readonly position: number;
}

export interface TermUse {
    readonly choices: readonly (NamedPerson & { readonly groupId: string })[];
    readonly dishes: readonly NamedPerson[];
}

export interface ListedTerm extends StoredTerm {
    readonly choiceCount: number;
    readonly dishCount: number;
}

export interface TermForOwner extends StoredTerm, TermUse {
    readonly state: string;
}

const manyOf = <Row extends z.ZodType>(row: Row) =>
    z
        .array(row.nullable())
        .nullish()
        .transform((rows) => (rows ?? []).filter((one) => one !== null));

const UsedTerm = z.object({
    choices: manyOf(
        z.object({ group_id: z.string(), id: z.string(), label: z.string() }),
    ),
    id: z.string(),
    products: manyOf(z.object({ id: z.string(), title: z.string() })),
});

function toStoredTerm(row: InferTypeOf<typeof DishTerm>): StoredTerm {
    return {
        address: row.address,
        description: row.description,
        drawing: row.drawing,
        id: row.id,
        kind: row.kind,
        name: row.name,
        position: row.position,
    };
}

export async function readTermUse(
    scope: MedusaContainer,
    termIds: readonly string[],
): Promise<ReadonlyMap<string, TermUse>> {
    if (termIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'dish_term',
            fields: [
                'id',
                'choices.id',
                'choices.group_id',
                'choices.label',
                'products.id',
                'products.title',
            ],
            filters: { id: [...termIds] },
        });
    return new Map(
        z
            .array(UsedTerm)
            .parse(data)
            .map(({ choices, id, products }) => [
                id,
                {
                    choices: choices.map((choice) => ({
                        groupId: choice.group_id,
                        id: choice.id,
                        name: choice.label,
                    })),
                    dishes: products.map((dish) => ({
                        id: dish.id,
                        name: dish.title,
                    })),
                },
            ]),
    );
}

export async function readStoredTerm(
    scope: MedusaContainer,
    termId: string,
): Promise<StoredTerm> {
    const [row] = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms({ id: termId });
    return row ? toStoredTerm(row) : throwProblem(ProblemCode.NotFound, {});
}

export async function readTerm(
    scope: MedusaContainer,
    termId: string,
): Promise<TermForOwner> {
    const term = await readStoredTerm(scope, termId);
    const use = (await readTermUse(scope, [termId])).get(termId);
    return {
        ...term,
        choices: use?.choices ?? [],
        dishes: use?.dishes ?? [],
        state: stateOf(term),
    };
}

export async function readTermList(
    scope: MedusaContainer,
): Promise<ListedTerm[]> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(
            {},
            { order: { kind: 'ASC', position: 'ASC', name: 'ASC' } },
        );
    const use = await readTermUse(
        scope,
        rows.map(({ id }) => id),
    );
    return rows.map((row) => ({
        ...toStoredTerm(row),
        choiceCount: use.get(row.id)?.choices.length ?? 0,
        dishCount: use.get(row.id)?.dishes.length ?? 0,
    }));
}
