import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { AddDishInput } from '@minomarkt/shared/shapes/cart';

import {
    addingLines,
    changeCartOnce,
    changeOf,
    nextPosition,
} from './change-cart.ts';
import { requireLines } from './check-line.ts';
import { readOpenCart } from './read-cart.ts';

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
        const position = nextPosition(cart);
        return new StepResponse(
            changeOf(
                cartId,
                addingLines(cart, lines, (index) => position + index),
            ),
        );
    },
);

export const addDish = createWorkflow(
    'add-dish',
    (input: WorkflowData<AddDishInput>) => {
        const lineId = changeCartOnce(input, () =>
            planAddedDish(input),
        );
        return new WorkflowResponse({ lineId });
    },
);
