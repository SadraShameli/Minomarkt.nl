import type { MedusaContainer } from '@medusajs/framework/types';

import { underCatalogueLock } from '~/lib/locks';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

import { dishesWithGroups } from './affected-dishes';
import { readSubjects, sendDishChanged } from './subjects';

const NOT_OFF = { off_by: null, off_until: null } as const;

function idsOf(rows: readonly { readonly id: string }[]): string[] {
    return rows.map(({ id }) => id);
}

async function returnAll(
    scope: MedusaContainer,
    now: Date,
): Promise<{ returned: number }> {
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const choices = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const isDue = { off_until: { $lte: now } };
    const isOff = { ...isDue, available: false };
    await dishes.updateDishDetails({
        data: { available: true },
        selector: isOff,
    });
    await choices.updateChoices({ data: { available: true }, selector: isOff });
    await choices.updateDishChoices({
        data: { available: null },
        selector: isOff,
    });

    const [ofDishes, ofChoices, ofDishChoices] = await Promise.all([
        dishes.listDishDetails(isDue),
        choices.listChoices(isDue),
        choices.listDishChoices(isDue),
    ]);
    await sendDishChanged(
        scope,
        await readSubjects(scope, [
            ...new Set([
                ...ofDishes.map(({ product_id }) => product_id),
                ...ofDishChoices.map(({ product_id }) => product_id),
                ...(await dishesWithGroups(
                    scope,
                    ofChoices.map(({ group_id }) => group_id),
                )),
            ]),
        ]),
    );

    await dishes.updateDishDetails({
        data: NOT_OFF,
        selector: { id: idsOf(ofDishes) },
    });
    await choices.updateChoices({
        data: NOT_OFF,
        selector: { id: idsOf(ofChoices) },
    });
    await choices.updateDishChoices({
        data: NOT_OFF,
        selector: { id: idsOf(ofDishChoices) },
    });
    return {
        returned: ofDishes.length + ofChoices.length + ofDishChoices.length,
    };
}

export function returnAvailability(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<{ returned: number }> {
    return underCatalogueLock(scope, () => returnAll(scope, now));
}
