import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

import { dishesWithGroups } from './affected-dishes.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';

const SwitchedTable = {
    Dish: { available: 'true', name: 'product_id', table: 'dish_details' },
    Choice: { available: 'true', name: 'group_id', table: 'choice' },
    ChoiceOfDish: {
        available: 'null',
        name: 'product_id',
        table: 'dish_choice',
    },
} as const;

type SwitchedTable = (typeof SwitchedTable)[keyof typeof SwitchedTable];

const IS_BACK = `"off_until" <= ?
    and "available" is distinct from false
    and "deleted_at" is null`;

const switchOn = ({ available, table }: SwitchedTable) => `
    update "${table}" set "available" = ${available}, "updated_at" = now()
    where "off_until" <= ?
        and "available" = false
        and "deleted_at" is null`;

const readBack = ({ name, table }: SwitchedTable) => `
    select "${name}" as "id" from "${table}" where ${IS_BACK}`;

const closeBack = ({ table }: SwitchedTable) => `
    update "${table}" set
        "off_until" = null,
        "off_by" = null,
        "updated_at" = now()
    where ${IS_BACK}`;

const Returned = z.object({ rows: z.array(z.object({ id: z.string() })) });

export async function returnAvailability(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<{ returned: number }> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const run = async (
        table: SwitchedTable,
        write: (table: SwitchedTable) => string,
    ): Promise<string[]> =>
        Returned.parse(await database.raw(write(table), [now])).rows.map(
            ({ id }) => id,
        );
    const tables = Object.values(SwitchedTable);
    for (const table of tables) {
        await run(table, switchOn);
    }
    const dishIds = await run(SwitchedTable.Dish, readBack);
    const groupIds = await run(SwitchedTable.Choice, readBack);
    const dishIdsOfChoices = await run(SwitchedTable.ChoiceOfDish, readBack);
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
    for (const table of tables) {
        await run(table, closeBack);
    }
    return {
        returned: dishIds.length + groupIds.length + dishIdsOfChoices.length,
    };
}
