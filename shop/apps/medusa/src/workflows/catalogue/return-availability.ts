import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

import { dishesWithGroups } from './affected-dishes.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';

const switchOn = (table: string, available: 'null' | 'true', name: string) => `
    update "${table}" set
        "available" = ${available},
        "off_until" = null,
        "off_by" = null,
        "updated_at" = now()
    where "off_until" <= ?
        and "available" = false
        and "deleted_at" is null
    returning "${name}" as "id"
`;

const DISHES_ON = switchOn('dish_details', 'true', 'product_id');
const CHOICES_ON = switchOn('choice', 'true', 'group_id');
const CHOICES_OF_DISH_ON = switchOn('dish_choice', 'null', 'product_id');

const Returned = z.object({ rows: z.array(z.object({ id: z.string() })) });

export async function returnAvailability(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<{ returned: number }> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const [dishIds, groupIds, dishIdsOfChoices] =
        await database.transaction(async (transaction) => {
            const run = async (statement: string): Promise<string[]> =>
                Returned.parse(
                    await transaction.raw(statement, [now]),
                ).rows.map(({ id }) => id);
            return [
                await run(DISHES_ON),
                await run(CHOICES_ON),
                await run(CHOICES_OF_DISH_ON),
            ] as const;
        });
    await sendDishChanged(
        scope,
        await readSubjects(scope, [
            ...new Set([
                ...dishIds,
                ...dishIdsOfChoices,
                ...(await dishesWithGroups(scope, groupIds)),
            ]),
        ]),
    );
    return {
        returned: dishIds.length + groupIds.length + dishIdsOfChoices.length,
    };
}
