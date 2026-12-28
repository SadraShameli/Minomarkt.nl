import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { allInOrder } from '~/lib/do-each';
import { throwProblem } from '~/lib/problem';

import { findGoneOfDish, withoutGone } from './gone-parts';
import { photosOfNow } from './photos-of-now';
import { onlyLater } from './product-fields';
import { readEarlierVersion, requireSameVersion } from './read-version';
import type { RestoredParts, RestorePart } from './staff-work';
import { type DishPlan, planDish, writeDish } from './write-dish';
import {
    type DishChoiceRows,
    putChoicesBack,
    readDishChoiceRows,
    writeDishChoices,
} from './write-dish-choices';
import { type DishVersion, readDishContent } from './write-version';

function byChoice(
    one: DishVersion['choices'][number],
    other: DishVersion['choices'][number],
): number {
    return one.choice_id.localeCompare(other.choice_id);
}

const planDishRestore = createStep(
    'plan-dish-restore',
    async (
        { earlierVersion, productId, version }: RestorePart,
        { container },
    ) => {
        await requireSameVersion(container, productId, version);
        const [{ content: earlier }, before] = await allInOrder([
            readEarlierVersion(container, earlierVersion),
            readDishContent(container, productId),
        ]);
        if (earlier.subject !== VersionSubject.Dish) {
            throwProblem(ProblemCode.NotFound, {});
        }
        const [now, gone, stored] = await Promise.all([
            photosOfNow(earlier.photos, before.photos),
            findGoneOfDish(container, earlier),
            readDishChoiceRows(container, productId),
        ]);
        const left = withoutGone(earlier, gone);
        const choices = putChoicesBack(left.choices, stored.choices);
        const details = left.details ?? before.details;
        const wanted = {
            ...left,
            choices: choices
                .map(({ choice_id, label, price_cents, variant_id }) => ({
                    choice_id,
                    label,
                    price_cents,
                    variant_id,
                }))
                .toSorted(byChoice),
            details: {
                ...details,
                publish_at: onlyLater(details.publish_at),
            },
            photos: now.photos,
        };
        const plan: DishPlan = await planDish(
            container,
            productId,
            { ...before, choices: before.choices.toSorted(byChoice) },
            wanted,
        );
        const rows: DishChoiceRows = { choices, groups: left.choice_groups };
        return new StepResponse({ gone: [...gone, ...now.gone], plan, rows });
    },
);

export const restoreDish = createWorkflow(
    'restore-dish-version',
    (input: RestorePart) => {
        const planned = planDishRestore(input);
        writeDish(planned.plan);
        writeDishChoices({ productId: input.productId, rows: planned.rows });
        return new WorkflowResponse(
            transform({ planned }, (data): RestoredParts => ({
                fields: data.planned.plan.fields,
                gone: data.planned.gone,
            })),
        );
    },
);
