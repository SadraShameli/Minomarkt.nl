import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { readSubjects, sendDishChanged } from './subjects.ts';

export const tellDishesChanged = createStep(
    'tell-dishes-changed',
    async (
        { productIds }: { productIds: readonly string[] },
        { container, eventGroupId },
    ) => {
        await sendDishChanged(
            container,
            await readSubjects(container, productIds),
            eventGroupId,
        );
        return new StepResponse(null);
    },
);
