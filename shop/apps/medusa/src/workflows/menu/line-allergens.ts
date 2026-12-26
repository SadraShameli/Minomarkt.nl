import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { toTerm } from './read-catalogue.ts';

const WithTerms = z.array(
    z.object({
        id: z.string(),
        dish_terms: z
            .array(z.object({ id: z.string() }).nullable())
            .nullish()
            .transform((terms) =>
                (terms ?? []).flatMap((term) => (term ? [term.id] : [])),
            ),
    }),
);

type LineWithChoices = Pick<OrderLine, 'choices' | 'dishId'>;
type AllergensOfLine = Pick<OrderLine, 'allergens' | 'allergensChecked'>;

async function readTermIds(
    scope: MedusaContainer,
    entity: 'choice' | 'product',
    ids: readonly string[],
): Promise<ReadonlyMap<string, readonly string[]>> {
    if (ids.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity,
            fields: ['id', 'dish_terms.id'],
            filters: { id: [...new Set(ids)] },
        });
    return new Map(
        WithTerms.parse(data).map(({ dish_terms, id }) => [id, dish_terms]),
    );
}

export async function lineAllergens(
    scope: MedusaContainer,
    lines: readonly LineWithChoices[],
): Promise<AllergensOfLine[]> {
    const dishIds = lines.flatMap(({ dishId }) => dishId ?? []);
    const choiceIds = lines.flatMap(({ choices }) =>
        choices.flatMap(({ choiceId }) => choiceId ?? []),
    );
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const [allergens, details, termsOfDishes, termsOfChoices] =
        await Promise.all([
            dishes.listDishTerms(
                { kind: TermKind.Allergen },
                { order: { position: 'ASC', name: 'ASC' } },
            ),
            dishes.listDishDetails({ product_id: [...new Set(dishIds)] }),
            readTermIds(scope, 'product', dishIds),
            readTermIds(scope, 'choice', choiceIds),
        ]);
    const checkedIds = new Set(
        details
            .filter(({ allergens_checked_at: at }) => at !== null)
            .map(({ product_id }) => product_id),
    );
    return lines.map(({ choices, dishId }) => {
        const known = [
            termsOfDishes.get(dishId ?? ''),
            ...choices.map(({ choiceId }) =>
                termsOfChoices.get(choiceId ?? ''),
            ),
        ];
        const termIds = new Set(known.flatMap((ids) => ids ?? []));
        return {
            allergens: allergens
                .filter(({ id }) => termIds.has(id))
                .map(toTerm),
            allergensChecked:
                dishId !== null &&
                checkedIds.has(dishId) &&
                known.every((ids) => ids !== undefined),
        };
    });
}
