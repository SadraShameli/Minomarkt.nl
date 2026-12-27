import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';
import { findGoneOfDish, withoutGone } from './gone-parts.ts';
import { photosOfNow } from './photos-of-now.ts';
import { onlyLater } from './product-fields.ts';
import { readEarlierVersion, requireSameVersion } from './read-version.ts';
import type { RestoredParts, RestorePart } from './staff-work.ts';
import {
    type DishPlan,
    ensureDishDetails,
    planDish,
    writeDish,
} from './write-dish.ts';
import {
    type DishChoiceRows,
    putChoicesBack,
    readDishChoiceRows,
    writeDishChoices,
} from './write-dish-choices.ts';
import { type DishVersion, readDishContent } from './write-version.ts';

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
        const { content: earlier } = await readEarlierVersion(
            container,
            earlierVersion,
        );
        if (earlier.subject !== VersionSubject.Dish) {
            throwProblem(ProblemCode.NotFound, {});
        }
        const before = await readDishContent(container, productId);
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
            details: details && {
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
        ensureDishDetails({ productId: input.productId });
        const planned = planDishRestore(input);
        writeDish(planned.plan);
        writeDishChoices({ productId: input.productId, rows: planned.rows });
        return new WorkflowResponse(
            transform(
                { planned },
                (data): RestoredParts => ({
                    fields: data.planned.plan.fields,
                    gone: data.planned.gone,
                }),
            ),
        );
    },
);
