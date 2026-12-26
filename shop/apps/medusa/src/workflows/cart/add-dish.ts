import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { AddDishInput } from '@minomarkt/shared/shapes/cart';

import { withCartLock } from '../../lib/locks.ts';
import { requireLines } from './check-line.ts';
import { readOpenCart } from './read-cart.ts';
import { nextPosition, planLines, saveLines } from './save-lines.ts';

const planAddedDish = createStep(
    'plan-added-dish',
    async (
        { cartId, choices, dishId, pieces }: AddDishInput,
        { container },
    ) => {
        const cart = await readOpenCart(container, cartId);
        const lines = await requireLines(container, cart, [
            { choices, dishId, package: null, pieces },
        ]);
        return new StepResponse(planLines(cart, lines, nextPosition(cart)));
    },
);

export const addDish = createWorkflow(
    'add-dish',
    (input: WorkflowData<AddDishInput>) => {
        const lineId = withCartLock(input.cartId, () =>
            saveLines(planAddedDish(input)),
        );
        return new WorkflowResponse({ lineId });
    },
);
